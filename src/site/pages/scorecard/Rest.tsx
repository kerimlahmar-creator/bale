// Under the tests: every number, what could not be tested, and a forecast that nobody can check yet.
import type { Forecast as Promised, Row, Scorecard, Source } from "../../../data/scorecard.ts";
import { change, times } from "../../changes.ts";
import { dataAddress } from "../../data.ts";
import { Doubling, DoublingAxis } from "../../parts/Doubling.tsx";
import { Table } from "../../parts/Table.tsx";
import { fileOnGitHub, REPOSITORY } from "../../repository.ts";
import type { Names } from "./Rows.tsx";
import { curl, forecast, list, miss, month, policy, range, said, says, untested, wasJudged } from "./words.ts";

/** All the rows in one table. The `first` ones show before anyone asks for the rest. */
export function Numbers({ rows, first, names }: { rows: Row[]; first: number; names: Names }) {
  const what = (row: Row) => (row.kept ? ", what stayed" : row.seen ? ", imports" : "");
  return (
    <Table
      caption="Every test in numbers"
      head={["Country and year", "Model", "Its range", "Happened", "First year", "Factor off", "Normal", "Verdict"]}
      rows={rows.map((row) => ({
        id: row.id,
        name: `${names(row.country)} ${row.year}${what(row)}`,
        cells: [<Said key="said" row={row} />, range(row), change(row.happened), change(row.firstYear), miss(row), times(row.normal), says(row).word],
      }))}
      first={first}
      beside={
        <>
          <a className="button" href={dataAddress("scorecard.csv")} download>
            Download CSV
          </a>
          {REPOSITORY && (
            <a className="button" href={fileOnGitHub("docs/SCORECARD.md")}>
              As a document
            </a>
          )}
        </>
      }
    />
  );
}

/** Where there is no room for a column of ranges, each stands under its number. */
const Said = ({ row }: { row: Row }) => (
  <>
    {said(row)}
    {!row.ban && <span className="its-range">{range(row)}</span>}
  </>
);

const Links = ({ to }: { to: Source[] }) => (
  <ul className="sources">
    {to.map((s) => (
      <li key={s.url}>
        <a href={s.url}>{curl(s.title)}</a>
      </li>
    ))}
  </ul>
);
/** They stand right after a reason, closed. */
const Sources = ({ of }: { of: Source[] }) =>
  of.length > 0 && (
    <details>
      <summary>{of.length > 1 ? `${of.length} sources` : "1 source"}</summary>
      <Links to={of} />
    </details>
  );

/** Changes that were tests until every import tax was counted. */
export const TakenOut = ({ rows, names }: { rows: Row[]; names: Names }) => (
  <ul className="untested">
    {rows.map((row) => (
      <li key={row.id} id={row.id}>
        <h3>
          <b>{names(row.country)}</b> {row.year}
        </h3>
        <p className="note">As tested: {policy(row)}</p>
        <div className="untested-why">
          <p>
            {curl(row.takenOut!.why)} {wasJudged(row)}
          </p>
          <Sources of={row.takenOut!.sources} />
        </div>
      </li>
    ))}
  </ul>
);

const LEFT_OUT = "data/changes-left-out.csv";
export function NotTested({ card, names }: { card: Scorecard; names: Names }) {
  return (
    <>
      <ul className="untested">
        {card.notScored.toSorted((a, b) => a.effective.localeCompare(b.effective)).map((event) => (
          <li key={event.id}>
            <h3>
              <b>{list((untested(event, card.rows).length ? untested(event, card.rows) : event.countries).map(names))}</b> <span>{month(event.effective)}</span>
            </h3>
            <p className="note">{curl(event.title)}</p>
            <div className="untested-why">
              <p>{curl(event.why)}</p>
              <Sources of={event.sources} />
            </div>
          </li>
        ))}
      </ul>
      <p className="note">
        The program that looked for tariff changes left out every one that broke one of its rules. They are listed with the reasons in{" "}
        {REPOSITORY ? <a href={fileOnGitHub(LEFT_OUT)}>{LEFT_OUT}</a> : LEFT_OUT}.
      </p>
    </>
  );
}

/** A test like the others, except that nobody knows yet what happens. */
export function Forecast({ of, names, name }: { of: Promised; names: Names; name: string }) {
  const { expects, made, checked, small } = forecast(of, name);
  return (
    <section>
      <h2>A forecast on the record</h2>
      <p>
        {curl(of.about)} {expects} {made}
      </p>
      <div className="tests promise">
        <div className="tests-axis">
          <DoublingAxis />
        </div>
        <div className="test">
          <div className="test-line">
            <div className="test-what">
              <h3>
                <b>{names(of.country)}</b> {of.since.slice(0, 4)}
              </h3>
              <p className="note">{curl(of.title)}</p>
            </div>
            <DoublingAxis />
            <Doubling
              model={{ value: of.model, low: of.low, high: of.high }}
              normal={of.normal}
              label={`The model expects ${change(of.model)}, with a range from ${change(of.low)} to ${change(of.high)}. Normal ups and downs: up to ${times(of.normal)}, up or down.`}
            />
            <p className="test-word" data-unclear>
              Not known yet
            </p>
          </div>
        </div>
      </div>
      <p>
        {checked} {small}
      </p>
      <Links to={of.sources} />
    </section>
  );
}
