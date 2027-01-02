// The exercises: a set built from the learner's own mistakes, with scripted answers from Claude.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGES, T0, dnum, open, sharedCode } from './helpers.mjs';

const DAY = 864e5;
const pat = (label, count, more = {}) => ({ label, category: 'X', count, errors: count, unnatural: 0, first: T0 - 9 * DAY, last: T0 - DAY, examples: [{ said: 'ho andato', fix: 'sono andato', ctx: '', why: 'w', at: T0 - DAY }], ...more });
const stats = (patterns, words = 500) => ({ patterns, gaps: {}, totals: { turns: 5, words, errors: 9, unnatural: 0 }, days: {} });
const seed = (page, patterns, drills, words) => ({ ['stats-' + page.lang]: stats(patterns, words), ...(drills ? { ['drills-' + page.lang]: drills } : {}) });
const item = (n, i, more = {}) => ({ n, kind: ['change', 'say', 'reply'][i % 3], ask: 'Do it', prompt: `Prompt ${n}-${i}`, answers: [`Risposta ${n}-${i}, è giusta.`, `Altra ${n}-${i}`], ...more });
const set = (pats, per) => ({ rules: Array.from({ length: pats }, (_, i) => ({ n: i + 1, rule: 'Rule ' + (i + 1), example: 'Sono andato via.' })), items: Array.from({ length: pats }, (_, p) => Array.from({ length: per }, (_, i) => item(p + 1, i))).flat() });
const bad = { ok: false, misheard: false, better: 'Risposta buona 1-1', why: 'Needs essere.' };
const ready = p => p.waitForFunction(() => !document.querySelector('#send').disabled);
const say = async (p, text) => { await p.fill('#input', text); await p.click('#send'); await ready(p); };
const stored = (p, page) => p.evaluate(k => JSON.parse(localStorage.getItem(k)), page.key + 'drills-' + page.lang);
const fits = async (p, where) => { const w = await p.evaluate(() => Math.max(...[...document.querySelectorAll('body *')].filter(e => e.offsetParent && !e.closest('svg') && !e.closest('.sr')).map(e => e.getBoundingClientRect().right))); assert.ok(w <= 360.5, `${where} reaches ${w}px`); };

for (const page of PAGES){
  test(`${page.name}: an exercise from the first sentence to the result`, async () => {
    const key = 'aux';
    const p = await open(page, { width: 360, local: seed(page, { [key]: pat('Auxiliary <img src=x onerror=window.pwned=1>', 4) }), answers: [set(1, 3), bad, { ok: true, misheard: false, better: 'Una risposta diversa.', why: '' }, { reply: '', question: 'E poi?', question_gloss: '' }] });
    await p.fill('#input', 'unsent draft');
    await p.click('#hubBtn'); await p.click('#drillsBtn'); await fits(p, 'the list');
    await p.click('#drillMix'); await p.waitForSelector('#drillNext'); await fits(p, 'the rule');
    assert.match((await p.evaluate(() => window.prompts))[0], /"ho andato" -> "sono andato"/);
    assert.equal(await p.isVisible('.composer'), false); assert.equal(await p.isVisible('.toolbar'), false);
    await p.click('#drillNext');
    assert.equal(await p.inputValue('#input'), '');
    // a known answer is right at once, whatever the punctuation and capitals, without asking Claude
    await say(p, 'RISPOSTA 1-0 è giusta'); await fits(p, 'an answer');
    assert.equal(await p.locator('.dverd.ok').count(), 1);
    assert.equal((await p.evaluate(() => window.prompts)).length, 1);
    assert.equal((await p.evaluate(() => window.spoken)).at(-1), 'RISPOSTA 1-0 è giusta');
    await p.click('#drillNext');
    // a wrong one is explained and comes back at the end
    await say(p, 'Risposta cattiva 1-1');
    assert.match(await p.textContent('.dres'), /Needs essere/);
    assert.deepEqual(await p.locator('.dres .tl b').allTextContents(), ['buona']);
    await p.click('#drillNext');
    assert.equal((await p.evaluate(() => window.spoken)).at(-1), 'Prompt 1-2'); // questions are read aloud
    await say(p, 'Una risposta diversa'); assert.equal(await p.locator('.dverd.ok').count(), 1);
    await p.click('#drillNext');
    assert.match(await p.textContent('.ditem'), /Prompt 1-1/);
    await say(p, 'risposta buona 1-1'); assert.equal(await p.locator('.dverd.ok').count(), 1);
    await p.click('#drillNext'); await fits(p, 'the result');
    assert.match(await p.textContent('.phead h3'), /^2 \D+ 3 /);
    const d = await stored(p, page);
    assert.equal(d.p[key].due, dnum(T0) + 1); assert.equal(d.p[key].lvl, 0); assert.equal(d.p[key].w0, 500);
    assert.equal(d.miss.length, 1); assert.equal(d.miss[0].b, 'Risposta 1-1, è giusta.');
    assert.equal(await p.textContent('#rvBadge'), '2'); // the mistake itself and the missed sentence
    // on to the conversation, where the draft is still there
    await p.click('.play [data-practise]'); await p.waitForFunction(() => /E poi/.test(document.querySelector('#threadInner').textContent));
    assert.match((await p.evaluate(() => window.prompts)).at(-1), /needs this structure: "Auxiliary/);
    assert.equal(await p.inputValue('#input'), 'unsent draft');
    assert.equal(await p.isVisible('#focus'), true); assert.equal((await stored(p, page)).set, null);
    assert.equal(await p.evaluate(() => window.pwned), undefined); assert.deepEqual(p.errors, []);
  });

  test(`${page.name}: misheard, unchecked, skipped and wrongly judged answers`, async () => {
    const p = await open(page, { local: seed(page, { a: pat('Alpha', 4) }), answers: [set(1, 4), { ok: false, misheard: true, better: '', why: '' }, { error: 1 }, bad] });
    await p.click('#hubBtn'); await p.click('#drillsBtn'); await p.click('#drillMix'); await p.click('#drillNext');
    await say(p, 'zzz'); assert.match(await p.textContent('.ditem'), /zzz/); assert.equal(await p.isVisible('#send'), true);
    await say(p, 'qualcosa'); await p.click('[data-dself="1"]'); assert.equal(await p.locator('.dverd.ok').count(), 1);
    await p.click('#drillNext'); await p.click('#drillSkip'); assert.equal(await p.locator('.dverd.no').count(), 1); assert.equal(await p.locator('#drillOver').count(), 0);
    await p.click('#drillNext');
    await say(p, 'altra cosa'); await p.click('#drillOver');
    assert.equal((await stored(p, page)).set.items.length, 5); // only the skipped one comes back
    assert.deepEqual(p.errors, []);
  });

  test(`${page.name}: a set waits through a reload, and a failed start changes nothing`, async () => {
    const p = await open(page, { local: seed(page, { a: pat('Alpha', 4), b: pat('Beta', 2) }), answers: [{ error: 1 }, set(2, 4)] });
    await p.click('#hubBtn'); await p.click('#drillsBtn'); await p.click('#drillMix'); await ready(p);
    assert.equal(await p.locator('.ditem, .drule').count(), 0);
    await p.click('#hubBtn'); await p.click('#drillsBtn'); await p.click('#drillMix'); await p.waitForSelector('#drillNext'); await p.click('#drillNext');
    await say(p, 'altra 1-0'); await p.click('#drillNext');
    assert.match(await p.textContent('.dprompt'), /Prompt 2-0/); // the patterns alternate
    await p.reload(); await ready(p);
    await p.click('#hubBtn'); await p.click('#drillsBtn'); await p.click('#drillResume');
    assert.match(await p.textContent('.dprompt'), /Prompt 2-0/); assert.match(await p.textContent('.dtop'), /2\/8/);
    await p.click('#drillStop');
    assert.equal(await p.isVisible('.toolbar'), true); assert.equal(await p.locator('.ditem').count(), 0);
    assert.deepEqual(p.errors, []);
  });
}

test('what is due: the mix leaves out what rests, and takes what slipped back', async () => {
  const page = PAGES[0], e = (due, c) => ({ lvl: 2, due: dnum(T0) + due, sets: 2, last: T0 - 2 * DAY, c, c0: 2, w0: 200, seen: [] });
  const p = await open(page, { local: seed(page, { rest: pat('Resting', 9), back: pat('Slipped', 5), due: pat('Due', 3), fresh: pat('Fresh', 2), spell: pat('Accents', 20, { category: 'Spelling' }) }, { p: { rest: e(4, 9), back: e(4, 4), due: e(0, 3) }, miss: [], set: null, upd: 1 }, 700) });
  await p.click('#hubBtn'); assert.match(await p.textContent('#drillsBtn'), /2 due/);
  await p.click('#drillsBtn');
  assert.deepEqual(await p.locator('.dmix li').allTextContents(), ['Slipped', 'Due', 'Fresh']);
  assert.equal(await p.locator('[data-drill="spell"]').count(), 0);
  assert.match(await p.textContent('[data-drill="rest"]'), /7× in 500 words \(before: 2× in 200\).*in 4 days/s);
});

test('a pattern done well rests longer each time', async () => {
  const page = PAGES[0], p = await open(page, { local: seed(page, { a: pat('Alpha', 4) }, { p: { a: { lvl: 1, due: dnum(T0), sets: 1, last: T0 - DAY, c: 4, c0: 4, w0: 1, seen: ['Vecchia frase'] } }, miss: [], set: null, upd: 1 }), answers: [set(1, 3)] });
  await p.click('#hubBtn'); await p.click('#drillsBtn'); await p.click('#drillMix'); await p.waitForSelector('#drillNext'); await p.click('#drillNext');
  assert.match((await p.evaluate(() => window.prompts))[0], /Vecchia frase/);
  for (let i = 0; i < 3; i++){ await say(p, `altra 1-${i}`); await p.click('#drillNext'); }
  const d = (await stored(p, page)).p.a; assert.equal(d.lvl, 2); assert.equal(d.due, dnum(T0) + 7); assert.equal(d.w0, 1);
});

test('exercises from two devices are joined', async () => {
  const page = PAGES[0], e = (last, lvl) => ({ lvl, due: 1, sets: 1, last, c: 1, c0: 1, w0: 1, seen: [] }), m = (b, at) => ({ a: '', f: b, b, l: 'L', r: '', at });
  const p = await open(page, { local: { 'drills-it': { p: { a: e(9, 3), b: e(1, 1) }, miss: [m('x', 1), m('y', 2)], set: null, upd: 5 } }, remote: { 'drills-it': { p: { a: e(2, 0), c: e(3, 2) }, miss: [m('y', 2), m('z', 3)], set: null, upd: 8 } } });
  const d = await stored(p, page);
  assert.deepEqual([d.p.a.lvl, d.p.b.lvl, d.p.c.lvl], [3, 1, 2]); assert.deepEqual(d.miss.map(x => x.b), ['x', 'y', 'z']);
});

test('the exercise code is identical in every version', () => {
  const [first, ...others] = PAGES.map(p => sharedCode(p, '// ---------- exercises ----------', '// ---------- end of exercises'));
  assert.ok(first.length > 1000);
  others.forEach(o => assert.equal(o, first));
});
