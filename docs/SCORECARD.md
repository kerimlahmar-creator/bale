# Scorecard

Written by `scripts/write-scorecard.ts` from `public/data/scorecard.json`. The rules are in section 10 of [MODEL.md](MODEL.md). They, the list of tests and the model's numbers were fixed in commit `ff1a32d`, before the model was run on any of these changes. What was corrected since is below.

## What the tests show

After 8 of 9 changes, trade moved no more than it often does by itself, so they can't be judged. For the other one, the model was too weak. That counts tonnes. In dollars, Algeria 2002 can't be judged, and the model was wrong about the direction for Burundi 2016. The first run had 21 tests. Of those, 2 could be judged, and the model was wrong about both. The next day, better sources took 12 tests out, 1 of those 2 among them. A change stands out here when it is bigger than nine in ten that happen by themselves, so luck alone would make about 1 in 9 stand out.

|  | All | Found in laws and news | Found by a program |
| --- | --- | --- | --- |
| Tests | 9 | 7 | too few |
| Inside the model's range | 2 | 1 | too few |
| A perfect model would get | 0 to 3 | 0 to 3 | too few |
| **Skill** | **0.16** | **0.19** | too few |
| A perfect model would get | -0.13 to 0.13 | -0.14 to 0.13 | too few |
| **Slope** | **3.27** | **2.75** | too few |
| A perfect model would get | -1 to 6 | -1 to 6 | too few |
| Luck alone gives | -2 to 5 | -2 to 5 | too few |
| Luck does as well | 9% of the time | 16% of the time | too few |
| Closer than guessing no change | 8 | 6 | too few |

- **Skill:** 0 is no better than guessing that nothing happens. 1 would be perfect if nothing but tariffs moved trade.
- **Slope:** 1 means trade moved as much as the model said, 0 means the model's numbers say nothing, 2 means trade moved twice as much.
- **Inside the model's range:** By the weights of its own customs, Angola 2020 would be outside and judged "Too weak".
- **A perfect model** still misses, because trade moves for many other reasons. The lines above show where 90% of models that were exactly right would land. A score inside those lines can't be told apart from a perfect one. The lines come from 2,000 draws of luck. With other draws, the upper end for the slope moves by about 1, so those are whole numbers.
- **Together:** The scores don't show that the model is right. Even of models that were exactly right, fewer than 1 in 20 would get a skill this high. So either luck helped, or trade reacts more than the model says. Luck alone gives a slope at least this high 9% of the time. That counts every row as a test of its own. But the 9 rows are only 6 policies, and countries under one policy may share their luck. Counted that way, a model that was exactly right would get a skill of -0.30 to 0.16, so 0.16 no longer stands out. Luck alone would do as well 17% of the time.
- **These tests are weak**, and that was known before they were run ([MODEL.md](MODEL.md), section 10.5). They can show that the model is badly wrong. They cannot show that it is right.

## The same tests in dollars

The tests count tonnes, and weights are recorded less well than dollars. By the same rules in dollars, the skill is 0.20 and not 0.16. Burundi 2016 becomes "Wrong way": the model said -11%, and imports rose to 2.6 times as much. Algeria 2002 becomes "Can't tell": imports rose to 3.1 times as much, and normal ups and downs go up to 3.6 times. This check was added after the scores had been seen.

| Country | Year | Model said, in dollars | What happened, in dollars | Normal ups and downs | Verdict in dollars | Verdict in tonnes |
| --- | --- | --- | --- | --- | --- | --- |
| Tanzania | 2016 | -12% (-18% to -6%) | -26% | within 2.1 times | Can't tell | Can't tell |
| Burundi | 2016 | -11% (-16% to -5%) | 2.6 times | within 2.1 times | Wrong way | Can't tell |
| Tanzania | 2005 | -14% (-21% to -8%) | -27% | within 2.5 times | Can't tell | Can't tell |
| Guatemala | 2006 | +15% (+8% to +25%) | +11% | within 10.4 times | Can't tell | Can't tell |
| Honduras | 2006 | +14% (+7% to +24%) | +74% | within 10.4 times | Can't tell | Can't tell |
| Nicaragua | 2006 | +14% (+7% to +23%) | +79% | within 10.4 times | Can't tell | Can't tell |
| Angola | 2020 | -8% (-13% to -4%) | -13% | within 1.7 times | Can't tell | Can't tell |
| Algeria | 2002 | +23% (+11% to +38%) | 3.1 times | within 3.6 times | Can't tell | Too weak |
| Solomon Islands | 2007 | +9% (+4% to +15%) | +32% | within 2.8 times | Can't tell | Can't tell |

## Corrections

The first scores were made on December 22, 2026, and are kept in [first-scores.json](../data/first-scores.json). A review the next day found two mistakes in the data. Every set of scores is here, so that anyone can see what the corrections did to them. The model, its numbers and the rules stayed as they were, so a higher skill comes from other data and other tests, and not from a better model.

|  | First scores, December 22, 2026 | Weights corrected | Import taxes corrected | With the 4 closest put back | Without the 4 closest that stayed |
| --- | --- | --- | --- | --- | --- |
| Tests | 21 | 21 | 9 | 13 | 5 |
| Could be judged | 2 | 2 | 1 | 1 | 0 |
| Inside the model's range | 2 | 3 | 2 | 4 | 0 |
| **Skill** | **0.06** | **0.07** | **0.16** | **0.16** | **0.17** |
| A perfect model would get | -0.04 to 0.11 | -0.05 to 0.10 | -0.13 to 0.13 | -0.10 to 0.11 | -0.24 to 0.17 |
| **Slope** | **0.87** | **1.94** | **3.27** | **2.22** | **3.27** |
| A perfect model would get | 0 to 3 | 0 to 3 | -1 to 6 | -1 to 4 | -1 to 7 |

- **The weights.** The old rule for repairing weights had replaced many that were right. The new one asks what customs offices weighed ([MODEL.md](MODEL.md), section 2).
- **The taxes.** The tests were built on customs duty. Some countries also had other taxes that only imports pay, and those changed too. All 21 changes were checked for them, whatever they had scored: [import-taxes.md](research/import-taxes.md). One that breaks a rule of [section 10.1](MODEL.md) with every import tax counted is no longer a test, and one that stays has the rates it really had. Those rules are older than the scores.
- **Four missing tariffs.** On December 24 the tariffs of Serbia, of Serbia and Montenegro, of Taiwan and of Sudan before 2012 were added. The World Bank files them under numbers of its own, so nobody had asked for them. Every column but the first was worked out again. Sudan's tariff had changed, so it is no longer one of the countries that the tests around 2005 are compared with. No verdict changed, and the skill stayed the same to three decimals.
- **The close calls.** These decisions were near a rule. The last columns show the scores with each of them decided the other way.

| Change | Decided | Why it was close |
| --- | --- | --- |
| Uganda 2005 | taken out | With every tax counted the price rose by 8.0%, and the rule asks for 9%. It goes back with the 34.25% that importers really paid before. |
| Costa Rica 2009 | taken out | By the law alone it is a test. And no tax receipts were found for 2009 to 2011, the years that were tested. |
| Georgia 2007 | taken out | The cut came on September 1, 2006, so 2006 was at 8% on average and the rate fell by 8 points, where the rule asks for 10. By the rate that held for most of 2006, which was 12%, it is a test. |
| Gambia 2010 | taken out | By the rate that held for most of 2010 it is a test, if the database is right about the old one. |
| Guatemala 2006 | still a test | The old duty had run for exactly the 24 months that the rule asks for. Until November 2004 customs also had a lowest value of $0.80 a kilo. The average shipment was worth more than that, so it is not counted as another tax. |
| Angola 2020 | still a test | With the 2% customs fee that came before and after, the price rose by 8.93%. The rule asks for 9%, in whole percent. |
| Algeria 2002 | still a test | It is a test only if two special taxes both count as import taxes. By law they also fell on goods made in Algeria, but used clothes were the only clothes on their lists. |
| Solomon Islands 2007 | still a test | The taxes fell by 10.65 points, and the rule asks for 10. That needs the new rate to have begun by January 23, 2007. A newspaper of that June says only that it was very early in the year. |

## The tests

In the tables below, **what happened** is the change in tonnes compared with similar countries over the same years. **Normal ups and downs** is how far nine in ten of those countries moved when no tariff changed.

### Policy changes found in laws and news

How imports moved was already known when these were sorted, so they count for less.

| Country | Year | Policy | Model said (range) | What happened | Normal ups and downs | Verdict | What else was going on |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Tanzania | 2016 | 35% or $0.20 a kilo, then 35% or $0.40 a kilo | -12% (-18% to -6%) | -34% | within 2.7 times | Can't tell | Undone in February 2018, so 2017 is its only full year. Tanzania's imports of all goods were 28% lower in 2017 than in 2013 to 2015. |
| Burundi | 2016 | 35% or $0.20 a kilo, then 35% or $0.40 a kilo | -11% (-16% to -5%) | +88% | within 2.7 times | Can't tell | A political crisis began in 2015. Undone in February 2018, so 2017 is its only full year. Bales meant for Rwanda may have come this way once Rwanda's duty rose to $2.50 a kilo. Its imports were known to have risen before this list was fixed. |
| Tanzania | 2005 | A shared East African tariff: 45% or $0.30 a kilo | -13% (-20% to -7%) | -25% | within 2.8 times | Can't tell | A whole customs union started on January 1, 2005, with 50% or $0.75 a kilo for the first six months. Tanzania's customs taxed used clothes as if they cost $0.55 a kilo, whatever the invoice said. |
| Guatemala | 2006 | US used clothes made duty-free, from 16% | +15% (+8% to +25%) | +48% | within 8.7 times | Can't tell | The old rate is the average of 18%, 15% and 15%. |
| Honduras | 2006 | US used clothes made duty-free, from 15% | +14% (+7% to +23%) | +80% | within 8.7 times | Can't tell | The economy shrank 2.4% in 2009, the last year counted. |
| Nicaragua | 2006 | US used clothes made duty-free, from 15% | +15% (+8% to +24%) | +79% | within 8.7 times | Can't tell | The economy shrank 3.3% in 2009, the last year counted. The treaty let Nicaragua keep older limits on used clothing for ten years. |
| Angola | 2020 | 10% to 20% | -8% (-13% to -4%) | -4% | within 1.9 times | Can't tell | The kwanza lost much of its value from 2018 to 2020, the economy shrank, and then came the pandemic. Angola's own customs weighed 188,923 tonnes in 2018, not 82,811, and 93,139 tonnes in 2022, not 196,047. With those numbers, its imports fell by 48% next to similar countries, and the test would be judged "Too weak". So this result depends on whose weights are right. |

### Big tariff changes on record

A program picked these from tariffs and earlier trade alone. By its rules it left out [172 others](../data/changes-left-out.csv).

| Country | Year | Policy | Model said (range) | What happened | Normal ups and downs | Verdict | What else was going on |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Algeria | 2002 | Import taxes cut, 146.7% to 101.1% | +22% (+11% to +38%) | 10.1 times | within 2.5 times | Too weak | Used clothes also paid a special tax of 100% until July 2001. After that they paid a temporary duty, which began at 60% and fell every year, and a consumption tax of 20%. So the price with taxes fell by 18%, and not by 7%. The special tax had been 60% in 1997 and 50% in 1998, and when it went to 100%, imports fell from 10,991 tonnes in 1997 to 472 in 1999. So part of the rise after 2001 is a return to what was normal. First tested as "Tariff cut, 40% to 30%", when the model said +8%. Algeria's own customs weighed 18,737 tonnes in 2004, not 7,957. With that number, its imports rose to 14.1 times as much next to similar countries, which is outside the model's range too. |
| Solomon Islands | 2007 | Tariff cut, 20% to 10% | +9% (+4% to +15%) | +13% | within 3.0 times | Can't tell | The old rate rests on one year's record. |

## Taken out after the first scores

Each of these was a test at first. Better sources show that with every import tax counted, the change was too small, came in another year, came right after another one or never happened.

| Country | Year | As tested | Why it is not a test | What it had scored | Sources |
| --- | --- | --- | --- | --- | --- |
| Uganda | 2005 | A shared East African tariff: 45% or $0.30 a kilo | Uganda also charged a 15% excise and a 2% commission on imported used clothes. With them, importers paid about 34% before, not 15%. So the price rose by about 8%, and the rule asks for 9%. | Can't tell: the model said -20%, and it was -4% | [Uganda, Finance (No. 2) Act 2002](https://bills.parliament.ug/attachments/Laws%20of%20Uganda%20%28Acts%29%20-%20THE%20FINANCE%20ACT,%202002.pdf); [WTO trade policy review of the East African Community, 2006, Uganda](https://www.wto.org/english/tratop_e/tpr_e/s171-03_e.doc) |
| El Salvador | 2006 | US used clothes made duty-free, from about 22% | El Salvador's old taxes had already changed in 2005. A minimum customs value ended in March, and by the tariff database the duty went from 25% to 15%. The rule asks for the same taxes in at least 24 of the 36 months before. | Can't tell: the model said +20%, and it was +91% | [El Salvador, customs instruction 2-2002](https://web.archive.org/web/20030612103453/http://www.aduana.gob.sv:80/aduanas/valoracion/Instructivo_Valores_Minimos.pdf); [WTO decision on El Salvador's minimum values](https://docs.wto.org/dol2fe/Pages/SS/directdoc.aspx?filename=Q:/WT/L/476.pdf&Open=True) |
| Costa Rica | 2009 | US used clothes made duty-free, from 15% | By law, clothes made in the US came in without duty from 2009. But importers went on paying it. In 2012 and later, Costa Rica's tax receipts for used clothes were as high as the full duty makes them, though most of the clothes came from the US. So the price did not move. | Can't tell: the model said +15%, and it was -8% | [El Financiero, August 2, 2013, with the taxes paid in 2012](https://www.elfinancierocr.com/negocios/como-llega-la-ropa-usada-a-costa-rica/6HRLF25WI5HHHHO32P363UUS4Q/story/); [La Nación, January 21, 2023, with the taxes paid from 2018 to 2022](https://www.nacion.com/economia/negocios/10000-toneladas-de-ropa-y-articulos-usados-llegan/N4577FWELJC3RGJR4E27EX3A6A/story/); [El Financiero, with the duty paid in 2024](https://www.elfinancierocr.com/economia-y-politica/aranceles-en-costa-rica-estos-son-las-100/ESO6OISXWNHTJHKFKLEKY6PBFE/story/) |
| Bangladesh | 2010 | Tariff cut, 25% to 15% | The 15% is an average of two lines: 25% for used clothes in general, and 5% for what looks like a special rate for blanket makers. The 25% did not change, and from June 2009 a 5% duty came on top of it. | Can't tell: the model said +8%, and it was +75% | [WTO trade policy review of Bangladesh, 2012](https://www.wto.org/english/tratop_e/tpr_e/s270-03_e.doc); [Bangladesh, orders 120 and 121 of June 11, 2009](https://cnfctg.net/documents/sro/2009/new/SRO-120-09%20%26%20121-09%20%28Imposed%20on%20RD%29.pdf); [Bangladesh, customs tariff for 2019-20, chapter 63](https://nbr.gov.bd/uploads/tariff_schedule/Chapter_63_FY-2019-20201.pdf) |
| Georgia | 2007 | Tariff cut, 12% to 0% | Georgia ended this duty on September 1, 2006, and not in 2007. So a third of the year before was already free of it. The cut itself was real: from 12% to nothing. | Can't tell: the model said +12%, and it was +28% | [Georgia, law 3509 of July 25, 2006](https://www.matsne.gov.ge/ka/document/view/24418); [WTO trade policy review of Georgia, 2009](https://docs.wto.org/dol2fe/Pages/SS/directdoc2.aspx?filename=Q:/WT/TPR/S224-03.pdf&Open=True) |
| Guinea | 2005 | Tariff raised, 7% to 20% | Until 2004 Guinea also charged a second entry duty of 8%, which it then folded into the tariff. With that and some small fees, importers paid 17.75% before and 22.75% after. The rule asks for a change of 10 points. | Can't tell: the model said -11%, and it was +4% | [WTO trade policy review of Guinea, 2005](https://docs.wto.org/dol2fe/Pages/SS/directdoc2.aspx?filename=Q:/WT/TPR/S153-3.pdf&Open=True); [IMF Country Report 04/374](https://www.imf.org/external/pubs/ft/scr/2004/cr04374.pdf); [IMF Country Report 06/25](https://www.imf.org/external/pubs/ft/scr/2006/cr0625.pdf) |
| Gambia | 2010 | Tariff raised, 10% to 20% | The new rate came with a law passed in April 2010 and signed on May 28, so it did not cover the whole year that was tested. The old rate is in doubt as well: the WTO has used clothes at 18% in 2003, a year for which the database says 10%. | Can't tell: the model said -8%, and it was -13% | [The Gambia, Customs and Excise Act 2010](https://www.assembly.gm/documents/191); [WTO trade policy review of The Gambia, 2010](https://docs.wto.org/dol2fe/Pages/SS/directdoc2.aspx?filename=Q:/WT/TPR/S233-04.pdf&Open=True); [WTO trade policy review of The Gambia, 2004, tariff table](https://docs.wto.org/dol2fe/Pages/SS/directdoc2.aspx?filename=Q:/WT/TPR/S127-5.pdf&Open=True) |
| Lebanon | 2001 | Tariff cut, 12.5% to 5% | The cut to 5% came in early December 2000, not in 2001. And from February 2000 used clothes also paid at least 3,000 pounds a kilo, which was far more than the usual 15%. So the years before were not steady. | Can't tell: the model said +7%, and it was +27% | [Le Commerce du Levant, April 1, 2000](https://www.lecommercedulevant.com/article/2262-taxes-sur-les-textiles-remous-autour-dun-dcret-rgulateur); [Lebanon, decree 2457 of February 11, 2000](https://legiliban.ul.edu.lb/LawView.aspx?opt=view&LawID=205097&language=ar) |
| Latvia | 2000 | Tariff cut, 15% to 3% | Latvia cut this duty on June 4, 1999, so the lower rate already held for more than half of the year before. Goods made in the European Union, where most of its imports came from, paid nothing before or after. | Can't tell: the model said +12%, and it was +23% | [Latvia, tariff law of May 6, 1999](https://likumi.lv/ta/id/24542); [Latvia, tariff law of 1997](https://likumi.lv/ta/id/51978) |
| Madagascar | 2005 | Tariff raised, 5% to 21.7% | Until 2004 Madagascar also charged a 20% import tax, which it then folded into the tariff. In all, importers paid 25% before and 25% after. | Wrong way: the model said -14%, and it was 3.8 times | [Madagascar, customs tariff in force in January 2003](https://webarchive.library.unt.edu/eot2008/20080916011832/http://export.gov/static/madagascar_tariff_schedule.pdf); [Madagascar, finance law for 2004](https://web.archive.org/web/20201127170433id_/https://www.assemblee-nationale.mg/wp-content/uploads/2020/11/Loi-n%C2%B0-2003-037-PORTANT-LOI-DE-FINANCES-POUR-2004.pdf); [WTO trade policy review of Madagascar, 2008](https://www.wto.org/english/tratop_e/tpr_e/s197-03_e.doc) |
| Nicaragua | 2000 | Tariff cut, 18.3% to 13.3% | Nicaragua also had a stamp tax and a temporary duty on used clothes. With them, import taxes came down step by step, from about a third of the price in 1997 to 12.5% in 1999 and 10% in 2000. In May 2001 they went back up to 15%. | Can't tell: the model said +4%, and it was -32% | [Nicaragua, tax law 257 of 1997](https://nicaragua.justia.com/nacionales/leyes/ley-de-justicia-tributaria-y-comercial-jun-6-1997/gdoc/); [Nicaragua, ministerial accord 017-99](http://www.leybook.com/doc/1912); [WTO trade policy review of Nicaragua, 1999](https://docs.wto.org/dol2fe/Pages/SS/directdoc.aspx?filename=Q:/WT/TPR/S61-3.pdf&Open=True) |
| Papua New Guinea | 2000 | Tariff cut, 11% to 0% | The duty ended on July 1, 1999, and not in 2000. So the years before were not steady: half of 1999 was already free of it. | Can't tell: the model said +9%, and it was -13% | [WTO trade policy review of Papua New Guinea, 1999](https://docs.wto.org/dol2fe/Pages/SS/directdoc2.aspx?filename=Q%3a%2fWT%2fTPR%2fS62-3.pdf) |

## Rwanda, already seen

Its figures were known before the model's numbers were set, so it is in no score.

- **What stayed** is an average of three years, and in 2019 Rwanda's records have more going out than coming in. Without that year it is -95% next to similar countries, and not -99%. That is still outside the model's range.
- **DR Congo is one of the similar countries**, though it received most of what Rwanda sent on. Without it, imports are -42% and not -43%.

| Country | Year | Policy | Model said (range) | What happened | Normal ups and downs | Verdict | What else was going on |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Rwanda | 2016 | 35% or $0.20 a kilo, then $2.50 a kilo | -63% (-79% to -40%) | -43% | within 2.6 times | Can't tell | Its trade figures were known before the model's numbers were set. World trade records miss most of what Rwanda sent on to DR Congo afterwards, so clothes kept in the country are counted from Rwanda's own records as well. |
| Rwanda | 2016 | 35% or $0.20 a kilo, then $2.50 a kilo (what stayed in the country) | -63% (-79% to -40%) | -99% | within 2.6 times | Too weak | Its trade figures were known before the model's numbers were set. World trade records miss most of what Rwanda sent on to DR Congo afterwards, so clothes kept in the country are counted from Rwanda's own records as well. |

## Bans, not scored

The model says a ban stops all trade. What happened shows how well it was enforced.

| Country | Year | Policy | Model said (range) | What happened | Normal ups and downs | Verdict | What else was going on |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Vietnam | 2014 | Goods passing through banned | -99% (-99% to -99%) | -97% | within 3.4 times | Not scored | Vietnam was a doorway to other countries, not the final buyer. |
| Algeria | 2009 | Imports stopped by the banks | -99% (-99% to -99%) | -89% | within 5.3 times | Not scored | No law named used clothing. The rules changed again in 2011 and 2012. |
| Bolivia | 2007 | Import ban | -99% (-99% to -99%) | -97% | within 8.9 times | Not scored | The decree itself says over 90% came in as contraband before the ban. |
| India | 2004 | Import licence needed | -99% (-99% to -99%) | +27% | within 4.0 times | Not scored | Special trade zones could still import, and the tariff was cut to 15% at the same time. |
| Indonesia | 2015 | Import ban | -99% (-99% to -99%) | -77% | within 4.3 times | Not scored | The month is not certain. |
| Peru | 2005 | Import ban, donations allowed | -99% (-99% to -99%) | -58% | within 7.6 times | Not scored |  |

## A forecast on the record

On July 1, 2026 Uganda raised its environmental levy on used clothes from 15% to 30%. With the 35% tariff, that makes 65% instead of 50%. The model expects Uganda to buy 9% less in 2027 to 2029 than in 2023 to 2025, compared with similar countries. The range is 14% less to 5% less. This was written down on December 22, 2026, before anyone could know, and it will not be changed.

Nine in ten similar countries moved by up to 2.1 times by themselves over as many years, so one country cannot settle much either way.

Sources: [Uganda Revenue Authority, tax changes for 2026/27](https://ura.go.ug/en/download/tax-amendments-fy-2026-2027/); [EY, June 11, 2026](https://globaltaxnews.ey.com/news/2026-1253-uganda-issues-tax-amendment-acts-for-2026); [Uganda’s Finance Act 2014, for the old levy](https://www.bills.parliament.ug/attachments/Laws%20of%20Uganda%20%28Acts%29%20-%20THE%20FINANCE%20ACT,%202014.pdf).

## What the data say about `epsilon`

`epsilon` is how much less people buy when used clothes cost more. The model uses 1.0, with a range of 0.5 to 2.0, and that is a guess. By the rules in section 10.6, fixed beforehand, the tariffs and imports of 105 countries since 1996 give:

|  | Answer | 95% range |
| --- | --- | --- |
| `epsilon`, by least squares | 0.66 | -0.88 to 2.20 |
| `epsilon`, by Poisson | 1.00 | -0.38 to 2.38 |
| Check: a tariff three years ahead, which should give 0, by least squares | -0.59 | -2.33 to 1.15 |
| Check: a tariff three years ahead, which should give 0, by Poisson | -0.11 | -2.58 to 2.36 |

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
| Argentina | Import ban ran out | 2022-05-01 | Under 500 tonnes a year before it, between 12 and 33. Imports grew large only in 2025, after the data end. |

## The spreadsheet

[scorecard.csv](../public/data/scorecard.csv) has every row above. Changes are in percent, so -50 is half. The columns whose names don't explain themselves:

| Column | What it holds |
| --- | --- |
| `measured` | Imports, or imports less exports from the country's own records |
| `years_before` | The years that the change is measured from |
| `tonnes_before` | Average tonnes in those years |
| `model_percent`, with low and high | What the model said, and the middle 90% of its range |
| `happened_percent` | What happened, next to similar countries |
| `first_year_percent` | The same, for the first full year alone |
| `own_change_percent` | The country's own change, before similar countries are taken off |
| `normal_times` | Nine in ten similar countries moved by less than this many times, up or down |
| `in_the_score` | Whether the row counts, and why not |
| `compared_with` | The similar countries, by their three-letter codes |
