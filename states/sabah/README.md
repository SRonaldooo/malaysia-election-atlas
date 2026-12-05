# Sabah Election Atlas

Interactive electoral research atlas for Sabah's 73 current DUN constituencies, with historical election results from 1967 to 2025.

## Features

- Interactive map with a year selector that loads the **actual digitised DUN boundary vintage** for the selected election.
- Candidate-level profiles and election-wide summaries.
- Predecessor-seat links through the published 1974, 1984, 1994, 2003 and 2019 delimitation-impact tables.
- Direct historical-seat map colouring: 1967/1971 S-numbered seats are supported alongside later N-numbered seats.
- Search by constituency, candidate or winning party.

## Historical boundary vintages

The map selects the latest Sabah DUN boundary vintage published on or before the selected election:

| Election year | Map vintage |
|---|---:|
| 1967, 1971 | 1966 |
| 1976, 1981 | 1974 |
| 1985, 1986, 1990 | 1984 |
| 1994, 1999 | 1994 |
| 2004, 2008, 2013, 2018 | 2003 |
| 2020, 2025 | 2019 |

The actual boundary layers are fetched from ElectionData.MY. A historical polygon is coloured only when its original constituency code matches the result record; a unique constituency-name match is used only when a code is unavailable. Unmatched polygons remain neutral.

The historical result table still uses the published predecessor-seat crosswalks to explain how an old constituency relates to the 2019/73-seat framework. That relationship is explanatory only: no predecessor votes are added, duplicated or recalculated for modern boundaries.

## Source and coverage notes

- Candidate-level Sabah DUN results and redelineation-impact tables: [Tindak Malaysia — Historical Election Results](https://github.com/TindakMalaysia/HISTORICAL-ELECTION-RESULTS).
- Boundary layers: [ElectionData.MY data catalogue](https://electiondata.my/data-catalogue/), listed as CC0/public domain.
- 2025 results cross-check: [Bernama official-results report](https://prn.bernama.com/sabah/news-en.php?id=2497069).

Two source-seat records from 1967 and 1971 remain unlinked through the available published crosswalk chain. They are flagged rather than guessed.

## Important notes

- The latest completed Sabah state election in this dataset is 29 November 2025.
- The 2025 DUN has 73 seats; 37 seats is a simple majority.
- Historical party and coalition identities changed over time. Original source labels should be interpreted in their historical context.
- Results are curated secondary data; consult Election Commission publications for formal/legal use.
- If ElectionData.MY's GeoJSON service is unavailable, the map may not render, but the bundled result files and tables remain available.

## Run locally

Serve the repository over HTTP:

```bash
python -m http.server 8000
```

Open `http://localhost:8000/states/sabah/`.

## Attribution and licence

This is an independent visualization. The application code is MIT licensed. Imported election datasets and CC0 boundary data retain their source attribution and licensing terms.

## Implementation notes

The page is split into `index.html`, `atlas.css` and `atlas.js` (previously all inline). Boundary layers come from the local hash-verified assets in `data/boundaries/assets/` via `data/boundaries/assets-manifest.json`; the page no longer fetches boundaries from a third-party host at runtime. Syntax-checked in CI and exercised by `scripts/smoke_test.cjs`.
