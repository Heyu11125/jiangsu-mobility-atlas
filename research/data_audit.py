"""Audit Jiangsu coverage, national scale and sensitivity without adjusting OD values.

Run after extract.py and the two hindcasts. Only derived diagnostics go into
the atlas. The national aggregate comparison is a scale check, not validation
of individual routes or a correction coefficient.
"""
from __future__ import annotations

from argparse import ArgumentParser
from collections import Counter
from datetime import date, timedelta
import json
from statistics import median
from pathlib import Path

import duckdb
import numpy as np
from openpyxl import load_workbook

from extract import FILES, DATA, JIANGSU, check_files, save_json

META = ("DIMNet-CPC_Metadata_and_Validation.xlsx", 68107297,
        "0931508298dcc8d69cb92de41245f251b07640845b880f86389a634b01b2b8aa")
# Ministry of Transport, 2025 statistical bulletin, in hundred-million trips.
# https://xxgk.mot.gov.cn/jigou/zhghs/202606/t20260618_4207752.html
ANNUAL_2025 = 66_857_000_000


def read(name):
    return json.loads((DATA / name).read_bytes())


def metadata(source):
    book = load_workbook(source / META[0], read_only=True, data_only=True)
    raw = list(book["Calibration_Anchors"].values)[1:]
    actual = {d.strftime("%Y%m%d"):round(v*10000) for kind,d,v,*_ in raw if kind.startswith("Direct")}
    assert len(actual) == 110 and len(raw)==119
    assert Counter(r[3] for r in raw if r[0].startswith("Direct")) == {"Training":88, "Hold-out validation":22}
    assert all(w == (3 if k=="Training" else None if k=="Hold-out validation" else 1)
               for _,_,_,k,w,*_ in raw)
    groups = {}
    for k,label,_,_,_,ref,est,*_ in list(book["External_Validation"].values)[1:]:
        assert not any(x in label for x in ["江苏", *[city[:-1] for city in JIANGSU]])
        groups.setdefault(k, []).append((ref,est))
    summary = []
    for k, rows in groups.items():
        wape = sum(abs(a-b) for a,b in rows)/sum(a for a,_ in rows)
        summary.append({"scale":k,"n":len(rows),"wape":round(wape,8)})
    assert [x["n"] for x in summary]==[35,9,11]
    book.close()
    return actual, summary


def national(db, anchors):
    aggregates = db.execute('select "Date", count(*), sum("Flow") from od group by 1 order by 1').fetchall()
    nat = {d:int(vol) for d,n,vol in aggregates}
    assert sum(n for _,n,_ in aggregates)==102212973
    assert list(nat)==sorted(read("flows.json"))
    ratio = {d:nat[d]/v for d,v in anchors.items()}
    mid = median(n for _,n,_ in aggregates)
    thin = {d:n for d,n,_ in aggregates if n<.60*mid}
    low = {d:round(r,8) for d,r in ratio.items() if r<.60}
    y2025 = sum(v for d,v in nat.items() if d.startswith("2025"))
    return {"anchorDays":len(anchors), "ratio":round(sum(nat[d] for d in anchors)/sum(anchors.values()),8),
            "medianRatio":round(median(ratio.values()),8),"minRatio":round(min(ratio.values()),8),
            "maxRatio":round(max(ratio.values()),8), "low":low, "medianRows":mid, "thin":thin,
            "annualOD":y2025, "annualRatio":round(y2025/ANNUAL_2025,8)}


def audit_routes(db, source):
    lookup = list(load_workbook(source / FILES[1][0], read_only=True).active.values)[1:]
    lookup.sort(key=lambda x: (x[0] not in JIANGSU, int(x[1])))
    assert [r[0] for r in lookup[:13]] == JIANGSU
    assert [[r[0],r[2]] for r in lookup[13:]] == read("names.json")
    db.execute("create table units(name varchar primary key,id smallint)")
    db.executemany("insert into units values (?,?)",[(r[0],i) for i,r in enumerate(lookup)])
    db.execute("""
        create temp table s as select "Date" d, "Origin" a, "Destination" b, l.id i, r.id j, "Flow" f
        from od left join units l on l.name="Origin" left join units r on r.name="Destination"
        where l.id<13 or r.id<13
    """)
    assert db.execute("""select count(*) from s where a is null or b is null or d is null or
        f is null or f<0 or f<>trunc(f) or not isfinite(f)""").fetchone()[0]==0
    assert db.execute("select 1 from s group by d,a,b having count(*)>1 limit 1").fetchone() is None
    rows = db.execute("""
        select case when i=j then 'self' when i<13 and j<13 then 'internal'
                    when i is null or j is null then 'unlisted' else 'external' end as scope,
               count(*),sum(f),countif(f=0)
        from s group by 1 order by 1
    """).fetchall()
    counts = {k:{"rows":n, "volume":int(f),"zero":z} for k,n,f,z in rows}
    assert [counts[k]["rows"] for k in ("internal","external","unlisted","self")]==[318431,9763128,113269,8]
    extra_names = db.execute("""
        select if(i is null,a,b) place,count(*),sum(f) from s where i is null or j is null
        group by 1 order by 3 desc,1
    """).fetchall()
    assert len(extra_names)==22
    counts["unlisted"]["units"] = len(extra_names)
    omitted = db.execute("""
        select d, if(i is null,2*j+1,2*i) as direction, count(*),sum(f)
        from s where i is null or j is null group by 1,2 order by 1,2
    """).fetchall()
    dates = sorted(read("flows.json"))
    limits = [[None]*26 for d in dates]
    offsets = {d:k for k,d in enumerate(dates)}
    for d,i,n,vol in omitted:
        limits[offsets[d]][i] = [n, int(vol)]
    extr = db.execute("""
        select d,a,b,f from s where i is null or j is null order by f desc,d,a,b limit 3
    """).fetchall()
    # Screen large positive extremes relative to the same directed series.
    # Observed dates only. Medians are retrospective, never model inputs.
    flags = db.execute("""
        with ag as (select i,j,count(*) n,median(f) med from s where i<>j group by i,j)
        select d,i,j,f,med,n from s join ag using(i,j)
        where n>=30 and f>=1000 and f>=100*med and med>0 order by d,i,j
    """).fetchall()
    print("Largest out-of-lookup entries:",extr)
    print("Flagged, first two by volume:", sorted(flags,key=lambda x:-x[3])[:2])
    print("External pair support:", db.execute("""
       select count(*),countif(n=2043),min(n),median(n) from
       (select i,j,count(*) n from s where (i<13 and j>=13) or (j<13 and i>=13) group by i,j)
    """).fetchone())
    return counts, limits, flags
def sensitivity(nat):
    base = read("hindcast.json")
    model = read("calendar.json")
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


def local_calendar():
    raw = read("flows.json")
    start, end = date(2020,1,1), date(2025,12,31)
    days = [start+timedelta(days=i) for i in range((end-start).days+1)]
    stats, missing, partial = {}, [], {}
    for day in days:
        k = day.strftime("%Y%m%d")
        rec = stats.setdefault(k[:4],{"days":0,"full":0,"partial":0,"missing":0,"retained":0,
                                     "volume":0,"fullVolume":0})
        rec["days"] += 1
        if k not in raw:
            rec["missing"] += 1
            if missing and missing[-1][1]+timedelta(days=1)==day:
                missing[-1][1] = day
            else:
                missing.append([day,day])
            continue
        row = [x for x in raw[k] if x is not None]
        rec["volume"] += sum(row)
        rec["retained"] += len(row)
        if len(row)!=156:
            rec["partial"] += 1
            partial[k] = len(row)
        else:
            rec["full"] += 1
            rec["fullVolume"] += sum(row)
    assert sum(r["full"] for r in stats.values())==2029 and len(partial)==14
    assert sum(156-k for k in partial.values())==277
    gaps = [[a.strftime("%Y%m%d"),b.strftime("%Y%m%d")] for a,b in missing]
    return {"annual":stats,"gaps":gaps,"partial":partial}


def run(source):
    anchors, validation = metadata(source)
    db = duckdb.connect(config={"threads":4, "memory_limit":"1200MB"})
    db.read_parquet(str(source / FILES[0][0])).create_view("od")
    nat = national(db, anchors)
    counts, excluded, extremes = audit_routes(db, source)
    # Compare the entire archive with a national scope that mirrors the atlas.
    # Keep these as printed diagnostics. They must not rescale city estimates.
    nationwide = db.execute("""
        select "Date", sum("Flow"),
               sum("Flow") filter(where a.id is not null and b.id is not null and a.id<>b.id)
        from od left join units a on a.name="Origin" left join units b on b.name="Destination"
        group by 1
    """).fetchall()
    reference = sum(anchors.values())
    all_sum = int(sum(raw for d,raw,inside in nationwide if d in anchors))
    in_sum = int(sum(inside for d,raw,inside in nationwide if d in anchors))
    print("110 dates. All rows, lookup intercity, reference:",all_sum,in_sum,reference)
    print("Ratios:",all_sum/reference,in_sum/reference)
    print("2025 lookup intercity:",int(sum(s for d,raw,s in nationwide if d[:4]=='2025')))
    assert round(all_sum/reference,8)==nat["ratio"]
    db.close()
    audit = {**local_calendar(), "counts":counts, "national":nat, "validation":validation,
             "extremes":extremes, "sensitivity":sensitivity(nat)}
    assert sum(r["volume"] for r in audit["annual"].values())==counts["internal"]["volume"]
    assert sum(1 for d in excluded if any(d))==2043
    assert sum(x[1] for d in excluded for x in d if x)==counts["unlisted"]["volume"]
    save_json(DATA / "audit.json",audit)
    save_json(DATA / "omitted.json",excluded)
    print("National diagnostics:",nat)
    print("Validation:",validation)
    print("Gaps:",audit["gaps"],"Outlier flags:",len(extremes),"Sensitivity:",audit["sensitivity"])


if __name__=="__main__":
    p = ArgumentParser(description=__doc__)
    p.add_argument("source",type=Path)
    p.add_argument("--download", action="store_true")
    args = p.parse_args()
    check_files(args.source,args.download,[*FILES,META])
    run(args.source)
