"""Check the six Figshare Excel ZIP directories and sample daily files.

Requires internet access to the author's v3 records. Only directory tails and
selected ZIP members are requested. Existing files in SOURCE/spot are reused.
ZIP CRC checks protect the sampled members, not the archives as a whole.
"""
from __future__ import annotations

from argparse import ArgumentParser
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from pathlib import Path
import re
import struct
from subprocess import run
import zipfile
import zlib

import duckdb
from openpyxl import load_workbook
from extract import FILES, check_files

ARCHIVES = {
    2020:(67240016,194158966), 2021:(67241330,321880281), 2022:(67241333,319406943),
    2023:(67241336,331899806), 2024:(67241339,333413987), 2025:(67241342,330419214),
}
SAMPLE = ("20200101", "20201030", "20210524", "20210603", "20210619", "20210729",
          "20220720", "20220722", "20231029", "20240111", "20240529",
          "20250124", "20250206", "20250403", "20250522", "20250527", "20250714",
          "20250729", "20250801", "20250811", "20251001", "20251127", "20251209")


def request(number, start, stop):
    result = run(["curl", "--fail", "--silent", "--show-error", "--location", "--retry", "3",
                  "--max-time", "90", "--range", f"{start}-{stop-1}",
                  "--max-filesize", str(stop-start), f"https://ndownloader.figshare.com/files/{number}"],
                 capture_output=True, check=True)
    if len(result.stdout) != stop-start:
        raise ValueError(f"Range support required for {number}")
    return result.stdout


def read_index(year, cache):
    number, size = ARCHIVES[year]
    start = size - 65536
    path = cache / f"{year}.tail"
    if not path.exists():
        path.write_bytes(request(number, start, size))
    with zipfile.ZipFile(BytesIO(path.read_bytes())) as z:
        out = {}
        for item in z.infolist():
            if item.is_dir():
                continue
            day = re.search(r"(\d{8})\.xlsx$", item.filename).group(1)
            assert day not in out and day.startswith(str(year))
            # ZipFile assumed the partial in-memory stream was the entire ZIP.
            item.header_offset += start
            assert 0 <= item.header_offset < size
            out[day] = item
        return out


def read_one(day, item, cache):
    path = cache / f"{day}.xlsx"
    if not path.exists():
        number, size = ARCHIVES[int(day[:4])]
        pos = item.header_offset
        src = request(number, pos, min(size, pos+item.compress_size+2048))
        assert src[:4] == b'PK\x03\x04' and item.compress_type == zipfile.ZIP_DEFLATED
        name, extra = struct.unpack_from("<HH",src,26)
        assert src[30:30+name].decode("ascii") == item.filename
        first = 30 + name + extra
        raw = zlib.decompress(src[first:first+item.compress_size], -15)
        assert len(raw) == item.file_size and zlib.crc32(raw) == item.CRC
        path.write_bytes(raw)
    assert zlib.crc32(path.read_bytes()) == item.CRC
    return path


def main(source):
    check_files(source, False)
    db = duckdb.connect(config={"threads": 3, "memory_limit":"1GB"})
    db.read_parquet(str(source / FILES[0][0])).create_view("od")
    dates = {d for d, in db.execute('select distinct "Date" from od').fetchall()}
    cache = source / "spot"
    cache.mkdir(exist_ok=True)
    with ThreadPoolExecutor(3) as pool:
        entries = {}
        for lookup in pool.map(lambda y: read_index(y,cache), ARCHIVES):
            entries.update(lookup)
        assert set(entries) == dates, set(entries) ^ dates
        print(f"All {len(dates)} dates match the six ZIP directories.", flush=True)
        for path in pool.map(lambda d: read_one(d, entries[d], cache), SAMPLE):
            print(path.name, flush=True)
    days = db.execute('select "Date", "Origin", "Destination", "Flow" from od where "Date" in ?', [list(SAMPLE)])
    grouped = {d:Counter() for d in SAMPLE}
    while block := days.fetchmany(25000):
        for d, a, b, v in block:
            grouped[d][a,b,v] += 1
    units = {r[0] for r in list(load_workbook(source / FILES[1][0],read_only=True).active.values)[1:]}
    def scope(a,b):
        return 'other' if a not in units or b not in units else ('self' if a==b else 'kept')
    total = 0
    report = Counter()
    for d in SAMPLE:
        book = load_workbook(cache / f"{d}.xlsx", read_only=True, data_only=True)
        rows = iter(book.active.values)
        assert next(rows) == ("Origin", "Destination", "Flow")
        daily = Counter(rows)
        book.close()
        delta = Counter()
        for key, extra in [('xlsx',daily-grouped[d]), ('parquet',grouped[d]-daily)]:
            for (a,b,_), n in extra.items():
                delta[key,scope(a,b)] += n
        report.update(delta)
        common = (daily & grouped[d]).total()
        total += common
        print(d, common, "shared rows", dict(delta), flush=True)
        grouped[d].clear()
    print("Format differences by scope",dict(report))
    assert report["xlsx","kept"]==report["parquet","kept"]==0
    print(f"Checked {total:,} rows on {len(SAMPLE)} dates. These compare two formats of the same source.")
    db.close()


if __name__ == "__main__":
    p = ArgumentParser(description=__doc__)
    p.add_argument("source", type=Path)
    args = p.parse_args()
    main(args.source)
