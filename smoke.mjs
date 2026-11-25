// Smoke test: headless WebKit, iPhone viewport. One course per run.
//   SITE=<site root, e.g. https://scrimi2.github.io/labas/>  COURSE=lt|es  OUT=<screenshot dir>  node smoke.mjs
//   LEGACY=<url of the old single-folder LT app>  -> only checks the "new address" banner + backup code there.
import { webkit, devices } from 'playwright';
import fs from 'node:fs';

const SITE = (process.env.SITE || 'http://127.0.0.1:4560/labas/').replace(/\/?$/, '/');
const COURSE = process.env.COURSE || 'lt';
const BASE = SITE + COURSE + '/';
const OUT = (process.env.OUT || new URL(`./shots/${COURSE}/`, import.meta.url).pathname).replace(/\/?$/, '/');
fs.mkdirSync(OUT, { recursive: true });
const CFG = { lt: { key: 'labas.v1', other: 'hola.v1', units: 30, firstGated: 20, brand: 'Labas!', code: 'LABAS1:' },
              es: { key: 'hola.v1', other: 'labas.v1', units: 24, firstGated: 14, brand: '¡Hola!', code: 'HOLA1:' } }[COURSE];
const results = [];
const check = (name, ok, info = '') => { results.push({ course: COURSE, name, ok, info }); console.log(ok ? 'PASS' : 'FAIL', name, info); };

const instrument = (opts) => `
  window.__t = { src: 0, el: 0, elSrc: [], speech: 0, rec: 0 };
  ${opts.noWebAudio ? 'window.AudioContext = undefined; window.webkitAudioContext = undefined;' : ''}
  if (window.AudioBufferSourceNode) { const s0 = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { if (this.buffer && this.buffer.length > 1) window.__t.src++; return s0.apply(this, a); }; }
  const p0 = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { if (!String(this.src).startsWith('data:')) { window.__t.el++; window.__t.elSrc.push(String(this.src).slice(0, 5)); } return p0.call(this); };
  if (window.SpeechSynthesis) { const sp = SpeechSynthesis.prototype.speak; SpeechSynthesis.prototype.speak = function (u) { window.__t.speech++; try { sp.call(this, u); } catch (e) {} }; }
  // fake microphone: oscillator -> MediaStream
  if (window.MediaDevices) MediaDevices.prototype.getUserMedia = async function () {
    window.__t.rec++; const C = window.__RealAC || window.AudioContext; const ac = new C(); const o = ac.createOscillator(); const d = ac.createMediaStreamDestination(); o.connect(d); o.start(); return d.stream; };
  ${opts.noWebAudio ? '' : 'window.__RealAC = window.AudioContext;'}
`;

async function run(opts = {}) {
  const browser = await webkit.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 13'], locale: 'de-DE', permissions: [], ...(opts.blockAudio ? { serviceWorkers: 'block' } : {}) });
  await ctx.addInitScript(instrument(opts));
  if (!opts.fresh) await ctx.addInitScript(([key, other]) => {
    // seed this course's progress (an update must keep it) and the OTHER course's progress (must not leak in)
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ lang: 'en', xp: 321, units: { alphabet: { l: 0, c: 1 }, greetings: { l: 0, c: 1 } }, streak: { n: 4, last: '' } }));
    if (!localStorage.getItem(other)) localStorage.setItem(other, JSON.stringify({ lang: 'de', xp: 999, units: {} }));
  }, [CFG.key, CFG.other]);
  if (opts.blockAudio) await ctx.route('**/audio/**', r => r.abort());
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto(opts.url || BASE);
  await page.waitForSelector('.unitbanner');
  return { browser, ctx, page, errors };
}

if (process.env.LEGACY) { // ---- old address: banner + backup code
  const { browser, page, errors } = await run({ url: process.env.LEGACY });
  await page.waitForSelector('#moved', { timeout: 10000 }).catch(() => {});
  const txt = (await page.textContent('#moved').catch(() => '')) || '';
  check('legacy: "new address" banner shown', txt.includes('scrimi2.github.io/labas/lt'), txt.slice(0, 80));
  check('legacy: progress kept (xp 321)', (await page.textContent('#st-xp')).trim() === '321');
  const code = await page.evaluate(() => { let c = ''; window.prompt = (m, v) => { c = v; return null; }; window.alert = () => {};
    try { Object.defineProperty(navigator, 'clipboard', { value: { writeText: async v => { c = v; } } }); } catch (e) {} document.querySelector('#mvcopy').click(); return new Promise(r => setTimeout(() => r(c), 300)); });
  check('legacy: "Copy code" yields LABAS1 code', code.startsWith('LABAS1:'), code.slice(0, 20) + '…');
  await page.screenshot({ path: OUT + 'legacy-banner.png' });
  check('legacy: no page errors', errors.length === 0, errors.join(' | '));
  await browser.close();
  // carry over: paste that code into a fresh install at the new address
  const nb = await webkit.launch(); const nctx = await nb.newContext({ ...devices['iPhone 13'], locale: 'de-DE' }); const np = await nctx.newPage();
  await np.goto(SITE + 'lt/'); await np.waitForSelector('#importhint');
  np.on('dialog', d => d.type() === 'prompt' ? d.accept(code) : d.accept());
  await np.screenshot({ path: OUT + 'new-import-hint.png' });
  await np.click('#imp'); await np.waitForTimeout(500);
  check('new address: pasted code restores progress (xp 321)', (await np.textContent('#st-xp')).trim() === '321');
  await nb.close();
} else {
{ // ---- main flow
  const { browser, ctx, page, errors } = await run();
  if (!process.env.SKIP_OFFLINE) {
    await page.waitForSelector('#offok', { timeout: 180000 }).catch(() => {});
    check('offline cache complete', !!(await page.$('#offok')), await page.textContent('#offline'));
    check('service worker controls the page', await page.evaluate(async () => { await navigator.serviceWorker.ready; return !!navigator.serviceWorker.controller || !!(await navigator.serviceWorker.getRegistration()); }));
  }
  check('brand ' + CFG.brand, (await page.textContent('.brand')).includes(CFG.brand));
  check('progress kept (xp 321), other course not mixed in', (await page.textContent('#st-xp')).trim() === '321');
  await page.screenshot({ path: OUT + '01-path-top.png' });
  const n = await page.$$eval('.unitbanner', els => els.length);
  check(`${CFG.units} units on the path`, n === CFG.units, String(n));
  const sec = await page.$('.section'); await sec.scrollIntoViewIfNeeded();
  await page.screenshot({ path: OUT + '02-sentence-units.png' });
  const cafeOpen = await page.$$eval('.unitbanner', (els, i) => !els[i].classList.contains('locked'), CFG.firstGated);
  check('sentence units unlocked after Greetings crown', cafeOpen);
  await page.locator('.unitbanner').nth(CFG.firstGated).click();
  await page.waitForSelector('.sheet .voc');
  await page.screenshot({ path: OUT + '03-cafe-sheet.png' });
  await page.locator('.sheet .voc .spk').first().click(); await page.waitForTimeout(700);
  let t = await page.evaluate(() => window.__t);
  check('vocab 🔊 plays via Web Audio', t.src >= 1, JSON.stringify(t));
  const s0 = t.src; await page.locator('.sheet .voc .spk.slow').first().click(); await page.waitForTimeout(700);
  check('vocab 🐢 slow audio plays', (await page.evaluate(() => window.__t.src)) > s0);
  await page.click('#go'); await page.waitForSelector('#lesson .kind');
  await page.waitForTimeout(800);
  const ex0 = await page.evaluate(() => { const L = window.LABAS.LS; return { type: L.ex[0].type, en: L.ex[0].it && L.ex[0].it.en }; });
  t = await page.evaluate(() => window.__t);
  check('first exercise auto-plays audio', ex0.type !== 'listen' || t.src >= 2, ex0.type + ' ' + JSON.stringify(t));
  await page.screenshot({ path: OUT + '04-lesson-ex1.png' });
  await page.evaluate(() => { const L = window.LABAS.LS; const it = L.ex.find(e => e.it).it; L.ex[1] = { type: 'speak', it }; });
  if (ex0.type === 'listen') { await page.locator('.opt', { hasText: ex0.en }).first().click(); await page.click('#chk'); }
  if (await page.$('#nx')) {
    check('replay button in feedback', !!(await page.$('#rp')));
    const before = (await page.evaluate(() => window.__t)).src;
    await page.click('#rp'); await page.waitForTimeout(600);
    check('replay 🔊 plays', (await page.evaluate(() => window.__t)).src > before);
    await page.screenshot({ path: OUT + '05-feedback-replay.png' });
    await page.click('#nx');
  } else {
    await page.evaluate(() => { const L = window.LABAS.LS; L.ex[0] = L.ex[1]; window.LABAS.showEx(); });
  }
  await page.waitForSelector('#rb', { timeout: 5000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: OUT + '06-speak.png' });
  await page.click('#rb', { force: true }); await page.waitForTimeout(1500);
  check('recording started (⏹ shown)', (await page.textContent('#rb')).includes('⏹'));
  await page.screenshot({ path: OUT + '07-recording.png' });
  await page.click('#rb', { force: true });
  await page.waitForSelector('#cmp:not(.hide)', { timeout: 4000 }).catch(() => {});
  check('take finished -> compare buttons', !!(await page.$('#cmp:not(.hide)')));
  check('mic button back to idle', (await page.textContent('#rb')).includes('🎙'));
  await page.waitForTimeout(800);
  const srcBefore = (await page.evaluate(() => window.__t)).src;
  await page.click('#pn'); await page.waitForTimeout(700);
  t = await page.evaluate(() => window.__t);
  check('native audio plays after recording', t.src > srcBefore, JSON.stringify(t));
  await page.click('#pm'); await page.waitForTimeout(700);
  await page.screenshot({ path: OUT + '08-compare.png' });
  await page.click('#ag'); await page.click('#rb', { force: true }); await page.waitForTimeout(800); await page.click('#rb', { force: true });
  await page.waitForSelector('#cmp:not(.hide)', { timeout: 4000 }).catch(() => {});
  check('second take works (no hang)', !!(await page.$('#cmp:not(.hide)')));
  check('fresh mic stream per take', (await page.evaluate(() => window.__t.rec)) >= 2);
  check('mic released after take', await page.evaluate(() => !document.querySelector('#rb.on')));
  await page.click('#gd'); await page.waitForSelector('#nx');
  await page.screenshot({ path: OUT + '09-after-speak.png' });
  // typing exercise: accents missing still counts, with a hint (ES: ¿ ¡ á ñ …)
  const typed = await page.evaluate(() => { const all = Object.values(window.LABAS.ITEMS); const it = all.find(x => /[áéíóúñ]/.test(x.lt) && /[¿¡]/.test(x.lt)) || all.find(x => x.lt.length > 6 && x.lt.normalize('NFD') !== x.lt);
    const plain = it.lt.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[¿¡]/g, ''); return { it: it.lt, r: window.LABAS.checkTyped(plain, it.lt) }; });
  check('typing without accents/¿¡ is accepted with a hint', typed.r.ok && !!typed.r.almost, JSON.stringify(typed));
  check('no page errors', errors.length === 0, errors.join(' | '));
  page.on('dialog', d => d.accept()); await page.click('#lx'); await page.waitForTimeout(300);
  await page.click('[data-tab="phrases"]'); await page.fill('#q', 'oat milk'); await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '10-phrases.png' });
  await page.click('[data-tab="me"]'); await page.waitForTimeout(200);
  await page.screenshot({ path: OUT + '12-profile.png', fullPage: true });
  // offline: reload with the network cut -> app shell + audio come from the cache
  if (!process.env.SKIP_OFFLINE) {
    await ctx.setOffline(true);
    await page.click('[data-tab="path"]').catch(() => {});
    await page.reload(); await page.waitForSelector('.unitbanner', { timeout: 10000 }).catch(() => {});
    check('offline reload renders the app', (await page.$$('.unitbanner')).length === CFG.units);
    await page.click('[data-tab="phrases"]'); await page.fill('#q', 'oat'); await page.waitForTimeout(200);
    const b0 = (await page.evaluate(() => window.__t)).src;
    await page.locator('.voc .spk').first().click(); await page.waitForTimeout(900);
    check('offline audio plays from cache', (await page.evaluate(() => window.__t)).src > b0);
    await page.screenshot({ path: OUT + '13-offline.png' });
    await ctx.setOffline(false);
  }
  // course switcher on the start screen
  await page.click('[data-tab="path"]');
  const other = COURSE === 'lt' ? 'ES' : 'LT';
  await page.click(`#course a[data-code="${other}"]`); await page.waitForSelector('.unitbanner');
  check(`switcher opens ${other}`, page.url().includes('/' + other.toLowerCase() + '/'), page.url());
  check(`${other} shows its own progress (xp 999)`, (await page.textContent('#st-xp')).trim() === '999');
  await browser.close();
}

{ // ---- fallback: no Web Audio -> <audio> element with blob URL
  const { browser, page, errors } = await run({ noWebAudio: true });
  await page.click('[data-tab="phrases"]'); await page.fill('#q', 'oat'); await page.waitForTimeout(200);
  await page.locator('.voc .spk').first().click(); await page.waitForTimeout(1200);
  const t = await page.evaluate(() => window.__t);
  check('fallback: <audio> element plays blob when Web Audio is missing', t.el >= 1 && t.elSrc.every(s => s === 'blob:'), JSON.stringify(t));
  check('fallback: no page errors', errors.length === 0, errors.join(' | '));
  await browser.close();
}

{ // ---- fallback: audio file unreachable -> speech synthesis or replay toast, never silent and stuck
  const { browser, page } = await run({ blockAudio: true });
  await page.click('[data-tab="phrases"]'); await page.fill('#q', 'oat'); await page.waitForTimeout(200);
  await page.locator('.voc .spk').first().click(); await page.waitForTimeout(2500);
  const t = await page.evaluate(() => window.__t);
  const toast = !!(await page.$('#replay'));
  check('fallback: speechSynthesis or replay toast when file fails', t.speech >= 1 || toast, JSON.stringify(t) + ' toast=' + toast);
  await page.screenshot({ path: OUT + '11-fallback.png' });
  await browser.close();
}
}

fs.writeFileSync(OUT + 'results.json', JSON.stringify(results, null, 1));
const failed = results.filter(r => !r.ok);
console.log(`\n${COURSE}: ${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
