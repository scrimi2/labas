/* Labas! / ¡Hola! – offline language trainer (one engine, per-course config in content.js: D.cfg). No dependencies. */
(function () {
'use strict';
const D = window.LABAS_DATA || window.LT_DATA;
/* course config: Lithuanian defaults keep the original LT build working unchanged */
const C = Object.assign({ tl: 'lt', code: 'LT', brand: 'Labas!', flag: 'lt', name_de: 'Litauisch', name_en: 'Lithuanian', key: 'labas.v1', backup: 'LABAS1',
  speech: 'lt-LT', dia: 'ą č ę ė į š ų ū ž', survival: 'survival', sw: 'sw.js', scope: './', courses: [], moved: '', importHint: false,
  section_de: 'Sätze für den Alltag in Vilnius', section_en: 'Sentences for daily life in Vilnius',
  about_de: 'Audio: Neuronale litauische Stimmen (Ona & Leonas). Alles läuft offline auf dem Gerät.',
  about_en: 'Audio: neural Lithuanian voices (Ona & Leonas). Everything runs offline on the device.' }, D.cfg || {});
const UNITS = D.units;
if (C.tl !== 'lt') UNITS.forEach(u => { u.title_lt = u['title_' + C.tl]; u.items.forEach(it => { it.lt = it[C.tl]; }); }); // engine reads .lt = target text
const ITEMS = {}; UNITS.forEach(u => u.items.forEach(it => { it.unit = u.id; ITEMS[it.id] = it; }));
/* 30-Tage-Modul (D.plan, built by plan30.py): its phrases join ITEMS, so SRS, lessons and audio run on the same engine */
const P = D.plan || null, PU = {};
if (P) { P.items.forEach(it => { it.unit = 'p30'; ITEMS[it.id] = it; }); PU.p30 = { id: 'p30', items: P.items }; }
const unitItems = it => (UNITS.find(u => u.id === it.unit) || PU[it.unit] || { items: [it] }).items;
const unstress = s => C.tl !== 'lt' ? String(s) : String(s).normalize('NFD').replace(/[\u0300\u0301\u0303]/g, '').normalize('NFC'); // LT stress marks only (ES á é are spelling)
const $ = (s, r = document) => r.querySelector(s);
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a, n) => shuffle(a).slice(0, n);
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const LESSONS_PER_UNIT = 3, MAX_HEARTS = 5, HEART_MS = 5 * 60 * 1000, LESSON_LEN = 12;

/* ---------- i18n ---------- */
const T = {
  de: { path: 'Lernen', practice: 'Üben', phrases: 'Sätze', me: 'Profil', start: 'Lektion starten', lesson: 'Lektion', of: 'von',
    vocab: 'Wörter & Sätze', tip: 'Grammatik-Tipp', locked: 'Gesperrt – schließe zuerst die vorige Einheit ab.', check: 'Prüfen', next: 'Weiter',
    right: 'Richtig!', wrong: 'Nicht ganz.', solution: 'Lösung:', almost: 'Fast richtig – achte auf: ', typo: 'Kleiner Tippfehler – richtig ist:',
    k_listen: 'Hör zu und wähle die Bedeutung', k_pick: 'Wähle die richtige Übersetzung', k_tiles: 'Bilde den Satz', k_type: 'Schreib auf ' + C.name_de,
    k_match: 'Finde die Paare', k_speak: 'Sprich nach', k_flash: 'Karteikarte',
    rec: 'Aufnehmen', stop: 'Stopp', mine: '▶ Meine Aufnahme', native: '▶ Original', good: 'Gut 👍', again: 'Nochmal 🔁', skipSpeak: 'Kann gerade nicht sprechen',
    micNo: 'Mikrofon nicht verfügbar – hör dir das Original an und sprich laut nach.', tapRec: 'Tippe auf das Mikro, sprich den Satz und vergleiche.',
    done: 'Lektion geschafft!', xp: 'XP', acc: 'Genauigkeit', combo: 'Max. Combo', cont: 'Weiter', noHearts: 'Keine Herzen mehr',
    noHeartsT: 'Ein Herz kommt alle 5 Minuten zurück – oder fülle alle auf, indem du eine Wiederholungsrunde machst.', review: 'Wiederholen',
    reviewT: 'Karteikarten mit Spaced Repetition – füllt deine Herzen auf.', due: 'fällig', sprint: 'Flugmodus-Sprint', sprintT: '5 Minuten gemischte Übungen, ohne Herzen. So viele wie möglich!',
    flip: 'Umdrehen', g0: 'Nochmal', g3: 'Schwer', g4: 'Gut', g5: 'Leicht', noDue: 'Nichts fällig – Extra-Runde mit bekannten Wörtern?', extra: 'Extra-Runde',
    nothingYet: 'Starte zuerst eine Lektion – dann gibt es hier Karten.', search: `Suchen (DE / EN / ${C.code}) …`, streak: 'Tage-Serie', totalXp: 'XP gesamt', learned: 'Wörter gelernt',
    unlockAll: 'Alle Einheiten freischalten', speakOn: 'Sprechübungen', sounds: 'Töne & Vibration', reset: 'Fortschritt zurücksetzen', resetQ: 'Wirklich alles zurücksetzen?',
    offReady: 'Offline bereit ✓', offLoading: 'Lädt für offline …', offErr: 'Download unterbrochen', retry: 'Erneut', files: 'Dateien',
    sprintDone: 'Sprint beendet!', correct: 'richtig', quit: 'Lektion beenden? Der Fortschritt dieser Lektion geht verloren.', slow: 'langsam', crowns: 'Kronen',
    heartsFull: 'Herzen voll', install: 'Tipp: Teilen → „Zum Home-Bildschirm“, dann startet ' + C.brand + ' wie eine App.', intro: 'Neu', cardsDone: 'Runde fertig!', heartsRefilled: 'Herzen aufgefüllt ❤️',
    unit: 'Einheit', practiceUnit: 'Diese Einheit üben', about: C.about_de, plan: '30 Tage' },
  en: { path: 'Learn', practice: 'Practice', phrases: 'Phrases', me: 'Profile', start: 'Start lesson', lesson: 'Lesson', of: 'of',
    vocab: 'Words & phrases', tip: 'Grammar tip', locked: 'Locked – finish the previous unit first.', check: 'Check', next: 'Continue',
    right: 'Correct!', wrong: 'Not quite.', solution: 'Answer:', almost: 'Almost – watch out for: ', typo: 'Small typo – correct is:',
    k_listen: 'Listen and pick the meaning', k_pick: 'Pick the right translation', k_tiles: 'Build the sentence', k_type: 'Write it in ' + C.name_en,
    k_match: 'Match the pairs', k_speak: 'Say it', k_flash: 'Flashcard',
    rec: 'Record', stop: 'Stop', mine: '▶ My recording', native: '▶ Native', good: 'Good 👍', again: 'Again 🔁', skipSpeak: "Can't speak now",
    micNo: 'Microphone not available – listen to the native audio and repeat out loud.', tapRec: 'Tap the mic, say the phrase and compare.',
    done: 'Lesson complete!', xp: 'XP', acc: 'Accuracy', combo: 'Best combo', cont: 'Continue', noHearts: 'Out of hearts',
    noHeartsT: 'One heart comes back every 5 minutes – or refill all of them by doing a review round.', review: 'Review',
    reviewT: 'Spaced-repetition flashcards – refills your hearts.', due: 'due', sprint: 'Flight-mode sprint', sprintT: '5 minutes of mixed exercises, no hearts. As many as you can!',
    flip: 'Flip', g0: 'Again', g3: 'Hard', g4: 'Good', g5: 'Easy', noDue: 'Nothing due – extra round with known words?', extra: 'Extra round',
    nothingYet: 'Start a lesson first – then cards appear here.', search: `Search (DE / EN / ${C.code}) …`, streak: 'Day streak', totalXp: 'Total XP', learned: 'Words learned',
    unlockAll: 'Unlock all units', speakOn: 'Speaking exercises', sounds: 'Sounds & haptics', reset: 'Reset progress', resetQ: 'Really reset everything?',
    offReady: 'Offline ready ✓', offLoading: 'Downloading for offline …', offErr: 'Download interrupted', retry: 'Retry', files: 'files',
    sprintDone: 'Sprint finished!', correct: 'correct', quit: 'Quit lesson? Progress in this lesson will be lost.', slow: 'slow', crowns: 'Crowns',
    heartsFull: 'Hearts full', install: 'Tip: Share → “Add to Home Screen” to launch ' + C.brand + ' like an app.', intro: 'New', cardsDone: 'Round done!', heartsRefilled: 'Hearts refilled ❤️',
    unit: 'Unit', practiceUnit: 'Practise this unit', about: C.about_en, plan: '30 days' }
};

/* ---------- state ---------- */
const KEY = C.key;
const requestedLang = new URLSearchParams(location.search).get('lang');
const initialLang = ['de', 'en'].includes(requestedLang) ? requestedLang :
  ((navigator.language || 'de').toLowerCase().startsWith('de') ? 'de' : 'en');
const fresh = () => ({ lang: initialLang, xp: 0, streak: { n: 0, last: '' }, hearts: { n: MAX_HEARTS, t: 0 },
  units: {}, srs: {}, unlockAll: false, speak: true, sounds: true, best: 0, tab: 'path',
  p30: { start: '', days: {}, lv: { kind: 1, erw: 1, alltag: 1 }, time: '0800', tz: 'vilnius', view: 0 } });
let S;
try { S = Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { S = fresh(); }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* private mode */ } };
const tr = (de, en) => S.lang === 'en' ? en : de;
const localized = (o, field) => S.lang === 'en' ? o[field + '_en'] : o[field];
const t = k => (T[S.lang] || T.de)[k] || k;
/* progress backup code (also the migration path between app addresses) */
const exportCode = () => C.backup + ':' + btoa(unescape(encodeURIComponent(JSON.stringify(S))));
function importCode(after) { const code = (prompt(S.lang === 'de' ? 'Code einfügen' : 'Paste code') || '').trim(); if (!code.startsWith(C.backup + ':')) { if (code) alert('✗ ' + (S.lang === 'de' ? 'Kein gültiger Code' : 'Not a valid code')); return; }
  try { const o = JSON.parse(decodeURIComponent(escape(atob(code.slice(C.backup.length + 1))))); S = Object.assign(fresh(), o); save(); render(); alert('✓'); if (after) after(); } catch (e) { alert('✗'); } }
async function copyCode() { const code = exportCode(); try { await navigator.clipboard.writeText(code); alert(S.lang === 'de' ? 'Kopiert ✓' : 'Copied ✓'); } catch (e) { prompt('Code', code); } }
const gl = it => S.lang === 'en' ? it.en : it.de;
const L = (o, f) => o[f + '_' + S.lang];

function tickHearts() {
  const hs = S.hearts;
  if (hs.n >= MAX_HEARTS) { hs.t = 0; return; }
  if (!hs.t) hs.t = Date.now();
  const gained = Math.floor((Date.now() - hs.t) / HEART_MS);
  if (gained > 0) { hs.n = Math.min(MAX_HEARTS, hs.n + gained); hs.t = hs.n >= MAX_HEARTS ? 0 : hs.t + gained * HEART_MS; save(); }
}
function loseHeart() { tickHearts(); if (S.hearts.n === MAX_HEARTS) S.hearts.t = Date.now(); S.hearts.n = Math.max(0, S.hearts.n - 1); save(); }
function refillHearts() { S.hearts = { n: MAX_HEARTS, t: 0 }; save(); }
function bumpStreak() {
  const d = today(); if (S.streak.last === d) return;
  const y = new Date(); y.setDate(y.getDate() - 1);
  const ys = y.getFullYear() + '-' + String(y.getMonth() + 1).padStart(2, '0') + '-' + String(y.getDate()).padStart(2, '0');
  S.streak.n = S.streak.last === ys ? S.streak.n + 1 : 1; S.streak.last = d;
}
function streakNow() { const d = today(); const y = new Date(); y.setDate(y.getDate() - 1);
  const ys = y.getFullYear() + '-' + String(y.getMonth() + 1).padStart(2, '0') + '-' + String(y.getDate()).padStart(2, '0');
  return (S.streak.last === d || S.streak.last === ys) ? S.streak.n : 0; }
const uState = id => S.units[id] || (S.units[id] = { l: 0, c: 0 });  // l = lessons done in current round, c = crowns
function unlocked(i) { if (S.unlockAll || i === 0) return true; const u = UNITS[i], own = S.units[u.id]; if (own && (own.c > 0 || own.l > 0)) return true;
  const crowned = id => { const p = S.units[id]; return !!(p && p.c > 0); };
  return crowned(UNITS[i - 1].id) || !!(u.gate && crowned(u.gate)); }

/* SM-2 light */
function srsSeen(id) { if (!S.srs[id]) S.srs[id] = { e: 2.5, i: 0, r: 0, d: Date.now() }; }
function srsGrade(id, q) {
  srsSeen(id); const c = S.srs[id];
  if (q < 3) { c.r = 0; c.i = 0; c.d = Date.now() + 60 * 1000; }
  else { c.r++; c.i = c.r === 1 ? 1 : c.r === 2 ? 3 : Math.round(c.i * c.e); c.d = Date.now() + c.i * 86400000 * (q === 3 ? .6 : 1); }
  c.e = Math.max(1.3, c.e + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
}
const dueIds = () => Object.keys(S.srs).filter(id => ITEMS[id] && S.srs[id].d <= Date.now());

/* ---------- audio ----------
   iOS Safari pitfalls this handles (Moritz, 25.11.: "sometimes the sound doesn't start"):
   - AudioContext can be 'suspended' OR 'interrupted' (after backgrounding, a call, or a mic recording); the old code only
     resumed 'suspended' and never awaited it -> silent. Now: await resume with a timeout, recreate the context if it stays dead.
   - Web Audio follows the ringer switch unless the audio session is 'playback' -> navigator.audioSession.type = 'playback'.
   - Every step (fetch, decode, start) has a timeout and a fallback: Web Audio -> <audio> with a blob URL (no range requests)
     -> speechSynthesis lt-LT. If all fail, a replay toast appears (a tap is a fresh user gesture, which always works). */
let AC = null, cur = null, curEl = null, unlocked0 = false;
const bytes = new Map(), bufs = new WeakMap(); // f -> ArrayBuffer ; AudioContext -> Map(f -> AudioBuffer)
const sleep = ms => new Promise(r => setTimeout(r, ms));
const withTimeout = (p, ms, what) => { Promise.resolve(p).catch(() => {}); /* the loser of the race must not surface as an unhandled rejection */
  return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout ' + what)), ms))]); };
function setSession(type) { try { if (navigator.audioSession && navigator.audioSession.type !== type) navigator.audioSession.type = type; } catch (e) {} }
setSession('playback');
function ctx() {
  if (!AC || AC.state === 'closed') { const C = window.AudioContext || window.webkitAudioContext; if (C) { try { AC = new C(); } catch (e) { AC = null; } } }
  if (AC && AC.state !== 'running') { try { AC.resume().catch(() => {}); } catch (e) {} }
  return AC;
}
async function liveCtx() {
  let ac = ctx(); if (!ac) return null;
  if (ac.state !== 'running') { try { await withTimeout(ac.resume(), 700, 'resume'); } catch (e) {} }
  if (ac.state !== 'running') { try { ac.close(); } catch (e) {} AC = null; ac = ctx(); if (ac && ac.state !== 'running') { try { await withTimeout(ac.resume(), 700, 'resume2'); } catch (e) {} } }
  return ac && ac.state === 'running' ? ac : null;
}
const sharedEl = () => curEl || (curEl = Object.assign(new Audio(), { preload: 'auto', playsInline: true }));
function unlock() { // runs inside the user's tap: wakes the context and blesses the shared <audio> element
  setSession('playback');
  const ac = ctx();
  try { if (ac) { const b = ac.createBuffer(1, 1, 22050), s = ac.createBufferSource(); s.buffer = b; s.connect(ac.destination); s.start(0); } } catch (e) {}
  if (!unlocked0) { unlocked0 = true; try { const el = sharedEl(); el.muted = true; el.src = 'data:audio/mpeg;base64,SUQzBAAAAAAAIlRTU0UAAAAOAAADTGF2ZjYzLjEuMTAyAAAAAAAAAAAAAAD/83DAAAAAAAAAAAAASW5mbwAAAA8AAAAGAAADKQBaWlpaWlpaWlpaWlpaWlpae3t7e3t7e3t7e3t7e3t7e3ucnJycnJycnJycnJycnJycvb29vb29vb29vb29vb29vb3e3t7e3t7e3t7e3t7e3t7e3v////////////////////8AAAAATGF2YzYzLjEuAAAAAAAAAAAAAAAAJAKjAAAAAAAAAykSlzo9AAAAAAAAAAAAAAAAAP/zQMQAAAADSAAAAABMQU1FNC4wVVVVVVVVVVVVVVVVTEFNRTQuMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NCxFsAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTQuMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NAxKQAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FNC4wVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80LEowAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVMQU1FNC4wVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80DEpAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQsSjAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ=='; const p = el.play(); if (p) p.then(() => { el.pause(); el.muted = false; }).catch(() => { el.muted = false; }); } catch (e) {} }
}
['touchend', 'click', 'keydown'].forEach(ev => document.addEventListener(ev, unlock, { passive: true, capture: true }));
// After background / lock screen / a call the context is 'interrupted': try to wake it as soon as we are visible again.
const wake = () => { if (document.visibilityState === 'visible' && AC && AC.state !== 'running') { try { AC.resume().catch(() => {}); } catch (e) {} } };
document.addEventListener('visibilitychange', wake); window.addEventListener('pageshow', wake); window.addEventListener('focus', wake);
async function getBytes(f) {
  if (bytes.has(f)) return bytes.get(f);
  let lastErr;
  for (let i = 0; i < 2; i++) {
    try { const r = await withTimeout(fetch('audio/' + f), 6000, 'fetch'); if (!r.ok) throw new Error('HTTP ' + r.status);
      const ab = await withTimeout(r.arrayBuffer(), 6000, 'read'); bytes.set(f, ab); return ab; }
    catch (e) { lastErr = e; await sleep(300); }
  }
  throw lastErr;
}
function stopAll() { if (cur) { try { cur.stop(); } catch (e) {} cur = null; } if (curEl) { try { curEl.pause(); } catch (e) {} } try { speechSynthesis.cancel(); } catch (e) {} }
async function viaWebAudio(ab, key) {
  const ac = await liveCtx(); if (!ac) throw new Error('no context');
  let m = bufs.get(ac); if (!m) bufs.set(ac, m = new Map());
  let b = m.get(key);
  if (!b) { b = await withTimeout(new Promise((res, rej) => ac.decodeAudioData(ab.slice(0), res, rej)), 5000, 'decode'); m.set(key, b); }
  const s = ac.createBufferSource(); s.buffer = b; s.connect(ac.destination);
  const t0 = ac.currentTime; s.start(); cur = s;
  await sleep(250); // watchdog: a context that says 'running' but does not advance is dead (seen on iOS after recording)
  if (ac.state !== 'running' || ac.currentTime <= t0) { try { s.stop(); } catch (e) {} throw new Error('context stalled'); }
  return new Promise(r => { s.onended = r; setTimeout(r, b.duration * 1000 + 500); });
}
async function viaElement(blob) {
  const el = sharedEl(); const u = URL.createObjectURL(blob);
  try { el.muted = false; el.src = u; el.currentTime = 0; await withTimeout(el.play(), 3000, 'el.play');
    await new Promise(r => { el.onended = r; el.onerror = r; setTimeout(r, 15000); }); }
  finally { setTimeout(() => URL.revokeObjectURL(u), 20000); }
}
function viaSpeech(text) {
  return new Promise((res, rej) => {
    try { if (!window.speechSynthesis || !text) return rej(new Error('no tts'));
      const v = speechSynthesis.getVoices().find(x => x.lang && x.lang.toLowerCase().startsWith(C.speech.slice(0, 2).toLowerCase()));
      const u = new SpeechSynthesisUtterance(unstress(text)); u.lang = C.speech; if (v) u.voice = v; u.rate = .9;
      u.onend = res; u.onerror = rej; speechSynthesis.cancel(); speechSynthesis.speak(u); setTimeout(res, 8000); } catch (e) { rej(e); }
  });
}
let playSeq = 0;
async function playFile(f, text, mime) {
  if (!f && !text) return; const my = ++playSeq; stopAll(); hideReplay();
  let ab = null;
  try { if (f) ab = typeof f === 'string' ? await getBytes(f) : await f.arrayBuffer(); } catch (e) { console.warn('audio fetch', f, e); }
  if (my !== playSeq) return; // a newer tap won
  if (ab) {
    try { return await viaWebAudio(ab, f); } catch (e) { console.warn('webaudio', e.message); }
    if (my !== playSeq) return;
    try { return await viaElement(new Blob([ab], { type: mime || (typeof f === 'string' ? 'audio/mpeg' : f.type || 'audio/mp4') })); } catch (e) { console.warn('element', e.message); }
    if (my !== playSeq) return;
  }
  if (text) { try { return await viaSpeech(text); } catch (e) { console.warn('speech', e && e.message); } }
  if (my === playSeq) showReplay(() => playFile(f, text, mime));
}
function showReplay(fn) {
  hideReplay(); const b = document.createElement('button'); b.id = 'replay'; b.className = 'replay'; b.textContent = '🔊 ' + (S.lang === 'de' ? 'Tippen zum Abspielen' : 'Tap to play');
  b.onclick = () => { b.remove(); fn(); }; document.body.appendChild(b); setTimeout(() => b.remove(), 8000);
}
function hideReplay() { const b = document.getElementById('replay'); if (b) b.remove(); }
const audioOf = (it, slow, male) => { const a = D.audio[it.lt]; if (!a) return null; return male && a.m ? a.m : slow && a.s ? a.s : a.n; };
const say = (it, slow, male) => playFile(audioOf(it, slow, male), it.lt);
function beep(kind) {
  if (!S.sounds) return; const ac = ctx(); if (!ac) return;
  const seq = kind === 'ok' ? [[660, 0], [880, .09]] : kind === 'combo' ? [[660, 0], [880, .07], [1100, .14], [1320, .21]] : kind === 'done' ? [[523, 0], [659, .12], [784, .24], [1046, .36]] : [[220, 0], [180, .12]];
  seq.forEach(([f, d]) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = kind === 'bad' ? 'sawtooth' : 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, ac.currentTime + d); g.gain.exponentialRampToValueAtTime(kind === 'bad' ? .08 : .18, ac.currentTime + d + .015);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + d + .16); o.connect(g); g.connect(ac.destination); o.start(ac.currentTime + d); o.stop(ac.currentTime + d + .18); });
  if (navigator.vibrate) try { navigator.vibrate(kind === 'bad' ? [60, 40, 60] : kind === 'combo' ? [20, 30, 20, 30, 40] : 15); } catch (e) {}
}

/* ---------- text matching ---------- */
const base = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
const norm = s => s.toLowerCase().replace(/[.,!?¿¡…–—\-:;"„“‚‘'«»()]/g, ' ').replace(/\s+/g, ' ').trim();
function lev(a, b) { const m = a.length, n = b.length; const d = Array.from({ length: m + 1 }, (_, i) => [i]); for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n]; }
function checkTyped(input, target) {
  const a = norm(unstress(input)), b = norm(unstress(target)); // stress marks are a reading aid, never required when typing
  if (!a) return { ok: false };
  if (a === b) return { ok: true };
  if (base(a) === base(b)) { const miss = new Set(); const A = [...a], B = [...b]; B.forEach((ch, i) => { if (A[i] !== ch) miss.add(ch); }); return { ok: true, almost: [...miss].join(', ') }; }
  if (b.length >= 6 && lev(base(a), base(b)) <= 1) return { ok: true, typo: true };
  return { ok: false };
}

/* ---------- offline download ---------- */
const CORE = 'labas-core-' + D.version, AUD = 'labas-audio-v1';
const offEl = () => $('#offline');
let repaintOffline;
async function ensureOffline() {
  const el = offEl();
  if (!('caches' in window)) {
    repaintOffline = () => { el.textContent = 'Offline: ' + (location.protocol === 'https:' ? 'n/a' : tr('nur über https', 'requires HTTPS')); };
    return repaintOffline();
  }
  const list = D.assets; let done = 0, failed = 0; const total = list.length;
  const paint = () => {
    if (done === total && !failed) { el.className = 'offline ok'; el.innerHTML = `<span id="offok">${t('offReady')} (${total}/${total} ${t('files')})</span>`; }
    else if (failed && done + failed === total) { el.className = 'offline err'; el.innerHTML = `<span>${t('offErr')} (${done}/${total})</span><button id="offretry">${t('retry')}</button>`; $('#offretry').onclick = ensureOffline; }
    else { el.className = 'offline'; el.innerHTML = `<span>${t('offLoading')} ${done}/${total}</span><span class="bar"><i style="width:${(done / total * 100).toFixed(1)}%"></i></span>`; }
  };
  repaintOffline = paint;
  paint();
  const core = await caches.open(CORE), aud = await caches.open(AUD);
  const have = new Set([...(await core.keys()), ...(await aud.keys())].map(r => r.url.split('?')[0]));
  const todo = list.filter(p => { if (have.has(new URL(p, location.href).href)) { done++; return false; } return true; });
  paint();
  const list2 = todo; let i = 0;
  async function worker() {
    while (i < list2.length) {
      const p = list2[i++]; const c = p.startsWith('audio/') ? aud : core; const url = new URL(p, location.href).href;
      try {
        if (!(await c.match(url, { ignoreSearch: true }))) {
          const r = await fetch(url, { cache: 'no-cache', credentials: 'same-origin' });
          if (!r.ok || r.redirected) throw new Error('HTTP ' + r.status);
          await c.put(url, r);
        }
        done++;
      } catch (e) { failed++; console.warn('cache fail', p, e); }
      if ((done + failed) % 7 === 0 || done + failed === total) paint();
    }
  }
  await Promise.all([1, 2, 3, 4, 5, 6].map(worker));
  paint();
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
}

/* ---------- shell ---------- */
const app = $('#app');
function topbar() {
  tickHearts();
  $('#st-streak').textContent = streakNow();
  $('#st-hearts').textContent = S.hearts.n;
  $('#st-xp').textContent = S.xp;
  $('#langbtn').textContent = (S.lang === 'de' ? 'DE' : 'EN') + ' → ' + C.code;
  document.querySelectorAll('.tabs [data-tab]').forEach(b => { b.classList.toggle('on', b.dataset.tab === S.tab); b.querySelector('span').textContent = t(b.dataset.tab); });
}
function render() {
  $('#trk')?.pause();
  if (document.documentElement.lang !== S.lang) {
    document.documentElement.lang = S.lang;
    repaintOffline?.();
  }
  topbar();
  const m = $('#main'); m.innerHTML = '';
  if (S.tab === 'plan' && !P) S.tab = 'path';
  ({ path: viewPath, plan: viewPlan, practice: viewPractice, phrases: viewPhrases, me: viewMe })[S.tab](m);
}
function setTab(tab) { S.tab = tab; save(); render(); window.scrollTo(0, 0); }

/* path map */
function moveBanners(m) {
  const de = S.lang === 'de';
  if (C.moved && !location.href.startsWith(C.moved)) { // old address: point to the fixed one and carry progress over
    const short = C.moved.replace(/^https?:\/\//, '').replace(/\/$/, '');
    const b = h(`<div class="card move" id="moved"><div style="font-weight:800">📦 ${de ? 'Neue feste Adresse' : 'New permanent address'}: <a href="${C.moved}" target="_blank" rel="noopener">${short}</a></div>
      <ol class="muted">${de ? '<li>„Code kopieren“ tippen (dein Fortschritt).</li><li>„Neue Adresse öffnen“ → in Safari Teilen → „Zum Home-Bildschirm“.</li><li>Neue App öffnen → Profil → Fortschritt sichern → „Einfügen“.</li>'
        : '<li>Tap “Copy code” (your progress).</li><li>“Open new address” → in Safari Share → “Add to Home Screen”.</li><li>Open the new app → Profile → Back up progress → “Paste”.</li>'}</ol>
      <div class="row"><button class="btn" id="mvcopy">${de ? 'Code kopieren' : 'Copy code'}</button><a class="btn ghost" id="mvopen" href="${C.moved}" target="_blank" rel="noopener">${de ? 'Neue Adresse öffnen' : 'Open new address'}</a></div></div>`);
    b.querySelector('#mvcopy').onclick = copyCode; m.appendChild(b);
  } else if (C.importHint && !S.importSeen && !S.xp && !Object.keys(S.units).length) { // fresh install at the new address
    const b = h(`<div class="card move" id="importhint"><div style="font-weight:800">📦 ${de ? 'Fortschritt von der alten Adresse übernehmen?' : 'Bring your progress from the old address?'}</div>
      <p class="muted">${de ? 'In der alten App „Code kopieren“ tippen, dann hier einfügen.' : 'Tap “Copy code” in the old app, then paste it here.'}</p>
      <div class="row"><button class="btn" id="imp">${de ? 'Code einfügen' : 'Paste code'}</button><button class="btn ghost" id="impx">${de ? 'Neu starten' : 'Start fresh'}</button></div></div>`);
    b.querySelector('#imp').onclick = () => importCode();
    b.querySelector('#impx').onclick = () => { S.importSeen = true; save(); render(); };
    m.appendChild(b);
  }
}
function viewPath(m) {
  moveBanners(m);
  if (P) planBanner(m);
  const wrap = h('<div class="path"></div>'); let curSet = false;
  const offs = [0, 46, 70, 46, 0, -46, -70, -46];
  UNITS.forEach((u, i) => {
    const us = uState(u.id), open = unlocked(i);
    if (u.gate && !(UNITS[i - 1] || {}).gate) wrap.appendChild(h(`<div class="section">💬 ${S.lang === 'de' ? C.section_de : C.section_en}</div>`));
    const ban = h(`<div class="unitbanner ${open ? '' : 'locked'}"><div style="font-size:26px">${u.icon}</div><div><div class="t">${t('unit')} ${i + 1}: ${esc(L(u, 'title'))}</div><div class="s">${u.level ? `<span class="lvl">${u.level}</span> ` : ''}${esc(u.title_lt)} · ${u.items.length}${us.c ? ' · ' + '👑'.repeat(Math.min(us.c, 3)) : ''}</div></div></div>`);
    ban.onclick = () => openUnit(i); wrap.appendChild(ban);
    for (let k = 0; k < LESSONS_PER_UNIT; k++) {
      const done = us.c > 0 || us.l > k; const isCur = open && !curSet && !done;
      if (isCur) curSet = true;
      const n = h(`<button class="node ${!open ? 'locked' : done ? 'done' : ''} ${isCur ? 'current' : ''}" style="transform:translateX(${offs[(i * 3 + k) % 8]}px)" aria-label="${esc(L(u, 'title'))} ${k + 1}">${done ? '⭐' : open ? (k === 2 ? '🏆' : u.icon) : '🔒'}${us.c && k === 2 ? `<span class="crown">👑${us.c}</span>` : ''}</button>`);
      n.onclick = () => open ? startLesson(i, k) : openUnit(i);
      wrap.appendChild(n);
    }
  });
  m.appendChild(wrap);
  const cur = m.querySelector('.node.current'); if (cur && !viewPath.scrolled && !m.querySelector('.card.move') && !(m.querySelector('.p30ban') && !dayDone(30))) /* the 30-day entry stays on screen while the plan runs */ { viewPath.scrolled = true; setTimeout(() => cur.scrollIntoView({ block: 'center' }), 50); }
}
function sheet(inner) {
  const bg = h('<div class="sheet-bg"><div class="sheet"></div></div>'); bg.firstChild.appendChild(inner);
  bg.onclick = e => { if (e.target === bg) bg.remove(); }; document.body.appendChild(bg); return bg;
}
function vocRow(it) {
  const a = D.audio[it.lt] || {};
  const r = h(`<div class="voc"><div class="w"><div class="lt" lang="${C.tl}">${esc(it.lt)}</div>${it.pron ? `<div class="pron">[${esc(localized(it, 'pron') || it.pron)}]</div>` : ''}<div class="gl">${esc(gl(it))}</div>${it['note_' + S.lang] ? `<div class="nt">${esc(it['note_' + S.lang])}</div>` : ''}</div>
    <button class="spk" aria-label="play">🔊</button>${a.s ? '<button class="spk slow" aria-label="slow">🐢</button>' : ''}${a.m ? '<button class="spk male" aria-label="male voice">♂</button>' : ''}</div>`);
  r.querySelector('.spk').onclick = () => say(it); if (a.s) r.querySelector('.spk.slow').onclick = () => say(it, true); if (a.m) r.querySelector('.spk.male').onclick = () => say(it, false, true);
  return r;
}
function openUnit(i) {
  const u = UNITS[i], us = uState(u.id), open = unlocked(i);
  const box = h(`<div><h2>${u.icon} ${esc(L(u, 'title'))}</h2><div class="sub">${esc(u.title_lt)} · ${t('lesson')} ${Math.min(us.l + 1, 3)} ${t('of')} 3 · 👑 ${us.c}</div>
    <div class="tip"><b>💡 ${t('tip')}</b>${esc(L(u, 'tip'))}</div>
    ${open ? `<button class="btn" id="go">${t('start')}</button>` : `<div class="card muted">🔒 ${t('locked')}</div>`}
    <h2 style="margin-top:20px">${t('vocab')}</h2><div class="card" id="vl"></div></div>`);
  u.items.forEach(it => box.querySelector('#vl').appendChild(vocRow(it)));
  const bg = sheet(box);
  if (open) box.querySelector('#go').onclick = () => { bg.remove(); startLesson(i, Math.min(us.l, 2)); };
}

/* practice tab */
function viewPractice(m) {
  const due = dueIds().length, seen = Object.keys(S.srs).length;
  m.appendChild(h(`<div><h2>${t('practice')}</h2>
    <div class="card"><div style="font-weight:800;font-size:18px">🃏 ${t('review')} <span class="pill">${due} ${t('due')}</span></div><p class="muted">${t('reviewT')}</p><button class="btn blue" id="rv">${t('review')}</button></div>
    <div class="card"><div style="font-weight:800;font-size:18px">✈️ ${t('sprint')}</div><p class="muted">${t('sprintT')}</p><button class="btn yellow" id="sp">${t('sprint')}</button></div>
    <div class="card"><div style="font-weight:800;font-size:18px">❤️ ${S.hearts.n}/${MAX_HEARTS}</div><p class="muted">${S.hearts.n < MAX_HEARTS ? t('noHeartsT') : t('heartsFull')}</p></div>
    <p class="muted center">${seen} ${t('learned')}</p></div>`));
  $('#rv').onclick = () => startReview(); $('#sp').onclick = () => startSprint();
}
/* phrasebook */
function viewPhrases(m) {
  const box = h(`<div><h2>${t('phrases')}</h2><input class="search" id="q" placeholder="${t('search')}" autocomplete="off"><div id="pl"></div></div>`);
  m.appendChild(box);
  const draw = () => {
    const q = base(norm($('#q').value)); const pl = $('#pl'); pl.innerHTML = '';
    UNITS.forEach(u => {
      const its = u.items.filter(it => !q || base(norm(it.lt + ' ' + it.de + ' ' + it.en)).includes(q)); if (!its.length) return;
      const c = h(`<div class="card"><div style="font-weight:800;margin-bottom:4px">${u.icon} ${esc(L(u, 'title'))}</div></div>`); its.forEach(it => c.appendChild(vocRow(it))); pl.appendChild(c);
    });
  };
  $('#q').oninput = draw; draw();
}
/* profile */
function viewMe(m) {
  const crowns = Object.values(S.units).reduce((a, u) => a + (u.c || 0), 0);
  const box = h(`<div><h2>${t('me')}</h2>
   <div class="kpis"><div class="kpi k1"><div class="h">🔥 ${t('streak')}</div><div class="v">${streakNow()}</div></div><div class="kpi k2"><div class="h">⚡ ${t('totalXp')}</div><div class="v">${S.xp}</div></div><div class="kpi k3"><div class="h">👑 ${t('crowns')}</div><div class="v">${crowns}</div></div></div>
   <div class="card">
    <div class="toggle"><span>${tr('Deutsch → ' + C.name_de, 'English → ' + C.name_en)}</span><button class="langbtn" id="lg">${S.lang.toUpperCase()}</button></div>
    <div class="toggle"><span>${t('speakOn')}</span><button class="sw ${S.speak ? 'on' : ''}" id="t1" aria-label="speak"></button></div>
    <div class="toggle"><span>${t('sounds')}</span><button class="sw ${S.sounds ? 'on' : ''}" id="t2" aria-label="sounds"></button></div>
    <div class="toggle"><span>${t('unlockAll')}</span><button class="sw ${S.unlockAll ? 'on' : ''}" id="t3" aria-label="unlock"></button></div>
   </div>
   <p class="muted">${t('install')}</p><p class="muted">${t('about')} · v${D.version}</p>
   <div class="card"><div style="font-weight:800">💾 ${S.lang === 'de' ? 'Fortschritt sichern' : 'Back up progress'}</div><p class="muted">${S.lang === 'de' ? 'Falls sich die Adresse der App ändert: hier kopieren, in der neuen App einfügen.' : 'If the app address ever changes: copy here, paste in the new app.'}</p>
    <div class="row"><button class="btn ghost" id="bk1">${S.lang === 'de' ? 'Kopieren' : 'Copy'}</button><button class="btn ghost" id="bk2">${S.lang === 'de' ? 'Einfügen' : 'Paste'}</button></div></div>
   <button class="linkbtn" id="rs" style="color:var(--red)">${t('reset')}</button></div>`);
  m.appendChild(box);
  $('#lg').onclick = () => { S.lang = S.lang === 'de' ? 'en' : 'de'; save(); render(); };
  $('#t1').onclick = () => { S.speak = !S.speak; save(); render(); };
  $('#t2').onclick = () => { S.sounds = !S.sounds; save(); render(); };
  $('#t3').onclick = () => { S.unlockAll = !S.unlockAll; save(); render(); };
  $('#bk1').onclick = copyCode;
  $('#bk2').onclick = () => importCode();
  $('#rs').onclick = () => { if (confirm(t('resetQ'))) { const l = S.lang; S = fresh(); S.lang = l; save(); render(); } };
}

/* ---------- exercise builders ---------- */
const words = s => s.replace(/[.,!?¿¡…–—:;]/g, ' ').split(/\s+/).filter(Boolean);
function distract(it, pool, n, key) {
  const v = x => key === 'lt' ? x.lt : gl(x);
  const seen = new Set([norm(v(it))]); const out = [];
  /* p30: never mix in unmarked course sentences */
  for (const x of shuffle(pool).concat(shuffle(it.unit === 'p30' ? P.items : Object.values(ITEMS)))) { const k = norm(v(x)); if (!seen.has(k)) { seen.add(k); out.push(x); } if (out.length >= n) break; }
  return out;
}
function makeEx(type, it, pool) {
  if (type === 'match') { const set = [it].concat(distract(it, pool, 4, 'lt')); return { type, items: set }; }
  if (type === 'tiles') {
    const w = words(it.lt); const others = shuffle(pool.filter(x => x !== it).flatMap(x => words(x.lt))).filter(x => !w.map(base).includes(base(x)));
    const extra = [...new Set(others)].slice(0, Math.max(2, Math.min(4, 7 - w.length)));
    return { type, it, tiles: shuffle(w.concat(extra)) };
  }
  if (type === 'listen') return { type, it, opts: shuffle([it].concat(distract(it, pool, 3, 'gl'))) };
  if (type === 'pick') return { type, it, opts: shuffle([it].concat(distract(it, pool, 3, 'lt'))) };
  return { type, it };
}
function buildLesson(ui, k) {
  const u = typeof ui === 'object' ? ui : UNITS[ui]; const n = u.items.length; const per = Math.ceil(n / LESSONS_PER_UNIT);
  let focus = u.items.slice(k * per, (k + 1) * per); if (!focus.length) focus = u.items.slice();
  if (k === 2) focus = shuffle(u.items).slice(0, Math.max(focus.length, 8)); // final lesson: whole unit
  const pool = u.items;
  let multi = shuffle(focus.filter(x => words(x.lt).length >= 2)).concat(shuffle(pool.filter(x => words(x.lt).length >= 2)));
  if (!multi.length) multi = shuffle((UNITS.find(x => x.id === C.survival) || UNITS[0]).items.filter(x => words(x.lt).length >= 2));
  const plan = ['listen', 'pick', 'match', 'tiles', 'type', 'speak', 'listen', 'pick', 'tiles', 'type', 'pick', 'listen'];
  let q = shuffle(focus), qi = 0; const nextIt = () => q[qi++ % q.length];
  const ex = [];
  plan.forEach((ty, idx) => {
    if (ty === 'speak' && !S.speak) ty = 'pick';
    if (ty === 'tiles') { const it = multi[idx % Math.max(1, multi.length)]; ex.push(it ? makeEx('tiles', it, pool) : makeEx('pick', nextIt(), pool)); return; }
    if (ty === 'speak') { const it = multi[0] || nextIt(); ex.push(makeEx('speak', it, pool)); return; }
    ex.push(makeEx(ty, nextIt(), pool));
  });
  // keep first exercise easy, rest lightly shuffled but match stays early
  const first = ex.shift(); return [first].concat(shuffle(ex.slice(0, 5))).concat(shuffle(ex.slice(5)));
}

/* ---------- lesson runner ---------- */
let LS = null;
function startLesson(ui, k, plan) {
  tickHearts();
  if (S.hearts.n <= 0 && !plan) return noHearts();
  ctx();
  LS = { mode: 'lesson', ui, k, ex: plan && plan.ex ? plan.ex : buildLesson(ui, k), i: 0, ok: 0, bad: 0, combo: 0, best: 0, xp: 0, t0: Date.now(), total: 0, plan };
  LS.total = LS.ex.length; openLessonUI(); showEx();
}
function startSprint() {
  ctx();
  let ids = Object.keys(S.srs).filter(id => ITEMS[id]); let pool = ids.map(id => ITEMS[id]);
  if (pool.length < 12) pool = UNITS.filter((u, i) => unlocked(i)).flatMap(u => u.items);
  const types = ['listen', 'pick', 'tiles', 'type', 'match', 'pick', 'listen'];
  const gen = () => { const it = pool[Math.random() * pool.length | 0]; let ty = types[Math.random() * types.length | 0];
    if (ty === 'tiles' && words(it.lt).length < 2) ty = 'pick'; const up = unitItems(it); return makeEx(ty, it, up); };
  LS = { mode: 'sprint', gen, ex: [gen()], i: 0, ok: 0, bad: 0, combo: 0, best: 0, xp: 0, t0: Date.now(), end: Date.now() + 5 * 60 * 1000, total: 0 };
  openLessonUI(); showEx();
  LS.timer = setInterval(() => { if (!LS) return; const left = Math.max(0, LS.end - Date.now()); const el = $('#lprog'); if (el) el.innerHTML = `<span class="timer">⏱ ${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}</span>`; if (!left && !LS.answered) finish(); }, 250);
}
function openLessonUI() {
  const el = h(`<div class="lesson" id="lesson"><div class="lt-top"><button class="x" id="lx" aria-label="close">✕</button><div class="prog" id="lprog"><i style="width:0"></i></div><div class="stat heart" id="lh">❤️ ${S.hearts.n}</div></div><div class="body" id="lb"></div><div class="foot" id="lf"></div></div>`);
  document.body.appendChild(el); document.body.style.overflow = 'hidden';
  if (LS.mode === 'sprint') { $('#lh').textContent = '✈️'; const pg = $('#lprog'); pg.style.height = 'auto'; pg.style.background = 'none'; pg.style.textAlign = 'center'; pg.style.fontSize = '20px'; }
  $('#lx').onclick = () => {
    // Closing on the last answer skips the Continue button that normally calls finish().
    if (LS.mode === 'lesson' && LS.plan && LS.answered && LS.i === LS.ex.length - 1 && !$('#summary')) finish();
    if (LS.mode !== 'lesson' || LS.answered && LS.i >= LS.ex.length - 1 || confirm(t('quit'))) closeLesson();
  };
}
function closeLesson() { leaveEx(); if (LS && LS.timer) clearInterval(LS.timer); LS = null; const el = $('#lesson'); if (el) el.remove(); document.body.style.overflow = ''; render(); }
function setProg() { if (LS.mode === 'sprint') return; const p = $('#lprog i'); if (p) p.style.width = (LS.i / LS.ex.length * 100) + '%'; const hh = $('#lh'); if (hh) hh.textContent = '❤️ ' + S.hearts.n; }
function footCheck(enabled, onCheck, extra) {
  const f = $('#lf'); f.className = 'foot'; f.innerHTML = `<div>${extra || ''}<button class="btn" id="chk" ${enabled ? '' : 'disabled'}>${t('check')}</button></div>`;
  $('#chk').onclick = onCheck; return $('#chk');
}
function leaveEx() { if (LS && LS.onLeave) { const f = LS.onLeave; LS.onLeave = null; try { f(); } catch (e) {} } stopAll(); }
function showEx() {
  leaveEx(); setProg(); LS.answered = false;
  const ex = LS.ex[LS.i]; const b = $('#lb'); b.innerHTML = ''; b.scrollTop = 0;
  ({ listen: exListen, pick: exPick, tiles: exTiles, type: exType, match: exMatch, speak: exSpeak })[ex.type](ex, b);
  b.dataset.type = ex.type;
}
function result(ok, it, extraMsg, opts = {}) {
  LS.answered = true;
  if (ok) { LS.ok++; LS.combo++; LS.best = Math.max(LS.best, LS.combo); LS.xp += 1 + (LS.combo >= 5 ? 1 : 0);
    if ([3, 5, 10, 15, 20].includes(LS.combo)) { beep('combo'); const c = h(`<div class="combo">🔥 Combo ×${LS.combo}</div>`); document.body.appendChild(c); setTimeout(() => c.remove(), 950); } else beep('ok'); }
  else { LS.bad++; LS.combo = 0; beep('bad'); if (LS.mode === 'lesson' && !opts.noHeart && !LS.plan) { loseHeart(); } if (LS.mode === 'lesson' && !opts.noRequeue) LS.ex.push(makeEx(LS.ex[LS.i].type === 'match' ? 'pick' : LS.ex[LS.i].type, it, unitItems(it))); }
  if (it && !opts.noSrs) { srsSeen(it.id); if (!ok) srsGrade(it.id, 1); }
  save(); setProg();
  const f = $('#lf'); f.className = 'foot ' + (ok ? 'good' : 'bad');
  const sol = !ok && it ? `<div class="fbs">${t('solution')} <b>${esc(it.lt)}</b> – ${esc(gl(it))}</div>` : (extraMsg ? '' : (it ? `<div class="fbs">${esc(it.lt)} – ${esc(gl(it))}</div>` : ''));
  f.innerHTML = `<div><div class="fb">${ok ? '✓ ' + t('right') : '✗ ' + t('wrong')}${it ? ' <button class="spk mini" id="rp" aria-label="replay">🔊</button>' : ''}</div>${extraMsg ? `<div class="fbs">${extraMsg}</div>` : ''}${sol}<button class="btn ${ok ? '' : 'red'}" id="nx">${t('next')}</button></div>`;
  $('#nx').onclick = advance; const rp = $('#rp'); if (rp) rp.onclick = () => say(it);
  if (it && LS.ex[LS.i].type !== 'listen') say(it);
}
function advance() {
  if (LS.mode === 'lesson' && S.hearts.n <= 0 && !LS.plan) { closeLesson(); return noHearts(); }
  LS.i++;
  if (LS.mode === 'sprint') { if (Date.now() >= LS.end) return finish(); LS.ex.push(LS.gen()); return showEx(); }
  if (LS.i >= LS.ex.length) return finish();
  showEx();
}
function noHearts() {
  const box = h(`<div class="center"><div style="font-size:64px">💔</div><h2>${t('noHearts')}</h2><p class="muted">${t('noHeartsT')}</p><button class="btn blue" id="nhr">${t('review')}</button><button class="btn ghost" id="nhc">OK</button></div>`);
  const bg = sheet(box); box.querySelector('#nhr').onclick = () => { bg.remove(); startReview(); }; box.querySelector('#nhc').onclick = () => bg.remove();
}
function finish() {
  if (LS.timer) clearInterval(LS.timer);
  const mode = LS.mode, acc = Math.round(LS.ok / Math.max(1, LS.ok + LS.bad) * 100);
  let gained = LS.xp;
  if (mode === 'lesson') {
    gained += 10 + (LS.bad === 0 ? 5 : 0);
    if (LS.plan) planMark(LS.plan.d, LS.plan.block);
    else { const u = UNITS[LS.ui], us = uState(u.id);
    if (LS.k >= us.l) us.l = LS.k + 1;
    if (us.l >= LESSONS_PER_UNIT) { us.c = Math.min(5, (us.c || 0) + 1); us.l = 0; } }
    LS.ex.forEach(e => { const its = e.items || [e.it]; its.forEach(it => { srsSeen(it.id); if (!S.srs[it.id].r) srsGrade(it.id, 4); }); });
  }
  S.xp += gained; bumpStreak(); save(); beep('done');
  const mins = Math.max(1, Math.round((Date.now() - LS.t0) / 60000));
  const b = $('#lb'); $('#lf').className = 'foot';
  b.innerHTML = `<div class="sum" id="summary"><div class="medal">${mode === 'sprint' ? '✈️' : acc >= 90 ? '🏆' : acc >= 70 ? '🎉' : '💪'}</div><h1>${mode === 'sprint' ? t('sprintDone') : t('done')}</h1>
    <div class="kpis"><div class="kpi k1"><div class="h">${t('xp')}</div><div class="v">+${gained}</div></div><div class="kpi k2"><div class="h">${t('acc')}</div><div class="v">${acc}%</div></div><div class="kpi k3"><div class="h">${t('combo')}</div><div class="v">🔥${LS.best}</div></div></div>
    <p class="muted">${LS.ok} ${t('correct')} · ${mins} min · 🔥 ${streakNow()} ${t('streak')}</p></div>`;
  $('#lf').innerHTML = `<div><button class="btn" id="fin">${t('cont')}</button></div>`; $('#fin').onclick = closeLesson;
  const p = $('#lprog i'); if (p) p.style.width = '100%';
  LS.answered = true;
}

/* exercises */
function exListen(ex, b) {
  const it = ex.it; let sel = null;
  b.appendChild(h(`<div><div class="kind">🎧 ${t('k_listen')}</div><div class="listen"><button class="bigspk" id="pl1">🔊</button><button class="spk slow" id="pl2">🐢</button></div><div class="opts"></div></div>`));
  $('#pl1').onclick = () => say(it); $('#pl2').onclick = () => { const a = D.audio[it.lt]; if (a && a.s) say(it, true); else say(it); };
  const os = b.querySelector('.opts');
  const chk = footCheck(false, () => { if (LS.answered) return; const ok = sel === it; os.querySelectorAll('.opt').forEach(o => { if (o._it === it) o.classList.add('right'); else if (o._it === sel) o.classList.add('wrong'); }); result(ok, it); });
  ex.opts.forEach(o => { const btn = h(`<button class="opt">${esc(gl(o))}</button>`); btn._it = o; btn.onclick = () => { if (LS.answered) return; sel = o; os.querySelectorAll('.opt').forEach(x => x.classList.toggle('sel', x === btn)); chk.disabled = false; }; os.appendChild(btn); });
  setTimeout(() => say(it), 250);
}
function exPick(ex, b) {
  const it = ex.it; let sel = null;
  b.appendChild(h(`<div><div class="kind">🧩 ${t('k_pick')}</div><div class="q">„${esc(gl(it))}“</div><div class="opts"></div></div>`));
  const os = b.querySelector('.opts');
  const chk = footCheck(false, () => { if (LS.answered) return; const ok = sel === it; os.querySelectorAll('.opt').forEach(o => { if (o._it === it) o.classList.add('right'); else if (o._it === sel) o.classList.add('wrong'); }); result(ok, it); });
  ex.opts.forEach(o => { const btn = h(`<button class="opt" lang="${C.tl}">${esc(o.lt)}</button>`); btn._it = o; btn.onclick = () => { if (LS.answered) return; sel = o; say(o); os.querySelectorAll('.opt').forEach(x => x.classList.toggle('sel', x === btn)); chk.disabled = false; }; os.appendChild(btn); });
}
function exTiles(ex, b) {
  const it = ex.it; const ans = [];
  b.appendChild(h(`<div><div class="kind">🧱 ${t('k_tiles')}</div><div class="prompt"><button class="spk" id="tp">🔊</button><div class="bubble">${esc(gl(it))}</div></div><div class="answer" id="ans"></div><div class="bank" id="bank"></div></div>`));
  $('#tp').onclick = () => say(it);
  const bank = $('#bank'), ansEl = $('#ans');
  const chk = footCheck(false, () => { if (LS.answered) return; const got = ans.map(a => a.w).join(' '); const ok = base(norm(got)) === base(norm(words(it.lt).join(' '))); result(ok, it); });
  const redraw = () => { ansEl.innerHTML = ''; ans.forEach((a, idx) => { const tl = h(`<button class="tile" lang="${C.tl}">${esc(a.w)}</button>`); tl.onclick = () => { if (LS.answered) return; ans.splice(idx, 1); a.el.classList.remove('used'); redraw(); }; ansEl.appendChild(tl); }); chk.disabled = !ans.length; };
  ex.tiles.forEach(w => { const tl = h(`<button class="tile" lang="${C.tl}">${esc(w)}</button>`); tl.onclick = () => { if (LS.answered || tl.classList.contains('used')) return; tl.classList.add('used'); ans.push({ w, el: tl }); redraw(); }; bank.appendChild(tl); });
}
function exType(ex, b) {
  const it = ex.it;
  b.appendChild(h(`<div><div class="kind">⌨️ ${t('k_type')}</div><div class="q">„${esc(gl(it))}“</div><textarea class="type" id="ta" lang="${C.tl}" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="…"></textarea>
    <div class="dia">${C.dia.split(' ').map(c => `<button data-c="${c}">${c}</button>`).join('')}</div></div>`));
  const ta = $('#ta');
  b.querySelectorAll('.dia button').forEach(x => x.onclick = e => { e.preventDefault(); const s = ta.selectionStart ?? ta.value.length; ta.value = ta.value.slice(0, s) + x.dataset.c + ta.value.slice(ta.selectionEnd ?? s); ta.focus(); ta.setSelectionRange(s + 1, s + 1); chk.disabled = !ta.value.trim(); });
  const chk = footCheck(false, () => { if (LS.answered) return; const r = checkTyped(ta.value, it.lt); ta.blur();
    if (r.ok && r.almost) result(true, it, `${t('almost')}<b>${esc(r.almost)}</b> → <b>${esc(it.lt)}</b>`);
    else if (r.ok && r.typo) result(true, it, `${t('typo')} <b>${esc(it.lt)}</b>`);
    else result(r.ok, it); });
  ta.oninput = () => chk.disabled = !ta.value.trim();
}
function exMatch(ex, b) {
  b.appendChild(h(`<div><div class="kind">🔗 ${t('k_match')}</div><div class="pairs"><div class="col" id="cl"></div><div class="col" id="cr"></div></div></div>`));
  let selL = null, selR = null, left = ex.items.length, errs = 0;
  const f = $('#lf'); f.className = 'foot'; f.innerHTML = `<div><button class="btn" disabled>${t('check')}</button></div>`;
  const tryPair = () => {
    if (!selL || !selR) return;
    if (selL._it === selR._it) { [selL, selR].forEach(x => { x.classList.remove('sel'); x.classList.add('ok'); }); left--; beep('ok'); selL = selR = null;
      if (!left) { LS.answered = false; const ok = errs === 0; ex.items.forEach(it => srsSeen(it.id)); result(true, null, ok ? '5/5 ✓' : `${5 - Math.min(errs, 5)}/5`, { noSrs: true }); } }
    else { const a = selL, c = selR; [a, c].forEach(x => { x.classList.remove('sel'); x.classList.add('no'); }); errs++; LS.combo = 0; beep('bad'); setTimeout(() => [a, c].forEach(x => x.classList.remove('no')), 400); selL = selR = null; }
  };
  shuffle(ex.items).forEach(it => { const x = h(`<button class="pair" lang="${C.tl}">${esc(it.lt)}</button>`); x._it = it; x.onclick = () => { selL && selL.classList.remove('sel'); selL = x; x.classList.add('sel'); say(it); tryPair(); }; $('#cl').appendChild(x); });
  shuffle(ex.items).forEach(it => { const x = h(`<button class="pair">${esc(gl(it))}</button>`); x._it = it; x.onclick = () => { selR && selR.classList.remove('sel'); selR = x; x.classList.add('sel'); tryPair(); }; $('#cr').appendChild(x); });
}
/* Speak & compare. iOS hang causes fixed (25.11.): getUserMedia could never resolve (busy flag stuck forever), onstop could
   never fire (button stuck on ⏹), the mic stream stayed open between takes (keeps iOS in play-and-record, which kills or
   reroutes the AudioContext -> "Native" stayed silent). Now: one fresh stream per take, released right after it, timeouts on
   every step, a watchdog that finalises a take whose onstop never comes, and the skip button is always there. */
function pickMime() {
  if (!window.MediaRecorder || !MediaRecorder.isTypeSupported) return '';
  return ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/aac'].find(m => { try { return MediaRecorder.isTypeSupported(m); } catch (e) { return false; } }) || '';
}
function exSpeak(ex, b) {
  const it = ex.it; let rec = null, chunks = [], take = null, stream = null, state = 'idle', timers = [], gen = 0;
  const canRec = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
  b.appendChild(h(`<div><div class="kind">🎙️ ${t('k_speak')}</div><div class="prompt"><button class="spk" id="sp1">🔊</button>${(D.audio[it.lt] || {}).s ? '<button class="spk slow" id="sp2">🐢</button>' : ''}<div class="bubble" lang="${C.tl}">${esc(it.lt)}</div></div>
   <div class="muted" style="margin:-8px 0 12px">${esc(gl(it))}</div>
   <div class="rec">${canRec ? `<button class="recbtn" id="rb">🎙️</button><div class="muted" id="rs">${t('tapRec')}</div>` : `<div class="card muted">${t('micNo')}</div>`}
   <div class="cmp hide" id="cmp"><button id="pm">${t('mine')}</button><button id="pn">${t('native')}</button></div></div></div>`));
  $('#sp1').onclick = () => say(it); const s2 = $('#sp2'); if (s2) s2.onclick = () => say(it, true);
  const f = $('#lf'); f.className = 'foot';
  const alive = () => LS && document.body.contains(b) && !LS.answered;
  const status = txt => { const el = $('#rs'); if (el) el.textContent = txt; };
  const btn = (on) => { const rb = $('#rb'); if (!rb) return; rb.classList.toggle('on', on); rb.textContent = on ? '⏹' : '🎙️'; };
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
  const release = () => { clearTimers(); if (stream) { try { stream.getTracks().forEach(x => x.stop()); } catch (e) {} } stream = null; setSession('playback'); };
  const cleanup = () => { gen++; try { rec && rec.state !== 'inactive' && rec.stop(); } catch (e) {} rec = null; release(); state = 'idle';
    document.removeEventListener('visibilitychange', onHide); };
  const onHide = () => { if (document.visibilityState === 'hidden' && state === 'rec') stopRec(); };
  document.addEventListener('visibilitychange', onHide); LS.onLeave = cleanup;
  const rate = () => { f.innerHTML = `<div><div class="row"><button class="btn ghost" id="ag">${t('again')}</button><button class="btn" id="gd">${t('good')}</button></div><button class="linkbtn" id="sk">${t('skipSpeak')}</button></div>`;
    $('#ag').onclick = () => { $('#cmp').classList.add('hide'); status(t('tapRec')); say(it); skipFoot(); };
    $('#gd').onclick = () => { cleanup(); srsSeen(it.id); result(true, it, '🎙️ 👍', { noSrs: true }); };
    $('#sk').onclick = skip; };
  const skip = () => { cleanup(); LS.answered = true; advanceSkip(); };
  const skipFoot = () => { f.innerHTML = `<div>${canRec ? '' : `<button class="btn" id="gd2" style="margin-bottom:12px">${t('good')}</button>`}<button class="linkbtn" id="sk">${t('skipSpeak')}</button></div>`;
    $('#sk').onclick = skip;
    const g2 = $('#gd2'); if (g2) g2.onclick = () => { cleanup(); srsSeen(it.id); result(true, it, '🔊 👍', { noSrs: true }); }; };
  const advanceSkip = () => { LS.i++; if (LS.i >= LS.ex.length) return finish(); showEx(); };
  const fail = (msg) => { release(); rec = null; state = 'idle'; btn(false); status(msg || (S.lang === 'de' ? 'Aufnahme hat nicht geklappt – tippe nochmal aufs Mikro.' : 'Recording failed – tap the mic again.')); };
  const finalize = (myGen) => {
    if (myGen !== gen || state !== 'stopping') return; state = 'idle'; const mime = (rec && rec.mimeType) || pickMime() || 'audio/mp4'; rec = null;
    release(); btn(false);
    if (!alive()) return;
    if (!chunks.length) return fail();
    take = new Blob(chunks, { type: mime });
    status(''); $('#cmp').classList.remove('hide'); rate();
    setTimeout(() => { if (alive()) playFile(take, null, mime); }, 150); // give iOS a moment to leave play-and-record
  };
  const stopRec = () => {
    if (state !== 'rec') return; state = 'stopping'; btn(false); status('…'); const myGen = gen;
    try { rec.requestData && rec.state === 'recording' && rec.requestData(); } catch (e) {}
    try { rec.stop(); } catch (e) {}
    timers.push(setTimeout(() => finalize(myGen), 1500)); // watchdog: onstop never fired
  };
  skipFoot(); setTimeout(() => { if (alive()) say(it); }, 250);
  if (canRec) $('#rb').onclick = async () => {
    if (state === 'rec') return stopRec();
    if (state !== 'idle' || !alive()) return;
    state = 'starting'; stopAll(); const myGen = ++gen; status('…');
    try {
      setSession('play-and-record');
      const st = await withTimeout(navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }), 10000, 'mic');
      if (myGen !== gen || !alive()) { st.getTracks().forEach(x => x.stop()); setSession('playback'); return; }
      stream = st; chunks = [];
      const mime = pickMime(); rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onstop = () => finalize(myGen);
      rec.onerror = () => { if (myGen === gen) fail(); };
      rec.start(250); state = 'rec'; btn(true); status(t('stop'));
      timers.push(setTimeout(() => { if (myGen === gen && state === 'rec') stopRec(); }, 8000));
    } catch (e) {
      console.warn('mic', e);
      if (myGen === gen) fail(e && /timeout/.test(e.message) ? (S.lang === 'de' ? 'Mikrofon antwortet nicht – nochmal tippen oder überspringen.' : 'Microphone not responding – tap again or skip.') : t('micNo'));
    }
  };
  $('#pm').onclick = () => { if (take) playFile(take, null, take.type); };
  $('#pn').onclick = () => say(it);
}

/* ---------- review (flashcards, SM-2 light) ---------- */
function startReview(extra, only) {
  ctx();
  const ok = only || (() => true);
  let ids = dueIds().filter(ok);
  if (!ids.length) {
    const seen = Object.keys(S.srs).filter(id => ITEMS[id] && ok(id));
    if (!seen.length) { const box = h(`<div class="center"><div style="font-size:54px">🃏</div><p>${t('nothingYet')}</p><button class="btn" id="ok">OK</button></div>`); const bg = sheet(box); box.querySelector('#ok').onclick = () => bg.remove(); return; }
    if (!extra) { const box = h(`<div class="center"><div style="font-size:54px">✅</div><p>${t('noDue')}</p><button class="btn blue" id="ex">${t('extra')}</button></div>`); const bg = sheet(box); box.querySelector('#ex').onclick = () => { bg.remove(); startReview(true, only); }; return; }
    ids = pick(seen, 10);
  }
  ids = shuffle(ids).slice(0, 15);
  LS = { mode: 'review', ids, i: 0, ok: 0, bad: 0, combo: 0, best: 0, xp: 0, t0: Date.now(), total: ids.length, plan: only && only.plan };
  openLessonUI(); $('#lh').textContent = '🃏'; showCard();
}
function showCard() {
  const p = $('#lprog i'); if (p) p.style.width = (LS.i / LS.total * 100) + '%';
  if (LS.i >= LS.ids.length) { refillHearts(); LS.xp = LS.ok; LS.mode = 'review'; const b = $('#lb'); if (LS.plan) planMark(LS.plan.d, 'cards');
    S.xp += LS.ok; bumpStreak(); save(); beep('done');
    b.innerHTML = `<div class="sum"><div class="medal">🃏</div><h1>${t('cardsDone')}</h1><p>${t('heartsRefilled')}</p><div class="kpis"><div class="kpi k1"><div class="h">${t('xp')}</div><div class="v">+${LS.ok}</div></div><div class="kpi k2"><div class="h">✓</div><div class="v">${LS.ok}</div></div><div class="kpi k3"><div class="h">🔁</div><div class="v">${LS.bad}</div></div></div></div>`;
    $('#lf').className = 'foot'; $('#lf').innerHTML = `<div><button class="btn" id="fin">${t('cont')}</button></div>`; $('#fin').onclick = closeLesson; return; }
  const it = ITEMS[LS.ids[LS.i]]; const b = $('#lb');
  b.innerHTML = `<div class="kind">🃏 ${t('k_flash')} · ${LS.i + 1}/${LS.total}</div><div class="flash" id="fl"><div class="fc"><div class="face"><div class="big" lang="${C.tl}">${esc(it.lt)}</div><div style="margin-top:14px"><button class="spk" id="fs">🔊</button></div></div><div class="face back"><div class="big">${esc(gl(it))}</div><div class="muted" style="margin-top:8px" lang="${C.tl}">${esc(it.lt)}</div>${it.pron ? `<div class="pron">[${esc(localized(it, 'pron') || it.pron)}]</div>` : ''}</div></div></div>`;
  const male = LS.i % 2 === 1 && !!(D.audio[it.lt] || {}).m; // alternate Ona / Leonas where both exist
  $('#fs').onclick = e => { e.stopPropagation(); say(it, false, male); };
  say(it, false, male);
  const f = $('#lf'); f.className = 'foot'; f.innerHTML = `<div><button class="btn blue" id="flp">${t('flip')}</button></div>`;
  const flip = () => { $('#fl').classList.add('flip'); f.innerHTML = `<div class="grade"><button class="g0" data-q="1">${t('g0')}</button><button class="g3" data-q="3">${t('g3')}</button><button class="g4" data-q="4">${t('g4')}</button><button class="g5" data-q="5">${t('g5')}</button></div>`;
    f.querySelectorAll('[data-q]').forEach(x => x.onclick = () => { const q = +x.dataset.q; srsGrade(it.id, q); if (q >= 3) { LS.ok++; beep('ok'); } else { LS.bad++; beep('bad'); } save(); LS.i++; showCard(); }); };
  $('#flp').onclick = flip; $('#fl').onclick = flip;
}

/* ---------- 30-Tage-Modul ----------
   Day N = the first day not yet finished (you never skip content); the calendar only drives the nudge.
   A day is finished when Lernen + Hörkurs + Sprechen are ticked; Karten and Spickzettel are extra. */
const P30 = () => S.p30 || (S.p30 = fresh().p30);
const dkey = d => String(d);
const dayOf = d => P.days[d - 1];
const ymd = dt => dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
const levelOk = it => it.lv === 1 || it.track === 'core' || (P30().lv[it.track] || 1) >= 2;
function planItems(d) { const day = dayOf(d); return day.items.map(id => ITEMS[id]).filter(it => it && (levelOk(it) || day.plus && it.day === d)); }
const REQ = ['learn', 'listen', 'talk'];
function planBlocks(d) { const day = dayOf(d); return ['cards', 'learn', 'listen', 'talk', d >= 8 && 'read'].filter(Boolean); }
const dayDone = d => { const x = P30().days[dkey(d)]; return !!(x && REQ.every(b => x[b])); };
function planToday() { for (let d = 1; d <= 30; d++) if (!dayDone(d)) return d; return 30; }
function calDay() { const st = P30().start; if (!st) return 1; const a = new Date(st + 'T12:00:00'), b = new Date(today() + 'T12:00:00'); return Math.max(1, Math.min(30, Math.round((b - a) / 86400000) + 1)); }
function planStreak() { // consecutive calendar days with at least one finished plan day, ending today or yesterday
  const dates = new Set(Object.values(P30().days).filter(x => x.at).map(x => x.at)); let n = 0; const dt = new Date();
  if (!dates.has(ymd(dt))) dt.setDate(dt.getDate() - 1);
  while (dates.has(ymd(dt))) { n++; dt.setDate(dt.getDate() - 1); }
  return n;
}
function planMark(d, block) {
  const p = P30(); const x = p.days[dkey(d)] || (p.days[dkey(d)] = {}); const was = dayDone(d);
  x[block] = 1; if (!p.start) p.start = today();
  if (block === 'learn') planItems(d).forEach(it => { srsSeen(it.id); if (!S.srs[it.id].r) srsGrade(it.id, 4); }); // every phrase of the day goes into the cards
  if (!was && dayDone(d)) { p.view = d; x.at = today(); bumpStreak(); S.xp += 20; }
  save();
}
const fmtT = t => t.slice(0, 2) + ':' + t.slice(2);
function nudge() {
  const d = planToday(), p = P30(); let hhmm; try { hhmm = new Intl.DateTimeFormat(tr('de-DE', 'en-GB'), { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: p.tz === 'berlin' ? 'Europe/Berlin' : 'Europe/Vilnius' }).format(new Date()).replace(':', ''); } catch (e) { const n = new Date(); hhmm = String(n.getHours()).padStart(2, '0') + String(n.getMinutes()).padStart(2, '0'); }
  const doneToday = Object.values(p.days).some(x => x.at === today());
  if (P.days.every(day => dayDone(day.d))) return { cls: 'ok', txt: tr('🏆 Alle 30 Tage geschafft!', '🏆 All 30 days complete!') };
  if (doneToday) return { cls: 'ok', txt: tr(`✓ Heute erledigt – morgen Tag ${d}`, `✓ Done for today – day ${d} tomorrow`) };
  const behind = p.start ? calDay() - d : 0;
  if (behind > 0) return { cls: 'warn', txt: tr(`📅 ${behind} Tag${behind > 1 ? 'e' : ''} hinter dem Plan – heute einfach weitermachen`, `📅 ${behind} day${behind > 1 ? 's' : ''} behind – pick up where you left off`) };
  if (hhmm >= p.time) return { cls: 'warn', txt: tr(`⏰ Zeit für heute – ${planMins(d)} min`, `⏰ Time to practise – ${planMins(d)} min`) };
  return { cls: '', txt: tr(`Heute ca. ${planMins(d)} min · Erinnerung ${fmtT(p.time)}`, `About ${planMins(d)} min today · Reminder at ${fmtT(p.time)}`) };
}
const BMIN = { cards: 8, learn: 15, talk: 12, read: 5 };
const listenMin = d => Math.min(20, Math.max(10, Math.round(localized(dayOf(d), 'sec') / 60 * 2))); // track twice
const planMins = d => planBlocks(d).reduce((a, b) => a + (b === 'listen' ? listenMin(d) : BMIN[b]), 0);
function planBanner(m) {
  const d = planToday(), day = dayOf(d), n = nudge();
  const b = h(`<button class="p30ban ${n.cls}" id="p30go"><div class="p30l"><div class="p30k">${tr(`📅 30 Tage ·`, `📅 30 days ·`)} ${P.days.every(day => dayDone(day.d)) ? tr('fertig', 'complete') : tr('Heute', 'Today')}</div>
    <div class="p30t">${tr('Tag', 'Day')} ${d}: ${esc(localized(day, 'title'))}</div><div class="p30s">${n.txt}${planStreak() ? ` · 🔥 ${planStreak()}` : ''}</div></div><div class="p30a">▶</div></button>`);
  b.onclick = () => { P30().view = 0; setTab('plan'); };
  m.appendChild(b);
}
// An explicit offline build reserves prompt slots for the device voice and captions.
function devicePrompts(audio, cues) {
  const caption = h('<p class="center"></p>');
  audio.after(caption);
  let current;
  const sync = () => {
    const cue = cues.findLast(([start]) => start <= audio.currentTime);
    if (!cue || cue === current || audio.paused) return;
    current = cue;
    caption.textContent = cue[1];
    if ('speechSynthesis' in window && audio.currentTime - cue[0] < 1 && !audio.muted) {
      const prompt = new SpeechSynthesisUtterance(cue[1]);
      prompt.lang = 'en-GB';
      speechSynthesis.cancel();
      speechSynthesis.speak(prompt);
    }
  };
  audio.addEventListener('playing', sync);
  audio.addEventListener('timeupdate', sync);
  audio.addEventListener('pause', () => { if ('speechSynthesis' in window) speechSynthesis.cancel(); });
}
/* Calendar reminders start tomorrow, whenever the course is started (the static .ics files carry a fixed build date). */
function icsStart() { const d = new Date(); d.setDate(d.getDate() + 1); return d; }
async function icsDownload(href) {
  const txt = await (await fetch(href)).text(), d = icsStart();
  const ymd = '' + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
  const out = txt.replace(/(DTSTART;TZID=[^:]+:)\d{8}/, '$1' + ymd).replace(/^UID:([^@\r\n]+)@/m, 'UID:$1-' + ymd + '@');
  const url = URL.createObjectURL(new Blob([out], { type: 'text/calendar' }));
  const a = document.createElement('a'); a.href = url; a.download = href.split('/').pop(); document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
function dayHeading(day, current) {
  return tr(`Woche ${day.w} · Tag ${day.d} von 30`, `Week ${day.w} · Day ${day.d} of 30`) +
    (current ? tr(' · heute', ' · today') : '');
}
function viewPlan(m) {
  const p = P30();
  const td = planToday(), d = p.view || td, day = dayOf(d), x = p.days[dkey(d)] || {}, n = nudge();
  const box = h(`<div class="p30"><div class="p30head"><div><div class="p30k">${dayHeading(day, d === td)}</div><h2 style="margin:2px 0 0">${esc(localized(day, 'title'))}</h2></div>
     <div class="p30streak">🔥<b>${planStreak()}</b></div></div>
     <div class="p30nudge ${n.cls}">${n.txt}</div>
     <div class="p30days" id="pdays">${P.days.map(o => `<button data-d="${o.d}" class="${dayDone(o.d) ? 'done' : ''} ${o.d === d ? 'cur' : ''} ${o.d === td ? 'td' : ''}">${o.d}</button>`).join('')}</div>
     ${day.tip ? `<div class="tip"><b>${tr(`💡 Tipp`, `💡 Tip`)}</b>${esc(localized(day, 'tip'))}</div>` : ''}
     <div id="pblocks"></div>
     <div class="card"><div style="font-weight:800">${tr(`⭐ Ausbaustufen`, `⭐ Practice levels`)}</div><p class="muted" style="margin:4px 0 8px">${tr(`Plus-Sätze kommen in Lektion und Karten, sobald du die Stufe hochstellst.`, `Choose Plus to add more phrases to lessons and flashcards.`)}</p>
       ${['kind', 'erw', 'alltag'].map(k => `<div class="toggle"><span>${localized(P, 'tracks')[k]}</span><span class="seg" data-k="${k}"><button data-v="1" class="${(p.lv[k] || 1) === 1 ? 'on' : ''}">${tr(`Basis`, `Basic`)}</button><button data-v="2" class="${p.lv[k] === 2 ? 'on' : ''}">Plus</button></span></div>`).join('')}</div>
     <div class="card" id="remind"><div style="font-weight:800">${tr(`⏰ Tägliche Erinnerung`, `⏰ Daily reminder`)}</div>
       <p class="muted" style="margin:4px 0 8px">${tr(`iPhone-Web-Apps dürfen ohne Server keine Benachrichtigungen planen. Deshalb: ein Kalendertermin, 30 Tage lang, mit Alarm und Link zu „Heute“.`, `Add a daily calendar event for 30 days with an alarm and a link to today’s practice.`)}</p>
       <div class="row" style="margin-bottom:12px"><select id="rtime" class="search" style="margin:0">${P.times.map(t => `<option value="${t}" ${t === p.time ? 'selected' : ''}>${fmtT(t)}</option>`).join('')}</select>
       <select id="rtz" class="search" style="margin:0"><option value="vilnius" ${p.tz === 'vilnius' ? 'selected' : ''}>${tr(`Zeit Vilnius`, `Vilnius time`)}</option><option value="berlin" ${p.tz === 'berlin' ? 'selected' : ''}>${tr(`Zeit Deutschland`, `Berlin time`)}</option></select></div>
       <a class="btn blue" id="ics" href="ics/labas-${tr('30tage', '30days')}-${p.tz}-${p.time}.ics" target="_blank" rel="noopener" style="display:flex;align-items:center;justify-content:center;text-decoration:none">${tr(`📆 In Kalender übernehmen`, `📆 Add to calendar`)}</a>
       <p class="muted" style="margin:10px 0 0">${tr(`Ab ${icsStart().getDate()}.${icsStart().getMonth() + 1}. 30 Tage lang täglich um ${fmtT(p.time)} (${p.tz === 'vilnius' ? 'Vilnius' : 'Deutschland'}). Im Kalender „Alle hinzufügen“ tippen. Der Link im Termin öffnet Safari – zum Üben dann die Labas!-App vom Home-Bildschirm öffnen, dort liegt dein Fortschritt. Neue Uhrzeit? Erst den alten Termin im Kalender löschen.`, `Daily at ${fmtT(p.time)} (${p.tz === 'vilnius' ? 'Vilnius' : 'Berlin'}) for 30 days starting ${icsStart().toLocaleDateString('en-GB', {dateStyle:'long'})}. Import the event into your calendar. Practise in the same app or browser to keep your progress. Delete the old event before changing the time.`)}</p></div>
     <a class="btn ghost" href="${tr('spick.html', 'spick-en.html')}" id="spick" style="display:flex;align-items:center;justify-content:center;text-decoration:none">${tr(`📄 Spickzettel (druckbar)`, `📄 Printable practice sheet`)}</a></div>`);
  m.appendChild(box);
  box.querySelectorAll('#pdays button').forEach(b => b.onclick = () => { P30().view = +b.dataset.d === td ? 0 : +b.dataset.d; save(); render(); });
  box.querySelectorAll('.seg').forEach(sg => sg.querySelectorAll('button').forEach(b => b.onclick = () => { P30().lv[sg.dataset.k] = +b.dataset.v; save(); render(); }));
  const upd = () => { p.time = $('#rtime').value; p.tz = $('#rtz').value; save(); render(); };
  $('#rtime').onchange = upd; $('#rtz').onchange = upd;
  $('#ics').onclick = e => { e.preventDefault(); icsDownload($('#ics').getAttribute('href')).catch(() => { location.href = $('#ics').getAttribute('href'); }); };
  const pb = $('#pblocks'), items = planItems(d);
  const blk = (id, icon, title, sub, body) => { const c = h(`<div class="card pblk ${x[id] ? 'done' : ''}" data-b="${id}"><div class="pbh"><span class="pbi">${x[id] ? '✅' : icon}</span><div style="flex:1"><div style="font-weight:800">${title}</div><div class="muted">${sub}</div></div></div></div>`); if (body) c.appendChild(body); pb.appendChild(c); return c; };
  if (planBlocks(d).includes('cards')) {
    const due = dueIds().filter(id => id.startsWith('p30-') && levelOk(ITEMS[id])).length;
    const b = h(`<div><button class="btn blue" id="pcards">${tr(`🃏 Karten (${due} fällig)`, `🃏 Flashcards (${due} due)`)}</button></div>`);
    blk('cards', '🃏', tr('Karten wiederholen', 'Review flashcards'), `${BMIN.cards} min · Spaced Repetition`, b);
    b.querySelector('#pcards').onclick = () => { const f = id => id.startsWith('p30-') && levelOk(ITEMS[id]); f.plan = { d }; startReview(false, f); };
  }
  { const b = h(`<div><div class="card plist" id="plist" style="margin:8px 0 12px"></div><button class="btn" id="plearn">${t('start')}</button></div>`);
    items.forEach(it => b.querySelector('#plist').appendChild(vocRow(it)));
    blk('learn', '📚', tr('Neu lernen', 'Learn new phrases'), `${BMIN.learn} min · ${items.length} ${tr(`Sätze, anhören, dann Lektion`, `phrases · Listen first, then start the lesson`)}`, b);
    b.querySelector('#plearn').onclick = () => startLesson({ id: 'p30', items: items.length >= 4 ? items : items.concat(planItems(Math.max(1, d - 1))), slow: true }, 2, { d, block: 'learn' }); }
  { const b = h(`<div><audio id="trk" controls preload="none" src="audio/${localized(day, 'track')}"></audio><p class="muted" style="margin:6px 0 0">${tr(`Deutsch → Pause (du sprichst) → Litauisch (Ona, dann Leonas). Läuft auch bei gesperrtem Bildschirm. Ideal: 2× hören.`, `English → pause for your answer → Lithuanian (Ona, then Leonas). Listen twice, even with your screen locked.`)}</p></div>`);
    blk('listen', '🎧', tr('Hörkurs', 'Listening practice'), `${Math.round(localized(day, 'sec') / 60)} ${tr(`min Track · 2× hören`, `min track · listen twice`)} ≈ ${listenMin(d)} min`, b);
    const a = b.querySelector('#trk');
    if (S.lang === 'en' && day.cues_en?.length) {
      b.querySelector('p').textContent = 'Read the English cues or listen with your device’s English voice. Answer in the pause, then repeat after Ona and Leonas. Keep this screen open.';
      devicePrompts(a, day.cues_en);
    }
    a.onplay = () => { stopAll(); setSession('playback'); try { if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: `${tr('Tag', 'Day')} ${d}: ${localized(day, 'title')}`, artist: tr('Labas! 30 Tage', 'Labas! 30 days'), album: tr('Hörkurs Litauisch', 'Lithuanian listening practice'), artwork: [{ src: 'icon-512.png', sizes: '512x512', type: 'image/png' }] }); } catch (e) {} };
    const chk = () => {
      if (!(a.ended || a.duration && a.currentTime / a.duration > .85) || P30().days[dkey(d)]?.listen) return;
      planMark(d, 'listen');
      if (!a.isConnected) return;
      // Refresh all indicators while keeping the playing element and its position.
      const card = a.closest('.pblk');
      card.classList.add('done');
      card.querySelector('.pbi').textContent = '✅';
      if (dayDone(d)) {
        const next = planToday(), status = nudge();
        box.querySelector('.p30head .p30k').textContent = dayHeading(day, next === d);
        box.querySelector('[data-d="' + d + '"]').classList.add('done');
        box.querySelectorAll('#pdays button').forEach(btn => btn.classList.toggle('td', +btn.dataset.d === next));
        box.querySelector('.p30nudge').className = 'p30nudge ' + status.cls;
        box.querySelector('.p30nudge').textContent = status.txt;
        box.querySelector('.p30streak b').textContent = planStreak();
        box.querySelector('#pblocks > p').textContent += tr(' · ✅ Tag geschafft', ' · ✅ Day complete');
        topbar();
      }
    };
    a.ontimeupdate = chk; a.onended = chk; }
  { const tk = day.talk || { type: 'shadow' }; let sub, label;
    if (tk.type === 'shadow') { sub = tr('Nachsprechen mit Aufnahme & Vergleich', 'Repeat, record and compare'); label = tr('🎙️ Nachsprechen', '🎙️ Repeat aloud'); }
    else if (tk.type === 'scaffold') { sub = tr('Gesprächsgerüst: du stellst die Fragen', 'Guided conversation – you ask the questions'); label = tr('💬 Gespräch üben', '💬 Practise conversation'); }
    else if (tk.type === 'roleplay') { sub = tr('Rollenspiel: ', 'Role play – ') + localized(P.roleplays[tk.id], 'title'); label = tr('🎭 Rollenspiel starten', '🎭 Start role play'); }
    else { sub = tr('3 Minuten am Stück, mit Reparatur-Sätzen', 'Speak for three minutes using phrases to get unstuck'); label = tr('⏱️ 3-Minuten-Gespräch', '⏱️ Three-minute conversation'); }
    const b = h(`<div>${tk.type === 'scaffold' ? '<div class="card dlg" id="dlg" style="margin:8px 0 12px"></div>' : ''}<button class="btn yellow" id="ptalk">${label}</button></div>`);
    blk('talk', '🗣️', tr('Sprechen', 'Speaking'), `${BMIN.talk} min · ${sub}`, b);
    if (tk.type === 'scaffold') dialogLines(tk).forEach(([w, it]) => b.querySelector('#dlg').appendChild(dlgRow(w, it)));
    b.querySelector('#ptalk').onclick = () => {
      if (tk.type === 'shadow') { const its = items.slice(0, 12); startLesson({ id: 'p30', items: its }, 0, { d, block: 'talk', ex: its.map(it => ({ type: 'speak', it })) }); }
      else startDialog(d, tk); }; }
  if (planBlocks(d).includes('read')) {
    const b = h(`<div class="row"><a class="btn ghost" href="${tr('spick.html', 'spick-en.html')}" style="display:flex;align-items:center;justify-content:center;text-decoration:none">${tr(`📄 Öffnen`, `📄 Open`)}</a><button class="btn ghost" id="pread">${tr(`✓ Gelesen`, `✓ Finished reading`)}</button></div>`);
    blk('read', '📄', tr('Spickzettel laut lesen', 'Read the practice sheet aloud'), `${BMIN.read} min · ${tr(`beide Gespräche einmal laut`, `Read both conversations aloud once`)}`, b);
    b.querySelector('#pread').onclick = () => { planMark(d, 'read'); render(); }; }
  pb.appendChild(h(`<p class="muted center">${tr(`Heute zusammen ca.`, `Total for today · about`)} ${planMins(d)} min${dayDone(d) ? tr(' · ✅ Tag geschafft', ' · ✅ Day complete') : ''}</p>`));
}
function dialogLines(tk) {
  const ids = tk.id === 'both' ? ['kind', 'erw'] : tk.id === 'alltag' ? Object.keys(P.roleplays) : [tk.id];
  return ids.flatMap(i => (P.scaffolds[i] || P.roleplays[i]).lines).map(([w, id]) => [w, ITEMS[id]]).filter(([, it]) => it && levelOk(it));
}
function dlgRow(w, it) {
  const r = h(`<div class="bub ${w === 'M' ? 'me' : 'them'}"><div class="who">${w === 'M' ? tr('Du', 'You') : tr('Gegenüber', 'Partner')}</div><div class="lt" lang="${C.tl}">${esc(it.lt)}</div><div class="pron">[${esc(localized(it, 'pron') || it.pron)}]</div><div class="gl">${esc(gl(it))}</div><button class="spk mini" aria-label="play">🔊</button></div>`);
  r.querySelector('.spk').onclick = () => say(it, false, w !== 'M'); return r;
}
/* role-play / scaffold / 3-minute drill: the partner speaks (Leonas), you get the translated cue, answer out loud, then reveal */
function startDialog(d, tk) {
  ctx(); const lines = dialogLines(tk); const drill = tk.type === 'drill';
  LS = { mode: 'dialog', i: 0, ok: 0, bad: 0, combo: 0, best: 0, xp: 0, t0: Date.now(), total: lines.length, ex: [], d, drill, end: drill ? Date.now() + 3 * 60 * 1000 : 0 };
  openLessonUI(); $('#lh').textContent = drill ? '⏱️' : '🎭';
  const body = $('#lb'), foot = $('#lf'); body.innerHTML = `<div class="kind">${drill ? tr('⏱️ 3-Minuten-Gespräch', '⏱️ Three-minute conversation') : '🎭 ' + (P.roleplays[tk.id] ? localized(P.roleplays[tk.id], 'title') : tr('Gespräch', 'Conversation'))}</div>${drill ? tr('<p class="muted">Sprich frei weiter, auch über das Gerüst hinaus. Wenn es hakt: „Dar kartą, prašau“ · „Lėčiau, prašau“ · „Kaip pasakyti …?“ – oder 🆘 tippen.</p>', '<p class="muted">Keep talking in your own words. If you get stuck, try “Dar kartą, prašau”, “Lėčiau, prašau” or “Kaip pasakyti …?” Or tap 🆘.</p>') : ''}<div id="chat"></div>`;
  const chat = $('#chat');
  if (drill) { const pg = $('#lprog'); pg.style.height = 'auto'; pg.style.background = 'none'; pg.style.textAlign = 'center'; pg.style.fontSize = '20px';
    LS.timer = setInterval(() => { if (!LS) return; const left = Math.max(0, LS.end - Date.now()); const el = $('#lprog'); if (el) el.innerHTML = `<span class="timer">⏱ ${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}</span>`; if (!left && !LS.over) done(); }, 250); }
  const add = (w, it) => { const r = dlgRow(w, it); chat.appendChild(r); r.scrollIntoView({ block: 'end', behavior: 'smooth' }); };
  const done = () => { LS.over = true; if (LS.timer) clearInterval(LS.timer); planMark(d, 'talk'); S.xp += 10; save(); beep('done');
    chat.appendChild(h(`<div class="sum" id="summary"><div class="medal">${drill ? '⏱️' : '🎭'}</div><h1>${drill ? tr('3 Minuten geschafft!', 'Three minutes complete!') : tr('Gespräch geschafft!', 'Conversation complete!')}</h1><p class="muted">${LS.ok} ${tr(`Antworten ·`, `answers ·`)} ${Math.max(1, Math.round((Date.now() - LS.t0) / 60000))} min</p></div>`));
    $('#summary').scrollIntoView({ block: 'end' });
    foot.className = 'foot'; foot.innerHTML = `<div><button class="btn" id="fin">${t('cont')}</button></div>`; $('#fin').onclick = closeLesson; LS.answered = true; };
  const step = () => {
    if (!LS || LS.over) return;
    if (LS.i >= lines.length) { if (drill) LS.i = 0; else return done(); }
    const [w, it] = lines[LS.i++]; setProg2();
    if (w !== 'M') { add('P', it); say(it, false, true);
      foot.className = 'foot'; foot.innerHTML = `<div><div class="row"><button class="btn ghost" id="dag">🔁 ${S.lang === 'de' ? 'Nochmal' : 'Again'}</button><button class="btn" id="dnx">${t('next')}</button></div><button class="linkbtn" id="drep">${tr(`🆘 Reparieren: „Dar kartą, prašau“`, `🆘 Ask to repeat – “Dar kartą, prašau”`)}</button></div>`;
      $('#dag').onclick = () => say(it, true); $('#dnx').onclick = step; $('#drep').onclick = () => { const r = P.items.find(x => x.id === 'p30-darkartaprasau'); if (r) { add('M', r); say(r); } setTimeout(() => say(it, true), 1800); };
    } else {
      foot.className = 'foot'; foot.innerHTML = `<div><div class="cue">${tr(`🗣️ Du sagst:`, `🗣️ You say:`)} <b>${esc(gl(it))}</b></div><button class="btn yellow" id="dsol">${S.lang === 'de' ? 'Gesagt – Lösung zeigen' : 'Said it – show answer'}</button></div>`;
      $('#dsol').onclick = () => { add('M', it); say(it); LS.ok++; foot.innerHTML = `<div><button class="btn" id="dnx">${t('next')}</button></div>`; $('#dnx').onclick = step; };
    }
  };
  const setProg2 = () => { if (drill) return; const p = $('#lprog i'); if (p) p.style.width = (LS.i / lines.length * 100) + '%'; };
  step();
}

/* ---------- boot ---------- */
function boot() {
  app.innerHTML = `<header class="top"><div class="toprow"><div class="brand"><span class="flag ${C.flag}"><i></i><i></i><i></i></span>${C.brand}</div>
     <span class="stat fire">🔥<span id="st-streak">0</span></span><span class="stat heart">❤️<span id="st-hearts">5</span></span><span class="stat xp">⚡<span id="st-xp">0</span></span>
     <button class="langbtn" id="langbtn">DE → LT</button></div><div class="subrow"><div class="offline" id="offline">…</div>${C.courses.length > 1 ? `<div class="course" id="course">${C.courses.map(c => `<a href="${c.href}" data-code="${c.code}" class="${c.code === C.code ? 'on' : ''}">${{ LT: '🇱🇹', ES: '🇪🇸' }[c.code] || ''} ${c.code}</a>`).join('')}</div>` : ''}</div></header>
     <main id="main"></main>
     <nav class="tabs"><div class="in">${[['path', '🗺️']].concat(P ? [['plan', '📅']] : [], [['practice', '🏋️'], ['phrases', '📖'], ['me', '👤']]).map(([k, i]) => `<button data-tab="${k}"><b>${i}</b><span></span></button>`).join('')}</div></nav>`;
  document.querySelectorAll('.tabs [data-tab]').forEach(b => b.onclick = () => setTab(b.dataset.tab));
  $('#langbtn').onclick = () => { S.lang = S.lang === 'de' ? 'en' : 'de'; save(); render(); };
  if (requestedLang === S.lang) save();
  try { localStorage.setItem('labas.course', C.code); } catch (e) {}
  document.querySelectorAll('#course a').forEach(a => a.onclick = () => { try { localStorage.setItem('labas.course', a.dataset.code); } catch (e) {} });
  if (P && /^#(heute|today|30)/.test(location.hash)) { S.tab = 'plan'; S.p30.view = 0; save(); }
  render();
  setInterval(topbar, 30000);
  try { if ('serviceWorker' in navigator) navigator.serviceWorker.register(C.sw, { scope: C.scope }).then(reg => {
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
    }).catch(e => console.warn('sw', e));
    let hadCtrl = !!navigator.serviceWorker.controller, reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadCtrl) { hadCtrl = true; return; }
      const go = () => { if (!reloaded && !LS) { reloaded = true; location.reload(); } };
      if (!LS) go(); else { const iv = setInterval(() => { if (!LS) { clearInterval(iv); go(); } }, 2000); }
    }); } catch (e) { console.warn('sw blocked', e); }
  ensureOffline().catch(e => { const el = offEl(); el.className = 'offline err'; el.textContent = 'Offline: ' + e.message; });
}
window.LABAS = { state: () => S, ITEMS, checkTyped, refillHearts, showEx, get LS() { return LS; }, planToday: () => P && planToday(), D, say };
boot();
})();
