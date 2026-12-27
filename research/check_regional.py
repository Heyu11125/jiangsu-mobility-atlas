"""Cross-check the regional experiment against the pinned source rows.

Use python research/check_regional.py PATH_TO_SOURCES
The normal build needs only Node. This independent path needs the environment
from requirements-rebuild.txt, the v3 Parquet file and the published lookup.
"""
from datetime import date, timedelta
from fractions import Fraction
import json
from pathlib import Path
import argparse
import duckdb
from openpyxl import load_workbook
from extract import DATA, FILES, JIANGSU, check_files

HERE = Path(__file__).resolve().parent


def read(p):
    return json.loads(p.read_text(encoding="utf-8"))


def run(source):
    check_files(source, False)
    units = load_workbook(source / FILES[1][0], read_only=True)
    names = {r[0] for r in list(units.active.values)[1:]}
    units.close()
    assert len(names) == 366 and set(JIANGSU) <= names
    saved = read(DATA / "regional.json")
    ref = read(HERE / "regional-sources.json")
    dates = []
    for year, info in read(HERE / "holidays.json").items():
        for start, end, name in info["breaks"]:
            a, b = date.fromisoformat(start), date.fromisoformat(end)
            if name != "new" and (b-a).days >= 2:
                while a <= b:
                    dates.append((a.strftime("%Y%m%d"), year+"-"+name))
                    a += timedelta(days=1)
    assert len(dates) == saved["days"] == 79 and len(set(dates)) == 79
    db = duckdb.connect(config={"threads": 4, "memory_limit": "1GB"})
    db.read_parquet(str(source / FILES[0][0])).create_view("od")
    db.execute("create table holidays (d varchar primary key, event varchar)")
    db.executemany("insert into holidays values(?,?)", dates)
    db.execute("create table places (name varchar primary key, js boolean)")
    db.executemany("insert into places values(?,?)", [(n, n in JIANGSU) for n in sorted(names)])
    db.execute("""
        create temp table cuts as
        select h.event, h.d, Origin as a, Destination as b, Flow::bigint as f,
               u.js as ua, v.js as ub,
               count(*) over (partition by Origin, Destination) as frequency
        from od join holidays h on od.Date=h.d
          left join places u on u.name=Origin
          left join places v on v.name=Destination
        where (u.js or v.js) and Origin<>Destination
    """)
    assert db.execute("select count(*)-count(distinct (a,b,d)) from cuts").fetchone()[0] == 0
    assert db.execute("select count(*) from cuts where ua and ub").fetchone()[0] == 156*len(dates)
    for series, cond, out in [("suzhou", "a='苏州市' or b='苏州市'", "a='苏州市'"),
                              ("jiangsu", "ua", "true")]:
        z = saved[series]
        q = db.execute(f"""
          with subset as (
            select *, ua is not null and ub is not null as ok, ua and ub as js,
                   {out} as outward from cuts where {cond}
          )
          select event, sum(f) filter(ok), sum(f) filter(js),
                 sum(f) filter(ok and outward), coalesce(sum(f) filter(ok and not outward),0),
                 sum(f) filter(ok and frequency=79),
                 count(*) filter(ok and not js), count(*) filter(not ok),
                 coalesce(sum(f) filter(not ok),0),
                 count(distinct (a,b)) filter(ok and not js and frequency=79)
          from subset group by 1
        """).fetchall()
        assert len(q) == 15
        rows = {k: tuple(v) for k, *v in q}
        refmap = {r["key"]: round(r["w"]*10000) for r in ref["windows"] if r["series"] == series}
        assert set(refmap) == {r["key"] for r in z["rows"]}
        assert set(rows) == set(refmap) | {r["key"] for r in z["excluded"]}
        for r in z["rows"]:
            v = tuple(r[k] for k in ("atlas", "local", "out", "in", "fixed", "externalCells",
                                     "unlisted", "extra")) + (z["kept"],)
            assert v == rows[r["key"]], (r["key"], v, rows[r["key"]])
            assert r["obs"] == refmap[r["key"]]
        tr = [k for k in refmap if not k.startswith("2025-")]
        test = [k for k in refmap if k.startswith("2025-")]
        k = Fraction(sum(refmap[t] for t in tr), sum(rows[t][0] for t in tr))
        err = sum(abs(k*rows[t][0]-refmap[t]) for t in test) / sum(refmap[t] for t in test)
        assert abs(z["k"]-float(k)) < 5.01e-10
        assert abs(z["all"]["scaled"]["wape"]-float(err)) < 5.01e-10
        print(series, len(tr), "+", len(test), "railway windows matched, WAPE", f"{float(err):.6%}")
    print("Verified against", db.execute("select count(*) from cuts").fetchone()[0],
          "Jiangsu intercity rows across 79 holiday dates.")
    db.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    run(parser.parse_args().source)
