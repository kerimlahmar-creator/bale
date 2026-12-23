"""Section 10.6 of docs/MODEL.md, on made-up trade where the right answer is known.

`uv run pytest` tries a few small made-up samples. A longer trial takes the real sample's countries, years, sizes and
tariffs, and makes up all of the trade, 200 times over:

    uv run python -m tests.test_epsilon      about ten minutes

There, with a true `epsilon` of 1, nine in ten answers of least squares fall between -0.4 and 2.3. Those of Poisson
fall between -4.7 and 8.8, because it listens mostly to the few countries that buy the most. The intervals of both
hold the truth 98 times in 100.

Nothing here says what the real trade gives. Only `uv run python -m bale.epsilon` does.
"""

from concurrent.futures import ProcessPoolExecutor
from itertools import repeat

import numpy as np
import pandas as pd
import pytest

from bale import epsilon, score

TRUTH = 1.0
QUIET_YEARS = 0.7  # how much trade must wander to look like the quiet years of section 10.4


def made_up_sample(rng, countries):
    """Small countries charge more, and tariffs fall over the years, so without the two effects the answer is wrong."""
    years = np.array(epsilon.YEARS)
    size = np.exp(rng.normal(9, 1.5, (countries, 1)))
    # A tariff stays the same until a new one is drawn, in one year out of eight.
    new = rng.uniform(0, 40, (countries, len(years))) + 5 * (10 - np.log(size)) + (2023 - years) / 2
    drawn = (rng.random(new.shape) < 1 / 8) | (years == years[0])
    rate = pd.DataFrame(np.where(drawn, new.clip(min=0), np.nan), columns=years).ffill(axis="columns")
    sample = rate.rename_axis(index="iso3", columns="year").stack().rename("rate").reset_index()
    return sample.assign(size=size[sample["iso3"], 0], region=sample["iso3"] % 3)


def add_trade(rng, sample, wander):
    """Tonnes that follow the equation, with `TRUTH` for `epsilon`.

    Regions have good and bad years. A country's trade wanders and has memory, so its years are not separate pieces of
    evidence, and some countries wander more than others.
    """
    countries, country = np.unique(sample["iso3"], return_inverse=True)
    regions, region = np.unique(sample["region"], return_inverse=True)
    year = sample["year"] - epsilon.YEARS[0]
    good_years = rng.normal(0, 0.15, (len(regions), len(epsilon.YEARS))).cumsum(axis=1)

    how_far = wander * np.exp(0.9 * rng.normal(size=len(countries))).clip(max=3.5)
    away = [how_far * rng.normal(size=len(countries))]
    for _ in epsilon.YEARS[1:]:
        away.append(0.9 * away[-1] + how_far * np.sqrt(1 - 0.9**2) * rng.normal(size=len(countries)))

    demand = np.log(sample["size"]) + good_years[region, year] + np.array(away)[year, country]
    return epsilon.add_tariffs(sample.assign(tonnes=np.exp(demand) * (1 + sample["rate"] / 100) ** -TRUTH))


def try_once(seed, wander, sample=None):
    """What both methods say about one made-up world."""
    rng = np.random.default_rng(seed)
    panel = add_trade(rng, made_up_sample(rng, countries=15) if sample is None else sample, wander)
    return [{"method": method, **epsilon.fit(panel, method)} for method in ("poisson", "logs")]


def summary(answers):
    """Over many worlds: the average answer, how far the answers spread, and how often the interval holds the truth."""
    answers = pd.DataFrame(answers).assign(held=lambda a: (a["low"] <= TRUTH) & (TRUTH <= a["high"]))
    by_method = answers.groupby("method")
    return pd.DataFrame(
        {
            "average": by_method["epsilon"].mean(),
            "lowest 5%": by_method["epsilon"].quantile(0.05),
            "highest 5%": by_method["epsilon"].quantile(0.95),
            "standard deviation": by_method["epsilon"].std(),
            "average standard error": by_method["standard error"].mean(),
            "interval holds the truth": by_method["held"].mean(),
        }
    )


def test_exact_when_only_tariffs_and_the_two_effects_move_trade():
    rng = np.random.default_rng(1)
    table = epsilon.report(add_trade(rng, made_up_sample(rng, countries=15), wander=0))
    assert table["epsilon"].tolist() == pytest.approx([TRUTH, TRUTH, 0, 0], abs=1e-6)


def test_right_on_average_and_honest_about_its_doubt():
    repeats = 20
    table = summary([answer for seed in range(repeats) for answer in try_once(seed, wander=0.3)])
    luck = table["standard deviation"] / np.sqrt(repeats)
    assert ((table["average"] - TRUTH).abs() < 3 * luck).all()
    assert (table["interval holds the truth"] >= 0.9).all()


def test_made_up_trade_wanders_like_real_trade_in_quiet_years():
    rng = np.random.default_rng(1)
    sample = made_up_sample(rng, countries=2000).assign(rate=0, region="one")
    tonnes = add_trade(rng, sample, QUIET_YEARS).pivot(index="iso3", columns="year", values="tonnes")
    away = score.wandering(score.log_change(tonnes, [2007, 2008, 2009], [2010, 2011, 2012])).abs()
    # Section 10.4: half of all countries stay within a factor of 1.3, and one in ten moves by 2.8 or more.
    assert np.exp(away.quantile([0.5, 0.9])).tolist() == pytest.approx([1.3, 2.8], rel=0.1)


def test_the_tariff_three_years_ahead():
    years = [2000, 2001, 2003, 2004]
    panel = epsilon.add_tariffs(pd.DataFrame({"iso3": "ISL", "year": years, "rate": [0.0, 10.0, 25.0, 50.0]}))
    assert panel["tariff"].tolist() == pytest.approx([-np.log(1 + share) for share in (0, 0.1, 0.25, 0.5)])
    assert panel["tariff_ahead"].tolist() == pytest.approx([-np.log(1.25), -np.log(1.5), np.nan, np.nan], nan_ok=True)


def test_who_is_in_the_sample():
    years = epsilon.load_panel().groupby("iso3")["year"].agg(["min", "max"])
    assert years.loc["PAK"].tolist() == [1996, 2023]
    assert years.loc["CZE", "max"] == 2003  # it joined the European Union the year after
    assert "ZAF" not in years.index  # it charges by the kilo
    assert "ARE" not in years.index  # it sells on more than half of what it buys


if __name__ == "__main__":
    real = epsilon.load_panel()
    size = real.groupby("iso3")["tonnes"].transform("mean")
    sample = real[["iso3", "year", "region", "rate"]].assign(size=size)
    with ProcessPoolExecutor() as pool:
        worlds = pool.map(try_once, range(200), repeat(QUIET_YEARS), repeat(sample))
        print(summary([answer for world in worlds for answer in world]).round(2).T.to_string())
