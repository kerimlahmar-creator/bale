"""The second scorer beside the first one, on policy changes that never happened, and a few sums to do by hand.

`trial/tests.json` holds 12 made-up events and 3 made-up tariff changes that use every rule between them, in countries
and years where nothing real is tested. `trial/scores.json` is what the first scorer makes of them:

    node scripts/score.ts --trial python/tests/trial/tests.json python/tests/trial/scores.json
"""

import json
from pathlib import Path

import numpy as np
import pandas as pd
import pytest

from bale import found, score
from bale.changes import ban, duty, supply
from bale.data import DATA, load_base
from bale.model import Params, make_policy, simulate

TRIAL = Path(__file__).parent / "trial"

# These come from random numbers, and the two scorers do not draw the same ones.
RANGES = ["", "luck.", "perfect.skill.", "perfect.slope.", "perfect.inRange."]
RANDOM = [f"{name}{end}" for name in RANGES for end in ("low", "high")] + ["luck.share"]


# The list of section 10.1 B.


def test_the_same_changes_are_found():
    # The list was frozen before any score was seen. Its tonnes are those of that day, before the weights were corrected.
    mine, first = found.find_changes(), pd.read_json(found.EVENTS / "found.json")
    assert mine["id"].tolist() == first["id"].tolist()
    for column, last_digit in {"before": 1e-4, "after": 1e-4, "special": 1e-3}.items():
        assert first[column].tolist() == pytest.approx(mine[column].tolist(), abs=last_digit), column


def test_the_same_changes_are_left_out_for_the_same_reasons():
    index = ["iso3", "year"]
    first = pd.read_csv(DATA / "changes-left-out.csv", index_col=index)["why"]
    judged = pd.read_csv(DATA / "changes-overruled.csv", index_col=index)["why"]
    for change, why in first.items():
        broken = found.broken_rules(*change)[0]
        assert why == (judged[change] if broken == "overruled" else broken), change


# The scores of sections 10.2 to 10.4.


@pytest.fixture(scope="module")
def mine():
    return score.score(json.loads((TRIAL / "tests.json").read_text()), draws=60)


@pytest.fixture(scope="module")
def first():
    return json.loads((TRIAL / "scores.json").read_text())


def rows(scores):
    return pd.DataFrame(scores["rows"]).set_index("id")


def fits(scores):
    """A row per fit, with columns such as "skill" and "luck.low"."""
    return pd.json_normalize(list(scores["fits"].values())).set_index(pd.Index(scores["fits"]))


@pytest.mark.parametrize("table", [rows, fits])
def test_the_same_scores(mine, first, table):
    mine, first = table(mine), table(first)
    # The first scorer leaves the verdict to those who show it (src/data/scorecard.ts), so it is tested by hand below.
    sure = mine.columns.difference([*RANDOM, "verdict"])
    # The website's files keep about seven digits. A millionth in a logarithm is a millionth of the tonnes.
    pd.testing.assert_frame_equal(mine[sure], first[sure], check_dtype=False, rtol=1e-6, atol=1e-6)


@pytest.mark.parametrize("table", [rows, fits])
def test_much_the_same_ranges(mine, first, table):
    mine, first = table(mine), table(first)
    for name in RANGES:
        low, high = f"{name}low", f"{name}high"
        if low in mine:
            # Chance alone seldom moves an end of these ranges by a quarter of their width.
            leeway = (first[high] - first[low]) / 4
            assert ((mine[low] - first[low]).abs() <= leeway).all(), low
            assert ((mine[high] - first[high]).abs() <= leeway).all(), high
    if "luck.share" in mine:
        assert mine["luck.share"].to_numpy() == pytest.approx(first["luck.share"].to_numpy(), abs=0.05)


def test_the_published_rows():
    """public/data/scorecard.json, but for what comes from random numbers. Two draws are enough to leave those out."""
    published = rows(json.loads((DATA.parent / "public/data/scorecard.json").read_text()))
    again = rows(score.score(score.real_tests(), draws=2))
    sure = ["country", "year", "model", "happened", "firstYear", "raw", "normal", "clear", "wholeWorld", "kept", "baseTonnes"]
    # That file keeps six digits.
    pd.testing.assert_frame_equal(again[sure], published[sure], check_dtype=False, rtol=1e-5, atol=1e-6)
    for name, controls in published["controls"].items():
        assert sorted(again["controls"][name]) == sorted(controls), name


@pytest.mark.parametrize(
    "changes",
    [
        [ban(["PHL"], "all"), supply(["USA"], 0.7)],
        [duty(["PAK", "IND"], ["USA", "GBR"], 0.4), duty(["GHA"], "all", 0.1, 2.0, "max")],
        [duty(["KHM"], "all", 0.0, 30.0)],  # as good as a ban
    ],
)
def test_the_quick_way_finds_the_same_prices(changes):
    base = load_base([2021, 2022, 2023])
    present = {"GHA": {"percent": 0.2, "perKg": 0.3, "rule": "sum"}}
    policy = make_policy(base, present, changes)
    for params in [Params(), *score.draw_params(1)]:
        slow = base.tonnes * simulate(base, params, policy).quantity
        quick = score.quick_tonnes(base, params, policy)
        assert quick.to_numpy() == pytest.approx(slow.to_numpy(), rel=1e-7, abs=1e-7)


# By hand.


def event(effective, countries=("CHE",), **more):
    countries = list(countries)
    shared = {"id": "made up", "clean": True, "before": {}, "changes": []}
    return shared | {"effective": effective, "countries": countries, "score": countries} | more


@pytest.mark.parametrize(
    ("effective", "until", "window"),
    [
        ("2012-01-31", 2023, [2012, 2013, 2014]),
        ("2012-02-01", 2023, [2013, 2014, 2015]),
        ("2016-07-01", 2017, [2017]),
        ("2021-06-01", 2024, [2022, 2023]),
    ],
)
def test_windows(effective, until, window):
    [case] = score.cases_from_known([event(effective, until=until)])
    assert case.window_years == window
    assert case.base_years == [case.year - 3, case.year - 2, case.year - 1]


def test_controls_stay_quiet_until_the_window_ends():
    known = [event("2013-05-01", ["TUR"])]
    [january, july] = score.cases_from_known([event("2010-01-01"), event("2010-07-01")])
    # Croatia joined the European Union in 2013. Only the change of July is still being measured then.
    assert {"HRV", "TUR"} <= set(score.find_controls(january, known)[0])
    assert not {"HRV", "TUR"} & set(score.find_controls(july, known)[0])


def test_joining_the_union_in_the_first_base_year_counts():
    [case] = score.cases_from_known([event("2007-01-01")])
    controls, _ = score.find_controls(case, [])
    assert not {"POL", "HUN", "CZE"} & set(controls)  # all three joined in 2004
    assert "DEU" in controls


def test_trade_under_one_percent_counts_as_one_percent():
    tonnes = pd.DataFrame({2000: [100.0, 100.0], 2001: [50.0, 0.1]}, index=["half", "hardly any"])
    assert score.log_change(tonnes, [2000], [2001]).to_list() == pytest.approx(np.log([0.5, 0.01]).tolist())


def test_placebos_leave_the_country_itself_out():
    # "a" is held against the middle of 3 and 5, "b" against the middle of 1 and 5, "c" against that of 1 and 3.
    assert score.wandering(pd.Series({"a": 1.0, "b": 3.0, "c": 5.0})).to_dict() == {"a": -3, "b": 0, "c": 3}


def test_no_other_slope_misses_by_less():
    rng = np.random.default_rng(1)
    model, happened = rng.normal(size=(2, 25))
    slope = score.best_slope(model, happened)
    for other in np.linspace(-5, 5, 1001):
        assert np.abs(happened - slope * model).sum() <= np.abs(happened - other * model).sum()


def test_a_perfect_model_where_nothing_else_happens():
    def row(model, **more):
        return {"model": model, "happened": model, "low": model - 0.1, "high": model + 0.1} | more

    quiet = {"placebos": pd.Series([0.0, 0.0]), "ban": False, "seen": False}
    left_out = [row(-4.6, **quiet | {"ban": True}), row(-0.9, **quiet | {"seen": True})]
    fit = score.fit([row(-0.5, **quiet), row(0.2, **quiet), row(0.1, **quiet), *left_out])
    assert fit["tests"] == fit["inRange"] == fit["closer"] == 3
    assert fit["skill"] == fit["slope"] == 1
    assert fit["luck"] == {"low": 0, "high": 0, "share": 0}
    assert fit["perfect"] == {name: {"low": n, "high": n} for name, n in [("skill", 1), ("slope", 1), ("inRange", 3)]}


def test_what_was_taken_out_is_in_no_score():
    tests = json.loads((TRIAL / "tests.json").read_text())
    known, found_ones = tests["known"][:1], tests["found"][:3]
    scores = score.score({"known": known, "found": found_ones, "takenOut": [found_ones[0]["id"]]}, draws=2)
    assert found_ones[0]["id"] in rows(scores).index
    assert scores["fits"]["record"] is None  # two are left, and a set of fewer than three gets no score


@pytest.mark.parametrize(
    ("happened", "normal", "word"),
    [
        (-0.30, 0.5, "Can't tell"),  # in the range, but no bigger than normal ups and downs
        (0.10, 0.5, "Can't tell"),  # out of the range, but so near that it could be normal ups and downs
        (-0.30, 0.2, "In range"),
        (0.90, 0.5, "Wrong way"),
        (0.45, 0.5, "Wrong way"),  # not clear, but too far from the model to be normal
        (-0.90, 0.5, "Too weak"),
        (-0.15, 0.1, "Too strong"),
    ],
)
def test_one_word_for_each_row(happened, normal, word):
    row = {"model": -0.3, "happened": happened, "normal": normal, "clear": abs(happened) > normal}
    assert score.verdict(row | {"inRange": -0.4 <= happened <= -0.2}) == word
