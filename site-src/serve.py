#!/usr/bin/env python3
"""Local preview server: plain static files, but every response says Cache-Control: no-cache,
so a browser always revalidates and never shows an old page or script after a rebuild.

    python3 site-src/serve.py [port]     # serves the repository root, default port 8743
"""
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


class NoCacheHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8743
    handler = partial(NoCacheHandler, directory=str(ROOT))
    print(f"Serving {ROOT} at http://localhost:{port}/next/")
    ThreadingHTTPServer(("", port), handler).serve_forever()
