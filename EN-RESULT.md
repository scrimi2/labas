# Labas! English base · 22 December 2026

Work is in the local feat/english-base clone. Both courses were rebuilt as version 94840a3e. No push.

## English coverage

- Added 254 glosses and 16 notes at indices 7 and 8 of each phrase row. The original German gloss and optional note remain at 5 and 6. Verified every original value against Git.
- Added English names for four tracks, two guided conversations and five role plays, plus all 30 day titles and 23 tips. Adapted the pronunciation hints for English readers.
- Localised the challenge, dialogue prompts, timer, progress, profile, offline messages, reminder links and media metadata. Added spick-en.html and 130 English calendars covering both time zones. The calendar series retains the original 9 December 2026 start date.
- The LT manifest uses “Labas! Lithuanian” and “Labas!”. First visits accept ?lang=en or ?lang=de and otherwise follow the device. A saved preference wins on subsequent visits.
- No remaining German UI found in the English templates or the generated English course text. Browser verification remains outstanding.

## Audio and build

The default build uses en-GB-SoniaNeural for 418 English prompts and reuses the 30 existing German MP3s. The sandbox blocked the uv cache and DNS for speech.platform.bing.com. The normal neural build could not finish.

The checked workspace uses the explicit LABAS_DEVICE_PROMPTS=1 fallback with the cached edge-tts Python environment. Each of the 30 separate English-mode MP3s contains the Lithuanian recordings and timed gaps. The app supplies English captions and requests an English voice from the device during those gaps. Keep the screen open. The standalone MP3s lack spoken English and availability of offline speech depends on the device. A successful normal build with `uv run --with edge-tts python3 build.py` replaces these files with distinct Sonia tracks.

## Progress regression

The original code stored the correct learn, listen and talk flags. With automatic day selection, finishing the last required block showed the next day's blank checklist. Listening last updated only its card. Closing on the final answer could also skip the completion handler.

The completed day now stays selected. The home shortcut still opens the first unfinished day. Listening updates the day, streak, totals and reminder without replacing the playing audio. Cards and reading remain optional. Existing p30 data and keys are retained.

- `node progress.mjs` failed before the fix with day 2 displayed instead of day 1. It passed after the fix for listening first and last, including reload and an existing day 8 reading tick.
- Node template checks passed for all 30 days, the home, practice, phrases and profile views, both languages, device defaults, saved preferences and invalid URL values. These checks used DOM stubs.
- Checked all 1,845 LT and 880 ES asset paths, decoded all 30 new MP3s with FFmpeg and verified non-silent audio. Checked all 130 English calendars for recurrence, links and folding.
- The local HTTP server could not bind. Playwright aborted at browser launch in both `node smoke.mjs` and `node english.mjs`. No browser results or screenshots were produced.

## Screenshot targets

The Pixel 7 Playwright script targets the following files under shots/. They are pending, not captured.

- en-home.png
- en-lesson.png
- en-day-1.png
- en-profile.png
- en-progress-before.png (BEFORE=1 against the original build)
- en-progress-after.png

Day 1 uses repeat-aloud practice. The script also exercises reading and guided conversation on day 8, role play on day 15 and the timed drill on day 23.
