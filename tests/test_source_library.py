import json
from pathlib import Path

from public_finances.source_library import (
    MANIFEST_VERSION,
    load_manifest,
    write_manifest,
)


def test_manifest_cache_invalidates_wrong_version_and_missing_sheets(
    tmp_path: Path,
) -> None:
    manifest = tmp_path / "sheets.json"
    (tmp_path / "0.bin").write_bytes(b"sheet")
    manifest.write_text(json.dumps(["Legacy"]))
    assert load_manifest(tmp_path, manifest) is None
    manifest.write_text(
        json.dumps({"version": MANIFEST_VERSION + 1, "sheets": ["Legacy"]})
    )
    assert load_manifest(tmp_path, manifest) is None

    write_manifest(tmp_path, manifest, ["Current"])
    payload = json.loads(manifest.read_text())
    assert payload == {"version": MANIFEST_VERSION, "sheets": ["Current"]}
    assert load_manifest(tmp_path, manifest) == ["Current"]

    (tmp_path / "1.bin").write_bytes(b"stale")
    write_manifest(tmp_path, manifest, ["Current"])
    assert not (tmp_path / "1.bin").exists()

    (tmp_path / "0.bin").unlink()
    assert load_manifest(tmp_path, manifest) is None
