# Contributing to Malaysia Election Atlas

Thank you for helping improve the Atlas. The project is intended to be a careful, reproducible historical research resource. Data integrity matters more than filling a gap quickly.

## Core principles

1. **Preserve the source.** Do not overwrite original CSVs or migrated source JSON with normalized output. Add or correct an import in a way that leaves its source and provenance traceable.
2. **Never invent an election result.** Do not infer a winner, candidate, vote total, turnout, electorate or majority from another year or a neighbouring constituency.
3. **Keep historical constituencies separate.** A predecessor relationship is metadata. Do not add, prorate or redistribute old constituency votes to create a result on a later boundary.
4. **Keep unknowns unknown.** Missing party labels, candidate votes, codes and turnout values should remain unavailable rather than guessed.
5. **Document exceptions.** Any exact-name boundary join must be narrow, state-scoped where appropriate, unique on both sides, covered by a test and explained in the boundary methodology.
6. **Retain attribution.** Every new source import must identify its publisher, source URL or repository path, the files used and any relevant licence or reuse terms.

## Local setup

The core data tools use the Python standard library. The browser application is a static site and should be served over HTTP rather than opened as a local file URL.

**Windows:**

1. Run: py -3 scripts/build_data.py
2. Run: py -3 scripts/build_boundaries.py
3. Run: py -3 -m unittest discover -s scripts -p "test_*.py" -v
4. Run: node --check app/topojson.js
5. Run: node --check app/app.js
6. Run: node scripts/test_topojson.cjs and node scripts/test_lib.cjs
7. Optional UI check: npm ci, npx playwright install chromium, then node scripts/smoke_test.cjs (CI always runs it against the staged site; set CHROMIUM_PATH to use a pre-installed Chromium). It also runs axe-core and fails on serious or critical accessibility violations
8. Start the site: py -3 -m http.server 8000

**macOS / Linux:** Use python3 instead of py -3 in the Python commands above.

Open http://localhost:8000.

The boundary build retrieves the 37 historical TopoJSON source files listed in the boundary catalogue, validates them and compares them with the committed source lock. Generated files under data/build/ and data/boundaries/assets/ are intentionally ignored by Git.

## Adding or correcting election data

Before changing an import:

- Identify the exact upstream source and the relevant election year, state and constituency.
- Preserve the original column labels and values whenever possible.
- Record the upstream file path and provenance in the relevant catalogue or methodology document.
- Add or update parser tests for new column variations and edge cases.
- Run the normalizer and inspect the generated validation report.
- Investigate new warnings; do not silence a discrepancy by changing source values to make arithmetic match.

The warning ceilings in data/known-warnings.json are regression controls, not approvals of individual discrepancies. New warning categories or higher counts should be investigated. If a source correction reduces a warning count, lower the ceiling to the new observed count.

Row-level fingerprints are value-sensitive (source, category, seat and the discrepancy values), so a flagged seat whose numbers change fails the build even though its count is unchanged. After an *intentional* change (a documented correction, or a reviewed new check), run `python3 scripts/build_data.py --update-baseline`, then review the `data/known-warnings.json` diff and refresh [methodology/known-discrepancies.md](methodology/known-discrepancies.md). Never use it to silence a regression you have not investigated. Checks include arithmetic (candidate totals, majority), winner-versus-top-vote, missing or negative votes, turnout range, valid votes versus electorate, and duplicate candidates.

## Updating historical boundary sources

Do not update boundary hashes merely to make CI pass. When ElectionData.MY changes a map file:

1. Review the source diff or compare the old and new files and confirm the change is expected.
2. Check the feature count, constituency identifiers, properties and geometry.
3. Run the complete election-to-boundary audit.
4. Inspect the generated boundary build report, including unmatched and newly matched examples.
5. Only then run: python3 scripts/build_boundaries.py --update-lock

On Windows, use py -3 instead of python3.

Review and commit data/boundaries/source-lock.json together with any methodology or matching-rule changes. Do not introduce fuzzy name matching, seat-number inference or predecessor vote aggregation.

## Frontend changes

- Keep the static-site architecture unless a documented requirement justifies a backend or build dependency.
- Escape untrusted source labels before inserting them into HTML.
- Keep URL parameters stable and validate requested state, election year and seat against the loaded manifests and rows.
- Update cache-busting query strings when changing browser assets referenced by index.html.
- Keep the map neutral for unmatched and proxy geometries.

## Pull requests and issue reports

A useful report includes the selected election, state (where relevant), constituency code, what happened, what was expected and a reproducible source citation. For a proposed data correction, include a primary or clearly attributable source and identify the exact field that supports the change.

All changes should pass the GitHub Actions workflow before deployment.
