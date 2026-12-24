// How far to trust an answer: what the tests of the model showed, and what is real about the question.
import { Fragment } from "react";
import type { Change } from "../../../model/types.ts";
import type { Row } from "../../../data/scorecard.ts";
import type { Case } from "./cases.ts";
import type { Subject } from "./answer.ts";
import { asInRwanda, trackRecord } from "./notes.ts";

/** Right under the answer, in the same ink, so that nobody takes the number away without it. */
export function TrackRecord({ tests, tonnes }: { tests?: Row[]; tonnes: Subject["tonnes"] }) {
  const { bold, text } = trackRecord(tests, tonnes);
  return (
    <p className="record">
      <b>{bold}</b> {text.replace("other ", "other\u00A0")} <a href="../scorecard/">See every test</a>
    </p>
  );
}

/** What happened the one time that somebody did the same, and what is real about a ready-made case. */
export function Precedent({ changes, from, tests }: { changes: Change[]; from?: Case; tests?: Row[] }) {
  const there = asInRwanda(changes, tests);
  return (
    <div className="precedent">
      {there && (
        <p>
          <b>{there.bold}</b> {there.text} <a href="../rwanda/">Rwanda’s story</a>
        </p>
      )}
      {from && (
        <p className={there ? "note" : undefined}>
          {from.about}
          {from.sources?.map(({ title, url }, n) => (
            <Fragment key={url}>
              {n ? " and " : from.sources!.length > 1 ? " Sources: " : " Source: "}
              <a href={url}>{title}</a>
            </Fragment>
          ))}
          {from.sources && "."}
        </p>
      )}
    </div>
  );
}
