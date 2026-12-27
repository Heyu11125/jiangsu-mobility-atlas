"""Refit a distinct 14-city hindcast, with the same calendar, splits and scoring.

Run python research/delta_model.py --write to build. With no flag it verifies
the published result and that the original 13-city model still reproduces.
"""
from argparse import ArgumentParser
from datetime import date
import json
import numpy as np
import hindcast as base
import holiday_model as holiday
from holiday_model import DATA


def read(name):
    return json.loads((DATA / name).read_bytes())

CITIES = base.CITIES + ["上海市"]


def inputs():
    original = base.load(DATA / "flows.json")
    cross = read("shanghai.json")["links"]
    assert set(cross) == set(read("flows.json"))
    values = {}
    for day, js in original.items():
        key = day.strftime("%Y%m%d")
        pairs = np.array(cross[key], dtype=float).reshape(13, 2)
        if np.isnan(pairs).any():
            continue  # no missing link is filled with zero
        assert np.isfinite(pairs).all() and (pairs >= 0).all()
        values[day] = np.r_[js + pairs[:, 0], pairs[:, 1].sum()]
    assert len(values) == 2027 and len(original) == 2029
    assert set(original) - set(values) == {date(2020, 3, 6), date(2024, 5, 27)}
    return original, values


def reproduce():
    original, values = inputs()
    previous = base.run(original)
    def same(a, b):
        return json.loads(json.dumps(a, allow_nan=False)) == b

    assert same(previous, read("hindcast.json"))
    assert same(holiday.run(original, previous), read("calendar.json"))
    baseline = base.run(values, CITIES)
    extension = holiday.run(values, baseline)
    holiday.verify(values, baseline, extension)
    assert baseline["nTest"] == 300 and baseline["dates"] == previous["dates"]
    # With no missing link on a test day, the 13 outbound additions exactly
    # match the first column of each Jiangsu–Shanghai directed pair.
    links = read("shanghai.json")["links"]
    for k, day in enumerate(baseline["dates"]):
        delta = np.array(baseline["actual"][k][:13]) - previous["actual"][k]
        np.testing.assert_array_equal(delta, links[day][0::2])
        assert baseline["actual"][k][-1] == sum(links[day][1::2])
    return {"baseline": baseline, "extension": extension,
            "sensitivity": base.sensitivity(read("audit.json")["national"], baseline, extension)}


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true")
    args = parser.parse_args()
    result = reproduce()
    name = "delta.json"
    serialized = json.dumps(result, separators=(",", ":"), ensure_ascii=False, allow_nan=False)
    if args.write:
        (DATA / name).write_bytes(serialized.encode("utf8"))
    assert json.loads(serialized) == read(name)
    print(result["extension"]["metrics"], result["sensitivity"])
    print("Shanghai city-only WAPE (%):",
          base.score(np.array(result["baseline"]["actual"])[:, 13], {
              method: np.array(result["extension"][method])[:, 13]
              for method in ("holiday", "yesterday")}))
