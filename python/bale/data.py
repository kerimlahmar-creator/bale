"""Section 2 of docs/MODEL.md: from BACI's rows to the trade the model starts from.

Money is in thousand US$ and weight in tonnes, so money divided by weight is US$ per kg.
"""

from dataclasses import dataclass
from functools import cache
from pathlib import Path

import pandas as pd

DATA = Path(__file__).resolve().parents[2] / "data"


@dataclass(frozen=True)
class Base:
    """The trade before any change. Every table has a row per exporter and a column per importer."""

    value: pd.DataFrame  # X_ij, thousand US$ at the exporter's port
    tonnes: pd.DataFrame  # Q_ij
    price: pd.DataFrame  # u*_ij, US$ per kg
    last_year: int | None = None  # decides who is in the European Union; None means there is none


def weighted_median(rows, by):
    """Section 2: the middle price of each group in `by`, when rows count by their value.

    Sort by price, add up the values in that order, and take the first price where the running sum
    reaches half the total.
    """
    rows = rows.sort_values("price")
    value = rows.groupby(by)["value"]
    past_half = value.cumsum() >= value.transform("sum") / 2
    return rows[past_half].groupby(by)["price"].first()


def read_flows():
    """Section 2, "One row per pair": BACI's rows, with ISO codes instead of BACI's numbers."""
    iso3 = pd.read_csv(DATA / "baci-countries.csv", index_col="country_code")["country_iso3"]
    flows = pd.read_csv(DATA / "used-clothing-flows.csv").rename(columns={"value_kusd": "value"})
    flows["exporter"] = flows["exporter"].map(iso3)
    flows["importer"] = flows["importer"].map(iso3)
    # Two numbers can share one ISO code, so the same pair can come up twice in a year.
    return flows.groupby(["year", "exporter", "importer"], as_index=False)[["value", "tonnes"]].sum()


def read_unbacked():
    """data/weights-checked.csv: the odd weights that no customs office is behind, as (year, exporter, importer)."""
    checked = pd.read_csv(DATA / "weights-checked.csv")
    checked = checked[checked["verdict"] == "replace"]
    return set(zip(checked["year"], checked["exporter"], checked["importer"]))


def repair_weights(flows, unbacked=frozenset()):
    """Section 2, "Repairing weights": keep the dollars, and replace a weight that is missing, impossible or unbacked."""
    has_weight = flows["tonnes"] > 0
    flows = flows.assign(price=(flows["value"] / flows["tonnes"]).where(has_weight))
    normal = flows["year"].map(weighted_median(flows[has_weight], by="year"))
    times = flows["price"] / normal
    possible = times >= 1 / 8

    # A route's usual price, as a multiple of each year's normal price. It takes five years, and each counts once.
    route = ["exporter", "importer"]
    multiples = flows.assign(price=times, value=1)[possible]
    usual = weighted_median(multiples, by=route)[multiples.groupby(route).size() >= 5]
    usual = flows.join(usual.rename("usual"), on=route)["usual"]
    odd = possible & ((times > usual * 4) | (times < usual / 4) | (usual.isna() & (times > 8)))
    fine = possible & ~odd

    # An exporter's own price that year counts only if five or more fine weights stand behind it.
    exporter_year = ["year", "exporter"]
    own_price = weighted_median(flows[fine], by=exporter_year)
    own_price = own_price[flows[fine].groupby(exporter_year).size() >= 5]
    own_price = flows.join(own_price.rename("own_price"), on=exporter_year)["own_price"].fillna(normal)

    names = pd.Series(list(zip(flows["year"], flows["exporter"], flows["importer"])), index=flows.index)
    kept = fine | (odd & ~names.isin(unbacked))
    return flows.assign(tonnes=flows["tonnes"].where(kept, flows["value"] / (usual * normal).fillna(own_price)))


def average_years(flows, years):
    """Section 2, "The base" and "Price per kilo": the average of some years, and u*."""
    pair = ["exporter", "importer"]
    flows = flows[flows["year"].isin(years)]
    # Dividing by the number of years counts a year without the flow as zero.
    trade = flows.groupby(pair)[["value", "tonnes"]].sum() / len(years)

    trade["price"] = trade["value"] / trade["tonnes"]
    normal = trade.index.get_level_values("importer").map(weighted_median(trade, by="importer"))
    trade["price"] = trade["price"].clip(normal / 4, normal * 4)

    return Base(
        value=trade["value"].unstack(fill_value=0.0),
        tonnes=trade["tonnes"].unstack(fill_value=0.0),
        # A pair that never trades has no price. Any number will do, because its trade stays at zero.
        price=trade["price"].unstack(fill_value=1.0),
        last_year=max(years),
    )


@cache
def repaired_flows():
    """Every flow with its weight repaired, kept in memory because every base starts from it."""
    return repair_weights(read_flows(), read_unbacked())


def load_base(years):
    """The base for three years, such as [2021, 2022, 2023]."""
    return average_years(repaired_flows(), years)
