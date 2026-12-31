import argparse

from public_finances.pipeline import OUTPUT, RAW, build
from public_finances.sources import fetch


def main() -> None:
    parser = argparse.ArgumentParser(description="UK public finances 2025–26")
    parser.add_argument("command", choices=["fetch", "run"])
    args = parser.parse_args()
    fetch(RAW)
    if args.command == "run":
        build(RAW, OUTPUT)
        print((OUTPUT / "quality.md").read_text())
