// What Rwanda's 2016 tariff did, one sentence at a time, beside one picture that changes. docs/research/design-references.md,
// part 1.10. The words and numbers are in rwanda/story.ts.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Source } from "../../data/scorecard.ts";
import { loadAtlas } from "../data.ts";
import { arrive } from "../parts/keep.ts";
import { media, useMedia } from "../parts/measure.ts";
import { Failed, PlaceName, Waiting } from "../parts/small.tsx";
import "./rwanda/page.css";
import { cramped, Picture } from "./rwanda/Picture.tsx";
import { FOUND, shortAnswer, storyOf, unknowns, whoseRecords, whyOwn, type Item } from "./rwanda/story.ts";
import { loadCard, loadRwanda, useLoaded } from "./scorecard/files.ts";

const load = async () => {
  // The story can be told without the scores. Null: there are none yet. Undefined: they did not load.
  const [records, atlas, scores] = await Promise.all([loadRwanda(), loadAtlas(), loadCard().catch(() => undefined)]);
  return { records, atlas, scores };
};

export default function RwandaPage() {
  const { got, failed, retry } = useLoaded(load);
  if (!got) {
    return (
      <div className="frame">
        <Layout answer={failed ? <Failed what="Rwanda’s records" onRetry={retry} /> : <Waiting>Loading Rwanda’s records.</Waiting>} />
      </div>
    );
  }
  return (
    <div className="frame">
      <Story {...got} />
      <More title="What these records can’t say" items={unknowns(got.records)} id="unknown" />
      <More title="What others have found" items={FOUND} id="found" />
      <More title="Why other records have other numbers" items={whyOwn(got.records, got.atlas.yearly)} id="records" />
    </div>
  );
}

/** What each item is about is in its first sentence, so that one stands out. */
const More = ({ title, items, id }: { title: string; items: Item[]; id?: string }) => (
  <section className="more" id={id} ref={arrive}>
    <h2>{title}</h2>
    <ul>
      {items.map(({ text, sources }) => {
        const first = /^.*?[.?](?= |$)/.exec(text)![0];
        return (
          <li key={text}>
            <p>
              <b>{first}</b>
              {text.slice(first.length)}
            </p>
            {sources && <Sources of={sources} />}
          </li>
        );
      })}
    </ul>
  </section>
);

/** Where the picture is above its text, and not beside it. The same as in page.css. */
const stacked = media("(max-width: 699px), (max-width: 1039px) and (orientation: portrait)");
/** Where the name can be as large as on the front page. */
const tall = media("(min-width: 1040px) and (min-height: 720px)");

/** The question and its answer, and the steps under them. The picture is beside both, or on a phone between them. */
function Layout({ answer, picture, children }: { answer: ReactNode; picture?: ReactNode; children?: ReactNode }) {
  const [small, large] = [useMedia(cramped), useMedia(tall)];
  return (
    <div className="story">
      <div className="asked">
        <h1 className="heading">Did Rwanda’s tariff keep used clothes out?</h1>
        {answer}
      </div>
      <div className="picture">
        {/* A phone needs the room for the picture, and the question has the name in it. */}
        {!small && (
          <PlaceName as="p" sizes={[large ? 104 : 64]}>
            Rwanda
          </PlaceName>
        )}
        <div className="layers" aria-hidden="true">
          {picture}
        </div>
      </div>
      <div className="telling">{children}</div>
    </div>
  );
}

function Story({ records, atlas, scores }: Awaited<ReturnType<typeof load>>) {
  const { got: later, failed, retry } = useLoaded(loadCard);
  const card = scores === undefined ? later : scores;
  const steps = useMemo(() => storyOf(records, atlas.yearly, card?.rows ?? []), [records, atlas, card]);
  // The step whose first line has come past this part of the window. A picture above the text covers the upper part.
  const [list, now] = useStep(steps.length, useMedia(stacked) ? 0.68 : 0.55);
  return (
    <Layout
      picture={<Picture steps={steps} now={now} records={records} atlas={atlas} />}
      answer={
        <>
          <p>{shortAnswer(records)}</p>
          <p className="note">
            {whoseRecords(records)} <a href="#records">Why they differ</a>
          </p>
        </>
      }
    >
      <ol ref={list}>
        {steps.map((step, n) => (
          <li key={step.id} data-now={n === now || undefined}>
            <p className="step">{step.text}</p>
            {step.verdicts?.map(({ of, word, because }) => (
              <p key={of}>
                {of}: <b>{word}.</b> {because}
              </p>
            ))}
            {step.so && <p>{step.so}</p>}
            {step.note && (
              <p className="note">{step.note}</p>
            )}
            <p className="unseen">{step.picture}</p>
            {step.sources && <Sources of={step.sources} />}
            {step.shown.kind === "model" && (
              <p>
                <a href={`../scorecard/#${step.shown.rows[0]!.id}`}>Rwanda on the scorecard</a>
              </p>
            )}
          </li>
        ))}
      </ol>
      {failed && <Failed what="Rwanda’s scores" onRetry={retry} />}
      <a className="button main" href="../lab/">
        What if Kenya did the same?
      </a>
    </Layout>
  );
}

const Sources = ({ of }: { of: Source[] }) => (
  <ul className="sources" aria-label="Sources">
    {of.map((s) => (
      <li key={s.url}>
        <a href={s.url}>{s.title}</a>
      </li>
    ))}
  </ul>
);

/** Which step is being read, and the `ref` for their list. The page scrolls as any other, and this only watches. */
function useStep(count: number, line: number) {
  const list = useRef<HTMLOListElement>(null);
  const [now, setNow] = useState(0);
  useEffect(() => {
    const items = [...list.current!.children].slice(0, count);
    const past = new Set<Element>();
    const watcher = new IntersectionObserver(
      (changes) => {
        for (const { target, isIntersecting } of changes) {
          if (isIntersecting) past.add(target);
          else past.delete(target);
        }
        setNow(Math.max(0, items.findLastIndex((item) => past.has(item))));
      },
      // From far above the window down to the line, so a step that was scrolled past still counts.
      { rootMargin: `99999px 0px -${Math.round((1 - line) * 100)}% 0px` },
    );
    for (const item of items) watcher.observe(item);
    return () => watcher.disconnect();
  }, [count, line]);
  return [list, now] as const;
}
