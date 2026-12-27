"""Independent checks for the calendar ridge and annual level forecasts.

Run python tests/outlook.py. Only the design encoding and data loader are
shared with the original fit. Rebuild the regression by augmented least squares
and the damped level with scalar medians, without using forecast().
"""
from datetime import date
import json
from math import log, exp
from pathlib import Path
from statistics import median
import sys

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'research'))
import outlook as model  # noqa: E402


def design(ds):
    return np.array([model.features(d, True) for d in ds], dtype=float)


def check_calendar():
    assert set(model.PLANS) == set(range(2021, 2028))
    assert model.features(date(2027, 1, 31), True)[20] == 1  # Sunday at work
    assert model.calendar_codes(2027)[0][date(2027, 2, 5)] == ('spring', 1, 0)
    assert model.calendar_codes(2027)[0][date(2027, 6, 9)] == ('dragon', 1, 1)
    assert model.calendar_codes(2027)[0][date(2027, 10, 7)] == ('national', 0, 1)
    assert len(model.dates(2024)) == 366
    for year in model.PLANS:
        flags, work = model.calendar_codes(year)
        assert model.PLANS[year]['source'].startswith('https://')
        assert work.isdisjoint(flags) and all(d.year == year for d in work)
        assert all(d.weekday() >= 5 for d in work)
    # A 30-day month must include at least 24 complete days.
    for n, ok in [(23, False), (24, True)]:
        ds = [date(2022, 4, k + 1) for k in range(n)]
        m, counts = model.monthly(ds, np.ones((n, 1)))
        assert counts[3] == n and bool(np.isfinite(m[3, 0])) == ok
    assert model.peak_month(np.ones(12)) is None


def independent_check(scope):
    panel = json.loads((ROOT / 'web/data' / f'outlook{scope}.json').read_bytes())
    raw = model.load(scope)
    rates = {}
    for y in range(2021, 2026):
        rates[y] = np.stack([np.mean([row for d, row in raw.items()
                                     if d.year == y and d.month == m], axis=0)
                             for m in range(1, 13)])
    errors = []
    for cutoff in range(2021, 2026):
        train = sorted(d for d in raw if 2021 <= d.year <= cutoff)
        assert max(train).year == cutoff
        x = design(train)
        b = np.stack([raw[d] / rates[d.year].mean(axis=0) for d in train])
        w = np.sqrt([.5 ** (cutoff - d.year) for d in train])[:, None]
        reg = np.sqrt(10.) * np.eye(x.shape[1])[1:]
        a = np.vstack([w * x, reg])
        rhs = np.vstack([w * b, np.zeros((len(reg), b.shape[1]))])
        coef = np.linalg.lstsq(a, rhs, rcond=None)[0]

        def monthly_shape(y):
            ds = model.dates(y)
            f = design(ds) @ coef
            avg = np.stack([f[[d.month == m for d in ds]].mean(0) for m in range(1, 13)])
            avg = avg.clip(min=0)
            return avg / avg.mean(0)

        current = rates[cutoff]
        baseline = current.mean(0)
        recent = current[6:].sum(0) / monthly_shape(cutoff)[6:].sum(0)
        trends = []
        for i in range(len(baseline)):
            logs = []
            if cutoff > 2021:
                for m in range(6, 12):
                    x1, x0 = current[m, i], rates[cutoff - 1][m, i]
                    if min(x1, x0) > 0:
                        logs.append(log(x1) - log(x0))
            trends.append(median(logs) if len(logs) >= 4 else 0.)
        for gap, factor in [(1, .5), (2, .75)]:
            target = cutoff + gap
            if cutoff < 2025 and target > 2025:
                continue
            name = f'{cutoff}-{target}'
            values = panel['fits'][name]
            curve = monthly_shape(target)
            drift = baseline * [exp(factor * g) for g in trends]
            for k, level in [('calendar', baseline), ('recent', recent), ('damped', drift)]:
                recalculated = curve * level
                packed = np.array(values[k]) / 1000
                err = float(np.abs(packed - recalculated).max())
                assert err < .0005002, (scope, name, k, err)
                errors.append(err)
                np.testing.assert_allclose(packed.mean(0), level, rtol=0, atol=.000501)
    assert len(errors) == 27
    print('PASS', scope, '9 vintages x 3 calendar variants, maximum rounding error',
          f'{max(errors):.8f} trips per day per direction')


if __name__ == '__main__':
    check_calendar()
    for scope in model.SCOPES:
        independent_check(scope)
