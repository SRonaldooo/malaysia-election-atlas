## Summary

What does this change and why?

## Data and provenance (if election data or boundaries changed)

- [ ] Original source files are preserved, not overwritten
- [ ] Source, publisher and files used are documented
- [ ] No results were inferred, estimated or reallocated across boundaries
- [ ] `data/known-warnings.json` ceilings are unchanged or lowered, not raised to pass CI

## Checks

- [ ] `python3 scripts/build_data.py` and `python3 scripts/build_boundaries.py` pass
- [ ] `python3 -B -m unittest discover -s scripts -p "test_*.py"` passes
- [ ] `node --check app/app.js` and `node scripts/test_topojson.cjs` pass
- [ ] Tried the change in a browser (keyboard use included for UI changes)
