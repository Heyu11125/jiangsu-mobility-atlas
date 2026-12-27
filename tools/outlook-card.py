"""Regenerate the README figure from the published tables, without packages."""
from pathlib import Path
from html import escape
from csv import DictReader
import argparse

DOCS = Path(__file__).resolve().parents[1] / 'docs'


def rows(table):
    with (DOCS / f'outlook-{table}.csv').open(encoding='utf8') as f:
        return [r for r in DictReader(f)
                if r['network'] == 'delta' and r['series'] == 'all'
                and r.get('method', 'damped') == 'damped' and r.get('gap_years', '2') == '2']


def draw():
    levels = {int(row.get('year') or row.get('target')): float(row['equal_month_daily']) / 1e6
              for row in rows('history') + rows('projections') if row['equal_month_daily']}
    hits = sum(int(r['direction_hit']) for r in rows('changes'))
    folds = rows('backtests')
    wape = float(rows('scores')[0]['pooled_monthly_wape'])
    assert list(levels) == list(range(2021, 2028)) and len(folds) == 3
    teal, gold, mid, light = '#54dfcd', '#ffc07c', '#a9c3d4', '#f4faff'
    xml = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 418" width="1120" height="418" role="img" aria-labelledby="title description">',
           '<title id="title">Jiangsu and Shanghai annual mobility outlook</title>',
           f'<desc id="description">Five years of estimated daily trips and two conditional projections. The damped scenario matched the direction in {hits} of 3 historical comparisons.</desc>',
           '<defs><pattern id="stripe" patternUnits="userSpaceOnUse" width="8" height="8" patternTransform="rotate(40)"><rect width="8" height="8" fill="#5d4637"/><rect width="4" height="8" fill="#ffc07c"/></pattern></defs>',
           '<rect width="1120" height="418" fill="#0c1e2d" rx="20"/>',
           '<g font-family="Segoe UI, Helvetica, Arial, sans-serif">']

    def label(x, y, text, size=18, color=mid, weight=400, anchor='start'):
        halo = ' paint-order="stroke" stroke="#0c1e2d" stroke-width="5"' if size == 19 else ''
        xml.append(f'<text x="{x}" y="{y}" font-size="{size}" text-anchor="{anchor}" font-weight="{weight}" fill="{color}"{halo}>{escape(text)}</text>')

    def line(x1, y1, x2, y2):
        xml.append(f'<path d="M{x1} {y1}L{x2} {y2}" stroke="#335064"/>')

    label(40, 44, 'JIANGSU + SHANGHAI    /    182 DIRECTED ROUTES', 16, teal, 650)
    label(40, 85, 'Daily trips by year', 30, light, 650)
    label(40, 113, 'Millions per day, equally weighted across months', 17)
    line(666, 32, 666, 352)
    for tick in [0, 3, 6, 9]:
        y = 320 - tick * 18
        label(52, y + 6, str(tick), 16, mid, 400, 'end')
        line(65, y, 634, y)
    for i, (year, value) in enumerate(levels.items()):
        x = 106 + 81 * i
        h = value * 18
        color = teal if year <= 2025 else gold
        fill = '#40bfae' if year <= 2025 else 'url(#stripe)'
        xml.append(f'<rect x="{x-23}" y="{320-h:.3f}" width="46" height="{h:.3f}" fill="{fill}" rx="4"/>')
        label(x, f'{310-h:.2f}', f'{value:.2f}', 19, color, 650, 'middle')
        label(x, 345, str(year), 17, mid if year <= 2025 else gold, 500, 'middle')
    label(703, 44, 'HISTORICAL CHECKS   /   36 MONTHS', 16, teal, 650)
    label(703, 85, 'Two-year data gap', 28, light, 650)
    label(703, 125, f'{wape:.2%}  pooled monthly WAPE', 21, light, 650)
    label(703, 170, 'Target', 16)
    label(914, 170, 'WAPE', 16, mid, 400, 'end')
    label(1076, 170, 'YoY direction', 16, mid, 400, 'end')
    for i, (fold, change) in enumerate(zip(folds, rows('changes'))):
        assert fold['target'] == change['target']
        y = 206 + i * 39
        hit = bool(int(change['direction_hit']))
        line(703, y-25, 1076, y-25)
        label(703, y, fold['target'], 18, light)
        label(914, y, f"{float(fold['monthly_wape']):.2%}", 18, light, 500, 'end')
        label(1076, y, 'Match' if hit else 'Miss', 18, teal if hit else gold, 600, 'end')
    label(703, 334, f'Direction matched in {hits} of 3 tests.', 21, gold, 600)
    line(40, 366, 1076, 366)
    label(40, 396, '2021–25  ·  DIMNet-CPC v3 estimates', 17, teal, 500)
    label(406, 396, '2026–27  ·  Damped trend scenario using data through 2025', 17, gold, 500)
    xml.append('</g></svg>')
    return ('\n'.join(xml)+'\n').encode()


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--write', action='store_true')
    target = DOCS / 'outlook.svg'
    svg = draw()
    if p.parse_args().write:
        target.write_bytes(svg)
    assert target.read_bytes() == svg, 'Rebuild the outlook chart with --write'
    print('PASS', target.name)
