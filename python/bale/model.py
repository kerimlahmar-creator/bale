"""Sections 4 to 8 of docs/MODEL.md: what a change in policy does to the used-clothing trade.

Tables have a row per exporter and a column per importer. Prices and quantities are changes, the new
number divided by the base one, so 1 means no change. MODEL.md writes these with a hat.
"""

from dataclasses import dataclass
from typing import NamedTuple

import numpy as np
import pandas as pd
from scipy.optimize import root

# The year each country joined the European Union, which counts as a full year even though the ten of
# 2004 joined in May and Croatia in July. The trade data start in 1995, so 1995 means "by then".
EU_JOINED = {
    1995: "AUT BEL DEU DNK ESP FIN FRA GBR GRC IRL ITA LUX NLD PRT SWE",
    2004: "CYP CZE EST HUN LTU LVA MLT POL SVK SVN",
    2007: "BGR ROU",
    2013: "HRV",
}
UK_LAST_YEAR = 2020  # it left that January but traded as a member until December
# Section 7: people still buy at today's price, so the price at which they stop is at least this many times higher.
LEAST_CHOKE = 1.5


@dataclass(frozen=True)
class Params:
    """Section 9: the six numbers, at their middle values."""

    sigma: float = 1.7  # how easily buyers swap one origin for another
    epsilon: float = 1.0  # how much imports fall when their price rises
    eta: float = 0.4  # how much more exporters send when the price rises
    choke: float = 6.5  # C: new clothes cost this many times as much as used ones, before duty
    freight: float = 0.10  # f: freight and insurance, as a share of the value at the port
    new_per_used: float = 0.45  # D: how many new garments one used garment stands in for


@dataclass(frozen=True)
class Duties:
    """Section 4: the duty on every route."""

    percent: np.ndarray  # a, a share: 0.35 is 35%
    per_kg: np.ndarray  # s, US$ per kg
    take_higher: np.ndarray  # True for rule "max", False for rule "sum"


@dataclass(frozen=True)
class Policy:
    """What a scenario does to every route and every exporter."""

    old_duties: Duties
    new_duties: Duties
    banned: np.ndarray
    supply: np.ndarray  # z_i

    @property
    def duty_changed(self):
        """True on the routes where the new duty differs from the old one.

        A scenario that names today's duty again changes nothing. Neither does another rule for combining
        two parts when the duty has only one.
        """
        old, new = self.old_duties, self.new_duties
        two_parts = (new.percent > 0) & (new.per_kg > 0)
        other_rule = two_parts & (new.take_higher != old.take_higher)
        return (new.percent != old.percent) | (new.per_kg != old.per_kg) | other_rule


class Response(NamedTuple):
    """Section 5: every route and every importer, at one set of exporters' prices."""

    duty_factor: np.ndarray  # Tnew_ij
    route_price: np.ndarray  # P_hat_ij
    import_price: np.ndarray  # P_hat_j
    quantity: np.ndarray  # M_hat_ij


@dataclass(frozen=True)
class Outcome:
    """Section 8. Money is in thousand US$ and weight in tonnes."""

    importers: pd.DataFrame
    exporters: pd.DataFrame
    quantity: pd.DataFrame  # M_hat_ij
    priced_out: list  # importers with a route closed by a duty


# Section 4: who pays which duty.


def eu_members(year):
    """Section 4: the members of the European Union in a given year."""
    members = {code for joined, codes in EU_JOINED.items() if joined <= year for code in codes.split()}
    return members if year <= UK_LAST_YEAR else members - {"GBR"}


def pick_routes(base, exporters, importers):
    """True on every route from one of `exporters` to one of `importers`. Either can be "all".

    A change to the general duty is aimed at "general": every exporter, though `make_policy` then lets trade
    deals hold.

    Routes inside the European Union are never picked, because no duty or ban applies there
    (sections 4 and 7).
    """
    sellers, buyers = base.value.index, base.value.columns
    from_these = np.full(len(sellers), True) if exporters in ("all", "general") else sellers.isin(exporters)
    to_these = np.full(len(buyers), True) if importers == "all" else buyers.isin(importers)
    routes = np.outer(from_these, to_these)
    if base.last_year is not None:
        members = eu_members(base.last_year)
        routes &= ~np.outer(sellers.isin(members), buyers.isin(members))
    return routes


def set_duty(duties, routes, duty):
    """The same duties, with one of them written over the picked routes."""
    return Duties(
        percent=np.where(routes, duty["percent"], duties.percent),
        per_kg=np.where(routes, duty["perKg"], duties.per_kg),
        take_higher=np.where(routes, duty["rule"] == "max", duties.take_higher),
    )


def make_policy(base, present_duties, changes):
    """Lay each country's present duty and then the changes over the routes.

    A country without a present duty charges none. On each route the importer's latest duty or ban counts,
    and an exporter's own ban holds whatever the importer does (section 4). A country's present duty may list
    "deals": the lower rates of suppliers with a trade deal, which hold when only the general duty changes.
    """
    shape = base.value.shape
    old = Duties(percent=np.zeros(shape), per_kg=np.zeros(shape), take_higher=np.zeros(shape, dtype=bool))
    deals = np.full(shape, np.nan)  # a comparison with "not a number" is always false, so no deal never holds
    for country, duty in present_duties.items():
        old = set_duty(old, pick_routes(base, "all", [country]), duty)
        for supplier, rate in duty.get("deals", {}).items():
            route = pick_routes(base, [supplier], [country])
            deals[route] = rate
            old = set_duty(old, route, {"percent": rate, "perKg": 0.0, "rule": "sum"})

    new = old
    banned_by_importer = np.zeros(shape, dtype=bool)
    banned_by_exporter = np.zeros(shape, dtype=bool)
    supply = np.ones(shape[0])
    for change in changes:
        kind = change["kind"]
        if kind == "supply":
            supply[base.value.index.isin(change["exporters"])] = change["factor"]
            continue
        routes = pick_routes(base, change["exporters"], change["importers"])
        if kind == "duty":
            if change["exporters"] == "general":
                general = change["duty"]
                holds = routes & (deals <= (np.inf if general["perKg"] > 0 else general["percent"]))
                new = set_duty(new, routes & ~holds, general)
                new = set_duty(new, holds, {"percent": deals, "perKg": 0.0, "rule": "sum"})
            else:
                new = set_duty(new, routes, change["duty"])
            banned_by_importer &= ~routes
        elif kind == "ban":
            banned_by_importer |= routes
        elif kind == "exportBan":
            banned_by_exporter |= routes
        else:
            raise ValueError(f"No such kind of change: {kind}")
    return Policy(old, new, banned_by_importer | banned_by_exporter, supply)


def duty_factor(duties, landed_cost, price):
    """Section 4: T(p), the duty-paid price divided by the landed price."""
    per_kg_part = duties.per_kg / (landed_cost * price)
    higher_part = np.maximum(duties.percent, per_kg_part)
    return 1 + np.where(duties.take_higher, higher_part, duties.percent + per_kg_part)


# Sections 5 to 7: prices and quantities.


def price_index(share, route_price, sigma):
    """Section 5: P_hat_j, the price an importer pays on average.

    log1p and expm1 give the formula in MODEL.md without losing digits when sigma is close to 1.
    """
    log_price = np.log(route_price)
    power = 1 - sigma
    if abs(power) < 1e-9:
        return np.exp((share * log_price).sum(axis=0))
    return np.exp(np.log1p((share * np.expm1(power * log_price)).sum(axis=0)) / power)


class Market:
    """Sections 5 and 6: the world market, ready to be asked what happens at any set of prices."""

    def __init__(self, base, params, policy):
        self.params, self.policy = params, policy
        self.value = base.value.to_numpy()
        self.landed_cost = base.price.to_numpy() * (1 + params.freight)
        self.old_factor = duty_factor(policy.old_duties, self.landed_cost, price=1)
        # C_ij in section 7. New clothes pay the percentage part of the old duty, but not the part per kilo.
        self.choke = np.maximum(LEAST_CHOKE, params.choke * (1 + policy.old_duties.percent) / self.old_factor)
        spent = self.value * (1 + params.freight) * self.old_factor
        self.spending = spent.sum(axis=0)
        self.share = spent / self.spending

    def respond(self, price, open_routes):
        """Section 5: what buyers do when each exporter's price changes to `price`."""
        sigma, epsilon = self.params.sigma, self.params.epsilon
        price = price[:, None]  # one row per exporter, to line up with the tables
        factor = duty_factor(self.policy.new_duties, self.landed_cost, price)
        # A closed route carries nothing, but the average still counts it, at the choke price (section 7).
        route_price = np.where(open_routes, price * factor / self.old_factor, self.choke)
        import_price = price_index(self.share, route_price, sigma)
        quantity = np.where(open_routes, route_price**-sigma * import_price ** (sigma - epsilon), 0)
        return Response(factor, route_price, import_price, quantity)

    def clearing_prices(self, open_routes, method="hybr"):
        """Section 6: the prices at which every exporter sells exactly what it supplies.

        An exporter with no open route sells nothing and has no price to find, so it gets NaN.
        """
        sells = open_routes.any(axis=1)

        def everyones_price(log_price):
            price = np.full(len(sells), np.nan)
            price[sells] = np.exp(log_price)
            return price

        def shortage(log_price):
            """How far demand is above supply, in logs, for each exporter that still sells."""
            bought = self.value * self.respond(everyones_price(log_price), open_routes).quantity
            demand = bought.sum(axis=1) / self.value.sum(axis=1)
            return np.log(demand[sells]) - np.log(self.policy.supply[sells]) - self.params.eta * log_price

        # Start from no change. SciPy nudges each price to see which markets it moves, so no slopes are
        # worked out here.
        answer = root(shortage, x0=np.zeros(sells.sum()), method=method, tol=1e-13)
        # `initial` is for a world where nobody sells. "not <" and not ">=", so that a NaN fails too.
        if not np.abs(shortage(answer.x)).max(initial=0) < 1e-10:
            raise RuntimeError(f"No clearing prices found: {answer.message}")
        return everyones_price(answer.x)


def simulate(base, params, policy, method="hybr"):
    """Section 7: find the prices, close the routes that a new duty has priced out, and start over."""
    market = Market(base, params, policy)
    # A route with no base trade stays at zero (section 11), just like a closed one.
    open_routes = (market.value > 0) & ~policy.banned
    closed_by_duty = np.zeros_like(open_routes)
    while True:
        price = market.clearing_prices(open_routes, method)
        above_choke = market.respond(price, open_routes).route_price > market.choke
        closing = open_routes & policy.duty_changed & above_choke
        if not closing.any():
            return measure(base, market, price, open_routes, closed_by_duty)
        closed_by_duty |= closing
        open_routes &= ~closing


def run(base, params, present_duties, changes):
    """One scenario from start to finish. The changes are dictionaries, as in the cross-check file."""
    return simulate(base, params, make_policy(base, present_duties, changes))


# Section 8: what comes out.


def buyers_gain(spending, import_price, epsilon):
    """Section 8, consumer surplus. expm1 keeps the digits when epsilon is close to 1."""
    power = 1 - epsilon
    if abs(power) < 1e-9:
        return -spending * np.log(import_price)
    return -spending * np.expm1(power * np.log(import_price)) / power


def sellers_gain(sales, price, supply, eta):
    """Section 8, producer surplus. At a price of zero the sellers lose all of it."""
    return sales * supply * (price ** (1 + eta) - 1) / (1 + eta)


def measure(base, market, price, open_routes, closed_by_duty):
    """Section 8: the results for each importer and each exporter."""
    params, now = market.params, market.respond(price, open_routes)
    new_tonnes = base.tonnes * now.quantity
    # An exporter that lost every buyer leaves gaps in this table. Sums skip them, so they count as zero.
    new_value = (base.value * now.quantity).mul(price, axis="index")

    importers = pd.DataFrame(
        {
            "tonnes_before": base.tonnes.sum(),
            "tonnes_after": new_tonnes.sum(),
            "value_before": base.value.sum(),
            "value_after": new_value.sum(),
            "revenue_before": ((market.old_factor - 1) * base.value * (1 + params.freight)).sum(),
            "revenue_after": ((now.duty_factor - 1) * new_value * (1 + params.freight)).sum(),
            "price": now.import_price,
            "buyers_gain": buyers_gain(market.spending, now.import_price, params.epsilon),
        }
    )
    # Two side sums, kept apart from the model.
    importers["new_clothes"] = params.new_per_used * (importers["tonnes_before"] - importers["tonnes_after"])
    importers["shop_price"] = 1 + 0.30 * (importers["price"] - 1)

    exporters = pd.DataFrame(
        {
            "tonnes_before": base.tonnes.sum(axis="columns"),
            "tonnes_after": new_tonnes.sum(axis="columns"),
            "value_before": base.value.sum(axis="columns"),
            "value_after": new_value.sum(axis="columns"),
            "price": np.where(open_routes.any(axis=1), price, 0),  # zero without a buyer (section 6)
        }
    )
    exporters["sellers_gain"] = sellers_gain(
        exporters["value_before"], exporters["price"], market.policy.supply, params.eta
    )

    quantity = pd.DataFrame(now.quantity, index=base.value.index, columns=base.value.columns)
    priced_out = base.value.columns[closed_by_duty.any(axis=0)].tolist()
    return Outcome(importers, exporters, quantity, priced_out)
