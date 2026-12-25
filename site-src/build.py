#!/usr/bin/env python3
"""Build the static site in every language.

    python3 site-src/build.py            # build, falling back to English for missing strings
    python3 site-src/build.py --strict   # fail on any missing or malformed translation

Strings live in site-src/i18n/<lang>.json (en.json is the source). The homepage body
comes from site-src/templates/index.html, where {{dotted.key}} is replaced by a string
and {{root}} by the path back to the shared assets. A list of strings or objects is repeated
with {{#each home.some.list}} … {{/each}} (each on its own line); inside, {{this}} is the item,
{{this.key}} a field of it and {{@index}} its position (from 0). Lists render at the length of
each language's own list, so adding, removing or reordering items needs no template change.
Support, changelog, privacy, trademarks and open-source are
generated from their string arrays below. Output is plain HTML: English at OUT/,
every other language at OUT/<lang>/.

Translations may contain inline HTML. Tags must appear in the same order as in English;
omitting a tag (e.g. a single-line title without <br>) is fine, but adding or reordering
tags is not.
"""
import hashlib
import html
import json
import math
import re
import sys
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory

try:
    from PIL import Image
except ModuleNotFoundError:
    sys.exit("Install Pillow to build the site's responsive images: python3 -m pip install Pillow")

SRC = Path(__file__).resolve().parent
OUT = SRC.parent
ASSETS = OUT / "next"
BASE_URL = "https://trimly.zshbleaker.me/"
STORE = "https://apps.apple.com/app/id6773276396"
MAIL = "hi@zshbleaker.me"

# (code, output folder, hreflang, native name). English is the source and lives at the root.
LANGS = [
    ("en", "", "en", "English"),
    ("zh", "zh", "zh-Hans", "简体中文"),
    ("ja", "ja", "ja", "日本語"),
    ("ko", "ko", "ko", "한국어"),
    ("es", "es", "es", "Español"),
    ("ar", "ar", "ar", "العربية"),
]
PAGES = ["index.html", "support.html", "changelog.html", "privacy.html", "trademarks.html", "open-source.html"]
OPEN_SOURCE_REPOS = {
    "TrimlySMBKit": "https://github.com/zshbleaker/TrimlySMBKit",
    "TrimlyMuxKit": "https://github.com/zshbleaker/TrimlyMuxKit",
    "Trimly360Kit": "https://github.com/zshbleaker/Trimly360Kit",
    "TrimlyLUTKit": "https://github.com/zshbleaker/TrimlyLUTKit",
    "TrimlyCLIKit": "https://github.com/zshbleaker/TrimlyCLIKit",
}
CLIP_COLORS = ["var(--clip-1)", "var(--clip-2)", "var(--clip-3)"]
# One hue per open-source sticky so neighbouring notes never share a tint.
OSS_COLORS = [
    "var(--clip-1)",
    "var(--clip-2)",
    "var(--clip-3)",
    "var(--clip-4)",
    "var(--clip-5)",
]

APPLE_LOGO = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/></svg>'

TAG = re.compile(r"<[^>]+>")
PLACEHOLDER = re.compile(r"\{\{([\w.]+)\}\}")
SHOT = re.compile(r"\{\{shot:([\w-]+)\}\}")
HERO_IMAGE = re.compile(r"\{\{img:([\w-]+)\}\}")
SHOTS = json.loads((SRC / "shots.json").read_text())
IMG_DIR = ASSETS / "img"
SHOT_DIR = IMG_DIR / "shots"
PREVIEW_DIR = IMG_DIR / "previews"
HERO_IMAGES = ("moment-coast", "moment-zebra", "moment-bridge")
HERO_WIDTHS = (160, 240, 320, 480, 600)
HERO_SIZES = "(max-width: 860px) calc(42vw - 16px), (max-width: 1276px) calc(20vw - 16px), 232px"
LOG_GRID_SIZES = "(max-width: 768px) 28vw, (max-width: 1280px) 15vw, 190px"
LOG_GRID_SIZE = 6
SHOT_WIDTHS = (256, 384, 640, 960)
PHONE_WIDTHS = (192, 320, 480, 640)
SHOT_PREVIEW_QUALITY = 70
SHOT_SIZES = {
    "phone": "clamp(138px, (100svh - 420px) * 0.46, 202px)",
    "ipad": "min(78vw, clamp(300px, 100svh - 420px, 440px) * 1.3)",
    "mac": "min(78vw, 720px)",
    "collab-share": "(max-width: 768px) calc(92vw - 32px), min(50vw, 720px)",
}


def versioned(name):
    """Asset URL with a short content hash, so browsers never pair new HTML with an old cached script or stylesheet."""
    digest = hashlib.sha256((ASSETS / name).read_bytes()).hexdigest()[:10]
    return f"{name}?v={digest}"


# ---------- Responsive images ----------

def build_previews(source, widths, *, quality=82):
    data = source.read_bytes()
    options = {"quality": quality, "method": 4}
    digest = hashlib.sha256(data + repr(options).encode()).hexdigest()[:12]
    with Image.open(BytesIO(data)) as original:
        variants = {
            width: PREVIEW_DIR / f"{source.stem}-{width}w.{digest}.webp"
            for width in sorted({min(width, original.width) for width in widths})
        }
        missing = [(width, path) for width, path in variants.items() if not path.is_file()]
        if missing:
            PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
            with TemporaryDirectory(dir=PREVIEW_DIR) as staging:
                for width, path in missing:
                    height = max(1, round(original.height * width / original.width))
                    preview = original.resize((width, height), Image.Resampling.LANCZOS)
                    temp = Path(staging) / path.name
                    preview.save(temp, icc_profile=original.info.get("icc_profile"), **options)
                    temp.replace(path)
        return original.size, variants, digest


def preview_srcset(asset, root):
    return ", ".join(f"{root}{path.relative_to(ASSETS).as_posix()} {w}w" for w, path in asset[1].items())


def responsive_img(asset, root, alt, sizes, *, original=None, lazy=False):
    (width, height), variants, version = asset
    srcset = preview_srcset(asset, root)
    fallback = next(iter(variants.values())).relative_to(ASSETS).as_posix()
    loading = ' loading="lazy"' if lazy or original else ''
    full = f' data-full-src="{root}{original}?v={version}"' if original else ''
    return (
        f'<img src="{root}{fallback}" srcset="{srcset}" sizes="{sizes}" '
        f'width="{width}" height="{height}" alt="{alt}" decoding="async"{loading}{full}>'
    )


# ---------- Strings ----------

def load(code):
    path = SRC / "i18n" / f"{code}.json"
    if not path.exists():
        return None
    try:
        return json.loads(path.read_text())
    except json.JSONDecodeError as e:
        sys.exit(f"{path.relative_to(SRC.parent)}: line {e.lineno}, column {e.colno}: {e.msg}")


def merge(source, translated, path, problems):
    """English shape, translated leaves. Records missing keys and tag mismatches."""
    if isinstance(source, dict):
        translated = translated if isinstance(translated, dict) else {}
        return {k: merge(v, translated.get(k), f"{path}.{k}" if path else k, problems) for k, v in source.items()}
    if isinstance(source, list):
        translated = translated if isinstance(translated, list) else []
        if not translated:
            return [merge(v, None, f"{path}.{i}", problems) for i, v in enumerate(source)]
        if len(translated) != len(source):
            # Items can't be paired by position once entries were added, removed or reordered,
            # so the translation's own list is used as written (and not tag-checked).
            problems.append(f"{path}: {len(translated)} items, English has {len(source)}; using the {len(translated)}")
            return translated
        return [merge(v, translated[i], f"{path}.{i}", problems) for i, v in enumerate(source)]
    if not isinstance(translated, str) or not translated.strip():
        problems.append(f"{path}: missing")
        return source
    if isinstance(source, str):
        # <br> line breaks are language-specific; ignore them when comparing tags.
        meaningful = lambda s: [t for t in TAG.findall(s) if not re.fullmatch(r"<br\s*/?>", t, re.I)]
        src_tags = meaningful(source)
        dst_tags = meaningful(translated)
        # Allow omitting tags (shorter titles, etc.); forbid extras or reordering.
        it = iter(src_tags)
        if not all(t in it for t in dst_tags):
            problems.append(f"{path}: tags differ from English {src_tags}")
            return source
    return translated


def get(strings, dotted):
    node = strings
    for part in dotted.split("."):
        node = node[int(part)] if isinstance(node, list) else node[part]
    return node


EACH = re.compile(r"^[ \t]*\{\{#each ([\w.]+)\}\}[ \t]*\n(.*?)^[ \t]*\{\{/each\}\}[ \t]*\n?", re.S | re.M)
_warned = set()


def warn_once(message):
    if message not in _warned:
        _warned.add(message)
        print(f"warning: {message}", flush=True)


def expand_each(template, strings):
    """Repeat each {{#each list}} block once per item, rewriting this / this.key / @index to concrete keys."""
    def block(m):
        path, body = m.group(1), m.group(2)
        try:
            items = get(strings, path)
        except (KeyError, IndexError, ValueError, TypeError):
            warn_once(f"template loops over {path}, which doesn't exist")
            return ""
        if not isinstance(items, list):
            warn_once(f"template loops over {path}, which isn't a list")
            return ""
        out = []
        for i in range(len(items)):
            item = re.sub(r"\{\{this((?:\.\w+)*)\}\}", lambda t: "{{" + f"{path}.{i}{t.group(1)}" + "}}", body)
            out.append(item.replace("{{@index}}", str(i)))
        return "".join(out)
    return EACH.sub(block, template)


# ---------- Paths ----------

def rel(from_dir, to_dir, page):
    """Link from a page in from_dir to `page` in to_dir (folders are '' or a code)."""
    up = "../" if from_dir else ""
    down = f"{to_dir}/" if to_dir else ""
    return f"{up}{down}{page}"


def page_path(folder, page):
    path = f"{folder}/" if folder else ""
    return path + ("" if page == "index.html" else page)


def absolute(folder, page):
    return BASE_URL + page_path(folder, page)


# ---------- Chrome ----------

def head(s, folder, page, title, description, root, scripts=""):
    localized = ' data-localized="true"' if folder else ''
    return f'''<!DOCTYPE html>
<html lang="{s["meta"]["htmlLang"]}" dir="{s["meta"]["dir"]}"{localized}>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
    <meta name="color-scheme" content="light dark">
    <title>{title}</title>
    <meta name="description" content="{html.escape(description)}">
    <link rel="canonical" href="{absolute("", page)}">
    <script src="{root}next/{versioned("language.js")}"></script>
    <link rel="icon" type="image/png" sizes="32x32" href="{root}assets/icon/favicon-light-32x32.png">
    <link rel="stylesheet" href="{root}next/{versioned("next.css")}">{scripts}
</head>'''


def lang_links(folder, page, indent):
    pad = " " * indent
    out = []
    for code, f, hl, name in LANGS:
        current = ' aria-current="true"' if f == folder else ""
        out.append(f'{pad}<a href="{page}" data-language="{code}" lang="{hl}"{current}>{name}</a>')
    return "\n".join(out)


def nav(s, folder, page, root):
    return f'''    <header class="nav">
        <a class="brand" href="index.html">
            <picture>
                <source srcset="{root}assets/icon/apple-touch-icon-dark.png" media="(prefers-color-scheme: dark)">
                <img src="{root}assets/icon/apple-touch-icon-light.png" alt="" width="28" height="28">
            </picture>
            <span>Trimly</span>
        </a>
        <div class="nav-end">
            <details class="lang-menu">
                <summary class="lang" aria-label="{s["common"]["language"]}">{s["meta"]["short"]}</summary>
                <nav class="lang-list" aria-label="{s["common"]["language"]}">
{lang_links(folder, page, 20)}
                </nav>
            </details>
            <a class="btn-store btn-small" href="{STORE}">{s["common"]["getTrimly"]}</a>
        </div>
    </header>'''


def footer(s, folder, page, root):
    f = s["footer"]

    def link(href, label, key):
        cur = ' aria-current="page"' if key == page else ""
        return f'<li><a href="{href}"{cur}>{label}</a></li>'

    return f'''    <footer class="site-foot">
        <div class="foot-rail" aria-hidden="true" dir="ltr">
            <i style="--a:.06;--b:.13;--c:var(--clip-1)"></i>
            <i style="--a:.41;--b:.5;--c:var(--clip-2)"></i>
            <i style="--a:.77;--b:.84;--c:var(--clip-3)"></i>
            <span class="foot-rail-head"></span>
        </div>
        <div class="foot-inner">
            <div class="foot-brand">
                <a class="brand" href="index.html">
                    <picture>
                        <source srcset="{root}assets/icon/apple-touch-icon-dark.png" media="(prefers-color-scheme: dark)">
                        <img src="{root}assets/icon/apple-touch-icon-light.png" alt="" width="36" height="36">
                    </picture>
                    <span>Trimly</span>
                </a>
                <p class="foot-copy">&copy; 2026 Trimly · {f["crafted"]} <a href="https://zshbleaker.me" rel="noopener">@zshbleaker</a></p>
            </div>
            <nav class="foot-cols" aria-label="Footer">
                <div>
                    <h2>{f["help"]}</h2>
                    <ul>
                        {link("support.html", f["support"], "support.html")}
                        {link("changelog.html", f["changelog"], "changelog.html")}
                        {link(f"mailto:{MAIL}", f["contact"], None)}
                    </ul>
                </div>
                <div>
                    <h2>{f["legal"]}</h2>
                    <ul>
                        {link("privacy.html", f["privacy"], "privacy.html")}
                        {link("trademarks.html", f["trademarks"], "trademarks.html")}
                        {link("open-source.html", f["openSource"], "open-source.html")}
                    </ul>
                </div>
            </nav>
        </div>
    </footer>'''


def document(s, folder, page, title, description, body, scripts=""):
    root = ""
    return f'''{head(s, folder, page, title, description, root, scripts)}
<body>
{nav(s, folder, page, root)}

    <main{' class="page"' if page != "index.html" else ""}>
{body}
    </main>

{footer(s, folder, page, root)}
</body>
</html>
'''


# ---------- Pages ----------

def shot(name, s, root, previews):
    """A screenshot slot. Drop next/img/shots/<name>.webp in and the next build uses it;
    until then the slot renders a placeholder that says what to capture."""
    spec = SHOTS[name]
    alt = html.escape(s["shots"].get(name, ""), quote=True)
    kind = spec.get("kind")
    kind_class = f" shot-{kind}" if kind else ""
    if name in previews:
        asset = previews[name]
        (width, height), _, _ = asset
        sizes = SHOT_SIZES.get(kind or name, "min(72vw, 720px)")
        sizes = f"auto, {sizes}"
        image = responsive_img(asset, root, alt, sizes, original=f"img/shots/{name}.webp")
        ratios = f"--ratio:{width}/{height}"
        dark = previews.get(f"{name}-dark")
        if dark:
            (dark_width, dark_height), _, version = dark
            ratios += f";--ratio-dark:{dark_width}/{dark_height}"
            image = (f'<picture><source media="(prefers-color-scheme: dark)" sizes="{sizes}" '
                     f'width="{dark_width}" height="{dark_height}" '
                     f'srcset="{preview_srcset(dark, root)}" '
                     f'data-full-src="{root}img/shots/{name}-dark.webp?v={version}">{image}</picture>')
        return f'<figure class="shot{kind_class}" style="{ratios}">{image}</figure>'
    return f'''<figure class="shot shot-empty{kind_class}" style="--ratio:{spec["ratio"]}" role="img" aria-label="{alt}">
                    <div class="shot-ph" lang="zh-Hans" dir="ltr">
                        <span class="shot-tag">截图待补</span>
                        <code>img/shots/{name}.webp</code>
                        <p>{html.escape(spec["spec"])}</p>
                    </div>
                </figure>'''


def log_grid(root, previews):
    tiles = []
    for i in range(1, LOG_GRID_SIZE + 1):
        graded = responsive_img(previews[f"log-grid-{i}-graded"], root, "", f"auto, {LOG_GRID_SIZES}", lazy=True)
        flat = responsive_img(previews[f"log-grid-{i}-flat"], root, "", f"auto, {LOG_GRID_SIZES}", lazy=True)
        tiles.append(f'<div class="wf-library-tile" style="--i:{i - 1}">{graded}{flat}</div>')
    return "\n                        ".join(tiles)


def marks_wave():
    """The Same moment diagram's waveform: the hero's recipe (next/hero.js), louder at each clip."""
    bars, count, seed = [], 90, 7
    for i in range(count):
        x = i / (count - 1)
        seed = seed * 16807 % 2147483647
        h = 0.12 + seed / 2147483647 * 0.28
        for center in (0.10, 0.33, 0.56, 0.72):
            seed = seed * 16807 % 2147483647
            h += 0.7 * math.exp(-((x - center) ** 2) / 0.0012) * (0.75 + seed / 2147483647 * 0.25)
        bars.append(f'<i style="--h:{min(1, h):.3f}"></i>')
    return "".join(bars)


def home_body(s, root, previews):
    template = (SRC / "templates" / "index.html").read_text()
    template = expand_each(template, s)
    template = SHOT.sub(lambda m: shot(m.group(1), s, root, previews), template)
    template = HERO_IMAGE.sub(lambda m: responsive_img(previews[m.group(1)], root, "", HERO_SIZES), template)
    extra = {"root": root, "store": STORE, "appleLogo": APPLE_LOGO, "supportHref": "support.html",
             "logGrid": log_grid(root, previews),
             "marksWave": marks_wave(),
             "logLibraryCount": s["home"]["log"]["libraryCount"].replace("{count}", str(LOG_GRID_SIZE))}
    c = s["common"]
    extra["galleryNav"] = (
        '<div class="gal-nav"><div class="gal-dots" data-gal-dots></div><div class="gal-arrows">'
        f'<button type="button" class="gal-arrow gal-prev" data-gal-prev aria-label="{html.escape(c["prev"], quote=True)}"></button>'
        f'<button type="button" class="gal-arrow gal-next" data-gal-next aria-label="{html.escape(c["next"], quote=True)}"></button>'
        '</div></div>'
    )

    def value(key):
        if key in extra:
            return extra[key]
        try:
            return get(s, key)
        except (KeyError, IndexError, ValueError, TypeError):
            warn_once(f"template uses {key}, which doesn't exist; left blank")
            return ""

    # Placeholders used as attribute values are escaped; everything else is inserted as HTML.
    template = re.sub(r'="\{\{([\w.]+)\}\}"', lambda m: '="' + html.escape(value(m.group(1)), quote=True) + '"', template)
    return PLACEHOLDER.sub(lambda m: value(m.group(1)), template).rstrip("\n")


def support_body(s):
    p = s["support"]
    chips = "\n".join(f'            <a href="#{g["id"]}">{g["title"]}</a>' for g in p["groups"])
    groups = []
    for g in p["groups"]:
        items = "\n".join(
            f'''            <details class="faq-item">
                <summary>{i["q"]}</summary>
                <div class="faq-answer">{i["a"]}</div>
            </details>''' for i in g["items"]
        )
        groups.append(f'''        <section class="faq-group" id="{g["id"]}">
            <h2>{g["title"]}</h2>
{items}
        </section>''')
    groups = "\n\n".join(groups)
    return f'''        <header class="page-head">
            <p class="page-eyebrow">{p["eyebrow"]}</p>
            <h1>{p["h1"]}</h1>
            <p class="page-lede">{p["lede"]}</p>
        </header>

        <div class="contact-card">
            <div>
                <h2>{p["contactTitle"]}</h2>
                <p>{p["contactBody"]}</p>
            </div>
            <a class="btn-store btn-small" href="mailto:{MAIL}?subject=Trimly%20Support">{MAIL}</a>
        </div>

        <nav class="page-chips" aria-label="{p["topicsLabel"]}">
{chips}
        </nav>

{groups}'''


def changelog_body(s):
    c = s["changelog"]
    entries = []
    for i, r in enumerate(c["releases"]):
        new = ""
        if r["new"]:
            added = "\n".join(f"                <li>{x}</li>" for x in r["new"])
            new = f'''
            <h3>{c["whatsNew"]}</h3>
            <ul>
{added}
            </ul>'''
        fixes = ""
        if r["fixes"]:
            fixed = "\n".join(f"                <li>{x}</li>" for x in r["fixes"])
            fixes = f'''
            <h3>{c["bugFixes"]}</h3>
            <ul>
{fixed}
            </ul>'''
        entries.append(f'''        <article class="release" id="v{r["version"]}" style="--c:{CLIP_COLORS[i % 3]}">
            <p class="release-meta"><span class="release-version">{r["version"]}</span><span>{r["date"]}</span></p>
            <h2>{r["headline"]}</h2>{new}{fixes}
        </article>''')
    entries = "\n\n".join(entries)
    return f'''        <header class="page-head">
            <p class="page-eyebrow">{c["eyebrow"]}</p>
            <h1>{c["h1"]}</h1>
        </header>

        <div class="releases">
{entries}
        </div>'''


def privacy_body(s):
    p = s["privacyPage"]
    sections = "\n".join(
        f'''            <section>
                <h2>{x["h"]}</h2>
                <p>{x["p"]}</p>
            </section>''' for x in p["sections"]
    )
    return f'''        <header class="page-head">
            <p class="page-eyebrow">{p["eyebrow"]}</p>
            <h1>{p["h1"]}</h1>
            <p class="page-lede">{p["updated"]}</p>
        </header>

        <p class="prose-intro">{p["intro"]}</p>

        <div class="prose">
{sections}
        </div>

        <p class="prose-contact">{p["contact"]} <a href="mailto:{MAIL}">{MAIL}</a>.</p>'''


def trademarks_body(s):
    p = s["trademarksPage"]
    sections = "\n".join(
        f'''            <section>
                <h2>{x["h"]}</h2>
                <p>{x["p"]}</p>
            </section>''' for x in p["sections"]
    )
    return f'''        <header class="page-head">
            <p class="page-eyebrow">{p["eyebrow"]}</p>
            <h1>{p["h1"]}</h1>
            <p class="page-lede">{p["lede"]}</p>
        </header>

        <div class="prose">
{sections}
        </div>'''


def open_source_body(s):
    p = s["openSourcePage"]
    items = []
    for i, x in enumerate(p["projects"]):
        paragraphs = "\n".join(f"            <p>{para}</p>" for para in x["body"])
        href = OPEN_SOURCE_REPOS[x["name"]]
        items.append(f'''        <article class="oss-item" id="{x["name"]}" style="--c:{OSS_COLORS[i % len(OSS_COLORS)]}">
            <div class="oss-card">
            <p class="oss-meta"><span class="oss-tag">{x["tag"]}</span></p>
            <h2><a href="{href}" rel="noopener">{x["name"]}</a></h2>
            <p class="oss-role">{x["role"]}</p>
{paragraphs}
            <p class="oss-actions"><a class="oss-link" href="{href}" rel="noopener">{p["onGitHub"]}</a></p>
            </div>
        </article>''')
    items = "\n\n".join(items)
    return f'''        <header class="page-head">
            <p class="page-eyebrow">{p["eyebrow"]}</p>
            <h1>{p["h1"]}</h1>
            <p class="page-lede">{p["intro"]}</p>
        </header>

        <div class="oss-list">
{items}
        </div>'''


# ---------- Build ----------

def legacy_redirect(folder, page):
    target = ("../../" if folder else "../") + page_path(folder, page)
    return f"""<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Trimly</title>
    <link rel="canonical" href="{absolute(folder, page)}">
    <script>location.replace({json.dumps(target)} + location.search + location.hash);</script>
    <noscript><meta http-equiv="refresh" content="0; url={target}"></noscript>
</head>
<body><a href="{target}">Trimly</a></body>
</html>
"""


def language_redirect(folder, page):
    target = "../" + page_path("", page)
    return f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8">
    <link rel="canonical" href="{absolute("", page)}">
    <script>try {{ localStorage.setItem("trimly-language", {json.dumps(folder)}); }} catch (e) {{}} location.replace({json.dumps(target)} + location.search + location.hash);</script>
    <noscript><meta http-equiv="refresh" content="0; url={target}"></noscript>
</head><body><a href="{target}">Trimly</a></body></html>
'''


def main():
    strict = "--strict" in sys.argv
    english = load("en")
    failed = False
    previews = {name: build_previews(IMG_DIR / f"{name}.webp", HERO_WIDTHS) for name in HERO_IMAGES}
    for i in range(1, LOG_GRID_SIZE + 1):
        for grade in ("flat", "graded"):
            name = f"log-grid-{i}-{grade}"
            previews[name] = build_previews(IMG_DIR / "log" / f"{name}.webp", HERO_WIDTHS)
    for name, spec in SHOTS.items():
        source = SHOT_DIR / f"{name}.webp"
        if source.is_file():
            widths = PHONE_WIDTHS if spec.get("kind") == "phone" else SHOT_WIDTHS
            previews[name] = build_previews(source, widths, quality=SHOT_PREVIEW_QUALITY)
            dark = SHOT_DIR / f"{name}-dark.webp"
            if dark.is_file():
                previews[dark.stem] = build_previews(dark, widths, quality=SHOT_PREVIEW_QUALITY)

    rendered_pages = {page: {} for page in PAGES}
    for code, folder, _, _ in LANGS:
        problems = []
        translated = load(code)
        if code == "en":
            s = english
        elif translated is None:
            print(f"[{code}] no i18n/{code}.json — skipped")
            continue
        else:
            s = merge(english, translated, "", problems)
            s["meta"] = translated.get("meta", s["meta"])
        if problems:
            failed = True
            print(f"[{code}] {len(problems)} problem(s), English used for these:")
            for p in problems:
                print(f"    {p}")

        asset_root = "next/"
        out = OUT / folder
        legacy = ASSETS / folder
        out.mkdir(parents=True, exist_ok=True)
        legacy.mkdir(parents=True, exist_ok=True)
        site_js = f'\n    <script defer src="{asset_root}{versioned("sections.js")}"></script>'
        home_js = f'\n    <script defer src="{asset_root}{versioned("hero.js")}"></script>{site_js}'
        pages = {
            "index.html": (s["home"]["title"], s["home"]["description"], home_body(s, asset_root, previews), home_js),
            "support.html": (s["support"]["title"], s["support"]["description"], support_body(s), site_js),
            "changelog.html": (s["changelog"]["title"], s["changelog"]["description"], changelog_body(s), site_js),
            "privacy.html": (s["privacyPage"]["title"], s["privacyPage"]["description"], privacy_body(s), site_js),
            "trademarks.html": (s["trademarksPage"]["title"], s["trademarksPage"]["description"], trademarks_body(s), site_js),
            "open-source.html": (s["openSourcePage"]["title"], s["openSourcePage"]["description"], open_source_body(s), site_js),
        }
        for page, (title, description, body, page_scripts) in pages.items():
            rendered = document(s, folder, page, title, description, body, page_scripts)
            rendered_pages[page][code] = {
                "lang": s["meta"]["htmlLang"], "dir": s["meta"]["dir"],
                "title": title, "description": description,
                "body": rendered.split("<body>\n", 1)[1].rsplit("\n</body>", 1)[0],
            }
            if folder:
                (out / page).write_text(language_redirect(folder, page))
            else:
                (out / page).write_text(rendered)
            (legacy / page).write_text(legacy_redirect(folder, page))
        print(f"[{code}] wrote {len(pages)} pages to /{folder}")

    for page, translations in rendered_pages.items():
        path = OUT / page
        data = json.dumps(translations, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
        content = path.read_text()
        content = content.replace('    <script src="next/' + versioned("language.js") + '"></script>',
                                  f'    <script type="application/json" id="page-languages">{data}</script>\n'
                                  f'    <script src="next/{versioned("language.js")}"></script>', 1)
        path.write_text(content)

    if strict and failed:
        sys.exit(1)


if __name__ == "__main__":
    main()
