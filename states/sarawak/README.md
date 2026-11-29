# Sarawak Election 2026 — DUN Atlas

An interactive, browser-based atlas for exploring all 82 Sarawak state constituencies and the candidates recorded at nomination on 28 November 2026.

## Features

- Hover over a constituency to preview its nominees.
- Click a constituency to open the current candidate list and historical election records.
- Search by constituency or candidate name.
- Filter by party and contested/uncontested status.
- Switch the map between the 2026 nomination snapshot and ten past state elections (1979–2021).
- View an overall election summary for each selected year, including original seat count, seats won by party/coalition, candidates, valid votes and popular-vote shares. The 2026 view is a nomination snapshot, not a result.
- Colour historical maps by winning party or coalition, with a distinct mixed-predecessor colour where old seat results disagree.
- Explore candidate-level results for ten Sarawak state elections from 1979 to 2021.
- Responsive layout for desktop and mobile.

## Data and methodology

- Current candidate roster: Bernama / SPR nomination dashboard, as captured after nominations closed on 28 November 2026.
- Current boundary layer: Sarawak 2015 DUN delimitation dataset (82 constituencies).
- Historical candidate-level results: Tindak Malaysia's public historical election-results repository.
- Historical elections included: 1979, 1983, 1987, 1991, 1996, 2001, 2006, 2011, 2016 and 2021.
- Historical predecessor relationships are linked using the published 1987, 1996, 2005 and 2015 redelineation-impact tables.

**Map-year colouring:** 2026 is a nomination snapshot (contested versus returned unopposed), not a result map. For 2021 and 2016, party/coalition colours follow the same 82-seat layout. For earlier years, current map polygons use the linked predecessor-seat results: a polygon receives a party/coalition colour when its linked predecessors agree, and amber when those predecessor winners differ. These are historical predecessor outcomes, not reconstructed modern-boundary vote totals.

**Important boundary caveat:** an old election result belongs to the constituency boundaries used for that election. Where a present-day DUN seat was created from, divided across, or substantially changed from older constituencies, the atlas lists the relevant predecessor-seat results separately. It does not combine their votes or pretend they are exact vote totals for today's boundaries. Some predecessor links are indicative where source crosswalks describe changed boundaries or a seat's formation from multiple areas. Candidate/vote fields absent from the source are displayed as “Not recorded”, not zero.

The 2026 map is a nomination snapshot, not election results. A single GPS nominee is labelled returned unopposed. Boundary geometries are indicative and should not be treated as cadastral survey lines.

## Files

- `index.html` — GitHub Pages loader.
- `atlas.gz.b64` — gzip-compressed atlas payload.
- `history-ui.js` — historical detail-panel rendering and shared historical-data loading.
- `history-map-ui.js` — election-year selector, historical map colours, legend and predecessor-aware tooltips.
- `history.json` — normalized candidate-level results and predecessor-seat links.
- `README.md` — sources and methodology.

## Run locally

Open `index.html` through a local HTTP server (for example, `python -m http.server`). The site needs an internet connection for Leaflet, OpenStreetMap tiles, the external GeoJSON boundary source, and the historical JSON file. The basemap uses the standard OpenStreetMap raster tile service and displays visible attribution; please keep usage to normal interactive viewing (no bulk downloads or prefetching).

## Sources

- [Bernama / SPR candidate dashboard](https://election.bernama.com/prn/sarawak/2026/penamaan/?detail=candidates&lang=en)
- [2015 DUN boundary dataset](https://electiondata.my/data-catalogue/sarawak-2015-dun/)
- [2026 proposed redelineation dataset](https://electiondata.my/data-catalogue/sarawak-2026-dun/)
- [Tindak Malaysia historical election results and redelineation-impact tables](https://github.com/TindakMalaysia/HISTORICAL-ELECTION-RESULTS)
- [Tindak Malaysia election map notes](https://www.tindakmalaysia.org/sarawak-election-site)
- [SPR list of Sarawak DUN seats](https://spr.gov.my/wp-content/uploads/2026/11/LAMPIRAN-D_SENARAI-PARLIMEN-DUN-SARAWAK.pdf)
