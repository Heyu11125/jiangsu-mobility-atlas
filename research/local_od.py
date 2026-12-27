"""Offline, route-specific audit for a future like-for-like benchmark.

python research/local_od.py PATH_TO_CSV PATH_TO_SCOPE_JSON [--include-shanghai]
Outputs a diagnostic to stdout. Never changes or expands the atlas. No packages
needed beyond Python 3.10+. Do not submit individual records or private files.
"""
import argparse
import csv
from datetime import date
from fractions import Fraction
import json
from pathlib import Path
import re
import sys

HERE = Path(__file__).resolve().parent
DATA = HERE.parent / "web" / "data"
CITIES = "南京市 无锡市 徐州市 常州市 苏州市 南通市 连云港市 淮安市 盐城市 扬州市 镇江市 泰州市 宿迁市".split()
FIELDS = ["date", "origin", "destination", "observed_trips"]
MIN_DAYS = (28, 14)
MIN_MONTHS = (3, 2)


def read_json(p):
    return json.loads(p.read_text(encoding="utf-8-sig"))


def validate_scope(scope):
    """Require an explicit human assessment. A declaration is not proof."""
    template = read_json(HERE / "od-scope.template.json")
    if not isinstance(scope, dict) or set(scope) != set(template):
        raise ValueError("Use every field in od-scope.template.json and no extra fields")
    for key, value in template.items():
        given = scope[key]
        if isinstance(value, bool):
            if given is not True:
                raise ValueError(f"Scope is not confirmed: {key}")
        elif value:
            if given != value:
                raise ValueError(f"Scope mismatch: {key} must be {value}")
        elif not isinstance(given, str) or len(given.strip()) < 5:
            raise ValueError(f"Document {key} before proceeding")


def combined_flows(flows, links):
    """Build Jiangsu + Shanghai matrices without converting unknown values to zero."""
    if set(flows) != set(links):
        raise ValueError("City archive dates disagree")
    merged = {}
    for d, row in flows.items():
        if len(row) != 169 or len(links[d]) != 26:
            raise ValueError(f"Unexpected network shape on {d}")
        joint = [None] * 196
        for i in range(13):
            joint[i*14:i*14+13] = row[i*13:i*13+13]
            joint[i*14+13], joint[182+i] = links[d][2*i:2*i+2]
        merged[d] = joint
    return merged


def read_rows(stream, flows, audit, include_shanghai=False):
    cities = CITIES + (["上海市"] if include_shanghai else [])
    width = len(cities)
    reader = csv.DictReader(stream, strict=True)
    if reader.fieldnames != FIELDS:
        raise ValueError("Expected exactly " + ",".join(FIELDS))
    grouped = {}
    seen = set()
    for r in reader:
        n = reader.line_num
        if None in r or None in r.values():
            raise ValueError(f"Column count on line {n}")
        day, a, b, count = (r[k].strip() for k in FIELDS)
        try:
            d = date.fromisoformat(day)
        except ValueError as e:
            raise ValueError(f"ISO date expected on line {n}") from e
        if d.isoformat() != day or d.year not in (2023, 2024, 2025):
            raise ValueError(f"Use a 2023–2025 YYYY-MM-DD date on line {n}")
        if a == b or a not in cities or b not in cities:
            raise ValueError(f"Need two distinct cities in the selected network on line {n}")
        if (a, b, day) in seen:
            raise ValueError(f"Duplicate direction-day on line {n}")
        seen.add((a, b, day))
        if not re.fullmatch(r"(0|[1-9][0-9]{0,11})", count):
            raise ValueError(f"Use a whole person-trip count on line {n}. Omit missing days.")
        group = grouped.setdefault((a, b), {"rows": [], "excluded": []})
        k = day.replace("-", "")
        row = flows.get(k)
        problem = None
        if row is None:
            problem = "date_absent"
        elif row[cities.index(a)*width+cities.index(b)] is None:
            problem = "link_absent"
        elif sum(x is not None for x in row) < width*(width-1):
            problem = "partial_network"
        elif k in audit["national"]["thin"] or k in audit["national"]["low"]:
            problem = "national_warning"
        if problem:
            group["excluded"].append({"date": day, "reason": problem})
            continue
        v = row[cities.index(a)*width+cities.index(b)]
        if type(v) is not int or v < 0:
            raise ValueError(f"Invalid atlas value on {day}")
        group["rows"].append((day, v, int(count)))
    if not seen:
        raise ValueError("No observations. An empty template is not a local benchmark.")
    return grouped


def metrics(rows, k):
    y = sum(r[2] for r in rows)
    diffs = [k*x-v for _, x, v in rows]
    ae = sum(map(abs, diffs))
    return {"n": len(rows), "wape": float(ae/y) if y else None,
            "mae": float(ae/len(rows)), "bias": float(sum(diffs)/y) if y else None}


def evaluate(pair, group):
    rows = sorted(group["rows"])
    train = [r for r in rows if r[0] < "2025-01-01"]
    test = [r for r in rows if r[0] >= "2025-01-01"]
    months = lambda z: sorted(set(r[0][:7] for r in z))
    result = {"origin": pair[0], "destination": pair[1],
              "train_days": len(train), "test_days": len(test),
              "train_months": months(train), "test_months": months(test),
              "excluded": sorted(group["excluded"], key=lambda x: x["date"])}
    if any(len(z) < nd or len(months(z)) < nm
           for z, nd, nm in zip((train, test), MIN_DAYS, MIN_MONTHS)):
        return dict(result, status="insufficient_support")
    if any(sum(r[i] for r in z) == 0 for z in (train, test) for i in (1, 2)):
        return dict(result, status="undefined_scale_or_error")
    # Train on this direction alone. Test observations are never in the ratio.
    k = Fraction(sum(r[2] for r in train), sum(r[1] for r in train))
    raw, scaled = metrics(test, Fraction(1)), metrics(test, k)
    by_month = []
    for m in months(test):
        z = [r for r in test if r[0][:7] == m]
        by_month.append({"month": m, "raw": metrics(z, Fraction(1)), "scaled": metrics(z, k)})
    return dict(result, status="diagnostic_only", candidate=float(k), raw=raw, scaled=scaled,
                test_wape_change_pp=100*(scaled["wape"]-raw["wape"]), months=by_month)


def run(path, metadata, include_shanghai=False):
    validate_scope(read_json(metadata))
    flows = read_json(DATA / "flows.json")
    if include_shanghai:
        flows = combined_flows(flows, read_json(DATA / "shanghai.json")["links"])
    with path.open(encoding="utf-8-sig", newline="") as stream:
        grouped = read_rows(stream, flows, read_json(DATA / "audit.json"), include_shanghai)
    return {"warning": "Declared comparability is not independently verified. No change to atlas.",
            "network": "delta" if include_shanghai else "province",
            "train_years": [2023, 2024], "test_year": 2025,
            "minimum_days": list(MIN_DAYS), "minimum_months": list(MIN_MONTHS),
            "results": [evaluate(pair, grouped[pair]) for pair in sorted(grouped)]}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv_path", type=Path)
    parser.add_argument("scope_json", type=Path)
    parser.add_argument("--include-shanghai", action="store_true",
                        help="Use the 14-city network and require 182 directions on eligible days")
    args = parser.parse_args()
    try:
        print(json.dumps(run(args.csv_path, args.scope_json, args.include_shanghai), ensure_ascii=False, indent=2, allow_nan=False))
    except (ValueError, OSError, csv.Error) as e:
        sys.exit(f"Rejected: {e}")
