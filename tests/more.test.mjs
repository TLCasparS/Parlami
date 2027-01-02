// Sounds, quick replies, words in use and the speaking check, with scripted answers from Claude.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGES, T0, open, sharedCode } from './helpers.mjs';

const DAY = 864e5;
const corr = { original: 'ho andato', fix: 'sono andato', severity: 'error', category: 'x', pattern: 'Auxiliary', explanation: 'why', interference: '', lemma: '' };
const ready = p => p.waitForFunction(() => !document.querySelector('#send').disabled);
const say = async (p, t) => { await p.fill('#input', t); await p.click('#send'); await ready(p); };
const speak = async (p, t) => { await p.click('#mic'); await p.evaluate(x => window.hear(x), t); await p.click('#mic'); await p.waitForTimeout(30); await ready(p); };
const stored = (p, page, k = 'acts') => p.evaluate(x => JSON.parse(localStorage.getItem(x)), page.key + k + '-' + page.lang);
const last = p => p.evaluate(() => { const s = window.spoken.at(-1); return Array.isArray(s) ? s.map(l => l.text).join('|') : s; });
const fits = async (p, where) => { const w = await p.evaluate(() => Math.max(...[...document.querySelectorAll('body *')].filter(e => e.offsetParent && !e.closest('svg') && !e.closest('.sr')).map(e => e.getBoundingClientRect().right))); assert.ok(w <= 360.5, `${where} reaches ${w}px`); };
const gap = (word, meaning) => ({ word, meaning, example: word + '!', count: 1, used: 0, first: T0, last: T0, examples: [{ said: 'la cosa', ctx: '', at: T0 }] });
const stats = (gaps = {}, turns = 5) => ({ patterns: {}, gaps, totals: { turns, words: 500, errors: 9, unnatural: 0 }, days: {} });
const moments = { items: ['Vieni stasera?', 'Che bella giacca!', 'Scusi, sa l’ora?'].map((line, i) => ({ scene: 'Scene ' + i, line, gloss: 'Gloss ' + i })) };
const quick = { headline: 'Warm, but a bit short.', items: [{ n: 1, fit: 'good', better: 'Volentieri!', why: '' }, { n: 2, fit: 'ok', better: 'Ma dai, grazie!', why: 'Livelier.' }, { n: 3, fit: 'off', better: 'Sono le tre.', why: 'They wanted the time.' }], corrections: [corr], lemmas: [], natural_version: '', good: '' };

for (const page of PAGES){
  test(`${page.name}: sounds are told apart, then said`, async () => {
    const p = await open(page, { width: 360, mic: true });
    await p.click('#hubBtn'); await fits(p, 'the practice page'); await p.click('#soundsBtn'); await fits(p, 'the list of sounds'); await p.locator('[data-sound]').first().click();
    for (let i = 0; i < 5; i++){
      const heard = (await last(p)).replace(/\.$/, ''), words = await p.locator('.mpair b').allTextContents(), right = words.findIndex(w => heard.endsWith(' ' + w)); assert.ok(right >= 0, heard);
      assert.equal(await p.isVisible('#send'), false);
      await p.click(`[data-pick="${i ? right : 1 - right}"]`); assert.equal(await p.locator('.dverd.ok').count(), i ? 1 : 0); if (!i) await fits(p, 'a wrong choice');
      await p.click('#soundNext');
    }
    const other = async () => (await p.textContent('.ditem .dsaid span')).trim(), prompt = async () => (await p.textContent('.dprompt')).trim();
    await speak(p, 'bla'); assert.match(await p.textContent('.ditem'), /bla/); await fits(p, 'not understood'); await speak(p, await other()); assert.equal(await p.locator('.dverd.no').count(), 1); await p.click('#soundNext');
    for (let i = 0; i < 4; i++){ await speak(p, (await prompt()).toLowerCase()); assert.equal(await p.locator('.dverd.ok').count(), 1); await p.click('#soundNext'); }
    assert.match(await p.textContent('.phead'), /8 (of|de) 10/); await fits(p, 'the result');
    assert.equal((await stored(p, page)).m.length, 1); assert.deepEqual(p.errors, []);
  });

  test(`${page.name}: quick replies are timed and judged at the end`, async () => {
    const p = await open(page, { width: 360, mic: true, answers: [moments, { error: 1 }, quick] });
    await p.click('#hubBtn'); await p.click('#quickBtn'); await p.waitForSelector('#quickGo'); await fits(p, 'the start'); await p.click('#quickGo');
    assert.equal(await last(p), 'Vieni stasera?'); await p.waitForTimeout(30); await p.clock.setFixedTime(T0 + 2500); await fits(p, 'a moment');
    await speak(p, 'Ieri ho andato'); assert.equal(await last(p), 'Che bella giacca!');
    await p.waitForTimeout(30); await p.clock.setFixedTime(T0 + 4000); await speak(p, 'Grazie');
    await p.click('#quickSkip'); await ready(p); await p.click('#quickRetry'); await p.waitForFunction(() => /Warm/.test(document.querySelector('.phead').textContent)); await fits(p, 'the result');
    assert.match(await p.textContent('.mlev'), /2\.0 s/);
    assert.match((await p.evaluate(() => window.prompts)).at(-1), /3\. \(Scene 2\).*\(no answer\)/);
    assert.equal((await stored(p, page, 'stats')).patterns.auxiliary.count, 1);
    assert.equal(await p.textContent('#rvBadge'), '3'); // the mistake and the two better replies
    assert.deepEqual(p.errors, []);
  });

  test(`${page.name}: collected words are used in a story`, async () => {
    const judge = { words: [{ n: 1, got: 'yes' }, { n: 2, got: 'wrong', note: 'Only for people.' }, { n: 3, got: 'no' }], model: 'Una storia.', corrections: [], lemmas: ['gatto'], natural_version: '', good: '' };
    const p = await open(page, { width: 360, local: { ['stats-' + page.lang]: stats({ uno: gap('uno', 'first'), due: gap('due', 'second'), tre: gap('tre', 'third') }) }, answers: [judge, judge] });
    await p.click('#hubBtn'); await p.click('#wordsBtn'); await fits(p, 'the words'); await say(p, 'Uno due gatto'); await p.waitForSelector('#wordsAgain'); await fits(p, 'the result');
    assert.match(await p.textContent('.phead'), /1 (of|de) 3/); assert.match(await p.textContent('.mwords'), /Only for people/);
    assert.equal((await stored(p, page, 'stats')).gaps.uno.used, 1);
    await p.click('#wordsAgain'); assert.equal(await p.locator('.mwords b').count(), 0); await say(p, 'Uno'); await p.waitForSelector('.mwords .yes'); assert.equal(await p.locator('#wordsAgain').count(), 0);
    assert.deepEqual(p.errors, []);
  });

  test(`${page.name}: the speaking check waits through a reload and keeps its estimate`, async () => {
    const part = level => ({ level, why: 'Because.' }), res = { overall: 'B2+', summary: 'Solid.', range: part('B2'), accuracy: part('B1+'), fluency: part('B2+'), coherence: part('C1'), strong: ['Clear'], next: ['Subjunctive'], corrections: [corr], lemmas: [], natural_version: '', good: '' };
    const p = await open(page, { width: 360, local: { ['stats-' + page.lang]: stats({}, 20), settings: { level: 'B1' } }, answers: [] });
    await p.click('#hubBtn'); assert.equal(await p.locator('#checkBtn small').count(), 1); await p.click('#checkBtn'); await p.click('#checkStart'); await fits(p, 'a task'); await say(p, 'Ieri ho andato'); await say(p, 'Due');
    await p.reload(); await ready(p); await p.click('#hubBtn'); await p.click('#checkBtn'); await fits(p, 'the list'); await p.click('[data-checkold]'); assert.match(await p.textContent('.phead'), /3\/3/);
    await say(p, 'Tre'); await p.evaluate(r => { window.sampleHook = () => r; }, res); await p.click('#checkRetry'); await p.waitForSelector('.mscale'); await fits(p, 'the estimate');
    assert.match(await p.textContent('.phead'), /B2\+/); assert.match((await p.evaluate(() => window.prompts)).at(-1), /Answer \(3 words.*Ieri ho andato/s);
    await p.click('#checkLevel'); assert.equal(await p.inputValue('#level'), 'B2');
    await p.click('.play [data-hub]'); assert.match(await p.textContent('#checkBtn'), /B2\+/); assert.equal(await p.locator('#checkBtn small').count(), 0);
    assert.deepEqual(p.errors, []);
  });
}

test('without a voice and a microphone the sounds say what is missing', async () => {
  const p = await open(PAGES[0], { voice: false });
  await p.click('#hubBtn'); assert.equal(await p.isDisabled('#wordsBtn'), true); await p.click('#soundsBtn');
  assert.match(await p.textContent('#hubBox'), /Open the page in Chrome/); assert.equal(await p.locator('[data-sound]:not([disabled])').count(), 0);
});

test('every pair of sounds is complete and the two words differ', async () => {
  for (const page of PAGES){
    const code = sharedCode(page, 'const SOUNDS = {', 'const STALL = '), all = new Function(code + '; return SOUNDS;')();
    for (const s of Object.values(all).flat()) for (const q of s.p){ assert.equal(q.length, 6, q.join()); assert.ok(q.every(Boolean)); const a = q[0].split('|'), b = q[3].split('|'); assert.ok(!a.some(w => b.includes(w)), q.join()); }
  }
});

test('the code of these activities is identical in every version', () => {
  const [first, ...others] = PAGES.map(p => sharedCode(p, '// ---------- more practice ----------', '// ---------- end of more practice'));
  assert.ok(first.length > 1000);
  others.forEach(o => assert.equal(o, first));
});
