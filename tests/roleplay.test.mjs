// The role-play: a scene from the choice of situation to the debrief, with scripted answers from Claude.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGES, open, sharedCode } from './helpers.mjs';

const scene = { title: 'The wrong plate', setting: 'You are in a trattoria.', you: 'a hungry guest', character: { name: 'Bruno', role: 'waiter', manner: 'proud' },
  goals: ['Say it is not your dish', 'Get the right dish', '<img src=x onerror=window.pwned=1>'], twist: 'The kitchen closes in five minutes.',
  phrases: [{ term: 'ordinare', meaning: 'to order', example: 'Vorrei ordinare.' }], line: 'Ecco il suo pesce!', line_gloss: 'Here is your fish!' };
const turn = (extra = {}) => ({ corrections: [{ original: 'ho andato', fix: 'sono andato', severity: 'error', category: 'x', pattern: 'Auxiliary', explanation: 'why', interference: '', lemma: '' }],
  lemmas: ['pesce'], natural_version: 'Natural.', good: '', reply: '', question: 'Ma come, lo ha chiesto lei!', question_gloss: 'But you asked for it!', vocab_gaps: [], gap_words_used: [], goals_met: ['g1'], scene_over: false, ...extra });
const debrief = { headline: 'You stood firm.', goals: [{ id: 'g1', met: true, how: 'You said so at once.' }, { id: 'g2', met: true, how: 'You insisted.' }, { id: 'g3', met: false, how: 'Not asked.' }],
  best: { line: 'Non ho ordinato pesce', why: 'Clear.' }, upgrades: [{ said: 'ho andato', better: 'Guardi, io avevo preso la carne.', why: 'Polite.' }],
  phrases: [{ term: 'mi scusi', meaning: 'excuse me', example: 'Mi scusi, un attimo.' }], next: 'Ask for the manager.' };
const say = async (p, text) => { await p.fill('#input', text); await p.click('#send'); await p.waitForFunction(() => !document.querySelector('#send').disabled); };
const start = async p => { await p.click('#hubBtn'); await p.click('#playsBtn'); await p.click('[data-play="dinner"]'); await p.waitForSelector('#playEnd'); };
const plays = (p, page) => p.evaluate(k => JSON.parse(localStorage.getItem(k)), page.key + 'plays-' + page.lang);

for (const page of PAGES){
  test(`${page.name}: a scene from start to debrief`, async () => {
    const p = await open(page, { answers: [scene, turn(), { idea: 'Insist.', starts: [{ start: 'Guardi, …', meaning: 'Look, …' }] }, turn({ goals_met: ['g1', 'g2'], corrections: [] }), debrief, scene] });
    await start(p);
    assert.equal(await p.isVisible('.toolbar'), false);
    assert.match(await p.textContent('#threadInner'), /Bruno/);
    assert.deepEqual(await p.evaluate(() => window.spoken), ['Ecco il suo pesce!']);
    await say(p, 'Ieri ho andato qui');
    // the character answers, the correction waits
    assert.match(await p.textContent('.pnote'), /✓ Say it is not your dish/);
    assert.equal(await p.locator('.corr, mark.hl').count(), 0);
    assert.match(await p.textContent('#playBar'), /1\/3/);
    assert.equal((await p.evaluate(() => window.spoken)).at(-1), 'Ma come, lo ha chiesto lei!');
    await p.click('#playHelp'); await p.waitForSelector('.phelp .tl');
    await say(p, 'Non ho ordinato pesce');
    const prompts = await p.evaluate(() => window.prompts);
    assert.match(prompts[1], /you are Bruno, waiter/); assert.match(prompts[1], /Do not bring it in yet/); assert.match(prompts[1], /"goals_met"/);
    assert.doesNotMatch(prompts[1], /curious native speaker/);
    assert.match(prompts[3], /bring it in now/); assert.match(prompts[3], /Bruno: Ecco il suo pesce!\nLearner: Ieri ho andato qui/);
    await p.click('#playEnd'); await p.waitForSelector('.pend h4');
    assert.match(await p.textContent('.pend'), /You stood firm\..*2\/3|2\/3.*You stood firm\./s);
    assert.match(await p.textContent('.pend'), /kitchen closes/);
    assert.equal(await p.locator('.corr').count(), 1);
    assert.equal(await p.isVisible('.toolbar'), true);
    const inView = async sel => { const y = (await p.locator(sel).last().boundingBox()).y, th = await p.locator('#thread').boundingBox(); assert.ok(y >= th.y && y < th.y + 60, `${sel} is shown from its top`); assert.equal((await p.locator('header').boundingBox()).y, 0); };
    await inView('.pend .phead');
    // the mistake and both phrases are in the review
    assert.equal(await p.textContent('#rvBadge'), '3');
    await p.click('[data-replay]'); await p.waitForSelector('#playEnd');
    await inView('.play .phead');
    assert.match((await p.evaluate(() => window.prompts)).at(-1), /already played it like this.*Bruno/s);
    assert.equal(await p.evaluate(() => window.pwned), undefined);
    assert.deepEqual(p.errors, []);
  });

  test(`${page.name}: a scene survives a reload, a failed debrief can be repeated`, async () => {
    const p = await open(page, { answers: [scene, turn()] });
    await start(p); await say(p, 'Ieri ho andato qui');
    await p.reload(); await p.waitForSelector('#playEnd');
    assert.match(await p.textContent('#playBar'), /1\/3/);
    assert.equal(await p.locator('.corr').count(), 0);
    // the first request fails, the second brings the debrief
    await p.evaluate(d => { let n = 0; window.sampleHook = () => n++ ? d : null; }, debrief);
    await p.click('#playEnd'); await p.waitForSelector('.pend');
    await p.waitForFunction(() => !document.querySelector('#send').disabled);
    assert.equal((await plays(p, page)).active, null);
    await p.click('[data-debrief]'); await p.waitForSelector('.pend .pup');
    assert.match(await p.textContent('.pend'), /You stood firm/);
  });

  test(`${page.name}: starting something else ends the scene; a failed start changes nothing`, async () => {
    const p = await open(page, { answers: [{ error: 1 }, scene, turn(), { reply: 'Ciao', question: 'Come va?', question_gloss: '' }] });
    await p.click('#hubBtn'); await p.click('#playsBtn'); await p.click('[data-play="hotel"]');
    await p.waitForFunction(() => !document.querySelector('#send').disabled);
    assert.equal(await p.locator('.play').count(), 0);
    await start(p); await say(p, 'Ieri ho andato qui');
    await p.click('#view-patterns'); await p.locator('[data-pat]').first().click(); await p.locator('[data-practise]').first().click();
    await p.waitForFunction(() => /Come va/.test(document.querySelector('#threadInner').textContent));
    assert.equal(await p.isHidden('#playBar'), true);
    assert.equal(await p.locator('.corr').count(), 1);
    assert.deepEqual(p.errors, []);
  });

  test(`${page.name}: the learner's own situation, and nothing runs off a phone`, async () => {
    const p = await open(page, { width: 360, answers: [scene, turn(), debrief] });
    const fits = async where => { const w = await p.evaluate(() => Math.max(...[...document.querySelectorAll('body *')].filter(e => e.offsetParent && !e.closest('svg') && !e.closest('.sr')).map(e => e.getBoundingClientRect().right))); assert.ok(w <= 360.5, `${where} reaches ${w}px`); };
    await p.click('#hubBtn'); await p.click('#playsBtn'); await fits('the picker');
    await p.fill('#playText', 'Calling the garage'); await p.click('#playOwn button'); await p.waitForSelector('#playEnd');
    assert.match((await p.evaluate(() => window.prompts))[0], /"""Calling the garage"""/);
    await fits('the scene'); await say(p, 'Ieri ho andato qui'); await fits('a turn');
    assert.ok((await p.locator('#thread').boundingBox()).height > 260, 'room is left for the conversation');
    await p.click('#playEnd'); await p.waitForSelector('.pend h4'); await fits('the debrief');
  });
}

test('scenes from two devices are joined', async () => {
  const page = PAGES[0], mk = (id, at, more) => ({ id, key: 'dinner', own: '', at, upd: at, done: true, title: id, setting: '', you: '', who: 'B', role: '', manner: '', twist: '', goals: [{ id: 'g1', text: 'x', met: false }], phrases: [], ...more });
  const p = await open(page, { local: { 'plays-it': { active: null, items: [mk('A', 1, { upd: 9, title: 'mine' }), mk('B', 2)] } }, remote: { 'plays-it': { active: 'C', items: [mk('A', 1), mk('C', 3, { done: false })] } } });
  const got = await plays(p, page);
  assert.deepEqual(got.items.map(x => x.title), ['mine', 'B', 'C']); assert.equal(got.active, 'C');
});

test('the role-play code is identical in every version', () => {
  const [first, ...others] = PAGES.map(p => sharedCode(p, '// ---------- role-play ----------', '// ---------- end of role-play'));
  assert.ok(first.length > 1000);
  others.forEach(o => assert.equal(o, first));
});
