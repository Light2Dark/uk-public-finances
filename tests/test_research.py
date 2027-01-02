import pytest

from public_finances.research import ResearchSource, compare_oscar, registry


def test_research_sources_are_pinned() -> None:
    sources = registry()
    assert {key: source.sha256 for key, source in sources.items()} == {
        "oscar_r12": "3dd371027a0f030b4af98b75aeb8a0835da6c63b97e8753af7eee7fc1629c92f",
        "oscar_r13": "270dee1d002ffe65a2acc4bd5b1458bf7500e1f8708a36a613a38a2bba4ce7c6",
        "scotland_accounts": "eb886fcb7c974f9ab2f2842208236f5c66cdabe534cdaae452c449f1fae66993",
        "ukea": "4513a8a33ba5122a9c03735861be26558b1efad2cbb61c6a7ee10bfe1eebb6c0",
        "esa11": "1de1e5d91531bea990826cf7ed28ff16db7ac7c876621fc264ab2e1930306105",
    }


def test_research_source_rejects_invalid_metadata() -> None:
    with pytest.raises(ValueError, match="checksum"):
        ResearchSource(
            "Example",
            "example.csv",
            "https://example.org/example.csv",
            "not-a-checksum",
            10,
            "2027-01-02",
        )
    with pytest.raises(ValueError, match="filename"):
        ResearchSource(
            "Example",
            "../example.csv",
            "https://example.org/example.csv",
            "0" * 64,
            10,
            "2027-01-02",
        )


def test_compare_oscar_summarises_differences() -> None:
    monthly = {("A", "RESOURCE"): 100, ("B", "CAPITAL"): -50}
    annual = {("A", "RESOURCE"): 95, ("B", "CAPITAL"): -50, ("C", "RESOURCE"): 10}
    assert compare_oscar(monthly, annual) == {
        "combinations": 3,
        "exact": 1,
        "different": 2,
        "max_abs_gbp": 10_000,
        "net_gbp": -5_000,
    }
