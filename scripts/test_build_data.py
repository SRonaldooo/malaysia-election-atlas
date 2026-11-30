import unittest

from build_data import (
    audit_rows,
    canonical_state,
    parse_csv_text,
    warning_baseline_issues,
)


class NormalizerTests(unittest.TestCase):
    def test_federal_1955_uses_federal_legislative_code(self):
        source = (
            "UNIQUE CODE,STATE,FEDERAL LEGISLATIVE CONSTITUENCY CODE,"
            "FEDERAL LEGISLATIVE COUNCIL CONSTITUENCY NAME,WINNING PARTY,"
            "TOTAL ELECTORATE,WINNING MAJORITY,TURNOUT (%),TOTAL VALID VOTES,"
            "ALLIANCE,ALLIANCE CANDIDATE,ALLIANCE VOTE,OTHER PARTY (1),"
            "OTHER PARTY (1) CANDIDATE,OTHER PARTY (1) VOTE\n"
            "NO. 1,PENANG,NO. 1,WELLESLEY NORTH,ALLIANCE - UMNO,"
            "28190,10,80,100,UMNO,WINNER,55,PMIP,OPPONENT,45\n"
        )
        rows = parse_csv_text(source, 1955, "federal")
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["code"], "NO. 1")
        self.assertEqual(rows[0]["name"], "WELLESLEY NORTH")
        self.assertEqual(rows[0]["winnerParty"], "UMNO")
        self.assertEqual(rows[0]["winnerCandidate"], "WINNER")

    def test_state_rows_keep_parent_and_support_candidate_vote_header(self):
        source = (
            "UNIQUE CODE,STATE,PARLIAMENTARY CODE,PARLIAMENTARY NAME,"
            "STATE CONSTITUENCY CODE,STATE CONSTITUENCY NAME,WINNING PARTY,"
            "TOTAL VALID VOTES,WINNING MAJORITY,PN,PN CANDIDATE,PN CANDIDATE VOTE,"
            "OTHER PARTY (1),OTHER PARTY (1) CANDIDATE,OTHER PARTY (1) VOTE\n"
            "P.1_N.1,KEDAH,P.1,LANGKAWI,N.1,KUAH,PN - PAS,100,20,"
            "PAS,WINNER,60,UMNO,OPPONENT,40\n"
        )
        rows = parse_csv_text(source, 2023, "state")
        self.assertEqual(rows[0]["code"], "N.1")
        self.assertEqual(rows[0]["parentCode"], "P.1")
        self.assertEqual(rows[0]["parentName"], "LANGKAWI")
        self.assertEqual(rows[0]["winnerParty"], "PAS")
        self.assertEqual(rows[0]["candidates"][0]["votes"], 60)

    def test_missing_early_constituency_code_gets_stable_fallback(self):
        source = (
            "UNIQUE CODE,STATE,STATE CONSTITUENCY NAME,WINNING PARTY,"
            "TOTAL ELECTORATE\n"
            ",JOHORE,JOHORE BAHRU CENTRAL,ALLIANCE - UMNO,6224\n"
        )
        rows = parse_csv_text(source, 1954, "state")
        self.assertEqual(rows[0]["code"], "Seat 1")
        self.assertEqual(rows[0]["name"], "JOHORE BAHRU CENTRAL")

    def test_independent_label_and_state_aliases(self):
        source = (
            "UNIQUE CODE,STATE,STATE CONSTITUENCY CODE,STATE CONSTITUENCY NAME,"
            "WINNING PARTY,INDEPENDENT (1),INDEPENDENT (1) CANDIDATE,"
            "INDEPENDENT (1) VOTE\n"
            "N.1,NEGRI SEMBILAN,N.1,SEREMBAN,INDEPENDENT - BEBAS,"
            "INDEPENDENT - RING,WINNER,12\n"
        )
        rows = parse_csv_text(source, 2023, "state")
        self.assertEqual(rows[0]["winnerParty"], "Independent")
        self.assertEqual(canonical_state("NEGRI SEMBILAN"), "NEGERI SEMBILAN")

    def test_arithmetic_discrepancies_are_reported_as_warnings(self):
        warnings = {}
        rows = [{
            "code": "N.1",
            "name": "TEST",
            "majority": 5,
            "validVotes": 100,
            "candidates": [{"votes": 60}, {"votes": 35}],
        }]
        audit_rows(rows, "fixture", warnings)
        self.assertEqual(warnings["candidate_votes_do_not_sum_to_valid_votes"]["count"], 1)
        self.assertEqual(warnings["recorded_majority_differs_from_candidate_votes"]["count"], 1)
        self.assertEqual(
            {flag["type"] for flag in rows[0]["auditFlags"]},
            {
                "candidate_votes_do_not_sum_to_valid_votes",
                "recorded_majority_differs_from_candidate_votes",
            },
        )
        vote_issue = warnings["candidate_votes_do_not_sum_to_valid_votes"]["issues"][0]
        self.assertEqual(vote_issue["candidateVotesTotal"], 95)
        self.assertEqual(vote_issue["sourceValidVotes"], 100)
        self.assertEqual(len(vote_issue["fingerprint"]), 64)

    def test_warning_baseline_allows_known_counts_and_reductions(self):
        baseline = {
            "schemaVersion": 1,
            "warningLimits": {
                "candidate_votes_do_not_sum_to_valid_votes": 6,
                "recorded_majority_differs_from_candidate_votes": 10,
            },
        }
        warnings = {
            "candidate_votes_do_not_sum_to_valid_votes": {"count": 5},
            "recorded_majority_differs_from_candidate_votes": {"count": 10},
        }
        self.assertEqual(warning_baseline_issues(warnings, baseline), [])

    def test_warning_baseline_rejects_new_categories_and_increases(self):
        baseline = {
            "schemaVersion": 1,
            "warningLimits": {"candidate_votes_do_not_sum_to_valid_votes": 6},
        }
        warnings = {
            "candidate_votes_do_not_sum_to_valid_votes": {"count": 7},
            "duplicate_constituency_code": {"count": 1},
        }
        issues = warning_baseline_issues(warnings, baseline)
        self.assertEqual(len(issues), 2)
        self.assertTrue(any("increased" in issue for issue in issues))
        self.assertTrue(any("new warning category" in issue for issue in issues))

    def test_warning_baseline_rejects_invalid_schema(self):
        self.assertTrue(
            warning_baseline_issues({}, {"schemaVersion": 2, "warningLimits": {}})
        )

    def test_clean_rows_receive_an_empty_audit_flag_array(self):
        warnings = {}
        rows = [{
            "code": "N.1",
            "name": "CLEAN",
            "majority": 10,
            "validVotes": 100,
            "candidates": [{"votes": 55}, {"votes": 45}],
        }]
        audit_rows(rows, "fixture", warnings)
        self.assertEqual(rows[0]["auditFlags"], [])
        self.assertEqual(warnings, {})

    def test_fingerprint_baseline_rejects_a_new_issue_at_unchanged_count(self):
        baseline = {
            "schemaVersion": 1,
            "warningLimits": {"candidate_votes_do_not_sum_to_valid_votes": 1},
            "warningFingerprints": {
                "candidate_votes_do_not_sum_to_valid_votes": ["previous-seat-hash"]
            },
        }
        warnings = {
            "candidate_votes_do_not_sum_to_valid_votes": {
                "count": 1,
                "fingerprints": ["different-seat-hash"],
            }
        }
        issues = warning_baseline_issues(warnings, baseline)
        self.assertTrue(any("new row-level warning fingerprint" in issue for issue in issues))

    def test_fingerprint_baseline_allows_resolved_or_reduced_issues(self):
        baseline = {
            "schemaVersion": 1,
            "warningLimits": {"candidate_votes_do_not_sum_to_valid_votes": 2},
            "warningFingerprints": {
                "candidate_votes_do_not_sum_to_valid_votes": ["issue-a", "issue-b"]
            },
        }
        warnings = {
            "candidate_votes_do_not_sum_to_valid_votes": {
                "count": 1,
                "fingerprints": ["issue-a"],
            }
        }
        self.assertEqual(warning_baseline_issues(warnings, baseline), [])


if __name__ == "__main__":
    unittest.main()
