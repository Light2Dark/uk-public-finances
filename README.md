# UK Public Finances

Explore how much the UK government received, borrowed and spent from **April 2025 to March 2026**.

[Datasets](docs/datasets.md) · [Methodology](docs/methodology.md) · [Research notes](docs/research.md) · [Verification](docs/verification.md) · [Contributing](CONTRIBUTING.md)

![The explorer shows how public spending on social protection breaks down into pensions, disability support and other services.](web/src/assets/explorer-light.png)

Follow spending by service, department or region. Select a figure to see how it was calculated, open the original source or download a statement.

This independent project brings together figures from the Office for National Statistics (ONS), HM Treasury and other public bodies. The accounts show how receipts and borrowing fund spending overall. They cannot tell you which taxes paid for a particular service.

## Run locally

Install [uv](https://docs.astral.sh/uv/getting-started/installation/), Node.js 26 and pnpm 12. From the repository root, run

```sh
cd web
pnpm install --frozen-lockfile
pnpm dev
```

The first run downloads source files. Open the local URL printed in the terminal. See the [web guide](web/README.md) for development and build instructions.

## Build the datasets

To analyse the figures yourself, run these commands from the repository root with uv.

```sh
uv sync --locked
uv run finances run
```

The build verifies the source files and writes 27 Parquet tables and 23 CSV exports to `data/uk/2025-26/`. Open `catalog.json` for columns and units, or `quality.md` to see where the calculations differ from published totals.

The [dataset guide](docs/datasets.md) includes example queries and explains which figures overlap.

## Contributing

Found a discrepancy or want to improve the explorer? See [Contributing](CONTRIBUTING.md).

## Licence

Original code and documentation use the [MIT licence](LICENSE). Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). See [data sources and attribution](DATA-LICENSE.md).
