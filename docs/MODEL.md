# The model

Everything the model does is written here, and the code follows this file. There are two versions, one in TypeScript for the site and one in Python. The Python version was written from this file alone, so the two check each other. (Rules that changed after it was written were added by an agent that had seen both. Section 13 marks them.)

AI agents (Claude, by Anthropic) wrote and reviewed this file and both versions. When it speaks of a person or a reviewer who worked on Bale, as in sections 10.1 and 10.5, it means one of them. No human economist has checked it yet.

Where a number comes from is in [research/model-choice.md](research/model-choice.md). This file says what was chosen.

## 1. What it answers

> A country taxes or bans imported used clothes. After a few years, how much does it import, what does it pay, where do the clothes go instead, and how sure can we be?

It does not say whether a tax is a good idea. It knows nothing about factories, market traders, jobs or waste.

The model is a nonlinear version of GSIM, the Global Simulation Model of Francois and Hall, which trade economists use for one product at a time. It has one product (HS 6309, worn clothing and other worn articles, shoes included), about 230 places, and one rule: **every exporter's supply must equal what the world wants to buy from it.**

## 2. Data

| Input | Source | Used for |
|---|---|---|
| Value and weight of every flow, by year | CEPII BACI, release 202601, HS92 | Starting trade |
| The same weights, repaired by the rule below | `data/used-clothing-flows.csv` holds BACI's originals | Price per kilo |
| Duty rates | Section 10 and `src/model/events/` | Before and after |

**One row per pair.** BACI's country codes are turned into ISO three-letter codes with `data/baci-countries.csv`. Two BACI codes can share one ISO code (Sudan before and after 2011), so rows with the same year, exporter and importer are added together, dollars and tonnes both.

**Repairing weights.** Some weights are impossible: BACI has Switzerland sending Mozambique 2.4 million tonnes in 2016 for $2.6 million. Others are odd for their route, and odd is not the same as wrong. Dollar values are more reliable than weights, so when a weight is replaced the dollars are kept.

    normal    = median price per kg over all of a year's flows with a weight, weighted by value
    usual     = for a route with a price of at least normal / 8 in at least 5 years:
                the median of price / normal over those years, every year counting once

    missing     there is no weight, or it is zero
    impossible  price < normal / 8
    odd         price / normal is more than 4 times above or below `usual`,
                or the route has no usual price and price > normal * 8

    an exporter's own price that year = median price of its flows with none of these faults, weighted by value,
                                        or `normal` when it has fewer than 5 of them

    a replacement is
        value / (usual * normal)            when the route has a usual price
        value / the exporter's own price    otherwise

A missing or impossible weight is always replaced. **An odd one stays only when somebody weighed the clothes, and everybody who did is behind it.** BACI settles on one figure from what the customs offices at the two ends report, and that can go wrong. Used clothes from the United States to Pakistan cost $0.48 a kilo in 2020 and $4.99 in 2022, because BACI's dollars come from Pakistan's customs that year and its weight from America's. (Each side alone gives $0.47 to $0.60.) But clothes from the Netherlands to Britain really did cost $5 a kilo in 2022: the two offices weighed 1,024 and 1,152 tonnes. So for each of the 406 odd weights that a replacement would move by 1,000 tonnes or more, `scripts/check-weights.ts` asks UN Comtrade what each office reported. The answers are in `data/weights-checked.csv`.

    an office counts when it weighed the clothes. A weight that the UN worked out from the dollars does not
    it is behind BACI's weight when |ln(its weight / BACI's)| <= |ln(its weight / the replacement)|
    an odd weight stays when at least one office counts and every office that counts is behind it

Where the two offices disagree, the route's other years decide. That is the case for 74 of the 206 that both had weighed. Both were behind BACI's weight for 130 of them, and against it for 2. In all, 102 of the 406 are replaced. So for 74 of the 102, one of the two offices was behind BACI's weight, and for 26 of those 74 the new weight is outside what the two had weighed. The largest is the United States to Pakistan in 2021: 39,005 tonnes by American customs and by BACI, 472,810 by Pakistan's, and 376,410 here. BACI's dollars for it come from Pakistan's customs. The other 31,951 odd weights stay, because each would move by less than 1,000 tonnes.

Over all 30 years this replaces 4,116 of 186,599 weights: 1,147 missing, 2,867 impossible and 102 odd. They carry 1.7% of the dollars (0.2% to 5.2% in one year).

**What this lets through.** The rule looks at one route at a time, so it misses a year in which many routes are off by less than 4 times. Angola's imports in 2014 come to 481,044 tonnes, after 134,413 in 2013 and before 122,998 in 2015: a kilo from the United States, Canada, China or Korea cost between a quarter and half of what it cost the year before. Czechia's in 2002 come to 220,705 tonnes, eight times those of 2003, and to nine times the dollars, which no rule for weights can catch. The rule stays as it is, because the tests were scored with it. The site warns instead: a total is "possibly a mistake" when it is more than three times the year before's and the year after's, or less than a third of both (`src/site/doubts.ts`). None of the base years or later years of the tests that count has such a total for the country tested. And where a country's own customs counted less than half of a total here, or more than twice as much, the site says what they counted (`data/own-totals.csv`), also when their report came too late for BACI. Two of those tests have such years: see the limits of the tests in section 11. The site says that customs counted none only when the report has other goods of the same chapter, 63, on that side (`data/reported-sides.csv`). Some reports lack one side of a country's trade: Iraq's have no imports at all for six of the years 2010 to 2016.

A weighted median here always means: sort by price, add up the weights in that order, and take the first price where the running sum reaches half the total. When every year counts once, all the weights are 1.

**The base** is the average of three years. A flow missing in a year counts as zero that year. For exporter `i` and importer `j`:

    X_ij = average yearly value, thousand US$, at the exporter's port (FOB)
    Q_ij = average yearly weight, tonnes, after cleaning

Three years because single years are noisy. The policy lab uses 2021 to 2023. The newest year, 2024, is left out because CEPII says the latest year is often incomplete.

**Price per kilo.** `u_ij = X_ij / Q_ij`, which is US$ per kg. Customs weights are rough, so each is kept within a factor of 4 of the importer's normal price:

    m_j  = median of u_ij over exporters i, weighted by X_ij
    u*_ij = min( max(u_ij, m_j / 4), 4 * m_j )

This price is used for one thing only: turning a duty in dollars per kilo into a percentage.

## 3. Symbols

    i, j        exporter, importer
    hat         new value divided by base value, so 1 means no change
    f           freight and insurance as a share of the FOB value, the same on every route
    c_ij        landed cost per kg = u*_ij * (1 + f)
    a, s        duty: share of value (0.35 is 35%), and US$ per kg
    sigma       how easily buyers swap one origin for another
    epsilon     how much total used-clothing imports fall when their price rises
    eta         how much exporters send when the price rises
    C           how many times as much new clothes cost as used ones, before duty. Section 7 turns it
                into the choke price of a route, at which buyers stop buying used clothes
    p_hat_i     change in exporter i's price. These are the unknowns

## 4. Duties

A duty has a percentage part `a`, a per-kilo part `s`, and a rule for combining them.

    T(p) = 1 + a + s / (c * p)            rule "sum"
    T(p) = 1 + max( a, s / (c * p) )      rule "max": "35% or $0.40 per kg, whichever is higher"

`T` is the duty-paid price divided by the landed price, and `p` is `p_hat_i`. A per-kilo duty bites harder when clothes get cheaper, and it hits cheap bales harder than good ones.

    Tbase_ij = T(1) under the old duty
    Tnew_ij  = T(p_hat_i) under the new duty

**Between members of the European Union there is never a duty**, because goods move freely inside it. A duty set by an EU member applies to imports from outside the EU. Membership is taken at the last base year. A country counts as a member for the whole of the year it joined, and the United Kingdom counts up to 2020. Other customs unions are treated as separate countries.

**Trade deals.** A supplier with a trade deal may pay less than the general duty. The policy lab starts such a route from the supplier's own rate, a plain percentage. When a scenario changes a country's general duty, a supplier with a deal keeps its rate, unless the new duty is a plain percentage below it, which it then pays. A scenario can also name suppliers, or say every country, and then the new duty replaces the deal.

**What counts as today's duty in the lab** is the latest duty on record in the lab's base years, 2021 to 2023, because the trade in the base happened under it. Without a record in those years it is the nearest one since 2015, and the site shows its year. The page calls them "the 2023 rules", because some have changed since: Uganda charges 65% since July 1, 2026, and 50% in the lab. General rates and deals come from the World Bank's WITS / UNCTAD TRAINS records (deals from the latest year, 2017 to 2021, that has any).

Those records leave things out: amounts per kilo, surcharges with a name of their own, and the two rates behind an average. So the laws and official lists of 46 countries, which buy 69% of the tonnes in the base years, were looked up ([tariffs-today.md](research/tariffs-today.md)). What the records had wrong is mended in `data/duties-by-hand.csv` and `data/lab-deals-by-hand.csv`, with the law beside it. Where a rate changed in 2023, it is the one that held for most of that year. An amount in another currency is turned into dollars at its average rate of 2021 to 2023.

Counted are customs duties, extra customs duties, amounts per kilo, and every charge aimed at used clothes or used goods. Taxes that fall on nearly all imports count only where they come to 5% or more together. Smaller ones are left out, because they stay when a tariff changes (section 11).

Since 2018 some of the recorded deals are with groups whose members the World Bank does not list. A year with such a group cannot show that a deal has ended, so the deals of the years before it are kept. A deal waives the tariff but not a levy on top of it, as in Uganda. The whole table is `public/data/duties.json`. The tests in section 10 do not use it: their duties are in the list of events.

**When a country's present duty is not known** it is set to zero and the site says so.

**When changes overlap.** On each route the importer's latest duty or ban counts, and replaces its earlier one. An exporter's own ban holds whatever the importer does. If a country's supply is changed twice, the later change counts.

## 5. Demand

    P_hat_ij = p_hat_i * Tnew_ij / Tbase_ij                                duty-paid price on a route
    E_j      = sum_i X_ij * (1 + f) * Tbase_ij                             base spending
    w_ij     = X_ij * (1 + f) * Tbase_ij / E_j                             base shares

    P_hat_j  = [ sum_i w_ij * P_hat_ij^(1 - sigma) ]^(1 / (1 - sigma))     price index
             = exp( sum_i w_ij * ln P_hat_ij )                             if |sigma - 1| < 1e-9

    M_hat_ij = P_hat_ij^(-sigma) * P_hat_j^(sigma - epsilon)               quantity on a route

## 6. Supply, and the market clearing

    demand_hat_i = sum_j X_ij * M_hat_ij / sum_j X_ij
    supply_hat_i = z_i * p_hat_i^eta
    demand_hat_i = supply_hat_i      for every exporter i

`z_i` is 1 unless a scenario changes how much a country gives away (`z_i = 1.2` is 20% more).

Solve for all `p_hat_i` until the largest `|ln demand_hat_i - ln supply_hat_i|` is below 1e-10. This simple step always worked:

    ln p_hat_i  <-  ln p_hat_i + (ln demand_hat_i - ln supply_hat_i) / (eta + max(sigma, epsilon))

An exporter with no base exports is left out. An exporter whose every buyer is closed exports zero, its equation is dropped, and its price counts as zero: the sellers lose all they earned from exporting.

## 7. Bans

A banned route carries nothing: `M_hat_ij = 0`. The price index still needs a price for it, and "infinite" gives nonsense when `sigma` is near 1. So the index uses the choke price, at which buyers take new clothes instead:

    C_ij = max( 1.5, C * (1 + a_ij) / Tbase_ij )       P_hat_ij = C_ij on a closed route

`C` compares new and used clothes before duty, and `a_ij` is the percentage part of the old duty. New clothes are assumed to pay that part but not a duty per kilo, which hits cheap goods. **Where the old duty is a plain percentage, `C_ij` is simply `C`.** The difference matters for a country such as Rwanda today, where used clothes already pay several times their value.

**Never below 1.5.** On paper, a very heavy duty per kilo can make used clothes dearer than new ones. If people still buy them, the price at which they stop must be higher than today's. Nothing says how much higher, so 1.5 is a guess. It is how far off `C` itself may be (9.8 / 6.5).

If every origin is banned, imports are zero and `P_hat_j` is the same index over the `C_ij`.

**A duty can be as good as a ban.** After solving, any route whose new duty differs from its old one and whose `P_hat_ij` is above `C_ij` is treated as banned, and the model is solved again. Repeat until no new route is closed. A closed route stays closed. Naming today's duty again is not a change, and neither is switching between "sum" and "max" when the duty has only one part.

An export ban is the same rule, applied to the exporter's routes. Bans, like duties, do not apply between EU members.

## 8. What comes out

For each importer, base and new:

    tonnes        sum_i Q_ij                       sum_i Q_ij * M_hat_ij
    value, FOB    sum_i X_ij                       sum_i X_ij * p_hat_i * M_hat_ij
    duty revenue  sum_i (Tbase_ij - 1) * X_ij * (1 + f)
                                                   sum_i (Tnew_ij - 1) * X_ij * (1 + f) * p_hat_i * M_hat_ij
    price index   1                                P_hat_j        at the border, duty included
    buyers' loss or gain (consumer surplus)        E_j * (1 - P_hat_j^(1 - epsilon)) / (1 - epsilon)
                                                   -E_j * ln P_hat_j      if |epsilon - 1| < 1e-9

For each exporter: tonnes and value the same way, summed over `j`, its price `p_hat_i`, and

    sellers' loss or gain (producer surplus)       R_i * (z_i * p_hat_i^(1 + eta) - 1) / (1 + eta)
                                                   R_i = sum_j X_ij

(`z_i` is 1 unless a scenario changes how much the country gives away. Then this counts both the new price and the clothes that its sellers have more or fewer of.)

`P_hat_j` is an index of all routes. One that a ban has closed counts at its choke price (section 7), which nobody pays. So after a ban on some of a country's suppliers the lab shows no price at the border and none in shops, but what the ban is worth to the buyers.

When one tariff is set for several countries, the lab says for how many it is a cut: those where the new tariff would take less than the old one from the trade of before, at the prices of before.

The lab shows the buyers and sellers that an answer is about, and everybody else on lines of their own: when a large buyer leaves, prices fall for all the others, and that gain is often as large as the tariff. When sellers stop shipping to a country, its buyers have a line too.

Even with everybody counted, the gains and losses do not add up to a total for the world. When prices at the port fall, freight bills fall with them, because freight is a share of the price. Buyers gain that, and the model counts nobody as losing it.

**Two side sums, kept apart from the model:**

- **New clothes bought instead** = `D` times the used clothes lost, by weight. `D` is how many new garments one used garment stands in for, from shopper surveys in Angola, Malawi and Mozambique.
  The one real case says that this may be far too much. For Rwanda's duty of 2016 the sum gives 7,300 tonnes more a year. There is no good count of what came instead, and none is that high (2017 to 2019 against 2015):
  - Rwanda's trade ministry lists four kinds of clothes by name: for babies, for men and boys, for women and girls, and T-shirts. They went up by 986 tonnes (`data/rwanda-new-clothes.csv`, from [its paper of December 2022](https://www.minicom.gov.rw/fileadmin/user_upload/Minicom/Publications/Policies/Rwanda_Strategy_for_Textile_Apparel_and_Leather_Strategy__December_2022.pdf#page=51), page 51 of the PDF). The same table has a line "Others", larger than the four together, that went up by 1,083. It does not say what is in it.
  - Rwanda told the United Nations about all 34 kinds of clothes. They went up by 3,934 tonnes (`data/rwanda-all-new-clothes.csv`), but the UN had to estimate two thirds of the weight for 2015. In dollars they went down by 11%.
  - 2015 was a high year for new clothes. Against 2013 to 2015, the model's base years, the UN's weight went up by 4,820 tonnes a year.

  So the sum is one and a half to seven times what came. The policy lab says beside the number that it may be far too high. It leaves the number out when used clothes gain, because the sum could then take away more new clothes than a country buys.
- **Shop price** = `1 + 0.30 * (P_hat_j - 1)`. Border cost is 26% to 35% of the shop price in Ghana, Kenya and Mozambique, by pages 28 and 32 of [a study by Oxford Economics](https://circulareconomy.europa.eu/platform/sites/default/files/2025-02/OE_SHC-Socioeconomic-Impact-Study.pdf) that the used-clothing industry paid for. The range takes these in: its ends use 0.26 or 0.35, whichever is further from the middle. This assumes the rest of the shop price stays the same in dollars.

## 9. Numbers

"Low" and "high" are the 5th and 95th percentiles.

| Name | Middle | Low | High | Shape | Basis |
|---|---|---|---|---|---|
| `sigma` | 1.7 | 1.1 | 2.6 | lognormal | Three published estimates for this product: 1.38, 1.7, 2.0. A fourth, found after the range was set, is higher: a median of 2.19 over 119 importers |
| `epsilon` | 1.0 | 0.5 | 2.0 | lognormal | **Set as a guess**, from estimates for all products and for textiles. Two estimates for this product were found afterwards, with medians of 0.98 (111 countries) and 0.86 (75 countries). They back the middle. They say little about the range, because their method pulls countries that buy a lot toward 1 |
| `eta` | 0.4 | 0.1 | 1.5 | lognormal | **A guess**, from UK prices and collections |
| `C` | 6.5 | 4.4 | 9.8 | lognormal | New against used import prices, Tanzania |
| `f` | 0.10 | 0.035 | 0.29 | lognormal | **A guess** |
| `D` | 0.45 | 0.35 | 0.63 | triangular | Shopper surveys in three countries |

**The headline number** uses the middle values. **The range** comes from 400 random draws of all six at once; it is the 5th to 95th percentile of the results. A total for a group of countries is added up within each draw first.

    lognormal draw = middle * exp( z * ln(high / low) / 3.29 ),  z standard normal
    `D`            = a triangle peaking at the middle, with 5% of it below `low` and 5% above `high`

Draw `sigma` and `epsilon` together, and draw both again if `sigma < 1.05` or `epsilon > sigma`. (Another country's used clothes are a closer swap than new clothes.) That trims the ranges really used to about 1.2 to 2.7 for `sigma` and 0.5 to 1.6 for `epsilon`.

**`epsilon` matters most, and no estimate of it is good enough to rely on.** When one small country taxes every origin alike, its imports change by about (duty-paid price change)^(-epsilon), and the other numbers matter little. They matter more for a country that is its suppliers' main buyer.

The range covers doubt about these six numbers. It does not cover wars, currency crises or anything else that moves trade.

## 10. Testing it on real policy changes

**This section, the event list and the numbers in section 9 were committed before the model was run on any event.** The commit is named on the scorecard.

### 10.1 Two sets of tests

**A. Known events.** Policy changes found in gazettes, treaties, trade reviews and news, listed in `src/model/events/known.json` with sources. Rwanda 2016 is one. A country is scored when all of this holds:

1. The month and both rates come from a law, gazette, treaty, trade review or duty database.
2. The tariff-paid price moved by 9% or more. (A rise from 10% to 20% is one of 9%. The largest move left out for its size is 7%.)
3. The change covered at least one full calendar year.
4. The rules it replaced had been in force for at least 24 of the 36 months before `Y`.
5. The country imported at least 500 tonnes a year in the base years and is not a hub (rule 5 below).
6. Its main suppliers pay the tariff (rule 7 below), unless the change is itself a special rate.

The old rate is the one in the law. Where the rate on record changed inside the base years, it is their average. If something else happened at the same time (a recession, a currency crash, a political crisis), the country is still scored and the scorecard says so beside it. Countries that fail are listed with the rule they failed.

**B. Big tariff changes on record.** A program picks these. Only rule 9 needs a person's judgment. `scripts/find-changes.ts` reads every country's general duty on HS 630900 since 1995 from the World Bank's WITS / UNCTAD TRAINS database (`data/duties.csv`) and keeps a change when all of this holds. `Y` is the first year at the new rate.

1. The rate moved by 10 points or more between `Y-1` and `Y`, both years are on record, and `Y` is 1998 to 2021.
2. Every rate on record from `Y-3` to `Y+2` is a pure percentage. The database cannot value a duty per kilo.
3. It was steady before and it lasted: every rate on record from `Y-3` to `Y-1` is within 5 points of the rate in `Y-1`, and every rate on record from `Y` to `Y+2` is still at least 5 points away from it, on the same side.
4. The country imported at least 500 tonnes a year on average in the three base years.
5. It is not a hub: in the base years it exported less than half as much as it imported, in tonnes. Clothes brought in to be sorted and sold on usually do not pay the tariff.
6. It did not join the European Union between `Y-3` and `Y+2`. Joining changes border checks and how trade is counted, not only the tariff.
7. Its main suppliers pay the tariff: suppliers with a special rate at least 5 points lower on record in `Y-1` to `Y+2` (`data/special-rates.csv`) made up less than half of its base imports, in tonnes.
8. No known event (set A) covers that country within three years.
9. No better source contradicts the database, and no ban or licence decides how much comes in. A country that hands out no licences does not react to its tariff. These are listed in `data/changes-overruled.csv` with the source.

A second change within three years of the first is part of the first.

The old rate is the average of the rates on record in the base years, and the new rate the average in `Y` to `Y+2`. Every change that fails a rule is listed in `data/changes-left-out.csv` with the rule it failed.

### 10.2 Windows

    Y      = the year the policy took effect
    base   = the average of Y-3, Y-2, Y-1
    first  = the first full calendar year with the policy (Y if it began in January, otherwise Y+1)
    after  = the average of first, first+1, first+2       this is the main result
    early  = the year `first` alone                       shown as well, beside the same control countries

A policy that was undone sooner is measured over its own full years only (Tanzania 2016: 2017 alone). For set B the database gives only a year, so `first = Y`. Where a law could be checked, that year was sometimes late, by up to two years (East Africa's cut of July 2009 shows up in 2011). A late year puts some of the new policy into the base, so the measured effect comes out too small. The year 2024 is not used in any window.

### 10.3 What happened, fairly measured

Trade moves for many reasons. So each country is compared with similar countries over the same years.

    change_j  = ln( tonnes_j in window ) - ln( tonnes_j in base )
    controls  = countries in the same World Bank region that imported at least 500 tonnes a year in the base,
                imported something in every year of the window, and between Y-3 and Y+2, or the end of the
                window if that is later, had no known event, no move of 10 points or more on record,
                and did not join or leave the European Union
    effect_j  = change_j - median change of the controls

If a region has fewer than five controls, use every country in the world that passes the other tests. A place that the World Bank puts in no region is a control only then.

**A control has to be a country where nothing happened, so doubt counts against it.** A move on record counts as the database prints it, also across years without a record, and also into or out of a duty per kilo. The database cannot value those, so nobody can tell from it whether the duty itself moved.

**What stayed in the country.** After its 2016 tariff Rwanda became a road to DR Congo: by its own records it sent 17,400 tonnes abroad in 2017, against 1,600 in 2015. World trade records (BACI) miss most of that. A tariff on clothes sold in Rwanda should be judged on clothes that stayed in Rwanda, so Rwanda gets two rows: imports minus exports from its own customs records (`data/rwanda-own-records.csv`), which is the main one, and imports alone from BACI. The site also shows those records by month (`data/rwanda-by-month.csv`), where the break falls in July 2016. No score uses the months.

**Placebo.** Do the same sum for each control country against the other controls. That shows how far a country wanders when nothing happened. An effect counts as **clear** when it is bigger than 90% of the placebos in size.

### 10.4 Scores

A set with fewer than three tests gets no score. The model's prediction is `ln( new tonnes / base tonnes )` for that country. A **miss** is the distance between two such numbers, whichever is larger: 0.7 is a factor of two.

1. Is the measured effect inside the model's 5% to 95% range?
2. The model's average miss, next to the average miss of the guess that the policy did nothing.
3. **Skill** = 1 - (the model's misses added up) / (the do-nothing guess's misses added up). 0 is no better than guessing that nothing happens. Because trade also moves for other reasons, even a model that is exactly right scores close to 0 (point 6).
4. **Slope**: the line `effect = b * prediction` that makes the misses smallest. It is the median of effect / prediction over the tests, with each test weighted by the size of its prediction. 1 is perfect, 0 means the model's numbers say nothing about what happened, and 2 means trade moves twice as much as the model says.
5. **Could chance do that?** Give each event's prediction to one of its own control countries, picked at random, find the slope again, and repeat 2,000 times. The slopes that come out are what luck alone gives. The scorecard shows their 5th to 95th percentile, and how often luck did at least as well as the real slope.
6. **What would a perfect model score?** Take the model's predictions as the truth, add the placebo of one of each event's own control countries, picked at random, score that, and repeat 2,000 times. The scorecard shows the 5th to 95th percentile of the skill, the slope and the number in range beside the real ones. Only a score below that range counts against the model.
7. **One word for each row**, by this rule and in this order. *Can't tell*: the effect is not clear, and either it is inside the model's range or the miss is no bigger than normal ups and downs (nine in ten control countries moved less). *In range*: it is inside the range. *Wrong way*: trade moved in the other direction. *Too weak*: trade moved more than the model said. *Too strong*: trade moved less.

Scores are given for all events, for set A and for set B. **Rwanda and the bans are shown but are in none of them.**

**Misses are not squared, on purpose.** In years when no tariff changed, half of all countries stay within a factor of 1.3 of similar countries, but one in ten moves by a factor of about 2.8 or more. Squaring would let one odd country decide the score. (Those figures come from 2,688 quiet country-years from 1998 to 2021, before any event was scored.)

**Import bans are shown but not scored.** The model says a ban stops all trade. What the data then show is how well the ban was enforced, not whether the model is right.

Trade below 1% of the base counts as 1%, because zero has no logarithm.

### 10.5 Rules

1. No number in section 9 changes after a score is seen.
2. A bug fix reruns everything, and the old and new scores are both kept in `docs/SCORECARD.md`.
3. Nothing else that happened (a recession, a war) is added to help the model. It is mentioned in words.
4. **Rwanda is not a blind test, so it is left out of the scores.** Its import figures were seen before the ranges in section 9 were set, and both of its measures were seen before the main one was chosen. The ranges come from other evidence, but the scorecard says so. The other known events were not chosen blind either. The person who sorted them had already seen how imports moved in those countries. No event was moved because of its result, but a reader has only our word for that. Set B was found by a program that reads only tariffs and earlier trade, so its score counts for more.
5. **These tests are weak, and that was known before they were run.** The model expects most of these changes to move imports by 5% to 20%, and quiet countries often move more than that. In a trial, a model that was exactly right got "Can't tell" on about 18 of 21 rows, and so did one that knew nothing. The scores can show that the model is badly wrong. They cannot show that it is right. Rows of one policy (CAFTA-DR, the East African tariff) share a year and a region, so they are fewer tests than they look.

### 10.6 What the data say about `epsilon`

The published estimates of `epsilon` for this product share one price effect across all countries, so they say little about how sure we can be. The data are also asked directly:

    ln tonnes_jt = - epsilon * ln(1 + a_jt) + country effect_j + region-by-year effect_rt + error_jt

using 1996 to 2023, every country and year with a pure percentage rate, and countries that imported at least 500 tonnes a year on average. Hubs (rule 5 above, over the whole period) and members of the European Union, from the year they joined, are left out, because their imports mostly do not pay the general rate. Standard errors are clustered by country, by leaving out one country at a time.

It is estimated twice. **The main one is least squares on logs.** The other is Poisson pseudo-maximum likelihood on tonnes. That is the usual choice for trade data, because it keeps years with no trade. But no country-year in this sample is without trade, and on made-up data Poisson was about five times less sharp, because a few very large importers decide it. As a check, the tariff three years ahead is added to the equation beside today's. A tariff cannot move trade before it exists, so its number should be near zero. (On its own it would not be: tariffs change slowly, so a future one stands in for today's.)

This is a check on the guess in section 9, not a replacement. Countries do not change tariffs at random, and errors in the tariff records pull the answer toward zero. It is not sharp either. In 1,500 made-up worlds with these countries and tariffs, trade as restless as in quiet years, and a true `epsilon` of 1, nine in ten least squares answers fell between -0.3 and 2.2, and nine in ten Poisson answers between -4.4 and 7.2. It is reported whatever it says.

### 10.7 A forecast on the record

The tests above look back, so a reader has only our word that nobody looked first. The model therefore also says what it expects of a change too new for the data. On July 1, 2026 Uganda raised its environmental levy on used clothes from 15% to 30%, on top of a 35% tariff. That is 65% instead of 50% for every supplier without a trade deal.

    prediction = ln( new tonnes / base tonnes ), from the policy lab's base (2021 to 2023), middle values and 400 draws
    check      = section 10.3 with Y = 2026, base 2023 to 2025 and window 2027 to 2029

`scripts/forecast.ts` writes it to `public/data/forecast.json` once, with the day and the commit that fixed the numbers. It does not change after that, whatever happens. The file also holds how far nine in ten similar countries moved by themselves between 2017 to 2019 and 2021 to 2023. The model expects a much smaller effect than that, so this one country cannot settle much either way.

## 11. Limits

| Limit | What it means |
|---|---|
| `epsilon` is poorly known | The size of every answer is uncertain by about a factor of two. The range shows it |
| Changes larger than any test | With `epsilon` at 1, the drop is 1 - 1 / (how many times dearer the border price gets). If Kenya copies Rwanda, the price becomes 2.55 times as high, so the 61% is mostly the guess about buyers and not something the model finds. By the model's own reckoning, the tested changes move trade by 8% to 22%. Even a good score on those would say little about a change of this size |
| Hubs | The UAE, Pakistan, Poland and others buy, sort and resell. Trade data name one country that a shipment came from, not who wore the clothes. The model does not pass a tax on a hub back to the countries that supplied it. Nor does it see that a hub which sells less also needs less: if Kenya copies Rwanda, it has Pakistan selling 6,200 tonnes less a year and still buying 7,700 more. The lab says so under the table |
| One side's word | BACI has one figure for a route, also where only one customs office wrote it down. In 2023 the sellers' own lists have less than half of it, or nothing, for 24% of the dollars (`data/sellers-lists.csv`), and the buyers' lists for 10% (`data/buyers-lists.csv`). For another 6% one of the two sent no report. A report without that side of a country's trade counts as none. Where no list has half of BACI's figure, it is nobody's word, and the site says so. Those are 123 of the 186,599 yearly figures for a route: for 110 both lists fall short, as for what Tajikistan bought from Russia in 2017, and for 13 one does and the other side sent none, as for what Somalia bought from Hungary in 2024. BACI may rest on lists that have been corrected since. Iraq and Nigeria are the largest buyers that rest on the sellers' word. Nigeria's customs counted 817 tonnes in 2023, and BACI has 65,065. Iraq's counted 3,073, in a report that came too late for BACI, which has 79,505. The model starts from BACI's figure. China's list has 24 tonnes for Rwanda in 2015 and nothing in 2017, where Rwanda has 7,958 and 8,604. Neither has to be wrong: the United Nations asks buyers for the country of origin, and sellers for the last destination they know ([manual of 2010](https://unstats.un.org/unsd/trade/eg-imts/IMTS%202010%20(English).pdf), 6.25). The site says so for every large supplier or buyer like that, and for a country whose own total is far from BACI's |
| Bans on paper | Nigeria, the Philippines, Morocco and others ban used clothes or give no licences, yet other countries report selling to them. The model takes the recorded trade as it is |
| Smuggling | A high duty rewards hiding bales or sending them through a neighbor. The model predicts trade, and customs records only what is declared |
| Trade deals | WITS records the rate a supplier may claim, and in some years it leaves the deals out. Where the lab knows of none, it says so beside the tariff. Used clothes were mostly made somewhere else, so some bales may not qualify for a deal |
| Rwanda's own records | What stayed in Rwanda is imports less exports, and only Rwanda's papers have those exports. DR Congo reports 579 tonnes from Rwanda in 2017, where Rwanda has 15,427, and never more than 5% of Rwanda's figure since the duty (`data/rwanda-other-side.csv`). It may list bales under the country they first came from. Rwanda's imports also jump by 66% in 2015, and what the sellers list by 5%. The sellers list far less in all: 23,464 tonnes for 2013 to 2015, where Rwanda has 80,985, and 18,055 for 2017 to 2019, where it has 59,049. Between the two, Rwanda's imports fell by 27%, and what the sellers list by 23%, or by 37% without China, which has 24 to 47 tonnes a year before the duty, none in 2016 and 2017 and more than 1,100 a year after that |
| A duty per kilo favors dear bales | $2.50 weighs less on clothes worth $2 a kilo than on clothes worth $0.50, so traders may send better sorted bales. The model keeps the price per kilo of every route as it was |
| No new routes | A route with no base trade stays at zero. In 2017 to 2019, routes new since 2013 to 2015 carried 0.7% of the value |
| Clothes and shoes together | Trade codes do not separate them. Where they have different duties, the clothing rate is used |
| A duty per kilo that is already very heavy | Where it has lifted used clothes past the price of new ones, the choke price is a guess (section 7) |
| A ban on some origins only | Losing a supplier raises the model's price index, and when `epsilon` is below 1 buyers then spend more on the others, so total tonnes can even rise. If Iraq banned China, its largest supplier, the model says -6%, with a range of -25% to +16%. Trust which suppliers gain more than the total |
| Dollars, not tonnes, are balanced | Supply and demand meet in base-year dollars. When buyers move from dear bales to cheap ones, the world's tonnes can rise a little. One country's can rise a lot: if Chile banned used clothes from China, the model has it buying 10% less at the old prices, and 10% more tonnes. Where the two go different ways, the lab says so |
| Weights that are wrong but not odd | A weight up to 4 times off is not replaced (section 2). China to Angola in 2022 is 156,871 tonnes in BACI, but China's customs weighed 69,779 and Angola's 55,482. With either, what Angola gains if Kenya copies Rwanda falls from 5,370 tonnes a year to 3,633 or 3,348, and the UAE gains more than it does. Tajikistan's total for 2022, one of the lab's three base years, is 6.8 times the year before's and 26 times the year after's |
| Price per kilo is not a price | It mixes quality, sorting and shoes. It is used only to convert per-kilo duties |
| Timing | Results are for a few years after a change, not next month |
| Local effects | Factories, traders, jobs, waste and retaliation are outside the model |
| What a tariff brings in | The model counts every bale that would still come in as taxed. For Rwanda it says that the tariff would bring in 2.8 times as much as before, with a range of 1.5 to 4.5. By the tonnes that Rwanda's own records have as cleared to stay, it brought in 81% less (2017 to 2019 against 2015), and 6% less in 2020 and 2021. That takes $0.84 a kilo for 2015, from BACI, and a tenth more for freight, which is a guess. With the $0.81 in Rwanda's own report, freight included, it is 79% less and 7% more, so the site calls the second one "about as much". Bales that were smuggled, or down as passing through, paid nothing. The count begins in 2015, so that is the only year before, and the year in which the most stayed. It ends in 2021. In 2022 and 2023 far more stayed (13,968 and 11,822 tonnes by imports less exports, against 6,743 and 3,720 in 2020 and 2021), and how much of that paid the tariff isn't known: in the years that have both counts they are often far apart |
| Small taxes on all imports are left out of the lab | Many countries also charge a little on nearly all imports, for a railway, an inspection, the customs computers or a union of countries. The tests were corrected for those ([import-taxes.md](research/import-taxes.md)). The lab leaves them out where they come to less than 5% together, as in 17 of the 46 countries looked up: from 1.5% in Tanzania and Uganda to 4% in Kenya and 4.85% in Ghana (`data/small-levies.csv`). With them in, the answers for these countries move by at most 1.2 points. Kenya's were 5.5% until June 2023, and with those, copying Rwanda cuts what it buys by 60.4% and not 61.4% |
| Lowest customs values | Some customs offices tax used clothes on a lowest price, whatever the bill says: Malawi on $1.90 a kilo since 2023, Honduras on $1.87, Ivory Coast on 500 CFA francs in 2017, Cameroon on an amount per container. Cheap bales pay more there than the tariff says, and the lab does not know it |
| Tariffs that nobody looked up | The other countries outside the European Union, which buy 17% of the tonnes, start from the World Bank's record or the few laws that were already known. For 11 of the 46 that were looked up, the record was off by 2 points or more, or had nothing |
| Shared tariffs | The lab lets every country set its own tariff. Members of a customs union can't, unless the others agree |

The limits of the tests, all found after the scores had been seen. None of them changes a rule or a score:

| Limit | What it means |
|---|---|
| Tonnes, not dollars | The tests count tonnes, and weights are recorded less well than dollars. By the same rules in dollars, Algeria 2002 can't be judged, and Burundi 2016 can be, against the model. [SCORECARD.md](SCORECARD.md#the-same-tests-in-dollars) has every row |
| Fewer tests than rows | Point 6 of section 10.4 gives every row its own luck, but Tanzania and Burundi 2016 are one tariff, and the three rows of 2006 are one trade deal. With one draw of luck for each policy, the score no longer stands out from what a model that is exactly right would get |
| What "quiet" rests on | A comparison country is quiet when the tariff database shows no big change. Nobody looked up its laws, though most of the changes that the same database showed for the tests did not hold up. 72 of the 162 comparison countries have a year without a tariff on record |
| Who is in the comparison | It takes in countries that were closed to used clothes at the time (Ethiopia and Nigeria next to East Africa, Mexico and Colombia next to Central America), and one trade that probably never happened: St Vincent's 4,254 tonnes in 2003, against 114 the year before and 14 two years later. Without them no verdict changes, though Burundi 2016 comes close to "Wrong way". `node scripts/comparison.ts` shows it |
| Where the one judged test starts | Algeria's three base years were the bottom of a collapse. Its special tax on used clothes was 60% in 1997, 50% in 1998 and 100% from 1999, and imports fell from 10,991 tonnes to 472. So part of the rise after 2001 is a return to what was normal |
| Whose weights | Two of the nine tests have years in which the country's own customs weighed less than half of the tonnes here, or more than twice as many. Angola 2020 is inside the model's range by a hair. Angola's customs have 188,923 tonnes for 2018 and 93,139 for 2022, where BACI has 82,811 and 196,047, and with those two imports fall by 48%, which would be judged "Too weak". Most of the 2022 total is the one weight named above, from China. The two offices disagree about 2017 as well, so this doesn't show what really happened, only that the row hangs on whose weights are right. Algeria 2002 is outside either way. `scripts/score.ts` works both out, and no score uses them |
| No stronger test yet | A search of the tariff laws of about 100 countries found 12 changes that a new test could use (`data/law-changes.csv`). By `node scripts/strength.ts`, such a test would tell a model that is exactly right from one without any reaction only 29% of the time. The rule was at least half of the time, so it was not run, and nobody has looked at what trade did after those changes ([stronger-tests.md](research/stronger-tests.md)) |
| Only tests could be taken out | The second look at import taxes went through the 21 changes already picked. It could find a test that was none, but never one that had been missed |

## 12. Checks any version must pass

**No change** gives 1 for every hat.

**One small country, supply almost perfectly elastic.** With `eta = 1e7` and the same percentage duty on every origin, imports change by `(Tnew / Tbase)^(-epsilon)` for any `sigma`.

**The example that comes with GSIM.** Countries USA, Japan, EU, rest of world. `sigma 5, epsilon 1.25, eta 1.5, f 0`. Rows export, columns import, home sales included, and the EU rule in section 4 switched off:

    X  = [[0,50,200,300],[500,0,150,200],[300,100,200,200],[50,100,110,20]]
    T0 = [[1,1.21,1.41,1.22],[1.37,1,1.31,1.23],[1.32,1.36,1,1.18],[1.57,1.41,1.25,1.15]]
    T1 = T0, except USA to EU = 1 and EU to USA = 1
    p_hat_i = 1.12646   0.96771   1.079329  0.982674
    P_hat_j = 0.90206   1.039549  0.90599   1.053765

These are not GSIM's numbers. GSIM is linear, which is right for small changes only, and its published answer for the export prices is +7.9181%, -3.1621%, +4.8049% and -1.8372% (`GSIM4x4.XLS`). For a very small part of the same change, scaled back up, this model must give those four, to five decimals.

**A ban.** Same `X`, no duties, `f 0, sigma 1.7, epsilon 1, eta 0.4, C 6.5`. USA bans EU goods:

    p_hat_i = 0.979643  1.105068  0.781802  1.015057
    P_hat_j = 1.658018  0.903097  0.939966  0.946519
    M_hat into USA: Japan 1.202129, EU 0, rest of world 1.388926

**A per-kilo duty.** `X = [[60,40],[30,120],[10,40]]`, landed cost `c = [[0.8,0.9],[1.2,1.1],[2.5,2.0]]`, both importers at 35%. Importer 1 moves to "35% or $2.50 per kg, whichever is higher". Same numbers as the ban test:

    p_hat_i = 0.691742  0.898990  0.951758
    P_hat_j = 2.415519  0.858910
    M_hat into importer 1 = 0.316809  0.481872  0.990719

**A heavy duty per kilo.** Same `X` and `c` as the last example. Importer 1 starts at 35% plus $1 per kg and moves to 35% plus $8 per kg. Importer 2 stays at 35%. The choke price of exporter 1 there is 6.5 * 1.35 / 2.6 = 3.375, so it is priced out:

    p_hat_i = 0.598776  0.856383  0.877208
    P_hat_j = 3.347470  0.794837
    M_hat into importer 1 = 0  0.266129  0.488931

**The two versions** must agree to a relative difference below 1e-6 on 50 made-up scenarios, 15 of them extreme on purpose. A number smaller than 0.001 (one kilo, one dollar) is compared as if it were 0.001. Gains can be zero, so they are compared as a share of base spending and base sales, and new clothes bought instead as a share of used imports. The EU members and the middle values of section 9 must be identical.

## 13. Changes to this file

| When | What changed | Why | Any event scored yet? |
|---|---|---|---|
| Dec 22, 2026 | First version, commit `4804c5e` | | No |
| Dec 22, 2026 | Section 2: the rule for repairing weights written out | It was only in the code | No |
| Dec 22, 2026 | Section 10.1 B: 10 points instead of 10% of the price, and the rules on steadiness, hubs, EU joiners and special rates | The first rule found 9 changes, two of them countries joining the EU. The rules were compared by counting changes, using only tariffs and trade before each change | No |
| Dec 22, 2026 | Sections 10.3, 10.4 and 10.6: cleaner control countries, the luck test, bans shown apart, and how `epsilon` is estimated | Written out before use | No |
| Dec 22, 2026 | Sections 2, 4, 6, 8, 9 and 12: gaps filled in and unclear wording fixed. The range of `f` is written as its formula really gives it (0.035 to 0.29, not 0.03 to 0.25) | Found by the agent writing the Python version from this file alone | No |
| Dec 22, 2026 | Section 7: the choke price allows for a duty per kilo that is already there. Section 4: an export ban holds whatever the importer does. Section 6: a seller who loses every buyer has price zero | Same. Without the first, a country that already taxes used clothes heavily could almost never be priced out. All three were added to the Python version by an agent that had seen both | No |
| Dec 22, 2026 | Section 10: how known events are chosen, rule 9, short-lived policies, Rwanda's second measure, and Rwanda left out of the scores | The research on laws was finished. Rwanda's two results (-27% for imports, -99% for what stayed) were seen while it was written. The import figures of the other listed countries had been seen too, but were not used to decide | No |
| Dec 22, 2026 | Section 2: a route is compared with its own other years, and a bad weight is replaced with the route's usual price when it has one | US exports to Pakistan, 3.7% of world value, had a weight ten times too small. Some test windows change too (Angola's, for one). Added to both versions by an agent that had seen both | No |
| Dec 22, 2026 | Section 7: a choke price is never below 1.5, and naming today's duty again is not a change | With a floor of 1, a rise of one cent on a very heavy duty per kilo wiped out over 90% of imports. No test starts from a duty heavy enough for this to matter. Added to both versions by an agent that had seen both | No |
| Dec 22, 2026 | Sections 9 and 10.6: published estimates of `epsilon` for this product, and a fourth of `sigma` | Found by the agent that checked the facts. No number changed | No |
| Dec 22, 2026 | Sections 3, 8, 11 and 12: clearer wording, two more limits and one more example | Found while the two versions were compared | No |
| Dec 22, 2026 | Section 10.4: misses are no longer squared, and the line goes through zero | A trial on 20 made-up tariffs in quiet years showed that one odd country could decide the score | No |
| Dec 22, 2026 | Section 10.1 A: the rules for known events spelled out and applied to every event. Burundi 2016 and Costa Rica 2009 are now scored. Jordan 2022 is not, because 86% of its imports already paid nothing. El Salvador's and Guatemala's old rates are averages of the base years | A review before any score, by an agent told to read as an economist, found events left out for reasons that were not in the rules. Burundi's imports were known to have moved the opposite way to the model, so adding it can only hurt the score | No |
| Dec 22, 2026 | Section 10.1 B: Mongolia 1998 is dropped by rule 9 | The IMF says the duty went in 1997, not 1998, so the base years already include months without it | No |
| Dec 22, 2026 | Section 10.3: control countries must be quiet to the end of the window. Section 10.4: the perfect-model yardstick and the one-word verdicts are new, and the score for suppliers' shares is gone. Section 10.6: the later tariff is added beside today's, not in its place | Same review. In its trials a perfect model scored close to 0 for skill, and the share score was above 0.9 on pure noise in four runs out of five when one supplier held nearly everything | No |
| Dec 22, 2026 | Section 11: what a ban on some origins does to the total | Same review | No |
| Dec 22, 2026 | Section 4: a supplier with a trade deal keeps its own rate when only the general duty changes, and what counts as today's duty in the policy lab | Today's duties needed a rule for deals. Guatemala charges 15% in general but nothing on American clothes, which are 98% of its imports. No test uses it: every change on the list covers all suppliers or names the ones it covers | No |
| Dec 22, 2026 | Section 10.7: a forecast on the record. Section 9: how a total for a group of countries gets its range | A forecast made before the facts needs no trust. The policy lab shows groups | No |
| Dec 22, 2026 | Section 10.3: when doubt rules out a control country, and leaving the European Union. Section 10.1: the size rule says 9% instead of "about 10%", which changes no event. Section 10.6: least squares is the main estimate. Sections 10.1 to 10.4: small gaps filled in | Found by writing the scoring a second time from this file. It also found mistakes in the first version, which had picked other control countries than this file says for 18 of 28 rows. They are fixed, and the two now agree on made-up tests | No |
| Dec 22, 2026 | Section 4: which trade deals the policy lab counts, and that no deal waives a levy. Sections 9 and 10.1: two headings claim less | More of the World Bank's records arrived, and some name groups without saying who is in them. 0.7% of the trade gets another rate, and the lab's ready-made cases stay the same. No test uses the lab's duties | Yes |
| Dec 23, 2026 | Section 2: an odd weight stays only when somebody weighed the clothes, and everybody who did is behind it | A review after the first scores found that the old rule had replaced 46,210 weights, many of them real. It had turned 1,133 tonnes from the Netherlands to Britain in 2022 into 15,253, though both customs offices had weighed what BACI says. The new rule was settled from what the offices reported, and fixed before the scores were run again. Changed in both versions by an agent that had seen both | Yes |
| Dec 23, 2026 | No rule. Two sets of figures in section 10 came from trials that nobody could repeat, so both now have a script. On the corrected weights: for 10.4, 2,384 quiet country-years, half within 1.29 times of similar countries and nine in ten within 2.53 (`scripts/quiet-years.ts`). For 10.6, nine in ten least squares answers fall between -0.1 and 2.0 in 1,500 made-up worlds, and nine in ten Poisson answers between -2.3 and 4.5 in 300 (`python -m bale.epsilon --worlds`) | A review after the first scores asked for them. The text of section 10 stays as it was before the scores | Yes |
| Dec 23, 2026 | No rule. With every import tax counted, 12 of the 21 changes no longer pass section 10.1, so they are out of the scores, and Algeria 2002 has the rates it really had ([import-taxes.md](research/import-taxes.md)). The lists are `taken-out.json`, `corrected.json` and `close-calls.json` in `src/model/events/` | A review after the first scores found that Madagascar's tariff rise of 2005 was two taxes becoming one. Agents who were not shown the scores looked up all 21, and every decision was written down before the new scores were worked out | Yes |
| Dec 24, 2026 | No rule, number, test or score. Section 2: the sentence in bold said the opposite of the rule under it, for 74 of the 102 weights replaced. Section 8: the buyers in all other countries. Section 11: what a tariff brings in, other import taxes, shared tariffs, weights that are wrong but not odd, and the limits of the tests. Section 2: what the rule for weights lets through | A second review after the scores, by an economist's and an engineer's eye. The checks it asked for (dollars, and one draw of luck for each policy) are in the scorecard, beside the scores and not in their place | Yes |
| Dec 24, 2026 | No rule, number, test or score. Section 8: what Rwanda's customs says about new clothes. Section 11: changes larger than any test, whose records say what stayed in Rwanda, duties per kilo, hubs that sell less, and the price behind what a tariff brings in. One reason in the list of events never tested was wrong (Argentina 2022), and `reworded.json` has the right one | A third review after the scores, by an economist's and a designer's eye. The new checks use what DR Congo and the sellers report (`data/rwanda-other-side.csv`) and what Rwanda's customs counted (`data/rwanda-new-clothes.csv`) | Yes |
| Dec 24, 2026 | No rule and no number of the model. The tariffs of Serbia, Serbia and Montenegro, Taiwan, and Sudan before 2012 are in: 51 more lines in `data/duties.csv`. In the policy lab Serbia now starts from 30% and Taiwan from 10%, where both started from zero. In the tests Sudan is no longer a comparison country around 2005, which changes no verdict, and no skill by more than 0.002. The estimate of section 10.6 goes from 0.54 to 0.66 by least squares, and from 0.99 to 1.00 by Poisson. The figures under 10.4 are now 2,369 country-years, 1.29 times and 2.51 times. Section 12: what GSIM itself gives for its example, which the model must give too when the change is small | The same review, by an engineer's eye. The World Bank files these four under numbers of its own (891, 158 and 736), so nobody had asked for them. The script now asks for every number on its list, and stops when a place gets no answer | Yes |
| Dec 24, 2026 | Section 4: where the general duty on record is older than 2017, trade deals are looked for from 2015 on, and not from 2017. Only Tunisia's is that old. Arab countries, which sell it 0.6% of its used clothes, pay nothing there in the lab now. The EU sells it 83% and still pays the 20%, because its agreement with Tunisia leaves used clothes out (article 12 and annex 6). The lab also says where no deal is on record. No test uses the lab's duties | A fourth review, by an engineer's eye, asked why the biggest buyer without a deal had none | Yes |
| Dec 24, 2026 | No rule, number, test or score. Section 11: how much of the trade only the buyer wrote down, and how much less the sellers list for Rwanda in all | The same review, by an economist's eye. The largest arrow of the first view, China's to Rwanda in 2017, rests on Rwanda's records alone, and no page said so. The site now says it for every route and year (`data/sellers-lists.csv`) | Yes |
| Dec 24, 2026 | No rule, number, test or score. Section 2: a warning where a country's own customs are far from a total. Section 11: how much of the trade only the seller wrote down, and two tests with years that the country's own customs weighed very differently | A fifth review, by an agent told to read as an economist. Angola's 196,047 tonnes of 2022, Nigeria's whole trade and the row Angola 2020 rested on figures that the countries' own customs don't have. Section 11 named the first, and the site didn't. The UN was asked for every country's own yearly totals and for the buyers' lists (`data/own-totals.csv`, `data/buyers-lists.csv`) | Yes |
| Dec 24, 2026 | No rule, test or score. Section 8: the range of the price in shops has the source's 26% to 35% in it, and three counts of Rwanda's new clothes stand where there was one. Sections 2 and 11: reports that came too late for BACI, and trade that one side sent no report about | A sixth review, by two agents told to read as economists. The site said that there was no report from Iraq, Haiti or Honduras, and by now there is. "About 1,000 more" new clothes in Rwanda was four lines of a longer table. For a group of countries the policy lab now also says which ones ban used clothes on paper, and for which ones the tariff is a cut | Yes |
| Dec 24, 2026 | No rule, number, test or score. Section 2: a report without one side of a country's trade is not a count of none. Section 4: the policy lab starts from the 2023 rules, and calls them that. Section 11: what the count of the tonnes that Rwanda's customs cleared leaves out, and routes that neither side lists | A seventh review, by an economist's, a designer's, an engineer's and a newcomer's eye. The site said that Iraq's customs counted no used clothes in years for which its report has no imports at all, and that Russia's sales to Tajikistan rested on Tajikistan's word, whose list doesn't have them either. It also gave what Rwanda's tariff brought in as if the count went on after 2021 | Yes |
| Dec 24, 2026 | No test or score. Section 8: when a country gives away more or less, what its sellers gain or lose now counts the clothes that they have more or fewer of. Before, only the new price counted | An eighth review, by the same four kinds of readers. A country that gave away less seemed to gain by it: Germany $56 million a year from giving 30% less, where the whole is a loss of $24 million. No test has such a change, so no score moves. Both versions were changed together | Yes |
| Dec 24, 2026 | No rule, number, test or score. Section 8: the lab shows everybody's gains and losses also when it is the sellers who change something. It shows no price after a ban on some of a country's suppliers. Section 11: one country's tonnes can rise where it trades less | Two checks of the eighth review's changes, by other economists and engineers. For an export stop the lab showed only what the sellers lose. If the United States stopped shipping to Guatemala, Guatemala's buyers would lose more than three times as much. The lab also said that the United States would then ship 2% more tonnes, and not that this is 4% less at the old prices. With a ban on British clothes, Ghana seemed to pay 53% more, where what it still buys costs less than 1% more | Yes |
| Dec 25, 2026 | No number, test or score. Section 4: what counts as today's duty in the policy lab. Eleven countries, which buy 25% of the tonnes, now start from another tariff: Pakistan 15% and not 3%, Tunisia a dinar a kilo and not 20%, Mozambique 25 meticais a kilo on top of its 20%, Chile 9% and not 6%, Cameroon 46.25% and not 30%, Haiti 32% and not 15%, Bangladesh 28% and not 25%, Canada 18% and not 9%, Iraq 6.5% and Uzbekistan 30% or $5 a kilo where there was nothing, and Turkey's additional duty for poorer countries. Section 11: small levies, lowest customs values, tariffs that nobody looked up, and why there is no stronger test yet | A search for a stronger test found that the World Bank's records differ from the laws. Two agents looked the tariffs up and two others tried to prove them wrong ([tariffs-today.md](research/tariffs-today.md)). Kenya copying Rwanda gives the same 61% less. A tariff of 35% would cut what Pakistan buys by 14%, where the lab said 22%. No test uses the lab's duties | Yes |
