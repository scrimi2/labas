"""30-Tage-Modul for the Lithuanian course, called from build.py (same build, same engine, same docs/lt/ output).

- phrases from content/lt/plan30.json, stress marks + pronunciation from content/lt/plan30.accents.json (tools/accent.py)
- per phrase: Ona normal (Kind track: -15 % child pace), Ona slow, Leonas normal  -> docs/lt/audio/
- per day: two Pimsleur-style listening tracks (DE/EN prompt -> pause -> LT Ona -> pause -> LT Leonas …), assembled
  from the phrase MP3s + neural prompts + silence, mono 24 kbps  -> docs/lt/audio/tag-NN-<hash>.mp3
- printable copy sheet docs/lt/spick.html, calendar reminders docs/lt/ics/*.ics (one RRULE event, 30 days)
TTS text is the plain (unaccented) sentence: the voices read combining stress marks badly, and the hash then matches
the existing course audio for identical sentences.
"""
import hashlib, html, json, os, re, subprocess, unicodedata
from pathlib import Path

HERE = Path(__file__).parent
SRC = HERE / "content/lt/plan30.json"
ACC = HERE / "content/lt/plan30.accents.json"
CACHE = HERE / "tts-cache"
SITE_LT = "https://scrimi2.github.io/labas/lt/"
F, M, DE = "lt-LT-OnaNeural", "lt-LT-LeonasNeural", "de-DE-TanjaNeural"
EN = "en-GB-SoniaNeural"
KID = "-15%"     # child-friendly pace for the Kind track
SLOW = "-30%"
SR = 24000       # edge-tts MP3s are 24 kHz mono
START = "20261209"  # first reminder (tomorrow, 09.12.2026)
TZ = {"vilnius": ("Europe/Vilnius", "EET", "EEST", "+0200", "+0300", "040000", "030000"),
      "berlin": ("Europe/Berlin", "CET", "CEST", "+0100", "+0200", "030000", "020000")}
TIMES = [f"{h:02d}{m:02d}" for h in range(6, 23) for m in (0, 15, 30, 45) if not (h == 22 and m)]
PLUS_DAYS = {20, 21}


def tts_text(s):
    s = s.replace("…", " ").replace("–", " ")
    return re.sub(r"\s+([?!.,])", r"\1", re.sub(r"\s+", " ", s)).strip()


def prompt_text(s):
    s = re.sub(r"\s*\([^)]*\)", "", s)
    return s.strip()


def english_pron(pron):
    # The accent file uses German sound spellings. Keep its syllables and stress.
    sounds = {"dsch": "j", "tsch": "ch", "sch": "sh", "sh": "zh", "jä": "yeh", "iä": "ee-eh",
              "äi": "ay", "ää": "eh", "ä": "e", "ee": "ay", "ii": "ee", "uu": "oo",
              "au": "ow", "uo": "oo-oh", "j": "y", "w": "v"}

    def convert(m):
        part = m.group()
        value = sounds[part.lower()]
        return value.upper() if part.isupper() else value

    return re.sub("|".join(sounds), convert, pron, flags=re.I)


def load():
    src = json.loads(SRC.read_text("utf-8"))
    acc = json.loads(ACC.read_text("utf-8"))
    items = []
    for row in src["phrases"]:
        key, d, track, lv, lt, de, note, en, note_en = row
        a = acc[key]
        items.append(dict(id="p30-" + key, key=key, day=d, track=track, lv=lv, lt=unicodedata.normalize("NFC", a["a"]),
                          plain=lt, tts=tts_text(lt), de=de, en=en, note_de=note, note_en=note_en or note,
                          pron=a["p"], pron_en=english_pron(a["p"])))
    return src, items


def audio_jobs(items, audio_name, out_audio):
    """-> (audio map {display text: {n, s, m}}, jobs [(text, voice, rate, path)])"""
    amap, jobs = {}, []
    for it in items:
        rn = KID if it["track"] == "kind" else "+0%"
        a = {"n": audio_name(F, it["tts"], rn), "s": audio_name(F, it["tts"], SLOW), "m": audio_name(M, it["tts"], rn)}
        amap[it["lt"]] = a
        for k, v, r in (("n", F, rn), ("s", F, SLOW), ("m", M, rn)):
            p = out_audio / a[k]
            if not p.exists():
                jobs.append((it["tts"], v, r, p))
    return amap, jobs


# ---------- listening tracks ----------
_pcm = {}


def pcm(path):
    path = str(path)
    if path not in _pcm:
        _pcm[path] = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "s16le", "-ac", "1", "-ar", str(SR), "-"],
                                    check=True, capture_output=True).stdout
    return _pcm[path]


def silence(sec):
    return b"\0\0" * int(SR * sec)


def dur(b):
    return len(b) / 2 / SR


def day_items(src, items, d):
    own = [it for it in items if it["day"] == d]
    day = next(x for x in src["days"] if x["d"] == d)
    if day.get("review") or len(own) < 6:  # review days and short drill days: the week so far
        w0 = min((d - 1) // 7 * 7 + 1, 22)  # days 29/30 belong to week 4
        prev = [it for it in items if w0 <= it["day"] < d and it["lv"] == 1]
        own = own + prev[-(16 - len(own)):] if len(own) < 16 else own
    return own


def track_plan(src, items, d, lang):
    """List of segments: (lang, text) | ('lt', item, voice) | ('sil', sec) | ('pause', factor, extra)."""
    day = next(x for x in src["days"] if x["d"] == d)
    en = lang == "en"
    new = [it for it in items if it["day"] == d]
    seg = [(lang, f"Day {d}. {day['title_en']}. Listen and repeat." if en else f"Tag {d}. {day['title']}. Hör zu und sprich nach."), ("sil", 1.2)]
    intro = new if new else day_items(src, items, d)[:12]
    for i, it in enumerate(intro):
        seg += [(lang, prompt_text(it[lang])), ("sil", .7), ("lt", it, "n"), ("pause", 1.3, 1.0), ("lt", it, "m"), ("pause", 1.3, 1.0)]
        if i >= 2 and i % 2 == 0:  # recall an earlier one: cue, the learner answers, then the model answer
            back = intro[i - 2]
            seg += [(lang, ("How do you say: " if en else "Wie sagt man: ") + prompt_text(back[lang])), ("pause", 1.6, 2.0), ("lt", back, "n"), ("pause", 1.2, 1.0)]
    # spaced review from earlier days: 1, 2, 4, 7, 12 days back
    rev = []
    for back in (1, 2, 4, 7, 12):
        rev += [it for it in items if it["day"] == d - back and it["lv"] == 1][:3]
    rev += [it for it in intro[-3:]]
    if rev:
        seg += [("sil", .8), (lang, "Review. Say it in Lithuanian." if en else "Wiederholung. Sag es auf Litauisch."), ("sil", 1.0)]
        for it in rev:
            seg += [(lang, prompt_text(it[lang])), ("pause", 1.6, 2.0), ("lt", it, "n"), ("pause", 1.2, 1.0)]
    talk = day.get("talk", {})
    lines = []
    if talk.get("type") in ("roleplay", "scaffold", "drill"):
        ids = [talk["id"]] if talk["id"] not in ("both", "alltag") else (["kind", "erw"] if talk["id"] == "both" else list(src["roleplays"]))
        pool = {**src["scaffolds"], **src["roleplays"]}
        for i_ in ids:
            lines += pool[i_]["lines"]
    if lines:
        byk = {it["key"]: it for it in items}
        seg += [("sil", .8), (lang, "Now for the conversation. When you hear English, it’s your turn." if en else "Jetzt das Gespräch. Du bist dran, wenn du Deutsch hörst."), ("sil", 1.0)]
        for who, k in lines[:24]:
            it = byk[k]
            if who == "P":
                seg += [("lt", it, "m"), ("sil", .9)]
            else:
                seg += [(lang, prompt_text(it[lang])), ("pause", 1.6, 2.0), ("lt", it, "n"), ("sil", 1.0)]
    seg += [("sil", .8), (lang, f"End of day {d}. See you tomorrow!" if en else f"Ende von Tag {d}. Bis morgen!")]
    return seg


def build_tracks(src, items, amap, out_audio, audio_name, tts_all, lang):
    CACHE.mkdir(exist_ok=True)
    voice = EN if lang == "en" else DE
    # Explicit offline build only. Distinct hashes ensure the next online build uses Sonia.
    device = lang == "en" and os.getenv("LABAS_DEVICE_PROMPTS") == "1"
    previous = {}
    content = out_audio.parent / "content.js"
    if device and content.exists():
        data = json.loads(content.read_text("utf-8").removeprefix("window.LABAS_DATA=").rstrip(";\n"))
        previous = {day.get("track_en"): day.get("cues_en") for day in data.get("plan", {}).get("days", [])}
    plans, jobs = {}, {}
    for day in src["days"]:
        d = day["d"]
        seg = track_plan(src, items, d, lang)
        signature = [[x["tts"] if isinstance(x, dict) else x for x in part] for part in seg]
        if lang == "en":
            signature.append("device-v1" if device else voice)
        sig = hashlib.sha1(json.dumps(signature, ensure_ascii=False).encode()).hexdigest()[:8]
        name = f"tag-{d:02d}-" + ("en-" if lang == "en" else "") + sig + ".mp3"
        plans[d] = (name, seg)
        if device or (out_audio / name).exists():
            continue
        for kind, text, *_ in seg:
            if kind == lang:
                p = CACHE / audio_name(voice, text, "+0%")
                if not p.exists() or p.stat().st_size <= 1000:
                    jobs[p] = (text, voice, "+0%", p)
    print(f"plan30 {lang} prompts to synthesise:", len(jobs))
    tts_all(list(jobs.values()))
    tracks = {}
    for d, (name, seg) in plans.items():
        out = out_audio / name
        cues = previous.get(name) or []
        if not out.exists() or (device and not cues):
            cues = []
            buf, last = bytearray(), 0.0
            for s in seg:
                if device and s[0] == lang:
                    last = max(1.6, len(s[1].split()) * .48 + .8)
                    cues.append([round(dur(buf), 2), s[1]])
                    buf += silence(last)
                elif s[0] == lang:
                    b = pcm(CACHE / audio_name(voice, s[1], "+0%")); buf += b; last = dur(b)
                elif s[0] == "lt":
                    b = pcm(out_audio / amap[s[1]["lt"]][s[2]]); buf += b; last = dur(b)
                elif s[0] == "sil":
                    buf += silence(s[1])
                elif s[0] == "pause":
                    buf += silence(min(9.0, s[2] + s[1] * last))
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(SR), "-ac", "1", "-i", "-", "-codec:a", "libmp3lame",
                            "-b:a", "24k", "-metadata", f"title=Labas! 30 days – Day {d}" if lang == "en" else f"title=Labas! 30 Tage – Tag {d}", "-metadata", "artist=Labas!", str(out)],
                           input=bytes(buf), check=True)
        secs = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(out)],
                                    capture_output=True, text=True).stdout or 0)
        tracks[d] = {"f": name, "sec": round(secs), "cues": cues}
    return tracks


# ---------- copy sheet ----------
def spick_html(src, items, ver, lang):
    en = lang == "en"
    byk = {it["key"]: it for it in items}
    who = {"kind": {"M": "Ich", "P": "Kind"}, "erw": {"M": "Ich", "P": "Gegenüber"}}

    if en:
        who = {"kind": {"M": "Me", "P": "Child"}, "erw": {"M": "Me", "P": "Partner"}}

    def row(w, it, label):
        return (f'<tr class="{w}"><td class="w">{label}</td><td><div class="lt" lang="lt">{html.escape(it["lt"])}</div>'
                f'<div class="pr">[{html.escape(it["pron_en" if en else "pron"])}]</div></td><td class="de">{html.escape(it[lang])}</td></tr>')

    parts = []
    for sid in ("kind", "erw"):
        sc = src["scaffolds"][sid]
        rows = "".join(row(w, byk[k], who[sid][w]) for w, k in sc["lines"])
        parts.append(f'<section><h2>{html.escape(sc["title_en" if en else "title"])}</h2><table>{rows}</table></section>')
    rep = [it for it in items if it["day"] == 22]
    help_title = 'When you get stuck' if en else 'Retten, wenn es hakt'
    parts.append(f'<section><h2>{help_title}</h2><table>' + "".join(row("M", it, "") for it in rep) + "</table></section>")
    return f"""<!doctype html><html lang="{lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Labas! {'Conversation practice' if en else 'Spickzettel – Gespräche'}</title><meta name="robots" content="noindex"><meta name="theme-color" content="#0b7a52">
<link rel="apple-touch-icon" href="apple-touch-icon.png"><style>
body{{font:15px/1.35 -apple-system,system-ui,sans-serif;margin:0;padding:16px;color:#1d2321;background:#fff;max-width:820px;margin:auto}}
h1{{font-size:22px;margin:0 0 4px}}h2{{font-size:17px;margin:18px 0 6px;color:#0b7a52}}p.k{{color:#66706c;font-size:13px;margin:0 0 8px}}
table{{width:100%;border-collapse:collapse}}td{{padding:6px 4px;border-bottom:1px solid #e3e6e1;vertical-align:top}}
td.w{{width:68px;font-size:12px;font-weight:700;color:#66706c}}tr.M td.w{{color:#0b7a52}}.lt{{font-weight:700;font-size:16px}}
.pr{{color:#2f6fd6;font-size:13px}}td.de{{color:#444;width:34%}}.bar{{display:flex;gap:8px;margin:10px 0}}
.bar a,.bar button{{font:inherit;font-weight:700;padding:8px 12px;border-radius:10px;border:1.5px solid #d9ddd8;background:#f6f7f4;color:#1d2321;text-decoration:none}}
@media print{{.bar{{display:none}}body{{padding:0;font-size:12px}}td{{padding:3px 4px}}h2{{break-after:avoid}}tr{{break-inside:avoid}}}}
</style></head><body>
<h1>🇱🇹 {'Practice sheet – two conversations' if en else 'Spickzettel: zwei Gespräche'}</h1>
<p class="k">{'Stress marks – ` short, ´ falling, ~ rising. Capitals show stress. Read ch as in church, sh as in ship, zh as in measure, ow as in cow, ee as in see and oo as in food.' if en else 'Betonung: ` kurz betont · ´ fallend · ~ steigend. Aussprache in [ ]: GROSS = betonte Silbe, sch = š, tsch = č, sh = ž (wie in „Garage“), w = v, s immer scharf, jä = ie, ä = offenes e, ee = ė.'}</p>
<div class="bar"><a href="{'./?lang=en#today' if en else './#heute'}">← App</a><button onclick="print()">{'Print / PDF' if en else 'Drucken / PDF'}</button><button id="sh">{'Share' if en else 'Teilen'}</button></div>
{''.join(parts)}
<p class="k">Labas! {'30 days ·' if en else '30 Tage ·'} v{ver}</p>
<script>document.getElementById('sh').onclick=()=>{{const u=location.href.split('#')[0];if(navigator.share)navigator.share({{title:'{'Labas! Practice sheet' if en else 'Labas! Spickzettel'}',url:u}}).catch(()=>{{}});else{{navigator.clipboard&&navigator.clipboard.writeText(u);alert('{'Link copied' if en else 'Link kopiert'}')}}}};</script>
</body></html>
"""


# ---------- calendar reminders ----------
def fold(line):
    b, out = line.encode("utf-8"), []
    while len(b) > 75:
        cut = 75 if not out else 74
        while (b[cut] & 0xC0) == 0x80:  # never split a UTF-8 sequence
            cut -= 1
        out.append(b[:cut]); b = b[cut:]
    out.append(b)
    return b"\r\n ".join(out).decode("utf-8")


def esc_ics(s):
    return s.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\n", "\\n")


def ics(hhmm, tz, lang):
    en = lang == "en"
    url = SITE_LT + ("?lang=en#today" if en else "#heute")
    label = "30 days" if en else "30 Tage"
    tzid, std, dst, off_std, off_dst, std_at, dst_at = TZ[tz]
    desc = ("Öffne die Labas!-App auf dem Home-Bildschirm → „30 Tage“ → Heute (ca. 50 Minuten).\n"
            f"Im Browser: {SITE_LT}#heute")
    if en:
        desc = f"Open Labas! and choose 30 days → Today (about 50 minutes).\nOpen in browser: {url}"
    lines = ["BEGIN:VCALENDAR", "VERSION:2.0", f"PRODID:-//Labas!//{label}//{lang.upper()}", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
             f"X-WR-CALNAME:Labas! {label}", f"X-WR-TIMEZONE:{tzid}",
             "BEGIN:VTIMEZONE", f"TZID:{tzid}",
             "BEGIN:DAYLIGHT", f"TZOFFSETFROM:{off_std}", f"TZOFFSETTO:{off_dst}", f"TZNAME:{dst}", f"DTSTART:19700329T{dst_at}",
             "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU", "END:DAYLIGHT",
             "BEGIN:STANDARD", f"TZOFFSETFROM:{off_dst}", f"TZOFFSETTO:{off_std}", f"TZNAME:{std}", f"DTSTART:19701025T{std_at}",
             "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU", "END:STANDARD", "END:VTIMEZONE",
             "BEGIN:VEVENT", f"UID:labas-{'30days' if en else '30tage'}-{tz}-{hhmm}@scrimi2.github.io", "DTSTAMP:20261208T120000Z",
             f"DTSTART;TZID={tzid}:{START}T{hhmm}00", "DURATION:PT15M", "RRULE:FREQ=DAILY;COUNT=30",
             "SUMMARY:🇱🇹 Labas! – Practise Lithuanian (30 days)" if en else "SUMMARY:🇱🇹 Labas! – heute Litauisch (30 Tage)", "DESCRIPTION:" + esc_ics(desc), f"URL:{url}",
             "TRANSP:TRANSPARENT", "STATUS:CONFIRMED",
             "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:PT0M", "DESCRIPTION:Labas! – Time to practise Lithuanian" if en else "DESCRIPTION:Labas! – Zeit für den heutigen Tag", "END:VALARM",
             "END:VEVENT", "END:VCALENDAR"]
    return "\r\n".join(fold(l) for l in lines) + "\r\n"


def build(out, data, audio_name, tts_all, ver_hint=""):
    """Adds the module to the Lithuanian course data in place; returns extra asset paths (relative to docs/lt/)."""
    src, items = load()
    out_audio = out / "audio"
    amap, jobs = audio_jobs(items, audio_name, out_audio)
    print("plan30 phrase audio to synthesise:", len(jobs))
    tts_all(jobs)
    data["audio"].update(amap)
    tracks = build_tracks(src, items, amap, out_audio, audio_name, tts_all, "de")
    english = build_tracks(src, items, amap, out_audio, audio_name, tts_all, "en")
    (out / "ics").mkdir(exist_ok=True)
    ics_files = []
    for tz in TZ:
        for t in TIMES:
            for lang, slug in (("de", "30tage"), ("en", "30days")):
                n = f"ics/labas-{slug}-{tz}-{t}.ics"
                (out / n).write_bytes(ics(t, tz, lang).encode("utf-8"))
                ics_files.append(n)
    for f in (out / "ics").iterdir():
        if f"ics/{f.name}" not in ics_files:
            f.unlink()
    days = []
    for day in src["days"]:
        d = day["d"]
        days.append({**day, "w": (d - 1) // 7 + 1 if d <= 28 else 4, "items": [it["id"] for it in day_items(src, items, d)],
                     "own": [it["id"] for it in items if it["day"] == d], "track": tracks[d]["f"], "sec": tracks[d]["sec"],
                     "cues_en": english[d]["cues"], "track_en": english[d]["f"], "sec_en": english[d]["sec"], "plus": d in PLUS_DAYS})
    keyid = {it["key"]: it["id"] for it in items}
    data["plan"] = {
        "items": [{k: it[k] for k in ("id", "lt", "de", "en", "note_de", "note_en", "pron", "pron_en", "track", "lv", "day")} for it in items],
        "days": days, "tracks": src["tracks"], "tracks_en": src["tracks_en"],
        "scaffolds": {k: {"title": v["title"], "title_en": v["title_en"], "lines": [[w, keyid[x]] for w, x in v["lines"]]} for k, v in src["scaffolds"].items()},
        "roleplays": {k: {"title": v["title"], "title_en": v["title_en"], "lines": [[w, keyid[x]] for w, x in v["lines"]]} for k, v in src["roleplays"].items()},
        "times": TIMES, "tz": list(TZ), "start": START,
    }
    used = {f for a in amap.values() for f in a.values()} | {t["f"] for t in [*tracks.values(), *english.values()]}
    return sorted(used), ics_files, src, items


def write_spick(out, src, items, ver):
    (out / "spick.html").write_text(spick_html(src, items, ver, "de"), "utf-8")
    (out / "spick-en.html").write_text(spick_html(src, items, ver, "en"), "utf-8")
