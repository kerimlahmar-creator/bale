// The policy lab: change a tariff, a ban or a supply, and see the model's answer at once.
// docs/research/design-references.md, part 1.8.
import { useDeferredValue, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import type { Outcome } from "../../model/types.ts";
import { Down } from "../parts/icons.tsx";
import { useCalm } from "../parts/motion.ts";
import { Download, Failed, Waiting } from "../parts/small.tsx";
import { Answer, Head } from "./lab/Answer.tsx";
import { isStill, rowsOf, subjectOf, type Subject } from "./lab/answer.ts";
import { caseOf } from "./lab/cases.ts";
import { CopyLink } from "./lab/CopyLink.tsx";
import { fileFor, toLines } from "./lab/csv.ts";
import { Elsewhere } from "./lab/Elsewhere.tsx";
import { isUnchanged, whoOf } from "./lab/form.ts";
import { Form } from "./lab/Form.tsx";
import { groupsOf, said, titled, type Naming } from "./lab/groups.ts";
import { useAnswer, useAsk, useRwanda, useThings, type Things } from "./lab/hooks.ts";
import { writeLink } from "./lab/link.ts";
import { Money } from "./lab/Money.tsx";
import { rwandaNote, trackRecord } from "./lab/notes.ts";
import "./lab/page.css";
import { askedInShort, inShort, isQuiet, type Told } from "./lab/say.ts";
import { SmallBales } from "./lab/SmallBales.tsx";
import { Precedent, TrackRecord } from "./lab/Trust.tsx";
import { loadCard, useLoaded } from "./scorecard/files.ts";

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
  const tests = useLoaded(loadCard).got?.rows;

  // The range arrives later than the outcome it belongs to. Who it is about stays the same thing, so the globe stays still.
  const { ask: asked, outcome } = answer ?? {};
  const subject = useMemo(() => asked && outcome && subjectOf(asked.changes, outcome), [asked, outcome]);
  const shown = useMemo(() => answer && subject && { answer, subject, rows: rowsOf(subject, answer.outcome, naming.byId) }, [answer, subject, naming]);
  /** The lower half may be a moment late, so that a slider never waits for a globe. */
  const later = useDeferredValue(shown);
  const rwanda = useRwanda(shown?.subject.ids.includes("RWA") ?? false);

  const title = titled(whoOf(ask.changes[0]!), naming);
  useEffect(() => void (document.title = `Bale policy lab: ${title}`), [title]);

  const [question, results] = [useRef<HTMLDivElement>(null), useRef<HTMLDivElement>(null)];
  const calm = useCalm();
  function goTo({ current }: RefObject<HTMLDivElement | null>) {
    current?.focus({ preventScroll: true });
    current?.scrollIntoView({ behavior: calm ? "auto" : "smooth" });
  }

  const told: Told | undefined = shown && {
    name: said(shown.subject.ids, naming),
    side: shown.subject.side,
    tonnes: shown.subject.tonnes,
    changes: shown.answer.ask.changes,
    unchanged: isUnchanged(shown.answer.ask, duties),
    still: isStill(shown.answer.outcome),
  };
  const quiet = told && isQuiet(told);
  /** Why this answer can't be trusted. More places can get one here: the page and the line on top of a phone both follow it. */
  const warning = shown && rwandaNote(shown.subject, shown.answer.outcome, rwanda);
  const careful = ({ tonnes }: Subject) => [trackRecord(tests, tonnes), ...(warning ? [warning] : [])].map(({ bold, text }) => `${bold} ${text}`.trim());
  const late = (answer && answer.ask !== ask) || undefined;
  const linkTo = (what: typeof ask) => location.origin + location.pathname + writeLink(what);
  return (
    <div className="frame">
      {trouble && <p className="trouble">{TROUBLE[trouble]}</p>}
      <p className="purpose">Try a tariff or a ban on used clothes, and see what an unproven trade model says would happen.</p>
      <div className="lab">
        <div className="question" ref={question} tabIndex={-1}>
          {/* On a small screen the question and its answer don't fit together, so each keeps a line about the other on top. */}
          <button type="button" className="pinned" onClick={() => goTo(results)} data-waiting={late}>
            <span className="pinned-says">{failed ? "The model did not load" : told ? inShort(told, !warning?.whole) : "Working it out"}</span>
            <SmallBales rows={shown?.rows} alone={quiet} />{" "}
            <span className="pinned-to">
              Results
              <Down />
            </span>
          </button>
          <Form {...{ ask, duties, naming, ids, base }} onAsk={change} />
        </div>
        <div className="results" ref={results} tabIndex={-1}>
          <button type="button" className="pinned up" onClick={() => goTo(question)}>
            <span className="pinned-says">{askedInShort(ask.changes, (who) => said(who, naming), isUnchanged(ask, duties))}</span>{" "}
            <span className="pinned-to">
              Change it
              <Down />
            </span>
          </button>
          {failed && <Failed what="The model" onRetry={retry} />}
          {shown && told ? (
            <div className="answer" data-waiting={late}>
              <Head told={told} title={titled(shown.subject.ids, naming)} warning={warning}>
                {!quiet && <TrackRecord tests={tests} tonnes={shown.subject.tonnes} />}
              </Head>
              <Answer {...shown} told={told} naming={naming}>
                <CopyLink link={() => linkTo(ask)} />
                <Download file={fileFor(titled(whoOf(shown.answer.ask.changes[0]!), naming))} lines={() => toLines({ ...shown.answer, link: linkTo(shown.answer.ask), careful: careful(shown.subject) }, naming)} />
              </Answer>
              <Precedent changes={shown.answer.ask.changes} from={caseOf(shown.answer.ask, ids)} tests={tests} />
              {later && !quiet && (
                <>
                  <Elsewhere changes={later.answer.ask.changes} outcome={later.answer.outcome} subject={later.subject} naming={naming} />
                  <Money answer={later.answer} subject={later.subject} tests={tests} naming={naming} />
                </>
              )}
              <p className="note last">
                The model leaves out smuggling, places that buy to sell on, small taxes on all imports, factories and jobs. <a href="../method/">The method page</a> says more. Dollars and the model’s numbers
                are rounded to three digits here. The CSV file has every country’s tonnes in full.
              </p>
            </div>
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
