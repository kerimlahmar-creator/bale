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

**Running** (Dec 22, 13:20)
1. Research, run wf_7b1fe330-6fc: three files done, `policy-events.md` nearly, then a fact-checker.
2. Model, run wf_965c9e99-8b8: TypeScript and Python builders, then a cross-checker, then an economist. They may not run real events.
3. Site base: look, bale, globe, country page, then a designer checks it.
4. `scripts/fetch-special-rates.mjs`, saving to `data-raw/wits-special/` (safe to restart).

**Next, in this order**
5. `scripts/build-special-rates.mjs`: turn the answers into `data/special-rates.csv` (iso3,year,asked,share,suppliers), then rerun `scripts/find-changes.ts`.
6. Write `src/model/events/known.json` from `policy-events.md` in the shape of `KnownEvent` in `scripts/score.ts`. Rerun find-changes. **Commit both, and put that hash on the scorecard, before running `scripts/score.ts` without --pretend.**
7. Today's duties for the lab: `public/data/duties.json` from `data/duties.csv` plus the per-kilo rates in `policy-events.md` (it found a US Commerce table of them).
8. Score. Write `docs/SCORECARD.md`. An independent Python copy of the scoring and the epsilon estimate (MODEL.md 10.6).
9. Site, second half: lab, Rwanda story, scorecard, method, on the shared parts in `src/site/README.md`.
10. Review rounds: economist, designer, code reviewer, first-time visitor. Then README, license, citation, Pages workflow.

## For the owner
- Nothing yet.
