#!/usr/bin/env python3
"""Labas! / ¡Hola! build: one engine (engine/), several courses (content/<course>/), static site in docs/ (GitHub Pages).

- merges content/<course>/units-*.json into the course data, generates missing TTS audio with edge-tts
  (normal + slow -30%), writes docs/<course>/{index.html, app.js, style.css, content.js, manifest.json, icons, audio/}
- one service worker for the whole site (docs/sw.js, scope = site root) so the course switcher stays inside one
  home-screen app and both courses work offline; one version hash over everything -> installed PWAs update.
- LEGACY_DIR=<dir>: also writes the Lithuanian app in the old single-folder layout there (old address), with a
  banner that points to the new address and offers the progress backup code.

Run:  uv run --with edge-tts python3 build.py
"""
import asyncio, hashlib, json, os, re, shutil, sys
from pathlib import Path

import edge_tts

import plan30

HERE = Path(__file__).parent
DOCS = HERE / "docs"
SITE = "https://scrimi2.github.io/labas/"
SLOW = "-30%"

COURSES = {
    "lt": dict(
        voice="lt-LT-OnaNeural", base=HERE / "content/lt/content.base.js", lang="lt", title="Labas! Lithuanian",
        desc="Learn Lithuanian offline in English or German", theme="#0b7a52", name="Labas! Lithuanian", short="Labas!",
        cfg=dict(importHint=True),
    ),
    "es": dict(
        voice="es-ES-ElviraNeural", base=None, lang="es", title="¡Hola! Spanisch",
        desc="Offline Spanisch lernen – DE/EN → ES", theme="#0b7a52", name="¡Hola! – Spanisch", short="¡Hola!",
        cfg=dict(tl="es", code="ES", brand="¡Hola!", flag="es", name_de="Spanisch", name_en="Spanish", key="hola.v1",
                 backup="HOLA1", speech="es-ES", dia="á é í ó ú ñ ü ¿ ¡",
                 section_de="Sätze für den Alltag in Spanien", section_en="Sentences for daily life in Spain",
                 about_de="Audio: neuronale spanische Stimme (Elvira, Spanien), normal und langsam. Alles läuft offline auf dem Gerät.",
                 about_en="Audio: neural Spanish voice (Elvira, Spain), normal and slow. Everything runs offline on the device."),
    ),
}
SWITCH = [{"code": "LT", "href": "../lt/"}, {"code": "ES", "href": "../es/"}]
CORE = ["index.html", "style.css", "app.js", "content.js", "manifest.json", "icon-192.png", "icon-512.png", "apple-touch-icon.png"]


def load_course(cid, c):
    if c["base"]:
        src = c["base"].read_text("utf-8").strip()
        data = json.loads(re.sub(r"^window\.(LT|LABAS)_DATA=", "", src).rstrip(";"))
    else:
        data = {"units": [], "audio": {}}
    units, have = data["units"], {u["id"] for u in data["units"]}
    for f in sorted((HERE / "content" / cid).glob("units-*.json")):
        for u in json.loads(f.read_text("utf-8")):
            u.setdefault("slow", True)
            for i, it in enumerate(u["items"]):
                it["id"] = f'{u["id"]}-{i}'
            if u["id"] in have:
                units[[x["id"] for x in units].index(u["id"])] = u
            else:
                units.append(u); have.add(u["id"])
    return data


def audio_name(voice, text, rate):
    h = hashlib.sha1(f"{voice}|{rate}|{text}".encode()).hexdigest()[:10]
    return h + ("s" if rate != "+0%" else "") + ".mp3"


async def tts_all(jobs):
    sem = asyncio.Semaphore(6)

    async def one(text, voice, rate, out):
        if out.exists() and out.stat().st_size > 1000:
            return
        async with sem:
            for attempt in range(4):
                try:
                    await edge_tts.Communicate(text, voice, rate=rate).save(str(out))
                    if out.stat().st_size > 1000:
                        return
                except Exception as e:  # network hiccup: retry
                    print("retry", text, e, file=sys.stderr)
                await asyncio.sleep(1 + attempt)
            raise SystemExit(f"TTS failed: {text}")

    await asyncio.gather(*(one(*j) for j in jobs))


def index_html(c, ver):
    return f"""<!doctype html>
<html lang="de"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{c['title']}</title>
<meta name="description" content="{c['desc']}">
<meta name="theme-color" content="{c['theme']}">
<meta name="robots" content="noindex">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default"><meta name="apple-mobile-web-app-title" content="{c['short']}">
<link rel="manifest" href="manifest.json"><link rel="apple-touch-icon" href="apple-touch-icon.png"><link rel="icon" href="icon-192.png">
<link rel="stylesheet" href="style.css?v={ver}">
</head><body><div id="app"></div>
<script src="content.js?v={ver}"></script><script src="app.js?v={ver}"></script></body></html>
"""


def manifest(cid, c, scope, start):
    return json.dumps({"id": start, "name": c["name"], "short_name": c["short"], "start_url": start, "scope": scope,
                       "display": "standalone", "background_color": "#f6f7f4", "theme_color": c["theme"], "lang": "en" if cid == "lt" else "de", "description": c["desc"],
                       "icons": [{"src": "icon-192.png", "sizes": "192x192", "type": "image/png"},
                                 {"src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable"}]},
                      ensure_ascii=False, indent=1)


def sw_js(ver, files):
    tpl = (HERE / "engine/sw.js").read_text()
    return tpl.replace("__VERSION__", ver).replace("__CORE_FILES__", json.dumps(files, ensure_ascii=False))


ROOT_INDEX = """<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Labas! · ¡Hola!</title><meta name="robots" content="noindex"><meta name="theme-color" content="#0b7a52">
<link rel="apple-touch-icon" href="lt/apple-touch-icon.png"><link rel="icon" href="lt/icon-192.png">
<script>
const lang=new URLSearchParams(location.search).get('lang');
const de=lang==='de'||(lang!=='en'&&navigator.language.toLowerCase().startsWith('de'));
const query=lang==='de'||lang==='en'?'?lang='+lang:'';
try{var c=localStorage.getItem('labas.course');if(c==='LT'||c==='ES')location.replace(c.toLowerCase()+'/'+query);}catch(e){}
</script>
<style>body{font-family:-apple-system,system-ui,sans-serif;background:#f6f7f4;color:#1d2321;margin:0;padding:40px 16px;text-align:center}
a{display:block;max-width:360px;margin:14px auto;padding:18px;border-radius:16px;background:#0b7a52;color:#fff;font-weight:800;font-size:22px;text-decoration:none;box-shadow:0 3px 0 #075c3d}
a.es{background:#c60b1e;box-shadow:0 3px 0 #8f0815}p{color:#66706c}
@media (prefers-color-scheme:dark){body{background:#111614;color:#eef2ef}}</style></head>
<body><h1>Labas! · ¡Hola!</h1><p>Sprache wählen</p>
<a href="lt/">🇱🇹 Labas! – Litauisch</a><a class="es" href="es/">🇪🇸 ¡Hola! – Spanisch</a>
<script>
const links=document.querySelectorAll('a');
if(!de){
  document.documentElement.lang='en';
  document.querySelector('p').textContent='Choose a course';
  links[0].textContent='🇱🇹 Labas! – Lithuanian';
  links[1].textContent='🇪🇸 ¡Hola! – Spanish';
}
links.forEach(link=>link.href+=query);
</script></body></html>
"""


def main():
    built, jobs = {}, []
    for cid, c in COURSES.items():
        data = load_course(cid, c)
        out = DOCS / cid
        (out / "audio").mkdir(parents=True, exist_ok=True)
        key = c["cfg"].get("tl", "lt")
        for u in data["units"]:
            for it in u["items"]:
                text = it[key]
                a = data["audio"].setdefault(text, {})
                if "n" not in a:
                    a["n"] = audio_name(c["voice"], text, "+0%")
                if "s" not in a and u.get("slow"):
                    a["s"] = audio_name(c["voice"], text, SLOW)
                for k, rate in (("n", "+0%"), ("s", SLOW)):
                    if k in a and not (out / "audio" / a[k]).exists():
                        jobs.append((text, c["voice"], rate, out / "audio" / a[k]))
        used = {it[key] for u in data["units"] for it in u["items"]}
        data["audio"] = {k: v for k, v in data["audio"].items() if k in used}
        built[cid] = data
    print("tts jobs:", len(jobs))
    asyncio.run(tts_all(jobs))
    # 30-Tage-Modul (Lithuanian only): phrase audio in two voices, daily listening tracks, .ics reminders
    p30_audio, p30_ics, p30_src, p30_items = plan30.build(DOCS / "lt", built["lt"], audio_name, lambda j: asyncio.run(tts_all(j)))

    engine = {f: (HERE / "engine" / f).read_text() for f in ("app.js", "style.css")}
    # one version over everything
    blob = json.dumps({k: {**v, "version": "x"} for k, v in built.items()}, ensure_ascii=False, sort_keys=True)
    ver = hashlib.sha1((blob + engine["app.js"] + engine["style.css"] + (HERE / "engine/sw.js").read_text()).encode()).hexdigest()[:8]

    site_core = ["index.html"]
    for cid, c in COURSES.items():
        data, out = built[cid], DOCS / cid
        files = sorted({f for a in data["audio"].values() for f in a.values()} | (set(p30_audio) if cid == "lt" else set()))
        missing = [f for f in files if not (out / "audio" / f).exists()]
        if missing:
            raise SystemExit(f"{cid}: missing audio {missing[:5]}")
        for f in (out / "audio").iterdir():  # drop audio no sentence uses any more
            if f.name not in files:
                f.unlink()
        extra = ["spick.html", "spick-en.html"] + p30_ics if cid == "lt" else []
        data["assets"] = CORE + extra + ["audio/" + f for f in files]
        data["version"] = ver
        data["cfg"] = {**c["cfg"], "sw": "../sw.js", "scope": "../", "courses": SWITCH}
        (out / "content.js").write_text("window.LABAS_DATA=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n", "utf-8")
        for f, s in engine.items():
            (out / f).write_text(s)
        (out / "index.html").write_text(index_html(c, ver))
        (out / "manifest.json").write_text(manifest(cid, c, "../", "./"))
        for ic in ("icon-192.png", "icon-512.png", "apple-touch-icon.png"):
            shutil.copy(HERE / "icons" / cid / ic, out / ic)
        site_core += [f"{cid}/{f}" for f in CORE + (["spick.html", "spick-en.html"] if cid == "lt" else [])]
        if cid == "lt":
            plan30.write_spick(out, p30_src, p30_items, ver)
        n_items = sum(len(u["items"]) for u in data["units"])
        print(f"{cid}: {len(data['units'])} units, {n_items} items, {len(files)} audio files")
    (DOCS / "index.html").write_text(ROOT_INDEX)
    (DOCS / ".nojekyll").write_text("")
    (DOCS / "sw.js").write_text(sw_js(ver, site_core))

    legacy = os.environ.get("LEGACY_DIR")
    if legacy:  # old address: same LT app in the original single-folder layout + "moved" banner
        L, c, data = Path(legacy).expanduser(), COURSES["lt"], dict(built["lt"])
        data["cfg"] = {"moved": SITE + "lt/"}
        (L / "audio").mkdir(parents=True, exist_ok=True)
        for f in (DOCS / "lt/audio").iterdir():
            if not (L / "audio" / f.name).exists():
                shutil.copy(f, L / "audio" / f.name)
        (L / "content.js").write_text("window.LABAS_DATA=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n", "utf-8")
        for f, s in engine.items():
            (L / f).write_text(s)
        (L / "index.html").write_text(index_html(c, ver))
        (L / "sw.js").write_text(sw_js(ver, CORE))
        print("legacy written:", L)
    print("version", ver)


if __name__ == "__main__":
    main()
