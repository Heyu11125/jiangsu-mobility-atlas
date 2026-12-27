"""Build a small regional sketch from public-domain Natural Earth 1:10m shapes."""
import argparse
import hashlib
import json
from pathlib import Path
from shutil import copyfileobj
from urllib.request import urlopen

import shapefile
from shapely.geometry import shape, box, mapping
from shapely import make_valid

RESOURCES = {
    "admin_1_states_provinces": ("cultural", "efc59726337323058f9446210adc96673179cd344e053666ee3d28cb58ba2b05"),
    "rivers_lake_centerlines": ("physical", "ded71b01870855ccfe19b51f2ec14c9bb48fae23c0e9f3c11974d426433b5c38"),
    "lakes": ("physical", "0803a06f9c3cb4671d89b68c48b142aad9366ba40f665245e12a913fbc61722a"),
    "roads": ("cultural", "880b235383a1e1ccf33f4ea6f82b6755a2ffbce07e3974e412b43e88fe954ae9"),
}
BOUNDS = (109.5, 26.5, 127.5, 39.6)
BBOX = box(*BOUNDS)
WAYPOINTS = {  # City-centre anchors, rounded and adjusted for label placement.
    "Nanjing": [118.78,32.05], "Wuxi": [120.30,31.55], "Xuzhou": [117.18,34.28],
    "Changzhou": [119.97,31.78], "Suzhou": [120.62,31.30], "Nantong": [120.88,32.02],
    "Lianyungang": [119.2,34.60], "Huai'an": [119.03,33.58], "Yancheng": [120.15,33.38],
    "Yangzhou": [119.43,32.40], "Zhenjiang": [119.45,32.20], "Taizhou": [119.91,32.49],
    "Suqian": [118.28,33.96], "Shanghai": [121.47,31.23],
}


def features(source, key, download):
    topic, sha = RESOURCES[key]
    name = "ne_10m_" + key + ".zip"
    path = source / name
    if download and not path.exists():
        source.mkdir(parents=True, exist_ok=True)
        url = f"https://naturalearth.s3.amazonaws.com/10m_{topic}/{name}"
        with urlopen(url, timeout=120) as r, path.open("wb") as f:
            copyfileobj(r,f)
    with path.open("rb") as f:
        if hashlib.file_digest(f, "sha256").hexdigest() != sha:
            raise ValueError(f"Natural Earth version mismatch: {name}")
    with shapefile.Reader(str(path)) as reader:
        for x in reader.iterShapeRecords(bbox=list(BOUNDS)):
            rec = x.record
            if key == "admin_1_states_provinces" and rec.iso_a2 != "CN":
                continue
            if key == "roads" and rec.scalerank > 10:
                continue
            geom = shape(x.shape.__geo_interface__)
            if not geom.is_valid:
                geom = make_valid(geom)
            geom = geom.intersection(box(113.5, 28, 123.3, 37.8) if key=="roads" else BBOX)
            if not geom.is_empty:
                yield rec, geom


def compact(geom, tolerance):
    g = geom.simplify(tolerance, preserve_topology=True)
    if g.is_empty:
        return []
    if hasattr(g, "geoms"):
        return [p for piece in g.geoms for p in compact(piece,tolerance)]
    if g.geom_type == "Polygon" and g.area < .0025:
        return []
    if g.geom_type == "LineString" and g.length < .065:
        return []
    if g.geom_type not in ("LineString", "Polygon"):
        return []
    coords=mapping(g)["coordinates"]
    if g.geom_type == "LineString":
        coords=[coords]
    return [[round((x-119.18)*840) if i==0 else round((32.95-y)*1000)
             for x,y in line for i in range(2)] for line in coords]


def main(source, output, download):
    layers = {k:[] for k in ("land", "province", "shanghai", "lakes", "rivers", "river", "highways", "roads")}
    for rec, g in features(source, "admin_1_states_provinces", download):
        layer = {"Jiangsu": "province", "Shanghai": "shanghai"}.get(rec.name,"land")
        layers[layer].extend(compact(g,.009))
    for _, g in features(source,"lakes",download):
        layers["lakes"].extend(compact(g,.008))
    for rec, g in features(source,"rivers_lake_centerlines",download):
        layers["river" if rec.name=="Yangtze" else "rivers"].extend(compact(g,.012))
    for rec, g in features(source,"roads",download):
        layers["highways" if rec.scalerank <= 6 else "roads"].extend(compact(g,.013))
    print({k:len(l) for k,l in layers.items()})
    assert all(layers.values())
    points = [[round((x-119.18)*840),round((32.95-y)*1000)] for x,y in WAYPOINTS.values()]
    output.write_bytes(json.dumps({"points":points, "layers":layers},
                                  separators=(",", ":")).encode("utf-8"))


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("source", type=Path)
    p.add_argument("--download", action="store_true")
    p.add_argument("--output", type=Path,
                   default=Path(__file__).resolve().parents[1]/"web"/"data"/"region.json")
    a = p.parse_args()
    main(a.source, a.output, a.download)
