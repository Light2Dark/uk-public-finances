import hashlib
import json
import re
import time
import tomllib
from dataclasses import asdict, dataclass
from datetime import date
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from public_finances import paths

REGISTRY = paths.SOURCES
USER_AGENT = (
    "uk-public-finances/0.1.0 (+https://github.com/Light2Dark/uk-public-finances)"
)
ATTEMPTS = 3

MANUAL_SOURCES = {
    "capital": {"release": "2026-12", "publication_date": "2026-12-22"},
    "mod": {"release": "2026-07", "publication_date": "2026-07-15"},
    "reserve": {"release": "2026-09", "publication_date": "2026-09-29"},
}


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

    def verify(self, content: bytes, *, archive: bool = False) -> None:
        expected = (
            self.archive_sha256 if archive and self.archive_sha256 else self.sha256
        )
        if hashlib.sha256(content).hexdigest() != expected:
            raise ValueError(f"Checksum mismatch for {self.url}")


def registry() -> dict[str, Source]:
    return {
        key: Source(**values)
        for key, values in tomllib.loads(REGISTRY.read_text()).items()
    }


def download(url: str) -> bytes:
    request = Request(url, headers={"User-Agent": USER_AGENT})
    for attempt in range(ATTEMPTS):
        try:
            with urlopen(request, timeout=60) as response:
                return response.read()
        except HTTPError as error:
            if attempt == ATTEMPTS - 1 or (
                error.code < 500 and error.code not in (408, 429)
            ):
                raise
        except URLError, TimeoutError:
            if attempt == ATTEMPTS - 1:
                raise
        time.sleep(2**attempt)
    raise RuntimeError(f"Failed to download {url}")


def _resolve_source(name: str, source: Source, path: Path, cached: Path) -> bytes:
    if source.archive:
        content = paths.repo_path(source.archive).read_bytes()
        source.verify(content, archive=True)
        return content
    if cached.exists():
        content = cached.read_bytes()
    elif path.exists():
        content = path.read_bytes()
    else:
        try:
            content = download(source.url)
        except (HTTPError, URLError, TimeoutError) as error:
            raise RuntimeError(
                f"Failed to fetch source {name!r} from {source.url}: {error}"
            ) from error
    source.verify(content)
    return content


def _materialize(source: Source, path: Path, cached: Path, content: bytes) -> None:
    if source.archive:
        if not path.exists() or path.read_bytes() != content:
            path.write_bytes(content)
    elif path.exists():
        source.verify(path.read_bytes())
    else:
        path.write_bytes(content)
    if cached.exists():
        source.verify(cached.read_bytes(), archive=bool(source.archive))
    else:
        cached.write_bytes(content)


def fetch(raw: Path) -> None:
    raw.mkdir(parents=True, exist_ok=True)
    archive = raw.parent / "archive"
    archive.mkdir(exist_ok=True)
    manifest = {}
    for name, source in registry().items():
        path = raw / (name + Path(source.url).suffix)
        digest = source.archive_sha256 or source.sha256
        cached = archive / digest
        content = _resolve_source(name, source, path, cached)
        _materialize(source, path, cached, content)
        manifest[name] = {
            **asdict(source),
            "bytes": path.stat().st_size,
            "file": path.name,
            "local_sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
        }
    (raw / "manifest.json").write_text(json.dumps(manifest, indent=2))
