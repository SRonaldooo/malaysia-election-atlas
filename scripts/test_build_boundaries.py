import unittest

from build_boundaries import audit_join, normalize_code, validate_topology


class BoundaryAuditTests(unittest.TestCase):
    def test_boundary_code_normalization(self):
        self.assertEqual(normalize_code("N. 1"), "N.01")
        self.assertEqual(normalize_code("P.1"), "P.001")
        self.assertEqual(normalize_code("S. 01"), "S1")

    def test_topology_requires_unique_constituency_codes(self):
        topology = {
            "type": "Topology",
            "arcs": [[[0, 0], [1, 1]]],
            "objects": {"seats": {"type": "GeometryCollection", "geometries": [
                {"type": "LineString", "arcs": [0], "properties": {"code_dun": "N.01", "state": "Perlis"}},
                {"type": "LineString", "arcs": [0], "properties": {"code_dun": "N.02", "state": "Perlis"}},
            ]}},
        }
        _, features = validate_topology(topology, "dun", "fixture")
        self.assertEqual(len(features), 2)
        topology["objects"]["seats"]["geometries"][1]["properties"]["code_dun"] = "N. 1"
        with self.assertRaisesRegex(ValueError, "duplicate constituency identifier"):
            validate_topology(topology, "dun", "fixture")

    def test_sabah_1967_exact_name_match_is_unique_and_state_scoped(self):
        rows = [{"code": "S.1", "name": "TONGOD", "state": "Sabah"}]
        features = [{"properties": {"code_dun": "N.01", "dun": "N.01 TONGOD", "state": "Sabah"}}]
        check = audit_join(rows, features, "dun", 1967, "sabah", "Sabah")
        self.assertEqual(check["matchedRows"], 1)
        self.assertEqual(check["documentedExactNameMatches"], 1)

    def test_sabah_fallback_refuses_ambiguous_names(self):
        rows = [{"code": "S.1", "name": "TONGOD", "state": "Sabah"}]
        features = [
            {"properties": {"code_dun": "N.01", "dun": "N.01 TONGOD", "state": "Sabah"}},
            {"properties": {"code_dun": "N.02", "dun": "N.02 TONGOD", "state": "Sabah"}},
        ]
        check = audit_join(rows, features, "dun", 1967, "sabah", "Sabah")
        self.assertEqual(check["matchedRows"], 0)
        self.assertEqual(check["unmatchedRows"], 1)


if __name__ == "__main__":
    unittest.main()
