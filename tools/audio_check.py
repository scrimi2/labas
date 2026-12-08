#!/usr/bin/env python3
"""Spot check: N random 30-Tage phrases, transcribe their audio (female + male) with Whisper large-v3-turbo (local, MLX)
and compare with the text. Whisper is weak in Lithuanian, so this is a coarse filter: similarity < 0.6 => listen by hand.
  uv run --with mlx-whisper python3 tools/audio_check.py [N] [seed]   -> shots/lt/p30-audio-check.json"""
import difflib, json, random, re, sys, unicodedata
from pathlib import Path
import mlx_whisper

HERE = Path(__file__).resolve().parent.parent
src = (HERE / "docs/lt/content.js").read_text("utf-8")
data = json.loads(src[len("window.LABAS_DATA="):].rstrip().rstrip(";"))
items = data["plan"]["items"]
n, seed = int(sys.argv[1]) if len(sys.argv) > 1 else 20, int(sys.argv[2]) if len(sys.argv) > 2 else 8122026
pick = random.Random(seed).sample(items, n)
norm = lambda s: re.sub(r"\s+", " ", re.sub(r"[^\w\s]", " ", "".join(c for c in unicodedata.normalize("NFD", s.lower()) if not unicodedata.combining(c)))).strip()
res = []
for i, it in enumerate(pick):
    a = data["audio"][it["lt"]]
    f = HERE / "docs/lt/audio" / (a["m"] if i % 2 else a["n"])
    txt = mlx_whisper.transcribe(str(f), path_or_hf_repo="mlx-community/whisper-large-v3-turbo", language="lt")["text"].strip()
    sim = difflib.SequenceMatcher(None, norm(txt), norm(it["lt"])).ratio()
    res.append({"lt": it["lt"], "voice": "Leonas" if i % 2 else "Ona", "file": f.name, "whisper": txt, "sim": round(sim, 2)})
    print(f"{sim:.2f}  {it['lt']}  <-  {txt}")
out = HERE / "shots/lt/p30-audio-check.json"
out.write_text(json.dumps(res, ensure_ascii=False, indent=1), "utf-8")
print(f"{sum(r['sim'] >= .6 for r in res)}/{len(res)} >= 0.6, mean {sum(r['sim'] for r in res)/len(res):.2f}")
