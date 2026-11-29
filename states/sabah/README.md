# Sabah Election Atlas

Interactive electoral research atlas for the **73 Sabah DUN constituencies**, using the 2019 delimitation as the current map geography.

## First release
- Interactive constituency map with hover tooltips and clickable seat profiles.
- 2025 Sabah state election candidates and constituency results.
- Year selector for Sabah DUN elections from 1967 to 2025.
- Historical predecessor-seat links through Sabah's 1974, 1984, 1994, 2003 and 2019 delimitation-impact tables.
- Year-specific overall seat tallies, candidate vote totals and popular-vote shares.
- Search by constituency, candidate or winning party.

## Boundary methodology
The map uses ElectionData.MY's **2019 Sabah DUN delimitation** (73 GeoJSON features). The 2020 and 2025 elections use the 73-seat framework. Earlier elections used different boundaries and seat counts.

Historical links use published delimitation-impact tables from Tindak Malaysia. When one predecessor constituency split into multiple current constituencies, the predecessor result can be linked to each relevant current seat. **Historical vote totals are never added together or recalculated for modern boundaries.** Election-wide summaries use each election's original source-seat records, not duplicated modern-seat links. Two source seats in the 1967 and 1971 files do not link through the available published crosswalk chain and are shown as unmatched rather than guessed.

## Sources
1. **Tindak Malaysia — Historical Election Results** — candidate-level Sabah DUN results and delimitation-impact tables, 1967–2025.  
   https://github.com/TindakMalaysia/HISTORICAL-ELECTION-RESULTS
2. **ElectionData.MY — 2019 Delimitation of Sabah (DUN)** — 73 GeoJSON boundary features, listed as CC0.  
   https://electiondata.my/data-catalogue/sabah-2019-dun/
3. **Bernama — Official Results of the 17th Sabah State Election** — cross-check for the 2025 result and 37-seat majority line.  
   https://prn.bernama.com/sabah/news-en.php?id=2497069

## Important notes
- Latest completed Sabah state election in this dataset: **29 November 2025**.
- The 2025 DUN has 73 seats; 37 seats is a simple majority.
- Coalition labels and party alignments changed over time. Historical popular-vote shares are grouped using source coalition/party labels and should be interpreted in their period context.
- Candidate and predecessor-seat records are curated secondary data; consult original source records and Election Commission publications for formal/legal use.
- The initial version loads boundary GeoJSON from ElectionData.MY, basemap tiles from OpenStreetMap and Leaflet from its public CDN. If the boundary service is unavailable, candidate search and result summaries remain available but polygons will not appear.

## Run locally
Serve the repository over HTTP (not a `file://` URL):

```bash
python -m http.server 8000
```

Open http://localhost:8000.

## License and attribution
This is an independent visualization. Historical results are attributed to Tindak Malaysia and boundary data to ElectionData.MY. Refer to the respective source projects for their applicable licenses and citations. The application code in this repository is MIT licensed.
