"""The rules for the data in section 2 of docs/MODEL.md, on tables small enough to check by eye."""

import pandas as pd
import pytest

from bale.data import DATA, average_years, repair_weights, repaired_flows, weighted_median


def flows(*rows):
    return pd.DataFrame(rows, columns=["year", "exporter", "importer", "value", "tonnes"])


def test_weighted_median_takes_the_first_price_that_reaches_half():
    # In order of price the values add up to 1, 2 and 4, and half of 4 is 2.
    rows = pd.DataFrame({"group": "a", "price": [3.0, 1.0, 2.0], "value": [2.0, 1.0, 1.0]})
    assert weighted_median(rows, by="group")["a"] == 2.0


def test_impossible_weights_are_replaced_and_dollars_kept():
    raw = flows(
        *[(2001, "AAA", importer, 100, 50) for importer in "PQRST"],  # five flows at $2 a kg
        *[(2001, "BBB", importer, 300, 300) for importer in "PQRS"],  # four flows at $1 a kg
        (2001, "AAA", "Z", 10, 9000),  # far too heavy, and AAA has five flows to go by
        (2001, "BBB", "Z", 10, 0),  # no weight, and BBB has only four, so the normal price is used
    )
    repaired = repair_weights(raw).set_index(["exporter", "importer"])
    assert repaired.loc[("AAA", "Z"), "tonnes"] == 10 / 2
    assert repaired.loc[("BBB", "Z"), "tonnes"] == 10 / 1
    assert repaired["value"].tolist() == raw["value"].tolist()
    assert repaired["tonnes"].tolist()[:9] == raw["tonnes"].tolist()[:9]


def test_a_year_without_the_flow_counts_as_zero():
    base = average_years(flows((2001, "AAA", "Z", 30, 15), (2003, "AAA", "Z", 60, 30)), [2001, 2002, 2003])
    assert base.value.loc["AAA", "Z"] == 30
    assert base.tonnes.loc["AAA", "Z"] == 15
    assert base.last_year == 2003


def test_price_per_kilo_stays_within_four_times_the_normal_one():
    base = average_years(
        flows((2001, "AAA", "Z", 90, 90), (2001, "BBB", "Z", 10, 1), (2001, "CCC", "Z", 1, 10)), [2001]
    )
    assert base.price["Z"].to_dict() == {"AAA": 1, "BBB": 4, "CCC": 0.25}


def test_the_website_repairs_the_same_weights():
    """data/cleaning-report.csv is what the website's own code says about each year."""
    report = pd.read_csv(DATA / "cleaning-report.csv", index_col="year")
    tonnes = repaired_flows().groupby("year")["tonnes"].sum()
    assert tonnes.to_dict() == pytest.approx(report["tonnes_after_cleaning"].to_dict(), abs=0.51)
