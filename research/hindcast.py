"""One-day retrospective prediction of intercity departures. Default input: Jiangsu.

Input: the daily JSON matrix or an equivalent UTF-8 city-pair CSV or ZIP.
JSON rows/columns follow 320100,320200,...,321300. No network needed.
Example: python research/hindcast.py web/data/flows.json web/data/hindcast.json

Reference target: Xu et al. DIMNet-CPC v3, doi:10.6084/m9.figshare.33154163.v3
(CC BY 4.0). Derived estimates, not passenger counts observed in real time.
"""
from __future__ import annotations

from argparse import ArgumentParser
import csv
from datetime import date, timedelta
import io
import json
from pathlib import Path
import zipfile

import numpy as np

CITIES = "南京市 无锡市 徐州市 常州市 苏州市 南通市 连云港市 淮安市 盐城市 扬州市 镇江市 泰州市 宿迁市".split()
CODES = [str(320100 + i * 100) for i in range(13)]
LAGS = [1, 2, 3, 7, 14, 21, 28]
PENALTIES = [0.1, 1, 10, 30, 100, 300, 1000]
EDGE_CSV = "省内城市对逐日明细.csv"


def parse_edges(stream):
    data = {}
    for row in csv.DictReader(stream):
        day = (row.get("日期") or row["day"]).replace("-", "")
        i = CODES.index(row.get("起点代码") or row["origin"])
        j = CODES.index(row.get("终点代码") or row["destination"])
        matrix = data.setdefault(day, [None] * 169)
        if i == j or matrix[13 * i + j] is not None:
            raise ValueError(f"Invalid or duplicate edge: {day}, {i}, {j}")
        matrix[13 * i + j] = int(row.get("估算人次") or row["flow"])
    return data


def load(path):
    if path.suffix.lower() == ".zip":
        with zipfile.ZipFile(path) as z, z.open(EDGE_CSV) as stream:
            data = parse_edges(io.TextIOWrapper(stream, encoding="utf-8-sig"))
    else:
        with path.open(encoding="utf-8-sig") as f:
            data = json.load(f) if path.suffix.lower() == ".json" else parse_edges(f)

    eligible = {}
    for key, values in data.items():
        day = date(int(key[:4]), int(key[4:6]), int(key[6:]))
        matrix = np.array(values, dtype=float).reshape(13, 13)
        if not np.isnan(matrix.diagonal()).all():
            raise ValueError(f"Unexpected same-city observations on {day}")
        np.fill_diagonal(matrix, 0)
        if not np.isfinite(matrix).all():
            continue  # A missing trip estimate is not zero.
        totals = matrix.sum(axis=1)
        if np.any(matrix < 0) or np.any(totals <= 0):
            raise ValueError(f"Unexpected flow values on {day}")
        eligible[day] = totals
    return eligible


def calendar(day):
    """Features calculable in advance. Date flags are not official vacation schedules."""
    phase = 2 * np.pi * (day - date(day.year, 1, 1)).days / 365.2425
    md = day.month * 100 + day.day
    return [
        *np.eye(7)[day.weekday()],
        np.cos(phase), np.sin(phase), np.cos(2 * phase), np.sin(2 * phase),
        int(md in {430, 930, 1231}), int(md in {101, 501, 1001}),
        int(502 <= md <= 505 or 1002 <= md <= 1007),
    ]


def design(values, start_year, end_year):
    start, end = date(start_year, 1, 1), date(end_year + 1, 1, 1)
    dates, x, y, skipped = [], [], [], {}
    for day in (start + timedelta(days=j) for j in range((end - start).days)):
        prior = [day - timedelta(days=lag) for lag in LAGS]
        if day not in values:
            skipped[day.strftime("%Y%m%d")] = "target"
            continue
        if any(d not in values for d in prior):
            skipped[day.strftime("%Y%m%d")] = "lag"
            continue
        lagged = np.stack([values[d] for d in prior], axis=1)
        weekly_median = np.median(lagged[:, -4:], axis=1)
        fields = np.column_stack([lagged, weekly_median])
        x.append(np.column_stack([np.log(fields), np.tile(calendar(day), (len(lagged), 1))]))
        dates.append(day.strftime("%Y%m%d"))
        y.append(values[day])
    return dates, np.stack(x), np.stack(y), skipped


def predict(x, y, new_x, alpha):
    """Independent city fits. Standardize with train-only statistics; unpenalized intercept."""
    out = np.empty(new_x.shape[:2])
    for j in range(y.shape[1]):
        a, b = x[:, j, :], np.log(y[:, j])
        mu, sd = a.mean(axis=0), a.std(axis=0)
        sd[sd < 1e-9] = 1
        z = (a - mu) / sd
        beta = np.linalg.solve(z.T @ z + alpha * np.eye(z.shape[1]), z.T @ (b - b.mean()))
        out[:, j] = np.exp(b.mean() + ((new_x[:, j, :] - mu) / sd) @ beta)
    return np.rint(out).astype(int)


def score(y, predictions):
    result = {}
    for name, forecast in predictions.items():
        error = np.abs(y - forecast)
        result[name] = {
            "wape": round(float(100 * error.sum() / y.sum()), 6),
            "mae": round(float(error.mean()), 4),
        }
    return result


def sensitivity(nat, base, model):
    """Remove test cases whose target or input dates touch a national alert."""
    alerts = {date.fromisoformat(d) for d in [*nat["low"],*nat["thin"]]}
    selected = []
    for i,key in enumerate(base["dates"]):
        day = date.fromisoformat(key)
        if all(day-timedelta(days=lag) not in alerts for lag in [0,*base["lags"]]):
            selected.append(i)
    ref = np.array(base["actual"])[selected]
    tests = {"n":len(selected)}
    for k in ("yesterday","week","median","ridge","holiday"):
        diff = np.abs(ref-np.array((base if k in base else model)[k])[selected])
        tests[k] = round(float(diff.sum()/ref.sum()),8)
    return tests


def run(values, cities=CITIES):
    # 2023 dates may use December 2022 for lag construction only.
    _, train_x, train_y, _ = design(values, 2023, 2023)
    _, valid_x, valid_y, _ = design(values, 2024, 2024)
    validation = {}
    for a in PENALTIES:
        fitted = predict(train_x, train_y, valid_x, a)
        validation[a] = score(valid_y, {"ridge": fitted})["ridge"]["wape"]
    alpha = min(validation, key=validation.get)

    # Fix model and penalty before constructing the 2025 test split.
    _, x, y, _ = design(values, 2023, 2024)
    dates, future_x, actual, skipped = design(values, 2025, 2025)
    references = np.stack([
        [values[date.fromisoformat(f"{s[:4]}-{s[4:6]}-{s[6:]}") - timedelta(days=j)]
         for j in (7, 14, 21, 28)]
        for s in dates
    ])
    predictions = {
        "week": references[:, 0].astype(int),
        "median": np.median(references, axis=1),
        "ridge": predict(x, y, future_x, alpha),
    }
    assert len(cities) == actual.shape[1]
    return {
        "cities": list(cities),
        "dates": dates,
        "actual": actual.astype(int).tolist(),
        **{k: v.tolist() for k, v in predictions.items()},
        "metrics": score(actual, predictions),
        "byCity": [score(actual[:, i], {k: v[:, i] for k, v in predictions.items()})
                   for i in range(len(cities))],
        "alpha": alpha,
        "validation": validation,
        "nTrain": len(y),
        "nValidation": len(valid_y),
        "nTest": len(actual),
        "lags": LAGS,
        "excluded": skipped,
    }


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path, nargs="?", default=Path("hindcast.json"))
    args = parser.parse_args()
    result = run(load(args.source))
    args.output.write_text(json.dumps(result, ensure_ascii=False, separators=(",", ":"),
                                      allow_nan=False), encoding="utf-8")
    print({k: result[k] for k in ["alpha", "validation", "nTrain", "nTest", "metrics"]})
