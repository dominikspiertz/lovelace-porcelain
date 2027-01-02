# AGENTS.md

Porcelain is a UI kit for Home Assistant: a theme, sixteen optional cards (attention, climate,
consumers, devices, lamp dial, energy, energy history, energy ranking, energy used, greeting, heading,
power, rooms, standby, tile, weather) and a strategy that builds the Home dashboard. It is meant to be
installed by anyone, so nothing in `themes/` or `src/` may depend on one particular home.

## Commands

| Command               | Effect                                                                                |
| --------------------- | ------------------------------------------------------------------------------------- |
| `bun install`         | Install the packages                                                                  |
| `bun run lint`        | Biome for TypeScript and JSON, Stylelint for CSS (`lint:fix` fixes)                   |
| `bun run typecheck`   | TypeScript                                                                            |
| `bun run test`        | The specs with their coverage, at least 90 % in every file                            |
| `bun run test:e2e`    | Playwright against the built files in the test home; starts it first                  |
| `bun run test:visual` | Compare a few pictures, drawn by a browser in a container; starts all it needs        |
| `bun run build`       | Write `dist/`; a release adds `--version 0.2.0`                                       |
| `bun run screenshots` | Write the pictures of the README from the test home; run `e2e:reset` before and after |
| `bun run e2e:up`      | Build and start a Home Assistant with made-up devices on port 8124                    |
| `bun run e2e:down`    | Stop it and keep its data                                                             |
| `bun run e2e:reset`   | Delete it with its data, the next start begins from nothing                           |

`lint`, `typecheck` and `test` must pass before anything is committed.

`test:e2e` needs the browsers of the installed Playwright version. Once after each update of it:
`bunx --bun playwright install --only-shell`.

## Commits and releases

- [Conventional Commits](https://www.conventionalcommits.org), one line without a body, in the
  imperative and in lower case: `feat(tile): show the battery`. One concern per commit, and a package
  comes with the feature that first uses it.
- The type decides the release: `fix`, `perf` and `refactor` are a patch, `feat` is a minor, a `!` is
  a major, also below 1.0. `chore`, `ci`, `docs`, `style`, `test` and `build` release nothing.
- One trunk with short-lived branches, merged by fast-forward only.
- A release is a tag such as `0.2.0`, made by the release job. Never raise the version in a file: the
  build writes it into the first line of `porcelain.js`.
- `.github/workflows/ci.yml` runs the checks, and on a tag it publishes everything in `dist/` with
  checksums and an attestation. Only the job that publishes may write, and it runs no package.
- The Marketplace takes `porcelain.js` and the files beside it from the release. `dist/` is never committed.
- Renovate raises packages and the image of the test home. An image has a version and a digest.

## Layout

| Path                              | Content                                                                                                                               |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `.github/`                        | The pipeline and the forms for issues                                                                                                 |
| `docs/`                           | The options of the cards and of Home. The README is for people who use Porcelain; what only a developer needs is in `CONTRIBUTING.md` |
| `assets/`                         | The font with its stylesheet and license, copied into `dist/` as it is                                                                |
| `css-plugin.ts`                   | PostCSS for the build and the specs: nesting, the prefix, class names                                                                 |
| `themes/porcelain.yaml`           | Colors, radius, shadows and font, light and dark                                                                                      |
| `src/main.ts`                     | The only place that registers cards, icons and the strategy in Home Assistant's globals                                               |
| `src/globals.d.ts`                | The types of those globals and of Home Assistant's events                                                                             |
| `src/<feature>/`                  | `climate`, `control`, `device`, `energy`, `header`, `home` and `weather`, each with what only it needs                                |
| `src/shared/`                     | What more than one feature uses, with `i18n/`, `icons/` and `theme/`                                                                  |
| `docker-compose.yml`, `e2e/`      | The Playwright tests, one file per topic, and a disposable Home Assistant, whose data is in a Docker volume                           |
| `e2e/fixtures/`                   | The steps that tests share: a dashboard of their own, the card picker, the editors, the server behind the page                        |
| `e2e/home-assistant/`             | Its configuration, `create-home.ts`, which creates a user and the dashboards, and `devices.ts`, one device of every kind              |
| `e2e/visual/`                     | The pictures to compare and the test that draws them                                                                                  |
| `e2e/home-assistant/integration/` | For the e2e tests only: made-up devices and weeks of statistics. One file per kind of entity is a rule of Home Assistant              |

- A feature and `shared` have three kinds of folders: `components/<Name>/` for everything that draws,
  a card or a part of one, `controllers/` for reactive controllers, and `utils/` for plain functions.
- A component is `Tile/Tile.ts` with `Tile.css`, `Tile.schema.ts` for its options, `Tile.types.ts` for
  its types, and `Tile.int.spec.ts`.
- No `index` files and no re-exports: import from the file itself. Biome refuses both.
- A component starts in its feature and moves to `shared` when a second one needs it. A feature does
  not import from another one.
- Before writing a helper, look in the packages that are there: es-toolkit, date-fns, d3-shape, clsx,
  custom-card-helpers (Home Assistant's types, `fireEvent`, `computeDomain`).

## Components

- Lit 3 with TypeScript decorators, the library Home Assistant itself is built with, bundled into
  `porcelain.js`. Read <https://lit.dev> and <https://contributors.home-assistant.io/frontend/custom-ui/>
  before inventing something. No `ha-*` element except `ha-card`, `ha-icon` and `ha-form`: they change
  without notice.
- Cards extend `Card`, which holds the styles, the checked options and the decision when to draw. Do not
  add a second level. A card names its `schema`, the entities it shows in `entityIds` and its `render`.
  Rooms and devices are looked up in `readRegistry`, which does not run for a mere state.
- Options are described once, as a zod schema. The type comes from it, and so does the error message.
- Repeated work is a reactive controller (`Refresh`, `RowFiller`), loading is a `Task`.
- Data goes down as properties, events go up. Never use `unsafeHTML`: Lit escapes every text.

## Tests

- `<name>.spec.ts` stands beside a function, `<Card>.int.spec.ts` beside a card and draws it with its
  real children, `<Part>.snap.spec.ts` beside a part that only draws and that no one can read or
  operate. `e2e/` checks what needs a real browser: layout, icons, font, contrast, Home Assistant.
- A card is tested as a person meets it: find by role, name or text with `screen` of
  shadow-dom-testing-library, act with user-event, check with jest-dom. No `querySelector`, no private
  field, no class name.
- Only Home Assistant's server and the clock are replaced: `spyOn(hass, 'callWS')` with a `Once`
  answer, and `setSystemTime`, which the file resets itself.
- `src/shared/utils/testing/` has the only fixtures: an empty home, an entity and the rows of a meter. A test
  states what it is about itself. No helper in a spec, repeating three lines is fine.
- One `expect` per `it`, with what the tested call returns in `result` first. Titles say what a person gets.
- `*ByShadowRole` reads a name only up to the next shadow root. Ask for the text inside it instead.
- `--bun` stays in the command: without it Playwright runs in Node.js. After a failure,
  `bunx playwright show-report` shows every step. The folders it writes are never committed.
- Bun leaves a file that no spec loads out of the coverage. `main.int.spec.ts` loads all cards.

### In the browser

- The e2e tests run in Chromium, Firefox, WebKit and an iPhone, all signed in once by
  `e2e/sign-in.setup.ts`, against one Home Assistant. Chromium runs all of them, the other three what
  can differ between browsers.
- A new test runs in all four. Give it `{ tag: engineIndependent }` from `fixtures/tags` only if both
  hold: what it checks comes from our code (data, options, sums, wording), and every step it takes
  there, such as a dialog, a menu or a tap, is also taken by a test of all four. Layout, size, font,
  color, CSS, SVG, scrolling, touch, pointer, keyboard, focus, dialogs, animation, `Intl` formats and
  accessibility differ between browsers. When in doubt, leave the tag out.
- To add a test, open the file of its topic, or start `e2e/<topic>.e2e.ts`. Take `test` from
  `fixtures/test` and ask for what you need: `dashboard` creates a dashboard for this test alone and
  deletes it afterwards, `cardPicker`, `cardEditor` and `homeOptions` operate the dialogs,
  `homeAssistant` sets a device before the test and says what has arrived at the server, `findFaults`
  runs axe. A step that a second file needs becomes a fixture.
- Take devices from `home-assistant/devices.ts`. A new kind is made up in `integration/` and gets an
  entry there; it then also stands on the page **All kinds** of the test home, to click through.
- A test that changes a device sets it to a known state first and holds a `lock` with its `entity`,
  since all browsers share it. A test never relies on what another one has left.
- Find by role or text, and let `expect(locator)` or `expect.poll` wait: no fixed pause, no retry. An
  element name only for what has neither, such as an icon. After a change, reload or ask the server: the
  page alone may show what was only wished for.
- `test.use({ locale: 'de-DE' })` gives a test its language. Home Assistant follows the browser as long
  as its user has not chosen a language, so no setting is shared.
- `e2e/languages.e2e.ts` goes through every language of `src/shared/i18n/i18n.ts` by itself, on a computer
  and on a phone (Chromium and the iPhone): `findMisfits` names each text that is cut off, leaves its box or breaks inside a word,
  and `findMissingCharacters` each character that the font lacks. Shorten the text first, change the
  layout only where the layout is at fault. Home Assistant's own tiles shorten a long state with `…`,
  which the test leaves out.
- What a layout promises is measured with `boundingBox`: no gap, beside or below each other, 44px to
  tap. Such a test says what is wrong and holds in every browser. Never measure what is only taste.
- What only an eye can judge is a picture. Keep them few: `e2e/visual/` has the views of a device in
  light and dark. They are drawn in Chromium in a pinned container, because fonts and shadows differ
  between systems. Only the owner approves a picture: look at it, then commit it. After a wanted change
  run `bun run test:visual --update-snapshots`. They are not part of `test:e2e` or of the pipeline.
- axe finds missing names and weak contrast, not whether something looks good.
- After a change in `integration/` or `themes/`, run `bun run e2e:down` before the tests: Home Assistant
  reads both only when it starts.

## Rules

- Use built-in cards wherever they can do the job well. Custom code is limited to the sixteen cards and the weather badge of Home.
  The two history cards replaced Home Assistant's graphs, whose legend, grid and overlapping curves
  could not be read on a phone. Do not bring those back.
- Home is generated, never listed: it contains no entity id that does not come from the registries, the
  energy settings or the options. It returns plain sections and cards, so that **Take control** leaves
  something anyone can edit.
- Home is designed for the phone first. Favorites and rooms are plain sections under Home Assistant's
  own heading card, without a background: tiles are boxes already, and a box around them only adds
  noise. A room has exactly two rows of tiles on wide pages, rooms with dials come first, and each row
  of dials is as tall as three rooms. Switch and slider are tiles of two rows; `arrangeTiles` sets the
  small ones beside them. `src/home/utils/layout.ts` widens a room where a gap would remain; its spec
  checks many numbers of rooms. Page columns and tiles share one gap, so all edges stand on common
  lines, and every heading begins 4px inside them.
- A static `grid_options` cannot fit both three page columns and two. The rooms card asks
  `RowFiller`, which gives it the whole row where it would stand alone in it.
- Home is built again when a room, a device or the language changes (`shouldRegenerate`).
- A chart shows one curve per row, named beside it, without a grid or a legend. Reading a point in
  time goes through `Scrub`, which must leave vertical scrolling to the page.
- Colors come from theme variables only, so the cards work with any theme.
- The font is served from the Home Assistant instance, never from a third party.
- Every text a card shows comes from `src/shared/i18n/`, with every language complete, see
  `docs/languages.md`.
- Every new feature answers one question: does it load or compute? If so, it has a loading state, see
  [Loading](#loading). What draws straight from a state or a registry has none.
- Every state is designed: loading, on, off, not reachable, missing entity, failed history. A card
  never shows an old or assumed value as the current one; without a value it shows `–`.
- Color marks what needs attention. A normal value has no color of its own. Blue means now, on or
  chosen. Red is for what gets worse by waiting, amber for the rest.
- Marks that carry data, such as past bars, use `--pc-theme-mark` (3:1 on a card). `--pc-theme-tick`
  is for decoration only.
- Icons are aligned by their body, not by their outer box: body left edge at x 3, figure between
  y 4 and y 20, one stroke width, parts such as a spout may stick out. The comment in
  `src/shared/icons/icons.ts` has the details. `icon-set.ts` offers the same drawings to Home Assistant's
  own cards as `porcelain:<name>`; Home gives every tile one, so lines and filled icons never mix.
- Rooms and devices are read from Home Assistant's registries, never from a list in the code. When a
  choice is not clear, such as two thermometers in one room, a card asks for it instead of guessing.
- Compare like with like: a running week only against the same hours of the week before.
- Figures from statistics say until when they reach. A gap stays a visible gap.
- States, units and number formats come from Home Assistant (`formatEntityState`, and
  `formatReading` for calculated numbers).
- YAML: properties in alphabetical order, block style, two spaces.
- `/local` files are cached for 31 days. After a build, reload the test home page without the cache.
- Check every visual change in the test home at phone and desktop width, light and dark.
- After a change to a formula in `e2e/home-assistant/integration/model.py`, run `bun run e2e:reset` so that the
  past is written again.
- The test home binds to 127.0.0.1 only and lets local requests in without a password. Never expose it.

## Loading

- A card shows placeholders only while it has nothing to show. When it asks again, what is there
  stays. What arrived before shows again at once, but only under its own name: figures of last week
  never stand under this week.
- Nothing moves when the figures arrive. The size of a card follows from what is known before them:
  its options, the registries, the energy settings. `recallPreferences` gives the settings as anybody
  on the page has last seen them, so a list knows its rows before it knows its figures.
- What is known is written at once, such as a label, a unit or a set price. `renderSkeleton` stands
  only for the figure. `renderSkeletonText` takes the width of real words where a line can break.
- What only the figures decide changes the words in a line, never the number of lines. Two outcomes
  share one place, as in the price line, which names either its source or what was charged. A sentence
  that may take the place of a figure is as short as the figure's own line.
- A line that can be empty keeps its height with `min-block-size` in the unit of its text, never with
  a number that was measured.
- Where the size cannot be known, say so in the pull request instead of hiding it: a device without any reading,
  a longer sentence at 320px, fewer days in a forecast.
- `aria-busy` stands on the card, placeholders are `aria-hidden`, and the controls stay in use. They
  appear after `--delay-skeleton`, so a quick answer does not flash, and stand still with reduced
  motion.
- After a failure or an empty answer comes the usual text, never an endless placeholder.
- `e2e/loading.e2e.ts` measures each card before and after. `holdAnswers` keeps the figures back and
  can change an answer on its way. What depends on the data gets a test with that data: the test home
  has a different average price only after a full hour, and a test must not wait for that by chance.

## CSS

- Write names without a prefix: `.tile`, `var(--space)`. The build puts `pc-` before every class and
  variable, and `css-plugin.ts` is the only place that names it. Variables of Home Assistant keep
  their name.
- BEM, nested under the block: `&__body`, `&--daily`, never a full name, a tag or an ID. Stylelint
  enforces it. In TypeScript, `.tile__body` is `css.tileBody`.
- A block never sets its own margin. Its parent does, on one of its own elements, which can be the
  class it puts on a child: `<porcelain-stats class=${css.energyStats}>`.
- Every value is a variable from `src/shared/theme/theme.css`; add a missing one there first. A value
  that a card calculates arrives as a custom property in `style`, with the prefix.
- `src/shared/theme/` is the only place for `:host`: `theme.css` has the variables, `base.css` the
  standard look of every element, `card.css` that of a card. Stylelint refuses it elsewhere.
- `--theme-*` in `theme.css` is `--pc-theme-*` in `themes/porcelain.yaml`, which has no build. Each role
  has a fallback, so the cards work with any theme.
- `themes/porcelain.yaml` holds the palette, each color under its "Name that Color" name (`pc-<name>`,
  looked up at chir.ag/projects/name-that-color, a second one with its OKLCH lightness),
  and gives Home Assistant's variables their values through YAML anchors. They cannot be `var()`: Home
  Assistant calculates further colors only from hex values. The palette comes first in the file,
  since an anchor must stand before its use. Light and dark are `modes`, not `light-dark()`.
- Home Assistant sets the page to 14px, so its `rem` is smaller than usual. In `theme.css` sizes are
  multiples of `--rem`, which is 16px there and still follows a changed text size.
- A parent changes the look of a component through a custom property, never through its class names.
- Safari places an absolute element wrongly directly inside a size container that starts without a
  width: use a shared grid cell instead. It also squeezes the round end of a path without a length
  under `non-scaling-stroke`: see `dot` in `Trace.ts`.
- `@container` stands last in its block, adds to the narrow look (`>=`) and uses only the widths listed
  at the end of `theme.css`. A modifier sets a variable of its block. Text at 200 % must stay whole: a number never breaks away
  from its unit.
- Before finishing: lint, then check Chromium, Firefox and WebKit at phone and desktop width, light
  and dark. Say what was not checked.
