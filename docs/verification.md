# Verification guide

Use this checklist for each release. Keep the build reproducible, check the source cells, and leave unexplained differences visible.

## Every release

1. **Clean rebuild.** Start without `data/`, run `uv sync --locked` and `uv run finances run`, then rebuild into a fresh directory and compare the SHA-256 hashes of all generated files.
2. **Code checks.** Run `uv run ruff check`, `uv run ruff format --check`, `uv run pyrefly check` and `uv run pytest`.
3. **Provenance.** Re-download every entry in `sources/2025-26.toml` and confirm its checksum, release and publication date. Check `sources/manual-2025-26.toml` against the cited documents. Confirm the archived ONS workbook agrees with the live download for every selected observation.
4. **Cell fidelity.** Keep the workbook-cell tests in `tests/test_publications.py` covering PESA, November, HMRC, DWP, CRA, functions and OSCAR. For edition changes, also compare every exported table against an independent extraction of the raw workbooks before changing expected counts.
5. **Controls and residuals.** Review `data/uk/2025-26/quality.md`. Explain every change in a residual, tolerance or departmental difference. Never widen a tolerance or change an expected count to clear a failure. Keep hypothetical scenarios outside the baseline.
6. **Mapping decisions.** Review department mappings, budget classifications, supplements and reserved judgements. Record any change in [methodology](methodology.md#approved-mapping-decisions) and add a test for it.
7. **Fresh eyes.** Give the website or `/llms.txt` and the original publications to someone else, or to an agent without access to the pipeline, and ask them to reproduce selected headline figures. Do not treat the site and its own extract as independent evidence.
8. **Website checks.** From `web/`, run `pnpm run check`, `pnpm test` and `pnpm build`. Check changed views in a browser, including filters, scopes and double-counting limits.
9. **Sign-off.** Add the date, commit, checks run, residual notes and any open limitations below.

## Verification log

### 2025–26 release

- **Verified:** 2027-01-02
- **Commit:** based on `64bc9d6` plus verification follow-up commits
- **Checks:** clean build deterministic; all registered and manual source hashes confirmed; all 27 datasets independently recomputed cell-for-cell with zero mismatches; published-control differences reproduced; mapping decisions approved; historical OSCAR years consistent; 57 Python tests, 60 web tests, web check and build passed.
- **Approved decisions:** all eight mapping/classification options A; recorded in [methodology](methodology.md#approved-mapping-decisions).
- **Limitations:** browser-level Playwright end-to-end tests were not run in the verification environment; an external fresh-eyes review is still recommended before publication.
- **Sign-off:** pending.
