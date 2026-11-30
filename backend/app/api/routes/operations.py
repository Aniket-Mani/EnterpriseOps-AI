from decimal import Decimal

from fastapi import APIRouter, Depends, Query
from sqlalchemy import String, cast, func, or_, select
from sqlmodel import Session

from app.db.models.inventory import Inventory
from app.db.models.order import Order
from app.db.models.order_item import OrderItem
from app.db.models.warehouse import Warehouse
from app.db.session import get_session

router = APIRouter(prefix="/api", tags=["operations data"])
EXAMPLE_ORDER_NUMBERS = ("ORD-1042", "ORD-1043", "ORD-1044")
EXAMPLE_STOCK_ROWS = {
    ("WH-CHN-01", sku) for sku in ("SKU-1001", "SKU-1002", "SKU-1003", "SKU-1004")
} | {
    ("WH-BLR-01", sku) for sku in ("SKU-1001", "SKU-1002", "SKU-1003", "SKU-1004")
}


def _order_payload(order: Order, items: list[OrderItem]) -> dict:
    return {
        "id": str(order.id), "order_number": order.order_number,
        "customer_name": order.customer_name,
        "status": order.status.value if hasattr(order.status, "value") else str(order.status),
        "priority": order.priority, "order_date": order.order_date.isoformat(),
        "currency": "GBP" if (order.notes or "").find("uci_online_retail_ii") >= 0 else None,
        "country": _note_value(order.notes, "country"),
        "item_count": len(items),
        "units": sum(item.quantity for item in items),
        "order_value": float(sum((Decimal(item.quantity) * Decimal(item.unit_price) for item in items), Decimal("0"))),
        "items": [{"sku": item.product_sku, "name": item.product_name,
                   "quantity": item.quantity, "unit_price": float(item.unit_price)} for item in items],
    }


def _note_value(notes: str | None, key: str) -> str | None:
    if not notes:
        return None
    prefix = f"{key}="
    return next((part[len(prefix):] for part in notes.split(";") if part.startswith(prefix)), None)


@router.get("/orders")
def list_orders(
    q: str = Query(default="", max_length=120),
    status: str = Query(default="all", max_length=32),
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
    session: Session = Depends(get_session),
):
    statement = select(Order).where(Order.order_number.not_in(EXAMPLE_ORDER_NUMBERS)).order_by(Order.order_date.desc())
    if status != "all":
        statement = statement.where(func.lower(cast(Order.status, String)) == status.lower())
    if q.strip():
        term = f"%{q.strip()}%"
        statement = statement.where(or_(Order.order_number.ilike(term), Order.customer_name.ilike(term)))
    total = int(session.execute(select(func.count()).select_from(statement.subquery())).scalar_one())
    orders = session.execute(statement.offset(offset).limit(limit)).scalars().all()
    payload = []
    for order in orders:
        items = session.execute(
            select(OrderItem).where(OrderItem.order_id == order.id).order_by(OrderItem.product_name)
        ).scalars().all()
        payload.append(_order_payload(order, items))
    return {"items": payload, "total": total, "offset": offset, "limit": limit}


@router.get("/products")
def list_products(
    q: str = Query(default="", max_length=120),
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=500),
    session: Session = Depends(get_session),
):
    # Aggregations describe recorded sales, never estimated on-hand stock.
    statement = select(
        OrderItem.product_sku.label("sku"), OrderItem.product_name.label("name"),
        func.sum(OrderItem.quantity).label("units_sold"),
        func.count(func.distinct(OrderItem.order_id)).label("orders"),
        func.sum(OrderItem.quantity * OrderItem.unit_price).label("sales_value"),
        func.avg(OrderItem.unit_price).label("average_price"),
        func.max(Order.order_date).label("last_order"),
    ).join(Order, Order.id == OrderItem.order_id).where(
        Order.order_number.not_in(EXAMPLE_ORDER_NUMBERS)
    ).group_by(OrderItem.product_sku, OrderItem.product_name)
    if q.strip():
        term = f"%{q.strip()}%"
        statement = statement.where(or_(OrderItem.product_sku.ilike(term), OrderItem.product_name.ilike(term)))
    total = int(session.execute(select(func.count()).select_from(statement.subquery())).scalar_one())
    rows = session.execute(statement.order_by(func.sum(OrderItem.quantity).desc()).offset(offset).limit(limit)).all()
    has_uci_orders = session.execute(
        select(Order.id).where(Order.notes.ilike("%uci_online_retail_ii%")).limit(1)
    ).scalar_one_or_none()
    currency = "GBP" if has_uci_orders else None
    return {"items": [{"sku": r.sku, "name": r.name, "units_sold": int(r.units_sold or 0),
                        "orders": int(r.orders or 0), "sales_value": float(r.sales_value or 0),
                        "average_price": float(r.average_price or 0),
                        "last_order": r.last_order.isoformat() if r.last_order else None,
                        "currency": currency} for r in rows], "total": total, "offset": offset, "limit": limit}


@router.get("/inventory")
def list_inventory(session: Session = Depends(get_session)):
    rows = session.execute(select(Inventory, Warehouse).join(Warehouse, Inventory.warehouse_id == Warehouse.id)
                           .order_by(Inventory.product_name)).all()
    items = [{"sku": item.product_sku, "name": item.product_name,
                        "on_hand": item.quantity_on_hand, "reserved": item.quantity_reserved,
                        "available": item.available_quantity, "reorder_level": item.reorder_level,
                        "warehouse": warehouse.name, "last_updated": item.last_updated.isoformat()}
                       for item, warehouse in rows
             if (warehouse.warehouse_code, item.product_sku) not in EXAMPLE_STOCK_ROWS]
    return {"items": items, "total": len(items)}
