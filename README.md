# Malaysia Election Atlas

**One repository for Malaysia's federal and state electoral history.**

The website has two top-level modes:

- **Federal** — select a federal election and explore original parliamentary constituency results.
- **State** — select any of the 13 states in one shared DUN results interface, with consistent selectors, maps, tables, candidate profiles and coalition/party seat views.

Live site: **[Malaysia Election Atlas](https://sronaldooo.github.io/malaysia-election-atlas/)**

## First release status

| Area | Current status |
|---|---|
| Federal election selector | 1955 and 1959–2022 (16 imported election datasets) |
| Federal results explorer | Searchable source-seat table, candidate vote counts and valid-vote shares, and coalition or individual-party seat breakdown |
| Federal parliamentary map | Historical Peninsular, Sabah and Sarawak layers selected by election year; direct code matches plus a documented exact-name join for the 1955 FLC election |
| 13 state DUN maps | Region-specific historical DUN layer selected by election year; direct original-code matches coloured |
| Federal and state by-elections | Not yet imported into the shared explorer |
| All 13 states | Shared DUN results explorer, state/year selectors, interactive map, searchable table, candidate vote counts and valid-vote shares, profiles, coalition and nested party seat tallies |
| Sabah | Shared explorer: 15 DUN election years (1967–2025), candidate-level results and historical boundaries; supplementary predecessor/crosswalk atlas remains linked |
| Sarawak | Shared explorer: 11 DUN election datasets (1969–2021), including the first direct election held across 1969–1970; original-seat results, predecessor links and historical boundaries |

The 1955 Federal dataset is the pre-independence Federal Legislative Council election. It is intentionally distinguished from later parliamentary general elections.

The Peninsular state datasets in the shared explorer currently include:
- Selected 1954 and 1955 state elections where the source has separate files.
- Federal-cycle state election result datasets from 1959 through 1999, with documented year/state gaps.
- 2013 and 2018 state results.
- 2022 records where available (including a dedicated Johor 2022 file, and Perlis, Perak and Pahang in the national DUN file).
- 2023 PRN6 data for Kedah, Kelantan, Terengganu, Pulau Pinang, Selangor and Negeri Sembilan.
- Separate 2026 results files for Johor, Melaka and Negeri Sembilan.
- A separate 1978 Kelantan dataset.

The Sabah election returns and later Sarawak elections are normalized into `data/states/history/sabah.json` and `data/states/history/sarawak.json` for the shared interface. The first direct Sarawak election (1969–1970) is separately imported from the preserved `data/states/source/1969.csv`. Sarawak's older results are kept as distinct original constituencies; predecessor relationships are metadata, not a basis for adding or reallocating votes.

## Singapore as a historical Malaysian jurisdiction

Singapore appears in the state/historical selector as a separate historical entry, not as a current Malaysian state. The Atlas includes the 21 September 1963 Legislative Assembly election, which Singapore's Elections Department identifies as the only Legislative Assembly election held while Singapore was part of Malaysia. The official ELD results page is the source for all 51 original constituency names, 210 candidate entries, party labels, candidate votes and elector counts.

For this import, valid votes are calculated by summing the listed candidate votes and the winning margin is calculated from the top two candidates. Turnout is left unavailable because the cited ELD results page does not publish it. The `SG-1963-###` codes are Atlas identifiers, not historical official constituency codes. The map deliberately shows no 1963 constituency polygons: its contemporary basemap is geographic context only, never a substitute for historical electoral divisions. See [Singapore source methodology](methodology/data-sources.md#singapore-historical-malaysian-jurisdiction) and [map-boundary methodology](methodology/map-boundaries.md#singapore-historical-map-coverage).


Not every state held a DUN election in every federal general-election year. The selector only offers years for which a source dataset has been imported for that state. Missing years are not filled with estimated results. The state explorers remain source imports, not independently audited official statistics. Singapore is a separate historical jurisdiction, not part of the present-day state list. The Atlas imports the 1963 Legislative Assembly election because Singapore's Elections Department identifies it as the only Legislative Assembly election conducted while Singapore was part of the Federation of Malaysia. The imported constituency codes prefixed `SG-1963-` are stable Atlas-assigned identifiers, not historical official seat numbers. By-elections are not included in this first release, although they are part of the longer-term all-elections scope.

## Run locally

```bash
python3 scripts/build_data.py        # compile source CSVs into data/build/ (git-ignored)
python3 scripts/build_boundaries.py  # fetch and verify boundary TopoJSON into data/boundaries/assets/
python3 -m http.server 8000          # then open http://localhost:8000

# Optional: browser smoke test (needs `npm ci` once; Playwright browsers via `npx playwright install chromium`)
node scripts/smoke_test.cjs
```

Pull requests run the same build, audit and test steps in CI (`.github/workflows/ci.yml`). See [CONTRIBUTING.md](CONTRIBUTING.md) for the full checklist and the data-integrity rules.

## Using the data

The normalized results are published as plain JSON with every deployment (for example `/data/build/federal/2022.json`). Field-by-field documentation is in [methodology/data-schema.md](methodology/data-schema.md). Treat them as source imports and check each row's `auditFlags`. The seats the build currently flags are listed in [methodology/known-discrepancies.md](methodology/known-discrepancies.md); they are unresolved, not approved.

## Accessibility

Result rows are keyboard-focusable (Tab, then Enter or Space opens a constituency profile). The page has a skip link, visible focus outlines and respects reduced-motion settings. Maps are a visual supplement: every mapped result is also available in the searchable table. Accessibility problems can be reported through the bug-report issue template.

## Repository layout

```text
.
├── index.html
├── app/
│   ├── app.js
│   ├── maps.js                   # Leaflet layer: boundary loading, seat-to-polygon joins, tooltips
│   ├── lib.js                    # Pure, unit-tested helpers (escaping, shares, party and map-name logic)
│   ├── topojson.js
│   ├── styles.css
│   └── vendor/leaflet/           # Vendored Leaflet 1.9.4 (BSD-2-Clause); no runtime CDN
├── scripts/
│   ├── build_data.py             # Standard-library source normalizer and audit
│   ├── build_boundaries.py       # Fetch, verify and audit local TopoJSON assets
│   ├── test_build_data.py        # Election-data normalizer tests
│   ├── test_build_boundaries.py  # Boundary validation and join tests
│   ├── test_topojson.cjs         # Browser TopoJSON decoder tests
│   ├── test_lib.cjs              # Unit tests for app/lib.js
│   ├── smoke_test.cjs            # Playwright smoke test of the real UI (federal + state modes)
│   └── assemble_site.py          # Stage _site/ and fingerprint asset URLs with content hashes
├── data/
│   ├── build/                    # Generated JSON and validation report (git-ignored)
│   ├── known-warnings.json       # CI warning-count and issue-fingerprint baseline
│   ├── source-corrections.json   # Non-destructive, evidence-linked correction overlays
│   ├── boundaries/
│   │   ├── catalogue.json        # Historical boundary vintage schedule
│   │   ├── source-lock.json      # Reviewed SHA-256 pins for 37 map sources
│   │   ├── assets/               # Generated local TopoJSON (git-ignored)
│   │   ├── assets-manifest.json  # Generated asset names and hashes
│   │   └── build-report.json     # Generated geometry and join audit
│   ├── federal/
│   │   ├── elections.json
│   │   ├── coverage.json
│   │   └── source/               # Preserved federal source CSVs, 1955–2022
│   └── states/
│       ├── manifest.json
│       ├── history/              # Preserved normalized Sabah and Sarawak source data
│       └── source/               # Preserved Peninsular DUN CSVs and special state files
├── states/
│   ├── sabah/                   # Historical data + standalone atlas
│   └── sarawak/                 # Historical data + standalone atlas
├── methodology/
│   ├── data-sources.md
│   └── map-boundaries.md
└── .github/workflows/
    ├── ci.yml                    # PR checks (build, audit, tests)
    └── pages.yml                 # Build, test and deploy to GitHub Pages
```

## Coalition and individual-party seat tallies

The results explorer can show winning seats by coalition or by individual winning party. Party view nests each party under its coalition/affiliation for that election, so a coalition's total can be inspected alongside the contribution of its component parties. The source winner label is used to distinguish entries such as `BN - UMNO` (coalition: BN; party: UMNO). Independent candidates are grouped as Independent. Candidates recorded as `DIRECT` are shown as `Direct (no party)`, not mislabelled as a political party. Where a source records only a coalition and does not identify the winning party, that seat is excluded from individual-party subtotals and the interface reports the unclassified count. Party identities are not assumed to be constant across different election eras.

## Important historical-boundary rule

An election result belongs to the boundaries in use at that election. If an old constituency was later split or merged, the old result must not be represented as if it were a result on modern boundaries.

This project preserves original source-seat data and uses documented predecessor links where available. It does not add predecessor votes together, prorate them, or invent modern-boundary vote totals. Federal, Peninsular state, Sabah and Sarawak maps choose from published historical boundary vintages. Singapore's 1963 results currently have no verified historical constituency polygon layer: the map shows geographic context only and does not substitute modern electoral divisions. Polygons are coloured on direct code matches, with narrowly documented exact-name joins for the 1955 Federal Legislative Council election and the 1959, 1964 and 1969 Peninsular DUN elections. Only unique seat names within the same state are accepted; unmatched names stay neutral. The 1954/1955 state contests use the earliest available Peninsular DUN boundary (1958) as a neutral reference only. See [map boundary methodology](methodology/map-boundaries.md).

## Shareable election and constituency links

The explorer keeps the current selection in the page URL, so an election or source-seat profile can be bookmarked and shared. Examples:

- Federal: `?mode=federal&year=2022&seat=P.001`
- State: `?mode=state&state=Sabah&year=2025&seat=N.01`

The `seat` parameter is optional. Invalid years, states or constituency codes fall back to an available default rather than inventing a result.

## Sources and attribution

- [Tindak Malaysia — Historical Election Results](https://github.com/TindakMalaysia/HISTORICAL-ELECTION-RESULTS): federal and state source CSVs, historical candidate results, and redelineation-impact tables.
- [ElectionData.MY — Data Catalogue](https://electiondata.my/data-catalogue/): Malaysian federal and 13-state DUN results, by-elections and constituency boundary datasets.
- [Singapore Elections Department — 1963 Legislative Assembly General Election Results](https://www.eld.gov.sg/elections_past_parliamentary1963.html): Singapore historical-jurisdiction candidate results, party labels, vote totals and electors.
- [Original Sabah Election Atlas](https://github.com/SRonaldooo/sabah-election-atlas).
- [Original Sarawak Election 2026 Atlas](https://github.com/SRonaldooo/sarawak-election-2026).

The shared state screen handles all 13 current Malaysian states, while Singapore appears separately as a historical Malaysian jurisdiction (1963–1965). The Singapore entry contains the 21 September 1963 Legislative Assembly election only; it is not counted as a fourteenth current Malaysian state. The separate Sabah and Sarawak research atlases remain available as supplementary deep dives for predecessor-seat history, crosswalks and the Sarawak nomination snapshot. Shared Leaflet map layers and external dependencies are documented in [methodology/map-boundaries.md](methodology/map-boundaries.md). See `states/sabah/README.md` and `states/sarawak/README.md`.

## Build-time data normalization and validation

The original source files are preserved under `data/federal/source/`, `data/states/source/` and `data/states/history/`. The Singapore 1963 transcription is stored at `data/states/source/singapore-1963.csv` and is attributed to the official ELD returns. Two reviewed corrections are maintained separately in `data/source-corrections.json`: the 1982 Perak Gopeng/Guntong Independent candidate reassignment (secondary archive cross-check, not yet verified against the original SPR gazette) and the 2021 Sarawak Lambir majority correction under official P.U. (B) 1/2022. The build applies these overlays only when the exact expected source values match; raw source files remain unchanged and correction notes appear in the affected seat profiles. The browser does not parse those mixed source formats. Instead, a standard-library Python build step compiles them into one consistent JSON row schema under `data/build/`:

- Federal datasets: `data/build/federal/{year}.json`.
- State datasets: `data/build/states/{state-slug}/{year}.json`.
- Audit summary: `data/build/validation-report.json`.
- Public deployed reports: [Election data audit](https://sronaldooo.github.io/malaysia-election-atlas/data/build/validation-report.json) and [historical boundary join audit](https://sronaldooo.github.io/malaysia-election-atlas/data/boundaries/build-report.json).

The generated directory is intentionally git-ignored and recreated on every build. The pipeline does not rewrite, merge or estimate election results. It checks required source columns, required files, non-empty dataset coverage, duplicate constituency codes and arithmetic consistency where the source provides enough vote data. Every affected constituency receives machine-readable `auditFlags` in its compiled row; the explorer marks those rows with an information icon and explains the source-versus-calculated values in the seat detail panel. The validation report retains complete issue records and stable SHA-256 fingerprints. CI compares both warning counts and exact issue fingerprints with `data/known-warnings.json`; a new issue therefore fails the build even when it replaces another issue and leaves the total unchanged. Lower counts are allowed, and resolved fingerprints should be removed as part of a documented source correction. After applying the two documented overlays, the current ceilings are 4 candidate-vote/valid-vote discrepancies and 9 recorded-majority discrepancies. The initial 16 issue fingerprints were reduced by three: two Perak 1982 candidate-total flags and the corrected Lambir majority flag. These remaining fingerprints are regression controls, not proof that each underlying discrepancy has been independently verified. The report retains the first examples for quick reading and a complete seat-level issue register for review; investigate discrepancies and lower the ceilings when source corrections reduce the counts. No source values are silently adjusted. Historical boundary inputs are separately pinned by SHA-256 and expected feature counts in `data/boundaries/source-lock.json`; an upstream map change stops deployment until it is reviewed and deliberately re-pinned. Missing files, incompatible schemas, empty configured datasets, failed unit tests, a warning-baseline regression or a failed build stop deployment.

Run the build and tests before starting the local site. The build applies `data/source-corrections.json` before auditing; do not edit raw imports to implement a correction. Each overlay has a stable ID, exact value guards, an evidence level and source links. To intentionally refresh upstream boundary snapshots after reviewing the source changes, run `scripts/build_boundaries.py --update-lock`, inspect the updated `data/boundaries/source-lock.json` and `build-report.json`, then commit the reviewed lock changes. Normal builds never update the lock automatically.

**Windows (PowerShell or Command Prompt):**
```powershell
py -3 scripts/build_data.py
py -3 scripts/build_boundaries.py
py -3 -m unittest discover -s scripts -p "test_*.py" -v
py -3 -m http.server 8000
```

**macOS / Linux:**
```bash
python3 scripts/build_data.py
python3 scripts/build_boundaries.py
python3 -m unittest discover -s scripts -p "test_*.py" -v
python3 -m http.server 8000
```

Then open http://localhost:8000. GitHub Actions runs the same build and tests before publishing GitHub Pages. The published frontend remains a static site and has no Python runtime dependency.

The election audit report is a reproducibility and quality-control aid, not an independent audit against SPR gazetted returns. Historical map assets are downloaded as CC0 TopoJSON during the build, validated, content-hash named and served from this repository's own Pages site. The browser no longer fetches constituency geometry from the ElectionData.MY data lake at runtime. The boundary build report records source hashes, feature counts, identifier checks and election-to-boundary join coverage, including every unmatched source seat and the reason it remains unjoined. Documented legacy name joins normalize punctuation and spacing only, preserve word order, and still require a unique match on both sides. A deploy is stopped if an asset is missing, malformed or has no usable join for a non-proxy election map.

## Deploy with GitHub Pages

1. Open the repository's **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **GitHub Actions**.
3. The workflow in `.github/workflows/pages.yml` builds and audits the JSON datasets, runs the normalizer tests, then deploys the static website when commits reach `main`.

The repository is deployed through GitHub Actions. The workflow assembles a dedicated `_site/` directory containing the browser assets, compiled election JSON, validated local TopoJSON boundary snapshots, boundary catalogue, methodology pages and supplementary Sabah/Sarawak atlases. Preserved source CSVs, normalized source archives and Python build scripts remain in the Git repository but are not duplicated into the public Pages artifact. The published site is [malaysia-election-atlas](https://sronaldooo.github.io/malaysia-election-atlas/).

For local development, first run the build and test commands above, then start the HTTP server at http://localhost:8000.

## Roadmap

1. Audit parliamentary and all-state DUN historical code joins against the published GeoJSON vintages; document unmatched and ambiguous constituencies.
2. Expand crosswalk coverage for constituency renamings, splits and mergers, without reallocating historical votes.
3. Fill historical data gaps and document incomplete state-specific election cycles.
4. Harmonise party identities across time without erasing original source labels.
5. Import federal and state by-elections and add candidate histories, electoral swing and margin analysis where geography is comparable.
6. Add automated schema, coverage, majority and source-total checks.

## Contributing, citation and data reuse

- **Contribute:** see [CONTRIBUTING.md](CONTRIBUTING.md) for the data-integrity rules, local test commands and the reviewed boundary-update procedure.
- **Cite:** the repository includes [CITATION.cff](CITATION.cff) metadata for software citation.
- **Data reuse:** read [DATA_LICENSE.md](DATA_LICENSE.md) before redistributing or commercially reusing imported election data. The application licence does not automatically apply to third-party datasets.
- **Report issues:** use the GitHub issue templates to report an application bug or propose a source-backed data correction.

## Licence

The top-level application code is MIT-licensed. Imported datasets retain the licences and attribution requirements of their original sources; do not assume the MIT licence applies to third-party data.
