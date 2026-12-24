# Policy events: real changes to used-clothing import rules

The dated changes behind `src/model/events/known.json`, and the per-kilo rates for the policy lab. They cover HS 6309, worn clothing and other worn articles, shoes included, from 1998 to 2026.

Written and checked by AI agents (Claude, by Anthropic). “I” is one of them, and no person has checked every line.

**Since then:** 21 of these changes were tested, and [import-taxes.md](import-taxes.md) looked them all up again with every import tax counted. Twelve were not what this file says. Where the two disagree, that one is right.

Checked December 22, 2026. Every link was opened. "Not confirmed" means I looked and could not settle it. "My arithmetic" and "my reading" mark what is mine and not the source's.

- "35% or $0.20/kg" always means whichever is higher.
- Percentages are of the CIF value: the goods plus freight and insurance. Dollars are US dollars. kt is thousand tonnes.
- BACI figures are from `data/used-clothing-flows.csv`, before weights are repaired.

**I had seen the import figures for these countries before sorting them.** So the sorting uses the fixed rules in section 2, and no event was moved because of how its trade turned out.

## 1. What matters most

1. **Rwanda, July 1, 2016.** Used clothes went from 35% or $0.20/kg to a flat **$2.50/kg**. Used shoes went to **$5.00/kg**. Both rates are still in force, through June 2027. No gazette I read has $4.
2. **The old duty was really 35%, not 20 cents.** At 2013–15 prices, 20 cents was worth about 21%, so the 35% applied. The new duty is worth about 260%.
3. **BACI misses what Rwanda sends on to DR Congo.** Counting imports alone, Rwanda fell 27% (2017–19 against 2013–15). Counting imports minus exports, it fell 99%. Rwanda's customs count agrees with the second: down 98%. Decide how to show this before scoring (section 3).
4. **Only two changes pass every rule: Rwanda 2016 and Guatemala 2006.** Eight more tariff changes are worth scoring with a caution beside them (section 2).
5. **The automatic list has errors.** Of its 27 changes, seven did not happen the way the database says, and eight sit on top of a ban, a licence or a quota (section 9).
6. **Some scoring windows do not fit.** East Africa's 2016 rise was undone in February 2018, so 2017 is its only full year (section 8).
7. **The World Bank duty database shows 0% where a duty is per kilo**, Rwanda included, every year from 2014 to 2023. Read as a real zero, it would turn the Rwanda test upside down.

## 2. How events were sorted

| Rule | An event passes when |
|---|---|
| Source | The month and both rates come from a law, gazette, treaty, trade review or duty database |
| Size | The duty-paid price changes by 10% or more |
| Length | It lasted at least one full calendar year, and the same duty did not change again inside the main window |
| Quiet | From the year before to the end of the main window, GDP never fell, the dollar never gained 25% in one year on the local currency, total goods imports in the first full year were not 20% or more below the base, and there was no war, pandemic or political crisis |
| Measurable | At least 500 tonnes a year in the base, and the change covers most of the code |
| Not a ban | The model answers "zero" to a ban because it is told to, so MODEL.md shows bans without scoring them. A ban can still test where the goods went instead |

"Quiet" uses World Bank figures for [GDP growth][wbgdp], the [exchange rate][wbfx] and [total goods imports][wbimp].

- **Clean (2):** passes every rule. Rwanda 2016 and Guatemala 2006. One blemish: Guatemala's duty had already come down from 18% to 15% inside its base years (section 5).
- **Caution (8):** fails a rule but can still teach something. Score it and print the reason. Honduras, Nicaragua and El Salvador 2006, Tanzania and Uganda 2005, Tanzania 2016, Angola 2020 and Jordan 2022.
- **Re-routing only (2):** bans that show where goods go when a door closes. Vietnam 2014 and Algeria 2009.
- **Show only:** all the rest.

Which events are scored is decided by the rules in MODEL.md section 10.1 A and recorded in `known.json`. The sorting above is only a note on how cleanly each can be read. A review before any score, by an agent told to read as an economist, moved three of them:

- **Burundi 2016 is scored.** It passes every written rule, and a political crisis is a caution, not a reason to leave it out.
- **Costa Rica 2009 is scored.** So is a recession.
- **Jordan 2022 is not.** WITS shows no duty in 2017 on clothes from the US, the EU, the Arab League, Turkey and Canada. Those places sent 86% of what Jordan bought in 2019 to 2021, so the cut from 20% to 5% touched little of its trade.

## 3. Rwanda

### The law

| In force from | Clothes and other articles | Shoes | Source |
|---|---|---|---|
| Jul 1, 2009 | 35% or $0.20/kg | 35% or $0.20/kg | [Rwanda's list of tariff changes, June 2009][rra09], p. 3. Rwanda took on the common East African tariff that month ([WTO 2012][wto12rw]) |
| **Jul 1, 2016** | **$2.50/kg** | **$5.00/kg** | [EAC Gazette Vol. AT 1 No. 5][gaz16], June 30, 2016, Legal Notice EAC/32/2016, item 1, p. 2 |
| Jul 1, 2017 | $2.50/kg | $5.00/kg | [No. 8][gaz17], EAC/69/2017, item 1, p. 3 |
| Jul 1, 2018 | $2.50/kg | $5.00/kg | [No. 8][gaz18], EAC/57/2018, item 36, p. 6 |
| Jul 1, 2019 | $2.50/kg | $5.00/kg | [No. 10][gaz19], EAC/76/2019, item 16, p. 5 |
| Jul 1, 2020 | $2.50/kg | $5.00/kg | [No. 10][gaz20], Legal Notice 69, item 25, p. 5 |
| Jul 1, 2021 | not confirmed | not confirmed | The gazette, No. 14 of June 30, 2021 ([EY, August 9, 2021][ey21]), would not open. The years on both sides have $2.50 and $5.00 |
| Jul 1, 2022 | $2.50/kg | $5.00/kg | [No. 14][gaz22], EAC/118/2022, items 14–17 |
| Jul 1, 2023 | $2.50/kg | $5.00/kg | [No. 11][gaz23], EAC/129/2023, items 20–23, p. 6 |
| Jul 1, 2024 | $2.50/kg | $5.00/kg | [No. 18][gaz24], EAC/147/2024, items 22–25, p. 5 |
| Jul 1, 2025 | $2.50/kg | $5.00/kg | [No. 19][gaz25], EAC/171/2025, items 19–22, p. 6 |
| **Now**, from Jul 1, 2026 | **$2.50/kg** | **$5.00/kg** | [No. 16][gaz26], June 30, 2026, EAC/160/2026, items 20–23, pp. 6–7 |

- The 2016 notice did two things at once. It raised the common East African rate to 35% or $0.40/kg, and it let Rwanda charge its own rates instead. That entry has no end date. From 2017 Rwanda's exception is renewed one year at a time.
- The 2016 gazette is the Community's own file, kept by the Internet Archive on October 7, 2017, because its website no longer has it. A [charity's copy][gaz16b] says the same. The [Library of Congress][loc] (October 2024, pp. 21–22) cites the same gazette and gives the same date and rates.
- Before 2009 Rwanda charged 25% in 2000, 2001 and 2003, and 30% in 2002 and from 2004 to 2008 ([TRAINS][trains]). TRAINS shows 45% for 2009 and 2010. That is the common East African rate, which Rwanda did not charge ([WTO 2012][wto12rw], Table III.2, lists both).
- The 2009 rate was granted for one year. I could not open the gazettes that renewed it up to 2015, but the 2016 gazette names $0.20/kg as the per-kilo rate it replaced.

### Where the other numbers come from

- **$5** is the shoe rate. Clothes were meant to reach $5 too, by December 2018 ([trade ministry, December 2022][strat22], PDF p. 20).
- **$4** was planned and announced, but I found no law that has it. The plan was $4 by December 2017 (same paper and page). The finance minister gave $4 in the budget of June 14, 2018 ([KT Press][kt18]; [The New Times, June 15, 2018][nt18]). The gazette of June 30, 2018 kept $2.50, and so does every later one I read. Some articles give $4 as if it had happened ([Al Jazeera, October 5, 2018][aj18]; [Down To Earth, June 17, 2019][dte]).
- **$0.50 for shoes before 2016** is in [The EastAfrican, September 24, 2016][ea16]. The WTO shows shoes at 35% or $0.20/kg in 2011, like clothes ([2019 review][wto19], Table A3.2, p. 51).
- **"$2.50 or 35%, whichever is higher"** is in [The EastAfrican, February 29, 2020][ea20]. The gazettes give the per-kilo rate alone. At these prices it makes no difference.
- **"Banned in June 2025"** is in a [seller's paper][hissen] (p. 1) and in one news report whose page no longer opens. I found no law or gazette with a ban. The gazettes of June 2025 and June 2026 set $2.50 and $5.00, and so does [The New Times, July 12, 2025][nt25].

### Other taxes on top

| Tax | Rate | Source |
|---|---|---|
| VAT | 18% of the value plus the duty | [WTO 2019, Rwanda][wto19rw], para. 3.23, p. 21. Still 18%: [trade.gov, March 18, 2026][tradegov] |
| Infrastructure levy | 1.5% of CIF | Same, para. 3.19, p. 20. Still 1.5%: [Rwanda tax handbook 2025][handbook], p. 370 |
| African Union levy | 0.2% of CIF | Same, para. 3.19, p. 20. Still 0.2%: handbook, p. 371 |
| Withholding tax | 5% of CIF, credited later, not charged to importers with a tax clearance | Same, para. 3.25. Handbook, pp. 368–369 |
| Plastic packaging levy, since 2025 | 0.2% on clothes and shoes packed in plastic | Handbook, p. 371. Whether it covers bales: not confirmed |
| Small fees | RWF 3,000 for each customs form, and 0.2% for inspecting some products. Whether that includes used clothes: not confirmed | Handbook, p. 375 |

Used clothing is not on the VAT-exempt list in the WTO review. For the model, VAT nearly cancels out, because it multiplies the price before and after alike. The levies are too small to matter.

### What the duty is worth

At BACI's 2013–15 price of $0.87/kg, plus 10% freight, the duty went from 35% to about **260%** of the landed value, and the duty-paid price became **2.7 times** as high. Shoes at $5.00 would be about 520%. (My arithmetic, using MODEL.md sections 2 and 4 with one price for the whole country.) On Rwanda's own 2015 figures, $0.81/kg landed, the new duty is 309%.

The trade ministry expected far less: a price rise of 16% to 30% ([December 2022 paper][strat22], PDF p. 20). It does not say which price. A shop price is several times the port price, so the two may not conflict (my reading).

### What trade did

| Year | Imports, Rwanda's report (kt) | Exports, Rwanda's report (kt) | Imports minus exports (kt) | Imports, BACI (kt) |
|---|---|---|---|---|
| 2013 | 21.1 | 0.5 | 20.5 | 20.2 |
| 2014 | 22.5 | 0.9 | 21.6 | 21.4 |
| 2015 | 37.4 | 1.6 | 35.8 | 35.9 |
| 2016 | 36.0 | 5.1 | 30.9 | 34.6 |
| 2017 | 18.0 | 17.4 | 0.6 | 17.5 |
| 2018 | 19.7 | 17.0 | 2.7 | 18.4 |
| 2019 | 21.3 | 23.7 | -2.3 | 20.6 |
| 2020 | 26.6 | 19.9 | 6.7 | 25.1 |
| 2021 | 25.6 | 21.9 | 3.7 | 24.4 |
| 2022 | 35.4 | 21.5 | 14.0 | 33.7 |
| 2023 | 32.2 | 20.3 | 11.8 | 8.8 |
| 2024 | 17.1 | 20.6 | -3.5 | 6.6 |

Source: World Bank WITS, Rwanda as reporter, one page a year for [imports][witsm] and [exports][witsx] (change the year in the address).

**Why this matters for the score.** After July 2016 Rwanda became a route to DR Congo. It reported 15,427 tonnes going there in 2017, against 1,391 in 2015. BACI has 1,561 tonnes for 2017, about a tenth. `model-choice.md` works out that the model says roughly -65% at its middle setting. That sits between -27% and -99%, so the choice of measure decides whether the model looks much too strong or much too weak.

**Rwanda's customs count backs the second.** A [trade ministry paper of December 2022][strat22] prints the revenue authority's own count of used clothes imported (PDF p. 51), in kt: 28.9 in 2015, 15.1 in 2016, 0.7 in 2017, 0.4 in 2018, 1.0 in 2019, 3.4 in 2020 and 3.6 in 2021. That is down 98% (2017–19 against 2015). The count leaves out what Rwanda sends on: for 2021 the same paper has 21.6 kt of used clothes re-exported (PDF p. 20). Of all the cloth and clothing Rwanda re-exported from 2015 to 2021, 97% went to DR Congo (PDF p. 53). This is not fully independent: the revenue authority is also where Rwanda's trade reports come from (my reading).

**Suggestion, to be fixed before scoring:** show both. Make imports minus exports from Rwanda's own reports the main one, because the duty is on goods sold in Rwanda. Goods sent on to DR Congo need not pay it. East African law lets customs pass goods in transit without import duty ([customs act][eaccma], section 85, p. 61). Bales reaching Rwanda are logged as in transit, and importers pay when they clear them from a warehouse in Kigali ([Rwanda Dispatch, April 14, 2025][rd25]). The choice is not blind either: I had seen both results, so the scorecard should say so. `score.ts` reads BACI imports only, so the second measure needs its own line.

What could be wrong with it:
- Before 2016 some bales may have gone to DR Congo without being recorded. Then less was worn in Rwanda than the 2013–15 figures say, and the true fall is smaller. Not confirmed.
- Imports rose 66% in 2015, before the change. The countries that shipped the clothes report only 5% more (`data/rwanda-other-side.csv`). Over three-year averages the two agree better: 2017–19 against 2013–15 is down 27% by Rwanda's reports and 23% by the sellers'. Why 2015 stands out: not confirmed. The plan was public by then. East Africa's heads of state had discussed a ban in February 2015, and Rwanda's cabinet called for phasing used clothes out on November 3, 2015 ([ministry paper][strat22], PDF pp. 12–14). So traders may have stocked up, from stores in Kenya or Tanzania among others.
- Only Rwanda has the exports to DR Congo on paper. DR Congo reports 579 tonnes from Rwanda in 2017, where Rwanda has 15,427, and never more than 5% of Rwanda's figure since the duty. Its list names mostly the countries where clothes come from, such as the US, China and Canada, so bales from Rwanda may be listed under those. If they never got there, more stayed in Rwanda than the table says.
- Imports minus exports climbed back to 12–14 kt in 2022 and 2023 with the duty unchanged. Not explained. Customs' count was rising too, to 3.6 kt in 2021.
- Customs count 28.9 kt for 2015, not the 35.8 in the table. Not explained. From 2017 to 2021 the two stay within 3.5 kt of each other.
- UNCTAD's adjusted copy of BACI has only 17.7 kt going into Rwanda in 2015, half of BACI's 35.9 ([its data][unctadw]).
- BACI and Rwanda agree on imports up to 2022, then split. Do not use BACI for Rwanda in 2023 or 2024.
- Why BACI lacks the flow to DR Congo: not confirmed. CEPII's web notes do not mention re-exports. Its [2010 paper][baciwp] (p. 11) says they are dropped for Hong Kong and the US, and names no other country.

### How well it was enforced

- Clothes cleared fell from a monthly average of 2.5 million kg to 28,000 kg ([The EastAfrican, September 24, 2016][ea16]). Customs' yearly totals fit: 2.4 million kg a month in 2015 and 59,000 in 2017 (my arithmetic).
- 80 tonnes of smuggled clothes were found between March and May 2017 ([Frazer and Steenbergen, IGC, October 2017][igc], p. 7). Another 230 tonnes of clothes and 27 of shoes and leather were seized from July to December 2017, coming from DR Congo and Uganda ([The EastAfrican, February 3, 2018][ea18]).
- Bales were not relabeled as rags on any scale that matters. In BACI, Rwanda's imports of rags (HS 6310) were 27 tonnes in 2015, 213 in 2016, 34 in 2017 and 18 in 2018 (my sums).
- My reading: strongly enforced at the border. Smuggling was real, and nobody has measured it.
- The IGC brief has one per-kilo figure, "0.25c/kg" for the old duty (p. 5), and none for the new one. It cannot be the source for either.

### Prices and new clothes

- The tariff ended a fall in the price of clothes against other prices that had gone on for years, in towns sooner than in the countryside ([Loubes][loubes], p. 6 and figure 1).
- A trader said in 2025 that a 40-kilo bale had gone from $75–105 to $250–400 ([Rwanda Dispatch, April 14, 2025][rd25]).
- Rwanda's imports of new clothes (HS 61 and 62) in millions of dollars: 10.1 in 2013, 15.6 in 2014, 27.0 in 2015, 26.3 in 2016, 17.3 in 2017, 21.1 in 2018 and 33.6 in 2019 (UN Comtrade, looked up on December 24, 2026). So new clothes from abroad did not take the place of used ones at once. That is 17.6 a year in 2013–15 and 24.0 in 2017–19.

### The US answer (AGOA)

This is not a test. It changed the US duty on new clothes from Rwanda, not anyone's duty on used clothes.

- **March 21, 2017:** the US used-clothing trade group SMART filed a petition against Kenya, Rwanda, Tanzania and Uganda.
- **June 20, 2017:** the US opened a review of Rwanda, Tanzania and Uganda. Kenya was left out because it was going back to its old rate on July 1, 2017 ([82 FR 28217][fr17]).
- **July 31, 2018:** duty-free entry for Rwandan clothing was suspended ([Proclamation 9771][proc], 83 FR 37995). It covered about $1.5 million of 2017 trade. Tanzania and Uganda kept theirs after making commitments ([USTR, July 30, 2018][ustr18]).
- Later AGOA news is in `trade-facts.md`.

## 4. Kenya, Uganda, Tanzania and Burundi

### The duty, by date

| From | Kenya | Uganda | Tanzania | Burundi |
|---|---|---|---|---|
| 2000 | 35% | 15% | 25% | 40% in 2002–03, 30% in 2005–08 |
| Jan 1, 2005 | 50% or $0.75/kg | same | same | not a member yet |
| Jul 1, 2005 | 45% or $0.30/kg | same | same | not a member yet |
| Jul 1, 2009 | 35% or $0.20/kg | same | same | same |
| Jul 1, 2016 | 35% or $0.40/kg | same | same | same |
| Jul 1, 2017 | **35% or $0.20/kg** | 35% or $0.40/kg | 35% or $0.40/kg | 35% or $0.40/kg |
| Feb 26, 2018 | 35% or $0.20/kg | **35%** | **35%** | **35%** |
| Now, to Jun 30, 2027 | 35% or $0.20/kg | 35%, plus the levy below | 35% | 35% |

- **2000–2004:** a minister told the East African assembly the rates before 2005 were 25% in Tanzania, 35% in Kenya and 15% in Uganda ([Hansard, March 9, 2005][eala], p. 2). TRAINS has the same.
- **January 2005:** the same speech confirms the 50% and the start date. Its per-kilo rate is garbled in print. [WTO 2006][wto06], Table III.4, gives $0.75/kg. The [US trade report for 2005][nte05], p. 349, has the same rate and day for Kenya.
- **July 2005:** WTO 2006, Table III.2, gives 45% or $0.30/kg, and TRAINS shows 50% in 2005 and 45% in 2006. The month comes only from a [US embassy cable][cable] that says July 1 if ministers agreed. The cable gives a different old rate, 75% or $0.60/kg. I could not find that gazette. The [US trade report for 2007][nte07] has the new rate.
- **July 2009:** an accountancy firm's [brief on Kenya's budget speech of June 11, 2009][ke09] (p. 13) and Rwanda's list of tariff changes (p. 3) both have it, the second for one year. The [WTO's 2012 review][wto12], Table III.4, shows it for all five countries in 2011. Its Table III.2 lists 45% or $0.30/kg, still the common rate on paper. For Burundi's first day the same review says January 2009 in one place and July 2009 in another.
- **July 2016:** [2016 gazette][gaz16], item 1.
- **July 2017:** [2017 gazette][gaz17], item 1(a), p. 3. For Kenya's clothing line only.
- **February 2018:** [gazette of February 26, 2018][gaz18feb], EAC/29/2018, p. 3, renewed every year since. The notice names no start day, so February 26 is the gazette's own date.
- From 2017 on, these are yearly exceptions. The common East African rate itself is still 35% or $0.40/kg.
- One oddity: the 2019 gazette names Kenya's shoe line where other years name clothing. It may be a misprint.

### What each change was worth

My arithmetic, on the same basis as Rwanda's.

| Change | Price at port, $/kg | Duty before | Duty after | Duty-paid price |
|---|---|---|---|---|
| Tanzania, Jan 2005 | 0.65 | 25% | 105% | +64% |
| Kenya, Jan 2005 | 0.81 | 35% | 84% | +36% |
| Uganda, Jan 2005 | 1.26 | 15% | 54% | +34% |
| Tanzania, old rate to July 2005 rate | 0.65 | 25% | 45% | +16% |
| Kenya, old rate to July 2005 rate | 0.81 | 35% | 45% | +7% |
| Uganda, old rate to July 2005 rate | 1.26 | 15% | 45% | +26% |
| All three, July 2009 | 0.79 to 0.88 | 45% | 35% | -7% |
| Tanzania, July 2016 | 0.70 | 35% | 52% | +13% |
| Burundi, July 2016 | 0.72 | 35% | 51% | +12% |
| Uganda, July 2016 | 0.94 | 35% | 39% | +3% |
| Kenya, July 2016 | 1.10 | 35% | 35% | 0% |

**Kenya's 2016 rise did almost nothing at average prices.** 35% of a Kenyan bale was already worth more than 40 cents a kilo. It only touched the cheapest bales.

**Tanzania's customs did not go by the invoice price.** In 2005 it valued used clothes at a flat $0.55/kg (US embassy cables of February, 05DARESSALAAM315, and [June 2005][cable]). On that value the duty went from about 14 cents a kilo to 75, then to 30. The step from the old rate to July's then raises the duty-paid price by 19%, not 16% (my arithmetic).

### Which to score

- **Tanzania 2005 and Uganda 2005: caution.** Two countries, two starting points, one new rate. The 50% rate lasted six months, so score one step: old rate to 45% or $0.30/kg. A whole customs union started the same day. About 250 containers were stuck at port when it began (US embassy cable 05DARESSALAAM315, February 15, 2005). Whether special rates existed in 2004 to 2007 could not be looked up, because the WITS service did not answer. It hardly matters: the two groups these countries belonged to, COMESA and the East African Community, sold Uganda 2.3% of its 2002 to 2004 tonnes and Tanzania 0.7% (project data).
- **Kenya 2005: show only.** Too small once the July cut came.
- **Tanzania 2016: caution, 2017 only.** Tanzania's imports of all goods were 28% lower in 2017 than in 2013–15, so a fall in used clothes may have nothing to do with the duty. Tanzania's own figures and its partners' also differ widely ([Calabrese and others 2017][mpra], Table 1, p. 7).
- **Burundi 2016: show only.** A political crisis began in 2015 ([WTO 2019, Burundi][wto19bi], p. 7) and GDP fell that year. Imports rose while the duty rose, from 6.3 kt in 2015 to 14.7 in 2017. Bales meant for Rwanda may explain it. Not confirmed.
- **Kenya and Uganda 2016, all three in 2009: show only.** Too small. World GDP also fell 1.3% in 2009 ([World Bank][wbworld]).
- **The February 2018 cuts: show only.** The base years mix two rates, and the window runs into COVID.
- **How well enforced:** I found no measure for these four countries. Tanzania has found its own ban on used underwear hard to enforce (Calabrese and others 2017, p. 6).

### Uganda's levy

Uganda also charges an environmental levy on used clothing, on top of the 35%. Add it when setting Uganda's duty. The total is 65% since July 1, 2026. It was 50% before. The 30% takes the place of the old 15%: the [committee report][ug26r], p. 5, adds up the charges with the 30% alone.

| From | Levy, % of CIF | Source |
|---|---|---|
| 2008/09 | 5% | [Finance Act 2008][ug08] |
| Jul 1, 2009 | 10% | [Finance Act 2009][ug09], p. 9 |
| Jul 1, 2014 | 15% | [Finance Act 2014][ug14], s. 5, p. 8. Still 15% in [WTO 2019, Uganda][wto19ug], para. 3.31 |
| Jul 1, 2026 | 30% | External Trade (Amendment) Act 2026. The [tax authority's list for 2026/27][ura26] has it as signed and in force (p. 6) at 30% of CIF (p. 33). Signed May 18, 2026 ([EY, June 11, 2026][eyug]). The [bill][ug26] has the same rate |

### Bans

- **Kenya, March 31 to August 14, 2020.** A pandemic ban ([The Star, March 31, 2020][kebs]; [Standard, August 2020][kelift]; Library of Congress, p. 13). It was enforced: BACI has 182 kt in 2019 and 121 in 2020. It never covered a full year, and COVID could explain much of the fall. Show only.
- **Uganda, August 2023: not an event.** The president said he had banned used clothes. The Library of Congress (p. 24) found no order or law, and [reporting that October][ugban] said it was not enforced. The 2025 and 2026 gazettes still set 35%.
- **Kenya, 2026:** a plan to tax importers' assumed profit was dropped from the finance bill in May ([The Star, May 11, 2026][ke26]). Whether it came back: not confirmed.

## 5. Central America: duty-free for US used clothes

The trade agreement CAFTA-DR took the duty on US used clothes to zero on its first day in each country. More than 90% of these countries' used clothes came from the US, so this is close to a cut for everyone. **In the model, change the duty for the United States only.** Everyone else keeps the old one.

| Country | First day | Before | After | Base, kt | Sort |
|---|---|---|---|---|---|
| Guatemala | Jul 1, 2006 | 15% (18% in 2003) | 0 | 23.9 | **Clean** |
| Honduras | Apr 1, 2006 | 15% | 0 | 9.8 | Caution: GDP fell 2.4% in 2009, the last year of the window |
| Nicaragua | Apr 1, 2006 | 15% | 0 | 6.6 | Caution: GDP fell 3.3% in 2009. The treaty let it keep older limits on used clothing for ten years |
| El Salvador | Mar 1, 2006 | 15% or 25% | 0 | 4.1 | Caution: TRAINS has 25% to 2004, 15% in 2005, 25% in 2006. GDP fell 2.1% in 2009 |
| Costa Rica | Jan 1, 2009 | 15% | 0 | 8.1 | Show only: recession |

- **Rates:** every 6309 line is in category A, duty-free on day one ([Annex 3.3][cafta3], para. 1(a), p. 31; schedules for [Guatemala][cgt], p. 107, [Honduras][chn], p. 121, [Nicaragua][cni], p. 101, [El Salvador][csv], p. 108, and [Costa Rica][ccr], p. 107). The treaty's own starting rates are higher for two of them, 18% for Guatemala and 25% for El Salvador. The 15% is what TRAINS says was charged in 2005. TRAINS has Guatemala at 18% in 2003 and 15% from 2004, so its base years mix two rates.
- **Dates:** [US Commerce][cdates]. A 2017 US table still lists all five as duty-free ([OTEXA][otexa]).
- **Do clothes made in Asia and worn in the US count?** It looks that way: the rule only asks that goods become used clothing there ([Annex 4.1][crule], p. 66). My reading.
- **Doubts:** how many importers claimed the zero rate is not confirmed. The treaty also allowed refunds back to 2004, so some of the effect may have come early.
- Trade was booming. Guatemala's imports of all goods were 45% higher in 2007 than in 2003–05, in dollars. The comparison group matters more here than anywhere else.
- **The Dominican Republic** joined on March 1, 2007 but kept its used-clothes controls (Annex 3.2, p. 26), so it is not an event.

## 6. Angola, Jordan, Ghana, and two bans

### Angola, August 2020: 10% to 20%

A large buyer: 122 kt a year in 2017–19, about tenth in the world (my count from BACI).

- Law 31/20 of August 11, 2020, the revised budget, changed the tariff. The tax office's [circular of September 3, 2020][ao20] treats the law as in force and lists used clothing at 20% (table p. 14, a scan).
- Before that it was 10%, in TRAINS up to 2020 and in the [2017 US table][otexa].
- TRAINS first shows 20% in 2021, so the automatic list dates it a year late.
- **Caution:** the dollar gained 44% to 59% a year on the kwanza from 2018 to 2020, GDP fell in each of those years, and then COVID.
- How well it was enforced: not confirmed.

### Jordan, January 12, 2022: 20% to 5%

- The [WTO's 2023 review][jo], para. 3.27, dates a wide tariff reform to that day.
- TRAINS has used clothing at 20% up to 2020 and 5% in 2022, with no record for 2021. That the two go together is my reading.
- **Caution:** the base years include COVID, and other duties fell too. The average went from 10.2% in 2015 to 4% in 2023. The window is only 2022 and 2023, because MODEL.md leaves 2024 out.
- A cut needs no enforcing.

### Ghana, March 2000 and March 2001: a tax that lasted a year

- Ghana added a 20% tax to some goods, used clothes among them, in [March 2000][gh01] (US report, p. 140). The [WTO][ghwto] says February. The US report says it hurt used clothes, which suggests it was collected.
- It was taken off used clothes in [March 2001][gh02] (US report, p. 139).
- **Show only.** The rise never covered a full calendar year. For the cut, only ten of the 36 base months were at 40%. The dollar also more than doubled against the cedi in 2000.

### Vietnam, February 20, 2014: where goods go when a door closes

[Circular 05/2014][vn14], signed January 27, 2014, stopped used clothes from being brought in to be sent out again (Appendix II, heading 6309; [English text][vn14en]). Vietnam was a doorway, not a customer: its duty on used clothes for sale was 100%.

- BACI has 89.8 kt going in during 2012, 63.3 in 2013, 6.6 in 2014 and 2.8 in 2015. So it was well enforced.
- South Korea was the main sender. Its shipments to Vietnam fell from 45.2 kt in 2013 to 1.7 in 2014, yet its total exports held at 276, 280 and 273 kt from 2013 to 2015. Pakistan, India and Cambodia took more by 2015.
- **Re-routing only.** MODEL.md has no score for this. A fair check would be: does the model send Korea's bales to the places that really took them?
- Start date in doubt: [a 2013 circular][vn13], in force April 4, 2013, already made traders in used goods get an ID number, a licence and a deposit. Whether it stopped used clothes outright is not confirmed, because I could not find its list.

### Algeria, about October 2009: a real ban with no law behind it

- A [finance law of July 22, 2009][dz09], art. 50, limited customs clearance to new equipment, raw materials, new spare parts and goods for resale, paid through a bank. It does not name used clothes. Banks stopped handling them from the end of October, and the ministry said no text banned them ([January 12, 2010][dzpress]).
- BACI has 22.0 kt in 2009, 1.7 in 2010 and 0.7 in 2011.
- The [July 2011 finance law][dz11], art. 27, allowed used clothes again, by sea only, and banned used shoes. The [2012 finance law][dz12], art. 71, took used clothes out again. The Library of Congress (p. 2) reads July 2011 as the start of the ban. The law's text says otherwise.
- Smuggling: about 90% of used clothes on sale were said to come in illegally from Tunisia ([February 4, 2017][dzsmug]).
- **Re-routing only.** The same law made letters of credit compulsory for all imports.

## 7. Shown, not scored

| Event | Before | After | How well enforced | Why it is not scored |
|---|---|---|---|---|
| Bolivia, Apr 21, 2007 ([decree 28761][bo], art. 3; [amended][bo2]) | 10% | Ban | Badly. The decree itself says over 90% came in as contraband | A ban, on trade that was mostly not recorded (3.1 kt) |
| India, Oct 27, 2004 ([notification 07][in1]) | 30% | Licence needed | Partly. BACI goes from 105 kt in 2004 to 43 in 2005, then climbs again. [Special zones][in2] could still import | Not a duty and not a full ban. The duty was cut to 15% at the same time |
| Indonesia, about Sep 2015 ([regulation 51/2015][id]) | 25% (15% to 2014) | Ban | Not confirmed | Imports of 41.1 kt in 2014, nearly all from Malaysia, were down to 5.7 in 2015, a year the rule covered only from September |
| Zimbabwe, Sep 1, 2015 ([July 31, 2015][zw1]) | $5/kg | Licence needed | Badly. A minister said in [January 2017][zw2] it could not be enforced | 0.4 kt a year in the base. The [September 2017 rules][zw3] kept the licence, so there was no lift |
| Peru, May 2005 ([law 28514][pe]) | 20% | Ban, donations allowed | Not confirmed | A ban, on 1.1 kt a year |
| Sudan, Apr 2022 (Library of Congress, p. 17) | 40% | Ban | Not confirmed | 0.8 kt a year in the base |
| Argentina, May 2022 ([decree 333/2017][ar1] ran out) | Ban | 35% | Small amounts came in all along: 12 to 33 tonnes a year in 2019–21 and 78 in 2024 (BACI). Then 4.6 kt in 2025 ([Chequeado, April 6, 2026][ar2]) | BACI stops too early. Keep it as a future test |

Too new for the data, which end in 2024: Uganda's 30% levy, [Zimbabwe's formal ban of 2026][zw4] (charities excepted) and [Argentina's 2026 ban][ar3] on used shoes and underwear.

## 8. Where the scoring windows do not fit

MODEL.md 10.2 compares the three years before a change with the first three full years after it. These cases need a decision before any scoring.

| Event | Problem | Suggestion |
|---|---|---|
| Rwanda 2016 | BACI misses the flow to DR Congo | Two measures, as in section 3 |
| Tanzania 2016 | Undone on February 26, 2018. The window (2017–19) mixes one year at the higher duty with two at the old one | Score 2017 alone. The script shows the first year but scores the average, so this needs a small change. Otherwise leave it out |
| Tanzania and Uganda 2005 | Two rates in the first year | One event dated July 1, 2005, from the old national rate to 45% or $0.30/kg. The first full year is then 2006 |
| Honduras, Nicaragua, El Salvador 2006 | The window ends in the 2009 recession | Show 2007 alone as well |
| Kenya 2016, Kenya 2020, Ghana 2000 | Never in force for a full calendar year | Do not score |

## 9. The automatic list (set B): what to fix first

`src/model/events/found.json` had 27 changes at commit e4a1df4, December 22. I checked each one against the laws and tables I had read, and against the "quiet" rule in section 2.

**Seven did not happen the way the database says.**

| In the list | What other sources say |
|---|---|
| Rwanda 2009, 30% to 42% | Rwanda charged 35% or $0.20/kg from July 2009, never 45% (section 3). A rise of 5 points |
| Kenya 2011 and Uganda 2011, 45% to 35% | This is the July 2009 cut. The database kept showing the common rate for two more years |
| Tanzania 2005, 25% to 47% | Real, but it had a per-kilo part that the database missed. Rule 2 would have left it out |
| Ghana 2001, 40% to 20% | Real, but the 40% was charged for ten of the 36 base months |
| Congo 2015, 30% to 20% | A single record. US Commerce has [30% in 2017][otexa]. The database has 30% in 2015 and 2016 for Gabon, Chad and the Central African Republic, which share [one outside tariff][cemac] with Congo (WTO 2013, para. 3.18, p. 35) |
| Sri Lanka 2016, 21% to 0% | The [2021 tariff book][lk21] (p. 7) does show a duty of zero, but adds a 30% cess and a 10% port levy on used clothes. When the cess began: not confirmed. US Commerce still had 15% to 25% in 2017 |

**In eight, something else decides how much comes in.**

| In the list | What decides |
|---|---|
| Bolivia 2009 | Banned since April 2007 |
| India 2005 | Licence needed since October 2004 |
| Colombia 2011, Morocco 2008 | A licence that is not given in practice (US Commerce, 2017). For Colombia it cites a rule from 1995 |
| Brazil 2008, Iran 2004, Venezuela 2017 | Marked as banned by US Commerce in 2017, except donations to Brazil. In the year of the change: not confirmed for Brazil and Iran |
| Bangladesh 2010 | Permits and weight limits for each importer in 2021–24 (Library of Congress, p. 4). In 2010: not confirmed. The new 15% is the average of a 5% line and a 25% line |

**In eight, something big happened at the same time.**

| In the list | What happened |
|---|---|
| Angola 2021 | Real, but dated August 2020. Currency fall, shrinking economy, COVID (section 6) |
| Georgia 2007 | Imports of all goods nearly doubled. GDP fell 3.7% in 2009 |
| Guinea 2005 | The dollar gained 62% in 2005 and 41% in 2006 |
| Gambia 2010 | GDP fell 8.1% in 2011 |
| Latvia 2000 | 82% of the base came from the EU. Whether those goods already entered free: not confirmed. No special rate is on record, so rule 7 cannot see it |
| Madagascar 2005 | GDP fell 12.4% in 2002 and the dollar gained 51% in 2004 |
| Mongolia 1998 | The dollar gained 44% in 1997 |
| Papua New Guinea 2000 | GDP fell in five of the six years from 1997 to 2002 |

**Nothing found against four:** Algeria 2002, Lebanon 2001, Nicaragua 2000 and Solomon Islands 2007. I did not look up their laws.

**Suggested handling, to be fixed before the first scoring run:**

1. List the East African changes of 2005 and 2009, Bolivia 2007, India 2004 and Ghana 2001 as known events. Rule 8 then drops seven of these rows by itself.
2. List Angola as known, dated August 2020, and score it with its caution. Marked `clean: false` it would vanish from the score.
3. Leave out Congo 2015 and Sri Lanka 2016, and write the reason in `changes-left-out.csv`.
4. Keep the other 17, with the note beside each. Taking out more by hand would be picking the tests.

## 10. Named countries with no usable change

| Country | What I found |
|---|---|
| Nigeria | Banned the whole time ([WTO 2005][ng05]; [WTO 2017][ng17], Table A3.5, p. 102). BACI still has 95.8 kt in 2021, so the ban does not hold |
| South Africa | Used clothing needs a permit ([WTO 2009][za09], Table AIII.1). Used goods can come in at a reduced duty as inputs for some industries ([WTO 2015][za15], p. 20). Worn clothes pay 60% or R25/kg (OTEXA). The IGC brief (p. 3) calls it a near-complete ban. No dated change found. Namibia [bans it outright][na15] (p. 24) |
| Philippines | Banned since 1966, with special zones exempt (Library of Congress, pp. 16–17). BACI has 95.2 kt in 2024 |
| Mexico | Allowed only in declared emergencies, 5 kg a person (Library of Congress, pp. 13–14). BACI jumps from 0.6 kt in 2012 to 43.7 in 2014. Why: not confirmed |
| Colombia | Import licences are not given in practice (OTEXA). Under 2 kt a year |
| Costa Rica | Used shoes and underwear banned since 2019 (Library of Congress, p. 9). That is part of the code, so it cannot be seen in the data |
| Ethiopia | Listed as banned (OTEXA). At most 2.2 kt a year since 1998 |
| Mozambique | Small steps from 35% to 20% between 2000 and 2007 (TRAINS). A surcharge of 25 meticais per kg is reported, but I could not confirm its date or law. BACI's weights are unusable |
| Pakistan | A 10% extra duty is reported from [July 2019][pk1], and its [end in 2023][pk2]. I could not confirm either in law |
| Lebanon | A $10/kg duty was lifted at some point before [March 2014][lb]. A good lead: BACI rises from 2.8 kt in 2006 to 12.2 in 2010. Dates not confirmed |
| Zambia | 25% or K2.50/kg (OTEXA, 2017). Start date not found |
| Paraguay | Banned by a 2000 decree (Library of Congress, p. 14). In [September 2009][py] the Supreme Court suspended three decrees and a customs order against these imports while importers' case was heard. BACI swings from 11.4 kt in 2018 to 0.9 in 2022. Why: not confirmed |
| Egypt and Sri Lanka | Imports drop after 2016 along with Kuwait's exports to everyone: 60.8 kt in 2016, 9.1 in 2018. So it looks like less supply, not a rule at home (my reading) |

## 11. Per-kilo duties the database cannot show

For today's rates in the policy lab. In `data/duties.csv`, a rate of 0 with `per_kilo` above 0 means a duty TRAINS could not value. A rate above 0 with `per_kilo` above 0 is an average that leaves some lines out, as in South Africa.

As listed by US Commerce in [October 2017][otexa], so check before calling them current:

| Country | Duty on 6309 |
|---|---|
| Belarus, Kazakhstan, Russia | 15%, at least EUR 0.18/kg |
| Botswana, Lesotho, Namibia, South Africa, Eswatini | 20% to 60%, or R25/kg, by line |
| Ecuador | $5.50/kg plus 10% |
| Fiji | 32% or 96 cents/kg, local money I assume |
| New Zealand | 0% or $1.87/kg, local money I assume |
| Switzerland | CHF 1.32/kg |
| Zambia | 25% or K2.50/kg |
| Zimbabwe | $5/kg |

That table was already out of date for Kenya, which had gone back to $0.20 in July 2017. For East Africa today, use the last row of the table in section 4.

Two countries charge more than the duty on record:

- **Uganda:** 35% plus a 30% levy since July 1, 2026. The levy was 15% before.
- **Sri Lanka:** 15% plus a 30% cess and a 10% port levy ([2025 tariff book][lk25], p. 8).

## 12. Not confirmed

1. Why BACI leaves out most of what Rwanda sends to DR Congo. My reading: BACI weighs both countries' reports against each other, and DR Congo reports hardly any of it.
2. Rwanda's 2021 gazette, the East African gazette of July 2005, and the ones that renewed the 2009 rates up to 2015.
3. Whether Vietnam stopped used clothes in April 2013 or February 2014.
4. How many importers used the CAFTA-DR zero rate, and what El Salvador charged just before it.
5. India's rules before October 2004.
6. Whether the ban reported for Rwanda in June 2025 was ever more than words.
7. When Sri Lanka's 30% cess began.
8. Dates for Lebanon, Mozambique and Pakistan.

Two sources are US embassy cables that were leaked. No rate or year rests on them alone, only the month of the July 2005 cut, the containers stuck at port and Tanzania's flat customs value.

Eight links refuse automated requests, so I read them through a page reader: the 2016 gazette, the three EastAfrican articles, the two New Times articles, Dawn and Africanews.

## 13. Every event, with the reason for its sort

The reasons can go straight into `why` in `known.json`.

| Event | In force | Before | After | Confidence | Sort | Why |
|---|---|---|---|---|---|---|
| `rwa-2016-07` | Jul 1, 2016 | 35% or $0.20/kg | $2.50/kg | high | **Clean** | Passes every rule. Its figures were seen first, and BACI misses goods sent on to DR Congo |
| `rwa-2016-07-footwear` | Jul 1, 2016 | 35% or $0.20/kg | $5.00/kg | high | Show only | Shoes cannot be told apart from clothes at HS6 |
| `tza-2005-01` | Jan 1, 2005 | 25% | 50% or $0.75/kg | high | Caution | Two rates in one year: score one step, from the old national rate to 45% or $0.30/kg |
| `ken-2005-01` | Jan 1, 2005 | 35% | 50% or $0.75/kg | high | Show only | Lasted six months |
| `uga-2005-01` | Jan 1, 2005 | 15% | 50% or $0.75/kg | high | Caution | Two rates in one year: score one step, from the old national rate to 45% or $0.30/kg |
| `tza-2005-07` | Jul 1, 2005 | 50% or $0.75/kg | 45% or $0.30/kg | medium | Caution | Two rates in one year: score one step, from the old national rate to 45% or $0.30/kg |
| `ken-2005-07` | Jul 1, 2005 | 50% or $0.75/kg | 45% or $0.30/kg | medium | Show only | Too small as one step from 35%: the duty-paid price rose 7% |
| `uga-2005-07` | Jul 1, 2005 | 50% or $0.75/kg | 45% or $0.30/kg | medium | Caution | Two rates in one year: score one step, from the old national rate to 45% or $0.30/kg |
| `rwa-2009-07` | Jul 1, 2009 | 30% | 35% or $0.20/kg | high | Show only | Too small: the duty-paid price rose 4% |
| `bdi-2009-07` | Jul 1, 2009 | 30% | 35% or $0.20/kg | medium | Show only | Too small: the duty-paid price rose 4% |
| `ken-2009-07` | Jul 1, 2009 | 45% or $0.30/kg | 35% or $0.20/kg | high | Show only | Too small: the duty-paid price fell 7%. World recession |
| `uga-2009-07` | Jul 1, 2009 | 45% or $0.30/kg | 35% or $0.20/kg | medium | Show only | Too small: with the levy raised the same day, the total fell 3% |
| `tza-2009-07` | Jul 1, 2009 | 45% or $0.30/kg | 35% or $0.20/kg | medium | Show only | Too small: the duty-paid price fell 7%. World recession |
| `tza-2016-07` | Jul 1, 2016 | 35% or $0.20/kg | 35% or $0.40/kg | high | Caution | Only 2017 can be used. Imports of all goods were 28% lower that year |
| `ken-2016-07` | Jul 1, 2016 | 35% or $0.20/kg | 35% or $0.40/kg | high | Show only | At average prices the new floor changed nothing. Lasted one year |
| `uga-2016-07` | Jul 1, 2016 | 35% or $0.20/kg | 35% or $0.40/kg | high | Show only | Too small: the duty-paid price rose 3% |
| `bdi-2016-07` | Jul 1, 2016 | 35% or $0.20/kg | 35% or $0.40/kg | high | Show only | Political crisis from 2015, and GDP fell that year |
| `ken-2017-07` | Jul 1, 2017 | 35% or $0.40/kg | 35% or $0.20/kg | high | Show only | Undid a change that had no effect at average prices |
| `tza-2018-02` | Feb 26, 2018 | 35% or $0.40/kg | 35% | high | Show only | The base years mix two rates, and the window runs into COVID |
| `uga-2018-02` | Feb 26, 2018 | 35% or $0.40/kg | 35% | high | Show only | The base years mix two rates, and the window runs into COVID |
| `bdi-2018-02` | Feb 26, 2018 | 35% or $0.40/kg | 35% | high | Show only | The base years mix two rates, and the window runs into COVID |
| `uga-2009-07-levy` | Jul 1, 2009 | 5% levy | 10% levy | high | Show only | Too small, and the duty was cut the same day |
| `uga-2014-07-levy` | Jul 1, 2014 | 10% levy | 15% levy | high | Show only | Too small: the duty-paid price rose 3% |
| `ken-2020-03` | Mar 31, 2020 | 35% or $0.20/kg | Ban | high | Show only | A ban of under five months, in the pandemic |
| `ken-2020-08` | Aug 14, 2020 | Ban | 35% or $0.20/kg | high | Show only | The end of the pandemic ban |
| `gtm-2006-07` | Jul 1, 2006 | 15% | 0, US goods only | high | **Clean** | Passes every rule. US goods only. The duty was 18% in 2003 |
| `hnd-2006-04` | Apr 1, 2006 | 15% | 0, US goods only | high | Caution | GDP fell 2.4% in 2009, the last year of the window |
| `nic-2006-04` | Apr 1, 2006 | 15% | 0, US goods only | high | Caution | GDP fell 3.3% in 2009, the last year of the window. Older limits could stay |
| `slv-2006-03` | Mar 1, 2006 | 15% or 25% | 0, US goods only | medium | Caution | The old duty was 15% or 25%. GDP fell 2.1% in 2009 |
| `cri-2009-01` | Jan 1, 2009 | 15% | 0, US goods only | high | Show only | World recession in its first year |
| `ago-2020-08` | Aug 2020, law of Aug 11 | 10% | 20% | high | Caution | Currency fall, shrinking economy and COVID |
| `vnm-2014-02` | Feb 20, 2014 | Transit allowed | Transit banned | medium | Re-routing only | A ban on passing goods through, not on buying them |
| `dza-2009-10` | End of Oct 2009 | 30% | Ban | medium | Re-routing only | A ban run by the banks. Letters of credit became compulsory for all imports |
| `dza-2011-07` | Jul 20, 2011 | Ban | 30%, no shoes | medium | Show only | Lasted five months |
| `dza-2012-01` | Jan 1, 2012 | 30% | Ban | high | Show only | A ban, after most trade had already stopped |
| `jor-2022-01` | Jan 12, 2022 | 20% | 5% | medium | Caution | COVID in the base, and many other duties fell the same day |
| `gha-2000-03` | Mar 2000 | 20% | 40% | medium | Show only | Never in force for a full calendar year. Currency fall |
| `gha-2001-03` | Mar 2001 | 40% | 20% | high | Show only | Only ten of the 36 base months were at the old rate. Currency fall |
| `bol-2007-04` | Apr 21, 2007 | 10% | Ban | high | Show only | A ban, and most of the trade was smuggled and never recorded |
| `ind-2004-10` | Oct 27, 2004 | 30% | Licence | medium | Show only | A licence, and the duty was cut at the same time |
| `idn-2015-09` | About Sep 2015 | 25% (15% to 2014) | Ban | medium | Show only | A ban, after a short spike of goods from Malaysia |
| `zwe-2015-09` | Sep 1, 2015 | $5.00/kg | Licence | medium | Show only | A licence, on under 500 tonnes a year |
| `per-2005-05` | May 2005 | 20% | Ban, gifts allowed | medium | Show only | A ban, on 1.1 kt a year |
| `sdn-2022-04` | Apr 2022 | 40% | Ban | low | Show only | A ban, then war from 2023 |
| `arg-2022-05` | May 2022 | Ban | 35% | high | Show only | BACI ends before imports restarted |

## 14. Data

- `before` and `after` use the model's own duty type: `percent` is a share (0.35 is 35%), `perKg` is US$ per kilo, and `max` means whichever is higher. A ban is `{"ban": true}`.
- `unit` says when a duty covers only US goods, only shoes, or is a levy on top.
- `confidence` is about the date and the rates. `clean` is true only for the two that pass every rule.
- `effective` is the month it came into force. `known.json` needs the full day, which is in section 13.

[wbgdp]: https://api.worldbank.org/v2/country/RWA;TZA;KEN;UGA;BDI;GTM;HND;SLV;NIC;CRI;VNM;DZA;GHA;JOR;BOL;IND;ARG;IDN;ZWE;PER;SDN;PRY/indicator/NY.GDP.MKTP.KD.ZG?format=json&date=1995:2024&per_page=2000
[wbfx]: https://api.worldbank.org/v2/country/RWA;TZA;KEN;UGA;BDI;GTM;HND;SLV;NIC;CRI;VNM;DZA;GHA;JOR;BOL;IND;ARG;IDN;ZWE;PER;SDN;PRY/indicator/PA.NUS.FCRF?format=json&date=1995:2024&per_page=2000
[wbimp]: https://api.worldbank.org/v2/country/RWA;TZA;KEN;UGA;BDI;GTM;HND;SLV;NIC;CRI;VNM;DZA;GHA;JOR;BOL;IND;ARG;IDN;ZWE;PER;SDN;PRY/indicator/TM.VAL.MRCH.CD.WT?format=json&date=1995:2024&per_page=2000
[wbworld]: https://api.worldbank.org/v2/country/WLD/indicator/NY.GDP.MKTP.KD.ZG?format=json&date=2008:2010
[wto12]: https://www.wto.org/english/tratop_e/tpr_e/s271-00_e.doc
[cemac]: https://www.wto.org/english/tratop_e/tpr_e/s285_e.pdf
[ao20]: http://www.ucm.minfin.gov.ao/cs/groups/public/documents/document/aw4x/mji4/~edisp/minfin1228818.pdf
[lk21]: https://www.customs.gov.lk/wp-content/uploads/2021/06/Ch-63.pdf
[lk25]: https://www.customs.gov.lk/wp-content/uploads/2025/Chapter-63.pdf
[rra09]: https://www.rra.gov.rw/fileadmin/user_upload/amendments.pdf
[wto12rw]: https://www.wto.org/english/tratop_e/tpr_e/s271-03_e.doc
[gaz16]: https://web.archive.org/web/20171007214415id_/http://www.eac.int/sites/default/files/docs/eac_gazette_no._5_of_2016.pdf
[gaz16b]: https://www.africanewlife.org/wp-content/uploads/2017/02/GazetteTariffReport.pdf
[gaz17]: https://www.rra.gov.rw/fileadmin/user_upload/eac_gazette_30th_june_2017.pdf
[gaz18feb]: https://www.kra.go.ke/images/publications/EAC%20Vol.%20AT%201-2018-004-26th%20February.pdf
[gaz18]: https://www.rra.gov.rw/fileadmin/user_upload/eac_vol._at_1_008_june_2018-2.pdf
[gaz19]: https://www.rra.gov.rw/fileadmin/user_upload/eac_vol._at_1_no._10_june_2019-1.pdf
[gaz20]: https://www.rra.gov.rw/fileadmin/user_upload/eac_vol._at_1_no._10_june_2020.pdf
[gaz22]: https://www.kra.go.ke/images/publications/EAC-Gazette-Vol-AT-1-NO-14--of-30th-JUNE-2022.pdf
[gaz23]: https://www.rra.gov.rw/fileadmin/user_upload/EAC_Gazette_No._11_of_30th_June__2023_copy_copy.pdf
[gaz24]: https://www.kra.go.ke/images/publications/EAC-Gazette-Vol.-AT-1-No.-18----of---30th-June-2024-050724.pdf
[gaz25]: https://www.rra.gov.rw/fileadmin/user_upload/EAC_Vol._AT_1_NO._19_JUNE_2025.pdf
[gaz26]: https://assets.kpmg.com/content/dam/kpmgsites/ke/pdf/thought_leaderships/tax/2026/EAC%20Vol.%20AT%201%20NO.%2016%20JUNE%202026.pdf
[loc]: https://tile.loc.gov/storage-services/service/ll/llglrd/2024555214/2024555214.pdf
[trains]: https://wits.worldbank.org/API/V1/SDMX/V21/datasource/TRN/reporter/all/partner/000/product/630900/year/2005/datatype/reported
[dte]: https://www.downtoearth.org.in/economy/the-circular-economy-how-rwanda-tries-to-chart-its-course-in-hostile-global-waters-65120
[ea16]: https://www.theeastafrican.co.ke/tea/rwanda-today/rwanda-moves-to-promote-local-textile-factories--10803788
[ea18]: https://www.theeastafrican.co.ke/tea/business-tech/rwanda-fights-secondhand-clothes--10801472
[ea20]: https://www.theeastafrican.co.ke/tea/business-tech/imported-clothes-in-the-region-to-cost-more-after-tax-review-10770784
[wto19]: https://www.wto.org/english/tratop_e/tpr_e/s384_e.pdf
[wto19rw]: https://www.wto.org/english/tratop_e/tpr_e/s384-03_e.pdf
[wto19ug]: https://www.wto.org/english/tratop_e/tpr_e/s384-05_e.pdf
[wto19bi]: https://www.wto.org/english/tratop_e/tpr_e/s384-01_e.pdf
[wto06]: https://www.wto.org/english/tratop_e/tpr_e/s171-00_e.doc
[tradegov]: https://www.trade.gov/country-commercial-guides/rwanda-import-tariffs
[handbook]: https://www.rra.gov.rw/fileadmin/Folder_for_2025/RRA_Tax_Handbook_2025.pdf
[witsm]: https://wits.worldbank.org/trade/comtrade/en/country/RWA/year/2017/tradeflow/Imports/partner/ALL/product/630900
[witsx]: https://wits.worldbank.org/trade/comtrade/en/country/RWA/year/2017/tradeflow/Exports/partner/ALL/product/630900
[igc]: https://www.theigc.org/sites/default/files/2018/08/Frazer-and-Steenbergen-2017-policy-brief-Rwanda.pdf
[fr17]: https://www.federalregister.gov/documents/full_text/text/2017/06/20/2017-12784.txt
[proc]: https://www.govinfo.gov/content/pkg/FR-2018-08-02/html/2018-16725.htm
[ustr18]: https://ustr.gov/about-us/policy-offices/press-office/press-releases/2018/july/president-donald-j-trump-upholds-agoa
[eala]: https://www.eala.org/uploads/9March2005.pdf
[cable]: https://m.scoop.co.nz/stories/WL0506/S00377/cablegate-eac-customs-union-update-on-tariffs.htm
[ke09]: https://lists.kictanet.or.ke/pipermail/kictanet/attachments/20090620/cb23c010/attachment.pdf
[mpra]: https://mpra.ub.uni-muenchen.de/82175/1/MPRA_paper_82175.pdf
[ug08]: https://bills.parliament.ug/attachments/Laws%20of%20Uganda%20%28Acts%29%20-%20THE%20FINANCE%20ACT,2008.pdf
[ug09]: https://bills.parliament.ug/attachments/Laws%20of%20Uganda%20%28Acts%29%20-%20THE%20FINANCE%20ACT%202009.pdf
[ug14]: https://www.bills.parliament.ug/attachments/Laws%20of%20Uganda%20%28Acts%29%20-%20THE%20FINANCE%20ACT,%202014.pdf
[ug26]: https://kyoga.parliament.go.ug/sites/default/files/External%20Trade%20%28Amendment%29%20Bill%2C%202026.pdf
[ug26r]: https://bills.parliament.ug/attachments/FPED3-26-Report%20on%20the%20External%20Trade%20%28Amendment%29%20Bill,%202026%20%28Including%20Minority%20Report%29.pdf
[kebs]: https://www.the-star.co.ke/news/2020-03-31-kebs-bans-mitumba-imports-in-fight-against-coronavirus
[kelift]: https://www.standardmedia.co.ke/business/amp/news/article/2001382736/kebs-lifts-ban-on-mitumba-importation
[ugban]: https://www.africanews.com/2023/10/16/used-clothing-from-the-west-is-a-big-seller-in-east-africa-ugandas-leader-wants-a-ban/
[ke26]: https://the-star.co.ke/news/2026-05-11-mbadi-mitumba-tax-dropped-from-finance-bill-2026
[cafta3]: https://www.trade.gov/sites/default/files/2023-10/cafta3.pdf
[cgt]: https://www.trade.gov/sites/default/files/2023-10/caftat8.pdf
[chn]: https://www.trade.gov/sites/default/files/2023-10/caftat10.pdf
[cni]: https://www.trade.gov/sites/default/files/2023-10/caftat12.pdf
[csv]: https://www.trade.gov/sites/default/files/2023-10/caftat6.pdf
[ccr]: https://www.trade.gov/sites/default/files/2023-10/caftat2.pdf
[crule]: https://www.trade.gov/sites/default/files/2023-10/cafta22.2.pdf
[cdates]: https://www.trade.gov/summary-cafta-fta-textiles
[otexa]: https://web.archive.org/web/20171025131636/http://otexa.trade.gov/worn_clothing.htm
[vn14]: https://vanban.vcci.com.vn/thong-tu-052014tt-bct-cua-bo-cong-thuong-quy-dinh-ve-hoat-dong-tam-nhap-tai-xuat-tam-xuat-tai-nhap-chuyen-khau-hang-hoa
[vn14en]: https://english.luatvietnam.vn/circular-no-05-2014-tt-bct-dated-january-27-2014-of-the-ministry-of-industry-and-trade-providing-for-temporary-import-and-re-export-temporary-expor-84753-doc1.html
[vn13]: https://english.luatvietnam.vn/circular-no-05-2013-tt-bct-dated-february-18-2013-of-the-ministry-of-industry-and-trade-providing-temporary-import-for-re-export-of-a-number-of-good-76893-doc1.html
[dz09]: https://www.joradp.dz/FTP/jo-francais/2009/F2009044.pdf
[dz11]: https://www.joradp.dz/FTP/jo-francais/2011/F2011040.pdf
[dz12]: https://www.joradp.dz/FTP/jo-francais/2011/F2011072.pdf
[dzpress]: https://www.algerie360.com/commerce-exterieur-la-friperie-dans-de-beaux-draps/
[dzsmug]: https://www.algerie360.com/friperie-le-nouveau-creneau-de-la-contrebande/
[jo]: https://www.wto.org/english/tratop_e/tpr_e/s446_e.pdf
[ghwto]: https://www.wto.org/english/tratop_e/tpr_e/tp157_e.htm
[gh01]: https://ustr.gov/archive/assets/Document_Library/Reports_Publications/2001/2001_NTE_Report/asset_upload_file735_6569.pdf
[gh02]: https://ustr.gov/archive/assets/Document_Library/Reports_Publications/2002/2002_NTE_Report/asset_upload_file683_6403.pdf
[bo]: https://www.lexivox.org/norms/BO-DS-28761.html
[bo2]: https://www.lexivox.org/norms/BO-DS-29521.html
[in1]: https://taxguru.in/dgft/restriction-import-worn-clothing-worn-articles.html
[in2]: https://taxguru.in/dgft/notification-56-re2005200409-dated-30032006.html
[id]: https://peraturan.bpk.go.id/Download/264804/Permendag%20No.%2051%20Tahun%202015.pdf
[zw1]: https://nehandaradio.com/2015/07/31/zimbabwe-bans-import-of-second-hand-clothes-and-shoes/
[zw2]: https://nehandaradio.com/2017/01/19/government-relaxes-regulations-second-clothes-imports/
[zw3]: https://tradezimbabwe.com/wp-content/uploads/2023/06/SI-2017-122-Control-of-Goods-Open-General-Import-Licence-Amendment-Notice-No.5.pdf
[zw4]: https://bulawayo24.com/index-id-news-sc-national-byo-263265.html
[pe]: https://peru.justia.com/federales/leyes/28514-may-20-2005/gdoc
[ar1]: https://www.boletinoficial.gob.ar/pdf/aviso/primera/163547/20170515
[ar2]: https://chequeado.com/el-explicador/ropa-usada-frontera-y-crisis-textil-que-hay-detras-del-fenomeno-que-tiene-a-jujuy-como-principal-puerta-de-entrada/
[ar3]: https://www.iprofesional.com/negocios/468783-importacion-de-ropa-usada-el-gobierno-prohibe-calzado-y-ropa-interior
[ng05]: https://www.wto.org/english/tratop_e/tpr_e/s147-3_e.doc
[ng17]: https://www.wto.org/english/tratop_e/tpr_e/s356_e.pdf
[za09]: https://www.wto.org/english/tratop_e/tpr_e/s222-04_e.doc
[za15]: https://www.wto.org/english/tratop_e/tpr_e/s324-03_e.pdf
[na15]: https://www.wto.org/english/tratop_e/tpr_e/s324-02_e.pdf
[pk1]: https://www.dawn.com/news/1491567/10pc-regulatory-duty-on-used-clothes-slammed
[pk2]: https://pkrevenue.com/regulatory-duty-on-second-hand-clothing-abolished-in-finance-bill-2023/
[lb]: https://www.businessnews.com.lb/cms/Story/StoryDetails/3914/
[py]: https://www.pj.gov.py/notas/2886-suspenden-efectos-de-decretos-que-afectan-importacion-de-ropas-usadas
[strat22]: https://www.minicom.gov.rw/fileadmin/user_upload/Minicom/Publications/Policies/Rwanda_Strategy_for_Textile_Apparel_and_Leather_Strategy__December_2022.pdf
[eaccma]: https://www.rra.gov.rw/fileadmin/user_upload/eac_customs_management_act___2011.pdf
[loubes]: https://rloubes.github.io/Website/files/WP_TradeStuck.pdf
[rd25]: https://rwandadispatch.com/smuggled-to-sell-the-hidden-trade-behind-rwandas-used-clothes-market/
[kt18]: https://www.ktpress.rw/2018/06/budget2018-rwanda-increases-tax-on-second-hand-clothes/
[nt18]: https://www.newtimes.co.rw/article/154107/News/winners-and-losers-in-the-20182019-budget
[nt25]: https://www.newtimes.co.rw/article/28022/news/economy/rwandas-202526-tax-shifts-what-divergence-from-eac-tariffs-means
[aj18]: https://www.aljazeera.com/features/2018/10/5/the-politics-of-second-hand-clothes-a-debate-over-dignity
[hissen]: https://hissenglobal.com/wp-content/uploads/2026/02/2026-rwanda-whitepaper.pdf
[ey21]: https://globaltaxnews.ey.com/news/2021-5849-east-african-community-implements-tariff-changes
[eyug]: https://globaltaxnews.ey.com/news/2026-1253-uganda-issues-tax-amendment-acts-for-2026
[ura26]: https://ura.go.ug/en/download/tax-amendments-fy-2026-2027/
[nte05]: https://ustr.gov/archive/assets/Document_Library/Reports_Publications/2005/2005_NTE_Report/asset_upload_file747_7480.pdf
[nte07]: https://www.ustr.gov/sites/default/files/uploads/reports/2007/NTE/asset_upload_file169_10958.pdf
[unctadw]: https://unctad-ted.github.io/SHC-trade-visualization/data/weight/bilateral_history.json
[baciwp]: https://www.cepii.fr/PDF_PUB/wp/2010/wp2010-23.pdf

```json
[
  {"id": "rwa-2016-07", "country": "Rwanda", "iso3": "RWA", "effective": "2016-07", "kind": "specific", "before": {"percent": 0.35, "perKg": 0.2, "rule": "max"}, "after": {"percent": 0, "perKg": 2.5, "rule": "max"}, "unit": "percent = share of CIF value, perKg = US$ per kg; clothing and other worn articles", "confidence": "high", "clean": true, "sources": ["https://www.africanewlife.org/wp-content/uploads/2017/02/GazetteTariffReport.pdf", "https://www.rra.gov.rw/fileadmin/user_upload/eac_gazette_30th_june_2017.pdf", "https://www.rra.gov.rw/fileadmin/user_upload/eac_vol._at_1_no._10_june_2019-1.pdf", "https://assets.kpmg.com/content/dam/kpmgsites/ke/pdf/thought_leaderships/tax/2026/EAC%20Vol.%20AT%201%20NO.%2016%20JUNE%202026.pdf", "https://tile.loc.gov/storage-services/service/ll/llglrd/2024555214/2024555214.pdf"]},
  {"id": "rwa-2016-07-footwear", "country": "Rwanda", "iso3": "RWA", "effective": "2016-07", "kind": "specific", "before": {"percent": 0.35, "perKg": 0.2, "rule": "max"}, "after": {"percent": 0, "perKg": 5, "rule": "max"}, "unit": "percent = share of CIF value, perKg = US$ per kg; footwear only (6309.00.20), cannot be told apart from clothing at HS6", "confidence": "high", "clean": false, "sources": ["https://www.africanewlife.org/wp-content/uploads/2017/02/GazetteTariffReport.pdf", "https://www.rra.gov.rw/fileadmin/user_upload/eac_gazette_30th_june_2017.pdf", "https://www.wto.org/english/tratop_e/tpr_e/s384_e.pdf", "https://tile.loc.gov/storage-services/service/ll/llglrd/2024555214/2024555214.pdf"]},
  {"id": "tza-2005-01", "country": "Tanzania", "iso3": "TZA", "effective": "2005-01", "kind": "compound", "before": {"percent": 0.25, "perKg": 0, "rule": "max"}, "after": {"percent": 0.5, "perKg": 0.75, "rule": "max"}, "unit": "percent = share of CIF value, perKg = US$ per kg", "confidence": "high", "clean": false, "sources": ["https://www.eala.org/uploads/9March2005.pdf", "https://www.wto.org/english/tratop_e/tpr_e/s171-00_e.doc", "https://wits.worldbank.org/API/V1/SDMX/V21/datasource/TRN/reporter/all/partner/000/product/630900/year/2004/datatype/reported", "https://wits.worldbank.org/API/V1/SDMX/V21/datasource/TRN/reporter/all/partner/000/product/630900/year/2005/datatype/reported"]},
  {"id": "ken-2005-01", "country": "Kenya", "iso3": "KEN", "effective": "2005-01", "kind": "compound", "before": {"percent": 0.35, "perKg": 0, "rule": "max"}, "after": {"percent": 0.5, "perKg": 0.75, "rule": "max"}, "unit": "percent = share of CIF value, perKg = US$ per kg", "confidence": "high", "clean": false, "sources": ["https://www.eala.org/uploads/9March2005.pdf", "https://www.wto.org/english/tratop_e/tpr_e/s171-00_e.doc", "https://wits.worldbank.org/API/V1/SDMX/V21/datasource/TRN/reporter/all/partner/000/product/630900/year/2004/datatype/reported", "https://wits.worldbank.org/API/V1/SDMX/V21/datasource/TRN/reporter/all/partner/000/product/630900/year/2005/datatype/reported"]},
  {"id": "uga-2005-01", "country": "Uganda", "iso3": "UGA", "effective": "2005-01", "kind": "compound", "before": {"percent": 0.15, "perKg": 0, "rule": "max"}, "after": {"percent": 0.5, "perKg": 0.75, "rule": "max"}, "unit": "percent = share of CIF value, perKg = US$ per kg", "confidence": "high", "clean": false, "sources": ["https://www.eala.org/uploads/9March2005.pdf", "https://www.wto.org/english/tratop_e/tpr_e/s171-00_e.doc", "https://wits.worldbank.org/API/V1/SDMX/V21/datasource/TRN/reporter/all/partner/000/product/630900/year/2004/datatype/reported", "https://wits.worldbank.org/API/V1/SDMX/V21/datasource/TRN/reporter/all/partner/000/product/630900/year/2005/datatype/reported"]},
  {"id": "tza-2005-07", "country": "Tanzania", "iso3": "TZA", "effective": "2005-07", "kind": "compound", "before": {"percent": 0.5, "perKg": 0.75, "rule": "max"}, "after": {"percent": 0.45, "perKg": 0.3, "rule": "max"}, "unit": "percent = share of CIF value, perKg = US$ per kg", "confidence": "medium", "clean": false, "sources": ["https://www.wto.org/english/tratop_e/tpr_e/s171-00_e.doc", "https://m.scoop.co.nz/stories/WL0506/S00377/cablegate-eac-customs-union-update-on-tariffs.htm", "https://wits.worldbank.org/API/V1/SDMX/V21/datasource/TRN/reporter/all/partner/000/product/630900/year/2006/datatype/reported"]},
  {"id": "ken-2005-07", "country": "Kenya", "iso3": "KEN", "effective": "2005-07", "kind": "compound", "before": {"percent": 0.5, "perKg": 0.75, "rule": "max"}, "after": {"percent": 0.45, "perKg": 0.3, "rule": "max"}, "unit": "percent = share of CIF value, perKg = US$ per kg", "confidence": "medium", "clean": false, "sources": ["https://www.wto.org/english/tratop_e/tpr_e/s171-00_e.doc", "https://m.scoop.co.nz/stories/WL0506/S00377/cablegate-eac-customs-union-update-on-tariffs.htm", "https://wits.worldbank.org/API/V1/SDMX/V21/datasource/TRN/reporter/all/partner/000/product/630900/year/2006/datatype/reported"]},
  {"id": "uga-2005-07", "country": "Uganda", "iso3": "UGA", "effective": "2005-07", "kind": "compound", "before": {"percent": 0.5, "perKg": 0.75, "rule": "max"}, "after": {"percent": 0.45, "perKg": 0.3, "rule": "max"}, "unit": "percent = share of CIF value, perKg = US$ per kg", "confidence": "medium", "clean": false, "sources": ["https://www.wto.org/english/tratop_e/tpr_e/s171-00_e.doc", "https://m.scoop.co.nz/stories/WL0506/S00377/cablegate-eac-customs-union-update-on-tariffs.htm", "https://wits.worldbank.org/API/V1/SDMX/V21/datasource/TRN/reporter/all/partner/000/product/630900/year/2007/datatype/reported"]},
  {"id": "rwa-2009-07", "country": "Rwanda", "iso3": "RWA", "effective": "2009-07", "kind": "compound", "before": {"percent": 0.3, "perKg": 0, "rule": "max"}, "after": {"percent": 0.35, "perKg": 0.2, "rule": "max"}, "unit": "percent = share of CIF value, perKg = US$ per kg", "confidence": "high", "clean": false, "sources": ["https://www.rra.gov.rw/fileadmin/user_upload/amendments.pdf", "https://www.wto.org/english/tratop_e/tpr_e/s271-03_e.doc", "https://wits.worldbank.org/API/V1/SDMX/V21/datasource/TRN/reporter/all/partner/000/product/630900/year/2008/datatype/reported"]},
  {"id": "bdi-2009-07", "country": "Burundi", "iso3": "BDI", "effective": "2009-07", "kind": "compound", "before": {"percent": 0.3, "perKg": 0, "rule": "max"}, "after": {"percent": 0.35, "perKg": 0.2, "rule": "max"}, "unit": "percent = share of CIF value, perKg = US$ per kg; the first day may have been in January 2009", "confidence": "medium", "clean": false, "sources": ["https://www.wto.org/english/tratop_e/tpr_e/s271-00_e.doc", "https://wits.worldbank.org/API/V1/SDMX/V21/datasource/TRN/reporter/all/partner/000/product/630900/year/2008/datatype/reported"]},
  {"id": "ken-2009-07", "country": "Kenya", "iso3": "KEN", "effective": "2009-07", "kind": "compound", "before": {"percent": 0.45, "perKg": 0.3, "rule": "max"}, "after": {"percent": 0.35, "perKg": 0.2, "rule": "max"}, "unit": "percent = share of CIF value, perKg = US$ per kg", "confidence": "high", "clean": false, "sources": ["https://lists.kictanet.or.ke/pipermail/kictanet/attachments/20090620/cb23c010/attachment.pdf", "https://www.rra.gov.rw/fileadmin/user_upload/amendments.pdf", "https://www.wto.org/english/tratop_e/tpr_e/s271-00_e.doc"]},
  {"id": "uga-2009-07", "country": "Uganda", "iso3": "UGA", "effective": "2009-07", "kind": "compound", "before": {"percent": 0.45, "perKg": 0.3, "rule": "max"}, "after": {"percent": 0.35, "perKg": 0.2, "rule": "max"}, "unit": "percent = share of CIF value, perKg = US$ per kg; the levy went from 5% to 10% the same day", "confidence": "medium", "clean": false, "sources": ["https://www.rra.gov.rw/fileadmin/user_upload/amendments.pdf", "https://www.wto.org/english/tratop_e/tpr_e/s271-00_e.doc"]},
  {"id": "tza-2009-07", "country": "Tanzania", "iso3": "TZA", "effective": "2009-07", "kind": "compound", "before": {"percent": 0.45, "perKg": 0.3, "rule": "max"}, "after": {"percent": 0.35, "perKg": 0.2, "rule": "max"}, "unit": "percent = share of CIF value, perKg = US$ per kg", "confidence": "medium", "clean": false, "sources": ["https://www.rra.gov.rw/fileadmin/user_upload/amendments.pdf", "https://www.wto.org/english/tratop_e/tpr_e/s271-00_e.doc"]},
  {"id": "tza-2016-07", "country": "Tanzania", "iso3": "TZA", "effective": "2016-07", "kind": "compound", "before": {"percent": 0.35, "perKg": 0.2, "rule": "max"}, "after": {"percent": 0.35, "perKg": 0.4, "rule": "max"}, "unit": "percent = share of CIF value, perKg = US$ per kg; ended 26 Feb 2018", "confidence": "high", "clean": false, "sources": ["https://www.africanewlife.org/wp-content/uploads/2017/02/GazetteTariffReport.pdf", "https://www.kra.go.ke/images/publications/EAC%20Vol.%20AT%201-2018-004-26th%20February.pdf", "https://mpra.ub.uni-muenchen.de/82175/1/MPRA_paper_82175.pdf"]},
  {"id": "ken-2016-07", "country": "Kenya", "iso3": "KEN", "effective": "2016-07", "kind": "compound", "before": {"percent": 0.35, "perKg": 0.2, "rule": "max"}, "after": {"percent": 0.35, "perKg": 0.4, "rule": "max"}, "unit": "percent = share of CIF value, perKg = US$ per kg; ended 1 Jul 2017", "confidence": "high", "clean": false, "sources": ["https://www.africanewlife.org/wp-content/uploads/2017/02/GazetteTariffReport.pdf", "https://www.rra.gov.rw/fileadmin/user_upload/eac_gazette_30th_june_2017.pdf"]},
  {"id": "uga-2016-07", "country": "Uganda", "iso3": "UGA", "effective": "2016-07", "kind": "compound", "before": {"percent": 0.35, "perKg": 0.2, "rule": "max"}, "after": {"percent": 0.35, "perKg": 0.4, "rule": "max"}, "unit": "percent = share of CIF value, perKg = US$ per kg; ended 26 Feb 2018", "confidence": "high", "clean": false, "sources": ["https://www.africanewlife.org/wp-content/uploads/2017/02/GazetteTariffReport.pdf", "https://www.kra.go.ke/images/publications/EAC%20Vol.%20AT%201-2018-004-26th%20February.pdf"]},
  {"id": "bdi-2016-07", "country": "Burundi", "iso3": "BDI", "effective": "2016-07", "kind": "compound", "before": {"percent": 0.35, "perKg": 0.2, "rule": "max"}, "after": {"percent": 0.35, "perKg": 0.4, "rule": "max"}, "unit": "percent = share of CIF value, perKg = US$ per kg; ended 26 Feb 2018", "confidence": "high", "clean": false, "sources": ["https://www.africanewlife.org/wp-content/uploads/2017/02/GazetteTariffReport.pdf", "https://www.kra.go.ke/images/publications/EAC%20Vol.%20AT%201-2018-004-26th%20February.pdf"]},
  {"id": "ken-2017-07", "country": "Kenya", "iso3": "KEN", "effective": "2017-07", "kind": "compound", "before": {"percent": 0.35, "perKg": 0.4, "rule": "max"}, "after": {"percent": 0.35, "perKg": 0.2, "rule": "max"}, "unit": "percent = share of CIF value, perKg = US$ per kg; clothing line only", "confidence": "high", "clean": false, "sources": ["https://www.rra.gov.rw/fileadmin/user_upload/eac_gazette_30th_june_2017.pdf", "https://www.rra.gov.rw/fileadmin/user_upload/eac_vol._at_1_008_june_2018-2.pdf", "https://assets.kpmg.com/content/dam/kpmgsites/ke/pdf/thought_leaderships/tax/2026/EAC%20Vol.%20AT%201%20NO.%2016%20JUNE%202026.pdf"]},
  {"id": "tza-2018-02", "country": "Tanzania", "iso3": "TZA", "effective": "2018-02", "kind": "advalorem", "before": {"percent": 0.35, "perKg": 0.4, "rule": "max"}, "after": {"percent": 0.35, "perKg": 0, "rule": "max"}, "unit": "percent = share of CIF value, perKg = US$ per kg", "confidence": "high", "clean": false, "sources": ["https://www.kra.go.ke/images/publications/EAC%20Vol.%20AT%201-2018-004-26th%20February.pdf", "https://www.rra.gov.rw/fileadmin/user_upload/eac_vol._at_1_008_june_2018-2.pdf", "https://assets.kpmg.com/content/dam/kpmgsites/ke/pdf/thought_leaderships/tax/2026/EAC%20Vol.%20AT%201%20NO.%2016%20JUNE%202026.pdf"]},
  {"id": "uga-2018-02", "country": "Uganda", "iso3": "UGA", "effective": "2018-02", "kind": "advalorem", "before": {"percent": 0.35, "perKg": 0.4, "rule": "max"}, "after": {"percent": 0.35, "perKg": 0, "rule": "max"}, "unit": "percent = share of CIF value, perKg = US$ per kg", "confidence": "high", "clean": false, "sources": ["https://www.kra.go.ke/images/publications/EAC%20Vol.%20AT%201-2018-004-26th%20February.pdf", "https://www.rra.gov.rw/fileadmin/user_upload/eac_vol._at_1_008_june_2018-2.pdf", "https://assets.kpmg.com/content/dam/kpmgsites/ke/pdf/thought_leaderships/tax/2026/EAC%20Vol.%20AT%201%20NO.%2016%20JUNE%202026.pdf"]},
  {"id": "bdi-2018-02", "country": "Burundi", "iso3": "BDI", "effective": "2018-02", "kind": "advalorem", "before": {"percent": 0.35, "perKg": 0.4, "rule": "max"}, "after": {"percent": 0.35, "perKg": 0, "rule": "max"}, "unit": "percent = share of CIF value, perKg = US$ per kg", "confidence": "high", "clean": false, "sources": ["https://www.kra.go.ke/images/publications/EAC%20Vol.%20AT%201-2018-004-26th%20February.pdf", "https://www.rra.gov.rw/fileadmin/user_upload/eac_vol._at_1_008_june_2018-2.pdf", "https://assets.kpmg.com/content/dam/kpmgsites/ke/pdf/thought_leaderships/tax/2026/EAC%20Vol.%20AT%201%20NO.%2016%20JUNE%202026.pdf"]},
  {"id": "uga-2009-07-levy", "country": "Uganda", "iso3": "UGA", "effective": "2009-07", "kind": "advalorem", "before": {"percent": 0.05, "perKg": 0, "rule": "max"}, "after": {"percent": 0.1, "perKg": 0, "rule": "max"}, "unit": "percent = share of CIF value, environmental levy added on top of the import duty", "confidence": "high", "clean": false, "sources": ["https://bills.parliament.ug/attachments/Laws%20of%20Uganda%20%28Acts%29%20-%20THE%20FINANCE%20ACT%202009.pdf", "https://bills.parliament.ug/attachments/Laws%20of%20Uganda%20%28Acts%29%20-%20THE%20FINANCE%20ACT,2008.pdf"]},
  {"id": "uga-2014-07-levy", "country": "Uganda", "iso3": "UGA", "effective": "2014-07", "kind": "advalorem", "before": {"percent": 0.1, "perKg": 0, "rule": "max"}, "after": {"percent": 0.15, "perKg": 0, "rule": "max"}, "unit": "percent = share of CIF value, environmental levy added on top of the import duty", "confidence": "high", "clean": false, "sources": ["https://www.bills.parliament.ug/attachments/Laws%20of%20Uganda%20%28Acts%29%20-%20THE%20FINANCE%20ACT,%202014.pdf", "https://www.wto.org/english/tratop_e/tpr_e/s384-05_e.pdf"]},
  {"id": "ken-2020-03", "country": "Kenya", "iso3": "KEN", "effective": "2020-03", "kind": "ban", "before": {"percent": 0.35, "perKg": 0.2, "rule": "max"}, "after": {"ban": true}, "unit": "import ban, pandemic measure, from 31 Mar 2020", "confidence": "high", "clean": false, "sources": ["https://www.the-star.co.ke/news/2020-03-31-kebs-bans-mitumba-imports-in-fight-against-coronavirus", "https://www.globaltradealert.org/intervention/79374/import-ban/kenya-kebs-bans-importation-of-used-clothes-and-shoes", "https://tile.loc.gov/storage-services/service/ll/llglrd/2024555214/2024555214.pdf"]},
  {"id": "ken-2020-08", "country": "Kenya", "iso3": "KEN", "effective": "2020-08", "kind": "lift", "before": {"ban": true}, "after": {"percent": 0.35, "perKg": 0.2, "rule": "max"}, "unit": "percent = share of CIF value, perKg = US$ per kg; lifting announced 14 Aug 2020", "confidence": "high", "clean": false, "sources": ["https://www.standardmedia.co.ke/business/amp/news/article/2001382736/kebs-lifts-ban-on-mitumba-importation", "https://tile.loc.gov/storage-services/service/ll/llglrd/2024555214/2024555214.pdf"]},
  {"id": "gtm-2006-07", "country": "Guatemala", "iso3": "GTM", "effective": "2006-07", "kind": "advalorem", "before": {"percent": 0.15, "perKg": 0, "rule": "max"}, "after": {"percent": 0, "perKg": 0, "rule": "max"}, "unit": "percent = share of CIF value, on goods from the United States only; other origins keep the old duty; the duty was 18% in 2003", "confidence": "high", "clean": true, "sources": ["https://www.trade.gov/sites/default/files/2023-10/caftat8.pdf", "https://www.trade.gov/sites/default/files/2023-10/cafta3.pdf", "https://www.trade.gov/summary-cafta-fta-textiles", "https://wits.worldbank.org/API/V1/SDMX/V21/datasource/TRN/reporter/all/partner/000/product/630900/year/2005/datatype/reported", "https://web.archive.org/web/20171025131636/http://otexa.trade.gov/worn_clothing.htm"]},
  {"id": "hnd-2006-04", "country": "Honduras", "iso3": "HND", "effective": "2006-04", "kind": "advalorem", "before": {"percent": 0.15, "perKg": 0, "rule": "max"}, "after": {"percent": 0, "perKg": 0, "rule": "max"}, "unit": "percent = share of CIF value, on goods from the United States only; other origins keep the old duty", "confidence": "high", "clean": false, "sources": ["https://www.trade.gov/sites/default/files/2023-10/caftat10.pdf", "https://www.trade.gov/sites/default/files/2023-10/cafta3.pdf", "https://www.trade.gov/summary-cafta-fta-textiles", "https://wits.worldbank.org/API/V1/SDMX/V21/datasource/TRN/reporter/all/partner/000/product/630900/year/2005/datatype/reported", "https://web.archive.org/web/20171025131636/http://otexa.trade.gov/worn_clothing.htm"]},
  {"id": "nic-2006-04", "country": "Nicaragua", "iso3": "NIC", "effective": "2006-04", "kind": "advalorem", "before": {"percent": 0.15, "perKg": 0, "rule": "max"}, "after": {"percent": 0, "perKg": 0, "rule": "max"}, "unit": "percent = share of CIF value, on goods from the United States only; other origins keep the old duty", "confidence": "high", "clean": false, "sources": ["https://www.trade.gov/sites/default/files/2023-10/caftat12.pdf", "https://www.trade.gov/sites/default/files/2023-10/cafta3.pdf", "https://www.trade.gov/summary-cafta-fta-textiles", "https://wits.worldbank.org/API/V1/SDMX/V21/datasource/TRN/reporter/all/partner/000/product/630900/year/2005/datatype/reported", "https://web.archive.org/web/20171025131636/http://otexa.trade.gov/worn_clothing.htm"]},
  {"id": "slv-2006-03", "country": "El Salvador", "iso3": "SLV", "effective": "2006-03", "kind": "advalorem", "before": {"percent": 0.15, "perKg": 0, "rule": "max"}, "after": {"percent": 0, "perKg": 0, "rule": "max"}, "unit": "percent = share of CIF value, on goods from the United States only; other origins keep the old duty; the old duty may have been 25%", "confidence": "medium", "clean": false, "sources": ["https://www.trade.gov/sites/default/files/2023-10/caftat6.pdf", "https://www.trade.gov/sites/default/files/2023-10/cafta3.pdf", "https://www.trade.gov/summary-cafta-fta-textiles", "https://wits.worldbank.org/API/V1/SDMX/V21/datasource/TRN/reporter/all/partner/000/product/630900/year/2005/datatype/reported", "https://wits.worldbank.org/API/V1/SDMX/V21/datasource/TRN/reporter/all/partner/000/product/630900/year/2006/datatype/reported", "https://web.archive.org/web/20171025131636/http://otexa.trade.gov/worn_clothing.htm"]},
  {"id": "cri-2009-01", "country": "Costa Rica", "iso3": "CRI", "effective": "2009-01", "kind": "advalorem", "before": {"percent": 0.15, "perKg": 0, "rule": "max"}, "after": {"percent": 0, "perKg": 0, "rule": "max"}, "unit": "percent = share of CIF value, on goods from the United States only; other origins keep the old duty", "confidence": "high", "clean": false, "sources": ["https://www.trade.gov/sites/default/files/2023-10/caftat2.pdf", "https://www.trade.gov/sites/default/files/2023-10/cafta3.pdf", "https://www.trade.gov/summary-cafta-fta-textiles", "https://wits.worldbank.org/API/V1/SDMX/V21/datasource/TRN/reporter/all/partner/000/product/630900/year/2008/datatype/reported", "https://web.archive.org/web/20171025131636/http://otexa.trade.gov/worn_clothing.htm"]},
  {"id": "ago-2020-08", "country": "Angola", "iso3": "AGO", "effective": "2020-08", "kind": "advalorem", "before": {"percent": 0.1, "perKg": 0, "rule": "max"}, "after": {"percent": 0.2, "perKg": 0, "rule": "max"}, "unit": "percent = share of CIF value, perKg = US$ per kg", "confidence": "high", "clean": false, "sources": ["http://www.ucm.minfin.gov.ao/cs/groups/public/documents/document/aw4x/mji4/~edisp/minfin1228818.pdf", "https://wits.worldbank.org/API/V1/SDMX/V21/datasource/TRN/reporter/all/partner/000/product/630900/year/2020/datatype/reported", "https://wits.worldbank.org/API/V1/SDMX/V21/datasource/TRN/reporter/all/partner/000/product/630900/year/2021/datatype/reported", "https://web.archive.org/web/20171025131636/http://otexa.trade.gov/worn_clothing.htm"]},
  {"id": "vnm-2014-02", "country": "Vietnam", "iso3": "VNM", "effective": "2014-02", "kind": "ban", "before": {"percent": 0, "perKg": 0, "rule": "max"}, "after": {"ban": true}, "unit": "ban on bringing goods in to send them out again; goods for sale in Vietnam were a separate matter, at 100% duty", "confidence": "medium", "clean": false, "sources": ["https://vanban.vcci.com.vn/thong-tu-052014tt-bct-cua-bo-cong-thuong-quy-dinh-ve-hoat-dong-tam-nhap-tai-xuat-tam-xuat-tai-nhap-chuyen-khau-hang-hoa", "https://english.luatvietnam.vn/circular-no-05-2014-tt-bct-dated-january-27-2014-of-the-ministry-of-industry-and-trade-providing-for-temporary-import-and-re-export-temporary-expor-84753-doc1.html"]},
  {"id": "dza-2009-10", "country": "Algeria", "iso3": "DZA", "effective": "2009-10", "kind": "ban", "before": {"percent": 0.3, "perKg": 0, "rule": "max"}, "after": {"ban": true}, "unit": "imports stopped by the banks; no law names used clothing", "confidence": "medium", "clean": false, "sources": ["https://www.joradp.dz/FTP/jo-francais/2009/F2009044.pdf", "https://www.algerie360.com/commerce-exterieur-la-friperie-dans-de-beaux-draps/"]},
  {"id": "dza-2011-07", "country": "Algeria", "iso3": "DZA", "effective": "2011-07", "kind": "lift", "before": {"ban": true}, "after": {"percent": 0.3, "perKg": 0, "rule": "max"}, "unit": "percent = share of CIF value, perKg = US$ per kg; clothing only and by sea only, used shoes banned", "confidence": "medium", "clean": false, "sources": ["https://www.joradp.dz/FTP/jo-francais/2011/F2011040.pdf", "https://tile.loc.gov/storage-services/service/ll/llglrd/2024555214/2024555214.pdf"]},
  {"id": "dza-2012-01", "country": "Algeria", "iso3": "DZA", "effective": "2012-01", "kind": "ban", "before": {"percent": 0.3, "perKg": 0, "rule": "max"}, "after": {"ban": true}, "unit": "import ban", "confidence": "high", "clean": false, "sources": ["https://www.joradp.dz/FTP/jo-francais/2011/F2011072.pdf", "https://www.algerie360.com/limportation-de-friperie-interdite-en-algerie/"]},
  {"id": "jor-2022-01", "country": "Jordan", "iso3": "JOR", "effective": "2022-01", "kind": "advalorem", "before": {"percent": 0.2, "perKg": 0, "rule": "max"}, "after": {"percent": 0.05, "perKg": 0, "rule": "max"}, "unit": "percent = share of CIF value, perKg = US$ per kg", "confidence": "medium", "clean": false, "sources": ["https://www.wto.org/english/tratop_e/tpr_e/s446_e.pdf", "https://wits.worldbank.org/API/V1/SDMX/V21/datasource/TRN/reporter/all/partner/000/product/630900/year/2020/datatype/reported", "https://wits.worldbank.org/API/V1/SDMX/V21/datasource/TRN/reporter/all/partner/000/product/630900/year/2022/datatype/reported"]},
  {"id": "gha-2000-03", "country": "Ghana", "iso3": "GHA", "effective": "2000-03", "kind": "advalorem", "before": {"percent": 0.2, "perKg": 0, "rule": "max"}, "after": {"percent": 0.4, "perKg": 0, "rule": "max"}, "unit": "percent = share of CIF value, perKg = US$ per kg; 20% duty plus a 20% special tax", "confidence": "medium", "clean": false, "sources": ["https://ustr.gov/archive/assets/Document_Library/Reports_Publications/2001/2001_NTE_Report/asset_upload_file735_6569.pdf", "https://www.wto.org/english/tratop_e/tpr_e/tp157_e.htm", "https://wits.worldbank.org/API/V1/SDMX/V21/datasource/TRN/reporter/all/partner/000/product/630900/year/2000/datatype/reported"]},
  {"id": "gha-2001-03", "country": "Ghana", "iso3": "GHA", "effective": "2001-03", "kind": "advalorem", "before": {"percent": 0.4, "perKg": 0, "rule": "max"}, "after": {"percent": 0.2, "perKg": 0, "rule": "max"}, "unit": "percent = share of CIF value, perKg = US$ per kg", "confidence": "high", "clean": false, "sources": ["https://ustr.gov/archive/assets/Document_Library/Reports_Publications/2002/2002_NTE_Report/asset_upload_file683_6403.pdf", "https://wits.worldbank.org/API/V1/SDMX/V21/datasource/TRN/reporter/all/partner/000/product/630900/year/2001/datatype/reported"]},
  {"id": "bol-2007-04", "country": "Bolivia", "iso3": "BOL", "effective": "2007-04", "kind": "ban", "before": {"percent": 0.1, "perKg": 0, "rule": "max"}, "after": {"ban": true}, "unit": "import ban from 21 Apr 2007", "confidence": "high", "clean": false, "sources": ["https://www.lexivox.org/norms/BO-DS-28761.html", "https://www.lexivox.org/norms/BO-DS-29521.html", "https://tile.loc.gov/storage-services/service/ll/llglrd/2024555214/2024555214.pdf"]},
  {"id": "ind-2004-10", "country": "India", "iso3": "IND", "effective": "2004-10", "kind": "ban", "before": {"percent": 0.3, "perKg": 0, "rule": "max"}, "after": {"ban": true}, "unit": "import licence needed, not a full ban; the duty was cut to 15% by 2005", "confidence": "medium", "clean": false, "sources": ["https://taxguru.in/dgft/restriction-import-worn-clothing-worn-articles.html", "https://www.eximguru.com/Notifications/Restriction-on-import-of-worn-16999.aspx", "https://wits.worldbank.org/API/V1/SDMX/V21/datasource/TRN/reporter/all/partner/000/product/630900/year/2004/datatype/reported", "https://wits.worldbank.org/API/V1/SDMX/V21/datasource/TRN/reporter/all/partner/000/product/630900/year/2005/datatype/reported"]},
  {"id": "idn-2015-09", "country": "Indonesia", "iso3": "IDN", "effective": "2015-09", "kind": "ban", "before": {"percent": 0.25, "perKg": 0, "rule": "max"}, "after": {"ban": true}, "unit": "import ban; the duty was 15% up to 2014 and 25% in 2015", "confidence": "medium", "clean": false, "sources": ["https://peraturan.bpk.go.id/Download/264804/Permendag%20No.%2051%20Tahun%202015.pdf", "https://tile.loc.gov/storage-services/service/ll/llglrd/2024555214/2024555214.pdf"]},
  {"id": "zwe-2015-09", "country": "Zimbabwe", "iso3": "ZWE", "effective": "2015-09", "kind": "ban", "before": {"percent": 0, "perKg": 5, "rule": "max"}, "after": {"ban": true}, "unit": "import licence needed, not given in practice; the $5 per kg duty stayed on the books", "confidence": "medium", "clean": false, "sources": ["https://nehandaradio.com/2015/07/31/zimbabwe-bans-import-of-second-hand-clothes-and-shoes/", "https://tradezimbabwe.com/wp-content/uploads/2023/06/SI-2017-122-Control-of-Goods-Open-General-Import-Licence-Amendment-Notice-No.5.pdf", "https://web.archive.org/web/20171025131636/http://otexa.trade.gov/worn_clothing.htm"]},
  {"id": "per-2005-05", "country": "Peru", "iso3": "PER", "effective": "2005-05", "kind": "ban", "before": {"percent": 0.2, "perKg": 0, "rule": "max"}, "after": {"ban": true}, "unit": "ban on commercial imports; donations allowed", "confidence": "medium", "clean": false, "sources": ["https://peru.justia.com/federales/leyes/28514-may-20-2005/gdoc", "https://tile.loc.gov/storage-services/service/ll/llglrd/2024555214/2024555214.pdf"]},
  {"id": "sdn-2022-04", "country": "Sudan", "iso3": "SDN", "effective": "2022-04", "kind": "ban", "before": {"percent": 0.4, "perKg": 0, "rule": "max"}, "after": {"ban": true}, "unit": "import ban", "confidence": "low", "clean": false, "sources": ["https://tile.loc.gov/storage-services/service/ll/llglrd/2024555214/2024555214.pdf"]},
  {"id": "arg-2022-05", "country": "Argentina", "iso3": "ARG", "effective": "2022-05", "kind": "lift", "before": {"ban": true}, "after": {"percent": 0.35, "perKg": 0, "rule": "max"}, "unit": "percent = share of CIF value, perKg = US$ per kg", "confidence": "high", "clean": false, "sources": ["https://www.boletinoficial.gob.ar/pdf/aviso/primera/163547/20170515", "https://chequeado.com/el-explicador/ropa-usada-frontera-y-crisis-textil-que-hay-detras-del-fenomeno-que-tiene-a-jujuy-como-principal-puerta-de-entrada/", "https://tile.loc.gov/storage-services/service/ll/llglrd/2024555214/2024555214.pdf"]}
]
```

## Checked

December 22, 2026, by a second agent, which opened the sources again and tried to prove the notes wrong.

**Changed:**

- Rwanda's $4 was planned and announced in 2018, not just forecast. No law has it.
- Goods sent on to DR Congo need not pay Rwanda's duty. It was marked as a belief, and now has two sources.
- Added Rwanda's own customs count of used clothes, down 98%. It backs the measure that fell 99%, not the one that fell 27%.
- Uganda's 30% levy is law since July 1, 2026, by the tax authority's own list. It was marked as not confirmed.
- Guatemala's duty was 18% in 2003, inside its base years. The event stays clean, because no rule covers this and a cut of 3 points moves the price by under 3%.
- Tanzania's customs used a flat $0.55/kg in 2005, so its 2005 change was a little bigger than shown.
- Indonesia's 25% was the rate for 2015 only.
- Smaller fixes: what the IGC brief says per kilo, who wrote the Kenya 2009 brief, that the 2009 rates were granted a year at a time, and what CEPII says about re-exports.

**Held up:** every other rate and date for Rwanda, Kenya, Uganda, Tanzania and Burundi, checked against each gazette that opens, and the other events marked high.

**Still not confirmed:** Rwanda's rate from July 2021 to June 2022, the month of the July 2005 cut, the renewals from 2010 to 2015, and the ban reported in June 2025.
