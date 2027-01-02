import pytest

from public_finances.research import ResearchSource, compare_oscar, registry


def test_research_sources_are_pinned() -> None:
    sources = registry()
    assert set(sources) == {
        "oscar_r12",
        "oscar_r13",
        "scotland_accounts",
        "ukea",
        "esa11",
    }
    assert sources["oscar_r12"].sha256 == (
        "3dd371027a0f030b4af98b75aeb8a0835da6c63b97e8753af7eee7fc1629c92f"
    )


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
