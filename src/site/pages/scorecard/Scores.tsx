// The three scores. Beside each one stands what a model that is exactly right would get, because that is not a perfect
// score: docs/MODEL.md, section 10.4, point 6.
import type { Fit, Scorecard } from "../../../data/scorecard.ts";
import { arrive } from "../../parts/keep.ts";
import { useSize } from "../../parts/measure.ts";
import { Table } from "../../parts/Table.tsx";
import type { Names } from "./Rows.tsx";
import { atFirst, corrections, dependsOnWeights, inDollars, misses, overall, perPolicy, sameModel, tooFew, two, whole, type Score } from "./words.ts";

const GROUPS = [
  { key: "all", name: (n: number) => `All ${n} changes` },
  { key: "known", name: (n: number) => `${n} from laws and news` },
  { key: "record", name: (n: number) => `${n} picked by a program` },
] as const;
type Found = { name: string; fit: Fit };

const SCORES: { score: Score; name: string; about: string; show: (x: number) => string; ends?: (x: number) => string; marks: number[] }[] = [
  {
    score: "skill",
    name: "Skill",
    about: "0 is no better than guessing that nothing happens. 1 would be perfect if nothing but tariffs moved trade.",
    show: two,
    marks: [0, 1],
  },
  {
    score: "slope",
    name: "Slope",
    about: "1 means that trade moved as much as the model said, and 2 twice as much. 0 means that the model’s numbers say nothing.",
    show: two,
    ends: whole,
    marks: [0, 1],
  },
  {
    score: "inRange",
    name: "In range",
    about: "How many of the changes ended inside the range that the model gave.",
    show: whole,
    marks: [0],
  },
];

export function Scores({ card, names }: { card: Scorecard; names: Names }) {
  const { fits } = card;
  const found = GROUPS.flatMap(({ key, name }): Found[] => (fits[key] ? [{ name: name(fits[key].tests), fit: fits[key] }] : []));
  const all = fits.all;
  if (!all) return <p>There are too few tests to give a score.</p>;
  return (
    <>
      <p>
        Three numbers sum up the tests. Trade moves for many reasons, so even a model that was exactly right would score badly. The line beside each number shows
        where such models would land, and a score inside that line can’t be told apart from theirs.
      </p>
      <ul className="key score-key">
        <li>
          <svg width="13" height="16" aria-hidden="true">
            <circle cx="6.5" cy="8" r="6.5" fill="var(--ink)" />
          </svg>
          The score
        </li>
        <li>
          <svg width="42" height="16" aria-hidden="true">
            <path d="M1,8H41M1,3V13M41,3V13" stroke="var(--ink)" strokeWidth="2" />
          </svg>
          Where 90% of models that were exactly right would land
        </li>
      </ul>
      {SCORES.map(({ score, name, about, show, ends: asEnd = show, marks }) => {
        const ends = found.flatMap(({ fit }) => [fit[score], fit.perfect[score].low, fit.perfect[score].high]).concat(marks);
        const [low, high] = [Math.min(...ends), Math.max(...ends)];
        return (
          <section key={score} className="score">
            <div>
              <h3>{name}</h3>
              <p className="note">
                {about}
                {score === "inRange" && ` ${dependsOnWeights(card.rows, names)}`}
              </p>
            </div>
            <ul>
              <li className="score-axis" aria-hidden="true">
                <span>
                  {marks.map((m) => (
                    <i key={m} style={{ left: `calc(${SIDE}px + ${(m - low) / (high - low || 1)} * (100% - ${2 * SIDE}px))` }}>
                      {m}
                    </i>
                  ))}
                </span>
              </li>
              {found.map(({ name: group, fit }) => (
                <li key={group}>
                  <span>{group}</span>
                  <b>{show(fit[score])}</b>
                  <Line value={fit[score]} {...fit.perfect[score]} from={low} to={high} marks={marks} />
                  <span className="note">
                    <span className="unseen">A model that was exactly right would get </span>
                    {asEnd(fit.perfect[score].low)} to {asEnd(fit.perfect[score].high)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      <div className="corrections">
        <h3>What they say together</h3>
        <p>{overall(all)}</p>
        <p>{perPolicy(card)}</p>
        <p>
          {misses(all)} {tooFew(card)}
        </p>
      </div>
      {card.dollars && (
        <div className="corrections" id="in-dollars" ref={arrive}>
          <h3>The same tests in dollars</h3>
          <p>{inDollars(card, names)}</p>
        </div>
      )}
    </>
  );
}

/** A correction must not look like a way to a better score, so every set of scores stays. */
export function Corrections({ card }: { card: Scorecard }) {
  const sets = corrections(card);
  if (!sets.length) return null;
  const taxes = card.rows.some((r) => r.takenOut || r.corrected);
  return (
    <div className="corrections" id="corrections" ref={arrive}>
      <h3>What the corrections did</h3>
      <p>{atFirst(card)}</p>
      <p>
        {taxes ? "Two mistakes" : "A mistake"} in the data turned up after the first scores had been seen. Many weights in the trade records had been replaced though they
        were right{taxes && ", and some of the tax changes had not happened the way the tests assumed"}. {sameModel(sets)} Later, four missing tariffs were added, which changed no verdict. “Judged” counts the changes after
        which trade moved more than its normal ups and downs.
        {card.closeCalls && " Some decisions about taxes were near a rule, so the last lines show the scores with those decided the other way."}
      </p>
      <Table
        caption="The scores before and after each correction"
        head={["Scores", "Tests", "Judged", "In range", "Skill", "Slope"]}
        rows={sets.map(({ name, fit, judged }) => ({
          id: name,
          name,
          cells: [String(fit.tests), String(judged), String(fit.inRange), two(fit.skill), two(fit.slope)],
        }))}
      />
    </div>
  );
}

/** Room for half a dot at each end. */
const SIDE = 9;
type LineProps = { value: number; low: number; high: number; from: number; to: number; marks: number[] };
function Line({ value, low, high, from, to, marks }: LineProps) {
  const [box, { width, height }] = useSize();
  const at = (x: number) => SIDE + ((x - from) / (to - from || 1)) * (width - 2 * SIDE);
  const y = height / 2;
  return (
    <div ref={box} className="score-line" aria-hidden="true">
      {width > 0 && (
        <svg width={width} height={height}>
          {marks.map((m) => (
            <path key={m} d={`M${at(m)},0V${height}`} stroke="var(--seam)" />
          ))}
          <path d={`M${at(low)},${y}H${at(high)}M${at(low)},${y - 5}v10M${at(high)},${y - 5}v10`} stroke="var(--ink)" strokeWidth="2" />
          <circle cx={at(value)} cy={y} r="6.5" fill="var(--ink)" stroke="var(--cotton)" strokeWidth="1.5" />
        </svg>
      )}
    </div>
  );
}
