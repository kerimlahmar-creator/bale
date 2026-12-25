// Every real policy change the model was tested on: what it said, what happened, and what that says about the model.
// docs/research/design-references.md, part 1.9. The words are in scorecard/words.ts, and the rules in docs/MODEL.md, section 10.
import type { Row } from "../../data/scorecard.ts";
import { loadCountries } from "../data.ts";
import { DoublingKey } from "../parts/Doubling.tsx";
import { arrive } from "../parts/keep.ts";
import { Failed, Waiting } from "../parts/small.tsx";
import { nameInSentence, plainName } from "../places.ts";
import { fileOnGitHub, REPOSITORY } from "../repository.ts";
import { loadCard, loadForecast, useLoaded } from "./scorecard/files.ts";
import "./scorecard/page.css";
import { Forecast, NotTested, Numbers, TakenOut } from "./scorecard/Rest.tsx";
import { Rows } from "./scorecard/Rows.tsx";
import { Corrections, Scores } from "./scorecard/Scores.tsx";
import { answer, byLuck, isScored, MEANS, QUESTION, since, WEAK } from "./scorecard/words.ts";

const load = async () => {
  const [card, countries] = await Promise.all([loadCard(), loadCountries()]);
  return { card, byId: new Map(countries.map((c) => [c.id, c])) };
};

export default function ScorecardPage() {
  const { got, failed, retry } = useLoaded(load);
  // It has a file to itself, and the scores can be read without it.
  const later = useLoaded(loadForecast);
  if (!got) {
    return (
      <div className="frame">
        <h1 className="heading">{QUESTION}</h1>
        {failed ? <Failed what="The scores" onRetry={retry} /> : <Waiting>Loading the scores.</Waiting>}
      </div>
    );
  }
  const { card, byId } = got;
  const names = (id: string) => plainName(byId.get(id)!);
  const forecast = later.got;
  const promise = later.failed ? (
    <section>
      <h2>A forecast on the record</h2>
      <Failed what="The forecast" onRetry={later.retry} />
    </section>
  ) : (
    forecast && <Forecast of={forecast} names={names} name={nameInSentence(byId.get(forecast.country)!)} />
  );
  if (!card) {
    return (
      <div className="frame card">
        <h1 className="heading">{QUESTION}</h1>
        <p className="lead">The tests have not been run yet.</p>
        {promise}
      </div>
    );
  }

  const inOrder = card.rows.toSorted((a, b) => a.year - b.year);
  const known = inOrder.filter((r) => r.set === "known" && isScored(r));
  // What stayed is the main one of Rwanda's two: section 10.3.
  const seen = inOrder.filter((r) => r.seen).sort((a, b) => Number(b.kept) - Number(a.kept));
  const record = inOrder.filter((r) => r.set === "record" && isScored(r));
  const takenOut = inOrder.filter((r) => r.takenOut);
  /** Each group says how many of its own are further down. */
  const less = (set: Row["set"]) => {
    const of = takenOut.filter((r) => r.set === set).length;
    return (
      of > 0 && (
        <>
          {" "}
          {of} more {of > 1 ? "were" : "was"} <a href="#taken-out">taken out later</a>.
        </>
      )
    );
  };
  const bans = inOrder.filter((r) => r.ban);
  const { first, dollars } = since(card);
  const seenNames = [...new Set(seen.map((r) => names(r.country)))].join(" and ");
  return (
    <div className="frame card">
      <h1 className="heading">{QUESTION}</h1>
      <div className="card-top">
        <div>
          <p className="lead">{answer(card.rows)}</p>
          <p>
            Each row is a test: a real tariff change, what the model said it would do to imports, and what they did next to similar countries. The tests, the
            rules for scoring them and the model’s numbers were all{" "}
            {REPOSITORY ? <a href={`${REPOSITORY}/commit/${card.rules}`}>fixed before the first run</a> : "fixed before the first run"}.
          </p>
          <p>
            {WEAK} {byLuck(card.rows)}
          </p>
          {(first || dollars) && (
            <p>
              {first && (
                <>
                  {first} <a href="#corrections">What that changed</a>.{" "}
                </>
              )}
              {dollars && (
                <>
                  {dollars} <a href="#in-dollars">Which ones</a>.
                </>
              )}
            </p>
          )}
        </div>
        <DoublingKey means={MEANS} />
      </div>

      <section>
        <h2>Policy changes found in laws and news</h2>
        <p className="note">
          How imports moved was already known when these were sorted, so they count for less. Rows of one policy share a year and a region, so they are fewer
          tests than they look. Open a row for its sources and the countries it is compared with.{less("known")}
        </p>
        <Rows rows={known} names={names} />
      </section>
      {seen.length > 0 && (
        <section>
          <h2>A case already seen: {seenNames}</h2>
          <p className="note">Its trade figures were known before the model’s numbers were set, so it is in no score.</p>
          <Rows rows={seen} names={names} />
        </section>
      )}
      {record.length > 0 && (
        <section>
          <h2>Big tariff changes on record</h2>
          <p className="note">
            A program picked these from tariffs and earlier trade alone, so they count for more.{less("record")}
          </p>
          <Rows rows={record} names={names} />
        </section>
      )}
      <section>
        <h2>The scores</h2>
        <Scores card={card} names={names} />
        <Corrections card={card} />
      </section>
      <section>
        <h2>Could a stronger test be made?</h2>
        <p>
          Not yet. In the tariff laws of about 100 countries we found 12 changes that a fair new test could use. Even if the model were exactly right, such a test
          would show it only 3 times in 10. We had asked for at least 5 in 10, so it was not run.{" "}
          {REPOSITORY && <a href={fileOnGitHub("docs/research/stronger-tests.md")}>How that was worked out</a>}
        </p>
      </section>
      {takenOut.length > 0 && (
        <section id="taken-out" ref={arrive}>
          <h2>Taken out after the first scores</h2>
          <p className="note">
            The tests looked at customs duty, but some countries had other import taxes too. Better sources show that with all of them counted, these changes were
            too small, came in another year, came right after another one or never happened. By rules that are older than the scores, such a change is not a test. It
            stays here with what it had scored.
          </p>
          <TakenOut rows={takenOut} names={names} />
        </section>
      )}
      {promise}
      {bans.length > 0 && (
        <section>
          <h2>Import bans, not scored</h2>
          <p className="note">
            The model says that a ban stops all trade, so only what happened is drawn. It shows how well each ban was enforced, not whether the model is right.
          </p>
          <Rows rows={bans} names={names} />
        </section>
      )}
      <section className="numbers-table">
        <h2>All the numbers</h2>
        <p className="note only-wide">
          “First year” is what happened in the first full year alone. “Factor off” is the factor between what the model said and what happened, so 1.0 is exactly
          right. “Normal” is how far nine in ten similar countries moved, up or down.
        </p>
        <Numbers rows={[...known, ...record, ...seen, ...bans, ...takenOut]} first={known.length + record.length + seen.length} names={names} />
      </section>
      <section>
        <h2>Not tested</h2>
        <p className="note">Policy changes that broke one of the rules for a fair test, and why.</p>
        <NotTested card={card} names={names} />
      </section>
    </div>
  );
}
