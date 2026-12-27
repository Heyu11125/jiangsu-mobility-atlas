"""Independent consistency checks for the Jiangsu 2025 hindcast.

python research/validate_hindcast.py web/data/flows.json web/data/hindcast.json
"""
from argparse import ArgumentParser
from datetime import date, timedelta
import json
from pathlib import Path
from statistics import median

import numpy as np

import hindcast


def day_str(d):
    return d.strftime("%Y%m%d")


def validate(raw, bundle):
    values = hindcast.load(raw)
    r = json.loads(bundle.read_text(encoding="utf-8"))
    assert r["cities"] == hindcast.CITIES
    n = 0
    for i in range(365):
        d = date(2025, 1, 1) + timedelta(days=i)
        k = day_str(d)
        if d not in values:
            assert r["excluded"][k] == "target"
            continue
        if any(d - timedelta(days=t) not in values for t in (1, 2, 3, 7, 14, 21, 28)):
            assert r["excluded"][k] == "lag"
            continue
        assert r["dates"][n] == k and k not in r["excluded"]
        for j in range(13):
            refs = [values[d - timedelta(weeks=w)][j] for w in range(1, 5)]
            assert r["actual"][n][j] == values[d][j]
            assert r["week"][n][j] == refs[0]
            assert r["median"][n][j] == median(refs)
        n += 1
    assert n == r["nTest"] == len(r["dates"]) == 300
    assert len(r["excluded"]) == 365 - n

    # Recompute aggregate and city metrics on the saved predictions.
    for method in ("week", "median", "ridge"):
        for idx in (None, *range(13)):
            observed, estimates = [], []
            for ref, pred in zip(r["actual"], r[method], strict=True):
                observed.extend(ref if idx is None else [ref[idx]])
                estimates.extend(pred if idx is None else [pred[idx]])
            e = sum(abs(y - p) for y, p in zip(observed, estimates, strict=True))
            output = (r["metrics"] if idx is None else r["byCity"][idx])[method]
            assert abs(output["mae"] - e / len(observed)) <= 0.000051
            assert abs(output["wape"] - 100 * e / sum(observed)) <= 0.00000051

    # Check all 13 ridge fits via augmented least squares instead of normal equations.
    _, train, response, _ = hindcast.design(values, 2023, 2024)
    _, test, _, _ = hindcast.design(values, 2025, 2025)
    k = train.shape[2]
    for j in range(13):
        mu = train[:, j].mean(axis=0)
        sd = np.maximum(train[:, j].std(axis=0), 1e-9)
        matrix = np.vstack([(train[:, j] - mu) / sd, np.eye(k) * np.sqrt(r["alpha"])])
        y = np.log(response[:, j])
        coeffs = np.linalg.lstsq(matrix, np.r_[y - y.mean(), np.zeros(k)], rcond=None)[0]
        predictions = np.rint(np.exp(y.mean() + (test[:, j] - mu) / sd @ coeffs))
        np.testing.assert_array_equal(predictions, np.asarray(r["ridge"])[:, j])

    # Changing the target or any future value cannot alter an earlier prediction.
    split = date(2025, 9, 30)
    perturbed = {d: v if d < split else v * 2 for d, v in values.items()}
    altered = hindcast.run(perturbed)
    i = r["dates"].index(day_str(split)) + 1
    assert {str(a): score for a, score in altered["validation"].items()} == r["validation"]
    assert altered["alpha"] == r["alpha"]
    for method in ("week", "median", "ridge"):
        assert altered[method][:i] == r[method][:i]
    print(f"Verified {n} dates, {n * 13} city-days, all forecasts and metrics.")


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("source", type=Path)
    parser.add_argument("bundle", type=Path)
    args = parser.parse_args()
    validate(args.source, args.bundle)
