// How it works, in plain words. docs/MODEL.md has every rule. This page only shortens it.
import type { ReactNode } from "react";
import { NUMBERS } from "../../model/draws.ts";
import { dataAddress } from "../data.ts";
import { percent } from "../numbers.ts";
import { fileOnGitHub, REPOSITORY } from "../repository.ts";
import "./method/page.css";

const share = (x: number) => (x < 0.1 ? `${+(x * 100).toFixed(1)}%` : percent(x));

/** Section 9 of MODEL.md. The numbers themselves come from the model. */
const ROWS: { key: keyof typeof NUMBERS; letter: string; name: string; term: string; from: string; show?: (x: number) => string }[] = [
  {
    key: "epsilon",
    letter: "ε",
    name: "How fast buyers give up used clothes when they get dearer",
    term: "Elasticity of demand",
    from: "A guess. Two published estimates, found after it was set, fit the middle.",
  },
  {
    key: "sigma",
    letter: "σ",
    name: "How easily buyers swap one country’s clothes for another’s",
    term: "Elasticity of substitution",
    from: "Three published estimates for this product.",
  },
  {
    key: "eta",
    letter: "η",
    name: "How much less is sent when the price falls",
    term: "Elasticity of export supply",
    from: "A guess, from British prices and collections.",
  },
  {
    key: "choke",
    letter: "C",
    name: "How many times as much new clothes cost",
    term: "Choke price",
    from: "Prices of new and used imports in Tanzania.",
  },
  { key: "freight", letter: "f", name: "Freight, as a share of the price", term: "", from: "A guess.", show: share },
  {
    key: "newPerUsed",
    letter: "D",
    name: "New clothes bought for each used one given up",
    term: "",
    from: "Shopper surveys in Angola, Malawi and Mozambique.",
    show: (x) => x.toFixed(2),
  },
];

const Equation = ({ says, children }: { says: string; children: ReactNode }) => (
  <div className="equation">
    <dt>{says}</dt>
    <dd>{children}</dd>
  </div>
);
const Source = ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>;

export default function MethodPage() {
  return (
    <article className="frame reading">
      <h1 className="heading">How it works</h1>
      <p className="lead">
        Bale is a model of one product. It answers one question: if a country taxes or bans used clothes, how much will it buy a few years
        later, what will it pay, and where will the clothes go instead?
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

      <h2>How the model works</h2>
      <ol>
        <li>It starts from real trade: who shipped how much to whom, on average, from 2021 to 2023.</li>
        <li>A tariff makes clothes dearer. Buyers switch to suppliers that pay less, and buy less in total.</li>
        <li>Suppliers who lose buyers lower their prices. Some of their clothes go to other countries, and some are never shipped.</li>
        <li>The model looks for the prices at which every country sells exactly what it sends. Those prices are its answer.</li>
      </ol>
      <p>
        This is <Source to="http://www.i4ide.org/content/wpaper/dp20090803.zip">GSIM (a ZIP file)</Source>, a method by Francois and Hall that trade
        economists use for one product at a time. A ban works like a price so high that people buy new clothes instead. A tariff that high counts as a ban too.
      </p>

      <h3>The equations</h3>
      <p>
        Each letter is a new value divided by the old one, so 1 means no change. Clothes go from country <var>i</var> to country <var>j</var>.
        <var> X</var> is the trade the model starts from, <var>w</var> is a supplier’s share of what a country spends, and <var>T</var> is 1 plus the
        tariff.
      </p>
      <dl className="equations">
        <Equation says="The price on one route">
          <var>P</var>
          <sub>ij</sub> = <var>p</var>
          <sub>i</sub> × <var>T</var>
          <sub>new</sub> / <var>T</var>
          <sub>old</sub>
        </Equation>
        <Equation says="The price for a whole country">
          <var>P</var>
          <sub>j</sub> = ( Σ<sub>i</sub> <var>w</var>
          <sub>ij</sub> <var>P</var>
          <sub>ij</sub>
          <sup>1−σ</sup> )<sup>1/(1−σ)</sup>
        </Equation>
        <Equation says="The tonnes on one route">
          <var>M</var>
          <sub>ij</sub> = <var>P</var>
          <sub>ij</sub>
          <sup>−σ</sup> × <var>P</var>
          <sub>j</sub>
          <sup>σ−ε</sup>
        </Equation>
        <Equation says="What the world buys from a country is what it sends">
          Σ<sub>j</sub> <var>X</var>
          <sub>ij</sub> <var>M</var>
          <sub>ij</sub> / Σ<sub>j</sub> <var>X</var>
          <sub>ij</sub> = <var>p</var>
          <sub>i</sub>
          <sup>η</sup>
        </Equation>
      </dl>

      <h2>Six numbers it can’t be sure of</h2>
      <p>
        The main answer uses the middle values. The range beside it comes from running the model 400 times, with all six drawn at random. The first one
        matters most and is known least.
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
            <th scope="col">Where it comes from</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map(({ key, letter, name, term, from, show = (x) => x.toFixed(1) }) => (
            <tr key={key}>
              <th scope="row">
                {name} <span className="term">{term ? `${term}, ${letter}` : letter}</span>
              </th>
              <td className="number">{show(NUMBERS[key].middle)}</td>
              <td className="number">
                {show(NUMBERS[key].low)} to {show(NUMBERS[key].high)}
              </td>
              <td>{from}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Where the data come from</h2>
      <p>
        <b>Trade.</b> <Source to="https://www.cepii.fr/CEPII/en/bdd_modele/bdd_modele_item.asp?id=37">BACI</Source>, from the French research center
        CEPII. It compares what exporters and importers told the United Nations and settles on one figure. Customs code 6309 covers worn clothes, and
        also used shoes, blankets and household linen, with no way to split them.
      </p>
      <p>
        <b>Weights.</b> Some are impossible. In 2016 Switzerland is down as sending Mozambique 2.4 million tonnes for $2.6 million. One rule finds
        weights like that and replaces them, using the usual price per kilo on that route. It touches 7% of the dollars. The dollars never change.
      </p>
      <p>
        <b>Tariffs.</b> The World Bank’s <Source to="https://wits.worldbank.org/">WITS</Source> for general rates and trade deals, and laws and tariff
        lists for duties charged per kilo.
      </p>
      <p>
        <b>Rwanda.</b> Its own customs records, because BACI misses most of what Rwanda sends on to DR Congo.
      </p>

      <h2>How it was tested</h2>
      <p>
        The list of tests, the rules for scoring and the six numbers were all fixed before the model was run on any real policy.{" "}
        <a href="../scorecard/">The scorecard</a> shows every result, good or bad. The tests are weak: most tariffs should move trade by 5% to 20%, and
        trade often moves more than that for other reasons.
      </p>
      <p>
        The model was also written twice, in two programming languages, the second time from the rules alone. The two versions give the same answers.
      </p>

      <h2>What it leaves out</h2>
      <ul>
        <li>
          <b>Smuggling.</b> A high tariff rewards hiding bales or sending them through a neighbor. Records show only what was declared.
        </li>
        <li>
          <b>Places that resell.</b> The United Arab Emirates, Pakistan and others buy, sort and sell on. The model treats what they buy as worn there.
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

      <h2>Rules this site follows</h2>
      <ul>
        <li>
          <b>2024 is “not final”.</b> CEPII says the latest year is often incomplete, so the model does not use it.
        </li>
        <li>
          <b>“Looks incomplete”</b> marks Rwanda in 2023 and 2024, when it has a third of its usual suppliers.
        </li>
        <li>
          <b>“Also resells”</b> marks a place that buys and ships at least 1% of the world’s tonnes, and buys at least a third as much as it ships.
        </li>
      </ul>

      <h2>Others who work on this</h2>
      <p>
        UNCTAD has <Source to="https://unctad-ted.github.io/SHC-trade-visualization/">a map of the same trade</Source> from 2015 on. The{" "}
        <Source to="https://oec.world/en/blog/oec-tariff-simulator">OEC</Source> has a tariff simulator for wider groups of goods. Bale adds the years back to
        1995, a model for this one product, and a public record of where it was wrong.
      </p>
      <p>The code and these pages were written with Claude, an AI model. The facts about tariffs come from the laws and records linked in the data.</p>

      <h2>Licenses</h2>
      <p>
        BACI is published under the{" "}
        <Source to="https://www.etalab.gouv.fr/wp-content/uploads/2018/11/open-licence.pdf">Etalab 2.0</Source> license, and World Bank data under{" "}
        <Source to="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</Source>. The map is Natural Earth, which is in the public domain. The code is
        under the MIT license.
      </p>
    </article>
  );
}
