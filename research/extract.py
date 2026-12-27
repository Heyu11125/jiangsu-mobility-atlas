"""Rebuild the public data from Figshare 33154163 v3. No raw platform records.

python research/extract.py ../sources --download
The source directory stays outside web/. Re-running without --download is offline.
"""
from __future__ import annotations

import argparse
from datetime import datetime
import gzip
import hashlib
import json
from pathlib import Path
from urllib.request import urlopen
from shutil import copyfileobj

import duckdb
from openpyxl import load_workbook
import numpy as np

FILES = [
    ("DIMNet-CPC_2020-2025v1.0.parquet", 67241432,
     "77430c34f8e5eaca8211e44b71f0bf13093292aa6730afb393ff451214d963ce"),
    ("Unit_Lookup.xlsx", 67241324,
     "98c0b1bd4a25a0250c8bd3cd16e6efd59bdb5ecb27630d86a6e0c094b704c1b0"),
]
DATA = Path(__file__).resolve().parents[1] / "web" / "data"
JIANGSU = "南京市 无锡市 徐州市 常州市 苏州市 南通市 连云港市 淮安市 盐城市 扬州市 镇江市 泰州市 宿迁市".split()


def check_files(source: Path, download: bool, files=FILES) -> None:
    if download:
        source.mkdir(exist_ok=True, parents=True)
    for name, number, expected in files:
        path = source / name
        if not path.exists() and download:
            tmp = path.with_suffix(path.suffix + ".part")
            with urlopen(f"https://ndownloader.figshare.com/files/{number}", timeout=240) as res:
                with tmp.open("wb") as dst:
                    copyfileobj(res, dst, length=1024 * 1024)
            with tmp.open("rb") as f:
                if hashlib.file_digest(f, "sha256").hexdigest() != expected:
                    raise ValueError(f"Download does not match pinned v3 file: {name}")
            tmp.replace(path)
        with path.open("rb") as f:
            if hashlib.file_digest(f, "sha256").hexdigest() != expected:
                raise ValueError(f"Source mismatch: {path}")


def pack(a):
    """Day-to-day deltas within each external city, zigzag unsigned varints.

    Values use -1 for missing and 0 for observed zero. Start each series at -1.
    No records are rounded.
    """
    delta = np.diff(a.T, prepend=np.full((a.shape[1], 1), -1, dtype=np.int32), axis=1).ravel()
    z = ((delta << 1) ^ (delta >> 31)).astype(np.uint32)
    assert z.max() < 2**28
    lengths = 1 + (z >= 128).astype(int) + (z >= 16384) + (z >= 2**21)
    offsets = np.cumsum(lengths) - lengths
    out = np.empty(lengths.sum(), dtype=np.uint8)
    for pos in range(4):
        mask = lengths > pos
        out[offsets[mask] + pos] = ((z[mask] >> (7*pos)) & 127) | ((lengths[mask] > pos+1).astype(int) << 7)
    return gzip.compress(out.tobytes(), compresslevel=6, mtime=0)


def save_json(path, obj):
    path.write_bytes(json.dumps(obj, ensure_ascii=False, separators=(",", ":"),
                                allow_nan=False).encode("utf-8"))


def extract(source, dest):
    lookup = list(load_workbook(source / FILES[1][0], read_only=True).active.values)[1:]
    lookup.sort(key=lambda x: (x[0] not in JIANGSU, int(x[1])))
    assert len(lookup) == len(set(a for a, _, _ in lookup)) == 366
    assert [a for a, _, _ in lookup[:13]] == JIANGSU
    db = duckdb.connect(config={"threads": 4, "memory_limit": "1GB"})
    db.read_parquet(str(source / FILES[0][0])).create_view("od")
    db.execute("create table units (name varchar primary key, id smallint)")
    db.executemany("insert into units values (?, ?)", [(a, i) for i, (a, _, _) in enumerate(lookup)])
    # Keep a left join for auditing. Some original rows have endpoints outside the published lookup.
    db.execute("""
        create temp table scoped as
        select "Date" as d, a.id as i, b.id as j, "Flow" as f
        from od left join units a on "Origin" = a.name
                left join units b on "Destination" = b.name
        where a.id < 13 or b.id < 13
    """)
    stats = db.execute("""
        select count(*), countif(i is null or j is null), countif(i=j),
               countif(i<>j), countif(i<>j and i<13 and j<13),
               countif(i<>j and (f is null or f<0 or f<>trunc(f) or not isfinite(f)))
        from scoped
    """).fetchone()
    assert stats == (10194836, 113269, 8, 10081559, 318431, 0), stats
    dates = [s for s, in db.execute("select distinct d from scoped where i<>j order by d").fetchall()]
    assert len(dates) == 2043 and dates[0] == "20200101" and dates[-1] == "20251231"
    for d in dates:
        datetime.strptime(d, "%Y%m%d")
    db.execute("create table days (d varchar primary key, t smallint)")
    db.executemany("insert into days values (?,?)", [(d,t) for t,d in enumerate(dates)])
    data = db.execute("""
        select t,i,j,f::integer as flow from scoped join days using(d) where i<>j
    """).fetchnumpy()
    db.close()
    t, i, j, f = (data[key] for key in ("t", "i", "j", "flow"))
    cells = np.full((26, len(dates), len(lookup)), -1, dtype=np.int32)
    m = i<13
    cells[2*i[m], t[m], j[m]] = f[m]
    m = j<13
    cells[2*j[m]+1, t[m], i[m]] = f[m]
    # Duplicate keys would reduce the number of occupied slots.
    assert np.count_nonzero(cells >= 0) == stats[3] + stats[4]
    internal = cells[::2, :, :13].transpose(1,0,2)
    assert np.array_equal(internal, cells[1::2, :, :13].transpose(1,2,0))
    coverage = (internal >= 0).sum((1,2))
    assert coverage.sum() == 318431 and (coverage == 156).sum() == 2029
    dest.mkdir(parents=True, exist_ok=True)
    rows = {d:[None if x<0 else x for x in m.ravel().tolist()] for d,m in zip(dates, internal, strict=True)}
    save_json(dest / "flows.json", rows)
    # Only derive city labels for destinations with observations. Administrative codes
    # are used for joining, not served as a copy of the administrative workbook.
    save_json(dest / "names.json", [[a, en] for a, _, en in lookup[13:]])
    ext = dest / "outside"
    ext.mkdir(exist_ok=True)
    for k, matrix in enumerate(cells):
        (ext / f"{k:02}.bin").write_bytes(pack(matrix[:, 13:]))
    print("Validated v3. Jiangsu endpoint, unmatched, self, kept, internal, invalid:", stats)
    print("Full network days:", int((coverage == 156).sum()))


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("source", type=Path)
    p.add_argument("--download", action="store_true")
    p.add_argument("--output", type=Path, default=DATA)
    args = p.parse_args()
    check_files(args.source, args.download)
    extract(args.source, args.output)
