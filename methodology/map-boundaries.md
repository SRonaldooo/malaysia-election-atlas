# Boundary maps and historical compatibility

## Historical boundary sources

The atlas now selects the digitised constituency boundary vintage that was in force at or before the selected election year. It uses the GeoJSON layers published in the [ElectionData.MY data catalogue](https://electiondata.my/data-catalogue/). The boundary maps are identified as **CC0 / public domain** and expose constituency identifiers such as `code_parlimen` and `code_dun`.

The endpoint convention is:

```text
https://lake.electiondata.my/maps/delimitations/{region}_{year}_{type}.geojson
```

where `type` is `parlimen` or `dun`.

### Parliamentary boundaries

| Region | Digitised vintages |
|---|---|
| Peninsular Malaysia | 1954, 1958, 1974, 1984, 1994, 2003, 2018 |
| Sabah | 1966, 1974, 1984, 1994, 2003, 2019 |
| Sarawak | 1968, 1977, 1987, 1996, 2005, 2015 |

The Federal map combines the relevant regional layers for the selected general-election year. For example, GE14 (2018) uses Peninsular 2018, Sabah 2003 and Sarawak 2015; GE15 (2022) uses Peninsular 2018, Sabah 2019 and Sarawak 2015.

### State DUN boundaries

| Region | Digitised vintages |
|---|---|
| Peninsular Malaysia | 1958, 1974, 1984, 1994, 2003, 2018 |
| Sabah | 1966, 1974, 1984, 1994, 2003, 2019 |
| Sarawak | 1968, 1977, 1987, 1996, 2005, 2015 |

The shared explorer now handles all 13 states and loads the Peninsular, Sabah or Sarawak DUN vintage appropriate to the selected state and election year. The separate Sabah and Sarawak research pages remain available as supplementary deep dives, but no longer replace the common state-results interface.

The boundary vintage schedule is stored in `data/boundaries/catalogue.json` so that the application does not hard-code a single modern map.

## Join and historical-result rules

1. Select the most recent published boundary vintage on or before the election year.
2. Join results using normalized original constituency codes (for example, `N. 1` and `N.01` are treated as the same identifier).
3. The shared explorer joins by normalized original constituency code by default. It does not use fuzzy matching.
4. One documented exception applies to the 1955 Federal Legislative Council election: the source uses legacy `NO. x` constituency identifiers, while the 1954 parliamentary boundary layer uses `P.xxx` codes. For that election only, the app permits an exact, unique constituency-name match. The 52 source seat names match the 52 boundary features one-to-one; ambiguous or unmatched names remain neutral.
5. Colour only a polygon that has a direct code match or this documented exact-name match to an original result from that election. Unmatched polygons remain neutral.
5. Do not add or prorate votes across predecessor constituencies to fabricate totals for later boundaries.
6. Retain predecessor-seat analysis in the detail panel. It explains how a modern seat relates to older seats, but is not a substitute for an election-year map.

### Earliest DUN proxy

The catalogue's earliest Peninsular DUN layer is 1958, while selected state contests in the source data date to 1954/1955. For those earlier contests, the atlas shows the 1958 layer as a **neutral approximate geography reference only**. It does not colour those polygons using 1954/1955 winners or imply that the 1958 delimitation was already in force.

### Coverage limitations

The listed vintages are digitised map layers, not proof that every feature can be joined to every results file. Historical codes, names and delimitation schedules vary. The map note reports how many polygons are directly joined; unmatched features are left neutral, and the original results remain available in the table.

## Runtime dependencies

- Leaflet 1.9.4 is loaded from unpkg.
- Base-map tiles are served by OpenStreetMap's standard tile service and are attributed in the map.
- Boundary GeoJSON is fetched from ElectionData.MY at runtime and cached in memory during a browsing session. If its data lake or CORS service is unavailable, map polygons may fail to load even though the local election tables continue to work. Election result rows are precompiled into a consistent JSON schema by scripts/build_data.py before deployment; this build pipeline does not yet audit the remote geometry joins.

## Academic citation

The ElectionData.MY catalogue recommends citing the boundary digitisation and validation work as:

Thevananthan, T., & Chacko, D. P. (2025). *The Malaysian Election Corpus (MECo): Electoral Maps and Cartograms from 1954 to 2025*. arXiv preprint arXiv:2512.24211.
