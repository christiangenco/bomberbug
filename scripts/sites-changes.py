#!/usr/bin/env python3
"""Turn a Vite `dist` folder into the files and changes.json for GXB Sites.

    npm run build
    python3 scripts/sites-changes.py dist OUT      # OUT must not exist yet
    sites-cli upload bomberbug $(find OUT/assets -type f)
    sites-cli save bomberbug --branch draft --changes OUT/changes.json
    sites-cli wait-preview bomberbug --branch draft

index.html is not uploaded: Sites writes the page head, and the body is below.
"""

import hashlib
import json
import shutil
import sys
from pathlib import Path

DESCRIPTION = "A Bomberman-style game: play the computer or your friends, on a computer or a phone."
FAVICON = "assets/img/BomberBug.gif"
# Goes inside the page head, so the screen is not white while the css file loads.
HEAD_CSS = "html, body { background: #1a1a2e; }"
CSP = "; ".join([
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    # cdn.gxbsites.com serves the icons that Sites puts in the page head.
    "img-src 'self' data: https://cdn.gxbsites.com",
    "manifest-src 'self'",
    "connect-src 'self'",
    "media-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
    "object-src 'none'",
])


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def only(dist, suffix):
    found = list((dist / "assets").glob(f"*.{suffix}"))
    if len(found) != 1:
        sys.exit(f"expected one .{suffix} file in {dist}/assets, found {len(found)}")
    return found[0]


def main(dist, out):
    files = {}  # public path -> file in OUT/assets

    def add(source, public_path):
        target = out / "assets" / public_path
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source, target)
        files["/" + public_path] = target

    for folder in ("img", "sound"):
        for source in sorted((dist / folder).iterdir()):
            add(source, f"{folder}/{source.name}")

    # js and css are named by their content, so a browser never keeps an old one.
    names = {}
    for suffix in ("js", "css"):
        source = only(dist, suffix)
        names[suffix] = f"bomberbug-{digest(source)[:32]}.{suffix}"
        add(source, names[suffix])

    public_files = {path: str(file.relative_to(out)) for path, file in files.items()}
    changes = [
        {"op": "put", "kind": "asset", "key": public_files[path], "digest": digest(file)}
        for path, file in files.items()
    ]
    changes.append({"op": "put", "kind": "config", "document": {
        "name": "BomberBug",
        "title_template": "{title}",
        "favicon": {"url": FAVICON},
        "content_security_policy": CSP,
        "public_files": public_files,
    }})
    changes.append({"op": "put", "kind": "page", "key": "/", "document": {
        "format": "html",
        "css": HEAD_CSS,
        "metadata": {"title": "BomberBug", "description": DESCRIPTION},
        "body": (
            f'<link rel="stylesheet" href="/{names["css"]}">'
            # Text for a visitor or a search engine without JavaScript.
            # The game replaces it when it starts.
            '<div id="root"><h1>BomberBug</h1>'
            '<p>A classic Bomberman-style game in your browser, against the computer or friends.</p></div>'
            f'<script type="module" src="/{names["js"]}"></script>'
        ),
    }})
    (out / "changes.json").write_text(json.dumps(changes, indent=2) + "\n")
    print(f"{len(files)} files and changes.json written to {out}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    dist, out = Path(sys.argv[1]), Path(sys.argv[2])
    if out.exists():
        sys.exit(f"{out} already exists")
    main(dist, out)
