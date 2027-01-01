# Contributing

For a data issue, include the financial year, publication edition, source table, cell or series code, expected amount, observed amount and a small query that reproduces it. Explain whether the figure is on a cash, accrual or budget basis. Leave private information out of public reports.

For a code change, branch from main and run these checks from the repository root with [uv](https://docs.astral.sh/uv/).

```sh
uv sync --locked
uv run ruff check
uv run ruff format --check
uv run pyrefly check
uv run pytest
uv run finances run
```

Review the generated quality report. In the pull request, describe which totals moved and why. Include a test for changed accounting behaviour. Preserve published controls independently of reconstructions. Keep assumptions in separate scenarios.

For new sources, record the publisher, licence, edition, units, URL and hash. Review headers, scope, totals and signs before changing parser assumptions. Follow the [methodology](docs/methodology.md) and [data terms](DATA-LICENSE.md). Keep cached workbooks and generated data under `data/`, `web/src/workbook-data/` and `web/public/source-data/` out of commits; the tracked snapshots in `web/src/spending/` are intentionally committed.
