#!/usr/bin/env python3
"""Checks the static site before it is published.

Run from anywhere:  python scripts/check_site.py

What it catches, in every HTML page at the repository root:
  * a link, image, video, stylesheet or script that points at a file that is
    not in the repository, including a wrong upper/lower case in the name
    (Windows forgives that, GitHub Pages does not);
  * a link to a "#section" that does not exist on the target page;
  * a JavaScript file that does not parse;
  * a sitemap.xml that lists a page that does not exist, or that leaves out a
    page search engines are allowed to index.

Pages built on the redesigned stylesheet (assets/css/site.css) get a second,
stricter set of checks: language, title, description, exactly one main
heading, alt text and dimensions on every image, no scripts, styles, fonts or
images loaded from another website, and no missing file (font, image)
referenced from their stylesheets.

Standard library only, so CI needs nothing installed. Exit code 1 on any problem.
"""
from __future__ import annotations

import argparse
import os
import re
import shutil
import subprocess
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

NEW_STYLESHEET = "assets/css/site.css"
URL_ATTRS = {"href", "src", "poster", "data", "action"}
# Elements whose URL is fetched when the page loads (as opposed to a link the
# visitor may click). On redesigned pages these must come from this site.
LOADED_TAGS = {"script", "img", "source", "video", "audio", "iframe", "embed", "object"}
LOADED_LINK_RELS = {"stylesheet", "preload", "icon", "apple-touch-icon", "modulepreload"}


class Page(HTMLParser):
    """Collects what the checks need from one HTML file."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.ids: set[str] = set()
        self.refs: list[tuple[str, str, str, int]] = []  # (tag, attribute, url, line)
        self.loaded: list[tuple[str, str, int]] = []  # (tag, url, line)
        self.stylesheets: list[str] = []
        self.images: list[tuple[dict[str, str | None], int]] = []
        self.lang: str | None = None
        self.title = ""
        self.description: str | None = None
        self.noindex = False
        self.h1_count = 0
        self.uses_new_stylesheet = False
        self._in_title = False

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        a = dict(attrs)
        line = self.getpos()[0]
        if a.get("id"):
            self.ids.add(a["id"])
        if tag == "html":
            self.lang = a.get("lang")
        elif tag == "title":
            self._in_title = True
        elif tag == "h1":
            self.h1_count += 1
        elif tag == "img":
            self.images.append((a, line))
        elif tag == "meta":
            name = (a.get("name") or "").lower()
            content = a.get("content") or ""
            if name == "description":
                self.description = content
            if name == "robots" and "noindex" in content.lower():
                self.noindex = True
            if content.startswith(("http://", "https://")):
                self.refs.append((tag, "content", content, line))
            if (a.get("http-equiv") or "").lower() == "refresh":
                match = re.search(r"url\s*=\s*(\S+)", content, flags=re.I)
                if match:
                    self.refs.append((tag, "refresh", match.group(1), line))

        rels = set((a.get("rel") or "").lower().split())
        for attr in URL_ATTRS:
            value = a.get(attr)
            if not value:
                continue
            self.refs.append((tag, attr, value, line))
            if tag == "link" and attr == "href":
                if value.split("?")[0].endswith(NEW_STYLESHEET):
                    self.uses_new_stylesheet = True
                if rels & LOADED_LINK_RELS:
                    self.loaded.append((tag, value, line))
                if "stylesheet" in rels:
                    self.stylesheets.append(value)
            elif tag in LOADED_TAGS and attr in {"src", "poster", "data"}:
                self.loaded.append((tag, value, line))
        if a.get("srcset"):
            for candidate in a["srcset"].split(","):
                url = candidate.strip().split(" ")[0]
                if url:
                    self.refs.append((tag, "srcset", url, line))
                    self.loaded.append((tag, url, line))

    def handle_endtag(self, tag: str) -> None:
        if tag == "title":
            self._in_title = False

    def handle_data(self, data: str) -> None:
        if self._in_title:
            self.title += data


def exists_exact_case(root: Path, relative: str) -> bool:
    """True if the path exists with exactly this spelling, as a web server on
    Linux would require. A trailing directory resolves to its index.html."""
    current = root
    parts = [part for part in relative.split("/") if part not in ("", ".")]
    for part in parts:
        if part == "..":
            current = current.parent
            continue
        try:
            if part not in os.listdir(current):
                return False
        except (FileNotFoundError, NotADirectoryError):
            return False
        current = current / part
    if current.is_dir():
        return (current / "index.html").is_file()
    return current.is_file()


def main() -> int:
    parser = argparse.ArgumentParser(description="Check the static site for broken references.")
    parser.add_argument("--root", default=str(Path(__file__).resolve().parent.parent), help="site folder (default: the repository root)")
    parser.add_argument("--site-url", default="https://asma-hachaichi.github.io/portfolio/", help="public address of the site; absolute links under it are checked as local files")
    parser.add_argument("--skip-js", action="store_true", help="do not run the JavaScript syntax check")
    args = parser.parse_args()

    root = Path(args.root).resolve()
    site_url = args.site_url.rstrip("/") + "/"
    base_path = urlsplit(site_url).path  # "/portfolio/"
    problems: list[tuple[str, int, str]] = []

    def problem(file: Path, line: int, message: str) -> None:
        problems.append((file.relative_to(root).as_posix(), line, message))

    html_files = sorted(root.glob("*.html"))
    if not html_files:
        print(f"No HTML pages found in {root}")
        return 1

    pages: dict[Path, Page] = {}
    for file in html_files:
        page = Page()
        page.feed(file.read_text(encoding="utf-8"))
        pages[file] = page

    def to_local(url: str, from_dir: Path) -> tuple[str, str] | None:
        """Maps a URL to (path relative to the site root, fragment), or None
        when it points at another website or is not a file reference."""
        url = url.strip()
        if url.startswith(site_url):
            url = base_path + url[len(site_url):]
        parts = urlsplit(url)
        if parts.scheme or parts.netloc or url.startswith("//"):
            return None
        path = unquote(parts.path)
        if path.startswith(base_path):
            path = path[len(base_path):]
        elif path.startswith("/"):
            path = path.lstrip("/")
        elif path:
            path = (from_dir.relative_to(root) / path).as_posix()
        return path, unquote(parts.fragment)

    strict_pages = 0
    strict_css: set[Path] = set()
    for file, page in pages.items():
        name = file.name
        for tag, attr, url, line in page.refs:
            local = to_local(url, file.parent)
            if local is None:
                continue
            path, fragment = local
            target = file if path in ("", ".") and not url.startswith(site_url) and not url.startswith("/") else None
            if target is None:
                if not exists_exact_case(root, path):
                    problem(file, line, f'<{tag} {attr}="{url}"> points at "{path or "/"}", which is not in the repository (check spelling and upper/lower case)')
                    continue
                candidate = root / path
                if candidate.is_dir():
                    candidate = candidate / "index.html"
                target = candidate if candidate.suffix == ".html" else None
            if fragment and target is not None and target in pages and fragment not in pages[target].ids:
                problem(file, line, f'<{tag} {attr}="{url}"> jumps to "#{fragment}", but {target.name} has no element with that id')

        if not page.uses_new_stylesheet:
            continue
        strict_pages += 1
        for href in page.stylesheets:
            local = to_local(href, file.parent)
            if local is not None and (root / local[0]).is_file():
                strict_css.add(root / local[0])
        if not page.lang:
            problem(file, 1, "the <html> element has no lang attribute")
        if not page.title.strip():
            problem(file, 1, "the page has no <title>")
        if page.description is None and not page.noindex:
            problem(file, 1, 'the page has no <meta name="description">')
        if page.h1_count != 1:
            problem(file, 1, f"the page has {page.h1_count} <h1> headings; it should have exactly one")
        for attrs, line in page.images:
            src = attrs.get("src") or "?"
            if "alt" not in attrs:
                problem(file, line, f'the image "{src}" has no alt attribute (use alt="" if it is decorative)')
            if not attrs.get("width") or not attrs.get("height"):
                problem(file, line, f'the image "{src}" has no width/height, so the page jumps while it loads')
        for tag, url, line in page.loaded:
            if to_local(url, file.parent) is None and not url.startswith("data:"):
                problem(file, line, f'<{tag}> loads "{url}" from another website; redesigned pages keep every file in the repository')

    # Files referenced from the redesigned pages' stylesheets (fonts, images).
    css_files = sorted(strict_css)
    for css in css_files:
        text = css.read_text(encoding="utf-8", errors="replace")
        for match in re.finditer(r"url\(\s*['\"]?([^'\")]+)['\"]?\s*\)", text):
            url = match.group(1).strip()
            if url.startswith(("data:", "#")):
                continue
            local = to_local(url, css.parent)
            if local is None:
                continue
            if not exists_exact_case(root, local[0]):
                line = text.count("\n", 0, match.start()) + 1
                problem(css, line, f'url("{url}") points at "{local[0]}", which is not in the repository')

    # The sitemap must list exactly the pages search engines may index: every
    # page that is not marked noindex, and nothing that does not exist.
    sitemap = root / "sitemap.xml"
    sitemap_urls = 0
    if sitemap.is_file():
        text = sitemap.read_text(encoding="utf-8")
        listed: set[str] = set()
        for match in re.finditer(r"<loc>\s*([^<\s]+)\s*</loc>", text):
            url = match.group(1)
            sitemap_urls += 1
            line = text.count("\n", 0, match.start()) + 1
            if not url.startswith(site_url):
                problem(sitemap, line, f'"{url}" is not under {site_url}')
                continue
            path = url[len(site_url):] or "index.html"
            if not exists_exact_case(root, path):
                problem(sitemap, line, f'"{url}" points at "{path}", which is not in the repository')
            listed.add(path)
        for file, page in pages.items():
            if page.noindex or file.name == "404.html":
                if file.name in listed:
                    problem(sitemap, 1, f"{file.name} is marked noindex (or is the 404 page) but is listed in the sitemap")
            elif file.name not in listed:
                problem(sitemap, 1, f"{file.name} can be indexed but is missing from the sitemap; add it, or mark the page noindex")

    # JavaScript must at least parse.
    js_files = sorted(set(root.glob("*.js")) | set((root / "assets" / "js").glob("*.js")))
    js_checked = 0
    if js_files and not args.skip_js:
        node = shutil.which("node")
        if node is None:
            print("node is not installed, so JavaScript syntax cannot be checked (use --skip-js to skip it)")
            return 1
        for js in js_files:
            result = subprocess.run([node, "--check", str(js)], capture_output=True, text=True)
            js_checked += 1
            if result.returncode != 0:
                lines = result.stderr.strip().splitlines()
                detail = next((line for line in lines if "Error" in line), "syntax error")
                problem(js, 1, f"JavaScript does not parse: {detail}")

    in_actions = os.environ.get("GITHUB_ACTIONS") == "true"
    for file, line, message in problems:
        print(f"{file}:{line}: {message}")
        if in_actions:
            print(f"::error file={file},line={line}::{message}")

    summary = f"{len(html_files)} pages ({strict_pages} with the full checks), {len(css_files)} stylesheets, {js_checked} scripts, {sitemap_urls} sitemap entries"
    if problems:
        print(f"\nFAILED: {len(problems)} problem(s) in {summary}.")
        return 1
    print(f"OK: no problems in {summary}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
