# The site

React pages over the files in `public/data`. The design and its reasons are in `docs/research/design-references.md`.

## Rules
- Every number on screen comes from the data or the model. Solid means recorded, hatched or dashed means the model said it.
- Colors, type and spacing are variables in `style.css`. Use them, not new ones. Below 700 px the phone's sizes apply.
- Nothing is asked for from another site.

## Add or fill in a page
1. `pages.ts` holds the address, link words, title, and `early`: files in `public/data` the page can't start without.
2. Export the page as the default from `pages/<id>.tsx`. Start with `<div className="frame">` and one `h1`.
3. `vite.config.ts` makes its `index.html`. Links between pages are relative, and `dataAddress()` finds data from any of them.

## Shared parts
| Part | File | Takes |
|---|---|---|
| `Bales` | `bale/Bales.tsx` | `bales` (each with `folds`; `per` after the amount; `model` for hatched, in three digits; `gone` for dashed boxes; `below` to draw to its scale), `unit`, `label`, `longest`, `colors`, `marked`, `onMark` |
| `Globe` | `globe/Globe.tsx` | `routes` (`from`, `to`, `amount`, `color`, `dashed`), `focus` for one country or `group` for several, `scene` (another one turns the globe and draws the arrows again), `total`, `names` (`ring` if it also resells, `small` if it is only named when behind the globe), `unit`, `label`, `onPick`, `canPick`, `about`, `marked`, `onMark`. Give `.globe` a height, and leave room under it for its key |
| `YearStrip` | `parts/YearStrip.tsx` | `history`, `years`, `unit`, `label`, `onPick` (leave it out for a picture that is not a slider), `high` for such a picture |
| `Doubling`, `DoublingAxis`, `DoublingKey` | `parts/Doubling.tsx` | one test on the axis from ¼ to 4 times: `model` (`value`, `low`, `high`), `happened`, `normal`, `label`. The axis can name other lines (`ticks`), and the key can say what each mark means (`means`) |
| `Similar` | `parts/Similar.tsx` | one country's line against similar ones, on the same axis. `linesOf` in `pages/scorecard/lines.ts` makes the lines. `averaged` is the change over the years compared, which an arrow names if the line leaves the picture |
| `Table` | `parts/Table.tsx` | `caption`, `head`, `rows`, `foot`, `first` (how many rows before "Show all"), `beside` (more buttons), `marked`, `onMark` |
| `PlacePicker`, `YearPicker`, `Either` | `parts/` | a value, `onPick`, and the choices. `PlacePicker` also takes headings (`under` on a place), `says` for a value that is not in the list, `search`, and `link` for a line of text instead of a box |
| `PlaceName`, `Said`, `Failed`, `Waiting`, `Download` | `parts/small.tsx` | the stencil name (`sizes`, the largest first, and `as="p"` where a question is the heading), words for screen readers, trouble with a retry, waiting, a CSV file |
| `useTrade(years)`, `useView()` | `parts/hooks.ts` | the data for some years, and the view kept in the address |
| `useSliding(amounts)`, `useCalm()` | `parts/motion.ts` | numbers that slide to new values, and "reduce motion" |
| `useSize()`, `useNarrow()` | `parts/measure.ts` | a `ref` and the size of the element it is given to, and whether the phone's layout applies |

`marked` is the id being pointed at. Give one state to the bale, the globe and the table, and they dim together.
The same bale twice on a page needs the same `longest`, so that lengths can be compared.

The film on the front page (`pages/globe/Film.tsx`) is in `public/film/`, with its captions and its first picture. Its
length is in the heading and in a link, and a test compares them with the file. `#film` at the end of a link leads to it.

`silent.mp4` beside it is the film that the README links to. `scripts/video.ts` makes it.

## Pure functions, tested in `tests/site.test.ts`
- `data.ts`: `partners`, `routes`, `history`, `largerSide` answer questions from the files. `once` keeps files and forgets failures.
- `facts.ts`: everything the page says about a place (`placeFacts`) or the world (`worldFacts`).
- `words.ts`: the sentence. It says so when a fall starts from an unusually high year. `numbers.ts`: `amount` for sentences, `brief` for tables, `onScale` for keys, `percent`, `share`, `threeDigits` for what the model says.
- `changes.ts`: a change as a label or in a sentence, and its place on the doubling axis. Tested in `tests/story.test.ts`, with the words of the scorecard, the story and the method page.
- `pages/method/words.ts`: figures from `data/*.csv`, which go into the page when it is built, and from the scores.
- `rows.ts`: folds and table rows in one order, and `toCsv`. `places.ts`: region colors, short names, years to doubt.
- `bale/cloth.ts` and `globe/`: where every fold, wire, tag, arrow, dot and name goes.
- `link.ts`: the view and its address, `?place=KEN&years=2015-2017&side=ships&unit=dollars`.
- `pages/lab/`: what the form does to a scenario (`form.ts`), its link, groups, sentences (`say.ts`), notes, tables and CSV file. `answer.ts` picks numbers out of the model's outcome. Tested in `tests/lab.test.ts`.

## Worth knowing
- `globe/picture.ts` works out every arrow, dot and name in pixels. `Flat.tsx` and `live.ts` both draw exactly that, so
  nothing jumps when WebGL takes over. The live globe is its own chunk and draws only when something changes.
- The globe differs from the design file in five ways, because the drawn thing asked for it:
  - It comes up to 4 times nearer for a place that trades with its neighbors (`bestLook` in `globe/sphere.ts`).
  - An arrow to or from the far side stops at the globe's edge, and the place is named there, however small its share.
  - Names have white around the letters, not a box. One never stands nearer to another place's dot than to its own
    (`globe/names.ts`), and is left out if it has nowhere else to go.
  - The scale of the arrows and "Also resells" are in the key under the globe (`samplesOf` in `globe/picture.ts`).
  - On a phone, Buys or Ships and Tonnes or Dollars come after the globe, so that its top shows on the first screen.
- The other pages differ from it too, for the same reason:
  - The story's heading is its question. What the marks on the scorecard mean, and what "Can't tell" means, is said once,
    beside the answer, and a row gives its reason only if it was judged. A ban's row draws only what happened, because the
    model says the same of every ban.
  - The line that stays on top of a phone in the lab says who and how much, not the old amount.
  - The method page has a list of its parts beside the column, and draws the ranges of the six numbers.
- The lab shows the question the model has answered (`answer.ask`), not the one on the form, so a name never stands over
  another country's numbers. `pages/lab/model.ts` asks for 1 run while a slider moves and for 400 once it has rested.
- In Windows' high contrast every drawing keeps its colors on white, by one rule in `style.css`. An icon is told from a
  drawing by its `currentColor`. A bar that shows what is on is a border there, because shadows are taken away.
- Safari's canvas gives narrow letters the width of normal ones. `textWidth` in `parts/measure.ts` corrects it.
- "Also resells" is one rule for every country (`alsoResells` in `places.ts`), and the method page states it.
- Some records look incomplete: Rwanda's for 2023 and 2024, and US shipments to Pakistan in 2024 (`doubtfulYears`). No
  sentence rests on them.

## Checks
`npm test` and `npm run test:e2e`. The second builds the site and opens it from `/bale/` in the Chrome that is installed,
on port 5187, at 1280 by 800 and 375 by 812. `node tests/e2e/serve.ts` serves `dist/` the same way.
