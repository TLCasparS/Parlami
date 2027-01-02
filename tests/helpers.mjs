// Shared by the tests: opens a page in a phone-sized browser with a stand-in for the claude.ai runtime.
import { before, after } from 'node:test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = new URL('../', import.meta.url);
export const PAGES = [
  { name: 'Italian and French', file: 'index.html', key: 'parlami-', lang: 'it', views: ['convo', 'patterns', 'words', 'review'] },
  { name: 'Spanish speakers', file: 'para-hispanohablantes/index.html', key: 'parlamies-', lang: 'it', views: ['convo', 'patterns', 'words', 'review'] },
  { name: 'Parle-moi', file: 'parle-moi/index.html', key: 'parle-moi-', lang: 'fr', views: ['convo', 'patterns', 'words', 'course', 'grammar', 'review'] }
];
const DAY = 864e5;
export const T0 = new Date(2027, 0, 5, 10).getTime();
export const dnum = t => Math.floor((t - new Date(t).getTimezoneOffset() * 60000) / DAY);

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser.close(); });

export async function open(page, { local = {}, remote = null, answers = null, at = T0, width = 390, mic = false, voice = true } = {}){
  const ctx = await browser.newContext({ viewport: { width, height: 780 }, hasTouch: true });
  const p = await ctx.newPage(); p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  await p.route(/^https?:/, r => r.abort());
  await p.clock.setFixedTime(at);
  await p.addInitScript(({ local, remote, key, answers, mic, voice }) => {
    if (!sessionStorage.seeded){ sessionStorage.seeded = 1; for (const k in local) localStorage.setItem(key + k, JSON.stringify(local[k])); }
    window.spoken = []; window.remote = remote || {};
    const caps = {
      tts: { speak: async t => { window.spoken.push(t); }, stop(){} },
      user: { id: async () => 'u1' },
      db: { collection: () => ({ doc: k => ({ get: async () => ({ exists: k in window.remote, data: () => window.remote[k] }), set: async v => { window.remote[k] = v; } }) }) }
    };
    // answers: a queue of replies from Claude, in order; an { error } entry fails once. window.sampleHook replaces the queue
    if (answers){ window.prompts = []; caps.sample = { json: async q => { window.prompts.push(q); const a = window.sampleHook ? window.sampleHook() : answers.shift(); if (!a) throw { code: 'rate_limited' }; if (a.error) throw { code: 'rate_limited' }; return a; } }; }
    // mic: a microphone; window.hear(text) is what the recogniser understood
    if (mic){ let fin, st; caps.dictation = { onPartial(){}, onFinal(f){ fin = f; }, onState(f){ st = f; }, start: async () => st({ state: 'listening' }), stop: async () => st({ state: 'idle', reason: 'stopped' }) }; window.hear = text => fin({ text }); }
    if (!voice) delete caps.tts;
    window.claude = { use: async n => { if (caps[n] && (remote || n === 'tts' || n === 'dictation') || (n === 'sample' && caps.sample)) return caps[n]; throw new Error('no ' + n); } };
  }, { local, remote, key: page.key, answers, mic, voice });
  await p.goto(new URL(page.file, root).href);
  await p.waitForFunction(() => document.querySelector('#storageNote').textContent);
  await p.waitForTimeout(50);
  return p;
}
export function sharedCode(page, from, to){
  const s = readFileSync(fileURLToPath(new URL(page.file, root)), 'utf8');
  return s.slice(s.indexOf(from), s.indexOf(to));
}
