# Bale: build plan

A 3D globe and trade model of the world's used-clothing trade. Spin the globe to see who ships used clothes and shoes to whom since 1995, change a country's tariff or ban the trade, and watch it re-route. The model is checked against what really happened when Rwanda raised its tariff in 2016.

"Bale" is a working name: used clothes are shipped in bales.

**Who it's for:** economics professors Kerim is emailing in January, and anyone curious where donated clothes go. Tied to A Step Forward, which collects shoes.

**Owner's instructions (Dec 22, 2026):** build it as well as possible, in its own folder and repo, in a loop, without asking. Kerim publishes it.

## Rules that must hold
- Every number on the site comes from the data files or the model. Nothing is typed in by hand without a source beside it.
- Every prediction shows its range, not just one number.
- The scorecard shows every test that was run, including the ones the model gets wrong. The tests are fixed before the model is run on them, and the model is never tuned to pass one.
- Data and model are kept apart: the site always says whether you are looking at what happened or at what the model says.
- No claim about where A Step Forward's shoes go, and no personal details beyond the author's name.
- Everything runs in the browser. No accounts, no server, no keys, no tracking.
- The README says plainly that it was built with AI and what Kerim did.

## Parts
| Part | Where | What it does |
|---|---|---|
| Data | `scripts/`, `data/`, `public/data/` | Turns CEPII BACI, World Bank and Natural Earth files into small files the site loads |
| Model | `src/model/` | Solves the trade model. Plain TypeScript, no browser code, also runs from the command line |
| Check | `python/` | The same model written separately in Python from `docs/MODEL.md`. The two must agree |
| Tests of the model | `src/model/events/`, `docs/SCORECARD.md` | Real policy changes, what the model says, what happened |
| Site | `src/site/` | Globe, country view, policy lab, Rwanda story, scorecard, method |

## Done list
1. [ ] Data rebuilds from the original files with one command, and a test checks totals against BACI.
2. [ ] `docs/MODEL.md` gives every equation, number and limit, each with its source.
3. [ ] TypeScript and Python versions agree to 6 digits on 50 random scenarios.
4. [ ] Scorecard covers Rwanda and every other clean policy change found, compared with "no change" and a control-group guess.
5. [ ] Globe runs smoothly on a laptop and works on a 375 px phone; everything also works by keyboard and without WebGL.
6. [ ] Policy lab: tariff in % or $ per kg, or a ban, for one country or a group; results with ranges; a link that reopens the same scenario; a CSV download.
7. [ ] Guided Rwanda story from real data.
8. [ ] No serious accessibility problem (axe), no console errors, unit and browser tests pass.
9. [ ] Fresh reviewers (an economist, a designer, a code reviewer, a first-time visitor) find nothing serious in their last round.
10. [ ] README with pictures, how it works, limits, AI use, license and citation; GitHub Pages workflow ready.

## Log
- **Dec 22:** folder and git made; BACI 202601 (HS92, 1995–2024) downloading; four research agents and a fact-checker running.

- **Dec 22:** model rules, numbers and test rules committed before any run.
- **Dec 22:** data built: 231 places, 186,599 flows. Weights that imply impossible prices are replaced (rule in `src/data/clean.ts`, counts in `data/cleaning-report.csv`).

## Loop state
How it runs: small workflows, under 10 agents each, then check, commit, next. Usage is checked each round. Stop starting new work at 85% of the weekly limit so Quad has room, and start no new agents above about 75% of the 5-hour limit, so none die halfway.

**Done:** research (four files), the frozen test list (commit `9a320f9`: `src/model/events/known.json` and `found.json`), `scripts/score.ts` (tried only with --pretend).

**State at 17:05, Dec 22**
1. The economist's review is in and its changes to the documents, the event list and set B are committed (`8d0b428`). Its changes to the scoring code are not made yet, see below.
2. Still running: wf_16e1feb5-025 (the designer reviews and edits `src/site`) and the second scorer in wf_6d79a173-e17 (`python/bale/score.py`, `found.py`, `epsilon.py`).
3. WITS answers slowly. `node scripts/fetch-special-rates.mjs --lab` got 3 of 54 questions, then timeouts. Ask with less at once, or later. Uganda's special rates for 2004 to 2007 are also needed: rule 6 of section 10.1 A has to be checked for Uganda 2005.
4. Nothing has been scored yet.

**Next, in this order**
1. When the second scorer is done, change `scripts/score.ts`, `src/data/scorecard.ts`, `scripts/write-scorecard.ts` and `python/bale/score.py` together:
   - control countries are quiet up to `max(Y+2, end of the window)`;
   - the share score is gone;
   - the perfect-model yardstick (section 10.4, point 6): 5% to 95% of skill, slope and number in range when `y = model + a random control's change`;
   - the reason (`why`) is listed for scored events too, and `score.ts` takes its types from `src/data/scorecard.ts`;
   - the scorecard says the person who sorted the known events had seen their imports, and that set B counts for more.
   Compare the two versions again, then commit.
2. Set `FROZEN` in `scripts/score.ts` to that commit, commit, run `node scripts/score.ts`, then `node scripts/write-scorecard.ts`. Run the estimate of `epsilon` (section 10.6).
3. The lab's starting duties: `scripts/build-lab-duties.mjs` from `data/duties.csv`, `data/duties-by-hand.csv` and the special rates. Suppliers with a trade deal start from their own rate, and by default keep it when the general duty changes (a third choice beside "all" and a list for a duty's exporters). Write it in MODEL.md section 4, then in both versions.
4. A forecast on the record: Uganda's levy went from 15% to 30% on July 1, 2026, so its total from 50% to 65%. Say now what the model expects for 2027 to 2029.
5. Site: lab, Rwanda story, scorecard, method. The lab opens on "Kenya does what Rwanda did, $2.50 a kilo". Its base is 2021 to 2023, so it cannot replay Rwanda 2016. The story is about DR Congo: `public/data/rwanda.json`.
6. `yearly.json` is a fifth of the first load. Move population, income and new clothing to a second file.

## For the owner
- Is "Bale" the final name?
- Should the site open on Rwanda or on the whole world?
- Two sources in `docs/research/policy-events.md` are US embassy cables that were leaked. Keep the links?
- `CITATION.cff` and `LICENSE` carry your name. The repository's address goes into the citation once it exists.
