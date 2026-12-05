# Sarawak DUN Election Atlas

Interactive Sarawak DUN atlas for the 82-seat 2015/2021 framework, with candidate-level historical results from 1979 to 2021 and a separate 2026 nomination snapshot.

## Features

- Switch between the 2026 nomination snapshot and ten past state elections.
- Historical DUN map layers load the delimitation used for the selected election.
- Click a historical polygon to inspect its original constituency result and candidates.
- Unmatched historical geometry remains neutral.
- Modern-seat predecessor history remains available in the detail panel; predecessor votes are never summed or reassigned to modern boundaries.

## Historical boundary vintages

| Election year | DUN map vintage |
|---|---:|
| 1979, 1983 | 1977 |
| 1987, 1991 | 1987 |
| 1996, 2001 | 1996 |
| 2006, 2011 | 2005 |
| 2016, 2021 | 2015 |
| 2026 | 2015 current layout; nomination snapshot only |

The 2026 map is not an election-result map. The atlas uses the 2015 gazetted layer for the current 82-seat layout rather than treating a proposed redelineation as law.

## Data and methodology

- Historical candidate-level results and predecessor-seat links: [Tindak Malaysia — Historical Election Results](https://github.com/TindakMalaysia/HISTORICAL-ELECTION-RESULTS).
- Boundary layers: [ElectionData.MY data catalogue](https://electiondata.my/data-catalogue/), listed as CC0/public domain.
- The current 82-seat DUN layout uses the 2015 delimitation.
- Historical geometries use their own original DUN code/name and results. Predecessor-seat records remain in the detail/history panel to explain later boundary relationships.

For years before 2016, the selected map uses the corresponding published historical DUN GeoJSON. Party colouring requires a direct original-seat code or unique name match. No votes are added or prorated across predecessor seats.

## Run locally

Serve the repository over HTTP:

```bash
python -m http.server 8000
```

Open `http://localhost:8000/states/sarawak/`.

## Attribution and licence

The application code is MIT licensed. Imported election results and CC0 boundary files retain their original source attribution and licensing requirements.

## Implementation notes

`index.html` is a plain, reviewable static document (earlier versions decompressed a base64-gzip blob and patched it with string replacement at runtime; that mechanism has been removed). Leaflet and every boundary layer are served from this repository — `app/vendor/leaflet/` and the hash-verified assets in `data/boundaries/assets/` — so the page makes no third-party script or data requests apart from OpenStreetMap map tiles. `history-ui.js` and `history-map-ui.js` add the election-year selector and historical polygons.
