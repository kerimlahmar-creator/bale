"""Section 10.1 B of docs/MODEL.md: every big tariff change on record, and the rules that keep it or leave it out.

No person picks these tests, except where rule 9 needs judgment. Every move of 10 points or more is put through the
nine rules, and the moves that break none of them are set B. Nothing here looks at trade after a change.

`uv run python -m bale.found` prints the list, to hold beside src/model/events/found.json.
"""

import json
from functools import cache

import numpy as np
import pandas as pd

from bale.data import DATA, repaired_flows
from bale.model import EU_JOINED

EVENTS = DATA.parent / "src" / "model" / "events"

BIG_MOVE = 10  # points. Rule 1
SMALL_MOVE = 5  # points. Rule 3
LEAST_IMPORTS = 500  # tonnes a year. Rule 4


# What is on record.


@cache
def read_duties():
    """data/duties.csv, with how far each rate is from the last one on record and how many years lie between."""
    duties = pd.read_csv(DATA / "duties.csv").sort_values(["iso3", "year"])
    step = duties.groupby("iso3")[["rate", "year"]].diff()
    # Rounded, so that a move of exactly 10 points cannot come out as 9.9999999.
    return duties.assign(move=step["rate"].round(6), years_since=step["year"])


@cache
def big_moves():
    """Every move of 10 points or more from one rate on record to the next, dated by the first year at the new one."""
    duties = read_duties()
    return duties[duties["move"].abs() >= BIG_MOVE]


def on_record(country, first, last):
    """One country's duties from year `first` to year `last`. A year with nothing on record has no row."""
    duties = read_duties()
    return duties[duties["iso3"] == country].set_index("year").loc[first:last]


@cache
def known_events():
    """Set A."""
    return json.loads((EVENTS / "known.json").read_text())["events"]


def year_of(event):
    """`Y` of a known event: the year the policy took effect (section 10.2)."""
    return int(event["effective"][:4])


def joined_union(country, first, last):
    """True if the country joined the European Union in one of these years."""
    # Those listed under 1995 were already members when the trade data start.
    return any(first <= year <= last and country in codes for year, codes in EU_JOINED.items() if year > 1995)


@cache
def yearly_tonnes(side):
    """Tonnes by country and year, after the repairs of section 2. `side` is "importer" or "exporter"."""
    by_year = repaired_flows().groupby([side, "year"])["tonnes"].sum()
    return by_year.unstack(fill_value=0.0)


def in_base_years(side, country, year):
    """Tonnes a year that a country bought ("importer") or sold ("exporter") in the three years before a change."""
    return yearly_tonnes(side)[[year - 3, year - 2, year - 1]].mean(axis="columns").get(country, 0)


@cache
def special_shares():
    """Rule 7: the share of base imports from suppliers with a special rate, by country and year."""
    return pd.read_csv(DATA / "special-rates.csv", index_col=["iso3", "year"])["share"]


@cache
def overruled():
    """Rule 9: the changes that another source contradicts, or that a ban or a licence makes pointless."""
    return pd.read_csv(DATA / "changes-overruled.csv", index_col=["iso3", "year"]).index


# The rules.


def broken_rules(country, year):
    """Which of rules 2 to 9 a change breaks. The names are those of data/changes-left-out.csv."""
    old, new = on_record(country, year - 3, year - 1), on_record(country, year, year + 2)
    last_old_rate = old.loc[year - 1, "rate"]
    # How far each new rate is from the last old one, counted upward after a rise and downward after a cut.
    moved = (new["rate"] - last_old_rate) * np.sign(new.loc[year, "move"])

    imported, exported = in_base_years("importer", country, year), in_base_years("exporter", country, year)
    events = [year_of(event) for event in known_events() if country in event["countries"]]

    rules = {
        "a duty per kilo": (old["per_kilo"] > 0).any() or (new["per_kilo"] > 0).any(),
        "not steady before": ((old["rate"] - last_old_rate).abs() > SMALL_MOVE).any(),
        "did not last": (moved < SMALL_MOVE).any(),
        "under 500 tonnes": imported < LEAST_IMPORTS,
        "a hub": exported >= imported / 2,
        "joined the European Union": joined_union(country, year - 3, year + 2),
        "main suppliers have a special rate": special_shares().get((country, year), 0) >= 0.5,
        "a known event covers it": any(abs(event - year) <= 3 for event in events),
        "overruled": (country, year) in overruled(),
    }
    return [name for name, broken in rules.items() if broken]


def find_changes():
    """Set B: every change that breaks no rule, with the columns of found.json."""
    moves = big_moves()
    candidates = moves[(moves["years_since"] == 1) & moves["year"].between(1998, 2021)]  # rule 1
    kept = []
    for country, year in zip(candidates["iso3"], candidates["year"], strict=True):
        if broken_rules(country, year):
            continue
        if kept and kept[-1]["country"] == country and year - kept[-1]["year"] <= 3:
            continue  # part of the change before it
        kept.append(
            {
                "id": f"{country}-{year}",
                "country": country,
                "year": year,
                "before": on_record(country, year - 3, year - 1)["rate"].mean() / 100,
                "after": on_record(country, year, year + 2)["rate"].mean() / 100,
                "tonnes": in_base_years("importer", country, year),
                # An error if nobody has looked up the special rates for this change.
                "special": special_shares()[country, year],
            }
        )
    return pd.DataFrame(kept)


if __name__ == "__main__":
    print(find_changes().to_string(index=False))
