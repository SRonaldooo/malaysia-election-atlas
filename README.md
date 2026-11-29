# Malaysia Election Atlas

A unified interactive atlas for exploring Malaysia's federal parliamentary elections and state legislative elections.

## Project structure

- **Federal** — historical federal elections, beginning with the 1955 Federal Legislative Council election and continuing through GE15 (2022).
- **State** — a selector for all 13 states. Each state has its own election history and constituency map.
- **Shared methodology** — common rules for source attribution, constituency identity, party labels, boundary changes and validation.

## Current build status

This is the first unified release scaffold.

- The Federal explorer imports the historical parliamentary result tables for 1955 and 1959–2022 from Tindak Malaysia. It currently provides a searchable constituency-level results table and candidate details. Boundary-map integration and a full historical validation pass remain in progress.
- Sabah is migrated with its existing year-by-year candidate results, predecessor-seat crosswalks and interactive DUN atlas (1967–2025).
- Sarawak is migrated with its historical results, predecessor-seat links and interactive DUN atlas (1979–2021), plus the 2026 nomination snapshot. The 2026 view is not an election-result dataset.
- All 13 states appear in the selector. State datasets and maps are progressively being integrated; the other 11 states are clearly marked as pending rather than being shown as complete.

## Historical boundary rule

An election result belongs to the constituency boundaries used at that election. A historic constituency that later split or merged must not be represented as though the old result were a result on today's boundaries. The atlas preserves source-seat results and labels predecessor links; it does not invent modern-boundary vote totals.

## Data sources

- [Tindak Malaysia — Historical Election Results](https://github.com/TindakMalaysia/HISTORICAL-ELECTION-RESULTS)
- [ElectionData.MY — open election data and boundary catalogue](https://electiondata.my/data-catalogue/)
- Original [Sabah Election Atlas](https://github.com/SRonaldooo/sabah-election-atlas)
- Original [Sarawak Election 2026 Atlas](https://github.com/SRonaldooo/sarawak-election-2026)

Source datasets retain their own provenance and applicable terms. Application code is MIT licensed; see [LICENSE](LICENSE).

## Run locally

Serve the repository over HTTP (not through a `file://` URL):

```bash
python -m http.server 8000
```

Then open http://localhost:8000.

The Federal explorer reads the bundled CSV files. The migrated Sabah and Sarawak maps also use their original external boundary/tiles/CDN dependencies as documented in their state-level README files.

## Roadmap

1. Complete federal parliamentary boundary integration and redelineation-aware historical mapping.
2. Import and validate all 13 state election histories in the shared data format.
3. Bring the state maps onto the common map/results engine while preserving state-specific historical caveats.
4. Add by-elections, electoral swing analysis and nationwide comparisons.
5. Add automated schema, coverage and source-total validation.
