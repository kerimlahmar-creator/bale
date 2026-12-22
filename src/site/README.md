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
| `Bales` | `bale/Bales.tsx` | `bales` (each with `folds`; `model` for hatched; `gone` for dashed boxes; `below` to draw to its scale), `unit`, `label`, `longest`, `colors`, `marked`, `onMark` |
| `Globe` | `globe/Globe.tsx` | `routes` (`from`, `to`, `amount`, `color`, `dashed`), `focus`, `total`, `names`, `unit`, `label`, `onPick`, `canPick`, `about`, `marked`, `onMark`. Fills its box, so give the box a height |
| `YearStrip` | `parts/YearStrip.tsx` | `history`, `years`, `unit`, `label`, `onPick` (leave it out for a picture that is not a slider) |
| `Table` | `parts/Table.tsx` | `caption`, `head`, `rows`, `foot`, `first` (how many rows before "Show all"), `beside` (more buttons), `marked`, `onMark` |
| `PlacePicker`, `YearPicker`, `Either` | `parts/` | a value, `onPick`, and the choices |
| `PlaceName`, `Said`, `Failed`, `Waiting`, `Download` | `parts/small.tsx` | the stencil name, words for screen readers, trouble with a retry, waiting, a CSV file |
| `useTrade(years)`, `useView()` | `parts/hooks.ts` | the data for some years, and the view kept in the address |
| `useSliding(amounts)`, `useCalm()` | `parts/motion.ts` | numbers that slide to new values, and "reduce motion" |

`marked` is the id being pointed at. Give one state to the bale, the globe and the table, and they dim together.
The same bale twice on a page needs the same `longest`, so that lengths can be compared.

## Pure functions, tested in `tests/site.test.ts`
- `data.ts`: `partners`, `routes`, `history`, `largerSide` answer questions from the files. `once` keeps files and forgets failures.
- `facts.ts`: everything the page says about a place (`placeFacts`) or the world (`worldFacts`).
- `words.ts`: the sentence. `numbers.ts`: `amount` for sentences, `brief` for tables, `onScale` for keys, `percent`, `share`.
- `rows.ts`: folds and table rows in one order, and `toCsv`. `places.ts`: region colors, short names, years to doubt.
- `link.ts`: the view and its address, `?place=KEN&years=2015-2017&side=ships&unit=dollars`.

## Worth knowing
- `globe/picture.ts` works out every arrow, dot and name in pixels. `Flat.tsx` and `live.ts` both draw exactly that, so
  nothing jumps when WebGL takes over. The live globe is its own chunk and draws only when something changes.
- "Also resells" is one rule for every country (`alsoResells` in `places.ts`). The method page should state it.
- Rwanda's records for 2023 and 2024 look incomplete (`doubtfulYears`). No sentence rests on them.

## Checks
`npm test` and `npm run test:e2e`. The second builds the site and opens it from `/bale/` in the Chrome that is installed,
on port 5187, at 1280 by 800 and 375 by 812. `node tests/e2e/serve.ts` serves `dist/` the same way.
