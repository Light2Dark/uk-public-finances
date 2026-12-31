import hashlib
import json
import re
import tomllib
from dataclasses import asdict, dataclass
from datetime import date
from pathlib import Path
from urllib.request import urlopen

REGISTRY = Path("sources/2025-26.toml")


@dataclass(frozen=True)
class Source:
    release: str
    url: str
    sha256: str
    publication_date: str
    archive: str | None = None
    archive_sha256: str | None = None
    bulletin: str | None = None

    def __post_init__(self) -> None:
        date.fromisoformat(self.publication_date)
        if not re.fullmatch(r"[0-9a-f]{64}", self.sha256) or not self.url.startswith(
            "https://"
        ):
            raise ValueError(f"Invalid source: {self.url}")

    def verify(self, content: bytes) -> None:
        if hashlib.sha256(content).hexdigest() not in (
            self.sha256,
            self.archive_sha256,
        ):
            raise ValueError(f"Checksum mismatch for {self.url}")


def registry() -> dict[str, Source]:
    return {
        key: Source(**values)
        for key, values in tomllib.loads(REGISTRY.read_text()).items()
    }


def fetch(raw: Path) -> None:
    raw.mkdir(parents=True, exist_ok=True)
    archive = raw.parent / "archive"
    archive.mkdir(exist_ok=True)
    manifest = {}
    for name, source in registry().items():
        path = raw / (name + Path(source.url).suffix)
        digest = source.archive_sha256 or source.sha256
        cached = archive / digest
        if source.archive:
            content = Path(source.archive).read_bytes()
            if hashlib.sha256(content).hexdigest() != digest:
                raise ValueError(f"Archive checksum mismatch for {name}")
        elif cached.exists():
            content = cached.read_bytes()
        elif path.exists():
            content = path.read_bytes()
        else:
            with urlopen(source.url, timeout=60) as response:
                content = response.read()
        source.verify(content)
        if path.exists():
            source.verify(path.read_bytes())
        else:
            path.write_bytes(content)
        if not cached.exists():
            cached.write_bytes(content)
        else:
            source.verify(cached.read_bytes())
        manifest[name] = {
            **asdict(source),
            "bytes": path.stat().st_size,
            "file": path.name,
            "local_sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
        }
    (raw / "manifest.json").write_text(json.dumps(manifest, indent=2))
