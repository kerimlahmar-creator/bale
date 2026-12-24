# Design references, and the design to build

Research for how the site looks and behaves. Written December 22, 2026.

Written and checked by AI agents (Claude, by Anthropic). “I” is one of them, and no person has checked every line.

**This was the plan.** The finished site differs in places. [Its own guide](../../src/site/README.md) describes what was built.

**How to read this**
- **Part 1** is the design. **Part 2** answers eight practical questions, such as how to stop arcs from tangling. **Part 3** lists every reference with what to copy and what to avoid. **Part 4** says what has no proven reference, what was tested and what could not be opened.
- Every link was opened on December 22, 2026. Websites were looked at twice, at 1280 and 375 pixels wide. Carbon Brief, NBER, Flexport and gciatl.com refuse automated link checkers, so open those in a browser.
- "From" names the reference a decision comes from. Links are in Part 3.
- Trade numbers are sums of the site's own cleaned data (`public/data`, CEPII BACI 202601).
- **Tested** means drawn as a throwaway page and looked at in Chrome at both widths. Those pages used flat SVG globes, not the real WebGL one.

## The short version

1. **The thing people remember is the bale.** A country's imports are drawn as a real bale on its side: colored cloth, bulging between black wires. The length is the tonnes, the folds are the suppliers, and the wires are the scale.
2. **Solid means it happened. Hatched or dashed means the model says so.** This holds for bales, arcs, dots and bars on every page.
3. **Color means one thing: the region that shipped it.** Buttons, text and lines are black. There is no accent color.
4. **The globe is light**, on a white page. No black space, no glow.
5. **The site opens on Rwanda, 2017 against 2015**, with the finding in one sentence. The whole world is one tap away.
6. **A picked country always shows its own routes.** UNCTAD's map of the same trade hides them, and that is its biggest weakness.
7. **In the policy lab, the answer appears at once and the range follows.** On a phone the answer stays pinned to the top.
8. **The scorecard uses the chart doctors use to compare studies**, one row per test, plus one chart of what the model said against what happened.
9. **On a phone, countries are picked from a searchable list.** Tapping the globe is the second way, because Rwanda is about 3 pixels wide there.
10. **Every view has a link that reopens it.**

UNCTAD already has a [map of this trade](https://unctad-ted.github.io/SHC-trade-visualization/), built on the same data from 2015 to 2024. Credit it and link to it. This site adds a model, a scorecard, 20 more years, routes for every country, and links that keep the country.

---

# Part 1. The design

## 1.1 The bale

Used clothes travel in bales: pressed, wrapped in woven sacking and tied at even gaps, with the cloth bulging in between. See the sacks in [Accra](https://www.flickr.com/photos/38851430@N07/52395778173), the wired orange bale in [ABC's Ghana report](https://www.abc.net.au/news/2021-08-12/fast-fashion-turning-parts-ghana-into-toxic-landfill/100358702), and the thin layers of cloth on the face of [this bale, bound and ready to ship](https://www.flickr.com/photos/65924740@N00/16481916058).

| Part of the drawing | Means | Rule |
|---|---|---|
| Length | Tonnes | Every bale on a page uses the same scale |
| Fold | One supplier | The 8 largest over the years compared. 2 px white gap between folds |
| Color of a fold | Region that shipped it | Fixed order: North America, Europe and Central Asia, East Asia and Pacific, Middle East, North Africa and Pakistan, South Asia, Sub-Saharan Africa and Latin America |
| Last fold of each color | The rest of that region | "Rest of Europe and Central Asia", in the same color |
| Grey fold | Everywhere outside those five regions | Never above 4.7% of world tonnes in any year (2006) |
| Black wire | The scale | "One wire every 5,000 tonnes". 2.5 px wide |
| Bulge, thin lines in the cloth | Nothing | Texture. Use a fixed random seed so it does not flicker |
| White tag | Supplier's name | Ink text, 14 px, only where it fits. Put it between two wires if it can |
| Dashed empty outline | Trade that is gone | Policy lab only |

- Height is 66 px, or 56 px on a phone.
- Two bales being compared keep the same fold order, so the eye can match them.
- Under the first bale on each page: the color key and the wire's value.
- **Ships more than it buys?** Then the folds are buyers and the bale is all one color, because all of it left one country. Only the largest folds get names.
- The bale never shows doubt. [ONS says](https://service-manual.ons.gov.uk/data-visualisation/guidance/showing-uncertainty-in-charts) stacked bars cannot, so the range is a separate line under it.
- The same numbers are always in a table below, in the same order. The drawing gets `role="img"` and the page's sentence as its label.
- Desktop: pointing at a fold shows its name, tonnes and share. Phone: tapping a fold marks its row in the table.

This code drew the tested version:

```ts
/** Tonnes between wires: 1, 2 or 5 x 10^n, so the longest bale gets 3 to 7 wires (2 to 5 on a phone). */
export function wireEvery(longest: number, phone = false): number {
  const least = longest / (phone ? 5 : 7.5);
  const ten = 10 ** Math.floor(Math.log10(least));
  return [1, 2, 5, 10].map((k) => k * ten).find((step) => step >= least)!;
}

/** The outline of the cloth, which bulges about 5 px between wires. `gap` is the distance between wires in px. */
export function cloth(width: number, gap: number, height: number) {
  const spans: [number, number][] = [];
  for (let a = 0; a < width - 1; a += gap) spans.push([a, Math.min(width, a + gap)]);
  const bulge = (a: number, b: number) => Math.min(5, (b - a) / 14) * 1.6;
  let d = "M0,3";
  for (const [a, b] of spans) d += `Q${(a + b) / 2},${-bulge(a, b)} ${b},3`;
  d += `L${width},${height - 3}`;
  for (const [a, b] of [...spans].reverse()) d += `Q${(a + b) / 2},${height + bulge(a, b)} ${a},${height - 3}`;
  return { d: d + "Z", wires: spans.slice(0, -1).map(([, b]) => b) };
}
```

Clip the colored folds to `d`, then draw the wires on top. The thin lines inside a fold are 0.6 to 1.7 px wide, 3 to 8 px apart, white or black at about 20%.

## 1.2 What happened, and what the model says

| | What happened | What the model says |
|---|---|---|
| Bale | Solid cloth | Hatched cloth with a dashed outline |
| Arc | Solid | Dashed |
| Dot | Solid black | Hollow, on a line showing its range |
| Bar | Solid | Dashed outline |
| Words | "What happened" | "What the model says" |

- Hatch: white lines 2.6 px wide every 7 px, at 45 degrees. Outline: 1.5 px ink, 5 on, 4 off.
- Dashed arcs: dash of 1.5 times the line's width (at least 6 px), gap of 0.7 times (at least 3.5 px).
- Always say it in words too. The pattern alone is not enough.

**From:** Our World in Data draws [past population as solid lines and UN projections as dotted ones](https://ourworldindata.org/grapher/population-with-un-projections?tab=line&country=RWA~BDI~KEN). UK government chart guidance warns that people [may read dotted or dashed lines as forecasts](https://analysisfunction.civilservice.gov.uk/policy-store/data-visualisation-charts/). Here that reading is the right one.

## 1.3 Color

```css
:root {
  --cotton: #ffffff;      --sacking: #d3dad4;  --seam: #a9b2ab;
  --ink: #16191a;         --soft-ink: #4c544f;
  --denim: #255089;       --plum: #962656;     --tarp: #208d67;
  --orange-sack: #bd5218; --khaki: #ab9222;    --offcut: #8f9691;
}
```

| Name | Hex | Job | Seen in | Contrast on white | On Sacking |
|---|---|---|---|---|---|
| Denim | `#255089` | North America | Folded jeans, [market in Zanzibar, 1990](https://www.flickr.com/photos/53132056@N00/7087206557) | 8.12 | 5.70 |
| Plum | `#962656` | Europe and Central Asia | T-shirts in a [US exporter's photo](https://gciatl.com/our-products/) | 7.75 | 5.45 |
| Tarp | `#208d67` | East Asia and Pacific | The green sheet under the Zanzibar jeans | 4.14 | 2.91 |
| Orange sack | `#bd5218` | Middle East, North Africa, Afghanistan and Pakistan | The wired bale in ABC's report | 4.79 | 3.36 |
| Khaki | `#ab9222` | South Asia | Olive layers in the [bound bale](https://www.flickr.com/photos/65924740@N00/16481916058) | 3.06 | 2.15 |
| Offcut | `#8f9691` | Everyone else, and years not picked | Grey sacks in Accra | 3.03 | 2.13 |
| Cotton | `#ffffff` | Page, land, name tags | | | |
| Sacking | `#d3dad4` | Sea, the lab's control panel, "normal ups and downs" | Woven sacks on the [cart in Accra](https://www.flickr.com/photos/38851430@N07/52395778173) | 1.42 | |
| Ink | `#16191a` | Text, buttons, wires, borders of controls, picked country | Cord and wire on the same bales | 17.68 | 12.41 |
| Soft ink | `#4c544f` | Notes and secondary text | | 7.81 | 5.49 |
| Seam | `#a9b2ab` | Table rules and country borders only | | 2.18 | 1.53 |

The photos gave the starting colors. They were then moved until they passed the checks:

- The five region colors pass for color-blind readers in every pairing (smallest difference 8.9, target 8) and for full color vision (15.6, floor 15).
- **Offcut is weaker**: 7.2 for color-blind readers (against Tarp) and 12.1 for full color vision (against Khaki). So grey is always named in words too. A darker grey (`#6b746e`) scored 3.0 against Tarp and was dropped.
- Tarp, Khaki and Offcut are too faint on the grey sea by themselves. Arcs need the white edge described in 1.7.
- Never set text in a region color, and never put text straight on one. Use the white tag.
- Light theme only at launch (`color-scheme: light`). A dark one would need its own tested colors.

The regions are the World Bank's, in `data/regions.json`. The fourth is written "Middle East, North Africa and Pakistan"; Method gives the full name. The last fold holds two of them.

**From:** UNCTAD, Chatham House and Our World in Data all use light maps. Color by origin comes from the trade itself: who supplies a country is what changes when a tariff changes.

## 1.4 Type

| Typeface | Used for | Why | Files |
|---|---|---|---|
| **Stick No Bills** (Mooniak, OFL) | The big place name on a page, in capitals. Nothing else | It is a stencil, the look of painted cargo marks. [Marking rules from German insurers](https://www.tis-gdv.de/tis_e/verpack/markier/markier.htm) want black marks that name the port of destination, so a place name is the right thing to set in it. (Those rules don't mention stencils. That part is general knowledge, not confirmed) | `@fontsource-variable/stick-no-bills`, 19 KB, plus 8 KB for accented letters |
| **Archivo** (Omnibus-Type, OFL) | Everything else | It has a width setting. Tables on a phone get narrower letters instead of smaller ones. Its numbers line up in columns | `@fontsource-variable/archivo`, the `wdth` file, 90 KB, plus 86 KB for accented letters, loaded only when needed |

Both are free to host with the site (checked: [Stick No Bills license](https://raw.githubusercontent.com/google/fonts/main/ofl/sticknobills/OFL.txt), [Archivo license](https://raw.githubusercontent.com/google/fonts/main/ofl/archivo/OFL.txt)).

| Text | Desktop | Phone |
|---|---|---|
| Place name | 104 px, weight 800, line height 0.95 | 68 px, or 52 px for long names |
| Place name in the lab and story | 64 px | 52 px, 44 px in the story |
| The sentence under it | 21 px, weight 500 | 18 px |
| Page heading (scorecard, method) | 34 px, weight 750 | 26 px |
| Section heading | 21 px, weight 700 | 21 px |
| Body | 16 px, line height 1.45 | 16 px |
| Tables | 15 px, `tabular-nums` | 15 px, `font-stretch: 88%` |
| Notes and chart labels | 14 px. Nothing is smaller | 14 px |

All chart text is horizontal, including names on the upright axis ([UK government guidance](https://analysisfunction.civilservice.gov.uk/policy-store/data-visualisation-charts/)).

## 1.5 Rules for every page

- **One sentence first.** Each view starts with what it shows, with the number in it, built from the data. *From: UNCTAD's "In brief" lines; Our World in Data, where the title asks and the next line answers.*
- **Header:** white, a 2 px ink line under it, no menu button. "Bale" and "The world's used-clothing trade" on the left, five links on the right. On a phone the links sit on a second row; all five fit at 375 px (tested).
- **Controls:** 44 px high, square corners, 2 px ink border. The main button is filled ink, the others white. Nothing tappable is under 24 by 24 px ([WCAG 2.2](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)).
- **Panels:** no cards and no shadows. The only panel is the lab's control column, in Sacking.
- **Links** are underlined ink. **Focus** is a 3 px ink outline with a 2 px gap.
- **Motion:** arcs draw once when a country is picked (about 0.7 seconds). Bales slide to a new length in 0.3 seconds. Nothing moves by itself. With reduced motion on, nothing animates.
- **Words:** "shipped from", never "donated in" or "came from", because hubs buy and resell. Tonnes everywhere, with a switch to dollars.
- **2024 is not final.** Say so beside the year.

Ready-made parts in the installed Base UI: Combobox, Select, Slider, Number Field, Toggle Group, Drawer (bottom sheet), Tooltip and Toast.

## 1.6 Globe and country page

Desktop, 1280 px:

```
+----------------------------------------------------------------------------+
| Bale  The world's used-clothing trade    Globe  Policy lab  Rwanda  ...    |
+============================================================================+
| [Rwanda          v] [2017 against 2015 v]                                  |
|                                                 .---------------.          |
| RWANDA                    stencil, 104 px    .-'    Belgium      '-.       |
|                                             /          \\   China==. \     |
| Rwanda bought 17,579 tonnes of used        |            \\  UAE //  | |    |
| clothing in 2017, half what it bought      |             \\  // //    |    |
| two years before. By 2022 it was           |              > # <       |    |
| buying 33,689 again.                       |                          |    |
|                                             \                        /     |
| 2015  35,910 tonnes                          '-.                  .-'      |
| (####|######|######|#####|#####|###|#)          '----------------'         |
| 2017  17,579 tonnes                                                        |
| (#####|######|###)                         Arrows point to the buyer.      |
| [] North America  [] Europe ...            The 8 largest suppliers over    |
|  |  One wire every 5,000 tonnes            both years, 87% of 2017.        |
|                                                                            |
| _ _ __ ____########_#####__   one column a year, 1995 to 2024              |
|                                                                            |
| Shipped from            2015       2017                                    |
| [] Canada            4,592 t      512 t                                    |
+----------------------------------------------------------------------------+
  560 px, scrolls with the page              globe stays in view
```

Phone, 375 px:

```
+------------------------------+      Tapping the globe opens a sheet:
| Bale  The world's used-...   |
| Globe  Lab  Rwanda  Score .. |      +------------------------------+
+==============================+      |          .------.            |
| [Rwanda    v] [2017, 2015 v] |      |        /    o     \          |
| RWANDA                       |      +------------------------------+
| Rwanda bought 17,579 tonnes  |      |            ----              |
| of used clothing in 2017 ... |      | Kenya                 Close  |
| 2015  35,910 tonnes          |      | Bought 232,289 tonnes in     |
| (#####|#######|######|###)   |      | 2024, more than half from    |
| 2017  17,579 tonnes          |      | China.                       |
| (#####|####)                 |      | __ ___####_#####_            |
| [] North America [] Europe.. |      | [        Open Kenya        ] |
| __ ___####_#####_  years     |      +------------------------------+
|          .------.            |
|        /  \\ //  \           |  <- its top edge shows on the first screen
|       |    >#<    |          |
|        \         /           |
|          '------'            |
| Shipped from    2015   2017  |
| [] Canada    4,592 t  512 t  |
+------------------------------+
```

- **Order never changes:** picker, name, sentence, bales, key, years, globe, table.
- **First view** is Rwanda, 2017 against 2015. "The world" is the first choice in the country list. *From: OEC's tariff report, which opens on a real scenario already worked out; Carbon Brief, which leads with the finding.*
- **The sentence must include 2022.** 2015 and 2017 alone would mislead, because imports recovered. Rwanda's records then drop to 8,820 tonnes in 2023 and 6,622 in 2024. That is not explained yet, so no sentence should rest on those two years.
- **Years:** 30 columns that also work as the year slider, with the picked years in ink, and a play button. A column is only 11 px wide on a phone, so the whole strip is one draggable control. The year menu above gives the exact choice. *From: Our World in Data's and Chatham House's timelines.*
- **Buys or ships:** a two-way switch. It starts on whichever is larger for that country.
- **World view:** one bale by region, and "These 80 routes carry 52% of the tonnes" under the globe (37% for the phone's 40). It opens on 2023, because 2024 is not final. *From: UNCTAD and Chatham House, which both say how many routes they draw.*

## 1.7 How the globe draws trade

| What | Desktop | Phone | From |
|---|---|---|---|
| Land, sea | White, Sacking | Same | UNCTAD, Chatham House, Our World in Data |
| Outline of the globe | 2 px ink | Same | |
| Routes, whole world | 80 largest | 40 largest | UNCTAD draws 40; tested |
| Routes, one country | Its own 8 largest, over the years compared | Same | Google's Arms Globe, Harvard's globe |
| Shape | Great circle, lifted off the surface | Same | Jenny 2016: curves beat straight lines |
| Lift | 0.22 x the angle in radians, at most 0.30, times the globe's radius | Same | GitHub, Arms Globe: longer route, higher arc |
| Width, one country | 12 px x √(share ÷ 60%), from 1.5 to 14 px | Half of that, at least 1.5 px | Arms Globe uses a square root with a cap |
| Width, whole world | Up to 5.6 px | Up to 3 px | |
| White edge | 1 px each side | Same | Needed for contrast on the sea |
| Arrowhead | Solid, 5 px + 1.5 x width | Same | Jenny 2016; FlowmapBlue |
| Where arrows stop | 15 px short of the country | 9 px | FlowmapBlue stops them at the edge of the circle |
| Names | Suppliers above 4% | Above 12% | Harvard's globe |
| Names that overlap | The smaller supplier's is dropped | Same | Tested: India and the UAE collided |
| Globe's radius | At most 0.39 of its box, so arcs stay inside | 0.34 | Tested |

- **Set the cut-off from what is on screen.** Once a country is picked, only its own trade decides which routes show. *From: FlowmapBlue rescales to what is in view. UNCTAD does not, so its Kenya shows one line, and Mali and South Africa show none.*
- **Turn the globe** so the country sits near the middle, with as many of its suppliers as possible on the near side.
- **A small scale** on the map: two sample lines with their tonnes, because a square root makes small routes look bigger than they are. *From: FlowmapBlue, Chatham House.*
- **Hubs** (the UAE, Pakistan, Poland and others) get a thin ink ring and the words "also resells". Decide who counts by one written rule, not by eye.
- **Picking:** a tap goes to the nearest trading country within 24 px. On the phone's 236 px globe Rwanda is about 3 px wide, so this can never be the only way.
- **Dragging:** `touch-action: pan-y`. A sideways drag turns the globe and an up-or-down swipe scrolls the page. *From: [MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/touch-action); [Google Maps](https://developers.google.com/maps/documentation/javascript/interaction) also leaves one-finger scrolling to the page.*
- **Slow devices:** copy GitHub's four quality steps. Drop one when the last 50 frames average under 55.5 a second.
- **Without WebGL:** draw the same view as a flat SVG globe. The tested pages did exactly that.
- three.js can draw lines with a width in pixels and dashes: `Line2` with `LineMaterial`, in `three/examples/jsm/lines`.

## 1.8 Policy lab

Desktop:

```
+----------------------------------------------------------------------------+
| Bale  ...                                Globe  Policy lab  Rwanda  ...    |
+============================================================================+
| Who changes the rules?   |  KENYA                        stencil, 64 px    |
| [Kenya                v] |  At this tariff, the model says Kenya would     |
| On clothes from          |  buy N tonnes a year instead of 186,094.        |
| [Everywhere           v] |  After a few years. Before means 2021 to 2023.  |
| What changes?            |                                                 |
| [  Tariff  ][    Ban   ] |  What happened        186,094 tonnes a year     |
| New tariff               |  (#######|############|############|#####)      |
| [ 2.50 ][  %  ][$ a kilo]|  What the model says  N tonnes                  |
| -----------O------------ |  (/////|////////)[ Goes to other ][ Not     ]   |
| About N% of the price.   |                  [ countries: N  ][ shipped ]   |
| [ Add another change   ] |        |--------O---------------|  N to N       |
| How fast do buyers walk  |                                                 |
| away when prices rise?   |  Where it would go instead                      |
| -------O---------------- |    .-------.      Buys more         Model adds  |
| Slowly           Quickly |   /  - - >  \     Angola    [- - -]   +N t      |
| [Copy link][Download CSV]|   \   - - > /     Pakistan  [- - ]    +N t      |
| Reset to today's rules   |    '-------'      N others            +N t      |
+----------------------------------------------------------------------------+
  352 px, stays in view         results scroll
```

Phone:

```
+------------------------------+
| Bale  (scrolls away)         |
+==============================+
| Model: N tonnes, down from N |  <- stays at the top of the screen
+------------------------------+
| Who changes the rules?       |
| [Kenya                    v] |
| What changes?                |
| [   Tariff   ][    Ban     ] |
| [ 2.50 ][   %   ][ $ a kilo ]|
| -----------O---------------- |
|  ...                         |
| KENYA                        |
| At this tariff, the model .. |
| What happened                |
| (####|######|#####|###)      |
| What the model says          |
| (///|//)[Elsewhere][Not sh.] |
|    |-----O------|  N to N    |
| Where it would go instead    |
|          .------.            |
+------------------------------+
```

**Controls**

| Control | Details | From |
|---|---|---|
| Who changes the rules | A country, or a group such as the East African Community. Searchable list | World Bank simulator takes countries, regions and income groups |
| On clothes from | Everywhere, or chosen countries | World Bank, OEC |
| What changes | Tariff or ban. "More" holds an export ban and giving away more or less | World Bank asks for the kind of change first |
| New tariff | A number box, a % or $ a kilo switch, and a slider under it that starts at today's rate | NN/g: sliders are bad at exact values, so offer typing too. En-ROADS starts at today |
| A rule with two parts | Written out: "35% of the price or $2.50 a kilo, whichever is higher" | OEC's report states tariffs in sentences |
| Add another change | Up to three. When two touch the same route, the later one wins (`src/model/types.ts`) | World Bank allows two |
| How fast do buyers walk away | `epsilon`, 0.5 to 1.6, middle 1.0 (the range `MODEL.md` section 9 ends up using). Note under it: "Nobody has measured this for used clothes. It matters more than anything else here." `WorkerRequest` in `src/model/types.ts` has no field for it yet | PolicyEngine shows its assumptions under the button |
| Real changes | A list of real cases, such as Rwanda 2016, that fill in the form | OEC's report, Budget Lab |
| Copy link, Download CSV, Reset to today's rules | Copying says "Link copied" | En-ROADS, Budget Lab, World Bank |

**No Run button.** The page opens with one scenario already worked out, and each change updates it. The World Bank's tool makes you save a scenario and press Run before it shows anything.

**Results, in this order**

1. Name, sentence, and "After a few years. Before means the 2021 to 2023 average."
2. **Two bales.** The second shows what still arrives, then two dashed boxes: "Goes to other countries" and "Not shipped".
   - `not shipped` = the world's tonnes before, minus after
   - `goes to other countries` = what this country lost, minus `not shipped`
   - If trade grows, the second bale is simply longer and has no boxes.
3. **The range**: a hollow dot on a line under the bale. Say "With other plausible numbers: N to N tonnes." Do not say "9 times in 10", because the range covers doubt about the model's own numbers, not wars or currency crises (`MODEL.md`, section 9).
4. **Where it would go instead.** A globe with the 12 routes that grow most (8 on a phone), dashed, and a list of the 8 countries that gain most. Always end with "N others" and say how much the drawn routes carry. The added trade spreads thin: in the layout test, with invented numbers, the 8 named countries held about two fifths of it.
5. **Money**, as a table of before, after and range: value of imports, duty collected, price at the border, buyers' and sellers' gain or loss.
6. **Rougher guesses**, under their own heading: new clothes bought instead, and the price in shops. `MODEL.md` keeps these two apart from the model, so the page does too.
7. **What this leaves out**, in one line with a link to Method: smuggling, hubs that resell, factories and jobs.

**What the page says while it works, or when it can't**

| Moment | Show |
|---|---|
| A change is made | The middle answer straight away. It takes about 13 ms, and [under 0.1 seconds feels instant](https://www.nngroup.com/articles/response-times-3-important-limits/) |
| The range is being worked out (5 seconds or so on a laptop) | "Working out the range" where the range will be. Past 10 seconds, on a slow phone, add "120 of 400" |
| The slider is moving | Update the middle answer. Start the range 0.3 seconds after it stops |
| A tariff works like a ban | "At this tariff, used clothes would cost more than new ones. The model treats the border as closed." |
| Today's tariff is not known | "We could not find this country's tariff, so the model starts from zero." |
| An EU member is picked | "EU countries don't tax each other's goods. This changes imports from outside the EU." |

## 1.9 Scorecard

Desktop:

```
+----------------------------------------------------------------------------+
| Does the model get real policy changes right? In N of N it was             |
| closer than guessing nothing would happen.                                 |
| --o-- What the model said   * What happened   [::] Normal ups and downs    |
|                                                                            |
| Policy changes found in laws and news                                      |
|                     1/4     Half   No change  Double   4 times             |
| Country A            |   ----o--[-::|::::]      |        |   In range.     |
| Tariff raised, 2012  |  -48% *  [:::|::::]      |        |                 |
| -------------------------------------------------------------------------- |
| Country B          <-|          [:::|::::]      |        |   Too strong.   |
| Ban, 2015            | -65% *   [:::|::::]      |        |                 |
|                                                                            |
| A case we had already seen                                                 |
| Rwanda               |  ----o---[-::|::::]      |        |   ...           |
|                                                                            |
| Every big tariff change on record                                          |
| Happened                      /     Each dot is one tariff change. On the  |
| 4x  |               *   *   /       slanted line the model was exactly     |
|     |           *   *    /          right. Dots nearer that line than the  |
| Same|-------o--o----/----------     flat one beat guessing "no change".    |
|     |     *    /                                                           |
| 1/4 |  *  /  *                      Country    Change      Model  Happened |
|      1/4     Same      4x           Country E  25% to 10%   ...    ...     |
|           What the model said       Show all N                             |
+----------------------------------------------------------------------------+
```

On a phone each row stacks: name, policy and year, chart, verdict. Keep the axis labels; an early version hid them and could not be read.

| Part | Rule | From |
|---|---|---|
| Heading | Asks the question and answers it with a count | Our World in Data on UN projections |
| One row per test | A dot and a line for the model, a solid dot for what happened, an upright line for "no change" | The forest plot in [Cochrane's handbook](https://www.cochrane.org/authors/handbooks-and-manuals/handbook/current/chapter-10), section 10.2 |
| Doubling axis | ¼, Half, No change, Double, 4 times. Halving and doubling are then equally far from the middle, which is how `MODEL.md` scores them | [Gapminder](https://www.gapminder.org/tools/)'s income axis doubles at each step |
| Off the chart | A small arrow at the edge, with the number | |
| Normal ups and downs | A Sacking band around "No change", with thin edges: how far similar countries move when nothing changes | The placebo test in [Abadie, Diamond and Hainmueller, 2007](https://www.nber.org/system/files/working_papers/t0335/revisions/t0335.rev0.pdf), Figure 4 |
| Number beside the dot | On the side away from "No change", so it never crosses that line | Tested |
| The case already seen | Rwanda, in its own group, with the reason | Carbon Brief marks which years a model had already seen |
| What the model said against what happened | Same scale both ways. The slanted line is "exactly right", the flat line is "nothing happened" | [Manifold](https://manifold.markets/calibration)'s calibration chart, which explains in plain words how to read it. Economists plot the same thing: [Adão, Costinot and Donaldson, 2023](https://economics.mit.edu/sites/default/files/2023-05/Testing052928.pdf), Figure 6 (PDF page 37) |
| Grey dots | Changes too small to tell from normal ups and downs | Same placebo test |
| All the numbers | Model, range, what happened, the first year on its own, miss. Fit figures at the foot, with skill explained: 0 is no better than guessing nothing, 1 is perfect. CSV | [Kehoe, 2003](https://users.econ.umn.edu/~tkehoe/papers/NAFTAevaluation.pdf), Tables 1 and 6 (PDF pages 34 and 39) |
| Tests that could not be scored | Listed, with the reason | `MODEL.md`, section 10.1 |
| Rules first | "The tests and the numbers were fixed before the model was run", with a link to the commit | |

**Verdicts come from one function, not from a writer:** `verdict()` in `src/data/scorecard.ts`, by the rule in `MODEL.md` section 10.4, point 7. "Can't tell. The change was no bigger than normal." comes first, so expect it often.

Do not write that 9 in 10 should land in the range. The range leaves out everything else that moves trade, so expect fewer.

**Beside every score, what a perfect model would get** (`MODEL.md` section 10.4, point 6). Draw it the same way each time: the score as a solid dot on a line that shows where 90% of perfect models would land. Under it: "Trade moves for many reasons, so even a model that was exactly right would score close to 0. A score inside the line can't be told apart from a perfect one." Say in the heading's second line that these tests are weak, and that this was known before they were run.

**The heading must not brag.** With this many "Can't tell" rows, lead with what the tests can show: "N of N changes were too small to judge. Of the other N, the model was in range for N."

**Two groups, and why.** Over the changes from laws and news: "The person who sorted these had already seen how imports moved." Over the changes on record: "A program picked these from tariffs alone, so they count for more."

**Opening a row** shows the sources for the policy, the bales before and after, and a chart headed "Was it the tariff?": similar countries as thin grey lines, this one in bold, and a dashed upright line where the policy starts. That is the format of Abadie's Figure 4, which economists will recognize.

## 1.10 The Rwanda story

```
Desktop                                        Phone
+------------------+----------------------+    +----------------------+
|                  |  RWANDA              |    | RWANDA               | stays
| Clothes shipped  |  2015  35,910 t      |    | (####|#####|####)    | at the
| from China did   |  (   |    |#####| ) |    | (###|###)            | top,
| not fall ...     |  2017  17,579 t      |    | __ __###_##_         | 316 px
|                  |  ( |#######| )       |    +======================+
| (next step)      |  __ ___####_###__    |    | Clothes shipped from |
|                  |                      |    | China did not fall.. |
+------------------+----------------------+    +----------------------+
  400 px, scrolls     stays in view               scrolls underneath
```

One sentence per step, on top of one picture that changes. All tonnes here are Rwanda's own reports (`public/data/rwanda.json`), because BACI misses most of what Rwanda sends on. The picture is two bales, "Came in" and "Went out again", over a strip of the years 2010 to 2022.

1. In 2015 Rwanda brought in 37,384 tonnes of used clothes, about 3 kilos for every person.
2. On July 1, 2016 it raised the duty from $0.20 to $2.50 a kilo. A kilo of bales cost about 90 cents. *(The old rule was 35% or $0.20, whichever was higher. Shoes went to $5.00.)*
3. In 2017 it brought in 18,024 tonnes, half as much.
4. But 17,400 tonnes went out again, eleven times as much as in 2015, and nearly nine tenths of that to DR Congo. *(The second bale grows to almost the size of the first.)* Goods passing through don't pay the duty.
5. So almost nothing stayed. Rwanda's customs counted 28,900 tonnes of used clothes cleared in 2015 and 700 in 2017.
6. The same tariff cut imports by 27%, or cut what stayed by 99%. It depends on what you count. *(2017 to 2019 against 2013 to 2015. Both rows on one doubling axis, as on the scorecard.)*
7. In July 2018 the US ended duty-free entry for clothes made in Rwanda, about $1.5 million a year. Rwanda kept its duty, and it still has it.
8. Was it the tariff? *(Similar countries in grey, from Rwanda's rows in `scorecard.json`.)*
9. What the model says, with its range, from the same rows. Then a button that opens the lab on "Kenya does what Rwanda did".

Under the story, "What nobody knows", as a short list: how much was smuggled, how much already went to DR Congo unrecorded before 2016, why what stayed was back at 14,000 tonnes in 2022, and what it did for Rwanda's own clothing makers. Say that Rwanda's figures for 2023 and 2024 disagree with its partners' and are left out.

- The page scrolls normally. Nothing takes over the wheel or the finger.
- Draw the bale rather than show a photo. The Flickr photos above are licensed for non-commercial use, and the two from the IMF cannot be altered.

**From:** [ABC's Ghana report](https://www.abc.net.au/news/2021-08-12/fast-fashion-turning-parts-ghana-into-toxic-landfill/100358702) uses one short sentence per step and works the same on a phone. [The Pudding's pockets story](https://pudding.cool/2018/08/pockets/) keeps one drawing on screen and takes its look from the jeans themselves.

## 1.11 Method

One 640 px column. At the top: when the data and model last changed, what changed, and downloads for the data and code. Then the model in words, the equations, the table of six numbers with ranges and a plain label on each guess, the limits, and the sources.

**From:** Budget Lab puts dated changes first and downloads under the title. PolicyEngine lists every figure its model is matched to, with the source.

## 1.12 Links

```
/?place=RWA&years=2015-2017
/lab?v=1&do=ban:KEN:all
/lab?v=1&do=duty:RWA:all:35p,2.50k,max&do=duty:UGA:CHN:50p&buyers=1.4
```

- Only what differs from the start goes in the link.
- `do` appears once for each change, in order.
- `v` is the model's version. If the model has changed since, say so above the result.
- Update the address as things change. Add a step to Back only when the country changes.
- Test that a link gives back exactly the same scenario.

**From:** En-ROADS stores only the moved sliders and puts its version in the link (tested: it reopened the scenario). earth.nullschool, Our World in Data, Chatham House and Flexport keep the whole view in the address. UNCTAD's link forgets the country.

## 1.13 For everyone

- Everything on the globe is also in the menus and the table. The globe is a picture of them, never the only way.
- [Every drag has another way](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html): years have a menu, sliders have a number box, and turning the globe happens when you pick a country.
- Arrow keys move the year and the sliders. Tooltips also open on focus.
- Say results aloud with a polite live region, after the slider stops.
- Real tables with headings, so a screen reader can use them.

## 1.14 Do not do these

- A black globe, stars, a glow, moving particles that never stop
- Cards with shadows, gradients, rounded boxes, thick offset shadows
- Small text in capitals, typewriter-style labels, middle dots between facts, arrows on links
- Photos made by AI, stock photos of people
- A pop-up for a newsletter, a sign-in box, or a page telling phone users to leave
- Sorting grades (A, B, C) as scores. Only one supplier's blog was found for what they mean
- A world-wide cut-off on a picked country

---

# Part 2. The eight questions

| Question | Answer | Who does it |
|---|---|---|
| **How do hundreds of arcs stay readable?** | Don't draw hundreds. World: the largest 80 (40 on a phone), and say what share that is. Country: only its own 8. Fade the rest when one is pointed at | UNCTAD draws 40 and states the share. Chatham House draws 63 of 22,062 and says so. Arms Globe draws only the picked country's |
| **How is direction shown?** | Solid arrowheads that stop short of the country. One still picture is enough to read it | Jenny 2016; Chatham House; FlowmapBlue |
| **How is color used?** | For one thing. Here, the region that shipped it | Arms Globe and Chatham House use it only for direction |
| **How is a country picked on a phone?** | From a full-screen list with a search box. Tapping the globe opens a sheet from the bottom | Our World in Data; Chatham House; Fly Delta and Airbnb (Mobbin) |
| **How is doubt shown?** | A hollow dot on a line, plus a plain sentence. Never in the bale | ONS; Cochrane |
| **How is a scenario shared?** | A link holding only what was changed, plus the model's version | En-ROADS |
| **How do sliders and results sit together?** | Side by side. On a phone, the answer is pinned to the top while you scroll | En-ROADS; [Apple Store](https://www.apple.com/shop/buy-mac/macbook-air) keeps the price at the top |
| **What happens at 375 px?** | One column in the same order. Nothing is hidden, and nobody is turned away | UNCTAD, OEC, Our World in Data, PolicyEngine. En-ROADS and Harvard's Atlas refuse phones |

**The two studies behind the arcs**

- [Jenny and others, 2016](https://web.engr.oregonstate.edu/~zhange/images/FlowMapPaper.pdf), 215 people. Curved lines were read correctly more often than straight ones in all three tests: 79% against 67%, 90% against 70%, 77% against 30% (page 7). Arrowheads beat lines that taper: 51% against 43%, 31% against 20%, 51% against 14% (page 9). Tapering was worst for reading what comes into a place, which is what this site shows. About 9 in 10 people preferred arrows (pages 8 and 9). The same paper notes that two earlier studies of network drawings favored tapering (page 3).
- [Yang and others, 2019](https://arxiv.org/pdf/1908.02089), 12 people, 200 to 300 routes. A globe beat both flat maps: 93% right against 77% and 73%, and faster (pages 8 and 9). **This was in a headset, not on a screen**, so it is weak support for using a globe.

---

# Part 3. The references

## (a) Globes and flow maps

| Reference | Copy | Avoid |
|---|---|---|
| **[UNCTAD second-hand clothes monitor](https://unctad-ted.github.io/SHC-trade-visualization/)**. Same data, 2015 to 2024 | 40 lines, with the share stated (45.9% of value in 2024) and the cut-off shown. Plain "In brief" sentences for a country. On a phone: map on top, bottom sheet, filters with "Show map" | The world cut-off stays on after a country is picked. The panel covers where the line starts. The link keeps the year but not the country. Its code has no license, so none can be reused |
| **[Chatham House trade explorer](https://resourcetransitions.earth/data/circular-economy-trade)** | "63 of 22,062" routes stated. Scale on the map with both ends named. Pointing at one route dims the others. Full-screen pickers with search on a phone. State in the link | Two-color lines cannot also show region |
| **[Harvard Globe of Economic Complexity](http://globe.cid.harvard.edu/)** | A picked country shows only its own lines, named at the far end. A choice at the start between a tour and exploring | Black page. Broken at 375 px |
| **[Harvard Atlas](https://atlas.hks.harvard.edu/explore/geomap)** | | Asks phone users to find a wider window |
| **[OEC, used clothing](https://oec.world/en/profile/hs/used-clothing)** | The title is a question. Works at 375 px. [Map state in the link](https://oec.world/en/visualize/geomap?dataset=hs92&flow=export&product=2.6309&time=2024) | Many tiles compete for attention |
| **[earth.nullschool](https://earth.nullschool.net)** | The whole view lives in the address (tested). Controls stay out of the way | The menu covers half a phone |
| **[Kiln's Shipmap](https://www.shipmap.org/)** | Play button with a time bar. Its help page admits the gaps in its data. Same at 375 px | Dots that never stop moving |
| **[GitHub's globe](https://github.blog/engineering/engineering-principles/how-we-built-the-github-globe/)** (Dec 21, 2020) | Longer route, higher arc. A still picture fades into the live globe in 0.6 seconds. Four quality steps | Glow and halo |
| **[Google's Arms Globe](https://github.com/dataarts/armsglobe)**. Site is gone, code read | Only the picked country's lines. Arc height is 0.7 x distance. Widths use a square root with a cap | Particles run the whole time |
| **[FlowmapBlue](https://www.flowmap.blue/)** ([example](https://www.flowmap.blue/1fhX98NFv5gAkkjB2YFCm50-fplFpmWVAZby3dmm9cgQ)) | Arrows stop at the edge of the circle. The scale adapts to what is in view. Legend on the map. Small routes fade. All state in the link | |
| **[flowmap.gl](https://github.com/visgl/flowmap.gl)** (Apache 2.0) | Has a mode for change, drawing gains and losses differently (`packages/data/src/FlowmapSelectors.ts`) | |
| **[Our World in Data's globe](https://ourworldindata.org/grapher/share-of-individuals-using-the-internet)** | Light globe. Tapping a country on a phone zooms, outlines it and opens a sheet with its value and a small chart. A full-screen list with search. Stripes mean no data | |
| **Mobbin: map on top, list in a sheet** | [Fly Delta](https://mobbin.com/screens/b3970b35-1147-4906-939c-14247816953f), [Airbnb](https://mobbin.com/screens/69ae862c-b11e-4c9c-94ce-d645ca8ccc0a), [Neo Financial](https://mobbin.com/screens/10ea96a7-3eb7-45f8-9924-97441793c40b), [Chick-fil-A](https://mobbin.com/screens/1297f855-a71c-4861-a364-fdde0a26e60f) | |

## (b) Change a policy and see what happens

| Reference | Copy | Avoid |
|---|---|---|
| **[En-ROADS](https://en-roads.climateinteractive.org/scenario.html?v=26.12.0)** | Results above, sliders below, all on one screen. One huge number. Sliders start at today. Undo and reset. Short share link | Refuses phones |
| **[World Bank tariff simulator](https://www.worldbank.org/en/data/interactive/2025/12/15/trade-simulator-tariffs)** ([guide, PDF pages 41 to 44](https://documents1.worldbank.org/curated/en/099455303302627347/pdf/IDU-89d9b7f3-8392-43df-8aaf-9aa352301347.pdf)) | Countries, regions or income groups on each side. Two changes at once. CSV. Its regions match this project's | Save, then Run, before anything shows. The slider is crushed at 375 px. No range seen |
| **[OEC tariff simulator](https://oec.world/en/tariff-simulator)** | Lists who loses and who gains. Table of tariff and trade, now against simulated. Opens on a real scenario | Your own scenario costs money. No range seen |
| **[Budget Lab, top tax rates](https://budgetlab.yale.edu/research/revenue-higher-taxes-top-tool)** (Oct 8, 2026) | Switches on the left, each with a "?". "Reset to default (current law)". Data and image download on every chart. Stacks at 375 px | Its older [tax-law tool](https://budgetlab.yale.edu/research/tcja-extension-simulator) is a Power BI frame, cut off even at 1280 px |
| **[Budget Lab, state of tariffs](https://budgetlab.yale.edu/research/state-us-tariffs)** (Nov 25, 2026) | Main points first, then dated changes since the last version | |
| **[PolicyEngine calculator](https://www.policyengine.org/us/child-tax-credit-calculator)** | A plain form that works the same on a phone, with its assumptions under the button | |
| **[PolicyEngine calibration](https://www.policyengine.org/us/model/data/calibration)** | Every target listed with its value and source | Spills to 690 px on a phone |
| **[CRFB Debt Fixer](https://www.crfb.org/debtfixer)** | One number that says how far you have to go | It scrolls away, and on a phone it sits below every choice |
| **[Flexport tariff simulator](https://tariffs.flexport.com/)**, phone only | Stacked inputs, all kept in the link. A dated list of tariff changes with links to the law | |
| **[Energy Policy Simulator](https://energypolicy.solutions/simulator/us/en)**, **[OECD services trade simulator](https://sim.oecd.org/default.ashx?lang=En&ds=STRI)**, **[WITS](https://wits.worldbank.org/simulationtool.html)** | OECD writes its controls as sentences | A sign-in box greets you; 1,000 px wide on a phone; a Windows download |
| **[NN/g on sliders](https://www.nngroup.com/articles/gui-slider-controls/)** (Sep 13, 2015) | Sliders only where roughly right is fine. Offer typing | |
| **Mobbin** | [Zillow](https://mobbin.com/screens/3f26a087-7803-407c-b2b1-beb8052ecb49): value above the thumb. [Quicken](https://mobbin.com/screens/83885d0d-82e5-45f1-94b4-17cd3148065e): inputs left, chart with high, expected and low right | |

## (c) Guided stories, and being honest about a model

| Reference | Copy |
|---|---|
| **[ABC News, Ghana](https://www.abc.net.au/news/2021-08-12/fast-fashion-turning-parts-ghana-into-toxic-landfill/100358702)** (Aug 12, 2021) | Same subject. One short sentence per step over a full picture, then a normal reading column |
| **[The Pudding, pockets](https://pudding.cool/2018/08/pockets/)** (Aug 2018) | One drawing stays while steps pass. Colors and stitching come from jeans |
| **[Carbon Brief on climate models](https://www.carbonbrief.org/analysis-how-well-have-climate-models-projected-global-warming)** (Oct 5, 2017) | One chart per model, always drawn the same way. What it had already seen is split from what it had not. Says why each one missed, including misses of 20% and more |
| **[Our World in Data on UN projections](https://ourworldindata.org/population-projections)** (Jun 20, 2023) | The title asks, the next line answers. Then a table of every miss |
| **[Kehoe, 2003](https://users.econ.umn.edu/~tkehoe/papers/NAFTAevaluation.pdf)** | The table trade economists know: actual beside model, fit figures at the foot |
| **[Forecasting: Principles and Practice](https://otexts.com/fpp3/simple-methods.html)** | Always compare with a simple guess. Here that is "nothing happens" |
| **[ForecastAdvisor](https://www.forecastadvisor.com/)** | Says what "accurate" means in plain numbers |
| **[ONS on uncertainty](https://service-manual.ons.gov.uk/data-visualisation/guidance/showing-uncertainty-in-charts)** | Dots with ranges, explained in words |
| **[Gapminder](https://www.gapminder.org/tools/)** | A "Data doubts" link on the chart itself. Doubling axis. Works at 375 px |

[Parable of the Polygons](https://ncase.me/polygons/) was opened too. It is a lovely explainer, but it does not adapt to phones.

## (d) The subject's own world

| Seen | Used for |
|---|---|
| Woven sacks tied with black cord on a [handcart](https://www.flickr.com/photos/38851430@N07/52395778173) and on a [porter's head](https://www.flickr.com/photos/38851430@N07/52395272941), Accra, Sep 12, 2022 (Andrew Caballero-Reynolds for the IMF, CC BY-NC-ND) | Sacking, Offcut, Ink. Evenly spaced ties |
| Orange bale with parallel wires and black hand marks, in the ABC report (photo: Andrew Greaves) | Wires as the scale. Orange sack |
| [Face of a bound bale](https://www.flickr.com/photos/65924740@N00/16481916058), Bellingham, Washington (judy_and_ed, CC BY-NC) | Thin upright layers, the texture of the folds |
| [Jeans on a green sheet](https://www.flickr.com/photos/53132056@N00/7087206557), Zanzibar, 1990 (gumtau, CC BY-NC-SA) | Denim, Tarp |
| [T-shirts](https://gciatl.com/our-products/) at a US exporter | Plum |
| [Marking rules for cargo](https://www.tis-gdv.de/tis_e/verpack/markier/markier.htm), German insurers: the port of destination, in black, on a white label where possible | Large place names. White tags with black letters |

---

# Part 4. Limits of this research

## No proven reference found

| Decision | Closest thing | If it fails |
|---|---|---|
| Wires as the scale | Real bales, plus ordinary axis ticks. No shipped chart does this | A normal axis under a plain stacked bar |
| Hatched cloth for the model | Our World in Data's dotted projections | A dashed outline and no fill |
| Dashed arcs for trade the model adds | flowmap.gl's mode for change, which uses two colors | The list alone, without the globe |

## Tested

| What | Result |
|---|---|
| Bale for Rwanda, Kenya, Burundi, the United States and the world | Reads well for all five |
| World routes at about 620 px | 80 clear, 200 a tangle over Europe |
| World routes at 343 px | 25 clean, 40 fine, 80 crowded |
| Tapered lines against arrowheads | Tapered lines lost their destination |
| Model arcs dashed or hollow | Dashed. Hollow ones looked like a different kind of line and lost their thickness |
| Lab, for a tariff and a ban | Works at both widths. The pinned answer stays at the top. No sideways scrolling |
| Scorecard with 5 rows and 34 dots | Works at both widths. Results were made up, for layout only |
| Story, 5 steps | Works at both widths. The picture takes 316 of 812 px on a phone |
| Share of 2024 tonnes in the largest 25, 40, 60, 80, 120 and 200 routes | 30, 39, 48, 55, 64 and 75% |

**Not tested:** the real WebGL globe, real model results, tablets, the bottom sheet, dragging the year strip, and anything with real users.

## Could not be opened

- News graphics: the New York Times and Bloomberg (403), Reuters (401), the Financial Times trade game (404). Nothing here relies on them.
- The WTO's tariff data site, Kiel's trade model page, UNECE's rule on shipping marks and trade.gov's page on marking. The four-line shipping mark format is **not confirmed**, so the site should not claim to follow one.
- unctad.org, Metaculus and Flexport on desktop showed a check for bots. Those were left alone.
- FiveThirtyEight's page on its own accuracy now goes to ABC News.
- metrocosm.com, once known for trade maps, now leads to spam. Do not link to it.

## Still open

Rwanda's records collapse in 2023 and 2024, from 58 suppliers to about 20. Is that real, or late reporting? No sentence on the site should use those years until someone checks.
