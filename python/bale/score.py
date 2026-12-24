"""Sections 10.2 to 10.4 of docs/MODEL.md: what the model says about past policy changes, beside what happened.

This is the scoring a second time, written from MODEL.md before looking at scripts/score.ts, so that a mistake in
either one shows up as a difference between the two.

    uv run python -m bale.score tests.json scores.json   for made-up tests, {"known": [...], "found": [...]}
    uv run python -m bale.score --real scores.json       for the real ones, once the rules are settled

Every change here is a natural logarithm: 0 is no change, -0.7 is half and 0.7 is double.
"""

import json
import sys
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass
from functools import cache
from itertools import repeat
from pathlib import Path

import numpy as np
import pandas as pd

from bale.changes import duty
from bale.data import DATA, load_base
from bale.found import EVENTS, LEAST_IMPORTS, big_moves, known_events, year_of, yearly_tonnes
from bale.model import Market, Params, eu_members, make_policy, simulate

LAST_YEAR = 2023  # section 10.2: 2024 is not used in any window
FEWEST_CONTROLS = 5  # section 10.3: with fewer in the region, the whole world is used
FEWEST_TESTS = 3  # section 10.4: a smaller set gets no score
LEAST_LEFT = 0.01  # section 10.4: trade below 1% of the base counts as 1%, because zero has no logarithm
DRAWS = 400  # section 9
REPEATS = 2000  # section 10.4, points 5 and 6
SEED = 6309

# Section 9: the low and high of every number that moves tonnes. The middle ones are in `Params`.
RANGES = {
    "sigma": (1.1, 2.6),
    "epsilon": (0.5, 2.0),
    "eta": (0.1, 1.5),
    "choke": (4.4, 9.8),
    "freight": (0.035, 0.29),
}


@dataclass(frozen=True)
class Case:
    """One country in one change of policy. A change that several countries made together gives several cases."""

    id: str
    set: str  # "known" or "record", the two sets of section 10.1
    country: str
    year: int  # Y, the year the policy took effect
    first: int  # the first full year with the policy
    last: int  # the last year that may be measured
    before: dict  # the duty in the base years, for each country that changed its rules
    changes: list
    seen: bool = False  # the result was known before the model was written, so it is no test
    own_records: str | None = None

    @property
    def base_years(self):
        return [self.year - 3, self.year - 2, self.year - 1]

    @property
    def window_years(self):
        return [year for year in range(self.first, self.first + 3) if year <= self.last]

    @property
    def is_ban(self):
        return any(change["kind"] == "ban" and self.country in change["importers"] for change in self.changes)


# Section 10.2: from the two lists of tests to the years to measure.


def cases_from_known(events):
    """Set A. An event that is not clean is only listed, so it gives no case."""
    cases = []
    for event in events:
        if not event["clean"]:
            continue
        year = year_of(event)
        began_in_january = event["effective"][5:7] == "01"
        for country in event["score"]:
            cases.append(
                Case(
                    id=event["id"] if len(event["score"]) == 1 else f"{event['id']}-{country}",
                    set="known",
                    country=country,
                    year=year,
                    first=year if began_in_january else year + 1,
                    last=min(event.get("until", LAST_YEAR), LAST_YEAR),
                    before=event["before"],
                    changes=event["changes"],
                    seen=event.get("seen", False),
                    own_records=event.get("ownRecords"),
                )
            )
    return cases


def cases_from_found(changes):
    """Set B. The database gives only a year, so that year counts as the first full one."""
    return [
        Case(
            id=change["id"],
            set="record",
            country=change["country"],
            year=change["year"],
            first=change["year"],
            last=LAST_YEAR,
            before={change["country"]: {"percent": change["before"], "perKg": 0, "rule": "sum"}},
            changes=[duty([change["country"]], "all", change["after"])],
        )
        for change in changes
    ]


# Section 10.3: what happened, compared with similar countries.


@cache
def region_of():
    """The World Bank region of each country."""
    return pd.Series(json.loads((DATA / "regions.json").read_text()))


def find_controls(case, known):
    """The countries to compare with, and whether they had to come from the whole world.

    They bought enough before, bought something in every year of the window, and had no change of their own.
    """
    first, last = case.year - 3, max(case.year + 2, case.window_years[-1])
    had_an_event = [c for event in known if first <= year_of(event) <= last for c in event["countries"]]
    moves = big_moves()
    moved_its_duty = moves.loc[moves["year"].between(first, last), "iso3"]

    imports = yearly_tonnes("importer")
    enough = imports[case.base_years].mean(axis="columns") >= LEAST_IMPORTS
    every_year = (imports[case.window_years] > 0).all(axis="columns")
    # In one list and not in the other: it joined or left in between. The lists start in 1995.
    joined_or_left = eu_members(max(first - 1, 1995)) ^ eu_members(last)
    changed = imports.index.isin([case.country, *had_an_event, *moved_its_duty, *joined_or_left])
    world = imports.index[enough & every_year & ~changed]

    similar = world[region_of().reindex(world) == region_of().get(case.country)]
    return (similar, False) if len(similar) >= FEWEST_CONTROLS else (world, True)


def what_stayed(case):
    """Everyone's imports, but for the country itself imports minus exports, from its own customs records."""
    records = pd.read_csv(DATA.parent / case.own_records, index_col="year")
    years = case.base_years + case.window_years
    tonnes = yearly_tonnes("importer").copy()
    # Asking for the years by name gives an error if the records miss one.
    tonnes.loc[case.country, years] = (records["imports_tonnes"] - records["exports_tonnes"])[years]
    return tonnes


def log_change(tonnes, base_years, window_years):
    """How far each country's average over the window is from its average over the base."""
    left = tonnes[window_years].mean(axis="columns") / tonnes[base_years].mean(axis="columns")
    return np.log(left.clip(lower=LEAST_LEFT))


def wandering(changes):
    """The placebo: how far each control is from the middle of the other controls, though nothing happened there."""
    return pd.Series({country: change - changes.drop(country).median() for country, change in changes.items()})


def measure(case, controls, tonnes):
    """What happened to the country beside its controls. `tonnes` has a row per country and a column per year."""
    change = log_change(tonnes, case.base_years, case.window_years)
    first_year = log_change(tonnes, case.base_years, [case.first])
    happened = change[case.country] - change[controls].median()
    placebos = wandering(change[controls])
    normal = placebos.abs().quantile(0.9)
    return {
        "happened": happened,
        "firstYear": first_year[case.country] - first_year[controls].median(),
        "raw": change[case.country],
        "normal": normal,
        "clear": bool(abs(happened) > normal),
        "placebos": placebos,
        "baseTonnes": tonnes.loc[case.country, case.base_years].mean(),
    }


# Sections 9 and 10.4: what the model says.


def draw_params(how_many, seed=SEED):
    """Section 9: the model's numbers at random. `D` does not move tonnes, so it stays at its middle value."""
    rng = np.random.default_rng(seed)
    draws = []
    while len(draws) < how_many:
        numbers = {
            name: getattr(Params(), name) * np.exp(rng.standard_normal() * np.log(high / low) / 3.29)
            for name, (low, high) in RANGES.items()
        }
        # Section 9 draws only sigma and epsilon again. The others do not depend on them, so it comes to the same.
        if numbers["sigma"] >= 1.05 and numbers["epsilon"] <= numbers["sigma"]:
            draws.append(Params(**numbers))
    return draws


def quick_tonnes(base, params, policy):
    """The new tonnes on every route: what `simulate` in model.py finds, about twenty times as fast.

    400 draws for every case need that. The prices come from the simple step of section 6 instead of SciPy's
    search, and tests/test_score.py checks that both end up in the same place.
    """
    market = Market(base, params, policy)
    # A route with no base trade stays at zero (section 11), just like a banned one.
    open_routes = (market.value > 0) & ~policy.banned
    log_price = np.zeros(len(market.value))
    while True:
        now = market.respond(np.exp(log_price), open_routes)
        # A seller without an open route sells nothing and has no price to find.
        sells = open_routes.any(axis=1)
        demand = (market.value * now.quantity).sum(axis=1)[sells] / market.value.sum(axis=1)[sells]
        shortage = np.log(demand) - np.log(policy.supply[sells]) - params.eta * log_price[sells]
        if np.abs(shortage).max(initial=0) >= 1e-10:
            log_price[sells] += shortage / (params.eta + max(params.sigma, params.epsilon))
            continue
        # The markets clear. If a duty turns out to be as good as a ban, they have to clear again (section 7).
        closing = open_routes & policy.duty_changed & (now.route_price > market.choke)
        if not closing.any():
            return base.tonnes * now.quantity
        open_routes &= ~closing


def predict(case, draws):
    """What the model says, knowing only the base years and the policy: the middle, and the 5% to 95% range."""
    base = load_base(case.base_years)
    policy = make_policy(base, case.before, case.changes)
    before = base.tonnes[case.country].sum()

    def log_left(tonnes):
        return np.log(max(tonnes / before, LEAST_LEFT))

    middle = simulate(base, Params(), policy).importers.loc[case.country, "tonnes_after"]
    at_random = [quick_tonnes(base, params, policy)[case.country].sum() for params in draw_params(draws)]
    return {"model": log_left(middle), **middle_90_percent([log_left(tonnes) for tonnes in at_random])}


def middle_90_percent(numbers):
    low, high = np.percentile(numbers, [5, 95])
    return {"low": low, "high": high}


# Section 10.4: the scorecard.


def verdict(row):
    """Point 7: one word, by a rule, so that nobody chooses it."""
    miss = abs(row["happened"] - row["model"])
    if not row["clear"] and (row["inRange"] or miss <= row["normal"]):
        return "Can't tell"
    if row["inRange"]:
        return "In range"
    if row["happened"] * row["model"] < 0:
        return "Wrong way"
    return "Too weak" if abs(row["happened"]) > abs(row["model"]) else "Too strong"


def make_row(case, prediction, controls, whole_world, kept=False):
    """One row. With `kept` the country is judged by what stayed there, not by everything it imported."""
    row = {
        "id": f"{case.id}-kept" if kept else case.id,
        "set": case.set,
        "country": case.country,
        "year": case.year,
        "first": case.first,
        "baseYears": case.base_years,
        "windowYears": case.window_years,
        "ban": case.is_ban,
        "seen": case.seen,
        "kept": kept,
        "controls": list(controls),
        "wholeWorld": whole_world,
        **prediction,
        **measure(case, controls, what_stayed(case) if kept else yearly_tonnes("importer")),
    }
    row["inRange"] = bool(row["low"] <= row["happened"] <= row["high"])
    row["verdict"] = verdict(row)
    return row


def best_slope(model, happened):
    """Point 4: the `b` that makes the misses of `happened = b * model` smallest.

    It is a weighted median. Sort by happened / model, add up the sizes of the predictions in that order, and take
    the first where the running sum reaches half the total.
    """
    ratio, weight = happened / model, np.abs(model)
    order = np.argsort(ratio)
    running = weight[order].cumsum()
    return ratio[order][np.searchsorted(running, running[-1] / 2)]


def judge(model, low, high, happened):
    """Points 1 to 4: how close the model's answers are to what happened."""
    miss, miss_of_nothing = np.abs(happened - model), np.abs(happened)
    return {
        "inRange": int(((low <= happened) & (happened <= high)).sum()),
        "closer": int((miss < miss_of_nothing).sum()),
        "modelMiss": miss.mean(),
        "nothingMiss": miss_of_nothing.mean(),
        "skill": 1 - miss.sum() / miss_of_nothing.sum(),
        "slope": best_slope(model, happened),
    }


def fit(rows):
    """Points 1 to 6 for a list of rows. Bans and results that were known beforehand do not count."""
    rows = pd.DataFrame([row for row in rows if not row["ban"] and not row["seen"]])
    if len(rows) < FEWEST_TESTS:
        return None
    model, low, high, happened = rows[["model", "low", "high", "happened"]].to_numpy().T
    real = judge(model, low, high, happened)

    # A row per repeat and a column per event: what happened to one of its controls, picked at random.
    rng = np.random.default_rng(SEED)
    wandered = np.column_stack([rng.choice(placebos, REPEATS) for placebos in rows["placebos"]])
    lucky = np.array([best_slope(model, noise) for noise in wandered])
    perfect = pd.DataFrame([judge(model, low, high, model + noise) for noise in wandered])
    return {
        "tests": len(rows),
        **real,
        "luck": {**middle_90_percent(lucky), "share": (lucky >= real["slope"]).mean()},
        "perfect": {name: middle_90_percent(perfect[name]) for name in ("skill", "slope", "inRange")},
    }


def score(tests, draws=DRAWS):
    """Every row and every fit for {"known": [...], "found": [...]}. What is named in "takenOut" gets a row, but no score."""
    cases = cases_from_known(tests["known"]) + cases_from_found(tests["found"])
    # The model runs hundreds of times for each case, so the processor's cores share the cases out.
    with ProcessPoolExecutor() as pool:
        predictions = list(pool.map(predict, cases, repeat(draws)))

    rows = []
    for case, prediction in zip(cases, predictions, strict=True):
        controls, whole_world = find_controls(case, tests["known"])
        rows.append(make_row(case, prediction, controls, whole_world))
        if case.own_records:
            rows.append(make_row(case, prediction, controls, whole_world, kept=True))

    tested = [row for row in rows if row["id"] not in tests.get("takenOut", [])]
    fits = {
        "all": fit(tested),
        "known": fit([row for row in tested if row["set"] == "known"]),
        "record": fit([row for row in tested if row["set"] == "record"]),
    }
    for row in rows:
        del row["placebos"]  # only the fits need them
    return {"rows": rows, "fits": fits}


def real_tests():
    """The two frozen lists of section 10.1, with what was put right after the first scores (section 13)."""

    def events(name):
        return json.loads((EVENTS / name).read_text())

    right = {change["id"]: {rate: change[rate] for rate in ("before", "after")} for change in events("corrected.json")}
    return {
        "known": known_events(),
        "found": [change | right.get(change["id"], {}) for change in events("found.json")],
        "takenOut": [change["id"] for change in events("taken-out.json")],
    }


def main():
    source, scores = sys.argv[1:]
    tests = real_tests() if source == "--real" else json.loads(Path(source).read_text())
    result = score(tests)
    # An error rather than a NaN, which JavaScript could not read.
    Path(scores).write_text(json.dumps(result, indent=1, allow_nan=False) + "\n")
    print(f"Wrote {len(result['rows'])} rows to {scores}")


if __name__ == "__main__":
    main()
