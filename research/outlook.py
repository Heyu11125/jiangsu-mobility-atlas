"""Calendar and trend forecasts for monthly mean daily trips.

Run python research/outlook.py [--write]. Uses only this repository and NumPy.
The forecast vintage is December before the target year. Travel observations
may be one or two calendar years behind the target. No later trips enter fit.
"""
from __future__ import annotations
import argparse
import calendar
import csv
from datetime import date, timedelta
from functools import lru_cache
from io import StringIO
import json
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'web/data'
HERE = ROOT / 'research'
NAMES = '南京 无锡 徐州 常州 苏州 南通 连云港 淮安 盐城 扬州 镇江 泰州 宿迁 上海'.split()
SCOPES = ('delta', 'province', 'cross')
METHODS = ('repeat', 'flat', 'calendar', 'recent', 'damped')
CUTOFF = 2025
START = 2021
FIRST = 2020
PENALTY = 10.
DECAY = .5
CREDIT = 'Xu, Zheng, Xu & Ma (2026), DIMNet-CPC v3, https://doi.org/10.6084/m9.figshare.33154163.v3, CC BY 4.0. Aggregation and models by Heyu11125.'


def read(path):
    return json.loads(path.read_bytes())


PLANS = {int(y): row for p in ('holidays.json', 'outlook-holidays.json')
         for y, row in read(HERE / p).items()}


def dates(year):
    start = date(year, 1, 1)
    return [start + timedelta(i) for i in range(365 + calendar.isleap(year))]


def day(key):
    return date(int(key[:4]), int(key[4:6]), int(key[6:]))


def directions(scope):
    """Canonical row-major order, omitting diagonal and out-of-scope edges."""
    if scope not in SCOPES:
        raise ValueError(scope)
    n = 13 if scope == 'province' else 14
    return [(i, j) for i in range(n) for j in range(n)
            if i != j and (scope != 'cross' or 13 in (i, j))]


def from_tables(scope, domestic, shanghai, exclude=()):
    assert domestic.keys() == shanghai.keys()
    edges = directions(scope)
    def pick(local, border, i, j):
        if i == 13:
            return border[2 * j + 1]
        if j == 13:
            return border[2 * i]
        return local[i * 13 + j]

    result = {}
    for key in sorted(domestic):
        if key in exclude:
            continue
        values = [pick(domestic[key], shanghai[key], i, j) for i, j in edges]
        if None not in values:
            assert all(isinstance(v, int) and v >= 0 for v in values)
            result[day(key)] = np.asarray(values, dtype=np.float64)
    return result


def load(scope, exclude=()):
    return from_tables(scope, read(DATA / 'flows.json'), read(DATA / 'shanghai.json')['links'], exclude)


def monthly(days, values):
    """One matrix per year. Months with under 80% coverage stay unavailable."""
    months = np.array([d.month for d in days])
    counts = np.bincount(months, minlength=13)[1:]
    assert len(days) == len(values) and len(set(days)) == len(days)
    out = np.full((12, values.shape[1]), np.nan)
    for m, n in enumerate(counts, 1):
        if n * 5 >= 4 * calendar.monthrange(days[0].year, m)[1]:
            out[m - 1] = values[months == m].mean(axis=0)
    return out, counts


def history(rows, year):
    ds = sorted(d for d in rows if d.year == year)
    values = np.array([rows[d] for d in ds])
    months, counts = monthly(ds, values)
    return ds, values, months, counts


@lru_cache(None)
def calendar_codes(year):
    """Use each year's own published plan. Workdays take priority over weekends."""
    flags = {}
    plan = PLANS[year]
    for start, stop, code in plan['breaks']:
        a, b = date.fromisoformat(start), date.fromisoformat(stop)
        assert a <= b
        for i in range((b - a).days + 1):
            d = a + timedelta(i)
            if d.year == year:
                assert d not in flags
                flags[d] = (code, int(d == a), int(d == b))
    work = {date.fromisoformat(v) for v in plan['work']}
    assert not work.intersection(flags)
    return flags, work


@lru_cache(None)
def features(d, use_plan):
    # Month and weekday dummies are retained in the calendar-blind comparison.
    base = [1.] + [d.month == m for m in range(1, 13)] + [d.weekday() == w for w in range(7)]
    if not use_plan:
        return tuple(base)
    flags, work = calendar_codes(d.year)
    label, first, last = flags.get(d, ('', 0, 0))
    # Both Mid-Autumn/National joint breaks and National breaks share Golden Week.
    if label == 'combined':
        label = 'national'
    kinds = ('new', 'spring', 'qingming', 'labour', 'dragon', 'autumn', 'national')
    return tuple(base + [d in work, bool(label), first, last, d in flags and d.weekday() >= 5,
                         d not in flags and d + timedelta(1) in flags,
                         d not in flags and d - timedelta(1) in flags] +
                 [label == code for code in kinds])


def regression(years, *, use_plan=True, decay=DECAY, penalty=PENALTY):
    """Separate coefficients for every link, solved together with the same design."""
    last = max(years)
    x_parts, targets, weights = [], [], []
    for y, (ds, values, means, counts) in years.items():
        if not np.all(np.isfinite(means)) or np.any(means.mean(0) <= 0):
            raise ValueError(f'Cannot train on an incomplete year or inactive series: {y}')
        x_parts.extend(features(d, use_plan) for d in ds)
        targets.append(values / means.mean(0))
        weights.extend(decay ** (last - y) for d in ds)
    x = np.asarray(x_parts, dtype=float)
    w = np.asarray(weights)
    design = x.T * w
    regularizer = penalty * np.eye(x.shape[1])
    regularizer[0, 0] = 0
    return np.linalg.solve(design @ x + regularizer, design @ np.vstack(targets))


def shape(year, coef, use_plan):
    ds = dates(year)
    z = np.array([features(d, use_plan) for d in ds], dtype=float) @ coef
    # Constrain monthly means only. No fictitious daily future series is released.
    monthly_mean = np.maximum(monthly(ds, z)[0], 0.)
    assert (monthly_mean.mean(0) > 0).all()
    return monthly_mean / monthly_mean.mean(0)


def forecast(rows, cutoff, target, *, use_plan=True, decay=DECAY, penalty=PENALTY):
    """Enforce a travel-data cutoff. The next year's holiday plan is public at issue."""
    h = target - cutoff
    if h not in (1, 2) or not START <= cutoff <= CUTOFF:
        raise ValueError('Unsupported horizon or cutoff')
    train = {y: history(rows, y) for y in range(START, cutoff + 1)}
    last = train[cutoff][2]
    coef = regression(train, use_plan=use_plan, decay=decay, penalty=penalty)
    future = shape(target, coef, use_plan)
    historical = shape(cutoff, coef, use_plan)
    level = last.mean(axis=0)
    recent = last[6:].mean(0) / historical[6:].mean(0)
    slope = np.zeros_like(level)
    if cutoff > START:
        before = train[cutoff - 1][2]
        # Six matched months avoid Jan/Feb shifts. Ignore undefined log ratios.
        valid = (last[6:] > 0) & (before[6:] > 0)
        diff = np.log(np.divide(last[6:], before[6:], out=np.ones_like(last[6:]), where=valid))
        slope = np.ma.median(np.ma.array(diff, mask=~valid), axis=0).filled(0)
        slope[valid.sum(0) < 4] = 0
    drift = np.exp(sum(.5 ** j for j in range(1, h + 1)) * slope)
    predictions = {'repeat': last, 'flat': np.repeat(level[None], 12, axis=0),
                   'calendar': future * level, 'recent': future * recent,
                   'damped': future * (level * drift)}
    for x in predictions.values():
        assert x.shape == last.shape and (x >= 0).all() and np.isfinite(x).all()
    return predictions


def folds(h):
    return [(y - h, y) for y in range(START + h, CUTOFF + 1)]


def wape(actual, fitted):
    return float(np.abs(fitted - actual).sum() / actual.sum())


def peak_month(x):
    """A flat curve cannot identify a unique busiest month."""
    high = np.flatnonzero(x == np.max(x))
    return int(high[0] + 1) if len(high) == 1 else None


def quantize(arr):
    """Store modelled monthly rates in thousandths for reproducible sums."""
    return np.rint(arr * 1000).astype('int64').tolist()


def past_years(rows):
    years = {}
    for year in range(FIRST, CUTOFF + 1):
        _, values, monthly_mean, n = history(rows, year)
        raw = [None if np.isnan(m[0]) else np.rint(m * k).astype('int64').tolist()
               for m, k in zip(monthly_mean, n)]
        years[str(year)] = dict(n=n.tolist(), sums=raw,
                                total=values.sum(axis=0).astype('int64').tolist())
    return years


def csv_text(rows):
    out = StringIO()
    csv.writer(out, lineterminator='\n').writerows(rows)
    return out.getvalue().encode('utf-8')


def rounded(v, digits=5):
    return '' if v is None else round(float(v), digits)


def pack(scope, rows, *, parity_check=False):
    edges = directions(scope)
    panel = dict(version=1, scope=scope, cutoff=CUTOFF, edges=edges,
                 years=past_years(rows), fits={})
    for h in (1, 2):
        for c, y in folds(h) + [(CUTOFF, CUTOFF + h)]:
            est = forecast(rows, c, y)
            if parity_check:
                # Delete all outcomes after the cutoff, then refit from scratch.
                truncated = {d: r for d, r in rows.items() if d.year <= c}
                blind = forecast(truncated, c, y)
                for k in METHODS:
                    np.testing.assert_allclose(blind[k], est[k], rtol=1e-12, atol=1e-7)
            panel['fits'][f'{c}-{y}'] = {k: quantize(est[k]) for k in METHODS[2:]}
    return panel


def series(panel, mask):
    """Roll up only after fitting, keeping observed counts and estimates separate."""
    hist, fits = {}, {}
    for key, year in panel['years'].items():
        hist[int(key)] = np.asarray([
            np.nan if m is None else np.array(m)[mask].sum() / n
            for m, n in zip(year['sums'], year['n'])])
    for key, records in panel['fits'].items():
        c, y = map(int, key.split('-'))
        v = {'repeat': hist[c], 'flat': np.full(12, hist[c].mean())}
        for k in METHODS[2:]:
            v[k] = np.asarray(records[k])[:, mask].sum(axis=1) / 1000
        fits[c, y] = v
    return hist, fits


def change(now, then):
    return now.mean() / then.mean() - 1


def direction(r):
    # A change under 0.01% is treated as flat to absorb hand-off rounding.
    return 0 if abs(r) < 1e-4 else int(np.sign(r))


def evaluate(panel, tables):
    scope = panel['scope']
    edges = np.array(panel['edges'])
    views = {'all': edges[:, 0] >= 0}
    for i in sorted(set(edges[:, 0])):
        views['out_' + NAMES[i]] = edges[:, 0] == i
    if scope != 'province':
        views['上海_苏州'] = (np.sort(edges, axis=1) == [4, 13]).all(1)
    else:
        views['苏州_无锡'] = (np.sort(edges, axis=1) == [1, 4]).all(1)
    for name, mask in views.items():
        hist, fits = series(panel, mask)
        for y, means in hist.items():
            row = panel['years'][str(y)]
            n = sum(row['n'])
            raw_rate = np.array(row['total'])[mask].sum()/n
            ok = np.isfinite(means)
            level = means.mean() if ok.all() else None
            tables['outlook-history'].append([scope, name, y, n, int(ok.sum()), rounded(raw_rate),
                                              rounded(level), *[rounded(x if np.isfinite(x) else None) for x in means], CREDIT])
        for y in (2026, 2027):
            for k, values in fits[CUTOFF, y].items():
                change25 = change(values, hist[2025])
                year_ch = change(values, hist[2025] if y == 2026 else fits[CUTOFF, 2026][k])
                tables['outlook-projections'].append([scope, name, 'scenario', k, CUTOFF, y, rounded(values.mean()),
                                                        rounded(change25, 8), rounded(year_ch, 8), *map(rounded, values), CREDIT])
        for h in (1, 2):
            for k in METHODS:
                actual, fitted = [], []
                for c, y in folds(h):
                    ref, p = hist[y], fits[c, y][k]
                    actual.extend(ref)
                    fitted.extend(p)
                    real_peak, pred_peak = peak_month(ref), peak_month(p)
                    match = int(real_peak == pred_peak) if real_peak and pred_peak else None
                    tables['outlook-backtests'].append([scope, name, k, h, c, y, rounded(ref.mean()),
                                                        rounded(p.mean()), rounded(wape(ref, p), 8),
                                                        rounded(change(p, ref), 8), real_peak, pred_peak, match, CREDIT])
                    if h == 2:
                        true = change(ref, hist[y-1])
                        pred = change(p, fits[c, y-1][k])
                        tables['outlook-changes'].append([scope, name, k, c, y, rounded(true, 8),
                                                          rounded(pred, 8), rounded(abs(true-pred)*100, 6),
                                                          int(direction(pred) == direction(true)), CREDIT])
                tables['outlook-scores'].append([scope, name, k, h, len(actual), rounded(wape(np.array(actual), np.array(fitted)), 8), CREDIT])


def sensitivity(scope, tables, rows):
    """Compare calendar information, flagged dates, observation weights and shrinkage."""
    flags = read(DATA / 'audit.json')['national']
    excluded = set(flags['low']) | set(flags['thin'])
    cases = [('base', rows, {}), ('no_holiday_plan', rows, {'use_plan': False}),
             ('no_national_alerts', {d: r for d,r in rows.items() if d.strftime('%Y%m%d') not in excluded}, {}),
             ('equal_year_weights', rows, {'decay': 1.0}),
             ('less_penalty', rows, {'penalty': 1.0}),
             ('more_penalty', rows, {'penalty': 100.0})]
    for case, rr, options in cases:
        for h in (1, 2):
            a, p = [], []
            for c, y in folds(h):
                obs = history(rr, y)[2].sum(1)
                pred = forecast(rr, c, y, **options)['damped'].sum(1)
                a.extend(obs)
                p.extend(pred)
            months = forecast(rr, CUTOFF, CUTOFF+h, **options)['damped'].sum(1)
            tables['outlook-sensitivity'].append([scope, case, h, len(a), rounded(wape(np.array(a), np.array(p)), 8),
                                                  CUTOFF+h, rounded(months.mean()), int(np.argmax(months)+1),
                                                  rounded(months.max()), CREDIT])


def rail_table():
    raw = read(DATA / 'railhistory.json')
    result = [['series', 'period', 'ten_thousand_trips', 'basis', 'source']]
    for year, value, url in raw['jiangsu']:
        result.append(['jiangsu_rail_passengers', year, value, 'yearbook' if year == 2018 else 'annual_bulletin', url])
    for year, value in raw['shanghaiAnnual']:
        result.append(['shanghai_rail_departures', year, value, 'yearbook', raw['shanghaiYearbook']])
    for key, value, url in raw['shanghaiMonthly']:
        result.append(['shanghai_rail_departures', key, value, 'monthly_bulletin', url])
    r = raw['jiangsu2026']
    result.append(['jiangsu_rail_departures', '202601-202609', r['tenThousandTrips'], 'rounded_release', r['url']])
    return result


def generate(check=True):
    monthly_names = [f'm{m:02d}' for m in range(1,13)]
    prefix = ['network','series']
    tables = {
        'outlook-history': [prefix + ['year','complete_days','eligible_months','raw_mean_daily','equal_month_daily',
                                      *monthly_names, 'source']],
        'outlook-projections': [prefix + ['kind','method','last_flow_year','target','equal_month_daily','change_from_2025',
                                          'change_from_previous_year_or_scenario',*monthly_names, 'source']],
        'outlook-backtests': [prefix + ['method','gap_years','last_flow_year','target','reference','prediction',
                                        'monthly_wape','annual_relative_bias','reference_peak_month',
                                        'projected_peak_month','peak_hit','source']],
        'outlook-scores': [prefix + ['method','gap_years','months','pooled_monthly_wape','source']],
        'outlook-changes': [prefix + ['method','last_flow_year','target','reference_yoy','projected_yoy','error_pp',
                                      'direction_hit','source']],
        'outlook-sensitivity': [['network','variant','gap_years','months','pooled_monthly_wape','target',
                                 'equal_month_daily','peak_month','peak_daily','source']],
        'rail-history': rail_table()
    }
    files = {}
    for scope in SCOPES:
        rows = load(scope)
        panel = pack(scope, rows, parity_check=check)
        files[DATA / ('outlook'+scope+'.json')] = json.dumps(panel, separators=(',',':'), allow_nan=False).encode()
        evaluate(panel, tables)
        sensitivity(scope, tables, rows)
    files.update({ROOT / 'docs' / (name+'.csv'): csv_text(rows) for name,rows in tables.items()})
    return files


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--write', action='store_true', help='Replace the generated JSON and CSV outputs')
    args = ap.parse_args()
    files = generate()
    for file, raw in files.items():
        if args.write:
            file.write_bytes(raw)
        if file.read_bytes() != raw:
            raise ValueError('Different generated values: '+str(file))
        print('OK', file.name, len(raw), 'bytes')
    print('Verified all dates after each travel cutoff were removable without changing the forecast.')


if __name__ == '__main__':
    main()
