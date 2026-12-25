// How Bale works, in plain words. docs/MODEL.md has every rule. This page only shortens it.
import { useEffect, useState, type ReactNode } from "react";
import cleaning from "../../../data/cleaning-report.csv?raw";
import epsilon from "../../../data/epsilon.csv?raw";
import { NUMBERS } from "../../model/draws.ts";
import { against, changeFrom } from "../changes.ts";
import { dataAddress, loadAtlas } from "../data.ts";
import { bare, percent } from "../numbers.ts";
import { arrive } from "../parts/keep.ts";
import { Doubling, DoublingAxis } from "../parts/Doubling.tsx";
import { fileOnGitHub, REPOSITORY } from "../repository.ts";
import { BUYERS } from "./lab/form.ts";
import { Equation, Letter, Route, Sum } from "./method/maths.tsx";
import { apart, cameLate, estimated, knownBefore, largestOdd, nextToUnctad, notCaught, offTheList, repaired, tested } from "./method/words.ts";
import { loadCard, loadRwanda, useLoaded } from "./scorecard/files.ts";
import { INTO_RWANDA, MAP, TONNES } from "./unctad.ts";
import "./method/page.css";

/** The parts of the page, in order. The list beside the text links to them. */
const PARTS = {
  made: "Who made it",
  model: "How the model works",
  numbers: "Six numbers it can’t be sure of",
  data: "Where the data come from",
  tests: "How it was tested",
  limits: "What it leaves out",
  rules: "Rules this site follows",
  others: "Others who work on this",
  licenses: "Licenses",
};
const Part = ({ id }: { id: keyof typeof PARTS }) => (
  <h2 id={id} ref={arrive}>
    {PARTS[id]}
  </h2>
);
/** On a wide screen the list stays in view, and marks the part that is being read. */
function Contents() {
  const [now, setNow] = useState<string>();
  useEffect(() => {
    const ids = Object.keys(PARTS);
    const look = () => {
      const atEnd = scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
      setNow(atEnd ? ids.at(-1) : ids.findLast((id) => document.getElementById(id)!.getBoundingClientRect().top < innerHeight / 3));
    };
    look();
    addEventListener("scroll", look, { passive: true });
    return () => removeEventListener("scroll", look);
  }, []);
  return (
    <nav className="contents" aria-labelledby="contents">
      <div>
        <p id="contents">On this page</p>
        <ul>
          {Object.entries(PARTS).map(([id, name]) => (
            <li key={id}>
              <a href={`#${id}`} aria-current={id === now ? "location" : undefined}>
                {name}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
const Source = ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>;

const share = (x: number) => (x < 0.1 ? `${+(x * 100).toFixed(1)}%` : percent(x));

/** `term` is what an economist calls it, with its letter if the equations above have one. */
type Unsure = { key: keyof typeof NUMBERS; name: string; term: ReactNode; from: ReactNode; show?: (x: number) => string };
/** Section 9 of MODEL.md. The numbers themselves come from the model. */
const ROWS: Unsure[] = [
  {
    key: "epsilon",
    name: "How fast buyers give up used clothes when they get dearer",
    term: (
      <>
        Elasticity of demand, <Letter>ε</Letter>
      </>
    ),
    from: (
      <>
        A guess. Two published estimates came out near the middle, and were found after it was set. They are weak support, because their method pulls
        countries that buy a lot toward 1. They are by{" "}
        <Source to="https://datacatalogfiles.worldbank.org/ddh-published/0039585/1/DR0049179/elasticities.zip">Kee, Nicita and Olarreaga (a ZIP file)</Source> and{" "}
        <Source to="https://wiiw.ac.at/wiiw-import-demand-elasticities-ds-3.html">Ghodsi, Grübler and Stehrer</Source>.
      </>
    ),
  },
  {
    key: "sigma",
    name: "How easily buyers swap one country’s clothes for another’s",
    term: (
      <>
        Elasticity of substitution, <Letter>σ</Letter>
      </>
    ),
    from: (
      <>
        Three estimates for this product, one by <Source to="https://sites.google.com/view/product-level-trade-elasticity">Fontagné, Guimbard and Orefice</Source> and two by{" "}
        <Source to="http://www.columbia.edu/~dew35/TradeElasticities/TradeElasticities.html">Broda and Weinstein</Source>. A fourth, by{" "}
        <Source to="https://www.unescap.org/resources/new-global-estimates-import-demand-elasticities-technical-note">UN ESCAP</Source>, was found after the range was set. It is higher.
      </>
    ),
  },
  {
    key: "eta",
    name: "How much less is sent when the price falls",
    term: (
      <>
        Elasticity of export supply, <Letter>η</Letter>
      </>
    ),
    from: (
      <>
        A guess, from what happened in Britain when <Source to="https://www.letsrecycle.com/news/wrap-finds-textiles-export-value-remains-high/">prices</Source> fell and{" "}
        <Source to="https://www.letsrecycle.com/news/falling-export-demand-sees-textile-collections-drop/">collections</Source> hardly did.
      </>
    ),
  },
  {
    key: "choke",
    name: "New clothes cost this many times as much as used ones",
    term: "Choke price",
    from: (
      <>
        Prices of new and used imports in Tanzania, in <Source to="https://mpra.ub.uni-muenchen.de/82175/1/MPRA_paper_82175.pdf">Calabrese, Balchin and Mendez-Parra</Source>, 2017, table&nbsp;5.
      </>
    ),
  },
  { key: "freight", name: "How much shipping adds to the price", term: "Freight and insurance", from: "A guess.", show: share },
  {
    key: "newPerUsed",
    name: "New clothes bought for each used one given up",
    term: "Replacement rate",
    from: (
      <>
        Surveys of shoppers in Angola, Malawi and Mozambique, in <Source to="https://backend.orbit.dtu.dk/ws/files/178411162/Thesis_online_version_Nynne_N_rup.pdf">Nørup’s thesis</Source>, 2019.
      </>
    ),
    show: (x) => x.toFixed(2),
  },
];
/** The ranges drawn beside the numbers are measured from the middle, so that six different things share one scale. */
const TICKS = [
  { at: -2, name: "¼" },
  { at: 0, name: "Middle" },
  { at: 2, name: "4 times" },
];
const drawn = ({ middle, low, high }: (typeof NUMBERS)[keyof typeof NUMBERS]) => ({ value: 0, low: Math.log(low / middle), high: Math.log(high / middle), text: "" });

/** Rwanda's own two numbers for the same thing. */
const loadOwn = async () => {
  const { years, imports } = await loadRwanda();
  return [2015, 2017].map((year) => imports[years.indexOf(year)]!) as [number, number];
};

export default function MethodPage() {
  const { got: card } = useLoaded(loadCard);
  const { got: atlas } = useLoaded(loadAtlas);
  const { got: own } = useLoaded(loadOwn);
  return (
    <article className="frame reading">
      <h1 className="heading">Method</h1>
      <p className="lead">
        Bale is a model of one product. If a country taxes or bans used clothes, how much will it buy a few years later, what will it pay, and where will the clothes go instead?
      </p>
      <p className="note">Trade data: BACI version 202601. Model: version 1, December 2026.</p>
      <ul className="files">
        {REPOSITORY && (
          <>
            <li>
              <a href={fileOnGitHub("docs/MODEL.md")}>Every rule of the model</a>
            </li>
            <li>
              <a href={REPOSITORY}>The code</a>
            </li>
          </>
        )}
        <li>
          <a href={dataAddress("scorecard.csv")}>The scores (CSV)</a>
        </li>
        <li>
          <a href={dataAddress("duties.json")}>Tariffs by country (JSON)</a>
        </li>
      </ul>
      <Contents />

      <Part id="made" />
      <p>
        Bale is Kerim Lahmar’s project. Kerim chose the question, which comes from research on donated clothes and Rwanda’s tariff, and{" "}
        <a href="../#film">explains it in a film</a>. Claude, an AI model made by Anthropic, wrote the code, the model and these pages. Its reviewers were AI too, so no human
        economist has checked Bale yet.
        {REPOSITORY && (
          <>
            {" "}
            If you find a mistake, please <a href={`${REPOSITORY}/issues`}>report it</a>.
          </>
        )}
      </p>

      <Part id="model" />
      <ol>
        <li>It starts from real trade: who shipped how much to whom, on average, from 2021 to 2023.</li>
        <li>A tariff makes clothes dearer. Buyers switch to suppliers that pay less, and buy less in total.</li>
        <li>Suppliers who lose buyers lower their prices. Some of their clothes go to other countries, and some are never shipped.</li>
        <li>The model looks for the prices at which every country sells exactly what it sends. Those prices are its answer.</li>
      </ol>
      <p>
        This is a version of <Source to="http://www.i4ide.org/content/wpaper/dp20090803.zip">GSIM (a ZIP file)</Source>, a method by Francois and Hall that trade
        economists use for one product at a time. Theirs only fits small changes. This one also takes large ones, and gives the same answers as theirs when a
        change is small. A ban works like a price so high that people buy new clothes instead. A tariff that high counts as a ban too.
      </p>

      <h3>The equations</h3>
      <p>
        Clothes go from country <Letter>i</Letter> to country <Letter>j</Letter>. <Letter>P</Letter>, <Letter>p</Letter> and <Letter>M</Letter> are new values divided by old ones, so 1
        means no change. <Letter>P</Letter> is what buyers pay, <Letter>p</Letter> is the price at the port the clothes leave from, and <Letter>M</Letter> is the
        tonnes. <Letter>X</Letter> is the trade the model starts from, in dollars. <Letter>w</Letter> is a supplier’s share of what a country spends, and <Letter>T</Letter> is 1 plus the
        tariff, as a share of the price. <Letter>σ</Letter>, <Letter>ε</Letter> and <Letter>η</Letter> are three of the six numbers in the next part.
      </p>
      <dl className="equations">
        <Equation says="The price on one route">
          <Route of="P" />
          <mo>=</mo>
          <msub>
            <mi>p</mi>
            <mi>i</mi>
          </msub>
          <mo>×</mo>
          <mfrac>
            <Route of="T" power={<mtext>new</mtext>} />
            <Route of="T" power={<mtext>old</mtext>} />
          </mfrac>
        </Equation>
        <Equation says="The price for a whole country">
          <msub>
            <mi>P</mi>
            <mi>j</mi>
          </msub>
          <mo>=</mo>
          <msup>
            <mrow>
              <mo>(</mo>
              <Sum over="i" />
              <Route of="w" />
              <Route
                of="P"
                power={
                  <>
                    <mn>1</mn>
                    <mo>−</mo>
                    <mi>σ</mi>
                  </>
                }
              />
              <mo>)</mo>
            </mrow>
            <mrow>
              <mn>1</mn>
              <mo>/</mo>
              <mo>(</mo>
              <mn>1</mn>
              <mo>−</mo>
              <mi>σ</mi>
              <mo>)</mo>
            </mrow>
          </msup>
        </Equation>
        <Equation says="The tonnes on one route">
          <Route of="M" />
          <mo>=</mo>
          <Route
            of="P"
            power={
              <>
                <mo>−</mo>
                <mi>σ</mi>
              </>
            }
          />
          <mo>×</mo>
          <msubsup>
            <mi>P</mi>
            <mi>j</mi>
            <mrow>
              <mi>σ</mi>
              <mo>−</mo>
              <mi>ε</mi>
            </mrow>
          </msubsup>
        </Equation>
        <Equation says="What the world buys from a country is what it sends">
          <mfrac>
            <mrow>
              <Sum over="j" />
              <Route of="X" />
              <Route of="M" />
            </mrow>
            <mrow>
              <Sum over="j" />
              <Route of="X" />
            </mrow>
          </mfrac>
          <mo>=</mo>
          <msubsup>
            <mi>p</mi>
            <mi>i</mi>
            <mi>η</mi>
          </msubsup>
        </Equation>
      </dl>

      <Part id="numbers" />
      <p>
        The main answer uses the middle values. The range beside it comes from running the model 400 times, with all six drawn at random. Under a tariff the first one matters far
        more than the others, so the <a href="../lab/">policy lab</a> has a slider for it.
      </p>
      <table className="table six">
        <caption className="unseen">The model’s six numbers, their ranges and where they come from</caption>
        <thead>
          <tr>
            <th scope="col">What it is</th>
            <th scope="col" className="number">
              Middle
            </th>
            <th scope="col" className="number">
              Range
            </th>
            <th scope="col" className="six-drawn">
              <span className="unseen">The range, next to the middle</span>
              <DoublingAxis ticks={TICKS} />
            </th>
          </tr>
        </thead>
        {ROWS.map(({ key, name, term, from, show = (x) => x.toFixed(1) }) => (
          <tbody key={key}>
            <tr>
              <th scope="row">
                {name} <span className="term">{term}</span>
              </th>
              <td className="number">{show(NUMBERS[key].middle)}</td>
              <td className="number">
                {show(NUMBERS[key].low)} to {show(NUMBERS[key].high)}
              </td>
              <td className="six-drawn">
                <Doubling
                  model={drawn(NUMBERS[key])}
                  label={`From ${(NUMBERS[key].low / NUMBERS[key].middle).toFixed(1)} to ${(NUMBERS[key].high / NUMBERS[key].middle).toFixed(1)} times the middle`}
                />
              </td>
            </tr>
            <tr>
              <td colSpan={4} className="six-from">
                {from}
              </td>
            </tr>
          </tbody>
        ))}
      </table>
      <p className="note">
        Nine in ten draws of a number fall inside its range. If the first comes out higher than the second, both are drawn again, because other countries’ used clothes are a closer
        swap than new ones. In practice that keeps the first between about {BUYERS.low} and {BUYERS.high}.
      </p>

      <Part id="data" />
      <p>
        <b>Trade.</b> <Source to="https://www.cepii.fr/CEPII/en/bdd_modele/bdd_modele_item.asp?id=37">BACI</Source>, from the French research center
        CEPII. It compares what exporters and importers told the United Nations and settles on one figure. Customs code 6309 covers worn clothes, and
        also used shoes, blankets and household linen, with no way to split them.
      </p>
      <p>
        <b>Two lists that differ.</b> Every shipment should be on the seller’s list and on the buyer’s. {atlas && `The seller’s own list has less than half of BACI’s figure, or nothing, for ${offTheList(atlas.yearly, "seller")}. The buyer’s has less than half for ${offTheList(atlas.yearly, "buyer")}. And for ${offTheList(atlas.yearly, "silent")} one of the two sent no report, or one that lacks this side of its trade.`}{" "}
        Neither has to be wrong: <Source to="https://unstats.un.org/unsd/trade/eg-imts/IMTS%202010%20(English).pdf">the United Nations asks</Source> buyers for the country that goods
        first came from, and sellers for the last place they know of. So clothes “from China” may have come by way of another country. And what is brought in past a ban
        may never reach the buyer’s list: Nigeria’s has almost nothing.
      </p>
      <p>
        <b>Weights.</b> Some are impossible. In 2016 Switzerland is down as sending Mozambique 2.4 million tonnes for $2.6 million. Those are replaced, using
        the usual price per kilo on that route. Others are only odd, and most of those turn out to be real. For the big ones, the reports of both customs
        offices were {REPOSITORY ? <a href={fileOnGitHub("data/weights-checked.csv")}>looked up</a> : "looked up"}, and an odd weight stays only when
        somebody weighed the clothes and everybody who did is behind it. In all, this touches {repaired(cleaning)} of the dollars. The dollars never change.{" "}
        “Odd” means that a kilo cost more than 4 times what is usual on that route, or less than a quarter of it. A weight that is off by less is not looked up, so some that are
        wrong are still here.
        {atlas && ` ${notCaught(atlas.yearly)}`}
      </p>
      <p>
        <b>Tariffs.</b> The World Bank’s <Source to="https://wits.worldbank.org/">WITS</Source> for general rates and trade deals. It leaves out charges per kilo and
        many extra duties, so the laws of the largest buyers were looked up too.{" "}
        {REPOSITORY && <a href={fileOnGitHub("docs/research/tariffs-today.md")}>What they said</a>}
      </p>
      <p>
        <b>Rwanda.</b> The <a href="../rwanda/">story of its tariff</a> uses Rwanda’s own reports to the United Nations. BACI leaves out most of what Rwanda sends on to DR Congo,
        and most of what it bought in 2023 and 2024.
      </p>

      <Part id="tests" />
      <p>
        <b>Against real policy changes.</b> The list of tests, the rules for scoring and the six numbers were all fixed before the model was run on any of them.{" "}
        {knownBefore(card?.rows)} {tested(card?.rows)}{" "}
        <a href="../scorecard/">The scorecard</a> shows every result, good or bad.
      </p>
      <p>
        <b>Against the data.</b> The first of the six numbers was also estimated here from trade and tariffs alone. {estimated(epsilon)} That settles nothing, so the guess stays a guess.
      </p>
      <p>
        <b>Against itself.</b> The model was written twice, in two programming languages. The second version was first written from the rules alone, without a look at the first. Rules
        that changed later were added to both by someone who had seen both, so there they check each other less. The two give the same answers.
      </p>

      <Part id="limits" />
      <ul>
        <li>
          <b>What it starts from.</b> The model takes the records of 2021 to 2023 as they are, even where a country’s own customs counted far less, like Nigeria’s in all three years and
          Angola’s in 2022. Where that is too high, so is what the country buys after a change. The policy lab says so.
        </li>
        <li>
          <b>Smuggling.</b> A high tariff rewards hiding bales or sending them through a neighbor. Records show only what was declared.
        </li>
        <li>
          <b>Places that resell.</b> The United Arab Emirates, Pakistan and others buy, sort and sell on. The model treats what they buy as worn there.
        </li>
        <li>
          <b>Changes larger than any test.</b> The policy lab answers for those too. There the answer is mostly the guess about how fast buyers walk away.
        </li>
        <li>
          <b>Better bales.</b> A tariff of $2.50 a kilo is a small part of the price of good clothes and a large part of the price of cheap ones, so traders may send better ones. The model
          keeps the price per kilo of every route as it was.
        </li>
        <li>
          <b>Small taxes on all imports.</b> Many countries also charge a few percent on nearly everything, for a railway or an inspection. Those stay when a tariff changes, so the
          policy lab leaves them out. With them, its answers would move by about one point at most.
        </li>
        <li>
          <b>Bans on paper.</b> Some countries ban used clothes, yet others report selling to them. The model takes that trade as it is.
        </li>
        <li>
          <b>Everything but trade.</b> Factories, market traders, jobs, waste and the reply of other countries are not in it. It can’t say whether a tariff
          is a good idea.
        </li>
        <li>
          <b>Time.</b> Its answers are for a few years after a change, not for next month.
        </li>
      </ul>

      <Part id="rules" />
      <ul>
        <li>
          <b>2024 is “not final”.</b> CEPII says the latest year is often incomplete, so the model does not use it.
        </li>
        <li>
          <b>“Incomplete”</b> marks years for which BACI leaves out most of a trade. That is what Rwanda bought in 2023 and 2024 and what it has shipped since 2015, next to its own
          reports, and what the United States shipped to Pakistan in 2024.
        </li>
        <li>
          <b>“No report from a country itself”</b> is said for years in which the United Nations had no figures from it when BACI was put together. BACI then has only what its partners
          reported, and some trade may be missing.
          {atlas && ` That is so for ${atlas.countries.filter((c) => c.unreported?.length).length} of the ${atlas.countries.length} places in at least one year. ${cameLate(atlas)}`}
        </li>
        <li>
          <b>“Lacks this part of its trade”</b> is said of a report that has only the other side of a country’s trade, or none of the goods that customs group with used clothes, such as
          blankets and curtains. Iraq’s reports for 2010 to 2016 have none of those goods among what it shipped, and for most of those years nothing at all that it bought. Where a report has such goods and no used clothes,
          the page says that customs counted none.
        </li>
        <li>
          <b>“The rest is only what the buyer wrote down”</b>, or the seller, is said when the other side sent a report too, and its list has less than half of BACI’s dollars for that
          route, or nothing. The globe and the policy lab say it of a partner with a tenth or more of what a country bought or shipped, and of a country’s own list, several countries
          or the world when a tenth or more of the trade is like that. For several countries and the world, trade that one side sent no report about counts too. It does not say which
          of the two lists is right. For a few routes no list has half of it now, and then the page says that. BACI may have used a list that has been corrected since.
        </li>
        <li>
          <b>What a country’s “own customs counted”</b> is said when that is less than half of the total here, or more than twice as much.{atlas && ` That is so for ${apart(atlas)}.`} A
          report with an impossible price per kilo is left out. Those years are marked “disputed”, or “weight disputed” when only the tonnes are that far apart, and the dollars are
          not.
        </li>
        <li>
          <b>“Partly estimated”</b> means that at least a quarter of a country’s weight that year is an estimate from the price, by the rule for weights above.
        </li>
        <li>
          <b>“Possibly a mistake”</b> marks a total more than three times as large as the year before’s and the year after’s, or less than a third of both. A rule finds these years, and
          nobody has looked into each of them. {atlas && largestOdd(atlas)}
        </li>
        <li>
          <b>Hollow columns</b> on the globe page are the years marked “not final”, “incomplete”, “disputed”, “weight disputed”, “partly estimated” or “possibly a mistake”. Years without
          a report from the country itself, or that rest on one side’s word, are not hollow for that alone.
        </li>
        <li>
          <b>“Also resells”</b> marks a place that buys and ships at least 1% of the world’s tonnes, and buys at least a third as much as it ships.
        </li>
      </ul>

      <Part id="others" />
      <p>
        UNCTAD, the United Nations’ trade body, has <Source to={MAP.url}>a map of the same trade</Source> from 2015 on. It also starts from BACI, and adjusts figures that look odd,
        so its numbers can be far from these. {atlas && nextToUnctad(atlas.yearly)} The policy lab starts from Bale’s tonnes, so its answers in tonnes differ from that map as much. We
        added up <Source to={TONNES.url}>the tonnes behind the map (a JSON file)</Source>.
      </p>
      <p>
        For Rwanda it changes the story. By that map it bought {bare(INTO_RWANDA[2015], "tonnes")} tonnes in 2015 and {bare(INTO_RWANDA[2017], "tonnes")} in 2017,{" "}
        {against(changeFrom(INTO_RWANDA[2015], INTO_RWANDA[2017])).much}
        {own && `. By Rwanda’s own reports it was ${against(changeFrom(...own)).much}`}. The Rwanda page says <a href="../rwanda/#records">why it uses those</a>.
      </p>
      <p>
        The <Source to="https://oec.world/en/blog/oec-tariff-simulator">OEC</Source> has a tariff simulator for wider groups of goods. Bale adds the years back to 1995, a model for
        this one product, and a public record of where it was wrong. What economists have found about Rwanda’s tariff is on <a href="../rwanda/#found">the Rwanda page</a>.
      </p>

      <Part id="licenses" />
      <p>
        BACI is published under the{" "}
        <Source to="https://www.etalab.gouv.fr/wp-content/uploads/2018/11/open-licence.pdf">Etalab 2.0</Source> license, and World Bank data under{" "}
        <Source to="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</Source>. The map is Natural Earth, which is in the public domain. The code is
        under the MIT license.
      </p>
    </article>
  );
}
