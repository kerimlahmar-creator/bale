"""Write tests/fixtures/cross-check.json: 50 made-up scenarios and what this version says about each.

The website's version runs the same scenarios, and the two must agree. None of them is a real
policy: every rate is random or invented. The case the model will be tested on later is kept out
too: 2013 to 2015 is never the base, and Rwanda is never picked for a random change.

The file also holds two tables that each version has typed in for itself: who was in the European Union in
each year, and the middle values of the model's six numbers.

Run it with `uv run make_cross_check.py`. The seed is fixed, so it always writes the same file.
"""

import json
from dataclasses import astuple
from pathlib import Path

import numpy as np

from bale.changes import ban, duty, export_ban, supply
from bale.data import load_base
from bale.model import Params, eu_members, run

FIXTURE = Path(__file__).resolve().parents[1] / "tests" / "fixtures" / "cross-check.json"
SCENARIOS = 50
SEED = 6309

# The website's names for the six numbers, in the order of `Params`.
NUMBERS = ["sigma", "epsilon", "eta", "choke", "freight", "newPerUsed"]

# The first year of each base, used in turn. The European Union has 15 members in the earliest,
# 28 at its largest, and 27 after the United Kingdom left.
FIRST_YEARS = [2021, 1995, 1998, 2001, 2002, 2005, 2008, 2011, 2016, 2018, 2019]


def number(rng, low, high, digits=3):
    return round(float(rng.uniform(low, high)), digits)


def random_params(rng):
    """Section 9: anywhere inside the ranges, with epsilon no higher than sigma."""
    sigma = number(rng, 1.1, 2.6)
    return {
        "sigma": sigma,
        "epsilon": number(rng, 0.5, min(sigma, 2.0)),
        "eta": number(rng, 0.1, 1.5),
        "choke": number(rng, 4.4, 9.8),
        "freight": number(rng, 0.035, 0.29),
        "newPerUsed": number(rng, 0.35, 0.63),
    }


def random_rate(rng, most_percent, most_per_kg):
    """A percentage, a part per kilo in half the cases, and a rule for combining them."""
    per_kg = number(rng, 0.05, most_per_kg, 2) if rng.random() < 0.5 else 0.0
    return number(rng, 0, most_percent), per_kg, "max" if rng.random() < 0.5 else "sum"


def some(rng, tonnes, how_many):
    """A random few of the 100 biggest traders, so that a scenario moves real trade."""
    biggest = tonnes.nlargest(100).index.drop("RWA", errors="ignore")
    return sorted(rng.choice(biggest, how_many, replace=False).tolist())


def random_change(rng, base):
    """One change by up to twelve countries, aimed at everyone or at up to twelve others."""
    importers = some(rng, base.tonnes.sum(axis="index"), rng.integers(1, 13))
    exporters = some(rng, base.tonnes.sum(axis="columns"), rng.integers(1, 13))
    at_everyone = rng.random() < 0.5
    kind = rng.choice(["duty", "ban", "export ban", "supply"])
    if kind == "duty":
        everyone = "general" if rng.random() < 0.5 else "all"
        return duty(importers, everyone if at_everyone else exporters, *random_rate(rng, 1.5, 4.0))
    if kind == "ban":
        return ban(importers, "all" if at_everyone else exporters)
    if kind == "export ban":
        return export_ban(exporters, "all" if at_everyone else importers)
    return supply(exporters, number(rng, 0.3, 2.0, 2))


def random_scenario(rng, base):
    """Present duties for 60 countries, half of them with trade deals, and one to six changes."""
    present = {}
    for country in some(rng, base.tonnes.sum(axis="index"), 60):
        percent, per_kg, rule = random_rate(rng, 0.6, 1.0)
        present[country] = {"percent": percent, "perKg": per_kg, "rule": rule}
        if rng.random() < 0.5:
            partners = some(rng, base.tonnes.sum(axis="columns"), rng.integers(1, 13))
            present[country]["deals"] = {partner: number(rng, 0, percent) for partner in partners}
    changes = [random_change(rng, base) for _ in range(rng.integers(1, 7))]
    return {"params": random_params(rng), "duties": present, "changes": changes}


def extreme_cases(base):
    """Cases at the edge: a name, and the parameters, duties or changes that replace the random ones.

    Between them they use every rule of the model.
    """
    everyone = base.value.columns.tolist()
    top_ten = base.tonnes.sum(axis="index").nlargest(10).index.tolist()
    top_importers = top_ten[:3]
    top_importer, second, third = ([country] for country in top_importers)
    top_exporters = base.tonnes.sum(axis="columns").nlargest(5).index.tolist()
    overlapping = [
        ban(["ARE", "CAN", "MYS"], "all"),
        duty(["CAN", "MYS"], ["GBR", "KOR", "USA"], 0.6),
        export_ban(["USA"], ["CHL", "MYS"]),
        duty(["CHL"], "all", 0.2, 0.5, "max"),
        supply(["GBR", "USA"], 0.5),
        supply(["GBR"], 1.5),
    ]
    # $6 on a kilo that costs about $1 makes the cheapest used clothes dearer than new ones. That is where the least
    # choke price counts: at $10 some routes close and others stay open.
    heavy = dict.fromkeys(top_importers, {"percent": 0.1, "perKg": 6.0, "rule": "sum"})
    from_heavy = [duty(top_importer, "all", 0.1, 10.0), duty(second, "all", 0.1, 5.0), ban(third, "all")]
    per_kilo_only = dict.fromkeys(top_importers, {"percent": 0.0, "perKg": 6.0, "rule": "sum"})
    same_again = [duty(top_importers, "all", 0.0, 6.0, "max"), supply(top_exporters, 0.05)]
    # The first keeps its deals, the second drops its general duty below them, the third charges everyone, and the
    # last lifts its ban again.
    with_deals = {"percent": 0.3, "perKg": 0.0, "rule": "sum", "deals": dict.fromkeys(top_exporters, 0.1)}
    fourth = [top_ten[3]]
    around_deals = [
        duty(top_importer, "general", 0.2, 1.0, "max"),
        duty(second, "general", 0.05),
        duty(third, "all", 0.6),
        ban(fourth, "all"),
        duty(fourth, "general", 0.4),
    ]
    # Only when epsilon is above sigma does closing some routes push the price on others past the choke price.
    # The random draws of section 9 never go there, but section 7 says to look again until no more routes close.
    in_rounds = {
        "params": {"sigma": 1.1, "epsilon": 2.5, "eta": 0.4, "choke": 1.5},
        "changes": [duty(top_ten, "all", 0.6), duty(top_ten, top_exporters, 20.0)],
    }
    return [
        ("a 1000% duty by the largest importer", {"changes": [duty(top_importer, "all", 10.0)]}),
        ("a full ban by the largest importer", {"changes": [ban(top_importer, "all")]}),
        ("everyone bans the United States", {"changes": [ban(everyone, ["USA"])]}),
        ("everyone bans Germany, so only the EU still buys there", {"changes": [ban(everyone, ["DEU"])]}),
        ("every duty is dropped", {"changes": [duty(everyone, "all", 0.0)]}),
        ("the five largest exporters give a fifth as much", {"changes": [supply(top_exporters, 0.2)]}),
        ("changes that overlap", {"changes": overlapping}),
        ("a heavy duty per kilo goes up, goes down, or becomes a ban", {"duties": heavy, "changes": from_heavy}),
        ("trade deals", {"duties": dict.fromkeys(top_ten, with_deals), "changes": around_deals}),
        ("today's duty in other words, while supply falls", {"duties": per_kilo_only, "changes": same_again}),
        ("sigma and epsilon at 1", {"params": {"sigma": 1.0000000001, "epsilon": 1.0}}),
        ("sigma just above 1", {"params": {"sigma": 1.00001, "epsilon": 0.7}}),
        ("epsilon just above 1", {"params": {"sigma": 1.7, "epsilon": 1.00001}}),
        ("sigma equal to epsilon", {"params": {"sigma": 1.6, "epsilon": 1.6}}),
        ("close swaps and stubborn supply", {"params": {"sigma": 2.6, "epsilon": 0.5, "eta": 0.1}}),
        ("routes that close in more than one round", in_rounds),
    ]


def digits(x):
    """Ten significant digits, far more than the comparison needs. Adding 0.0 turns -0.0 into 0.0."""
    return float(f"{x:.10g}") + 0.0


def expected(outcome):
    """This version's answers, for every country with trade in the base: all that section 8 lists."""

    def column(series):
        return {country: digits(x) for country, x in series.items()}

    def before_and_after(table, name):
        pairs = table[[f"{name}_before", f"{name}_after"]]
        return {country: [digits(before), digits(after)] for country, before, after in pairs.itertuples()}

    importers, exporters = outcome.importers, outcome.exporters
    return {
        "exportPrice": column(exporters["price"]),
        "exportTonnes": before_and_after(exporters, "tonnes"),
        "exportValue": before_and_after(exporters, "value"),
        "sellers": column(exporters["sellers_gain"]),
        "importPrice": column(importers["price"]),
        "importTonnes": before_and_after(importers, "tonnes"),
        "importValue": before_and_after(importers, "value"),
        "revenue": before_and_after(importers, "revenue"),
        "buyers": column(importers["buyers_gain"]),
        "newClothes": column(importers["new_clothes"]),
        "shopPrice": column(importers["shop_price"]),
        "worldTonnes": [digits(importers["tonnes_before"].sum()), digits(importers["tonnes_after"].sum())],
        "pricedOut": outcome.priced_out,
    }


def answer(scenario):
    """Run one scenario of the file."""
    params = Params(*(scenario["params"][name] for name in NUMBERS))
    return expected(run(load_base(scenario["years"]), params, scenario["duties"], scenario["changes"]))


def make_scenario(rng, position):
    """Scenario number `position` of the file. The extreme cases come first."""
    first = FIRST_YEARS[position % len(FIRST_YEARS)]
    years = [first, first + 1, first + 2]
    base = load_base(years)
    scenario = {"name": f"random {position + 1}", "years": years} | random_scenario(rng, base)

    extremes = extreme_cases(base)
    if position < len(extremes):
        scenario["name"], fixed = extremes[position]
        scenario["params"] |= fixed.get("params", {})
        scenario["duties"] |= fixed.get("duties", {})
        scenario["changes"] = fixed.get("changes", scenario["changes"])
    return scenario | {"expected": answer(scenario)}


def main():
    rng = np.random.default_rng(SEED)
    scenarios = [make_scenario(rng, position) for position in range(SCENARIOS)]
    union = {year: sorted(eu_members(year)) for year in range(1995, 2025)}
    middle = dict(zip(NUMBERS, astuple(Params()), strict=True))

    def compact(x):
        # An error rather than a NaN, which JavaScript could not read.
        return json.dumps(x, separators=(",", ":"), allow_nan=False)

    # One scenario a line.
    lines = ",\n".join(map(compact, scenarios))
    FIXTURE.parent.mkdir(parents=True, exist_ok=True)
    FIXTURE.write_text(f'{{"union":{compact(union)},\n"middle":{compact(middle)},\n"scenarios":[\n{lines}\n]}}\n')
    print(f"Wrote {len(scenarios)} scenarios, {FIXTURE.stat().st_size / 1e6:.1f} MB, to {FIXTURE}")


if __name__ == "__main__":
    main()
