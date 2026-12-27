"""Re-aggregate external comparisons and stress-test a uniform multiplier.

Only summary statistics are printed. Source workbook observations are not
redistributed. This is a sensitivity check on the authors' comparison set,
not an assessment of actual Jiangsu travel or a proposed rescaling.
"""
from argparse import ArgumentParser
from collections import defaultdict
from math import isclose
from pathlib import Path

import duckdb
from openpyxl import load_workbook

from data_audit import META
from extract import FILES, check_files

# Province prefixes for the regions represented in the comparison workbook.
PROVINCES = {
    "天津市":12, "河北省":13, "内蒙古自治区":15, "辽宁省":21, "黑龙江省":23, "浙江省":33,
    "广东省":44, "广西壮族自治区":45, "云南省":53, "甘肃省":62, "新疆维吾尔自治区":65,
}


def sheet(path, title=None):
    book = load_workbook(path,read_only=True,data_only=True)
    rows = list((book[title] if title else book.active).values)[1:]
    book.close()
    return rows


def national(db, anchors):
    series = dict(db.execute('select "Date", sum("Flow") from od group by 1').fetchall())
    direct = {d.strftime("%Y%m%d"):round(v*10000) for k,d,v,*_ in anchors if k.startswith("Direct")}
    months = {d.strftime("%Y%m"):round(v*10000) for k,d,v,*_ in anchors if k.startswith("Selected")}
    assert (len(direct),len(months)) == (110,9)
    assert {d[:6] for d in direct}.isdisjoint(months)
    monthly = {m:sum(v for d,v in series.items() if d.startswith(m)) for m in months}
    for group,ref,est in [("Direct days",direct,series),("Selected months",months,monthly)]:
        ratios = [est[d]/ref[d] for d in ref]
        ratio = sum(est[d] for d in ref)/sum(ref.values())
        print(group, len(ref), f"total ratio {ratio:.6%}, range {min(ratios):.6%} to {max(ratios):.6%}")


def regional(db, lookup, city_labels):
    db.execute("create table units (name varchar primary key, prefix integer)")
    db.executemany("insert into units values (?,?)",[(s,int(n)//10000) for s,n,_ in lookup])
    db.execute("""
        create temp table base as
        select "Date" d, "Origin" as a, "Destination" as b, "Flow" as f,
               u.prefix as i, v.prefix as j
        from od left join units u on u.name="Origin" left join units v on v.name="Destination"
        where "Date">='20240101'
    """)
    prov = db.execute("""
        select d, p, sum(f), sum(f) filter (where both_ends) from (
          select d,i p,f,(j is not null and a<>b) both_ends from base where i is not null
          union all
          select d,j p,f,(i is not null and a<>b) both_ends from base where j is not null and j is distinct from i
        ) group by 1,2
    """).fetchall()
    city = db.execute("""
        select d, place, sum(f), sum(f) filter (where both_ends) from (
          select d,a place,f,(j is not null and a<>b) both_ends from base
          union all
          select d,b place,f,(i is not null and a<>b) both_ends from base
        ) where place in ? group by 1,2
    """,[city_labels]).fetchall()
    db.execute("drop table base")
    return prov,city


def bilateral(db, examples):
    labels = sorted({name for r in examples if r[0]=="OD pair" for name in r[1].split("—")})
    rows = db.execute("""
        select "Date"[:4] yr, least("Origin","Destination") as a,
               greatest("Origin","Destination") as b, sum("Flow")
        from od where "Origin" in ? and "Destination" in ?
        group by 1,2,3
    """,[labels,labels]).fetchall()
    dates = dict(db.execute('select "Date"[:4],count(distinct "Date") from od group by 1').fetchall())
    return {(y,a,b):s/dates[y] for y,a,b,s in rows}


def run(source):
    check_files(source,False,[*FILES,META])
    comparisons = sheet(source/META[0],"External_Validation")
    db = duckdb.connect(config={"threads":4, "memory_limit":"1GB"})
    db.read_parquet(str(source/FILES[0][0])).create_view("od")
    national(db, sheet(source/META[0],"Calibration_Anchors"))
    pairs = bilateral(db,comparisons)
    city_labels = sorted({r[1] for r in comparisons if r[0]=="Prefectural aggregate"})
    prov,city = regional(db,sheet(source/FILES[1][0]),city_labels)
    db.close()
    by_group = defaultdict(list)
    for k,label,start,end,_,ref,published,rule,*_ in comparisons:
        d,e = start.strftime("%Y%m%d"),end.strftime("%Y%m%d")
        if k=="OD pair":
            assert d[4:]=="0101" and e==d[:4]+"1231"
            value = pairs[(d[:4],*sorted(label.split("—")))]
            matched=value
        else:
            region = k=="Provincial aggregate"
            key = PROVINCES[label] if region else label
            assert ("internal provincial" in rule)==region
            series = [(v,w) for t,s,v,w in (prov if region else city) if s==key and d<=t<=e]
            assert len(series)==(end-start).days+1
            value = sum(v for v,w in series)
            matched = sum(w for v,w in series)
        assert isclose(value,published,rel_tol=0,abs_tol=0.001), (k,label,d,e,published,value)
        by_group[k].append((ref,value,matched))
    assert sum(map(len,by_group.values()))==len(comparisons)==55
    print("Reconstructed all 55 workbook estimates from released OD rows.")
    for k,rows in by_group.items():
        s = sum(r for r,v,w in rows)
        bias = sum(v-r for r,v,w in rows)/s
        wape = [sum(abs(f*v-r) for r,v,w in rows)/s for f in [1,1.31]]
        lookup_wape = sum(abs(w-r) for r,v,w in rows)/s
        print(k,len(rows),f"aggregate bias {bias:+.4%}, WAPE {wape[0]:.4%}, "
              f"at 1.31x {wape[1]:.4%}, lookup intercity only {lookup_wape:.4%}")


if __name__=="__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("source",type=Path)
    run(parser.parse_args().source)
