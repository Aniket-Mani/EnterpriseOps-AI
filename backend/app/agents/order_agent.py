from decimal import Decimal
from datetime import datetime, timezone

from sqlalchemy.orm import selectinload
from sqlmodel import Session, select
from sqlalchemy import distinct, func

from app.db.models import Order, OrderItem

class OrderNotFoundError(Exception):
    pass


def analyze_order_history(session: Session, limit: int = 8) -> dict:
    """Summarize the imported, attributed UCI sales records only."""
    source_filter = Order.notes.ilike("%source=uci_online_retail_ii%")
    totals = session.exec(
        select(
            func.count(distinct(Order.id)),
            func.count(distinct(Order.customer_name)),
            func.sum(OrderItem.quantity),
            func.sum(OrderItem.quantity * OrderItem.unit_price),
            func.min(Order.order_date),
            func.max(Order.order_date),
        ).join(OrderItem, OrderItem.order_id == Order.id).where(source_filter)
    ).one()
    products = session.exec(
        select(
            OrderItem.product_sku,
            OrderItem.product_name,
            func.sum(OrderItem.quantity).label("units"),
            func.sum(OrderItem.quantity * OrderItem.unit_price).label("sales"),
            func.count(distinct(OrderItem.order_id)).label("invoices"),
        ).join(Order, Order.id == OrderItem.order_id)
        .where(source_filter)
        .group_by(OrderItem.product_sku, OrderItem.product_name)
        .order_by(func.sum(OrderItem.quantity).desc())
        .limit(limit)
    ).all()
    monthly = session.exec(
        select(
            func.extract("year", Order.order_date).label("year"),
            func.extract("month", Order.order_date).label("month"),
            func.sum(OrderItem.quantity).label("units"),
            func.sum(OrderItem.quantity * OrderItem.unit_price).label("sales"),
            func.count(distinct(Order.id)).label("invoices"),
        ).join(OrderItem, OrderItem.order_id == Order.id)
        .where(source_filter)
        .group_by(func.extract("year", Order.order_date), func.extract("month", Order.order_date))
        .order_by(func.extract("year", Order.order_date), func.extract("month", Order.order_date))
    ).all()
    return {
        "agent": "order",
        "success": True,
        "analysis_mode": "historical_transaction_summary",
        "source": "UCI Online Retail II (CC BY 4.0)",
        "currency": "GBP",
        "coverage": {
            "invoice_count": int(totals[0] or 0),
            "customer_count": int(totals[1] or 0),
            "units_sold": int(totals[2] or 0),
            "sales_value": str(totals[3] or 0),
            "first_invoice": totals[4].isoformat() if totals[4] else None,
            "last_invoice": totals[5].isoformat() if totals[5] else None,
        },
        "top_products_by_units": [{
            "sku": row.product_sku,
            "name": row.product_name,
            "units_sold": int(row.units or 0),
            "invoice_count": int(row.invoices or 0),
            "sales_value": str(row.sales or 0),
        } for row in products],
        "monthly_sales": [{
            "period": f"{int(row.year):04d}-{int(row.month):02d}",
            "invoice_count": int(row.invoices or 0),
            "units_sold": int(row.units or 0),
            "sales_value": str(row.sales or 0),
        } for row in monthly],
        "read_only": True,
    }

def investigate_order(session: Session, order_number: str) -> dict:
    """
    Retrieve and investigate an order using PostgreSQL.
    This agent is strictly read-only.
    """

    if not order_number or not order_number.strip():
        raise ValueError("Order Number cannot be empty.")

    if order_number.strip().upper() in {"ORD-1042", "ORD-1043", "ORD-1044"}:
        raise OrderNotFoundError(f"Order {order_number} is a development fixture, not a live transaction.")

    statement = (
        select(Order).options(selectinload(Order.items)).where(Order.order_number == order_number.strip())
    )

    order = session.exec(statement).first()

    if order is None:
        raise OrderNotFoundError(
            f"Order {order_number} was not found."
        )

    now = datetime.now(timezone.utc)

    is_delayed=order.status.value=="delayed"

    is_overdue = (
        order.expected_delivery is not None
        and order.expected_delivery < now
        and order.status.value != "delivered"
    )

    total_value = sum(
        (item.unit_price * item.quantity for item in order.items), Decimal("0.00"),
    )

    items = [
        {
            "sku":item.product_sku,
            "product_name": item.product_name,
            "quantity": item.quantity,
            "unit_price": str(item.unit_price),
            "line_total": str(item.unit_price * item.quantity),
        }
        for item in order.items
    ]

    return {
        "agent": "order",
        "success": True,
        "order": {
            "id": str(order.id),
            "order_number": order.order_number,
            "customer_name": order.customer_name,
            "status": order.status.value,
            "priority": order.priority,
            "order_date": order.order_date.isoformat(),
            "expected_delivery": (
                order.expected_delivery.isoformat()
                if order.expected_delivery
                else None
            ),
            "notes": order.notes,
        },
        "analysis": {
            "is_delayed": is_delayed,
            "is_overdue": is_overdue,
            "item_count": len(items),
            "total_units": sum(
                item["quantity"] for item in items
            ),
            "total_order_value": str(total_value),
        },
        "items":items,
        "investigated_at": now.isoformat(),
    }
