#!/usr/bin/env python3
"""Local preview server with auto-rebuild and live reload.

Watches site-src and the source images and rebuilds the published pages on change.
Also watches next/*.css and next/*.js so direct asset edits refresh the browser.
Every HTML response gets a tiny poll script; /__preview reports the current
generation so the page reloads when something changes.

    python3 site-src/serve.py [port]     # default 8743 → http://localhost:8743/
"""
import json
import subprocess
import sys
import threading
import time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "site-src"
ASSETS = ROOT / "next"
BUILD = SRC / "build.py"

RELOAD_JS = """<script>(function(){
  var gen=null, box=null;
  function show(msg){
    if(!msg){ if(box){ box.remove(); box=null; } return; }
    if(!box){
      box=document.createElement("pre");
      box.style.cssText="position:fixed;z-index:99999;left:0;right:0;top:0;margin:0;padding:12px 16px;max-height:40vh;overflow:auto;background:#7a1f16;color:#fff;font:13px/1.5 ui-monospace,Menlo,monospace;white-space:pre-wrap;box-shadow:0 2px 12px rgba(0,0,0,.3)";
      document.body.appendChild(box);
    }
    box.textContent="Build failed — showing the last good page\\n"+msg;
  }
  function tick(){
    fetch("/__preview",{cache:"no-store"}).then(function(r){return r.json()}).then(function(j){
      if(gen===null) gen=j.gen;
      else if(j.gen!==gen) { location.reload(); return; }
      show(j.error);
    }).catch(function(){}).then(function(){setTimeout(tick,400)});
  }
  tick();
})()</script>"""

state = {"gen": 0, "building": False, "error": None, "last_build": None}
lock = threading.Lock()


def _sig(paths):
    out = []
    for p in paths:
        if p.is_file():
            try:
                st = p.stat()
                out.append((str(p.relative_to(ROOT)), st.st_mtime_ns, st.st_size))
            except OSError:
                pass
    return tuple(sorted(out))


def src_fingerprint():
    paths = list(SRC.glob("templates/**/*"))
    paths += list(SRC.glob("i18n/**/*"))
    paths += list(ASSETS.glob("img/shots/*.webp")) + list(ASSETS.glob("img/moment-*.webp"))
    paths += list(ASSETS.glob("img/log/*.webp"))
    for name in ("shots.json", "build.py"):
        p = SRC / name
        if p.exists():
            paths.append(p)
    return _sig(paths)


def asset_fingerprint():
    return _sig(list(ASSETS.glob("*.css")) + list(ASSETS.glob("*.js")))


def bump(reason):
    with lock:
        state["gen"] += 1
        gen = state["gen"]
    print(f"[reload] {reason}  gen={gen}", flush=True)


def build(reason="start"):
    with lock:
        state["building"] = True
        state["error"] = None
    print(f"[build] {reason}…", flush=True)
    try:
        r = subprocess.run(
            [sys.executable, str(BUILD)],
            cwd=str(ROOT),
            capture_output=True,
            text=True,
        )
        err = None if r.returncode == 0 else (r.stderr or r.stdout or "build failed").strip()
        if err:
            print(err, file=sys.stderr, flush=True)
        with lock:
            state["building"] = False
            state["error"] = err
            state["last_build"] = reason
            if r.returncode == 0:
                state["gen"] += 1
                print(f"[build] ok  gen={state['gen']}", flush=True)
            else:
                print(f"[build] failed", flush=True)
    except Exception as e:
        with lock:
            state["building"] = False
            state["error"] = str(e)
        print(f"[build] error: {e}", file=sys.stderr, flush=True)


def watch_loop():
    last_src = src_fingerprint()
    last_assets = asset_fingerprint()
    build("initial")
    last_src = src_fingerprint()
    last_assets = asset_fingerprint()
    pending_since = None
    while True:
        time.sleep(0.25)
        src = src_fingerprint()
        assets = asset_fingerprint()
        if src != last_src:
            last_src = src
            pending_since = time.monotonic()
            continue
        if pending_since is not None and time.monotonic() - pending_since >= 0.2:
            pending_since = None
            build("source changed")
            last_assets = asset_fingerprint()
            continue
        if assets != last_assets:
            last_assets = assets
            bump("css/js changed")


class PreviewHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def do_GET(self):
        if self.path.split("?", 1)[0] == "/__preview":
            with lock:
                payload = {
                    "gen": state["gen"],
                    "building": state["building"],
                    "error": state["error"],
                }
            body = json.dumps(payload).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        super().do_GET()

    def send_head(self):
        """Inject the live-reload poll into HTML pages in the preview."""
        path = Path(self.translate_path(self.path))
        if path.is_dir():
            for name in ("index.html", "index.htm"):
                candidate = path / name
                if candidate.is_file():
                    path = candidate
                    break
        try:
            resolved = path.resolve()
            under_root = resolved.is_relative_to(ROOT)
        except OSError:
            under_root = False
        if path.suffix == ".html" and under_root and path.is_file():
            try:
                data = path.read_bytes()
            except OSError:
                self.send_error(404, "File not found")
                return None
            if b"</body>" in data:
                data = data.replace(b"</body>", RELOAD_JS.encode() + b"</body>", 1)
            else:
                data = data + RELOAD_JS.encode()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return None
        return super().send_head()

    def log_message(self, fmt, *args):
        # Keep the console readable: skip the /__preview spam.
        if args and str(args[0]).startswith('"/__preview'):
            return
        super().log_message(fmt, *args)


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8743
    threading.Thread(target=watch_loop, daemon=True).start()
    handler = partial(PreviewHandler, directory=str(ROOT))
    print(f"Serving {ROOT} at http://localhost:{port}/", flush=True)
    print("Watching site-src/ for rebuild + next/*.{css,js} for reload", flush=True)
    ThreadingHTTPServer(("", port), handler).serve_forever()
