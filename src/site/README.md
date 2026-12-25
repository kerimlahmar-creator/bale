# The site

React pages over the files in `public/data`. The design and its reasons are in `docs/research/design-references.md`.

## Rules
- Every number on screen comes from the data or the model. Solid means recorded, hatched or dashed means the model said it.
- Colors, type and spacing are variables in `style.css`. Use them, not new ones. Below 700 px the phone's sizes apply. `--wide` is how wide a page gets, and it is more on a large screen.
- Nothing is asked for from another site.

## Add or fill in a page
1. `pages.ts` holds the address, link words, title, and `early`: files in `public/data` the page can't start without.
2. Export the page as the default from `pages/<id>.tsx`. Start with `<div className="frame">` and one `h1`.
3. `vite.config.ts` makes its `index.html`. Links between pages are relative, and `dataAddress()` finds data from any of them. It adds the version of the data to the address, so that a browser never reads old files with new code.

`lost.ts` turns the front page into `404.html`, for every wrong address.

## Shared parts
| Part | File | Takes |
|---|---|---|
| `Bales` | `bale/Bales.tsx` | `bales` (each with `folds`; `per` after the amount; `model` for hatched, in three digits; `gone` for dashed boxes; `below` to draw to its scale), `unit`, `label`, `longest`, `most` (the largest bale these can be compared with, for the worth of a wire), `says` for the line that explains a bale, `high`, `colors`, `marked`, `onMark` |
| `Globe` | `globe/Globe.tsx` | `routes` (`from`, `to`, `amount`, `color`, `dashed`), `focus` for one country or `group` for several, `scene` (another one turns the globe and draws the arrows again), `scale` if several pictures share one, `names` (`ring` if it also resells, `small` if it is only named when behind the globe), `unit`, `label`, `onPick`, `canPick`, `about`, `colors` (what they stand for, right under it), `marked`, `onMark`. Give `.globe` a height, and leave room under it for its key |
| `YearStrip` | `parts/YearStrip.tsx` | `history`, `years`, `unit`, `label`, `title`, `doubts` (years with hollow columns, and why: the reason stands after the title), `onPick` (leave it out for a picture that is not a slider), `ready`, `high` |
| `Doubling`, `DoublingAxis`, `DoublingKey` | `parts/Doubling.tsx` | one test on the axis from ¼ to 4 times: `model` (`value`, `low`, `high`), `happened`, `normal`, `label`. The axis can name other lines (`ticks`), and the key can say what each mark means (`means`) |
| `Similar` | `parts/Similar.tsx` | one country's line against similar ones, on the same axis. `linesOf` in `pages/scorecard/lines.ts` makes the lines. `averaged` is the change over the years compared, and an arrow marks every year in which the line leaves the picture. Leave out `high` to fill its box |
| `Table` | `parts/Table.tsx` | `caption`, `head`, `rows`, `foot`, `first` (how many rows before "Show all"), `beside` (more buttons), `marked`, `onMark` |
| `PlacePicker`, `YearPicker`, `Either` | `parts/` | a value, `onPick`, and the choices. `PlacePicker` also takes headings (`under` on a place), `says` for a value that is not in the list, `search`, `link` for a line of text instead of a box, and `finalFocus`, where the keyboard goes after a pick |
| `PlaceName`, `Tip`, `Said`, `Failed`, `Waiting`, `Late`, `Download` | `parts/small.tsx` | the stencil name (`sizes`, the largest first, and `as="p"` where a question is the heading), a tooltip that stays inside its drawing, words for screen readers, trouble with a retry, waiting, waiting for long, a CSV file |
| `useTrade(years)`, `useView()` | `parts/hooks.ts` | the data for some years, and the view kept in the address |
| `useBack(open, close)`, `writeAddress`, `followAddress` | `parts/back.ts` | on a phone, Back closes a list or a sheet instead of leaving the page. So the address is only ever written with `writeAddress`, and followed with `followAddress` |
| `useSliding(amounts)`, `useCalm()` | `parts/motion.ts` | numbers that slide to new values, and "reduce motion" |
| `useSize()`, `useNarrow()`, `useMedia()` | `parts/measure.ts` | a `ref` and the size of the element it is given to, whether the phone's layout applies, and any other media query |
| `usePoint()`, `useOpened()` | `parts/point.ts` | where a mouse or a finger points in a drawing, and something that opens by pointing. Scrolling or the next touch closes it |
| `useFinger()` | `parts/finger.ts` | for a slider in the way of someone who only scrolls the page |
| `arrive` | `parts/keep.ts` | the `ref` of a part that links lead to, such as `rwanda/#found` |
| `keepOpen`, `wasOpen` | `parts/keep.ts` | what a reader has opened on a page, such as a test on the scorecard, for when Back leads there again |

`marked` is the id being pointed at. Give one state to the bale, the globe and the table, and they dim together.
The same bale twice on a page needs the same `longest`, so that lengths can be compared.

The film on the front page (`pages/globe/Film.tsx`) is in `public/film/`, with its captions and its first picture. Its
length is in the heading and in a link, and a test compares them with the file. The link at the top of the page plays it.
`#film` at the end of an address only leads to it.

`silent.mp4` beside it is the film that the README links to. `scripts/video.ts` makes it.

## Pure functions, tested in `tests/site.test.ts`
- `data.ts`: `partners`, `routes`, `history`, `largerSide` answer questions from the files. `once` keeps files and forgets failures.
- `facts.ts`: everything the page says about a place (`placeFacts`) or the world (`worldFacts`).
- `doubts.ts`: years to read with care ("not final", "possibly a mistake"), found by rule, with the one label for a year that the whole site uses.
- `words.ts`: the sentence. It says so when a fall starts from an unusually high year. `numbers.ts`: `amount` for sentences, `brief` for tables, `onScale` for keys, `percent`, `share`, `threeDigits` for what the model says.
- `changes.ts`: a change as a label or in a sentence, and its place on the doubling axis. Tested in `tests/story.test.ts`, with the words of the scorecard, the story and the method page.
- `pages/method/words.ts`: figures from `data/*.csv`, which go into the page when it is built, and from the scores. `pages/unctad.ts` has the tonnes behind the United Nations' map, typed in with their source.
- `rows.ts`: folds and table rows in one order, and `toCsv`. `places.ts`: region colors, short names, years that the records leave out.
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
  - On a phone the years come right under the globe, so that the arrows change in sight while the years play. Buys or Ships
    and Tonnes or Dollars come after them, beside the sentence.
- The other pages differ from it too, for the same reason:
  - The story's heading is its question. What the marks on the scorecard mean, and what "Can't tell" means, is said once,
    beside the answer, and a row gives its reason only if it was judged. A ban's row draws only what happened, because the
    model says the same of every ban.
  - On small screens the lab's form and answer each keep a line about the other on top. The form's line shows both bales
    (`SmallBales`), which move with the slider.
  - The method page has a list of its parts beside the column, and draws the ranges of the six numbers.
- The lab shows the question the model has answered (`answer.ask`), not the one on the form, so a name never stands over
  another country's numbers. `pages/lab/model.ts` asks for 1 run while a slider moves and for 400 once it has rested.
- "Start from" names a case only while everything on the form matches it (`caseOf` in `pages/lab/cases.ts`).
- In Windows' high contrast every drawing keeps its colors on white, by one rule in `style.css`. An icon is told from a
  drawing by its `currentColor`. A bar that shows what is on is a border there, because shadows are taken away.
- Safari's canvas gives narrow letters the width of normal ones. `textWidth` in `parts/measure.ts` corrects it.
- "Also resells" is one rule for every country (`alsoResells` in `places.ts`), and the method page states it.
- World trade records leave out most of some trades: what Rwanda bought in 2023 and 2024 and shipped since 2015, and US
  shipments to Pakistan in 2024 (`missingFrom` in `places.ts`). No sentence rests on them. A country that sent no report
  of its own has a note (`noReport` in `src/model/notes.ts`), because only its partners' reports are there. If that report
  has reached the UN since, too late for BACI, the year is in `late` in `countries.json`, and the note says so instead.
- Where a seller or a buyer did report, and its own list has less than half of a route, `unlisted` in the yearly files says
  so, and `lists.ts` puts it in words: for a partner with a tenth or more of what a country bought or shipped, and as a share
  for a country's own list, a group or the world. For a group and the world the share also has the trade that one side sent no
  report about (`silent`). `scripts/fetch-lists.mjs` asks the UN for the lists. No sentence says which side is right. Where
  neither list has half of a route, the mark is 5, and nobody "wrote it down". The same goes for a route that one list lacks
  and the other side sent no list for (`nobodys`).
- A report can lack one side of a country's trade, or the whole chapter that used clothes are in. Then its customs did not
  "count none". Those years are in `gaps` in `countries.json`, that side counts as `silent`, and `halfReport` in
  `src/model/notes.ts` says it. `scripts/fetch-sides.mjs` asks the UN what each report has.
- Where a country's own customs counted less than half of a yearly total, or more than twice as much, `own` in `yearly.json`
  has what they counted, and `own.ts` puts it in words for the globe, the lab and the scorecard. Such a year is "disputed", or
  "weight disputed" if only the tonnes are that far apart. `scripts/fetch-own-totals.mjs` asks the UN for the totals.
- Folds that are all of one color, like years, need `apart` on their bale: a wide gap between them, and each name in the
  middle of its own piece. Otherwise the wires look like the ends of the pieces.
- An answer for a group can hide that the tariff is a cut for some of it, or that some of it bans used clothes on paper.
  `mixedNote` and `onPaperNote` in the lab's `notes.ts` say so under the answer.
- What counts as a scored test is said once, in `src/data/scorecard.ts`, for the site and for the script that scores.

## Checks
`npm test` and `npm run test:e2e`. The second builds the site and opens it from `/bale/` in the Chrome that is installed,
on port 5187, at 1280 by 800 and 375 by 812. `node tests/e2e/serve.ts` serves `dist/` the same way.
