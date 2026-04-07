#!/usr/bin/env python3
"""
xlsx_to_json.py — Convert events spreadsheet to events.json

Usage:
    python tools/xlsx_to_json.py events.xlsx

Expects two sheets:
    Categories  — columns: id, label, color, emoji
    Events      — columns: id, name, emoji, category, date, note
"""

import sys
import json
import os
from datetime import datetime

try:
    import openpyxl
except ImportError:
    print("Error: openpyxl is required. Install with: pip install openpyxl")
    sys.exit(1)


def parse_date(value):
    """Parse a date value from Excel — may be a string or datetime object."""
    if value is None:
        return None
    if isinstance(value, datetime):
        return value.strftime("%Y-%m-%d")
    s = str(value).strip()
    for fmt in ("%Y-%m-%d", "%Y-%m-%dT%H:%M:%S", "%Y-%m-%d %H:%M:%S", "%d/%m/%Y", "%m/%d/%Y"):
        try:
            return datetime.strptime(s, fmt).strftime("%Y-%m-%d")
        except ValueError:
            continue
    return None


def read_sheet_as_dicts(ws):
    """Read a worksheet where the first row is headers."""
    rows = list(ws.iter_rows(values_only=True))
    if not rows:
        return []
    headers = [str(h).strip() if h is not None else "" for h in rows[0]]
    result = []
    for row in rows[1:]:
        if all(v is None for v in row):
            continue
        d = {}
        for h, v in zip(headers, row):
            d[h] = str(v).strip() if v is not None else ""
        result.append(d)
    return result


def main():
    if len(sys.argv) < 2:
        print("Usage: python tools/xlsx_to_json.py <path-to-excel>")
        sys.exit(1)

    xlsx_path = sys.argv[1]
    if not os.path.exists(xlsx_path):
        print(f"Error: file not found: {xlsx_path}")
        sys.exit(1)

    wb = openpyxl.load_workbook(xlsx_path)

    # Validate sheets
    missing = [s for s in ("Categories", "Events") if s not in wb.sheetnames]
    if missing:
        print(f"Error: missing sheet(s): {', '.join(missing)}")
        sys.exit(1)

    # Parse Categories
    cats_raw = read_sheet_as_dicts(wb["Categories"])
    errors = []
    categories = []
    cat_ids = set()
    for i, row in enumerate(cats_raw, start=2):
        if not row.get("id"):
            errors.append(f"Categories row {i}: missing id")
            continue
        categories.append({
            "id":    row["id"],
            "label": row.get("label", row["id"]),
            "color": row.get("color", "#888888"),
            "emoji": row.get("emoji", "📅"),
        })
        cat_ids.add(row["id"])

    # Parse Events
    events_raw = read_sheet_as_dicts(wb["Events"])
    events = []
    for i, row in enumerate(events_raw, start=2):
        if not row.get("id"):
            errors.append(f"Events row {i}: missing id")
            continue
        cat = row.get("category", "")
        if cat not in cat_ids:
            errors.append(f"Events row {i} (id={row['id']}): unknown category '{cat}'")
            continue
        date_str = parse_date(row.get("date"))
        if not date_str:
            errors.append(f"Events row {i} (id={row['id']}): invalid date '{row.get('date')}'")
            continue
        event = {
            "id":       row["id"],
            "name":     row.get("name", ""),
            "category": cat,
            "date":     date_str,
        }
        if row.get("emoji"):
            event["emoji"] = row["emoji"]
        if row.get("note"):
            event["note"] = row["note"]
        events.append(event)

    if errors:
        print("Validation errors:")
        for e in errors:
            print(f"  ✗ {e}")
        sys.exit(1)

    output = {"categories": categories, "events": events}
    out_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "events.json")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(output, f, ensure_ascii=False, indent=2)

    print(f"✓ {len(categories)} categories, {len(events)} events written to events.json")


if __name__ == "__main__":
    main()
