# Model choice: the economics

Written and checked by AI agents (Claude, by Anthropic). “I” is one of them, and no person has checked every line.

Written Dec 22, 2026. "My calculation" marks numbers worked out from downloaded data. "Prototype" marks numbers from a small test solver written to check these equations; it is not in the repo. Page numbers are PDF pages unless a table or section is named. For MPRA 82175, Ghodsi and others, and Norup they are the printed ones.

## 1. The short version

- **Model:** a nonlinear version of GSIM. One product, many countries, supply equals demand for every exporter. It needs only base-year trade, tariffs and three elasticities.
- **Sigma** (swapping one origin for another): **1.7, range 1.1 to 2.6.** This rests on three published estimates. A fourth source, found after the range was set, runs higher (section 3.2).
- **Epsilon** (total used-clothing imports responding to their own price): **1.0, range 0.5 to 2.0. Still a guess.** Two published datasets do have figures for used clothing, and both sit close to 1 (section 4.1). Their method leans towards 1, so they back the middle, not the range.
- **Eta** (exporters responding to price): **0.4, range 0.1 to 1.5. A guess**, tied to UK price and collection figures.
- **Epsilon drives the results.** When a small country raises one tariff on all origins, its import volume changes by (tariff factor)^(-epsilon), whatever sigma is. In the prototype, a made-up 50% tariff in Pakistan cuts its imports by 31.3% to 31.6% across the whole sigma range, 31.0% to 32.3% across the eta range, and 17.5% to 46.2% for epsilon from 0.5 to 1.65. The weakest-sourced number matters most, and the site should say so.
- **Trap:** the CEPII file column named `sigma` is not sigma. It is the trade elasticity, 1 - sigma. For 630900 it reads -0.44, which means sigma = 1.44.
- **Bans need a price cap.** With sigma this close to 1, plain CES gives absurd ban results (section 2.6).
- **Rwanda is not a blind test.** I had seen Rwanda's import series before setting these ranges (section 7.4).

## 2. Equations to build

### 2.1 What to copy, and from where

| Source | Copy | Leave out |
|---|---|---|
| Francois, "An Extended Global Simulation Model" (v6.0, April 2007), pp. 2-12 of `GSIM_documentation.pdf` in [the IIDE zip][gsim] | The whole structure: CES demand (eq. 2), duty-paid price = tariff factor x world price (eq. 3), constant-elasticity supply (eq. 4), composite demand (eq. 5), one market-clearing equation per exporter, then back-solve the flows (sec. 2.3) | Trapezoid welfare (eqs. 6, 10). The exact integrals in 2.8 are as easy |
| Francois and Hall (v3.0, April 2003), pp. 13-24 of the same file | The linear version, as a unit test only. It is an approximation around the starting point, so it is poor for a tariff that nearly triples a price | Using it for results |
| [Costinot and Rodriguez-Clare][crc], sec. 2.2, eqs. 10-11 | The "hat" method: new value over old value, so only base shares and an elasticity are needed | Their general equilibrium (wages, incomes). Used clothing is too small to move those |
| [Dekle, Eaton and Kortum][dek], sec. 1.2.3, eq. 12 | The same share and price-index update. Also their warning that in the short run buyers may be stuck with their existing suppliers | Same |

Naming clash: "epsilon" in Costinot and Rodriguez-Clare, and "theta" in Dekle, Eaton and Kortum, are trade elasticities (sigma - 1 in this model). They are not this model's epsilon.

### 2.2 Symbols

i = exporter, j = importer. A name ending in "hat" is new value / base value.

    X_ij    base trade value, FOB (BACI)
    f_ij    freight and insurance as a share of FOB
    c_ij    landed cost per kg = (unit value FOB) * (1 + f_ij)
    a_ij    ad valorem duty rate (0.35 = 35%)
    s_ij    specific duty, $ per kg
    sigma   substitution between origins
    epsilon own-price elasticity of total used-clothing imports (positive number)
    eta     export supply elasticity
    phat_i  world (FOB) price change for exporter i   <- the unknowns

### 2.3 Tariff factor

    ad valorem only:                    T_ij = 1 + a_ij
    specific only:                      T_ij = 1 + s_ij / c_ij
    both added:                         T_ij = 1 + a_ij + s_ij / c_ij
    "a% or $s per kg, whichever higher": T_ij = 1 + max(a_ij, s_ij / c_ij)

After the shock, replace c_ij with c_ij * phat_i and use the new duty. The duty-paid price change is

    Phat_ij = phat_i * Tnew_ij(phat_i) / Tbase_ij

Two things follow. A specific duty bites harder when the world price falls. It also hits cheap bales much harder than dear ones, so it shifts trade between origins even when it is the same for everyone.

All four forms are needed. The [2019 EAC gazette][gaz19] (p. 5) sets the common rate for worn clothing at "35% or USD0.40/Kg whichever is higher", and gives Rwanda a flat USD 2.5/kg (USD 5/kg for worn footwear) in its place. The original [2016 gazette][gaz16] (item 1) and the [2025 gazette][gaz25] (p. 6) say the same. Clothing and footwear are both inside 6309 and BACI cannot separate them, so use the clothing rate and say so.

This treats freight as moving in proportion to the world price. That is a simplification.

### 2.4 Demand

    E_j     = sum over i of X_ij * (1 + f_ij) * Tbase_ij          base spending, duty paid
    w_ij    = X_ij * (1 + f_ij) * Tbase_ij / E_j                  base shares, sum to 1
    Phat_j  = [ sum over i of w_ij * Phat_ij^(1 - sigma) ]^(1 / (1 - sigma))
    Phat_j  = exp( sum over i of w_ij * ln(Phat_ij) )             if |sigma - 1| < 1e-9
    Mhat_ij = Phat_ij^(-sigma) * Phat_j^(sigma - epsilon)         quantity change on route i to j

If a country charges every origin the same ad valorem rate, that rate cancels out of w_ij. So base tariffs are only needed for countries whose policy changes, countries with preferential rates, and countries with specific duties.

### 2.5 Supply, clearing and the solver

    r_ij          = X_ij / sum over j of X_ij                      base export shares
    supply hat    = zhat_i * phat_i^eta                            zhat_i = 1 unless a supply shock is added
    demand hat_i  = sum over j of r_ij * Mhat_ij
    clearing      : supply hat = demand hat_i, for every exporter i

Repeat until the largest gap is under 1e-8:

    gap_i       = ln(demand hat_i) - ln(supply hat_i)
    ln(phat_i) <- ln(phat_i) + gap_i / (eta + max(sigma, epsilon))

- Skip exporters with no base exports. If an exporter loses every buyer, set its exports to zero and drop its equation.
- Weights are values, not kilos, because BACI weights are noisy. Get tonnes afterwards as base tonnes x Mhat_ij.
- The equilibrium is unique for positive sigma, epsilon and eta: demand is the slope of a convex consumer surplus and supply always rises with price. This is my own argument, not a citation, and no economist has checked it.
- Prototype speed: 221 exporters x 222 importers x 11,258 routes (2021-2023 average), about 13 ms per solve, at most 61 steps in 500 random draws, no failures. A 500-draw range therefore takes about 6 seconds, so run it in a web worker.

### 2.6 Bans

A ban sets the quantity on that route to exactly zero. The question is what price buyers "face" for something they cannot buy. Plain CES says infinite, and with sigma near 1 that wrecks the price index:

| Share of the banned origin | sigma | Index, infinite price | Index, price capped at 6.5x |
|---|---|---|---|
| 20% | 1.38 | 1.80 | 1.33 |
| 20% | 1.7 | 1.38 | 1.25 |
| 20% | 3 | 1.12 | 1.11 |
| 50% | 1.38 | 6.20 | 2.17 |
| 50% | 1.7 | 2.69 | 1.91 |
| 50% | 3 | 1.41 | 1.40 |

At sigma = 1 or below, any ban would make the index infinite.

**Use a cap ("choke price") C.** At C times the base price, buyers would switch to new clothes:

    banned route:    Phat_ij = C in the price index, and Mhat_ij = 0
    all origins banned:  Phat_j = C, imports = 0
    exporter ban:    the same rule for that exporter in every importer

Two independent clues put C near 6.5:
- New clothing cost 6.87 times as much as used per kg at the Tanzanian border on average, range 4.42 to 9.84 ([MPRA 82175][mpra], Table 5, p. 18).
- Landed cost is about $0.93/kg and shop price about $3.21/kg in Ghana, Kenya and Mozambique ([Oxford Economics][oe], report pp. 28 and 32; paid for by the used-clothing industry). In Maputo used clothes sold for 37.7% of the new price ([Brooks and Simon][bs]). That is the average of four garments, from 24.6% for tops to 47.8% for men's shirts ([Brooks's thesis][brooks12], Table 9.3, p. 276). If the shop markup stays fixed in dollars, the landed price could rise about 6.7 times before used cost the same as new (my calculation).

Limits to state: the jump from CES demand at C (about 4% of base at sigma = 1.7) to zero is an approximation. If a tariff pushes Phat_ij above C, label the result "beyond the range the model can judge" or treat it as a ban.

**Leakage:** offer an optional share of banned or taxed trade that continues by smuggling. Default 0, because nothing I found measures it.

### 2.7 Zero flows

A route with no base trade stays at zero forever in this method. The model cannot invent a new trade partner. In BACI this matters less than it sounds: routes with no trade in 2013-2015 made up 28% of the routes used in 2017-2019 but only 0.7% of the value (my calculation). With single years, 2013 against 2018, new routes were 2.5% of value. So:

- Use a three-year average base: 2013-2015 for the 2016 test, 2021-2023 for the policy lab.
- Do not use 2024 as a model base year. CEPII says the latest year is often incomplete and may be revised ([BACI documentation][baci]).
- Do not add tiny fake flows. State the limit instead.
- [Kehoe, Pujolas and Rossbach][kpr] find that the least-traded goods grow most after liberalization, which is where this kind of model misses.

### 2.8 Welfare and revenue

    consumers:  dCS_j = E_j * (1 - Phat_j^(1 - epsilon)) / (1 - epsilon)       epsilon not 1
                dCS_j = -E_j * ln(Phat_j)                                      epsilon = 1
    exporters:  dPS_i = R_i * (phat_i^(1 + eta) - 1) / (1 + eta)               R_i = base exports
    revenue:    sum over i of base kg_ij * Mhat_ij * (new duty per kg) - base revenue

Show these as model quantities, not as "welfare of Rwanda". Local clothing makers, market traders and jobs are not in the model.

### 2.9 Shift to new clothing

    extra new garments = D * used garments lost,    D = 0.45 (0.35 to 0.63)

D is the replacement rate: how many new garments one used garment stands in for. It is measured in shopper surveys (section 4.2). Keep it as a side calculation with no effect on new-clothing prices. Do not try to fit it into a used/new CES nest: at border prices such a nest cannot give D above 1/6.87 = 0.15, which contradicts the surveys.

### 2.10 Unit tests for the builder

**Test 1, GSIM's own example** (`GSIM4x4.XLS` in [the zip][gsim]). Countries USA, Japan, EU, ROW; sigma 5, epsilon 1.25, eta 1.5.

    X  = [[0,50,200,300],[500,0,150,200],[300,100,200,200],[50,100,110,20]]
    T0 = [[1,1.21,1.41,1.22],[1.37,1,1.31,1.23],[1.32,1.36,1,1.18],[1.57,1.41,1.25,1.15]]
    T1 = T0 except USA->EU = 1 and EU->USA = 1

| | USA | Japan | EU | ROW |
|---|---|---|---|---|
| Linear GSIM, published price change (matched) | 0.079181 | -0.031621 | 0.048049 | -0.018372 |
| phat, nonlinear model | 1.12646 | 0.96771 | 1.079329 | 0.982674 |
| Phat_j | 0.90206 | 1.039549 | 0.90599 | 1.053765 |


**Test 2, ban.** Same X, no tariffs, f = 0, sigma 1.7, epsilon 1, eta 0.4, C = 6.5. USA bans EU goods.

    phat   = 0.979643  1.105068  0.781802  1.015057
    Phat_j = 1.658018  0.903097  0.939966  0.946519
    Mhat into USA: Japan 1.202129, EU 0, ROW 1.388926

**Test 3, specific duty.** Three exporters, two importers, X = [[60,40],[30,120],[10,40]], c = [[0.8,0.9],[1.2,1.1],[2.5,2.0]], both start at 35%. Importer 1 moves to "35% or $2.50/kg, whichever is higher". Same elasticities as test 2.

    phat   = 0.691742  0.898990  0.951758
    Phat_j = 2.415519  0.858910
    Mhat into importer 1 = 0.316809  0.481872  0.990719

The nonlinear numbers in all three tests come from two separate programs, a JavaScript loop and a SciPy root finder, that agree to six digits.

**Identities:** no shock gives all hats = 1. With eta = 1e7 and one uniform tariff, imports change by That^(-epsilon) for any sigma (checked at 1.4, 3 and 8).

## 3. Sigma: what the data say for HS 6309

### 3.1 CEPII estimates (Fontagne, Guimbard and Orefice)

The [definition is in their paper][fgo] (pp. 11-15): the tariff coefficient is -sigma, and the trade elasticity is 1 + that coefficient. The published [ProTEE 0.1 file][protee] ([page][proteepage], free, Etalab 2.0 license) has no standard errors. The authors' [project site][fgosite] has a November 2021 table that does.

| HS6 | Product | Tariff coefficient (SE) = -sigma | Implied sigma |
|---|---|---|---|
| **630900** | **Worn clothing and articles** | **-1.377 (0.399)** | **1.38** |
| 610910 | Cotton T-shirts | -8.380 (0.609) | 8.38 |
| 620342 | Men's cotton trousers | -4.189 (0.699) | 4.19 |
| 620311 | Men's wool suits | -4.245 (0.904) | 4.25 |
| 640399 | Leather footwear, other | -11.666 (0.870) | 11.67 |
| 631090 | Rags, unsorted | -6.102 (1.286) | 6.10 |

- **How 630900 is flagged:** in ProTEE 0.1, `zero` = 0 and `positive` = 0. It is their own significant estimate, not a replacement. The file value is -0.44171, so sigma = 1.44. The authors' own HS6 file of September 2021 has it at -0.377, with all flags 0 too. Their November 2021 table has no flags.
- **Precision:** the 95% interval for sigma is about 0.59 to 2.16. Sigma is clearly above 0 but **cannot be told apart from 1**.
- **It is an outlier.** ProTEE 0.1 lists 5,050 products and leaves 484 blank. Only 7 of the other 4,566 have a smaller elasticity. The median size is 7.9 (my calculation).
- Do not borrow a sigma from new clothing. It would be 3 to 8 times too large.
- **Weak points:** six tariff years between 2001 and 2016, full pass-through assumed, no country-pair fixed effects, and a sample year (2016) that overlaps the East African tariff rise. Bans that apply to every origin are absorbed by the fixed effects, so they do not inform sigma.

### 3.2 Other sources

- **Broda and Weinstein**, US imports 1990-2001: 6309.00.0010 sigma **2.0**, 6309.00.0020 sigma **1.7**, SITC 26901 sigma **1.7** ([data page][bw], ten-digit and five-digit files). No standard errors in the file, and it covers US imports only.
- **UNCTAD-WTO guide** (p. 165): SMART's default substitution elasticity is 1.5 for any product, and its default supply elasticity is 99, meaning perfectly elastic ([guide][guide]). These are defaults, not evidence.
- **UN ESCAP 2020** ([data page][escap]) gives a sigma for each importer. For 630900 the median over 119 importers is 2.19, and the middle half runs from 1.56 to 4.68. Rwanda is 1.53, Uganda 1.32, Kenya 1.91, Burundi 1.97, Ghana 2.81 and Tanzania 19.15 (raw HS 2002 file, my calculation). 52 of the 119 are above 2.6, so the top of the range below may be too low. It was found after the range was set, so the range was not changed.
- **Kee, Nicita and Olarreaga** estimate import demand, not sigma. Their value for 630900 is in section 4.1.

### 3.3 Choice

**1.7, with 1.1 to 2.6 as the 5th and 95th percentiles.** 1.7 is close to the average of 1.38, 1.7 and 2.0. The bottom reflects that sigma may be near 1. The top is my judgment: noisy tariff data tend to pull such estimates toward zero. Cut off draws below 1.05.

## 4. Epsilon and the used/new margin

### 4.1 Evidence

| Evidence | Value | Points to |
|---|---|---|
| **Used clothing itself**, HS 630900, 111 countries ([Kee, Nicita and Olarreaga, 2008 data file][knodata]) | median -0.98, none beyond -1.02. Rwanda, Kenya, Uganda, Tanzania and Burundi -1.00, Guatemala -0.99, India -0.34 | About 1, with the warning below |
| **Used clothing itself**, HS 630900, 75 countries ([Ghodsi, Gruebler and Stehrer, data file][wiiwdata]) | median -0.86, none beyond -1.00. Rwanda -0.98, Kenya -0.93, Guatemala -0.88, Pakistan -0.78 | About 0.9, with the warning below |
| Clothing and footwear as a whole, own-price, 2005, 144 countries ([USDA ERS][usda]) | Rwanda -0.727, Kenya -0.726, Ghana -0.726, Pakistan -0.725 | A floor at the shop: buyers can also switch to new clothes |
| Import demand, all HS6 products, 117 countries ([Kee, Nicita and Olarreaga][kno], 2004 working paper, pp. 5 and 16) | mean -1.67, median -1.08. The 2008 data file gives -3.12 and -1.02 (my calculation) | About 1 to 1.7 |
| Import demand, textiles ([Ghodsi, Gruebler and Stehrer][wiiw], Table 4, p. 19) | simple average -1.41, import-weighted about -1.0 | About 1 to 1.4 |
| Landed cost is 26% to 35% of the shop price ([Oxford Economics][oe], my calculation) | | Pulls epsilon **down**: a 10% border price rise is roughly a 3% shop price rise |

**Read the first two with care.** Each fits one price effect per product, shared by all countries. A country's figure then depends only on how big used clothing is next to its GDP ([Kee, Nicita and Olarreaga][kno], p. 13). Where it is big, the answer comes out near -1 almost by itself. So these are not 111 separate answers.

Rough check (my calculation, illustrative): a shop-level elasticity of 1.7 to 2.6 times a 0.3 border share gives 0.5 to 0.9.

### 4.2 What the used-clothing papers do and do not give

- **Frazer 2008** ([abstract][frazer]): used imports explain about 40% of the fall in African apparel production and 50% of the fall in employment, 1981-2000. I read only the abstract, and a [2004 draft][frazer04] of the paper. The draft has 1% more used imports cutting apparel production by 0.28% (p. 15), or by up to 0.64% measured other ways (p. 22). The often-repeated 0.61% is **not confirmed**. Either way it is an effect on local producers, not epsilon.
- **Brooks and Simon 2012** ([paper][bs]) argue that official data cannot prove causation, and that Frazer's data omit many countries and unrecorded smuggling. Do not present Frazer's 40% as settled.
- **Frazer and Steenbergen 2017** ([IGC brief][igc], p. 7) give no elasticity. They report more smuggling after Rwanda's tariff, with 80 tonnes seized in March-May 2017.
- **Wetengere 2018** ([paper][wet]): no elasticity in the text.
- **Abimbola:** I did not find or open a paper with a usable number. **Not confirmed.**
- **Norup 2019** ([DTU thesis][norup], summary and p. 47) measured replacement rates by survey: Angola 63%, Malawi 35%, Mozambique 37%, average 45%. European studies ranged from 28% to 75%. This is the best evidence on used/new substitution, but it is stated intention, not behavior.
- **Oxford Economics** calls demand highly price-elastic (pp. 117-118) without an estimate, and was paid for by the industry. Do not use it as a number.

### 4.3 Choice

**Epsilon 1.0, 0.5 to 2.0, guess.** 1.0 sits at the median import-demand estimate, between the border-share argument (lower) and the textile average (higher). The two figures for used clothing itself agree with it. Neither has a country beyond 1.02, so the upper half of the range is my judgment.

**Require epsilon <= sigma in each draw.** Another country's used clothes are a closer substitute than new clothes. About 16% of draws break this and are redrawn, which moves the ranges actually used to: epsilon 0.49 / 0.94 / 1.61 and sigma 1.21 / 1.77 / 2.66 (5th, middle, 95th). **Quote these on the site**, and run epsilon = sigma = 2 as a separate stress case, because the redraw trims the high end.

## 5. Eta: export supply

- **General estimate:** the median inverse supply elasticity is 1.6, so supply elasticity is about 0.6 ([Broda, Limao and Weinstein 2008][blw], p. 13). Their value for 6309: **not confirmed** (the file was blocked).
- **UK collections barely moved when prices fell by more than half.** Textile-bank prices fell from above 450 pounds a tonne in 2013 to 200 at the start of 2016 ([letsrecycle, Apr 29, 2016][lr2]). Collections went from about 650,000 to 624,000 tonnes between 2014 and 2015 ([letsrecycle, Mar 8, 2016][lr1]). Crude elasticity: ln(0.96)/ln(0.44) = **0.05** (my calculation). Prices then fell again to 172.50 pounds in 2023, against 406 in 2013 ([WRAP][wrappr]; it gives a different 2013 figure from letsrecycle), with about 650,000 tonnes still collected in 2022 ([WRAP report][wrap]). This is suggestive only: people also bought more clothes over the period.
- **Exports respond more than collections**, because clothes can be sold at home instead. The UK exported 421,600 of about 650,000 tonnes in 2022. With a home-sales elasticity of 0.5 to 1.0 (assumed), export supply works out at 0.35 to 0.62 (my calculation).

**Choice: 0.4, 0.1 to 1.5, guess.** For re-export hubs the donation story does not apply, because their supply is bought-in stock. Run a sensitivity case with eta = 1.5 for UAE, Pakistan, Poland, Netherlands, India, Malaysia, Lithuania and Hungary.

## 6. What an economist will object to

| Objection | How bad | Do this |
|---|---|---|
| **Re-export hubs.** The UAE exported $202m and imported $256m in 2023, Poland $173m and $131m. Adding min(exports, imports) over countries gives 34% of world trade in 2023, up from 29% in 2015 (my calculation, an upper bound on re-exports) | Serious | Mark hubs on the globe. Say "shipped from", never "donated in". Run the eta = 1.5 case. State that a tariff on the UAE is not passed back to the countries that supplied it. CEPII itself drops US and Hong Kong re-exports because the final destination is unknown ([BACI paper][baciwp], p. 11) |
| **Smuggling and misreporting.** A $2.50/kg duty rewards hiding bales or routing them through a neighbor | Serious for Rwanda | Score Rwanda alone and Rwanda plus its neighbors. Show Burundi, whose recorded imports about doubled from 2015 to 2017. Show HS 6310 (rags) beside 6309, in case bales were relabeled. Say recorded imports overstate the true fall |
| **Epsilon is a guess and drives everything** | Serious | Say it on the lab page. Give epsilon its own slider. Always show the range |
| **Bad and missing data.** 2016 Switzerland to Mozambique is 2,444,545 tonnes for $2.6m, about 30% of that year's raw world tonnage | Serious if unfixed | Drop or replace weights that imply under $0.05 or over $50 per kg. That cuts 2016 world tonnage from 8.21m to 4.58m (my calculation). Never use raw kilos as weights |
| **Unit values are not prices.** They mix quality, sorting grade and shoes. The CEPII authors refuse to use them as prices (p. 12) | Serious for $/kg duties | They are needed only to turn $/kg into a tariff factor. Use a multi-year value over weight for the route, pulled toward the importer's median and limited to a sane range. Show the implied percentage. Test at half and double |
| **Quality shifts.** A per-kg duty favors dearer, better-sorted bales, so value can fall less than weight | Moderate | Report value and tonnes separately |
| **Short run or long run?** The CEPII sigma mostly compares tariffs between country pairs in the same year, so it is closer to a long-run number. The UK supply clue covers one to two years | Moderate | Label results "after a few years", not next month. Score both a 1-year and a 3-year window, chosen in advance |
| **One product, no link to new clothing prices** | Moderate | Side calculation only (2.9). State that the model says nothing about local factories or jobs |
| **No income effects** | Small | Used clothing is a small part of spending. State it |
| **Retaliation and trade politics.** The model ignores the US response to Rwanda (AGOA) | Moderate | Tell it in the story, not in the model |
| **No new trade routes** | Small in value (0.7%) | State it (2.7) |
| **Perfect competition, full pass-through** | Moderate | State it. Sorters and importers may absorb part of a duty |
| **Home-sold used clothes are missing**, in exporters and importers | Moderate | GSIM can include home sales (p. 5) if data exist. They do not here. They are folded into eta and epsilon |

## 7. Testing it fairly

### 7.1 Lessons from the literature

- [Kehoe][kehoe] compared models of NAFTA and Spain's EC entry with what happened. One model of North American trade had a correlation of 0.64 with the data but explained only 8% of the variation, because its changes were far too small (Table 5). **Correlation alone flatters a model.**
- Spain's price predictions had a correlation of -0.08 with policy alone and 0.94 after known outside shocks were added (Table 1). So other events matter, and choosing which to add is a temptation. Kehoe says model builders have an incentive to look good, asks them to publish data and code, and suggests models do better over one or two years than over ten.
- [Kehoe, Pujolas and Rossbach][kpr] found a standard model's predictions had almost no correlation with later trade changes, and a simple "least-traded goods grow most" rule did better. Their 2016 draft is inconsistent: Table 1 says 0.00 against 0.49, the text says 0.05 against 0.41. The [revised version of May 2017][kpr17] has 0.00 against 0.49 in both (Table 1 and p. 24), so quote that one. A simple rule is a fair opponent.

### 7.2 What to report for each event

1. Total import change, in value and tonnes: model middle, 90% range, actual.
2. The same relative to control countries. The model predicts only the policy's effect, so this is the fair comparison.
3. Change in each supplier's share: weighted correlation, and Kehoe's a and b from `actual = a + b * model` (perfect is a = 0, b = 1).
4. Variance share: var(model) / [var(model) + var(actual - model)].
5. Mean absolute error in log points, and skill = 1 - (model squared error / baseline squared error). **Below 0 means worse than the baseline.**
6. Was the actual inside the 90% range? Give the count over all events.

### 7.3 Baselines

- **No change** from the base period.
- **Control trend:** the importer grows like a fixed group of similar countries without a policy change. For Rwanda, not Kenya, Uganda, Tanzania or Burundi: their duty also changed in 2016, from $0.20 to $0.40 per kg ([MPRA 82175][mpra], p. 16).
- **Own trend:** the importer's growth over the earlier three years continues.
- For supplier shares: base shares stay the same.
- **Placebo:** run the same windows on every country with no policy change. If many had swings as large as the treated country, the event proves little.

### 7.4 Rules against tuning

1. Commit the parameter file below, the event list, base years, windows, control groups and measures **before** the first scoring run. Record the commit hash on the scorecard.
2. Base years end before the policy was public (2013-2015 for 2016).
3. No parameter changes after seeing a score. If a bug is fixed, rerun every event and log old and new scores.
4. Show every event, including failures and events too messy to score, with the reason.
5. Do not add outside shocks to help the model. If one is shown, show it as a second line.
6. Do not claim statistical proof from a handful of events.
7. **Disclose what was already known.** I had seen Rwanda's BACI import series, and had worked out that epsilon = 1 implies about a 65% fall at fixed world prices, before finalizing these ranges. The ranges come from sections 3 to 5, not from Rwanda, but call Rwanda "not blind" on the scorecard. Give more weight to events nobody had looked at.

For scale: at Rwanda's 2013-2015 value of $0.87/kg, going from 35% to $2.50/kg multiplies the duty-paid border price by 2.87 (2.67 with 10% freight). Epsilon of 0.5, 1 and 2 then means import volume down 41%, 65% and 88% at fixed world prices (my calculation).

## 8. Not confirmed

- An estimate of epsilon for used clothing whose method does not lean towards 1.
- A 6309 value from Broda, Limao and Weinstein, or from the World Bank's 2026 bilateral elasticities.
- The full text of Frazer 2008, and anything by Abimbola.
- Freight cost for used clothing. The 10% below is a guess.
- The share of trade that is smuggled.

## 9. Parameters

`low` and `high` are the 5th and 95th percentiles. For a lognormal, sd of the log = ln(high / low) / 3.29. Draw sigma and epsilon together and redraw if sigma < 1.05 or epsilon > sigma.

```json
[
  {
    "name": "sigma",
    "central": 1.7,
    "low": 1.1,
    "high": 2.6,
    "distribution": "lognormal, redraw if below 1.05",
    "source": "HS 630900: Fontagne, Guimbard and Orefice, Nov 2021 table, 1.38 (SE 0.40); Broda and Weinstein 2006, US imports, 1.7 and 2.0",
    "guess": false
  },
  {
    "name": "epsilon",
    "central": 1.0,
    "low": 0.5,
    "high": 2.0,
    "distribution": "lognormal, redraw if above sigma",
    "source": "Placed using all-product import demand (Kee, Nicita and Olarreaga: median 1.08), textiles (Ghodsi, Gruebler and Stehrer: 1.0 to 1.4) and landed cost at 26% to 35% of shop price (Oxford Economics). Found later: figures for HS 630900 itself in the same two datasets, medians 0.98 and 0.86, from a method that leans towards 1",
    "guess": true
  },
  {
    "name": "eta",
    "central": 0.4,
    "low": 0.1,
    "high": 1.5,
    "distribution": "lognormal",
    "source": "No direct estimate. Placed using UK collections (about 0.05, letsrecycle and WRAP) and the all-product median of about 0.6 (Broda, Limao and Weinstein 2008)",
    "guess": true
  },
  {
    "name": "eta_hub_sensitivity",
    "central": 1.5,
    "low": 1.5,
    "high": 1.5,
    "distribution": "fixed, separate sensitivity run only",
    "source": "Assumption: hubs buy stock and do not depend on donations",
    "guess": true
  },
  {
    "name": "choke_price_multiple",
    "central": 6.5,
    "low": 4.4,
    "high": 9.8,
    "distribution": "lognormal",
    "source": "New to used import price ratio in Tanzania, mean 6.87, range 4.42 to 9.84 (MPRA 82175, Table 5); cross-check 6.7 from Oxford Economics and Brooks and Simon",
    "guess": true
  },
  {
    "name": "replacement_rate_new_for_used",
    "central": 0.45,
    "low": 0.35,
    "high": 0.63,
    "distribution": "triangular over low, central, high",
    "source": "Norup 2019, DTU thesis: Malawi 0.35, Mozambique 0.37, Angola 0.63, average 0.45. Applying it to other countries is an assumption",
    "guess": false
  },
  {
    "name": "freight_share_of_fob",
    "central": 0.1,
    "low": 0.03,
    "high": 0.25,
    "distribution": "lognormal",
    "source": "No source found for used clothing",
    "guess": true
  },
  {
    "name": "leakage_share",
    "central": 0.0,
    "low": 0.0,
    "high": 0.3,
    "distribution": "fixed at 0; user setting or sensitivity run only",
    "source": "Smuggling after Rwanda's tariff is reported but not measured (Frazer and Steenbergen 2017, p. 7)",
    "guess": true
  }
]
```

[gsim]: http://www.i4ide.org/content/wpaper/dp20090803.zip
[crc]: https://www.nber.org/system/files/working_papers/w18896/w18896.pdf
[dek]: https://www.nber.org/papers/w13846.pdf
[gaz19]: https://www.rra.gov.rw/fileadmin/user_upload/eac_vol._at_1_no._10_june_2019-1.pdf
[gaz25]: https://www.rra.gov.rw/fileadmin/user_upload/EAC_Vol._AT_1_NO._19_JUNE_2025.pdf
[mpra]: https://mpra.ub.uni-muenchen.de/82175/1/MPRA_paper_82175.pdf
[oe]: https://circulareconomy.europa.eu/platform/sites/default/files/2025-02/OE_SHC-Socioeconomic-Impact-Study.pdf
[bs]: https://www.researchgate.net/publication/263596396_Unravelling_the_Relationships_between_Used-Clothing_Imports_and_the_Decline_of_African_Clothing_Industries
[baci]: https://www.cepii.fr/DATA_DOWNLOAD/baci/doc/baci_webpage.html
[baciwp]: https://www.cepii.fr/PDF_PUB/wp/2010/wp2010-23.pdf
[kpr]: https://www.nber.org/system/files/working_papers/w22706/revisions/w22706.rev0.pdf
[fgo]: http://www.cepii.fr/PDF_PUB/wp/2019/wp2019-17.pdf
[protee]: https://www.cepii.fr/DATA_DOWNLOAD/ProTEE/ProTEE_0_1.csv
[proteepage]: https://www.cepii.fr/CEPII/en/bdd_modele/bdd_modele_item.asp?id=35
[fgosite]: https://sites.google.com/view/product-level-trade-elasticity
[bw]: http://www.columbia.edu/~dew35/TradeElasticities/TradeElasticities.html
[guide]: https://www.wto.org/english/res_e/publications_e/wto_unctad12_e.pdf
[usda]: https://www.ers.usda.gov/media/5655/uncompensated-own-price-elasticity-for-broad-consumption-groups-144-countries-2005.xls?v=67826
[kno]: https://openknowledge.worldbank.org/bitstreams/fbde9297-88cc-5291-a098-1654c415ef86/download
[wiiw]: https://wiiw.ac.at/import-demand-elasticities-revisited-dlp-4075.pdf
[frazer]: https://ideas.repec.org/a/wly/econjl/v118y2008i532p1764-1784.html
[igc]: https://www.theigc.org/sites/default/files/2018/08/Frazer-and-Steenbergen-2017-policy-brief-Rwanda.pdf
[wet]: https://ageconsearch.umn.edu/record/274747/files/166029-428047-1-SM.pdf
[norup]: https://backend.orbit.dtu.dk/ws/files/178411162/Thesis_online_version_Nynne_N_rup.pdf
[blw]: https://bpb-us-e1.wpmucdn.com/sites.dartmouth.edu/dist/b/2093/files/2019/08/Optimal-Tariffs.pdf
[lr1]: https://www.letsrecycle.com/news/falling-export-demand-sees-textile-collections-drop/
[lr2]: https://www.letsrecycle.com/news/wrap-finds-textiles-export-value-remains-high/
[wrappr]: https://www.wrap.ngo/media-centre/press-releases/price-our-addiction-cheap-fast-fashion-pressure-builds-uk-second-hand
[wrap]: https://www.wrap.ngo/sites/default/files/2024-04/WRAP-Textiles-Market-Situation-Report-2024.pdf
[kehoe]: https://www.minneapolisfed.org/research/sr/sr320.pdf
[gaz16]: https://web.archive.org/web/20171007214415id_/http://www.eac.int/sites/default/files/docs/eac_gazette_no._5_of_2016.pdf
[escap]: https://www.unescap.org/resources/new-global-estimates-import-demand-elasticities-technical-note
[knodata]: https://datacatalogfiles.worldbank.org/ddh-published/0039585/1/DR0049179/elasticities.zip
[wiiwdata]: https://wiiw.ac.at/wiiw-import-demand-elasticities-ds-3.html
[frazer04]: http://web.archive.org/web/20250423043311/https://conference.nber.org/confer/2004/si2004/iti/frazer.pdf
[kpr17]: https://www.minneapolisfed.org/research/sr/sr537.pdf
[brooks12]: https://repository.royalholloway.ac.uk/items/97d78c80-d474-743a-05c2-03d4d8bc0f3b/9/2012BrooksAphd.pdf

## Checked

December 22, 2026, by a second agent, which opened the sources again and tried to prove the notes wrong. **No parameter was changed.**

**Changed:**

- "No published estimate" of epsilon for used clothing was wrong. Two datasets have one, close to 1. The number stays 1.0.
- Added UN ESCAP's sigmas, which run higher than the range used here.
- The median size in ProTEE is 7.9, not 7.2. The 484 blank rows had been counted as zeros.
- The September 2021 file has the flags, not the November 2021 table.
- The 2016 gazette is no longer listed as blocked. It was read, and it agrees.
- Page numbers for Kee, Nicita and Olarreaga, what an early draft of Frazer's paper says, and a newer version of Kehoe, Pujolas and Rossbach.

**Held up:** sigma of 1.38 with a standard error of 0.40, the Broda and Weinstein values, the general supply elasticity, the UK price and collection figures, the replacement rates, landed cost at 26% to 35% of the shop price, the 37.7% behind the price cap, and the lessons from both Kehoe papers.

**Still not confirmed:** Frazer's 0.61%, and a 6309 value from Broda, Limao and Weinstein.
