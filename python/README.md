# The Python version

The model a second time, written from [docs/MODEL.md](../docs/MODEL.md) and the tables in `data/` without looking at the website's code. If the two disagree, one of them has a mistake or MODEL.md is unclear. If they agree, a mistake in MODEL.md itself could still be in both.

MODEL.md changed after this version was written. Each route got its own choke price (section 7), an exporter's own ban now holds whatever the importer does (section 4), and an exporter that loses every buyer counts as a price of zero (section 6). Later a route was compared with its own other years when weights are repaired (section 2), and choke prices got a lower limit of 1.5 (section 7). The last one is the rule for odd weights of December 23, 2026: the ones to replace are listed in `data/weights-checked.csv`, and both versions read that list (section 2). Those six changes were made here by someone who had seen both versions, so on these points they check each other less strictly than on the rest.

It needs [uv](https://docs.astral.sh/uv/), which installs the rest. In this folder:

```sh
uv run pytest                # the checks in section 12 and a few more, about 40 seconds
uv run make_cross_check.py   # writes tests/fixtures/cross-check.json for the website's tests, about 30 seconds
```

The scoring was written a second time in the same way, from section 10 before looking at the website's version. That found mistakes in the first one, which were fixed before any real score was seen.

```sh
uv run python -m bale.score --real scores.json   # every policy change on the scorecard, about a minute
uv run python -m bale.found                      # the tariff changes that the rules of section 10.1 pick
uv run python -m bale.epsilon                    # the estimate in section 10.6
```

A made-up scenario, a 25% duty by Iceland on used clothes from everywhere (`uv run python`):

```python
from bale.changes import duty
from bale.data import load_base
from bale.model import Params, run

outcome = run(load_base([2021, 2022, 2023]), Params(), {}, [duty(["ISL"], "all", 0.25)])
outcome.importers.loc["ISL"]
outcome.exporters.sort_values("sellers_gain")
```

| File | What it is | Section of MODEL.md |
|---|---|---|
| `bale/data.py` | Reads BACI, repairs weights, averages three years | 2 |
| `bale/changes.py` | The four kinds of change | 4, 6, 7 |
| `bale/model.py` | Duties, buyers, sellers, the prices that clear every market, and the results | 4 to 8 |
| `bale/found.py` | The search for every big tariff change on record | 10.1 |
| `bale/score.py` | The model's answers beside what happened, and the scores | 10.2 to 10.4 |
| `bale/epsilon.py` | What the data say about `epsilon` | 10.6 |
| `tests/` | The checks, and a second and third way to find the prices | 12 |
| `tests/trial/` | Made-up policy changes, and the scores the website's version gives them. Both versions have to agree | 10 |
| `make_cross_check.py` | 50 made-up scenarios for the website's version to match, 15 of them at the edges | 12 |
