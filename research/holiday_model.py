"""Retrospective extension designed after the original 2025 hindcast was inspected.

Keep the original split and the complete-case mask. Refit once after selecting
the penalty on 2024. All methods see only calendar information and history
available through t-1. A "holiday" is a scheduled break, including weekends
if the published notice specifies an uninterrupted weekend plus holiday.
"""
from __future__ import annotations

from collections import Counter
from datetime import date, timedelta
import json
from pathlib import Path

import numpy as np
import hindcast as base

HERE = Path(__file__).resolve().parent
DATA = HERE.parent / "web" / "data"
SCHEDULE = json.loads((HERE / "holidays.json").read_text(encoding="utf8"))
BREAKS = [(date.fromisoformat(a), date.fromisoformat(b), k)
          for year in SCHEDULE.values() for a, b, k in year["breaks"]]
WORK = {date.fromisoformat(d) for year in SCHEDULE.values() for d in year["work"]}
DAY = timedelta(days=1)


def flags(d):
    block = next(((a,b,name) for a,b,name in BREAKS if a <= d <= b), None)
    pre = any(a == d + DAY for a,_,_ in BREAKS)
    post = any(b == d - DAY for _,b,_ in BREAKS)
    spring_pre = any(a - 7*DAY <= d < a for a,_,k in BREAKS if k=="spring")
    spring_post = any(b < d <= b + 7*DAY for _,b,k in BREAKS if k=="spring")
    return [int(x) for x in (
        d in WORK, bool(block), pre, post,
        bool(block and d == block[0]), bool(block and d == block[1]),
        bool(block and block[2] == "spring"), spring_pre, spring_post
    )]


def group(d):
    work, holiday, pre, post, *_ = flags(d)
    if holiday:
        return "holiday"
    if work:
        return "work"
    if pre or post:
        return "shoulder"
    return "regular"


def augment(values, first, last):
    dates, x, y, skipped = base.design(values, first, last)
    events = []
    for k in dates:
        d = date.fromisoformat(k)
        # Scheduled status at the target and on recent comparison dates.
        events.append(flags(d) + [v for lag in (1, 7)
                                  for v in flags(d-lag*DAY)[:4]])
    features = np.repeat(np.array(events)[:,None,:], y.shape[1], axis=1)
    return dates, np.concatenate([x, features], axis=2), y, skipped


def run(values, original):
    _, tx, ty, _ = augment(values, 2023, 2023)
    _, vx, vy, _ = augment(values, 2024, 2024)
    scores = {alpha: base.score(vy, {"holiday":base.predict(tx, ty, vx, alpha)})["holiday"]["wape"]
              for alpha in base.PENALTIES}
    alpha = min(scores, key=scores.get)
    _, x, y, _ = augment(values, 2023, 2024)
    dates, test, ref, skipped = augment(values, 2025, 2025)
    assert dates == original["dates"] and skipped == original["excluded"]
    np.testing.assert_array_equal(ref, original["actual"])
    yesterday = np.stack([values[date.fromisoformat(k)-DAY] for k in dates]).astype(int)
    forecast = base.predict(x, y, test, alpha)
    methods = {"yesterday":yesterday, **{k:np.asarray(original[k]) for k in ["week","median","ridge"]},
               "holiday":forecast}
    groups = np.array([group(date.fromisoformat(d)) for d in dates])
    metrics = base.score(ref, methods)
    results = {}
    for key in ("regular","holiday","shoulder","work"):
        mask = groups==key
        n = int(mask.sum())
        results[key] = {"days":n, "metrics":base.score(ref[mask],{k:v[mask] for k,v in methods.items()})
                        if n else {}}
    wins = int((np.abs(ref-forecast).sum(1)<np.abs(ref-methods["ridge"]).sum(1)).sum())
    return {"alpha":alpha, "validation":scores, "metrics":metrics, "groups":groups.tolist(),
            "breakdown":results, "winsAgainstOriginal":wins, "yesterday":yesterday.tolist(),
            "holiday":forecast.tolist(), "schedule":SCHEDULE}


def verify(values, original, report):
    # Independent least-squares solution, plus a temporal perturbation of the target and future.
    _, x, y, _ = augment(values, 2023, 2024)
    ds, xx, ref, _ = augment(values, 2025, 2025)
    for j in range(y.shape[1]):
        a = x[:,j]
        response = np.log(y[:,j])
        mu, sd = a.mean(axis=0), a.std(axis=0)
        sd[sd<1e-9] = 1
        design = np.vstack(((a-mu)/sd, np.sqrt(report["alpha"])*np.eye(a.shape[1])))
        weights = np.linalg.lstsq(design, np.r_[response-response.mean(), np.zeros(a.shape[1])],
                                  rcond=None)[0]
        alt = np.rint(np.exp(response.mean()+(xx[:,j]-mu)/sd @ weights))
        np.testing.assert_array_equal(alt, np.asarray(report["holiday"])[:,j])
    split = date(2025, 4, 3)
    alt_values = {d:v if d<split else v*2 for d,v in values.items()}
    altered = run(alt_values, base.run(alt_values, original["cities"]))
    cut = ds.index(split.strftime("%Y%m%d"))+1
    for key in ("holiday","yesterday"):
        assert altered[key][:cut] == report[key][:cut]
    assert report["validation"] == altered["validation"] and report["alpha"] == altered["alpha"]
    assert Counter(report["groups"]) == Counter({k:v["days"] for k,v in report["breakdown"].items()})
    assert len(report["groups"]) == len(original["dates"])
    for key in ("yesterday", "holiday", "week", "median", "ridge"):
        e = np.abs(ref - np.asarray((report if key in report else original)[key]))
        assert abs(report["metrics"][key]["wape"] - 100*e.sum()/ref.sum()) < .000001
        assert abs(report["metrics"][key]["mae"] - e.mean()) < .0001
    assert group(date(2025,1,26)) == "work"
    assert group(date(2025,2,2)) == "holiday"


if __name__ == "__main__":
    data = base.load(DATA/"flows.json")
    baseline = base.run(data)
    result = run(data,baseline)
    verify(data,baseline,result)
    (DATA/"calendar.json").write_bytes(json.dumps(result,ensure_ascii=False,allow_nan=False,
                                                  separators=(",", ":")).encode("utf-8"))
    print({k:result[k] for k in ["alpha","validation","metrics","breakdown","winsAgainstOriginal"]})
