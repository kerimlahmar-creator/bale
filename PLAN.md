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

**Done:** research (four files); the model twice; an economist's review and its fixes; the globe, country and method pages with a designer's round; today's duties for 190 countries, trade deals included; seven ready-made cases for the lab; license, citation, automatic testing and publishing.

**State at 17:50, Dec 22**
1. **Nothing has been scored yet.** The order is: the second scorer finishes, both scorers agree on made-up tests, everything is committed, `FROZEN` in `scripts/frozen.ts` gets that commit, and only then the scores.
2. Running: the second scorer in wf_6d79a173-e17 (`python/bale/score.py`, `found.py`, `epsilon.py`), and the second half of the site in wf_2e86b088-739 (lab, scorecard, Rwanda, then a designer).

**Next, in this order**
1. Commit the second scorer, set `FROZEN`, commit. Then `node scripts/score.ts`, `node scripts/write-scorecard.ts`, the Python scorer with `--real`, and `python -m bale.epsilon`. Report whatever they say.
2. `node scripts/forecast.ts`, once. It refuses to run twice.
3. Read the site agents' reports, look at every page, run every check, commit. Then bring `docs/research/design-references.md` up to date (1.7 globe rules, 1.12 codes).
4. Review rounds: an economist, a designer, a code reviewer and a first-time visitor. Fix and repeat until nothing serious is left.
5. README with pictures. Delete `data-raw/baci/` (2.4 GB; `scripts/extract-baci.mjs` says where it comes from).
6. If the World Bank's WITS service answers again: `node scripts/fetch-special-rates.mjs --lab`, `node scripts/build-lab-deals.mjs`, `npm run data`. Cameroon, Mozambique, Tunisia and DR Congo have no trade deals on file yet.

## For the owner
- Is "Bale" the final name?
- Should the site open on Rwanda or on the whole world?
- Two sources in `docs/research/policy-events.md` are US embassy cables that were leaked. Keep the links?
- `CITATION.cff` and `LICENSE` carry your name. The repository's address goes into the citation once it exists.
