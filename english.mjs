// python3 -m http.server 4560 -b 127.0.0.1 -d docs
// node english.mjs  (BEFORE=1 against the old build captures the failing case)
import assert from 'node:assert/strict';
import { chromium, devices } from 'playwright';

const before = !!process.env.BEFORE;
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ ...devices['Pixel 7'], locale: 'de-DE', serviceWorkers: 'block' });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', dialog => dialog.accept());
  // Exercise the non-recording self-assessment available on phones without a mic.
  await page.addInitScript(() => { window.MediaRecorder = undefined; });
  const click = selector => page.locator(selector).click();
  const day = n => click('#pdays [data-d="' + n + '"]');
  async function shot(name) {
    await page.screenshot({path: 'shots/en-' + name + '.png', fullPage:true});
    if (!before) assert.doesNotMatch(await page.locator('body').innerText(),
      /\b(Deutsch|Litauisch|Woche|Tage?|Aussprache|Lernen|Lektion|Reparieren|Karten|Spickzettel|Profil|Gegenüber|Du sagst|Hörkurs|undefined|NaN)\b/i);
  }
  await page.goto((process.env.SITE || 'http://127.0.0.1:4560/') + 'lt/?lang=en');
  if (!before) {
    assert.equal(await page.evaluate(() => LABAS.state().lang), 'en');
    await shot('home');
    await click('.node.current');
    await page.waitForSelector('#lesson .kind');
    await shot('lesson');
    await click('#lx');
    await click('[data-tab=me]');
    await shot('profile');
    await click('[data-tab=path]');
  }
  await click('#p30go');
  if (!before) {
    await shot('day-1');
    assert.match(await page.getAttribute('#trk','src'), /tag-01-en-/);
    await click('#langbtn');
    await page.reload();
    assert.match(await page.getAttribute('#trk','src'), /tag-01-(?!en-)/);
    await click('#langbtn');
  }
  async function lesson(button) {
    await click(button);
    await page.evaluate(() => {
      const $ = sel => document.querySelector(sel);
      for (let i=0; i<40 && !$('#fin'); i++) {
        const {ex, i:index} = LABAS.LS;
        const {type,it,items} = ex[index];
        const choose = (sel,item) => [...document.querySelectorAll(sel)].find(b => b._it === item).click();
        if (type === 'match') {
          for (const item of items) { choose('#cl button',item); choose('#cr button',item); }
        } else if (type === 'speak') $('#gd2').click();
        else {
          if (type === 'type') { $('#ta').value = it.lt; $('#ta').oninput(); }
          else if (type === 'tiles') {
            for (const word of it.lt.replace(/[.,!?¿¡…–—:;]/g,' ').split(/\s+/).filter(Boolean))
              [...document.querySelectorAll('#bank .tile:not(.used)')].find(b => b.textContent === word).click();
          } else choose('.opt',it);
          $('#chk').click();
        }
        $('#nx').click();
      }
    });
    await click('#fin');
  }
  await lesson('#plearn');
  await click('#pcards');
  if (await page.locator('#ex').count()) await click('#ex');
  while (await page.locator('#flp').count()) { await click('#flp'); await click('.g4'); }
  await click('#fin');
  await lesson('#ptalk');
  // Finish listening last to check that the day indicator updates before reload.
  await page.locator('#trk').evaluate(async a => {
    a.muted = true;
    await a.play();
    a.currentTime = a.duration - 0.4;
  });
  await page.waitForSelector('[data-b=listen].done');
  await shot(before ? 'progress-before' : 'progress-after');
  assert.equal(await page.locator('#pdays .done.cur[data-d="1"]').count(),1);
  await page.reload();
  assert.equal(await page.locator('.pblk.done').count(),4);
  assert.equal(await page.evaluate(() => LABAS.planToday()),2);
  for (const n of [8,15,23]) {
    await day(n);
    await click('#pread');
    await click('#ptalk');
    if (n === 23) await page.evaluate(() => { LABAS.LS.end = Date.now(); });
    else await page.evaluate(() => {
      for (let i=0; i<120 && !document.querySelector('#fin'); i++)
        document.querySelector('#dsol, #dnx').click();
    });
    await click('#fin');
    await page.reload();
    for (const key of ['read','talk']) await page.waitForSelector('[data-b='+key+'].done');
  }
  assert.deepEqual(errors,[]);
  console.log('PASS English mobile screens and saved progress');
} finally { await browser.close(); }
