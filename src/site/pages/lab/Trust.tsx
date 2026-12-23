// How far to trust an answer: what the tests showed, and what happened the one time that somebody did the same.
import type { Change } from "../../../model/types.ts";
import { loadCard, useLoaded } from "../scorecard/files.ts";
import { asInRwanda, trackRecord } from "./notes.ts";

export function Trust({ changes }: { changes: Change[] }) {
  const { got: card } = useLoaded(loadCard);
  if (!card) return null; // The answer doesn't wait for this.
  const there = asInRwanda(changes, card.rows);
  return (
    <section className="trust">
      <h2>How far to trust this</h2>
      <p>
        {trackRecord(card.rows)} <a href="../scorecard/">See every test</a>
      </p>
      {there && (
        <p>
          {there} <a href="../rwanda/">Rwanda’s story</a>
        </p>
      )}
    </section>
  );
}
