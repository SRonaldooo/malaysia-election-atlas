# Malaysia Election Atlas

**One repository for Malaysia's federal and state electoral history.**

The website has two top-level modes:

- **Federal** — select a federal election and explore original parliamentary constituency results.
- **State** — select one of the 13 states, then use that state's DUN election atlas.

Live site (after GitHub Pages is enabled): https://sronaldooo.github.io/malaysia-election-atlas/

## First release status

| Area | Current status |
|---|---|
| Federal election selector | Available: 1955 and 1959–2022 (16 election datasets) |
| Federal results explorer | Available: searchable source-seat table, party seat tally, candidate detail |
| Federal historical boundary maps | Not yet integrated |
| Sabah | Migrated: 15 DUN election years, candidate-level results, five redelineation crosswalks and original map interface |
| Sarawak | Migrated: 10 DUN election years (1979–2021), historical predecessor links and 2026 nomination-snapshot interface |
| Other 11 states | Listed in State selector; data import and map integration pending |

The 1955 dataset is the pre-independence Federal Legislative Council election. It is intentionally distinguished from later parliamentary general elections.

Federal source CSVs are stored unchanged in `data/federal/source/`. The first browser parser handles common candidate, party, turnout, valid-vote and majority columns; column conventions differ across decades, so this import should be treated as a research build, not as fully validated official statistics.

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
│   │   └── source/              # Federal source CSVs, 1955–2022
│   └── states/
│       └── manifest.json
├── states/
│   ├── sabah/                   # Full historical data + standalone atlas
│   └── sarawak/                 # Full historical data + standalone atlas
├── methodology/
│   ├── data-sources.md
│   └── historical-boundaries.md
└── .github/workflows/
    └── pages.yml
```

## Important historical-boundary rule

An election result belongs to the boundaries in use at that election. If an old constituency was later split or merged, the old result must not be represented as if it were a result on modern boundaries.

This project preserves original source-seat data and uses documented predecessor links where available. It does not add predecessor votes together, prorate them, or invent modern-boundary vote totals. Federal historical boundary mapping is still future work.

## Sources and attribution

- [Tindak Malaysia — Historical Election Results](https://github.com/TindakMalaysia/HISTORICAL-ELECTION-RESULTS): federal source CSVs and historical state election data.
- [ElectionData.MY — Data Catalogue](https://electiondata.my/data-catalogue/): candidate-level results, constituency statistics and boundary datasets for parliamentary and state elections, including by-elections. ElectionData.MY datasets are dedicated to the public domain (CC0).
- [Original Sabah Election Atlas](https://github.com/SRonaldooo/sabah-election-atlas).
- [Original Sarawak Election 2026 Atlas](https://github.com/SRonaldooo/sarawak-election-2026).

Each migrated state atlas retains its own source notes and technical dependencies. See `states/sabah/README.md` and `states/sarawak/README.md`.

## Deploy with GitHub Pages

1. Open the repository's **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **GitHub Actions**.
3. The workflow in `.github/workflows/pages.yml` deploys the static website when commits reach `main`.

The site uses relative paths and can also be run locally through an HTTP server:

```bash
python -m http.server 8000
```

Open http://localhost:8000.

## Roadmap

1. Add a national federal parliamentary map, joining the Peninsular Malaysia, Sabah and Sarawak boundary datasets.
2. Import and validate the remaining 11 states' DUN result histories and constituency lineages.
3. Bring all 13 states onto the shared map/results engine while preserving the original standalone atlases.
4. Add federal and state by-elections, party/candidate histories, electoral swing and margin analysis.
5. Add automated data-schema, coverage, majority and source-total checks.

## Licence

The top-level application code is MIT-licensed. Imported datasets retain the licences and attribution requirements of their original sources; do not assume the MIT licence applies to third-party data.
