const assert = require("assert");
const L = require("../app/lib.js");

// HTML escaping (XSS guard for every innerHTML template)
assert.strictEqual(L.esc('<img src=x onerror="a">&\''), "&lt;img src=x onerror=&quot;a&quot;&gt;&amp;&#39;");
assert.strictEqual(L.esc(null), "");

// Number formatting
assert.strictEqual(L.fmt(null), "—");
assert.strictEqual(L.fmt(12345), "12,345");

// Vote shares
const row = { validVotes: 200, winnerCandidate: "  ali  bin abu", candidates: [{ name: "ALI BIN ABU", votes: 120 }, { name: "SITI", votes: 80 }] };
assert.strictEqual(L.candidateVoteShare(row.candidates[0], row), 60);
assert.strictEqual(L.candidateVoteShare({ votes: 5 }, { validVotes: 0 }), null);
assert.strictEqual(L.candidateVoteShare({ votes: -1 }, row), null);
assert.strictEqual(L.winnerVoteShare(row), 60);
assert.strictEqual(L.winnerVoteShare({ ...row, candidates: [row.candidates[0], row.candidates[0]] }), null, "ambiguous winner name yields no share");
assert.strictEqual(L.formatShare(33.3333), "33.33%");
assert.strictEqual(L.formatShare(null), "—");

// Party handling
assert.strictEqual(L.normalizePartyName("direct"), "Direct (no party)");
assert.strictEqual(L.normalizePartyName("BEBAS - X"), "Independent");
assert.strictEqual(L.normalizePartyName(""), "Not recorded");
assert.strictEqual(L.groupParty("BN - UMNO"), "BN");
assert.strictEqual(L.partyColour("BN - UMNO"), L.partyColour("BN"));
assert.match(L.partyColour("SOMETHING NEW"), /^hsl\(/);
assert.strictEqual(L.partyColour("x"), L.partyColour("x"), "fallback colour is deterministic");

// Map joins
assert.strictEqual(L.normalizeMapCode("p 7"), "P.007");
assert.strictEqual(L.normalizeMapCode("n.05"), "N.05");
assert.strictEqual(L.normalizeMapCode("S012"), "S12");
assert.strictEqual(L.normalizeMapName("Kota-Bharu  (Utara)"), "KOTA BHARU UTARA");
assert.strictEqual(L.bareMapSeatName("P.012 Kota Bharu"), "Kota Bharu");
assert.strictEqual(L.canonicalState("Penang"), "PULAU PINANG");
assert.strictEqual(L.canonicalState(" negri  sembilan "), "NEGERI SEMBILAN");

// Audit / correction panels escape their content and stay empty without data
assert.strictEqual(L.auditBadge({}), "");
assert.strictEqual(L.correctionPanel({}), "");
assert.ok(L.auditPanel({ auditFlags: [{ type: "duplicate_constituency_code" }] }).includes("duplicate constituency code"));
assert.ok(!L.correctionPanel({ correctionNotes: [{ description: "<b>x</b>", sources: [{ url: "https://e.x/?a=\"1\"" }] }] }).includes("<b>"));

assert.ok(L.auditMessages({ auditFlags: [{ type: "winner_is_not_top_vote_getter", winnerVotes: 383, topVotes: 38125 }] })[0].includes("38,125"));
assert.ok(!L.auditMessages({ auditFlags: [{ type: "negative_majority", sourceMajority: -5 }] })[0].includes("source-data audit flag is attached"), "every audit category has a specific message");

console.log("Atlas helper tests passed.");
