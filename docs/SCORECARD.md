# Scorecard

Written by `scripts/write-scorecard.ts` from `public/data/scorecard.json`. The rules are in section 10 of [MODEL.md](MODEL.md). They, the list of tests and the model's numbers were fixed in commit `ff1a32d`, before the model was run on any of these changes.

## What the tests show

Most of these tariffs are too small to see in yearly trade data. In 19 of the 21 cases, trade moved no more than it moves by itself, so they can't be judged. Of the other 2, the model was too weak for 1 and wrong about the direction for 1. A change stands out here when it is bigger than nine in ten that happen by themselves, so luck alone would make about 2 in 21 stand out.

|  | All | Found in laws and news | Found by a program |
| --- | --- | --- | --- |
| Tests | 21 | 10 | 11 |
| Inside the model's range | 2 | 0 | 2 |
| A perfect model would get | 1 to 6 | 0 to 4 | 0 to 3 |
| **Skill** | **0.06** | **0.11** | **0.02** |
| A perfect model would get | -0.04 to 0.11 | -0.09 to 0.17 | -0.08 to 0.12 |
| **Slope** | **0.87** | **2.95** | **0.80** |
| A perfect model would get | -0.04 to 2.89 | -0.19 to 3.95 | -1.65 to 4.07 |
| Luck alone gives | -1.04 to 1.89 | -1.19 to 2.95 | -2.65 to 3.07 |
| Luck does as well | 17% of the time | 5% of the time | 25% of the time |
| Closer than guessing no change | 12 | 6 | 6 |

- **Skill:** 0 is no better than guessing that nothing happens. 1 would be perfect if nothing but tariffs moved trade.
- **Slope:** 1 means trade moved as much as the model said, 0 means the model's numbers say nothing, 2 means trade moved twice as much.
- **A perfect model** still misses, because trade moves for many other reasons. The lines above show where 90% of models that were exactly right would land. A score inside those lines can't be told apart from a perfect one.
- **These tests are weak**, and that was known before they were run ([MODEL.md](MODEL.md), section 10.5). They can show that the model is badly wrong. They cannot show that it is right.

In the tables below, **what happened** is the change in tonnes compared with similar countries over the same years. **Normal ups and downs** is how far nine in ten of those countries moved when no tariff changed.

## Policy changes found in laws and news

The person who sorted these had already seen how imports moved, so they count for less.

| Country | Year | Policy | Model said (range) | What happened | Normal ups and downs | Verdict | What else was going on |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Tanzania | 2016 | 35% or $0.20 a kilo, then 35% or $0.40 a kilo | -12% (-18% to -6%) | -33% | within 2.6 times | Can't tell | Undone in February 2018, so 2017 is its only full year. Tanzania's imports of all goods were 28% lower in 2017 than in 2013 to 2015. |
| Burundi | 2016 | 35% or $0.20 a kilo, then 35% or $0.40 a kilo | -10% (-16% to -5%) | +89% | within 2.6 times | Can't tell | A political crisis began in 2015. Undone in February 2018, so 2017 is its only full year. Bales meant for Rwanda may have come this way once Rwanda's duty rose to $2.50 a kilo. Its imports were known to have risen before this list was fixed. |
| Tanzania | 2005 | A shared East African tariff: 45% or $0.30 a kilo | -13% (-20% to -7%) | -25% | within 2.8 times | Can't tell | A whole customs union started on January 1, 2005, with 50% or $0.75 a kilo for the first six months. Tanzania's customs taxed used clothes as if they cost $0.55 a kilo, whatever the invoice said. |
| Uganda | 2005 | A shared East African tariff: 45% or $0.30 a kilo | -20% (-30% to -11%) | -5% | within 2.8 times | Can't tell | A whole customs union started on January 1, 2005, with 50% or $0.75 a kilo for the first six months. Tanzania's customs taxed used clothes as if they cost $0.55 a kilo, whatever the invoice said. |
| Guatemala | 2006 | US used clothes made duty-free, from 16% | +15% (+8% to +25%) | +51% | within 4.4 times | Can't tell | The old rate is the average of 18%, 15% and 15%. |
| Honduras | 2006 | US used clothes made duty-free, from 15% | +14% (+7% to +24%) | +88% | within 4.4 times | Can't tell | The economy shrank 2.4% in 2009, the last year counted. |
| Nicaragua | 2006 | US used clothes made duty-free, from 15% | +15% (+8% to +24%) | +84% | within 4.4 times | Can't tell | The economy shrank 3.3% in 2009, the last year counted. The treaty let Nicaragua keep older limits on used clothing for ten years. |
| El Salvador | 2006 | US used clothes made duty-free, from about 22% | +20% (+9% to +34%) | +95% | within 4.4 times | Can't tell | The old rate is the average of 25%, 25% and 15%. The economy shrank 2.1% in 2009, the last year counted. |
| Angola | 2020 | 10% to 20% | -8% (-13% to -4%) | -1% | within 2.1 times | Can't tell | The kwanza lost much of its value from 2018 to 2020, the economy shrank, and then came the pandemic. |
| Costa Rica | 2009 | US used clothes made duty-free, from 15% | +15% (+8% to +24%) | -14% | within 10.1 times | Can't tell | It began in the world recession of 2009. |

## Big tariff changes on record

A program picked these from tariffs and earlier trade alone. By its rules it left out [168 others](../data/changes-left-out.csv).

| Country | Year | Policy | Model said (range) | What happened | Normal ups and downs | Verdict | What else was going on |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Bangladesh | 2010 | Tariff cut, 25% to 15% | +8% (+4% to +14%) | +73% | within 2.8 times | Can't tell | Imports may already have needed a permit with a weight limit. The new rate is the average of a 5% line and a 25% line. |
| Algeria | 2002 | Tariff cut, 40% to 30% | +7% (+4% to +12%) | 4.0 times | within 2.2 times | Too weak | The old rate rests on one year's record. |
| Georgia | 2007 | Tariff cut, 12% to 0% | +12% (+6% to +20%) | +24% | within 2.8 times | Can't tell | Imports of all goods nearly doubled in these years. |
| Guinea | 2005 | Tariff raised, 7% to 20% | -11% (-17% to -5%) | +3% | within 2.6 times | Can't tell | The dollar gained 62% on the local currency in 2005 and 41% in 2006. The old rate rests on one year's record. |
| Gambia | 2010 | Tariff raised, 10% to 20% | -8% (-13% to -4%) | -7% | within 2.5 times | Can't tell | The economy shrank 8.1% in 2011. |
| Lebanon | 2001 | Tariff cut, 12.5% to 5% | +7% (+3% to +11%) | +25% | within 2.5 times | Can't tell | A duty of $10 a kilo was lifted some time before March 2014. When it began is not known. |
| Latvia | 2000 | Tariff cut, 15% to 3% | +11% (+6% to +19%) | +5% | within 3.2 times | Can't tell | Nearly all of the base came from the European Union and EFTA. Free trade agreements began in 1995 and 1996 so it may already have entered free. |
| Madagascar | 2005 | Tariff raised, 5% to 21.7% | -14% (-21% to -7%) | 3.7 times | within 2.6 times | Wrong way | The economy shrank 12.4% in 2002 and the dollar gained 51% in 2004. |
| Nicaragua | 2000 | Tariff cut, 18.3% to 13.3% | +4% (+2% to +7%) | -47% | within 3.9 times | Can't tell |  |
| Papua New Guinea | 2000 | Tariff cut, 11% to 0% | +9% (+5% to +14%) | +7% | within 3.7 times | Can't tell | The economy shrank in five of the six years from 1997 to 2002. |
| Solomon Islands | 2007 | Tariff cut, 20% to 10% | +9% (+4% to +15%) | +2% | within 2.8 times | Can't tell | The old rate rests on one year's record. |

## Rwanda, already seen

Its figures were known before the model's numbers were set, so it is in no score.

- **What stayed** is an average of three years, and in 2019 Rwanda's records have more going out than coming in. Without that year the fall is 94%, still outside the model's range.
- **DR Congo is one of the similar countries**, though it received most of what Rwanda sent on. Without it, imports fell by 39% and not 40%.

| Country | Year | Policy | Model said (range) | What happened | Normal ups and downs | Verdict | What else was going on |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Rwanda | 2016 | 35% or $0.20 a kilo, then $2.50 a kilo | -63% (-79% to -39%) | -40% | within 2.6 times | Can't tell | Its trade figures were known before the model's numbers were set. World trade records miss most of what Rwanda sent on to DR Congo afterwards, so clothes kept in the country are counted from Rwanda's own records as well. |
| Rwanda | 2016 | 35% or $0.20 a kilo, then $2.50 a kilo (what stayed in the country) | -63% (-79% to -39%) | -99% | within 2.6 times | Too weak | Its trade figures were known before the model's numbers were set. World trade records miss most of what Rwanda sent on to DR Congo afterwards, so clothes kept in the country are counted from Rwanda's own records as well. |

## Bans, not scored

The model says a ban stops all trade. What happened shows how well it was enforced.

| Country | Year | Policy | Model said (range) | What happened | Normal ups and downs | Verdict | What else was going on |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Vietnam | 2014 | Goods passing through banned | -99% (-99% to -99%) | -96% | within 3.2 times | Not scored | Vietnam was a doorway to other countries, not the final buyer. |
| Algeria | 2009 | Imports stopped by the banks | -99% (-99% to -99%) | -89% | within 4.9 times | Not scored | No law named used clothing. The rules changed again in 2011 and 2012. |
| Bolivia | 2007 | Import ban | -99% (-99% to -99%) | -97% | within 30.3 times | Not scored | The decree itself says over 90% came in as contraband before the ban. |
| India | 2004 | Import licence needed | -99% (-99% to -99%) | +21% | within 3.8 times | Not scored | Special trade zones could still import, and the tariff was cut to 15% at the same time. |
| Indonesia | 2015 | Import ban | -99% (-99% to -99%) | -73% | within 3.4 times | Not scored | The month is not certain. |
| Peru | 2005 | Import ban, donations allowed | -99% (-99% to -99%) | -53% | within 16.2 times | Not scored |  |

## A forecast on the record

On July 1, 2026 Uganda raised its environmental levy on used clothes from 15% to 30%. With the 35% tariff, that makes 65% instead of 50%. The model expects Uganda to buy 9% less in 2027 to 2029 than in 2023 to 2025, compared with similar countries. The range is 14% less to 5% less. This was written down on December 22, 2026, before anyone could know, and it will not be changed.

Nine in ten similar countries moved by up to 2.1 times by themselves over as many years, so one country cannot settle much either way.

Sources: [Uganda Revenue Authority, tax changes for 2026/27](https://ura.go.ug/en/download/tax-amendments-fy-2026-2027/); [EY, June 11, 2026](https://globaltaxnews.ey.com/news/2026-1253-uganda-issues-tax-amendment-acts-for-2026); [Uganda’s Finance Act 2014, for the old levy](https://www.bills.parliament.ug/attachments/Laws%20of%20Uganda%20%28Acts%29%20-%20THE%20FINANCE%20ACT,%202014.pdf).

## What the data say about `epsilon`

`epsilon` is how much less people buy when used clothes cost more. The model uses 1.0, with a range of 0.5 to 2.0, and that is a guess. By the rules in section 10.6, fixed beforehand, the tariffs and imports of 106 countries since 1996 give:

|  | Answer | 95% range |
| --- | --- | --- |
| `epsilon`, by least squares | 0.53 | -1.16 to 2.21 |
| `epsilon`, by Poisson | 0.96 | -0.42 to 2.35 |
| Check: a tariff three years ahead, which should give 0, by least squares | -0.62 | -2.61 to 1.37 |
| Check: a tariff three years ahead, which should give 0, by Poisson | 0.51 | -2.17 to 3.19 |

Least squares is the main estimate. Both ranges for `epsilon` include 1. They also include 0, so these data can't settle it.

## Not tested

| Countries | Policy | Date | Why not |
| --- | --- | --- | --- |
| Rwanda, Kenya, Uganda, Tanzania, Burundi | 35% or $0.20 a kilo, then 35% or $0.40 a kilo | 2016-07-01 | Kenya and Uganda are not scored: their tariff-paid prices rose only about 0% and 3%. |
| Kenya, Uganda, Tanzania | A shared East African tariff: 45% or $0.30 a kilo | 2005-07-01 | Kenya is not scored: its tariff-paid price rose only about 7%. |
| Jordan | 20% to 5% | 2022-01-12 | Most of its suppliers already paid nothing: 86% of what it bought in 2019 to 2021 came from places with a trade deal (WITS rates of 2017). |
| Kenya, Uganda, Tanzania, Rwanda, Burundi | 45% or $0.30 a kilo cut to 35% or $0.20 across East Africa | 2009-07-01 | Too small: the tariff-paid price moved 4% to 7%, in the middle of a world recession. |
| Uganda, Tanzania, Burundi | East Africa's $0.40 a kilo dropped, back to 35% | 2018-02-26 | Only 18 of the 36 months before it were at the old rate. |
| Kenya | Pandemic ban, March to August 2020 | 2020-03-31 | It lasted under five months. |
| Uganda | Environmental levy raised from 10% to 15% | 2014-07-01 | Too small: the price moved about 3%. |
| Ghana | A 20% special tax, on for one year | 2000-03-01 | It never covered a full calendar year, and the cedi lost more than half its value in 2000. |
| Ghana | The 20% special tax taken off | 2001-03-01 | Only ten of the 36 months before it were at the higher rate. |
| Algeria | Imports allowed again in 2011, then banned in 2012 | 2012-01-01 | The years before it mix a ban and no ban. |
| Zimbabwe | Import licence needed, on top of $5 a kilo | 2015-09-01 | Under 500 tonnes a year before it. |
| Sudan | Import ban | 2022-04-01 | A single source, and a war began in 2023. |
| Argentina | Import ban ran out | 2022-05-01 | Imports only began in 2024, after the data end. |
