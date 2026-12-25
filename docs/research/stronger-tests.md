# Could a stronger test be made?

The [scorecard](../SCORECARD.md) has nine tests, and most of them can't tell a good model from a bad one. This page is about a search for stronger tests: what it found, and why no new test was run.

Written by AI agents (Claude, by Anthropic). “I” is one of them, and no person has checked every line. December 25, 2026.

## What came out

1. **No.** With every fair tariff change we could find in laws, a model that is exactly right would be told from one where buyers don't react at all only **29% of the time**. The rule, written before any result, was at least half of the time. So the test was not run, and nobody has looked at what trade did after these changes.
2. The World Bank's tariff table can't fill the gap. It misses large changes, and many of the changes it seems to show never happened.
3. About 20 more changes the size of a quarter of the price, in countries that bought used clothes, would be needed for a fair chance.

Until then nobody can say how accurate Bale's numbers are, and that is why the lab gives a wide range with every answer.

## The search

Agents went through the tariff laws, budgets and official notices of about 100 countries from 1995 on, looking for changes in what importers of used clothes pay. They were told never to look for a change by its effect on trade. A change counts when a law or an official document gives the charge before and after, used clothes were allowed in, the country bought 500 tonnes a year and kept most of them, and nobody working on Bale had seen what happened next.

Twelve are left. The size is what the model says each does to the country's imports, in tonnes, with its middle numbers.

| Country | When | What changed | Model | Source |
|---|---|---|---|---|
| Russia | February 1998 | 30% got a floor of 1 ECU a kilo | -44% | [Decree 1608](https://www.kontur-extern.ru/info/normativ/document/1/25976-postanovlenie-pravitelstva-rf-ot-19-12-97-n-1608) |
| Uzbekistan | January 2005 | A new 20% excise on imports | -12% | [Excise list for 2005](https://www.lex.uz/docs/503896?ONDATE=01.01.2005+00) |
| Sri Lanka | November 2004 to September 2006 | A new levy (cess) of 15%, then 20% | -15% | [Customs, 2004](https://web.archive.org/web/20050311041444/http://www.customs.gov.lk:80/slcnews/Articles/New_Cess.pdf), [2007](https://web.archive.org/web/20070103024524/http://www.customs.gov.lk:80/tariff/New%20Cess%20Gazette-%202007.doc) |
| Fiji | November 2008 | 27% to 32%; the floor of F$0.96 a kilo stayed | -2% | [WTO review, 2009](https://www.wto.org/english/tratop_e/tpr_e/s213-03_e.doc) |
| Malawi | June 2012 | A 25% excise on used clothes ended | +24% | [Budget speech, 2012](https://www.cabri-sbo.org/uploads/bia/malawi_2012_approval_external_budget_speech_ministry_of_finance_comesa_sadc_english_1.pdf) |
| Russia, Belarus, Kazakhstan | September 2013 to September 2015 | 20% with a floor of €0.70 a kilo became 15% with €0.18, in three steps | +12%, +73%, +56% | [Council decisions 45 of 2013](https://www.alta.ru/tamdoc/13sr0045/), [47 of 2014](https://www.alta.ru/tamdoc/14sr0047/), [44 of 2015](https://www.alta.ru/tamdoc/15sr0044/) |
| Armenia | January 2015 | 10% became that union's tariff | -4% | [WTO notices](https://ttd.wto.org/en/data/idb/applied-duties?member=C051&year=2015&product=6309000000) |
| Kyrgyzstan | August 2015 | 12% became that union's tariff | -7% | WTO notices for 2014 and 2015 |
| Uzbekistan | October 2017 to January 2020 | A floor of $1.50 a kilo became $5, and a 50% excise ended | -20% | [Decrees of 2017](https://lex.uz/docs/3362737), [2018](https://lex.uz/docs/3802366?ONDATE=30.06.2018), [2019](https://lex.uz/docs/4534082) |
| Kazakhstan | January to December 2020 | The floor ended, and 15% became 12% | +2% | [Council decision 109 of 2019](https://www.alta.ru/tamdoc/19sr0109/) |

A second agent opened the sources of the Eurasian and the later Uzbek changes again. The others were looked up once. The same list is in [`data/law-changes.csv`](../../data/law-changes.csv).

## How strong it would be

`node scripts/strength.ts` works it out. It takes the model's answer for each change from the trade before it. It takes luck from quiet years, when imports of other countries moved though no tariff did. Then it makes up 20,000 worlds in which nobody reacts, and as many in which everybody reacts exactly as the model says.

- Luck alone makes it look as if countries reacted 1.4 times as strongly as the model says in one world out of 20.
- So a model that is exactly right beats luck in only 29% of the worlds.
- That is still kind to the test. Russia, Belarus and Kazakhstan are one customs union with one currency crisis, and the program lets each have its own luck.

A longer version of the program, with stricter rules, also gave 29%.

**A second idea** was to compare suppliers inside one country. When a trade deal lets one supplier in more cheaply, buyers should switch to it, and that would test `sigma`. With the World Bank's rates for every supplier from 1996 to 2023, the same sum gave 25%. There is a second problem: used clothes were mostly made somewhere else, and nobody records whether they really got the lower rate. That program isn't in the repository, because it needs about 3,000 answers from the World Bank's site.

## The World Bank's table

We checked 26 places, in ten countries, where the World Bank's tariff table moves used clothes between "a plain percentage" and "not a plain percentage". By the laws and official notices we found, **two were real, 21 were only the table being filled in differently, and three can't be settled.** We picked the 26. The table has 102 such moves in 32 countries.

| Country | Years in the table | What the laws and notices say |
|---|---|---|
| Armenia | 2015 | Real: it joined the Eurasian union |
| Kyrgyzstan | 2015 | Real: it joined the Eurasian union |
| Kyrgyzstan | 2018, 2020 | The floor per kilo was there all along |
| Russia | 2014, 2018, 2020 | The floor per kilo was there all along |
| Belarus | 2014, 2018, 2020 | The floor per kilo was there all along |
| Kazakhstan | 2014, 2018 | The floor was there before 2014, and ended on January 3, 2020 |
| Fiji | 2005, 2007, 2018, 2020 | F$0.96 a kilo or a percentage, all along |
| Zambia | 2008, 2014 | A percentage or an amount per kilo, before and after |
| Zimbabwe | 1999 | Z$200 a kilo, before and after |
| Saudi Arabia | 2010, 2012, 2015 | Used clothes were banned all along |
| Ethiopia | 2015 | Banned before and after |
| Saudi Arabia | 2001 | Can't tell. No notice for 2000 was found |
| Belarus | 2000, 2002 | Can't tell. No text of the tariff was found |

It also works the other way round. The three cuts in Russia, Belarus and Kazakhstan from 2013 to 2015 are in the table only as percentages, without the euros that decide what a cheap bale pays. Uzbekistan's 50% excise isn't there at all.

## What the lab does with this

The same laws showed that the lab started from the wrong tariff in some countries. [Tariffs today](tariffs-today.md) has the list.
