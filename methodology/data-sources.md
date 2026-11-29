# Data sources and attribution

## Federal parliamentary election results

The first Federal dataset imports source CSV files from [Tindak Malaysia — HISTORICAL-ELECTION-RESULTS](https://github.com/TindakMalaysia/HISTORICAL-ELECTION-RESULTS), covering the 1955 Federal Legislative Council election and general elections from 1959 through 2022.

The files are preserved in their source column layout. The browser interprets common constituency, party, candidate, vote, turnout and majority fields for the explorer. Column conventions differ across election years; validation is in progress.

## State election results

- **Sabah:** candidate-level election files and redelineation crosswalks from the original Sabah Election Atlas, sourced primarily from Tindak Malaysia. Boundary map uses the 2019 Sabah DUN delimitation from ElectionData.MY.
- **Sarawak:** normalized historical results and predecessor-seat links from the original Sarawak Election Atlas. The existing map and nomination snapshot are preserved.

## Additional source catalogue

[**ElectionData.MY Data Catalogue**](https://electiondata.my/data-catalogue/) lists candidate-level and constituency-level results for federal elections, all 13 states and by-elections from 1955 onwards, plus boundary datasets for multiple delimitation periods.

## Data quality statement

Importing a source file is not the same as independently validating it. Coverage, turnout, candidate counts, party labels and winning majorities must be cross-checked against primary Election Commission records or corroborated high-quality sources before a dataset is marked verified.
