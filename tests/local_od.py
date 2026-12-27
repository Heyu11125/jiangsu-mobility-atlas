"""Synthetic tests only. No row here is used as regional evidence."""
import csv
import importlib.util
import io
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("od", ROOT / "research" / "local_od.py")
od = importlib.util.module_from_spec(spec)
spec.loader.exec_module(od)
HEADER = ",".join(od.FIELDS)+"\n"
FLAGS = {"national": {"low": {"20250206": 1}, "thin": {}}}
A, B = "南京市", "无锡市"


def read(rows, flows=None):
    lines = io.StringIO(HEADER+rows)
    return od.read_rows(lines, flows or {}, FLAGS)


class TestAudit(unittest.TestCase):
    def test_scope(self):
        template = od.read_json(od.HERE / "od-scope.template.json")
        with self.assertRaises(ValueError):
            od.validate_scope(template)
        good = {k: True if v is False else v or "fixture only" for k, v in template.items()}
        od.validate_scope(good)
        for change in ({"modes": "rail"}, {"unit": "vehicles"}, {"time": "week"},
                       {"aggregate_only": False}, {"all_travellers_including_private_cars": 1},
                       {"comparable_trip_definition_verified": False}, {"independence_basis": ""}):
            with self.assertRaises(ValueError):
                od.validate_scope(good | change)

    def test_bad_rows(self):
        row = "2025-01-01,南京市,无锡市,1\n"
        for bad in ("", row+row, row.replace("01-01", "02-30"), row.replace("2025", "2026"),
                    row.replace(B, A), row.replace(B, "上海市"), row.replace(",1", ",-1"),
                    row.replace(",1", ","), row.replace(",1", ",1.5"), row.replace(",1", ",1,2")):
            with self.assertRaises((ValueError, csv.Error)):
                read(bad)

    def test_shanghai_scope(self):
        full = [None if k % 14 == 0 else k for k in range(169)]
        cross = list(range(100, 126))
        joint = od.combined_flows({"20240101": full, "20240102": full},
                                  {"20240101": cross, "20240102": [100, None]+cross[2:]})
        self.assertEqual(len(joint["20240101"]), 196)
        stream = io.StringIO(HEADER+"2024-01-01,南京市,上海市,120\n2024-01-01,上海市,南京市,200\n"
                            "2024-01-02,上海市,南京市,1\n2024-01-02,无锡市,南京市,8\n")
        groups = od.read_rows(stream, joint, FLAGS, True)
        self.assertEqual(groups[A, "上海市"]["rows"], [("2024-01-01", 100, 120)])
        self.assertEqual(groups["上海市", A]["rows"], [("2024-01-01", 101, 200)])
        self.assertEqual(groups["上海市", A]["excluded"][0]["reason"], "link_absent")
        self.assertEqual(groups[B, A]["excluded"][0]["reason"], "partial_network")
        with self.assertRaises(ValueError):
            od.combined_flows({"20240101": full}, {})
        with self.assertRaises(ValueError):
            od.read_rows(io.StringIO(HEADER+"2024-01-01,上海市,上海市,0\n"), joint, FLAGS, True)

    def test_separate_directions(self):
        full = [None if k % 14 == 0 else k for k in range(169)]
        partial = full.copy()
        partial[1] = None
        z = read("2024-01-01,南京市,无锡市,0\n2024-01-01,无锡市,南京市,2\n"
                 "2024-01-02,南京市,无锡市,2\n2024-01-02,无锡市,南京市,0\n"
                 "2025-01-01,南京市,无锡市,1\n2025-02-06,南京市,无锡市,1\n",
                 {"20240101": full, "20240102": partial, "20250206": full})
        self.assertEqual(z[A, B]["rows"], [("2024-01-01", 1, 0)])
        self.assertEqual(z[B, A]["rows"], [("2024-01-01", 13, 2)])
        self.assertEqual([r["reason"] for r in z[A, B]["excluded"]],
                         ["link_absent", "date_absent", "national_warning"])
        self.assertEqual(z[B, A]["excluded"][0]["reason"], "partial_network")
        self.assertNotIn("candidate", od.evaluate((A, B), z[A, B]))

    def test_time_split(self):
        def simulate(observed, x=100, n=3):
            rows = [(f"2024-{m:02d}-{d:02d}", x, 125) for m in range(1, n+1) for d in range(1, 11)]
            rows += [(f"2025-{m:02d}-{d:02d}", x, observed) for m in (1, 2) for d in range(1, 8)]
            return od.evaluate((A,B), {"rows": rows, "excluded": []})
        self.assertEqual(simulate(125)["scaled"]["wape"], 0)
        self.assertEqual(simulate(125)["raw"]["wape"], .2)
        self.assertEqual(simulate(100)["candidate"], 1.25)
        self.assertGreater(simulate(100)["test_wape_change_pp"], 0)
        self.assertNotIn("candidate", simulate(0))
        self.assertNotIn("candidate", simulate(20, 0))
        self.assertNotIn("candidate", simulate(125, n=2))


if __name__ == "__main__":
    unittest.main()
