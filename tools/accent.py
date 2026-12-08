#!/usr/bin/env python3
"""Stress marks + German pronunciation hints for the 30-day module, from the VDU/Intelektika Lithuanian
phonology engine (the accentuator behind the VDU "Kirčiuoklis"). The engine ships Linux/Windows binaries only, so run:

  docker run --rm --platform linux/amd64 -v "$PWD":/w -w /w python:3.11-slim \
     sh -c "pip -q install phonology_engine && python tools/accent.py"

Reads content/lt/plan30.json, writes content/lt/plan30.accents.json:
  {key: {"a": accented text (NFC), "p": pronunciation hint, "amb": {word: [variants]}, "unk": [words without stress]}}
Overrides (hand decisions: homographs the engine resolves wrongly in context) live in content/lt/plan30.overrides.json:
  {phrase_key: {word as written: accented, "_why": reason}}.
"""
import json, re, unicodedata
from pathlib import Path
from phonology_engine import PhonologyEngine

HERE = Path(__file__).resolve().parent.parent
SRC = HERE / "content/lt/plan30.json"
OUT = HERE / "content/lt/plan30.accents.json"
OVR = HERE / "content/lt/plan30.overrides.json"
MARK = {0: "̀", 1: "́", 2: "̃"}  # grave (short stressed), acute (falling), tilde (rising)

VOW = set("aąeęėiįyouųū")
SOFT = set("čšž")


def respell(word, stressed_syll, syll_starts):
    """German-reader respelling, syllables joined with '-', stressed syllable in capitals."""
    w = word.lower()
    out_syl = []
    bounds = list(syll_starts) + [len(w)] if syll_starts else [0, len(w)]
    for si in range(len(bounds) - 1):
        a, b = bounds[si], bounds[si + 1]
        s, i, r = w[a:b], 0, ""
        while i < len(s):
            ch, nx = s[i], s[i + 1] if i + 1 < len(s) else ""
            prev = s[i - 1] if i > 0 else (w[a - 1] if a > 0 else "")
            two = s[i:i + 2]
            if two == "ch": r += "ch"; i += 2; continue
            if two == "dž": r += "dsch"; i += 2; continue
            if two == "ie": r += "jä" if prev and prev not in VOW else "iä"; i += 2; continue
            if two == "uo": r += "uo"; i += 2; continue
            if two == "ei": r += "äi"; i += 2; continue
            if ch == "i" and nx in VOW and prev and prev not in VOW:  # i only softens the consonant before it
                r += "" if prev in SOFT else "j"; i += 1; continue
            r += {"ą": "aa", "c": "ts", "č": "tsch", "e": "ä", "ę": "ää", "ė": "ee", "į": "ii", "y": "ii", "š": "sch",
                  "ų": "uu", "ū": "uu", "v": "w", "z": "s", "ž": "sh"}.get(ch, ch)
            i += 1
        out_syl.append(r.upper() if si == stressed_syll and len(bounds) > 2 else r)
    return "-".join(out_syl)


def main():
    pe = PhonologyEngine()
    src = json.loads(SRC.read_text("utf-8"))
    ovr = json.loads(OVR.read_text("utf-8")) if OVR.exists() else {}
    res = {}
    for key, _d, _t, _lv, lt, *_ in src["phrases"]:
        text = lt.replace("…", " ").replace("–", " ")
        chars = list(lt)
        marks = {}  # absolute index in lt -> combining mark
        pron, amb, unk = [], {}, []
        for words, seg, _norm, lmap in pe.process(text):
            for wd in words:
                span0 = wd["word_span"][0]
                orig = "".join(lt[lmap[span0 + k]] for k in range(len(wd["word"])))
                so = wd["stress_options"]
                if wd["word"].lower() in ("it",):
                    unk.append(orig); pron.append(orig); continue
                if orig in ovr.get(key, {}):
                    acc = ovr[key][orig]
                    k2, stressed_letter = -1, 0
                    for c in unicodedata.normalize("NFD", acc):
                        if c in MARK.values(): marks[lmap[span0 + k2]] = c; stressed_letter = k2
                        elif unicodedata.combining(c): continue  # ė, ą … keep their own dot/ogonek
                        else: k2 += 1
                    sy = wd["syllables"] or [0]
                    ssy = max(i for i, s in enumerate(sy) if s <= stressed_letter)
                    pron.append(respell(orig, ssy, sy)); continue
                if not so["options"] or so["selected_index"] is None:
                    unk.append(orig); pron.append(orig.lower()); continue
                variants = sorted({(o[0], o[1]) for o in so["options"]})
                sel = so["options"][so["selected_index"]]
                li, st = sel[0], sel[1]
                marks[lmap[span0 + li]] = MARK[st]
                if len(variants) > 1:
                    def render(v):
                        cs = list(orig.lower()); cs[v[0]] = cs[v[0]] + MARK[v[1]]; return unicodedata.normalize("NFC", "".join(cs))
                    amb[orig] = [render(v) for v in variants]
                sy = wd["syllables"] or [0]
                ssy = max(i for i, s in enumerate(sy) if s <= li)
                pron.append(respell(orig, ssy, sy))
        out = "".join(c + marks.get(i, "") for i, c in enumerate(chars))
        res[key] = {"a": unicodedata.normalize("NFC", out), "p": " ".join(pron)}
        if amb: res[key]["amb"] = amb
        if unk: res[key]["unk"] = unk
    OUT.write_text(json.dumps(res, ensure_ascii=False, indent=1), "utf-8")
    n_amb = sum(1 for v in res.values() if "amb" in v)
    print(f"{len(res)} phrases, {n_amb} with ambiguous words, unknown words: {sorted({w for v in res.values() for w in v.get('unk', [])})}")


if __name__ == "__main__":
    main()
