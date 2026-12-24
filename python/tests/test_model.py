"""The checks in section 12 of docs/MODEL.md, then the rules those checks do not reach.

Every scenario here is made up.
"""

import json

import numpy as np
import pandas as pd
import pytest
from scipy.optimize import brentq

from bale.changes import ban, duty, export_ban, supply
from bale.data import Base, load_base
from bale.model import Duties, Market, Params, Policy, eu_members, make_policy, run, simulate
from make_cross_check import FIXTURE, answer

NO_DUTY = {"percent": 0.0, "perKg": 0.0, "rule": "sum"}


def small_world(value, exporters, importers, landed_cost=1.0):
    """A base typed in by hand. Its weights equal its values, and no country is in the European Union."""
    value = pd.DataFrame(value, index=exporters, columns=importers, dtype=float)
    price = pd.DataFrame(landed_cost, index=exporters, columns=importers)
    return Base(value=value, tonnes=value, price=price)


def close(numbers):
    """Equal in every digit that MODEL.md prints."""
    return pytest.approx(numbers, abs=6e-7)


# Section 12.


def test_no_change_gives_one_everywhere():
    present = {
        "MYS": {"percent": 0.15, "perKg": 0.4, "rule": "max"},
        "DEU": {"percent": 0.05, "perKg": 0.2, "rule": "sum"},
    }
    outcome = run(load_base([2021, 2022, 2023]), Params(), present, changes=[])
    importers, exporters = outcome.importers, outcome.exporters
    assert exporters["price"].to_numpy() == pytest.approx(1)
    assert importers["price"].to_numpy() == pytest.approx(1)
    assert importers["tonnes_after"].to_numpy() == pytest.approx(importers["tonnes_before"].to_numpy())
    assert importers["revenue_after"].to_numpy() == pytest.approx(importers["revenue_before"].to_numpy())
    assert importers["buyers_gain"].abs().max() < 1e-6
    assert exporters["sellers_gain"].abs().max() < 1e-6


@pytest.mark.parametrize("sigma", [1.0, 1.7, 2.6])
@pytest.mark.parametrize("epsilon", [0.5, 1.0])
def test_one_small_country_with_elastic_supply(sigma, epsilon):
    params = Params(sigma=sigma, epsilon=epsilon, eta=1e7)
    present = {"ISL": {"percent": 0.10, "perKg": 0.0, "rule": "sum"}}
    outcome = run(load_base([2021, 2022, 2023]), params, present, [duty(["ISL"], "all", 0.40)])
    iceland = outcome.importers.loc["ISL"]
    assert iceland["tonnes_after"] / iceland["tonnes_before"] == pytest.approx((1.40 / 1.10) ** -epsilon)


@pytest.mark.parametrize("part", [1.0, 1e-5])
def test_the_example_that_comes_with_gsim(part):
    names = ["USA", "Japan", "EU", "Rest"]
    value = [[0, 50, 200, 300], [500, 0, 150, 200], [300, 100, 200, 200], [50, 100, 110, 20]]
    old = np.array(
        [[1, 1.21, 1.41, 1.22], [1.37, 1, 1.31, 1.23], [1.32, 1.36, 1, 1.18], [1.57, 1.41, 1.25, 1.15]]
    )
    new = old.copy()
    # The USA and the EU drop their duties on each other, or a small part of them.
    new[0, 2] += part * (1 - old[0, 2])
    new[2, 0] += part * (1 - old[2, 0])
    none = np.zeros((4, 4), dtype=bool)
    policy = Policy(
        old_duties=Duties(percent=old - 1, per_kg=none, take_higher=none),
        new_duties=Duties(percent=new - 1, per_kg=none, take_higher=none),
        banned=none,
        supply=np.ones(4),
    )
    params = Params(sigma=5, epsilon=1.25, eta=1.5, freight=0)
    outcome = simulate(small_world(value, names, names), params, policy)
    price = outcome.exporters["price"]
    if part == 1:
        assert price.tolist() == close([1.12646, 0.96771, 1.079329, 0.982674])
        assert outcome.importers["price"].tolist() == close([0.90206, 1.039549, 0.90599, 1.053765])
    else:
        # GSIM's published answer. It is a linear model, so it is only right for small changes.
        published = [0.079181, -0.031621, 0.048049, -0.018372]
        assert ((price - 1) / part).tolist() == pytest.approx(published, abs=5e-6)


def test_a_ban():
    names = ["USA", "Japan", "EU", "Rest"]
    value = [[0, 50, 200, 300], [500, 0, 150, 200], [300, 100, 200, 200], [50, 100, 110, 20]]
    outcome = run(small_world(value, names, names), Params(freight=0), {}, [ban(["USA"], ["EU"])])
    assert outcome.exporters["price"].tolist() == close([0.979643, 1.105068, 0.781802, 1.015057])
    assert outcome.importers["price"].tolist() == close([1.658018, 0.903097, 0.939966, 0.946519])
    assert outcome.quantity["USA"].tolist() == close([0, 1.202129, 0, 1.388926])


def test_a_per_kilo_duty():
    world = small_world(
        [[60, 40], [30, 120], [10, 40]], ["A", "B", "C"], ["one", "two"], [[0.8, 0.9], [1.2, 1.1], [2.5, 2.0]]
    )
    present = {"one": NO_DUTY | {"percent": 0.35}, "two": NO_DUTY | {"percent": 0.35}}
    outcome = run(world, Params(freight=0), present, [duty(["one"], "all", 0.35, 2.5, "max")])
    assert outcome.exporters["price"].tolist() == close([0.691742, 0.898990, 0.951758])
    assert outcome.importers["price"].tolist() == close([2.415519, 0.858910])
    assert outcome.quantity["one"].tolist() == close([0.316809, 0.481872, 0.990719])


def test_a_heavy_duty_per_kilo_prices_one_seller_out():
    world = small_world(
        [[60, 40], [30, 120], [10, 40]], ["A", "B", "C"], ["one", "two"], [[0.8, 0.9], [1.2, 1.1], [2.5, 2.0]]
    )
    present = {"one": {"percent": 0.35, "perKg": 1.0, "rule": "sum"}, "two": NO_DUTY | {"percent": 0.35}}
    outcome = run(world, Params(freight=0), present, [duty(["one"], "all", 0.35, 8.0)])
    assert outcome.exporters["price"].tolist() == close([0.598776, 0.856383, 0.877208])
    assert outcome.importers["price"].tolist() == close([3.347470, 0.794837])
    assert outcome.quantity["one"].tolist() == close([0, 0.266129, 0.488931])


# One scenario with a bit of everything, on real base trade.

PARAMS = Params(sigma=1.4, epsilon=0.8, eta=0.3, freight=0.12)
PRESENT = {
    "MYS": {"percent": 0.10, "perKg": 0.3, "rule": "sum"},
    "UKR": {"percent": 0.05, "perKg": 0.5, "rule": "max"},
    "CHL": {"percent": 0.06, "perKg": 0.0, "rule": "sum"},
}
CHANGES = [
    duty(["MYS"], "all", 0.25, 0.8, "max"),
    duty(["UKR"], "all", 0.30, 0.2, "sum"),
    ban(["CHL"], ["USA", "CHN"]),
    export_ban(["KOR"], ["MYS", "IND"]),
    supply(["GBR", "DEU"], 1.3),
]
CLOSED = {("USA", "CHL"), ("CHN", "CHL"), ("KOR", "MYS"), ("KOR", "IND")}
MORE_SUPPLY = {"GBR": 1.3, "DEU": 1.3}


def test_the_answer_solves_the_equations_done_by_hand():
    """Put the prices back into sections 4 to 8, one route at a time, using none of the model's code."""
    base, f = load_base([2016, 2017, 2018]), PARAMS.freight
    sigma, epsilon, eta, choke = PARAMS.sigma, PARAMS.epsilon, PARAMS.eta, PARAMS.choke
    outcome = run(base, PARAMS, PRESENT, CHANGES)
    p = outcome.exporters["price"].to_dict()
    new_duties = PRESENT | {change["importers"][0]: change["duty"] for change in CHANGES[:2]}

    def t(rate, landed_cost, price):
        per_kilo = rate["perKg"] / (landed_cost * price)
        return 1 + (max(rate["percent"], per_kilo) if rate["rule"] == "max" else rate["percent"] + per_kilo)

    demand = dict.fromkeys(p, 0.0)
    for j, bought in base.value.items():
        bought = bought[bought > 0].to_dict()
        cost = {i: base.price.loc[i, j] * (1 + f) for i in bought}
        t_old = {i: t(PRESENT.get(j, NO_DUTY), cost[i], 1) for i in bought}
        t_new = {i: t(new_duties.get(j, NO_DUTY), cost[i], p[i]) for i in bought}
        spent = {i: x * (1 + f) * t_old[i] for i, x in bought.items()}
        spending = sum(spent.values())

        # On a closed route buyers take new clothes, which pay the percentage but not the part per kilo.
        percent = PRESENT.get(j, NO_DUTY)["percent"]
        new_clothes = {i: max(1.5, choke * (1 + percent) / t_old[i]) for i in bought}
        price = {i: new_clothes[i] if (i, j) in CLOSED else p[i] * t_new[i] / t_old[i] for i in bought}
        index = sum(spent[i] / spending * price[i] ** (1 - sigma) for i in bought) ** (1 / (1 - sigma))
        left = {i: 0 if (i, j) in CLOSED else price[i] ** -sigma * index ** (sigma - epsilon) for i in bought}
        for i, x in bought.items():
            demand[i] += x * left[i]

        result = outcome.importers.loc[j]
        revenue = sum((t_new[i] - 1) * x * (1 + f) * p[i] * left[i] for i, x in bought.items())
        assert result["price"] == pytest.approx(index)
        assert result["tonnes_after"] == pytest.approx(sum(base.tonnes.loc[i, j] * left[i] for i in bought))
        assert result["revenue_after"] == pytest.approx(revenue)
        gain = spending * (1 - index ** (1 - epsilon)) / (1 - epsilon)
        assert result["buyers_gain"] == pytest.approx(gain, abs=1e-9 * spending)

    sales = base.value.sum(axis="columns")
    for i, bought in demand.items():
        assert bought / sales[i] == pytest.approx(MORE_SUPPLY.get(i, 1) * p[i] ** eta, rel=1e-9)


def one_market_at_a_time(market, open_routes):
    """A second road to the prices. Visit one exporter after another, set the price that clears its own
    market while the others stand still, and keep going round until no price moves."""
    price = np.ones(len(market.value))

    def shortage(own_price, i):
        price[i] = own_price
        bought = market.value[i] @ market.respond(price, open_routes).quantity[i]
        return bought - market.value[i].sum() * market.policy.supply[i] * own_price**market.params.eta

    while True:
        last_round = price.copy()
        for i in range(len(price)):
            price[i] = brentq(shortage, 1e-3, 1e3, args=(i,), xtol=1e-14)
        if np.abs(price - last_round).max() < 1e-12:
            return price


def test_a_second_method_finds_the_same_prices():
    base = load_base([2016, 2017, 2018])
    # Only the biggest traders, because this way round is slow.
    sellers = base.value.sum(axis="columns").nlargest(25).index
    buyers = base.value.sum(axis="index").nlargest(22).index.union(["MYS", "UKR", "CHL"])
    tables = (table.loc[sellers, buyers] for table in (base.value, base.tonnes, base.price))
    base = Base(*tables, last_year=2018)
    policy = make_policy(base, PRESENT, CHANGES)
    market = Market(base, PARAMS, policy)
    open_routes = (market.value > 0) & ~policy.banned
    second = one_market_at_a_time(market, open_routes)
    assert market.clearing_prices(open_routes) == pytest.approx(second, rel=1e-10)


def test_a_third_method_finds_the_same_prices_with_every_country():
    base = load_base([2016, 2017, 2018])
    policy = make_policy(base, PRESENT, CHANGES)
    usual = simulate(base, PARAMS, policy).exporters["price"]
    krylov = simulate(base, PARAMS, policy, method="krylov").exporters["price"]
    assert usual.to_numpy() == pytest.approx(krylov.to_numpy(), rel=1e-10)


# Rules that section 12 does not reach.


def test_a_duty_above_the_choke_price_works_like_a_ban():
    base = load_base([2021, 2022, 2023])
    # 10,000%, because at 1000% a seller that lives off Chile cuts its price enough to stay under the choke.
    taxed = run(base, Params(), PRESENT, [duty(["CHL"], "all", 100.0)])
    banned = run(base, Params(), PRESENT, [ban(["CHL"], "all")])
    assert taxed.priced_out == ["CHL"]
    assert banned.priced_out == []
    assert taxed.importers.loc["CHL", "tonnes_after"] == 0
    assert taxed.importers.loc["CHL", "price"] == pytest.approx(Params().choke)
    pd.testing.assert_frame_equal(taxed.importers, banned.importers)
    pd.testing.assert_frame_equal(taxed.exporters, banned.exporters)


def test_an_exporter_shut_out_everywhere_loses_all_its_surplus():
    base = load_base([2021, 2022, 2023])
    usa = run(base, Params(), {}, [ban(list(base.value.columns), ["USA"])]).exporters.loc["USA"]
    assert usa["tonnes_after"] == 0
    assert usa["price"] == 0
    assert usa["sellers_gain"] == pytest.approx(-usa["value_before"] / (1 + Params().eta))


def test_european_union_by_year():
    members = {1995: 15, 2003: 15, 2004: 25, 2007: 27, 2013: 28, 2020: 28, 2021: 27}
    assert {year: len(eu_members(year)) for year in members} == members


@pytest.mark.parametrize("years, uk_is_in", [([2018, 2019, 2020], True), ([2019, 2020, 2021], False)])
def test_no_ban_applies_inside_the_european_union(years, uk_is_in):
    outcome = run(load_base(years), Params(), {}, [ban(["FRA"], "all"), export_ban(["DEU"], "all")])
    assert outcome.quantity.loc["BEL", "FRA"] > 0
    assert outcome.quantity.loc["USA", "FRA"] == 0
    assert outcome.quantity.loc["DEU", "POL"] > 0
    assert outcome.quantity.loc["DEU", "UKR"] == 0
    assert (outcome.quantity.loc["GBR", "FRA"] > 0) == uk_is_in
    assert (outcome.quantity.loc["DEU", "GBR"] > 0) == uk_is_in


def test_what_counts_when_changes_overlap():
    base = load_base([2021, 2022, 2023])

    def sold(changes):
        """How much Japan still sells to Malaysia, 1 being what it sells today."""
        return run(base, Params(), {}, changes).quantity.loc["JPN", "MYS"]

    tax, closed = duty(["MYS"], "all", 0.2), ban(["MYS"], ["JPN"])
    assert sold([tax, closed]) == 0
    assert sold([closed, tax]) == sold([tax]) > 0  # the importer's latest duty or ban replaces its earlier one
    stop = export_ban(["JPN"], ["MYS"])
    assert sold([stop, tax]) == sold([tax, stop]) == 0  # the exporter's own ban holds either way
    assert sold([supply(["JPN"], 3), supply(["JPN"], 1.2)]) == sold([supply(["JPN"], 1.2)])


def test_a_trade_deal_holds_when_only_the_general_duty_changes():
    """Section 4. The ally pays 5% under a deal and the stranger pays the general 15%."""
    world = small_world([[60], [40]], ["ally", "stranger"], ["buyer"])
    present = {"buyer": {"percent": 0.15, "perKg": 0.0, "rule": "sum", "deals": {"ally": 0.05}}}

    def pays(*changes):
        new = make_policy(world, present, changes).new_duties
        return new.percent[:, 0].tolist(), new.per_kg[:, 0].tolist()

    assert pays() == ([0.05, 0.15], [0, 0])
    assert pays(duty(["buyer"], "general", 0.4)) == ([0.05, 0.4], [0, 0])
    assert pays(duty(["buyer"], "general", 0.02)) == ([0.02, 0.02], [0, 0])  # lower than the deal
    assert pays(duty(["buyer"], "general", 0.02, 1.0)) == ([0.05, 0.02], [0, 1])  # cannot be compared, so it holds
    assert pays(duty(["buyer"], "all", 0.4)) == ([0.4, 0.4], [0, 0])
    assert pays(ban(["buyer"], "all"), duty(["buyer"], "general", 0.4)) == ([0.05, 0.4], [0, 0])


@pytest.mark.parametrize(
    "percent, per_kg, limit",
    [
        (0.0, 0.0, 6.5),
        (0.5, 0.0, 6.5),  # new clothes pay a percentage too, so it does not matter
        (0.0, 3.0, 2.6),  # $3 on a kilo landed at $2 makes used clothes 2.5 times as dear: 6.5 / 2.5
        (0.2, 2.6, 3.12),  # 1 + 0.2 + 1.3 = 2.5 times as dear, and new clothes pay the 20%: 6.5 * 1.2 / 2.5
        (0.0, 18.0, 1.5),  # ten times as dear, more than new clothes cost, and yet people buy: the least allowed
    ],
)
def test_the_choke_price_allows_for_a_duty_per_kilo_already_there(percent, per_kg, limit):
    """One seller and one buyer, so that the average price is the price on the only route."""
    world = small_world([[100]], ["seller"], ["buyer"], landed_cost=2.0)
    present = {"buyer": {"percent": percent, "perKg": per_kg, "rule": "sum"}}

    def buyer(change):
        return run(world, Params(freight=0), present, [change]).importers.loc["buyer"]

    assert buyer(ban(["buyer"], "all"))["price"] == pytest.approx(limit)
    # With epsilon 1 and eta 0.4 the buyer's price is the change in duty to the power 0.4 / 1.4. That gives
    # the duty at which the price reaches the limit. A little less keeps the route open, a little more closes it.
    old = 1 + percent + per_kg / 2
    at_the_limit = old * limit ** (1.4 / 0.4) - 1
    assert buyer(duty(["buyer"], "all", at_the_limit * 0.99))["tonnes_after"] > 0
    assert buyer(duty(["buyer"], "all", at_the_limit * 1.01))["tonnes_after"] == 0


def test_naming_todays_duty_again_changes_nothing():
    """At $18 a kilo used clothes cost more than new ones, so if this counted as a change, the higher price
    after a cut in supply would close the route."""
    world = small_world([[100]], ["seller"], ["buyer"], landed_cost=2.0)
    present = {"buyer": {"percent": 0.0, "perKg": 18.0, "rule": "sum"}}
    less = supply(["seller"], 0.3)
    alone = run(world, Params(), present, [less])
    for rule in ("sum", "max"):  # with only one part, both rules say the same
        again = run(world, Params(), present, [duty(["buyer"], "all", 0.0, 18.0, rule), less])
        assert again.priced_out == []
        pd.testing.assert_frame_equal(again.importers, alone.importers)
    dearer = run(world, Params(), present, [duty(["buyer"], "all", 0.0, 18.1), less])
    assert dearer.priced_out == ["buyer"]


def test_a_rate_that_is_not_a_number_gives_no_answer():
    with pytest.raises(RuntimeError, match="No clearing prices"):
        run(load_base([2021, 2022, 2023]), Params(), {}, [duty(["CHL"], "all", float("nan"))])


def test_the_cross_check_file_is_up_to_date():
    """After a change to the model, run make_cross_check.py again."""
    scenarios = json.loads(FIXTURE.read_text())["scenarios"]
    # The random ones would only take longer. The others use every rule of the model.
    for scenario in (s for s in scenarios if not s["name"].startswith("random")):
        again = answer(scenario)
        for prices in ("exportPrice", "importPrice"):
            assert again[prices] == pytest.approx(scenario["expected"][prices], rel=1e-9)
        assert again["pricedOut"] == scenario["expected"]["pricedOut"]
