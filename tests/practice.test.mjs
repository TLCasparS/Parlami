// The practice page, listening and telling a story three times, with scripted answers from Claude.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGES, T0, dnum, open, sharedCode } from './helpers.mjs';

const DAY = 864e5, day = n => { const d = new Date(T0 - n * DAY); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const corr = { original: 'ho andato', fix: 'sono andato', severity: 'error', category: 'x', pattern: 'Auxiliary', explanation: 'why', interference: '', lemma: '' };
const text = { title: 'The lost key <img src=x onerror=window.pwned=1>', intro: 'A friend calls.', lines: [{ s: 'A', text: 'Ho perso la chiave.', gloss: 'I lost the key.' }, { s: 'B', text: 'Di nuovo?', gloss: 'Again?' }, { s: 'A', text: 'Era nel frigo.', gloss: 'It was in the fridge.' }],
  points: [{ text: 'A key was lost', line: 1 }, { text: 'It was in the fridge', line: 3 }], words: [{ term: 'di nuovo', meaning: 'again', example: 'Di nuovo?' }, { term: 'il frigo', meaning: 'fridge', example: 'Era nel frigo.' }] };
const judged = { points: [{ id: 'p1', got: 'yes' }, { id: 'p2', got: 'wrong', note: 'Not the car.' }], verdict: 'You got the gist.', corrections: [corr], lemmas: ['chiave'], natural_version: 'Ha perso la chiave.', good: '' };
const round1 = { corrections: [corr], lemmas: ['mare'], natural_version: 'Sono andato al mare.', good: '', outline: ['il mare', 'la pioggia'], upgrades: [{ said: 'molto bello', better: 'stupendo', why: 'one word' }] };
const end = { headline: 'You stopped searching.', fixed: ['sono andato'], left: [{ said: 'la problema', fix: 'il problema' }], best: 'Pioveva e ridevamo.', next: 'Start sooner.' };
const ready = p => p.waitForFunction(() => !document.querySelector('#send').disabled);
const say = async (p, t) => { await p.fill('#input', t); await p.click('#send'); await ready(p); };
const stored = (p, page, k = 'acts') => p.evaluate(x => JSON.parse(localStorage.getItem(x)), page.key + k + '-' + page.lang);
const spoken = p => p.evaluate(() => window.spoken.map(s => Array.isArray(s) ? s.map(l => l.text).join('|') : s));
const fits = async (p, where) => { const w = await p.evaluate(() => Math.max(...[...document.querySelectorAll('body *')].filter(e => e.offsetParent && !e.closest('svg') && !e.closest('.sr')).map(e => e.getBoundingClientRect().right))); assert.ok(w <= 360.5, `${where} reaches ${w}px`); };
const stats = (patterns = {}, days = {}, words = 500) => ({ patterns, gaps: {}, totals: { turns: 5, words, errors: 9, unnatural: 0 }, days });

for (const page of PAGES){
  test(`${page.name}: listening, from the sound to the single sentences`, async () => {
    const p = await open(page, { width: 360, answers: [text, { error: 1 }, judged] });
    await p.fill('#input', 'unsent draft');
    await p.click('#hubBtn'); await fits(p, 'the practice page'); await p.click('[data-plan="hear"]'); await fits(p, 'the list of texts');
    await p.click('[data-hearnew="talk"]'); await p.waitForSelector('[data-hear="all"]'); await fits(p, 'the player');
    // nothing of the text is on the screen before it has been told
    assert.doesNotMatch(await p.textContent('#threadInner'), /chiave|lost key|fridge|En (Italian|French)\b/i);
    await p.click('[data-hear="all"]'); assert.equal((await spoken(p)).at(-1), 'Ho perso la chiave.|Di nuovo?|Era nel frigo.');
    const voices = await p.evaluate(() => window.spoken.at(-1).map(l => l.voice)); assert.notEqual(voices[0], voices[1]); assert.equal(voices[0], voices[2]);
    await p.click('#hearHint'); assert.match(await p.textContent('#threadInner'), /di nuovo/);
    // a failed check keeps the answer
    await say(p, 'Ieri ho andato'); assert.equal(await p.inputValue('#input'), 'Ieri ho andato');
    await p.click('#send'); await p.waitForSelector('.alines'); await fits(p, 'the text');
    assert.match(await p.textContent('.phead'), /1 (of|de) 2.*You got the gist/s); assert.match(await p.textContent('.pgoals'), /Not the car/);
    assert.equal(await p.locator('.corr').count(), 1); assert.equal(Object.values((await stored(p, page, 'stats')).patterns)[0].count, 1);
    await p.click('[data-hear="l2"]'); assert.equal((await spoken(p)).at(-1), 'Era nel frigo.');
    // repeating: the words that did not come through are marked
    await p.click('#echoStart'); await p.waitForSelector('.ditem'); await fits(p, 'a sentence'); assert.equal((await spoken(p)).at(-1), 'Ho perso la chiave.');
    await say(p, 'ho preso la chiave'); assert.match(await p.textContent('.dverd'), /75/); assert.deepEqual(await p.locator('.dres .tl b').allTextContents(), ['perso']);
    await p.click('#echoAgain'); await say(p, 'Ho perso la chiave'); assert.equal(await p.locator('.dverd.ok').count(), 1);
    await p.click('#echoNext'); await p.click('#echoNext'); await p.click('#echoNext'); await p.waitForSelector('.alines');
    const a = await stored(p, page); assert.equal(a.l[0].done, true); assert.deepEqual(a.days[day(0)], [0, 1, 0]);
    await p.click('.play [data-hub]'); assert.equal(await p.locator('.hplan .done [data-plan="hear"]').count(), 1);
    await p.click('#hubBack'); assert.equal(await p.inputValue('#input'), 'unsent draft');
    assert.equal(await p.evaluate(() => window.pwned), undefined); assert.deepEqual(p.errors, []);
  });

  test(`${page.name}: the same story three times, against the clock`, async () => {
    const p = await open(page, { width: 360, mic: true, answers: [round1, end] });
    const tell = async (t, secs) => { await p.click('#mic'); await p.evaluate(x => window.hear(x), t); await p.clock.setFixedTime(await p.evaluate(s => Date.now() + s * 1000, secs)); await p.click('#mic'); await p.waitForFunction(() => !document.querySelector('#actClock') || !document.querySelector('#send').disabled); };
    await p.click('#hubBtn'); await p.click('#tellBtn'); await fits(p, 'the topics'); await p.click('[data-tell="off"]');
    assert.equal(await p.textContent('#actClock'), '2:00'); await fits(p, 'round one');
    await tell('Ieri ho andato al mare con tutti i miei amici', 60); await p.waitForSelector('#tellNext'); await fits(p, 'the notes');
    assert.equal(await p.locator('.corr').count(), 1); assert.match(await p.textContent('.play'), /stupendo/);
    await p.click('#tellNext'); assert.equal(await p.textContent('#actClock'), '1:30'); assert.match(await p.textContent('.achips'), /la pioggia/);
    await tell('Ieri sono andato al mare con tutti i miei amici', 30); await p.waitForSelector('#tellNext');
    await p.click('#tellNext'); await tell('Ieri sono andato al mare con tutti i miei amici', 20); await p.waitForFunction(() => /You stopped searching/.test(document.querySelector('.phead').textContent)); await fits(p, 'the comparison');
    assert.match(await p.textContent('.phead h3'), /10 \D+ 30/); assert.match(await p.textContent('.play'), /il problema/);
    const prompts = await p.evaluate(() => window.prompts); assert.equal(prompts.length, 2); assert.match(prompts[0], /raw speech transcript/); assert.match(prompts[1], /Round 3: """Ieri sono andato/);
    assert.deepEqual((await stored(p, page)).days[day(0)], [0, 0, 1]); assert.equal((await stored(p, page, 'stats')).totals.turns, 1);
    assert.deepEqual(p.errors, []);
  });
}

test('without a voice the text is read once and then hidden', async () => {
  const p = await open(PAGES[0], { voice: false, answers: [text, judged] });
  await p.click('#hubBtn'); await p.click('#hearBtn'); await p.click('[data-hearnew="voice"]'); await p.waitForSelector('#hearHide');
  assert.match(await p.textContent('.play'), /Ho perso la chiave/); assert.equal(await p.isVisible('#send'), false);
  await p.click('#hearHide'); assert.doesNotMatch(await p.textContent('.play'), /chiave/);
  await say(p, 'Una chiave'); await p.waitForSelector('.alines'); assert.equal(await p.locator('#echoStart').count(), 0);
});

test('a story goes on after a reload, and a failed comparison can be repeated', async () => {
  const p = await open(PAGES[0], { answers: [round1] });
  await p.click('#hubBtn'); await p.click('#tellBtn'); await p.fill('#tellText', 'My cat'); await p.click('#tellOwn button'); await say(p, 'Il mio gatto'); await p.waitForSelector('#tellNext');
  await p.reload(); await ready(p); await p.click('#hubBtn'); await p.click('#tellBtn'); await p.click('[data-tellold]'); await p.click('#tellNext');
  await say(p, 'Il gatto'); await p.click('#tellNext'); await p.evaluate(e => { let n = 0; window.sampleHook = () => n++ ? e : null; }, end);
  await say(p, 'Gatto'); await p.click('#tellRetry'); await p.waitForFunction(() => /You stopped searching/.test(document.querySelector('.phead').textContent));
  assert.deepEqual(p.errors, []);
});

test('without a microphone the clock starts with the first word', async () => {
  const p = await open(PAGES[0], { answers: [round1] });
  await p.click('#hubBtn'); await p.click('#tellBtn'); await p.click('[data-tell="off"]'); assert.match(await p.textContent('.play'), /your first word/);
  await p.fill('#input', 'Ieri'); await p.clock.setFixedTime(T0 + 30000); await p.fill('#input', 'Ieri ho andato al mare con gli amici miei'); await p.click('#send'); await p.waitForSelector('#tellNext');
  assert.match(await p.textContent('.atab'), /0:30.*18/s);
});

test('the week: fewer mistakes, one gone quiet, one still there, days in a row', async () => {
  const pat = (label, count, last) => ({ label, category: 'X', count, errors: count, unnatural: 0, first: T0 - 30 * DAY, last, examples: [{ said: 'a', fix: 'b', ctx: '', why: '', at: last }] }), d = (words, errors) => ({ turns: 2, words, errors });
  const p = await open(PAGES[0], { local: { 'stats-it': stats({ a: pat('Quiet one', 6, T0 - 12 * DAY), b: pat('Loud one', 4, T0 - DAY), c: pat('Rare', 1, T0 - 20 * DAY) }, { [day(1)]: d(200, 4), [day(2)]: d(200, 4), [day(3)]: d(100, 2), [day(9)]: d(100, 9) }) } });
  await p.click('#hubBtn'); const t = await p.textContent('#hubBox');
  assert.match(t, /3 days in a row/); assert.match(t, /Words spoken500The week before: 100/); assert.match(t, /Errors per 100 words2\.0The week before: 9\.0/);
  assert.match(t, /Gone quiet: Quiet one✓6× before, not once in the last 600 words/); assert.match(t, /Still around: Loud one/); assert.doesNotMatch(t, /Gone quiet: Rare/);
});

test('the plan counts what was done today', async () => {
  const p = await open(PAGES[0], { local: { 'stats-it': stats({}, { [day(0)]: { turns: 5, words: 90, errors: 1 } }), 'acts-it': { l: [], t: [], days: { [day(0)]: [1, 1, 0] }, upd: 1 } } });
  assert.equal(await p.textContent('#hubBtn'), 'Practise · 3/3');
  await p.click('#hubBtn'); assert.match(await p.textContent('#hubBox h2'), /it for today/);
});

test('listening and stories from two devices are joined', async () => {
  const it = (id, upd) => ({ id, at: upd, upd, title: id + upd, lines: [], points: [], words: [], echo: [], rounds: [], phase: 'text' });
  const p = await open(PAGES[0], { local: { 'acts-it': { l: [it('A', 9), it('B', 2)], t: [], days: { x: [1, 0, 0] }, upd: 9 } }, remote: { 'acts-it': { l: [it('A', 1), it('C', 3)], t: [it('T', 4)], days: { x: [0, 2, 0] }, upd: 8 } } });
  const a = await stored(p, PAGES[0]); assert.deepEqual(a.l.map(x => x.title), ['B2', 'C3', 'A9']); assert.equal(a.t.length, 1); assert.deepEqual(a.days.x, [1, 2, 0]);
});

test('the practice code is identical in every version', () => {
  const [first, ...others] = PAGES.map(p => sharedCode(p, '// ---------- practice ----------', '// ---------- end of practice'));
  assert.ok(first.length > 1000);
  others.forEach(o => assert.equal(o, first));
});
