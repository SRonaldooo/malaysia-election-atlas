# Malaysia Election Atlas

**One repository for Malaysia's federal and state electoral history.**

The website has two top-level modes:

- **Federal** — select a federal election and explore original parliamentary constituency results.
- **State** — select one of the 13 states, then browse that state's DUN election datasets or open its migrated interactive map.

Live site: https://sronaldooo.github.io/malaysia-election-atlas/

## First release status

| Area | Current status |
|---|---|
| Federal election selector | 1955 and 1959–2022 (16 imported election datasets) |
| Federal results explorer | Available: searchable source-seat table, party seat tally, candidate detail |
| Federal parliamentary map | Implemented: combines Peninsular, Sabah and Sarawak boundary layers; colours 2018/2022 results when codes match |
| 11 Peninsular DUN maps | Implemented: 2018 DUN boundary layer filtered by state; colours 2018+ results where codes match |
| Federal and state by-elections | Not yet imported into the shared explorer |
| 11 Peninsular states | Source-based DUN results explorer, state-specific year selector and interactive map |
| Sabah | Migrated interactive atlas: 15 DUN election years, 1967–2025, candidate-level results, five redelineation crosswalks and year-specific DUN boundaries |
| Sarawak | Migrated interactive atlas: 10 DUN election years, 1979–2021, predecessor-seat links, year-specific DUN boundaries and the 2026 nomination snapshot |

The 1955 Federal dataset is the pre-independence Federal Legislative Council election. It is intentionally distinguished from later parliamentary general elections.

The 11 Peninsular state explorers currently include:
- Selected 1954 and 1955 state elections where the source has separate files.
- Federal-cycle state election result datasets from 1959 through 1999, with documented year/state gaps.
- 2013 and 2018 state results.
- 2022 records where available (including a dedicated Johor 2022 file, and Perlis, Perak and Pahang in the national DUN file).
- 2023 PRN6 data for Kedah, Kelantan, Terengganu, Pulau Pinang, Selangor and Negeri Sembilan.
- Separate 2026 results files for Johor, Melaka and Negeri Sembilan.
- A separate 1978 Kelantan dataset.

Not every state held a DUN election in every federal general-election year. The selector only offers years for which a source dataset has been imported for that state. Missing years are not filled with estimated results. The state explorers remain source imports, not independently audited official statistics. By-elections are not included in this first release, although they are part of the longer-term all-elections scope.

## Repository layout

```text
.
├── index.html
├── app/
│   ├── app.js
│   └── styles.css
├── data/
│   ├── federal/
│   │   ├── elections.json
│   │   ├── coverage.json
│   │   └── source/              # Federal source CSVs, 1955–2022
│   └── states/
│       ├── manifest.json
│       └── source/              # Shared historical DUN CSVs and special state files
├── states/
│   ├── sabah/                   # Historical data + standalone atlas
│   └── sarawak/                 # Historical data + standalone atlas
├── methodology/
│   ├── data-sources.md
│   └── historical-boundaries.md
└── .github/workflows/
    └── pages.yml
```

## Important historical-boundary rule

An election result belongs to the boundaries in use at that election. If an old constituency was later split or merged, the old result must not be represented as if it were a result on modern boundaries.

This project preserves original source-seat data and uses documented predecessor links where available. It does not add predecessor votes together, prorate them, or invent modern-boundary vote totals. Federal, Peninsular state, Sabah and Sarawak maps now choose from published historical boundary vintages. A polygon is party-coloured only where its original constituency code/name matches a result from that election; unmatched polygons remain neutral. The 1954/1955 state contests use the earliest available Peninsular DUN boundary (1958) as a neutral reference only. See [map boundary methodology](methodology/map-boundaries.md).

## Sources and attribution

- [Tindak Malaysia — Historical Election Results](https://github.com/TindakMalaysia/HISTORICAL-ELECTION-RESULTS): federal and state source CSVs, historical candidate results, and redelineation-impact tables.
- [ElectionData.MY — Data Catalogue](https://electiondata.my/data-catalogue/): results for federal elections, all 13 DUN state elections and by-elections from 1955 onwards, plus constituency boundary datasets.
- [Original Sabah Election Atlas](https://github.com/SRonaldooo/sabah-election-atlas).
- [Original Sarawak Election 2026 Atlas](https://github.com/SRonaldooo/sarawak-election-2026).

Each migrated state atlas retains its own source notes and technical dependencies. The shared Leaflet map layers, compatibility rules and external dependencies are documented in [methodology/map-boundaries.md](methodology/map-boundaries.md). See `states/sabah/README.md` and `states/sarawak/README.md`.

## Deploy with GitHub Pages

1. Open the repository's **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **GitHub Actions**.
3. The workflow in `.github/workflows/pages.yml` deploys the static website when commits reach `main`.

The repository is deployed through GitHub Actions. The published site is [malaysia-election-atlas](https://sronaldooo.github.io/malaysia-election-atlas/).

The site can also be run locally through an HTTP server:

```bash
python -m http.server 8000
```

Open http://localhost:8000.

## Roadmap

1. Add period-specific parliamentary boundaries for older federal elections and validate historical seat joins.
2. Add older DUN boundary layers for Peninsular states and validate their constituency lineages.
3. Fill historical data gaps and document incomplete state-specific election cycles.
4. Harmonise party identities across time without erasing original source labels.
5. Import federal and state by-elections and add candidate histories, electoral swing and margin analysis where geography is comparable.
6. Add automated schema, coverage, majority and source-total checks.

## Licence

The top-level application code is MIT-licensed. Imported datasets retain the licences and attribution requirements of their original sources; do not assume the MIT licence applies to third-party data.
