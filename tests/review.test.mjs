// Opens each page in a phone-sized browser with a stand-in for the claude.ai runtime.
// Run: npm install && npx playwright install chromium && npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGES, T0, dnum, open, sharedCode } from './helpers.mjs';

const stats = {
  patterns: {
    'aux-essere': { label: 'Auxiliary essere', category: 'Auxiliaries', count: 3, errors: 3, unnatural: 0, first: T0, last: T0, examples: [
      { said: 'ho andato', fix: 'sono andato', ctx: 'Sabato ho andato al mare.', why: 'Andare takes essere.', at: T0 },
      { said: 'senza correzione', fix: '', ctx: '', why: '', at: T0 }] }
  },
  gaps: {
    cavatappi: { word: 'il cavatappi', meaning: 'corkscrew', example: 'Mi passi il cavatappi?', count: 1, used: 0, first: T0, last: T0, examples: [{ said: 'la cosa per aprire il vino', ctx: 'Dov’è la cosa per aprire il vino?', at: T0 }] },
    vuoto: { word: 'vuoto', meaning: '', example: '', count: 0, used: 0, first: T0, last: T0, examples: [] }
  },
  totals: { turns: 1, words: 20, errors: 1, unnatural: 0 }, days: {}
};
const lessons = { active: null, items: [{ id: 'L1', at: T0, title: 'Al mercato', topic: 'market', context: '', gloss: '', used: {}, firstQ: { q: '', gloss: '' },
  vocab: Array.from({ length: 12 }, (_, i) => ({ id: 'v' + i, term: 'parola' + i, meaning: 'meaning ' + i, example: 'Frase ' + i + '.' })),
  structures: [{ id: 's1', name: '<img src=x onerror=window.pwned=1>', explain: 'x', examples: ['Esempio.'] }] }] };
const TOTAL = 1 + 1 + 12 + 1; // the mistake without a fix and the empty word make no card

const seed = page => ({ ['stats-' + page.lang]: stats, ['lessons-' + page.lang]: lessons });
const saved = (p, page) => p.evaluate(k => JSON.parse(localStorage.getItem(k)), page.key + 'review-' + page.lang);
async function answer(p, grade){ await p.click('#rvShow'); await p.click(`[data-grade="${grade}"]`); }

for (const page of PAGES){
  test(`${page.name}: empty state leads back to the conversation`, async () => {
    const p = await open(page);
    assert.equal(await p.isHidden('#rvBadge'), true);
    await p.click('#view-review'); await p.click('#rvTalk');
    assert.equal(await p.getAttribute('body', 'data-view'), 'convo');
    assert.deepEqual(p.errors, []);
  });

  test(`${page.name}: ten new cards a day, scheduled by grade, kept after a reload`, async () => {
    const p = await open(page, { local: seed(page) });
    assert.equal(await p.textContent('#rvBadge'), '10');
    await p.click('#view-review');
    assert.match(await p.innerHTML('.rvface'), /<u>ho andato<\/u>/);
    assert.equal(await p.locator('.rvback').count(), 0);
    await p.click('#rvShow');
    assert.match(await p.innerHTML('.rvback'), /<b>sono andato<\/b>/);
    await p.click('#rvSay');
    assert.deepEqual(await p.evaluate(() => window.spoken), ['Sabato sono andato al mare.']);
    await p.click('[data-grade="good"]');
    await answer(p, 'easy');
    for (let i = 0; i < 8; i++) await answer(p, 'good');
    assert.equal(await p.locator('.rvend').count(), 1);
    const rv = await saved(p, page), due = Object.values(rv.c).map(e => e[1] - dnum(T0)).sort();
    assert.deepEqual(due, [1, 1, 1, 1, 1, 1, 1, 1, 1, 3]);
    await p.reload(); await p.waitForTimeout(100);
    assert.equal(await p.isHidden('#rvBadge'), true);
    await p.click('#view-review'); await p.click('#rvMore');
    for (let i = 0; i < TOTAL - 10; i++) await answer(p, 'good');
    assert.equal(await p.locator('#rvMore').count(), 0);
    assert.equal(Object.keys((await saved(p, page)).c).length, TOTAL);
    assert.equal(await p.evaluate(() => window.pwned), undefined);
    assert.deepEqual(p.errors, []);
  });

  test(`${page.name}: a forgotten card comes back in the round and starts over`, async () => {
    const p = await open(page, { local: seed(page) });
    await p.click('#view-review');
    const first = await p.innerHTML('.rvface');
    await answer(p, 'again');
    for (let i = 0; i < 4; i++){ assert.notEqual(await p.innerHTML('.rvface'), first); await answer(p, 'good'); }
    assert.equal(await p.innerHTML('.rvface'), first);
    await answer(p, 'good');
    const e = Object.values((await saved(p, page)).c).find(x => x[3] === 1);
    assert.deepEqual(e.slice(0, 4), [1, dnum(T0) + 1, 2, 1]);
  });

  test(`${page.name}: progress from another device is merged, the later review wins`, async () => {
    const doc = 'review-' + page.lang, a = await open(page, { local: seed(page) });
    await a.click('#view-review'); await answer(a, 'good'); await answer(a, 'good');
    const mine = await saved(a, page), [k1, k2] = Object.keys(mine.c), theirs = structuredClone(mine);
    theirs.c[k1] = [4, dnum(T0) + 16, 5, 0, T0 + 1000]; theirs.c[k2] = [0, dnum(T0), 1, 1, T0 - 1000]; theirs.days = {};
    const b = await open(page, { local: { ...seed(page), [doc]: mine }, remote: { [doc]: theirs } });
    const got = await saved(b, page);
    assert.deepEqual(got.c[k1], theirs.c[k1]); assert.deepEqual(got.c[k2], mine.c[k2]); assert.deepEqual(got.days, mine.days);
    await b.click('#view-review'); await answer(b, 'good');
    assert.equal(Object.keys((await b.evaluate(k => window.remote[k], doc)).c).length, 3);
    assert.deepEqual(b.errors, []);
  });

  test(`${page.name}: nothing runs off the side of a phone`, async () => {
    for (const width of [360, 390]){
      const p = await open(page, { local: seed(page), width });
      for (const v of page.views){
        await p.click('#view-' + v);
        const w = await p.evaluate(() => Math.max(0, ...[...document.querySelectorAll('body *')].filter(e => e.offsetParent && !e.closest('svg')).map(e => e.getBoundingClientRect().right)));
        assert.ok(w <= width + 0.5, `${v} reaches ${w}px on a ${width}px screen`);
      }
    }
  });
}

test('each language has its own review', async () => {
  const p = await open(PAGES[0], { local: seed(PAGES[0]) });
  await p.click('#view-review'); await p.click('#lang-fr');
  assert.equal(await p.locator('#rvTalk').count(), 1);
  await p.click('#lang-it');
  assert.equal(await p.locator('#rvShow').count(), 1);
});

test('Parle-moi shows the review in the chosen base language', async () => {
  const page = PAGES[2], p = await open(page, { local: { ...seed(page), settings: { from: 'es', expl: 'Spanish' } } });
  await p.click('#view-review');
  assert.match(await p.textContent('#view-review'), /Repasar/);
  assert.equal(await p.textContent('.rvcard .kind'), 'Corregir mi error · nueva');
  assert.equal(await p.textContent('#rvShow'), 'Ver respuesta');
  await p.selectOption('#from', 'en');
  assert.equal(await p.textContent('.rvcard .kind'), 'Fix my mistake · new');
  assert.equal(await p.textContent('#rvShow'), 'Show answer');
  assert.deepEqual(p.errors, []);
});

test('the review code is identical in every version', () => {
  const [first, ...others] = PAGES.map(p => sharedCode(p, '// ---------- review (spaced', '// ---------- end of review'));
  assert.ok(first.length > 1000);
  others.forEach(o => assert.equal(o, first));
});
