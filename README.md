# Bale

A 3D globe and trade model of the world's used clothes. See who has shipped them to whom since 1995, then change a country's tariff and see what a trade model says would happen. The model was tested on real tariff changes, and every result is shown, good or bad.

**[Open the site](https://kerimlahmar-creator.github.io/bale/)**

This is one of my two projects about tariffs. The other is [Landed](https://github.com/kerimlahmar-creator/landed), a sneaker made of glass that shows who gets the money from a $120 pair, and who pays when the tariff goes up.

[![The globe runs from 1995 to 2023 and turns to Rwanda. Its imports fall in the month its new tariff begins. In the policy lab, Kenya gets the same tariff and buys 61% less.](docs/pictures/bale.gif)](https://kerimlahmar-creator.github.io/bale/film/silent.mp4)

[Watch me explain it](https://kerimlahmar-creator.github.io/bale/#film) in 41 seconds.

## What happened in Rwanda

In July 2016 Rwanda raised its tariff on used clothes from 35% to $2.50 a kilo, about three times what the clothes cost before freight. Its customs records show imports falling that very month, from 5,673 tonnes in June to 1,547 in July. June was a peak, though: over the years, imports fell by 27%. And of what still came in, 98% was sent on, almost all of it to DR Congo, by Rwanda's own records. (DR Congo's have less than 5% of that.) If Rwanda's are right, what stayed in the country fell by 99%, or by 94% without 2019, a year when the records have more going out than coming in.

It did not last. In 2022 and 2023 about half as much as before the tariff was staying again, and over all eight years to 2024 the fall was 84%. These are records, so they leave out what was smuggled.

It was meant to be a plan for all of East Africa. When the United States threatened to end their duty-free access, the other countries went back. Rwanda didn't, and since July 2018 its own clothes pay American duty.

(Yearly averages for 2017 to 2019 against 2013 to 2015, unless other years are named. The records [by year](data/rwanda-own-records.csv) and [by month](data/rwanda-by-month.csv).)

![What stayed in Rwanda, against the imports of 29 similar countries, from 2011 to 2024](docs/pictures/rwanda.png)

## What you can do with it

- **Globe:** pick any of 231 places and any year from 1995 to 2024, or compare two years.
- **Policy lab:** set a tariff in percent or dollars per kilo, or ban the trade, for one country or several. Every answer has a range. Scenarios are links, and results download as CSV.
- **Rwanda:** the 2016 tariff step by step, from customs records.
- **Scorecard:** every policy change the model was tested on, what it said, and what happened, plus a forecast for Uganda.

![The policy lab: Kenya with Rwanda's tariff buys 61% less, with a range](docs/pictures/lab.png)

## How good is the model?

It has not been shown to work. The rules, the numbers and the list of tests were fixed before the model ran on any of them, and then it was scored on 21 real tariff changes. Only 2 of those could be judged, and the model was wrong about both. A review the next day took 12 tests out, one of those 2 among them: with [every import tax counted](docs/research/import-taxes.md), the change was too small, came in another year, came right after another one or never happened. Nine are left.

- **The tests can't show that it is right.** After 8 of the 9 changes, trade moved no more than it often does by itself. And for 7 of the 9, how imports had moved was already known when the list was made.
- **It got the ninth wrong.** Algeria cut its taxes on used clothes in 2002, and the model said its imports would grow by 22%. Compared with similar countries, they grew to ten times as much. Part of that was a return to normal, because they had collapsed three years before.
- **In dollars it looks no better.** The tests count tonnes. By the same rules in dollars, Algeria can't be judged, and for Burundi in 2016 the model was wrong about the direction.
- **Its score settles nothing.** That is 0.16, where guessing "nothing happens" gets 0. A model that was exactly right would get between -0.13 and 0.13 on these tests, because trade moves for so many other reasons. If countries under one policy share their luck, that becomes -0.30 to 0.16.
- **The first score was 0.06.** The model has not changed since then. Only the data and the list of tests have, and [every set of scores is kept](docs/SCORECARD.md#corrections).
- **Rwanda is not in the score,** because its result was known first. The model says a tariff like that cuts purchases by 63% (40% to 79%). Next to similar countries, imports fell by 43%, which is too little to judge. What stayed in the country fell by 99%, so for that the model was too weak. It was wrong about the money, too, as far as that was counted: it says that the tariff brings in 2.8 times as much as in 2013 to 2015, and by the tonnes that customs cleared to stay, it brought in 81% less in 2017 to 2019 than in 2015, and about as much in 2020 and 2021. That count ends in 2021. Far more stayed in 2022 and 2023, and it isn't known how much tariff was paid on that.

On December 22, 2026 it also made a forecast that can't be known yet: Uganda's new levy will cut its imports by 9% (5% to 14%) in 2027 to 2029. [The whole scorecard](docs/SCORECARD.md)

![The scorecard: for each policy change, what the model said and what happened](docs/pictures/scorecard.png)

## How it works

There is one product and about 230 places. What each country ships has to equal what the rest of the world wants to buy from it. When a country taxes used clothes, they cost more there, its buyers want fewer, and its suppliers cut their prices a little and send more elsewhere. The model finds the prices at which everything adds up again.

It is a version of GSIM, which trade economists use to study one product at a time. Every equation, number and source is in [docs/MODEL.md](docs/MODEL.md).

- **It was written twice**, in TypeScript for the site and in Python. The Python version was first written from the document alone. The two agree to six digits on 50 made-up scenarios.
- **Ranges come from 400 runs**, each with other values for the six numbers nobody knows exactly.
- **The number that matters most is a guess:** how much less people buy when used clothes cost more. It is why most ranges are wide.

## What it can't tell you

- **Whether a tariff is a good idea.** Factories, market traders, jobs and waste are not in it.
- **How other governments answer.** In East Africa that decided who kept the tariff.
- **What is smuggled.** Records show only what was declared, and a high tariff rewards hiding it.
- **Who wore the clothes.** The UAE, Pakistan and others buy, sort and sell on. The model treats what they buy as worn there.
- **Clothes apart from shoes.** Customs code 6309 counts used clothes, shoes and blankets together.

[All the limits](docs/MODEL.md#11-limits)

## Run it yourself

You need [Node.js](https://nodejs.org) 26.

```sh
npm install
npm run dev        # the site
npm test           # the model's and the data's tests
npm run data       # rebuilds the site's files from the tables in data/
npm run score      # works out every score again, in about a minute
npm run test:e2e   # tests the site in Chrome, which has to be installed
```

The model also runs without the site. This is Kenya copying Rwanda:

```sh
npm run sim -- --country KEN --duty 2.5/kg
```

```
Kenya                                 before      after        low       high    change
Imports, tonnes                      185,363     71,544     40,764    114,542    -61.4%
```

The Python version has [its own page](python/README.md).

| Folder | What is in it |
|---|---|
| `docs/` | The model, the scorecard, and the research with its sources |
| `data/` | Trade, tariffs and Rwanda's records, as tables |
| `src/model/` | The model, and the list of policy changes it was tested on |
| `src/site/` | The site |
| `scripts/` | Everything that fetches data, builds files or keeps score |
| `python/` | The second version of the model and of the scoring |

## How it was made

The question comes from my research on donated clothes and Rwanda's tariff. I used Opus 5.6, Anthropic's AI model, to build this, and it wrote the code, aided in the development of the model and documents. Its reviewers were AI too, so no human economist has checked it yet. If you find a mistake, please open an issue.

## Data and licenses

- **Trade:** [BACI](https://www.cepii.fr/CEPII/en/bdd_modele/bdd_modele_item.asp?id=37) from CEPII, version 202601, under the [Etalab 2.0](https://www.etalab.gouv.fr/wp-content/uploads/2018/11/open-licence.pdf) license. Some weights are impossible, or a customs office that weighed the clothes says otherwise, and were replaced by [one rule](docs/MODEL.md#2-data). [What changed](data/cleaning-report.csv), and [what the customs offices said](data/weights-checked.csv).
- **Tariffs:** the World Bank's [WITS](https://wits.worldbank.org/) with data from UNCTAD TRAINS, and laws and tariff lists named in `data/`. For 46 countries that buy 69% of the tonnes, [the laws were looked up](docs/research/tariffs-today.md).
- **Rwanda's own records:** its reports to [UN Comtrade](https://comtrade.un.org/), by year and by month, and two counts of the new clothes it bought: [its trade ministry's](data/rwanda-new-clothes.csv) and [the UN's](data/rwanda-all-new-clothes.csv).
- **Each side's own lists,** also from UN Comtrade: where the [sellers'](data/sellers-lists.csv) or the [buyers'](data/buyers-lists.csv) have less than half of BACI's figure, so that it rests on the other side's word, [what each country's own customs counted](data/own-totals.csv) in a year, and [which reports lack one side of a country's trade](data/reported-sides.csv).
- **Population and income:** World Bank, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **Map:** [Natural Earth](https://www.naturalearthdata.com/), public domain.
- **Code:** [MIT](LICENSE). To cite it, use [CITATION.cff](CITATION.cff).

UNCTAD has [a map of the same trade](https://unctad-ted.github.io/SHC-trade-visualization/) from 2015 on. It adjusts figures that look odd, so its numbers can be far from Bale's: for Rwanda in 2015 it has half as much.
