// The policy lab: change a tariff, a ban or a supply, and see the model's answer at once.
// docs/research/design-references.md, part 1.8.
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import type { Outcome } from "../../model/types.ts";
import { Down } from "../parts/icons.tsx";
import { useCalm } from "../parts/motion.ts";
import { Download, Failed, Waiting } from "../parts/small.tsx";
import { Answer } from "./lab/Answer.tsx";
import { isStill, subjectOf } from "./lab/answer.ts";
import { CopyLink } from "./lab/CopyLink.tsx";
import { fileFor, toLines } from "./lab/csv.ts";
import { Elsewhere } from "./lab/Elsewhere.tsx";
import { isUnchanged, whoOf } from "./lab/form.ts";
import { Form } from "./lab/Form.tsx";
import { groupsOf, said, titled, type Naming } from "./lab/groups.ts";
import { useAnswer, useAsk, useRwanda, useThings, type Things } from "./lab/hooks.ts";
import { writeLink } from "./lab/link.ts";
import { Money } from "./lab/Money.tsx";
import "./lab/page.css";
import { inShort, type Told } from "./lab/say.ts";
import { Trust } from "./lab/Trust.tsx";

const TROUBLE = {
  damaged: "This link is damaged, so the lab opened on its first case.",
  outdated: "This link was made with another version of the model, so the lab opened on its first case.",
};

export default function LabPage() {
  const { things, failed, retry } = useThings();
  if (things) return <Lab {...things} />;
  return (
    <div className="frame">
      <h1 className="unseen">Policy lab</h1>
      {failed ? <Failed what="The list of countries and tariffs" onRetry={retry} /> : <Waiting>Loading the policy lab.</Waiting>}
    </div>
  );
}

function Lab({ countries, duties }: Things) {
  const ids = useMemo(() => countries.map((c) => c.id), [countries]);
  const naming = useMemo((): Naming => ({ byId: new Map(countries.map((c) => [c.id, c])), groups: groupsOf(countries) }), [countries]);
  const { ask, trouble, change } = useAsk(ids);
  const { answer, failed, retry } = useAnswer(ask, duties);
  // The trade before is the same in every answer, so the form keeps the first one.
  const [base, setBase] = useState<Outcome>();
  if (answer && !base) setBase(answer.outcome);

  // The range arrives later than the outcome it belongs to. Who it is about stays the same thing, so the globe stays still.
  const { ask: asked, outcome } = answer ?? {};
  const subject = useMemo(() => asked && outcome && subjectOf(asked.changes, outcome), [asked, outcome]);
  const shown = useMemo(() => answer && subject && { answer, subject }, [answer, subject]);
  /** The lower half may be a moment late, so that a slider never waits for a globe. */
  const later = useDeferredValue(shown);
  const rwanda = useRwanda(shown?.subject.ids.includes("RWA") ?? false);

  const title = titled(whoOf(ask.changes[0]!), naming);
  useEffect(() => void (document.title = `Bale policy lab: ${title}`), [title]);

  const results = useRef<HTMLDivElement>(null);
  const calm = useCalm();
  function goDown() {
    results.current?.focus({ preventScroll: true });
    results.current?.scrollIntoView({ behavior: calm ? "auto" : "smooth" });
  }

  const told: Told | undefined = shown && {
    name: said(shown.subject.ids, naming),
    side: shown.subject.side,
    tonnes: shown.subject.tonnes,
    changes: shown.answer.ask.changes,
    unchanged: isUnchanged(shown.answer.ask, duties),
    still: isStill(shown.answer.outcome),
  };
  const late = (answer && answer.ask !== ask) || undefined;
  const linkTo = (what: typeof ask) => location.origin + location.pathname + writeLink(what);
  return (
    <div className="frame">
      {trouble && <p className="trouble">{TROUBLE[trouble]}</p>}
      <button type="button" className="pinned" onClick={goDown} data-waiting={late}>
        <span>{failed ? "The model did not load" : told ? inShort(told, shown!.subject.ids.join() !== "RWA") : "Working it out"}</span>
        <span className="unseen">Go to the results</span>
        <Down />
      </button>
      <div className="lab">
        <Form {...{ ask, duties, naming, ids, base }} onAsk={change}>
          <CopyLink link={() => linkTo(ask)} />
          {answer ? (
            <Download file={fileFor(titled(whoOf(answer.ask.changes[0]!), naming))} lines={() => toLines({ ...answer, link: linkTo(answer.ask) }, naming)} />
          ) : (
            <button type="button" className="button" disabled>
              Download CSV
            </button>
          )}
        </Form>
        <div className="results" ref={results} tabIndex={-1} data-waiting={late}>
          {failed && <Failed what="The model" onRetry={retry} />}
          {shown && told ? (
            <>
              <Answer answer={shown.answer} subject={shown.subject} told={told} naming={naming} rwanda={rwanda} />
              {!told.unchanged && !told.still && <Trust changes={shown.answer.ask.changes} />}
              {later && !told.unchanged && !told.still && (
                <>
                  <Elsewhere changes={later.answer.ask.changes} outcome={later.answer.outcome} subject={later.subject} naming={naming} />
                  {later.subject.tonnes.before > 0 && <Money answer={later.answer} subject={later.subject} />}
                </>
              )}
              <p className="note last">
                The model leaves out smuggling, places that buy to sell on, factories and jobs. <a href="../method/">How it works</a> says more. Dollars and the model’s numbers
                are rounded to three digits here. The CSV file has them in full.
              </p>
            </>
          ) : (
            !failed && (
              <>
                <h1 className="unseen">Policy lab</h1>
                <Waiting>Working it out.</Waiting>
              </>
            )
          )}
        </div>
      </div>
    </div>
  );
}
