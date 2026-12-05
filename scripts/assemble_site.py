#!/usr/bin/env python3
"""Stage the deployable site in _site/ and fingerprint local asset URLs.

Run after build_data.py and build_boundaries.py. Every `?v=...` query string on a
local script/stylesheet reference in the staged HTML is replaced with a short
content hash of the referenced file, so browsers refetch exactly when it changes
(no hand-edited version strings). Also refreshes sitemap lastmod from git.
"""
import hashlib
import re
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "_site"

FILES = ["index.html", "README.md", "LICENSE", "sitemap.xml", "robots.txt",
         "google81b043df1321153a.html", ".nojekyll"]
DIRS = ["app", "methodology", "states"]
DATA_FILES = ["federal/elections.json", "states/manifest.json", "source-corrections.json",
              "boundaries/catalogue.json", "boundaries/source-lock.json",
              "boundaries/assets-manifest.json", "boundaries/build-report.json"]
DATA_DIRS = ["boundaries/assets", "build"]

REF = re.compile(r'((?:src|href)=")([^"?#:]+\.(?:js|css))\?v=[^"]*(")')


def fingerprint(html: Path) -> None:
    text = html.read_text(encoding="utf-8")

    def repl(m):
        target = (html.parent / m.group(2)).resolve()
        if not target.is_file():
            raise SystemExit(f"{html.relative_to(OUT)} references missing file {m.group(2)}")
        digest = hashlib.sha256(target.read_bytes()).hexdigest()[:10]
        return f"{m.group(1)}{m.group(2)}?v={digest}{m.group(3)}"

    html.write_text(REF.sub(repl, text), encoding="utf-8")


def main() -> None:
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()
    for name in FILES:
        shutil.copy2(ROOT / name, OUT / name)
    for name in DIRS:
        shutil.copytree(ROOT / name, OUT / name)
    for name in DATA_FILES:
        dest = OUT / "data" / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(ROOT / "data" / name, dest)
    for name in DATA_DIRS:
        shutil.copytree(ROOT / "data" / name, OUT / "data" / name)

    for html in OUT.rglob("*.html"):
        fingerprint(html)

    try:
        date = subprocess.run(["git", "log", "-1", "--format=%cs"], cwd=ROOT, capture_output=True,
                              text=True, check=True).stdout.strip()
        sitemap = OUT / "sitemap.xml"
        sitemap.write_text(re.sub(r"<lastmod>[^<]*</lastmod>", f"<lastmod>{date}</lastmod>",
                                  sitemap.read_text(encoding="utf-8")), encoding="utf-8")
    except (subprocess.CalledProcessError, FileNotFoundError):
        pass
    print(f"Staged site in {OUT.relative_to(ROOT)}/")


if __name__ == "__main__":
    main()
