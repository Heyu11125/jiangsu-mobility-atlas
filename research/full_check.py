"""Compare every day and every row in the two public v3 formats.

Run with Python 3.12 after extract.py. Place the six original ZIP archives in
SOURCE/years, or specify --download. No extraction of XLSX files to disk.
The fast XML reader is intentionally specific to the checked workbook layout.
It rejects unfamiliar rows. See crosscheck.py for an independent openpyxl path.
"""
from __future__ import annotations

from argparse import ArgumentParser
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache
import hashlib
from html import unescape
from io import BytesIO
from pathlib import Path
import re
from shutil import copyfileobj
from urllib.request import urlopen
from zipfile import ZipFile

import numpy as np

# Figshare's published file checksums. These check the transfer of public data.
MANIFEST = {
    2020:"56a3319b8606c16530ea3465fc967b8b", 2021:"daaabc82a253ff9dba79badf60a6693e",
    2022:"23bf61328ea1a6fa6611cb046fa26b91", 2023:"1a49fcdded53a2ea0948a9f8636c1958",
    2024:"ad7347d7bbcba53a271ac799d8e49321", 2025:"64e9673ec5827d19c0a84712aac89b38",
}
# Locally observed SHA-256 of each complete ZIP after the Figshare MD5 check.
SHA256 = {
    2020:"d4d8209ed9b780e8a416f402c39d8e6e813ab8c5a0ea495bafeb822d7a6689ee",
    2021:"faca2d4a912ae3eb6f1b61f90e894d22b3ce7f077296a1381384396517b7a013",
    2022:"f1e586ccfc57ec230561fc54b4d6767ba0ededc976ad5c48e0d775ab44f15f00",
    2023:"20c7c66d68154678fcc21e8b39ff87523427bc9f1572607ed3d389117803f259",
    2024:"ce1fff7eab04a673c7de2ab0753a7b0a3a0d16a2f3be592c4678d24dead935cc",
    2025:"4f83074b396f730b39eaa6874bdc46c0da6d8dea59534b5206b180e07522164e",
}
ROW = re.compile(
    rb'<row r="(\d+)"><c r="A\1" t="inlineStr"><is><t>([^<]+)</t></is></c>'
    rb'<c r="B\1" t="inlineStr"><is><t>([^<]+)</t></is></c>'
    rb'<c r="C\1" t="n"><v>([0-9]+)</v></c></row>'
)


def annual_file(root, year, download):
    from crosscheck import ARCHIVES
    number, size = ARCHIVES[year]
    path = root / "years" / f"DIMNet-CPC_daily_excel_{year}v1.0.zip"
    def verify(p):
        if p.stat().st_size != size:
            raise ValueError(f"Unexpected size: {p.name}")
        for kind, digests in [("md5",MANIFEST), ("sha256",SHA256)]:
            with p.open("rb") as f:
                if hashlib.file_digest(f,kind).hexdigest()!=digests[year]:
                    raise ValueError(f"Archive {kind} mismatch: {p.name}")
    if not path.exists() and download:
        path.parent.mkdir(parents=True,exist_ok=True)
        temp = path.with_suffix(".part")
        with urlopen(f"https://ndownloader.figshare.com/files/{number}",timeout=900) as r:
            with temp.open("wb") as f:
                copyfileobj(r,f,length=1024*1024)
        verify(temp)
        temp.replace(path)
    else:
        verify(path)
    return path


@lru_cache(maxsize=2)
def year_zip(path):
    return ZipFile(path)


def codes_from_daily(raw, names):
    """One unique integer per (origin, destination, integer volume) triple.

    Nine bits suffice per unit and 32 bits for volume. Sorting preserves the
    multiplicity of identical triples as well as zero-valued records.
    """
    with ZipFile(BytesIO(raw)) as book:
        sheets = [n for n in book.namelist() if re.fullmatch(r"xl/worksheets/sheet\d+\.xml",n)]
        assert sheets == ["xl/worksheets/sheet1.xml"]
        xml = book.read(sheets[0])
    header, body = xml.split(b"</row>",1)
    assert re.findall(b"<t>([^<]+)</t>",header)==[b"Origin",b"Destination",b"Flow"]
    body = body.split(b"</sheetData>",1)[0]
    table = ROW.findall(body)
    assert len(table)==body.count(b'<row ')==body.count(b'</row>')
    assert len(table)*3==body.count(b'<c ')
    assert table and all(int(row[0])==i for i,row in enumerate(table,2))
    for key in {k for _,a,b,_ in table for k in (a,b)}:
        if key not in names:
            names[key]=names[unescape(key.decode("utf-8"))]
    def encode(row):
        _,a,b,n=row
        v=int(n)
        assert 0<=v<2**32
        return (names[a]<<41)+(names[b]<<32)+v
    result=np.fromiter(map(encode,table),dtype=np.int64,count=len(table))
    result.sort()
    return result


def daily(task):
    archive, d, item, names = task
    return d, codes_from_daily(year_zip(archive).read(item), names)


def main(root, years, workers, download):
    import duckdb
    from openpyxl import load_workbook
    from extract import JIANGSU, FILES, check_files
    check_files(root,download)
    book = load_workbook(root / FILES[1][0],read_only=True)
    units = {r[0] for r in list(book.active.values)[1:]}
    book.close()
    db=duckdb.connect(config={"threads":4,"memory_limit":"1250MB"})
    db.read_parquet(str(root/FILES[0][0])).create_view("od")
    places={v for v, in db.execute('select distinct "Origin" from od union select distinct "Destination" from od').fetchall()}
    assert len(units)==366 and len(units|places)<512 and set(JIANGSU)<=units
    ordered=JIANGSU+sorted(units-set(JIANGSU))+sorted(places-units)
    names={x:i for i,x in enumerate(ordered)}
    # The workbooks contain a small set of out-of-lookup Huyanghe records.
    # Check this observation explicitly, without relaxing the 366-unit match.
    huyanghe = names["胡杨河市"]
    assert huyanghe >= 366
    sh = names["上海市"]
    assert 13 <= sh < 366
    db.execute("create table ids (label varchar primary key, id bigint)")
    db.executemany("insert into ids values (?,?)",list(names.items()))
    invalid=db.execute("""select count(*) from od where "Origin" is null or "Destination" is null
      or "Flow" is null or "Flow"<>trunc("Flow") or "Flow"<0 or "Flow">=4294967296""").fetchone()[0]
    assert invalid==0
    results = []
    with ProcessPoolExecutor(max_workers=workers) as pool:
        for year in years:
            archive=annual_file(root,year,download)
            with ZipFile(archive) as z:
                index={}
                for f in z.infolist():
                    if f.is_dir():
                        continue
                    d=int(re.search(r"(\d{8})\.xlsx$",f.filename).group(1))
                    assert d not in index and d//10000==year
                    index[d]=f.filename
            print(year,len(index),"XLSX files, archive checksum matched.",flush=True)
            # Keep only compact numeric columns in memory for a single year.
            raw = db.execute("""
                select "Date"::integer d, (o.id<<41)+(t.id<<32)+"Flow"::bigint code
                from od join ids o on o.label="Origin" join ids t on t.label="Destination"
                where "Date" between ? and ? order by d
            """,[f"{year}0101",f"{year}1231"]).fetchnumpy()
            dates, starts=np.unique(raw["d"],return_index=True)
            assert list(dates)==sorted(index)
            runs = dict(zip(dates,np.split(raw["code"],starts[1:]),strict=True))
            source=common=js=skipped=retained_extra=sh_js=sh_other=0
            for pos in range(0,len(dates),24):
                tasks=[(archive,int(d),index[d],dict(names)) for d in dates[pos:pos+24]]
                for d,arr in pool.map(daily,tasks):
                    values=runs[d]
                    a,b=values>>41,(values>>32)&511
                    known=(a<366)&(b<366)
                    keep=known&(a!=b)&((a<13)|(b<13))
                    shanghai=known&(a!=b)&((a==sh)|(b==sh))
                    sh_js+=int((shanghai&keep).sum())
                    sh_other+=int((shanghai&~keep).sum())
                    ordered_values=np.sort(values[known])
                    i,j=arr>>41,(arr>>32)&511
                    inside=(i<366)&(j<366)
                    assert np.array_equal(arr[inside],ordered_values),f"Listed rows differ on {d}"
                    special=(a==huyanghe)|(b==huyanghe)
                    assert not np.any(special & ((a<13)|(b<13)))
                    assert np.array_equal(arr[~inside],np.sort(values[special])),f"Unlisted rows differ on {d}"
                    source+=len(values)
                    common+=len(arr)
                    skipped+=len(values)-len(arr)
                    retained_extra+=int((~inside).sum())
                    js+=int(keep.sum())
                if pos and pos%96==0:
                    print(year,min(pos+24,len(dates)),"days verified",flush=True)
            result=(len(index),source,common,skipped,retained_extra,js,sh_js,sh_other)
            print("year, days, Parquet, XLSX, only Parquet, XLSX unlisted, Jiangsu, SH–JS (overlap), other SH:",year,*result,flush=True)
            results.append(result)
            del runs,raw
    db.close()
    sums=tuple(sum(col) for col in zip(*results))
    if set(years)==set(MANIFEST):
        assert sums[0]==2043 and sums[1]==102212973 and sums[5]==10081559
        assert sums[4]==2525 and sums[2]-sums[4]==100983975
        assert sums[6:]==(53059,1350912) and sums[5]+sums[7]==11432471
    print("Totals:",sums)


if __name__=="__main__":
    p=ArgumentParser(description=__doc__)
    p.add_argument("source",type=Path)
    p.add_argument("--workers",type=int,default=4)
    p.add_argument("--years",type=int,choices=MANIFEST,nargs="+",default=list(MANIFEST))
    p.add_argument("--download",action="store_true")
    args=p.parse_args()
    main(args.source,sorted(set(args.years)),args.workers,args.download)
