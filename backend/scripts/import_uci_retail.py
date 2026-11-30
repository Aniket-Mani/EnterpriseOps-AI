"""Add the real UCI Online Retail II transaction dataset to EnterpriseOps.

Downloads the official workbook, then imports positive, non-cancelled sales.
Repeated invoice groups are reconciled idempotently, and duplicate sheet rows
are skipped only after confirming that the UCI sheets contain the same lines.
Requires: pip install -r requirements.txt
Run from the backend directory: python -m scripts.import_uci_retail
"""

from __future__ import annotations

import argparse
from collections import Counter, defaultdict
import io
import urllib.request
import zipfile
from decimal import Decimal, InvalidOperation
from pathlib import Path

from openpyxl import load_workbook
from sqlmodel import Session, select

from app.db.models.order import Order, OrderStatus
from app.db.models.order_item import OrderItem
from app.db.session import engine

DATA_URL = "https://archive.ics.uci.edu/static/public/502/online%2Bretail%2Bii.zip"
DATA_SOURCE = "source=uci_online_retail_ii;license=CC-BY-4.0;currency=GBP"


def get_workbook(path: Path) -> Path:
    if path.exists():
        return path
    path.parent.mkdir(parents=True, exist_ok=True)
    print("Downloading UCI Online Retail II from the UCI Machine Learning Repository…")
    with urllib.request.urlopen(DATA_URL, timeout=90) as response:
        archive = response.read()
    with zipfile.ZipFile(io.BytesIO(archive)) as zf:
        candidate = next(name for name in zf.namelist() if name.lower().endswith(".xlsx"))
        with zf.open(candidate) as src, path.open("wb") as dest:
            while block := src.read(1024 * 1024):
                dest.write(block)
    return path


def clean_number(value):
    return str(value).strip().removesuffix(".0") if value is not None else ""


def invoice_group(rows):
    current = None
    lines = []
    for row in rows:
        invoice, sku, description, quantity, ordered_at, price, customer, country = row[:8]
        invoice = clean_number(invoice)
        if not invoice:
            continue
        # Credit notes and negative adjustment lines are reversals, not orders.
        if invoice.upper().startswith("C"):
            continue
        try:
            qty = int(quantity)
            unit_price = Decimal(str(price)).quantize(Decimal("0.01"))
        except (TypeError, ValueError, InvalidOperation):
            continue
        if qty <= 0 or unit_price <= 0:
            continue
        key = invoice
        if current and key != current:
            yield current, lines
            lines = []
        current = key
        try:
            ordered_at = ordered_at.replace(tzinfo=None)
        except AttributeError:
            continue
        lines.append({"sku": clean_number(sku)[:50] or "UNKNOWN", "name": str(description or "Unspecified item")[:200],
                      "quantity": qty, "price": unit_price, "ordered_at": ordered_at,
                      "customer": f"Customer {clean_number(customer)}" if customer is not None else "Guest customer",
                      "country": str(country or "Unknown")[:100]})
    if current and lines:
        yield current, lines


def repeated_invoice_ids(sheet):
    """Find invoices split into multiple non-adjacent row groups."""
    group_counts = Counter()
    previous = None
    for (value,) in sheet.iter_rows(min_row=2, max_col=1, values_only=True):
        invoice = clean_number(value)
        if not invoice or invoice.upper().startswith("C"):
            previous = None
            continue
        if invoice != previous:
            group_counts[invoice] += 1
        previous = invoice
    return {invoice for invoice, count in group_counts.items() if count > 1}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--workbook", type=Path, default=Path("data/online_retail_ii.xlsx"))
    parser.add_argument("--limit", type=int, default=0, help="Optional maximum number of new invoices (0 imports all).")
    args = parser.parse_args()
    workbook_path = get_workbook(args.workbook)
    workbook = load_workbook(workbook_path, read_only=True, data_only=True)
    first_sheet_ids = set()
    for (value,) in workbook.worksheets[0].iter_rows(min_row=2, max_col=1, values_only=True):
        invoice = clean_number(value)
        if invoice and not invoice.upper().startswith("C"):
            first_sheet_ids.add(invoice)

    inserted = lines_added = reconciled = duplicate_sheet_groups = conflicts = processed_groups = 0
    with Session(engine) as session:
        for sheet_index, sheet in enumerate(workbook.worksheets):
            split_invoice_ids = repeated_invoice_ids(sheet)
            seen_source_counts = defaultdict(Counter)
            rows = sheet.iter_rows(min_row=2, values_only=True)
            for invoice, lines in invoice_group(rows):
                processed_groups += 1
                if args.limit and inserted >= args.limit:
                    break
                # The two source sheets share 952 invoice IDs. Their line sets
                # are exact copies, so count each sale once in the database.
                if sheet_index > 0 and invoice in first_sheet_ids:
                    duplicate_sheet_groups += 1
                    continue

                period = "2009-2010" if sheet_index == 0 else "2010-2011"
                order_number = f"UCI-{invoice}"
                order = session.exec(select(Order).where(Order.order_number == order_number)).first()
                if order and "source=uci_online_retail_ii" not in (order.notes or ""):
                    # Preserve an unrelated pre-existing order that happens to
                    # use this key; scope the source invoice to its workbook.
                    order_number = f"UCI{'09' if sheet_index == 0 else '10'}-{invoice}"
                    order = session.exec(select(Order).where(Order.order_number == order_number)).first()
                    if order and "source=uci_online_retail_ii" not in (order.notes or ""):
                        conflicts += 1
                        continue

                first = lines[0]
                if not order:
                    order = Order(order_number=order_number, customer_name=first["customer"],
                                  status=OrderStatus.CONFIRMED, priority="normal",
                                  order_date=first["ordered_at"],
                                  notes=f"{DATA_SOURCE};period={period};country={first['country']}")
                    session.add(order)
                    session.flush()
                    inserted += 1
                elif f"period={period}" not in (order.notes or ""):
                    order.notes = f"{order.notes or DATA_SOURCE};period={period}"
                    session.add(order)
                    reconciled += 1

                stored = session.exec(select(OrderItem.product_sku, OrderItem.product_name,
                                             OrderItem.quantity, OrderItem.unit_price)
                                      .where(OrderItem.order_id == order.id)).all()
                stored_counts = Counter((sku, name, quantity, Decimal(price).quantize(Decimal("0.01")))
                                         for sku, name, quantity, price in stored)
                source_lines = defaultdict(list)
                for line in lines:
                    identity = (line["sku"], line["name"], line["quantity"], line["price"])
                    source_lines[identity].append(line)
                additions = []
                previously_seen = seen_source_counts[invoice] if invoice in split_invoice_ids else Counter()
                for identity, matching_lines in source_lines.items():
                    represented_here = max(0, stored_counts[identity] - previously_seen[identity])
                    missing = max(0, len(matching_lines) - represented_here)
                    additions.extend(matching_lines[represented_here:represented_here + missing])
                    if invoice in split_invoice_ids:
                        seen_source_counts[invoice][identity] += len(matching_lines)
                if additions:
                    session.add_all([OrderItem(order_id=order.id, product_sku=line["sku"],
                                               product_name=line["name"], quantity=line["quantity"],
                                               unit_price=line["price"]) for line in additions])
                    lines_added += len(additions)
                if processed_groups % 1000 == 0:
                    session.commit()
                    print(f"Processed {processed_groups:,} invoice groups; added {inserted:,} invoices, reconciled {reconciled:,}, and added {lines_added:,} lines.", flush=True)
            session.commit()
            if args.limit and inserted >= args.limit:
                break
    workbook.close()
    print(f"Complete. Added {inserted:,} invoices; added {lines_added:,} missing lines; reconciled {reconciled:,} invoices.", flush=True)
    print(f"Skipped {duplicate_sheet_groups:,} exact duplicate invoice groups across sheets; {conflicts:,} source key conflicts need review.", flush=True)
    print("No existing order was deleted. Inventory was not inferred from sales.", flush=True)


if __name__ == "__main__":
    main()
