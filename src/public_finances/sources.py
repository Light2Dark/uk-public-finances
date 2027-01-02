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


@dataclass(frozen=True)
class ManualSource:
    title: str
    release: str
    publication_date: str
    mapping: str
    url: str
    sha256: str
    size: int
    retrieved: str
    reference: str

    def __post_init__(self) -> None:
        date.fromisoformat(self.publication_date)
        date.fromisoformat(self.retrieved)
        if not self.url.startswith("https://") or not re.fullmatch(
            r"[0-9a-f]{64}", self.sha256
        ):
            raise ValueError(f"Invalid manual source: {self.url}")
        if self.size <= 0 or Path(self.mapping).name != self.mapping:
            raise ValueError(f"Invalid manual source metadata: {self.mapping}")


def manual_registry() -> dict[str, ManualSource]:
    return {
        key: ManualSource(**values)
        for key, values in tomllib.loads(paths.MANUAL_REGISTRY.read_text()).items()
    }


MANUAL_SOURCES = manual_registry()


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
        digests = [self.sha256]
        if self.archive_sha256 is not None:
            digests.append(self.archive_sha256)
        if not self.url.startswith("https://") or not all(
            re.fullmatch(r"[0-9a-f]{64}", digest) for digest in digests
        ):
            raise ValueError(f"Invalid source: {self.url}")

    @property
    def digest(self) -> str:
        return self.archive_sha256 or self.sha256

    def verify(self, content: bytes, *, archive: bool = False) -> None:
        expected = (
            self.archive_sha256 if archive and self.archive_sha256 else self.sha256
        )
        if hashlib.sha256(content).hexdigest() != expected:
            raise ValueError(f"Checksum mismatch for {self.url}")


def source_path(raw: Path, name: str, source: Source) -> Path:
    return raw / (name + Path(source.url).suffix)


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


def _materialize(path: Path, cached: Path, content: bytes) -> None:
    if not path.exists() or path.read_bytes() != content:
        path.write_bytes(content)
    if not cached.exists() or cached.read_bytes() != content:
        cached.write_bytes(content)


def fetch(raw: Path) -> None:
    raw.mkdir(parents=True, exist_ok=True)
    archive = raw.parent / "archive"
    archive.mkdir(exist_ok=True)
    manifest = {}
    for name, source in registry().items():
        path = source_path(raw, name, source)
        cached = archive / source.digest
        content = _resolve_source(name, source, path, cached)
        _materialize(path, cached, content)
        manifest[name] = {
            **asdict(source),
            "bytes": path.stat().st_size,
            "file": path.name,
            "local_sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
        }
    (raw / "manifest.json").write_text(json.dumps(manifest, indent=2))
