"""Section 10.6 of docs/MODEL.md: what the data themselves say about `epsilon`.

    ln tonnes_jt = - epsilon * ln(1 + a_jt) + country effect_j + region-by-year effect_rt + error_jt

A country's effect takes out everything about it that never changes. A region's effect in one year takes out what
moved all its countries that year. What is left compares a country with itself, before and after its own tariff
moved, beside its neighbors.

    uv run python -m bale.epsilon                    prints the estimates
    uv run python -m bale.epsilon ../data/epsilon.csv   also writes them, for the scorecard

This is a check on the guess in section 9, not a replacement for it. It is reported whatever it says.
"""

import sys
import warnings

import numpy as np
import pandas as pd
import pyfixest as pf

from bale.found import LEAST_IMPORTS, read_duties, yearly_tonnes
from bale.model import eu_members
from bale.score import region_of

YEARS = range(1996, 2024)
YEARS_AHEAD = 3


def load_panel():
    """A row for every country and year that section 10.6 uses."""
    imports, exports = (yearly_tonnes(side)[list(YEARS)] for side in ("importer", "exporter"))
    a_year = imports.mean(axis="columns")
    exported = exports.mean(axis="columns").reindex(imports.index, fill_value=0)
    countries = imports.index[(a_year >= LEAST_IMPORTS) & (exported < a_year / 2)]  # big enough, and no hub

    duties = read_duties()
    duties = duties[duties["iso3"].isin(countries) & duties["year"].isin(YEARS) & (duties["per_kilo"] == 0)]
    in_the_union = [country in eu_members(year) for country, year in zip(duties["iso3"], duties["year"], strict=True)]
    duties = duties[~np.array(in_the_union)]

    tonnes = imports.rename_axis(columns="year").stack().rename("tonnes")
    panel = duties[["iso3", "year", "rate"]].join(tonnes, on=["iso3", "year"])
    return add_tariffs(panel.assign(region=panel["iso3"].map(region_of())))


def add_tariffs(panel):
    """The tariff as the equation has it, now and three years ahead. The minus sign makes its coefficient `epsilon`."""
    panel = panel.assign(tariff=-np.log(1 + panel["rate"] / 100))
    ahead = panel[["iso3", "year", "tariff"]].assign(year=panel["year"] - YEARS_AHEAD)
    return panel.merge(ahead.rename(columns={"tariff": "tariff_ahead"}), on=["iso3", "year"], how="left")


def fit(panel, method, ahead=False):
    """`epsilon` by one of two methods, with a 95% interval.

    "logs" is least squares on the logarithm, the main one. "poisson" is Poisson pseudo-maximum likelihood on tonnes.
    It would keep years with no trade, which "logs" has to drop, but this sample has none, and it is far less sharp.

    With `ahead` the tariff three years ahead joins the equation, and its coefficient is the answer. A tariff cannot
    move trade before it exists, so that should be near zero.
    """
    if method == "poisson":
        run, outcome = pf.fepois, "tonnes"
    else:
        run, outcome = pf.feols, "log_tonnes"
        panel = panel[panel["tonnes"] > 0].assign(log_tonnes=lambda rows: np.log(rows["tonnes"]))
    tariffs = "tariff + tariff_ahead" if ahead else "tariff"

    with warnings.catch_warnings():
        # A country's only year, or a region's only country in a year, is explained by its own effect and says nothing
        # about tariffs. pyfixest leaves such rows out, and would say so for every fit.
        warnings.filterwarnings("ignore", "Dropped .* singleton")
        # CRV3 is the clustered error that comes from leaving out one country at a time. The usual one, CRV1, trusts
        # the few countries that buy most of the clothes too much, so its intervals are too short.
        result = run(f"{outcome} ~ {tariffs} | iso3 + region:year", data=panel, vcov={"CRV3": "iso3"})
    row = result.tidy().loc["tariff_ahead" if ahead else "tariff"]
    return {
        "epsilon": row["Estimate"],
        "standard error": row["Std. Error"],
        "low": row["2.5%"],
        "high": row["97.5%"],
    }


def report(panel):
    """Every number section 10.6 asks for: a row per method, for today's tariff and for the one three years ahead."""
    rows = {
        ("three years ahead" if ahead else "today", method): fit(panel, method, ahead)
        for ahead in (False, True)
        for method in ("logs", "poisson")
    }
    return pd.DataFrame.from_dict(rows, orient="index").rename_axis(["tariff", "method"])


if __name__ == "__main__":
    panel = load_panel()
    without = (panel["tonnes"] == 0).sum()
    print(f"{panel['iso3'].nunique()} countries, {len(panel)} rows, {without} of them without trade")
    table = report(panel)
    print(table.round(2).to_string())
    if sys.argv[1:]:
        table.assign(countries=panel["iso3"].nunique(), rows=len(panel)).to_csv(sys.argv[1], float_format="%.4g")
