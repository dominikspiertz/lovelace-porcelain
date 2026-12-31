# Languages

Porcelain writes its own texts in the language set in your Home Assistant profile: Chinese
(Simplified), Dutch, English, French, German, Italian, Polish and Spanish. States, units, dates and
numbers come from Home Assistant.

A regional code takes its base language where there is no file of its own: `es-419` reads Spanish.
Everything else reads English, also `zh-Hant`, `pt` and `pt-BR`.

## Fix a text

Change it in `src/shared/i18n/<code>.json`.

## Add a language

1. Copy `src/shared/i18n/en.json` to `<code>.json`, with the code that Home Assistant uses, such as
   `sv`, `pt-BR` or `zh-Hant`.
2. Translate the values. Take the words that Home Assistant uses in this language.
3. Import the file in `src/shared/i18n/i18n.ts` and add it to `languages`. Name the language at the top
   of this page and in the README.
4. Run `bun run test`. It names every key that is missing or too much, and every broken placeholder.
5. Run `bun run test:e2e`. It shows Home, every card and the options in each language, and names every
   text that does not fit and every character that the font lacks.

## Rules for the texts

- Keep `{{…}}` and link targets such as `(/config/areas/dashboard)` as they are.
- A text with a number has one key per plural form of the language, such as `deviceCount_one` and
  `deviceCount_other`. Polish also has `_few` and `_many`. The test lists the forms that are expected.
- Write `{{count}}` in `_one` too, if the language uses that form for more than the number 1, as
  French does for 0.
- `clockFrom` and `clockTo` hold what stands before a clock time after "from" and "until", such as
  `las` in Spanish, and `clockFromOne` and `clockToOne` the same for one o'clock. `dateFrom` and
  `dateTo` do it for a time with a date or a weekday. `limitAfterArticle` and
  `limitAfterShortArticle` hold the Italian article before a percentage.
- `labelled` and `separator` hold the colon and the comma of the language. French has a protected space
  before the colon, Chinese has signs of its own.
- Keep short texts short: tile labels, the word in the knob of a dial and the figures below a chart
  have little room.
