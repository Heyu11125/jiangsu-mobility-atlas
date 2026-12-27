"""Build Shanghai as a focus city without rewriting the 13-city series.

Run after extract.py: python research/shanghai.py ../atlas-sources
Read-only by default. Add --write to update the three public data files.
"""
import argparse
import gzip
import json
from pathlib import Path
import duckdb
from openpyxl import load_workbook
import numpy as np
from extract import DATA, FILES, JIANGSU, check_files, pack


def load_text(name):
    return json.loads((DATA / name).read_bytes())


def verify_or_save(name, raw, write):
    path = DATA / name
    if write:
        path.write_bytes(raw)
    else:
        saved = path.read_bytes()
        if name.endswith(".bin"):
            assert gzip.decompress(raw) == gzip.decompress(saved), name
        else:
            assert raw == saved, name


def check(source, write):
    check_files(source, False)
    days = sorted(load_text("flows.json"))
    names = JIANGSU + [x[0] for x in load_text("names.json")]
    book = load_workbook(source / FILES[1][0], read_only=True)
    listed = list(book.active.values)[1:]
    book.close()
    listed.sort(key=lambda x: (x[0] not in JIANGSU, int(x[1])))
    assert names == [r[0] for r in listed]
    sh = names.index("上海市")
    assert len(names) == 366 and len(days) == 2043 and sh == 85
    db = duckdb.connect(config={"threads": 4, "memory_limit": "1GB"})
    db.read_parquet(str(source / FILES[0][0])).create_view("original")
    db.execute("create table units (name varchar primary key, i smallint)")
    db.executemany("insert into units values(?,?)", [(n, i) for i, n in enumerate(names)])
    db.execute("create table days (d varchar primary key, t smallint)")
    db.executemany("insert into days values(?,?)", [(d, i) for i, d in enumerate(days)])
    db.execute("""
        create temp table s as
        select d, t, k, p, i, f
        from (
          select "Date" as d, if(Origin='上海市',0,1) as k,
                 if(Origin='上海市',Destination,Origin) as p, Flow as f
          from original where Origin='上海市' or Destination='上海市'
        ) left join units on p=name left join days using(d)
    """)
    stats = db.execute("""
       select count(*),countif(i is null),countif(i=?),countif(i<13),
              countif(i>=13 and i<>?),countif(t is null),countif(f is null or f<0 or
              f<>trunc(f) or not isfinite(f)),count(distinct (d,k,p)) from s
    """, [sh,sh]).fetchone()
    raw, unlisted, same, links, other, no_day, bad, unique = stats
    assert raw == unique == 1448764 and same == 4 and links == 53059 and not (no_day or bad)
    assert raw == unlisted + same + links + other
    # Index k=0 leaves Shanghai, k=1 arrives in Shanghai.
    records = db.execute("select t,k,i,f::integer as v from s where i<>?",[sh]).fetchnumpy()
    x = np.full((2, len(days), len(names)), -1, dtype=np.int32)
    x[records["k"],records["t"],records["i"]] = records["v"]
    assert (x>=0).sum() == links+other and (x[:,:,sh] == -1).all()
    # One chronological stripe per event date. Interleaved as Jiangsu -> Shanghai,
    # Shanghai -> Jiangsu for each Jiangsu city, matching the existing bin numbers.
    panel = x[::-1,:,:13].transpose(1,2,0).reshape(len(days),26)
    counts = (panel >= 0).sum(axis=1)
    assert (counts==26).sum() == 2030
    outliers = db.execute("""
        with g as (
            select k,i,count(*) n,median(f) m from s where i>=13 and i<>? group by k,i
        )
        select d,k,i,f::integer,m,n from s join g using(k,i)
        where n>=30 and f>=1000 and f>=100*m and m>0 order by d,k,i
    """,[sh]).fetchall()
    flags = [[d,sh if not k else i,i if not k else sh,f,m,n] for d,k,i,f,m,n in outliers]
    omitted = [[None,None] for d in days]
    for t,k,n,s in db.execute("""
        select t,k,count(*),sum(f) from s where i is null group by t,k
    """).fetchall():
        omitted[t][k]=[n,int(s)]
    db.close()
    archive = {
        "lookupId":sh,
        "counts":{"raw":raw,"unlisted":unlisted,"self":same,"jiangsu":links,"other":other},
        "links":{d:[None if v<0 else int(v) for v in row] for d,row in zip(days,panel,strict=True)},
        "omitted":omitted,"extremes":flags
    }
    for k in range(2):
        # Slot 72 is Shanghai itself, always absent. The unchanged 353-slot
        # lookup makes off-region identifiers comparable with bins 00..25.
        verify_or_save(f"outside/{26+k}.bin",pack(x[k,:,13:]),write)
    raw_json=json.dumps(archive,ensure_ascii=False,separators=(",",":"),allow_nan=False)
    verify_or_save("shanghai.json",raw_json.encode("utf-8"),write)
    print(archive["counts"], "flagged",len(flags))
    print("Fully observed Jiangsu–Shanghai days:", int((counts==26).sum()))
    print("Joined listed intercity records:",10081559+other)


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source",type=Path)
    parser.add_argument("--write",action="store_true")
    args=parser.parse_args()
    check(args.source,args.write)
