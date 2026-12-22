# Labas! LT – English as base language everywhere (22.12.2026)

Goal: a native English speaker (no German) can use the whole Lithuanian course on Android. The core units are already
bilingual (de/en fields, S.lang toggle; default = device language). Missing: the 30-day module and leftover German UI.

Do (in this clone only, branch feat/english-base):
1. content/lt/plan30.json: add English next to every German text, keep German unchanged:
   - phrases[i]: German gloss (index 5) and note (index 6) → add parallel English fields (extend the array format or add
     a sibling map; adapt plan30.py accordingly). Natural, short English glosses; notes explain pronunciation for English
     speakers (e.g. "č = ch as in church").
   - tracks names, scaffolds/roleplays titles, days[].title and days[].tip (and any other German prose) → *_en.
   - "about" may stay internal.
2. plan30.py: emit the English fields into the course data; the per-day Pimsleur listening track currently uses German
   prompts (de-DE-TanjaNeural). Build an English variant with an English neural voice (en-GB-SoniaNeural or
   en-US-JennyNeural), separate files (tag-NN-en-<hash>.mp3), and let the app pick DE/EN track by S.lang.
   Printable sheet spick.html: add an English version (spick-en.html) or a language switch.
   Calendar reminders (ics): English titles in an EN variant.
3. engine/app.js: every user-visible German string must have an English path via t()/T.en or S.lang checks. Known
   hardcoded ones: "Reparieren", "🗣️ Du sagst", 30-day module texts (line ~676 ff.), Intl formats, alerts. grep for
   umlauts and German words in engine/app.js and fix all user-visible ones. Default language stays device language;
   add URL param ?lang=en|de that sets it on first open (so a shared link opens in English).
4. Manifest/description for LT: English-neutral name ("Labas! – Lithuanian" when lang en is not possible in one manifest:
   keep one manifest, name "Labas! Lithuanian", short_name "Labas!").
5. Run the build (uv run --with edge-tts python3 build.py) so docs/ is regenerated incl. new audio, then node smoke.mjs if
   it works offline, and a Playwright check: open docs/lt/?lang=en (serve docs/ locally with python -m http.server),
   screenshot home, a lesson, the 30-day module day 1, profile → shots/en-*.png. No German visible in English mode.
6. Commit on feat/english-base with a clear message. Do NOT push. Write EN-RESULT.md: what changed, counts translated,
   remaining German (should be none), screenshot list.
Rules: no new dependencies beyond edge-tts/playwright already used; do not delete existing German; keep the ES course
working (build both).

7. BUG (Moritz 22.12.): „die dreißig Tage Challenge markiert nicht, wenn was gemacht wurde“ – completed activities in the
   30-day module are not ticked off. Reproduce first (Playwright: open day 1, finish each block: listening, phrases,
   role play, drill …), find why the block/day is not marked (REQ list vs. the block keys actually set, dkey/today/timezone,
   save() not called, render not refreshed, calDay vs. planToday). Write a failing check first (in smoke.mjs or a new
   node script), fix it, show it green, and include before/after screenshots in shots/. Existing progress in
   localStorage must keep working (no reset of S.p30).
