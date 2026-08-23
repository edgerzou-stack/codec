#!/usr/bin/env python3
"""Deterministic repository checks for documentation and generated assets."""

from __future__ import annotations

import hashlib
import html
from html.parser import HTMLParser
from pathlib import Path
import re
import sys
from urllib.parse import unquote, urlsplit


ROOT = Path(__file__).resolve().parents[1]
SKIP_DIRS = {".git", ".venv", "venv", "__pycache__"}
MARKDOWN_LINK_RE = re.compile(r"!?\[[^\]]*\]\(([^)]+)\)")
CSS_URL_RE = re.compile(r"url\(\s*(['\"]?)(.*?)\1\s*\)", re.IGNORECASE)
EXACT_SEMVER_RE = re.compile(r"^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$")
NPM_CDN_RE = re.compile(
    r"https://(?:cdn\.jsdelivr\.net/npm|unpkg\.com)/"
    r"(?P<package>(?:@[^/\s'\"<>]+/)?[^@/\s'\"<>]+)"
    r"(?:@(?P<version>[^/\s'\"<>]+))?/"
)
AUTHOR_PATH_RE = re.compile(r"(?:/Users/[^/\s]+/|/home/[^/\s]+/|[A-Za-z]:\\Users\\[^\\\s]+\\)")
TEXT_SUFFIXES = {".css", ".htm", ".html", ".md", ".py", ".txt", ".yaml", ".yml"}
FORBIDDEN_URLS = {
    "polyfill.io": "unsafe and unavailable polyfill provider",
    "edgerzou-stack.github.io/inter-pred-architecture/": "archived Inter Prediction site",
    "edgerzou-stack.github.io/rate-control-dashboard/": "archived Rate Control site",
    "edgerzou-stack.github.io/hevc-cabac-emc-dashboard/": "archived CABAC site",
    "edgerzou-stack.github.io/cmodel-deblock-doc/": "archived Deblock site",
    "edgerzou-stack.github.io/intra-pred-architecture/": "archived Intra Prediction site",
    "edgerzou-stack.github.io/cmodel-sao-doc/": "archived SAO site",
    "github.com/edgerzou-stack/rdo-architecture": "archived RDO repository",
}


class ResourceParser(HTMLParser):
    """Collect file-bearing HTML attributes with source line numbers."""

    RESOURCE_ATTRIBUTES = {
        "a": {"href"},
        "audio": {"src"},
        "embed": {"src"},
        "iframe": {"src"},
        "img": {"src", "srcset"},
        "input": {"src"},
        "link": {"href"},
        "object": {"data"},
        "script": {"src"},
        "source": {"src", "srcset"},
        "track": {"src"},
        "video": {"poster", "src"},
    }

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.resources: list[tuple[int, str]] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        wanted = self.RESOURCE_ATTRIBUTES.get(tag.lower(), set())
        for name, value in attrs:
            if value is None or name.lower() not in wanted:
                continue
            if name.lower() == "srcset":
                for item in value.split(","):
                    candidate = item.strip().split(maxsplit=1)[0]
                    if candidate:
                        self.resources.append((self.getpos()[0], candidate))
            else:
                self.resources.append((self.getpos()[0], value.strip()))


def repository_files(*suffixes: str) -> list[Path]:
    wanted = set(suffixes)
    return sorted(
        path
        for path in ROOT.rglob("*")
        if path.is_file()
        and not any(part in SKIP_DIRS for part in path.relative_to(ROOT).parts)
        and (not wanted or path.suffix.lower() in wanted)
    )


def display(path: Path) -> str:
    return path.relative_to(ROOT).as_posix()


def strip_markdown_code(text: str) -> str:
    kept: list[str] = []
    fence: str | None = None
    for line in text.splitlines():
        marker = line.lstrip()[:3]
        if marker in {"```", "~~~"}:
            fence = None if fence == marker else marker if fence is None else fence
            kept.append("")
            continue
        if fence is not None:
            kept.append("")
            continue
        kept.append(re.sub(r"`[^`]*`", "", line))
    return "\n".join(kept)


def markdown_resources(path: Path, text: str) -> list[tuple[int, str]]:
    cleaned = strip_markdown_code(text)
    resources: list[tuple[int, str]] = []
    for match in MARKDOWN_LINK_RE.finditer(cleaned):
        raw = match.group(1).strip()
        if raw.startswith("<") and ">" in raw:
            raw = raw[1 : raw.index(">")]
        else:
            raw = raw.split(maxsplit=1)[0]
        line = cleaned.count("\n", 0, match.start()) + 1
        resources.append((line, raw))
    return resources


def html_resources(path: Path, text: str) -> list[tuple[int, str]]:
    parser = ResourceParser()
    parser.feed(text)
    resources = parser.resources
    for match in CSS_URL_RE.finditer(text):
        line = text.count("\n", 0, match.start()) + 1
        resources.append((line, match.group(2).strip()))
    return resources


def local_target(source: Path, raw_target: str) -> Path | None:
    target = html.unescape(raw_target).strip().strip("<>")
    if not target or target.startswith(("#", "//")):
        return None
    parsed = urlsplit(target)
    if parsed.scheme or parsed.netloc:
        return None
    path_text = unquote(parsed.path)
    if not path_text or "{" in path_text or "}" in path_text:
        return None
    if path_text.startswith("/codec/"):
        resolved = ROOT / path_text.removeprefix("/codec/")
    elif path_text.startswith("/"):
        resolved = ROOT / path_text.lstrip("/")
    else:
        resolved = source.parent / path_text
    return resolved.resolve(strict=False)


def check_local_resources() -> list[str]:
    errors: list[str] = []
    for path in repository_files(".md", ".html", ".htm", ".css"):
        text = path.read_text(encoding="utf-8", errors="replace")
        if path.suffix.lower() == ".md":
            resources = markdown_resources(path, text)
        elif path.suffix.lower() in {".html", ".htm"}:
            resources = html_resources(path, text)
        else:
            resources = [
                (text.count("\n", 0, match.start()) + 1, match.group(2).strip())
                for match in CSS_URL_RE.finditer(text)
            ]
        for line, raw_target in resources:
            target = local_target(path, raw_target)
            if target is None:
                continue
            try:
                target.relative_to(ROOT)
            except ValueError:
                errors.append(f"{display(path)}:{line}: local reference escapes repository: {raw_target}")
                continue
            if not target.exists():
                errors.append(f"{display(path)}:{line}: missing local resource: {raw_target}")
    return errors


def check_forbidden_and_mutable_urls() -> list[str]:
    errors: list[str] = []
    for path in repository_files(*TEXT_SUFFIXES):
        # The checker necessarily contains the deny-list literals it enforces.
        if path == Path(__file__).resolve():
            continue
        text = path.read_text(encoding="utf-8", errors="replace")
        for needle, description in FORBIDDEN_URLS.items():
            for match in re.finditer(re.escape(needle), text, re.IGNORECASE):
                line = text.count("\n", 0, match.start()) + 1
                errors.append(f"{display(path)}:{line}: forbidden URL ({description}): {needle}")
        for match in NPM_CDN_RE.finditer(text):
            version = match.group("version")
            if version is None or EXACT_SEMVER_RE.fullmatch(version) is None:
                line = text.count("\n", 0, match.start()) + 1
                shown = version if version is not None else "unversioned"
                errors.append(
                    f"{display(path)}:{line}: CDN package must use an exact version "
                    f"({match.group('package')}@{shown})"
                )
    return errors


def check_generator_paths() -> list[str]:
    errors: list[str] = []
    for path in repository_files(".py"):
        if path == Path(__file__).resolve():
            continue
        text = path.read_text(encoding="utf-8", errors="replace")
        for match in AUTHOR_PATH_RE.finditer(text):
            line = text.count("\n", 0, match.start()) + 1
            errors.append(f"{display(path)}:{line}: author-machine absolute path: {match.group(0)}")
    return errors


def file_digest(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def check_duplicate_html() -> list[str]:
    by_digest: dict[str, list[Path]] = {}
    for path in repository_files(".html", ".htm"):
        by_digest.setdefault(file_digest(path), []).append(path)
    errors: list[str] = []
    for paths in by_digest.values():
        if len(paths) > 1:
            names = ", ".join(display(path) for path in paths)
            errors.append(f"duplicate HTML resources have identical content: {names}")
    return errors


def main() -> int:
    checks = [
        ("local links and HTML resources", check_local_resources),
        ("forbidden and mutable URLs", check_forbidden_and_mutable_urls),
        ("generated output paths", check_generator_paths),
        ("duplicate HTML resources", check_duplicate_html),
    ]
    all_errors: list[str] = []
    for label, check in checks:
        errors = check()
        print(f"[{('PASS' if not errors else 'FAIL')}] {label}")
        all_errors.extend(errors)
    if all_errors:
        print("\nRepository quality errors:", file=sys.stderr)
        for error in all_errors:
            print(f"- {error}", file=sys.stderr)
        return 1
    print("All repository quality checks passed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
