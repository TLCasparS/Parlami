# Parlami

A speaking partner for practising Italian and French (*Parlami* / *Parle-moi*). You answer the tutor's questions out loud, see exactly what you said, unedited, and get corrections plus suggestions for sounding more natural.

## What it does

- **Free speaking with a verbatim transcript.** Recording runs until you stop it, even through long pauses. The transcript isn't silently corrected, so your mistakes stay visible.
- **Corrections and natural phrasing.** Errors and unnatural phrasing are highlighted, each with the fix, the rule and the language it probably carried over from. Then you see your whole answer the way a native would say it.
- **Mistake patterns.** Recurring mistakes are grouped by the rule behind them, with error rates over time. "Practise this" steers the next questions toward a pattern.
- **Words you talk around.** When you describe a word instead of naming it, the app suggests the precise word and tracks it until you use it naturally.
- **Lessons.** A short scene with new vocabulary and structures, then a conversation that ticks items off as you use them.
- **Vocabulary tracker.** Every word you use correctly is counted. Misused words are tracked separately. You can explore alternatives for any word and check your coverage of a topic.
- **Role-play.** Twelve situations (the wrong plate, the last train, seeing a flat…) or one of your own. The tutor plays a character with a mood and a hidden complication, you have three goals. Corrections stay folded until the scene is over; then you see which goals you reached, your best line and what a native would have said. "I'm stuck" gives an idea and two ways to begin.
- **Exercises.** Short sentences to say out loud, written for the patterns you get wrong: change a sentence, say one, answer a question. Missed ones come back at the end and go into the review. A pattern returns after 1, 3, 7, 16 or 35 days, or at once if the mistake shows up in conversation again, and you see how often it happened in free speech before and since.
- **Listening.** A short text you only hear. You tell it in your own words, see what you understood and missed, then repeat it sentence by sentence and see which words came through. Where there is no voice, you read it once and then it disappears.
- **Tell it three times.** The same story in two minutes, one and a half, one. Corrections and sharper wordings come after the first round; at the end you see your words a minute and what you fixed.
- **Sounds.** Pairs such as *pala / palla* or *vent / vin*: first tell them apart, then say them and see which one was understood.
- **Quick replies.** Eight everyday moments to answer at once. You see how long you took to begin and what a quick native would have said.
- **Words in use.** Words you collected but never used, put into a little story; then again from memory.
- **Speaking check.** Three questions without help and an estimate of your level, with reasons, to compare over the months.
- **Practice page.** What is next today, days in a row, this week against the week before, and mistakes that have gone quiet.
- **Review.** The same material as flashcards inside the page: your mistakes, the words you talked around and your lesson vocabulary, up to ten new cards a day, repeated at growing intervals (1, 3, 7, 16 days and so on). It needs no Anki, no computer and no call to Claude.
- **Anki export.** Cards from your real mistakes, practice sentences for your weak patterns, missing words and lesson vocabulary.
- **Text-to-speech** for the tutor's questions and the corrected sentences.

## Versions

| Path | For |
|---|---|
| `index.html` | Italian and French, explanations in English, German or Spanish |
| `para-hispanohablantes/index.html` | Italian for native Spanish speakers, with the interface and explanations in Spanish |
| `parle-moi/index.html` | French only, learning from English or Spanish. Adds a course view (films, books and themes from class) and a grammar tree that grows as you use structures correctly |

## How it runs

Each version is a single self-contained HTML page built as a **Claude artifact**. Speech recognition, the tutor's voice, Claude's feedback, saved progress and file downloads come from the artifact runtime through `window.claude.use(...)` (`dictation`, `tts`, `sample`, `db`, `user`, `downloads`).

So the page works when published as an artifact on claude.ai. Opened as a plain file or hosted elsewhere (for example GitHub Pages), it loads and you can type, but you get no feedback, no voice input and no saved history.

To run it under your own Claude account, upload the HTML file to Claude and ask it to publish the page as an artifact with these capabilities: `sample`, `tts`, `dictation`, `db`, `user`, `downloads`.

## Tests

```
npm install
npx playwright install chromium
npm test
```

The tests open each page in a phone-sized browser with a stand-in for the claude.ai runtime. They cover the review, the role-play, the exercises and the practice page, with scripted answers in place of Claude's, and check that no view runs off the side of the screen. The review, role-play, exercise and practice code sits in all three HTML files and must stay identical (only the review texts, `RT`, and the switch `inSpanish` differ); a test checks this.

## Ideas for a standalone version

To run outside claude.ai (desktop .exe or Android), replace the runtime capabilities:

- `sample` → Anthropic API
- `dictation` → local Whisper or a CTC model without a language model, which keeps grammar errors in the transcript
- `tts` → system voices
- `db` → local storage
