# Contributing

## Report an incorrect figure

[Open an issue](https://github.com/Light2Dark/uk-public-finances/issues/new) with a link to the view, the amount you saw and what you expected. A link to the source table or a short query helps us reproduce the difference. Leave private information out of public reports.

## Work on the website

Follow the [local setup instructions](README.md#run-locally). From `web/`, run the same checks as CI.

```sh
pnpm run check
pnpm test
pnpm build
pnpm exec playwright install --with-deps --only-shell chromium
pnpm exec playwright test
```

The [web guide](web/README.md) covers the diagram, source files and spending snapshots.

## Work on the data pipeline

Install [uv](https://docs.astral.sh/uv/getting-started/installation/). From the repository root, run the checks that don't need downloaded workbooks.

```sh
uv sync --locked
uv run ruff check
uv run ruff format --check
uv run pyrefly check
uv run pytest -m "not data"
```

For changes to sources or calculations, also run the integration tests and rebuild the reports. The first run needs network access.

```sh
uv run finances fetch
uv run pytest -m data
uv run finances run
```

Review `data/uk/2025-26/quality.md`. Keep published totals independent of the calculations they check. Keep hypothetical scenarios separate from the baseline. Follow the [verification guide](docs/verification.md). To verify the external research notes, run `uv run python -m public_finances.research`; the optional `--live` flag checks the current ONS workbook against the recorded hash and is point-in-time.

### Add or update a source

Enter `release`, `publication_date`, `url` and `sha256` in the [source registry](sources/2025-26.toml). Document the publisher and licence in [data attribution](DATA-LICENSE.md) and the units in the [dataset guide](docs/datasets.md). Follow the [edition checks](docs/methodology.md#reproduction-and-changes) before changing a parser.

## Submit a pull request

Branch from `main`. Explain what changed and how you checked it. If totals moved, say which ones and why. Include a test for any change in accounting behaviour.

Commit updated [spending snapshots](web/README.md#refresh-spending-snapshots) when their inputs change. Leave generated reports and caches in `data/`, `web/src/workbook-data/` and `web/public/source-data/` out of commits.
