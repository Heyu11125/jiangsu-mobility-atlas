"""Compare all directions returned by the website's daily map query with the source.

This is read-only. The Node fixture exercises the same decoding, date lookup,
rankings and shares used by the map. It emits signed 32-bit cells in calendar
order, including -1 for every unknown or inapplicable counterpart.
"""
from argparse import ArgumentParser
from datetime import date
from pathlib import Path
import json
import subprocess

import duckdb
import numpy as np
from openpyxl import load_workbook

from extract import DATA, FILES, JIANGSU, check_files


def check(source, expanded=False):
    check_files(source, False)
    wb = load_workbook(source / FILES[1][0], read_only=True)
    labels = {name:en for name, _, en in list(wb.active.values)[1:]}
    wb.close()
    outside = json.loads((DATA / "names.json").read_bytes())
    units = JIANGSU + [name for name, _ in outside]
    assert len(units) == len(set(units)) == 366 and set(units) == set(labels)
    assert all(labels[name] == en for name, en in outside)

    n = 14 if expanded else 13
    if expanded:
        # The display puts Shanghai directly after the Jiangsu cities.
        # Derive the index independently from the official source names.
        j = units.index("上海市")
        units[13], units[j] = units[j], units[13]
        assert units[j] == "北京市"

    origin = date(2020, 1, 1)
    n_days = (date(2026, 1, 1) - origin).days
    db = duckdb.connect(config={"threads":4, "memory_limit":"1GB"})
    db.read_parquet(str(source / FILES[0][0])).create_view("od")
    db.execute("create table place(name varchar primary key, idx smallint)")
    db.executemany("insert into place values (?, ?)", [(s, i) for i,s in enumerate(units)])
    # Join by name in the shipped index. Build each inbound and outbound view
    # independently of the extraction script, from the original OD tuples.
    db.execute(f"""
        create temp table routes as
        select strptime("Date", '%Y%m%d')::date - date '2020-01-01' as day_index,
               a.idx as departure, b.idx as arrival, "Flow"::integer as value
        from od join place a on a.name = "Origin"
                join place b on b.name = "Destination"
        where a.idx <> b.idx and least(a.idx,b.idx) < {n}
    """)
    counts = db.execute(f"""
        select count(*), count(distinct day_index), countif(greatest(departure,arrival)<{n}),
               min(day_index), max(day_index), min(value)
        from routes
    """).fetchone()
    total, inner = (11432471, 371490) if expanded else (10081559, 318431)
    assert counts[:5] == (total,2043,inner,0,n_days-1) and counts[5] >= 0
    expected = np.full((n*2,n_days,366), -1, dtype="<i4")
    for side,(city,other) in enumerate([("departure","arrival"),("arrival","departure")]):
        rows = db.execute(f"""
            select 2*{city}+{side} as slot, day_index, {other} as peer, value
            from routes where {city}<{n}
        """).fetchnumpy()
        expected[rows["slot"],rows["day_index"],rows["peer"]] = rows["value"]
        del rows
    db.close()
    assert np.count_nonzero(expected>=0) == counts[0]+counts[2]
    helper = Path(__file__).resolve().parents[1] / "tests" / "daily-cells.cjs"
    flags = ["--include-shanghai"] if expanded else []
    buf = subprocess.check_output(["node",str(helper),*flags])
    display = np.frombuffer(buf,dtype="<i4").reshape(expected.shape)
    if not np.array_equal(expected,display):
        k,t,j = np.argwhere(expected != display)[0]
        d = date.fromordinal(origin.toordinal()+int(t))
        raise AssertionError((d,units[k//2],["out","in"][k%2],units[j],
                              int(expected[k,t,j]),int(display[k,t,j])))
    print(f"PASS: {n_days*2*n:,} map queries, {expected.size:,} positions, "
          f"{counts[0]:,} distinct source records. No value or missingness differences.")


if __name__=="__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("source",type=Path)
    parser.add_argument("--include-shanghai", action="store_true")
    args = parser.parse_args()
    check(args.source, args.include_shanghai)
