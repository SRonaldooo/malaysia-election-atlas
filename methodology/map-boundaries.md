# Boundary maps and historical compatibility

## Interactive map layers used by the first map release

The application uses GeoJSON boundary layers published by [ElectionData.MY](https://electiondata.my/data-catalogue/). The boundary datasets are listed as **CC0** and include constituency identifiers used to join the result tables.

### Federal parliamentary map

The national map combines three regional layers:

- [Peninsular Malaysia, 2018 Parliament](https://electiondata.my/data-catalogue/peninsular-2018-parlimen/) — 166 features; GeoJSON endpoint: `https://lake.electiondata.my/maps/delimitations/peninsular_2018_parlimen.geojson`.
- [Sabah, 2019 Parliament](https://electiondata.my/data-catalogue/sabah-2019-parlimen/) — GeoJSON endpoint: `https://lake.electiondata.my/maps/delimitations/sabah_2019_parlimen.geojson`.
- [Sarawak, 2015 Parliament](https://electiondata.my/data-catalogue/sarawak-2015-parlimen/) — GeoJSON endpoint: `https://lake.electiondata.my/maps/delimitations/sarawak_2015_parlimen.geojson`.

Together, these three layers represent the contemporary 222 parliamentary constituencies used for the first Federal map view.

### State DUN maps

The shared state explorer for the 11 Peninsular states uses the [2018 Peninsular Malaysia DUN boundary layer](https://electiondata.my/data-catalogue/peninsular-2018-dun/), comprising 445 features:

`https://lake.electiondata.my/maps/delimitations/peninsular_2018_dun.geojson`

The map filters this layer by the GeoJSON `state` property and joins `code_dun` to the source DUN constituency code. Sabah and Sarawak open their migrated state-specific map interfaces and retain their own boundary layers and predecessor-seat logic.

## Result colouring and historical boundaries

A map may be interactive without implying that every historical result can be projected onto a present-day constituency.

- For federal 2018 and 2022, the shared federal map colours polygons by the matching source constituency code.
- For federal years before 2018, the map remains a neutral contemporary geography reference. The result table continues to show original constituency rows.
- For the 11 Peninsular state explorers, the 2018, 2022, 2023 and 2026 source results can be coloured where their codes match the 2018 DUN layer.
- For earlier state-election years, polygons remain neutral. Original result rows and candidate data remain available in the table and profile.
- Sabah and Sarawak preserve their separate historical predecessor crosswalks. The map does not add predecessor votes together or represent them as new-boundary vote totals.

This is a deliberate first-stage limitation. Further historical boundary layers should be added by delimitation period, with each period's result codes and map features tested before party colouring is enabled.

## Runtime dependencies

- Leaflet 1.9.4 is loaded from unpkg.
- Base-map tiles are served by OpenStreetMap's standard tile service and are attributed in the map.
- ElectionData.MY GeoJSON layers are fetched at runtime. A temporary outage or CORS change at the data lake can prevent polygons from appearing, even while local election tables continue to work.

## Academic citation

The ElectionData.MY catalogue recommends citing the boundary digitisation and validation work as:

Thevananthan, T., & Chacko, D. P. (2025). *The Malaysian Election Corpus (MECo): Electoral Maps and Cartograms from 1954 to 2025*. arXiv preprint arXiv:2512.24211.
