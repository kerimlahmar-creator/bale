// What Rwanda's 2016 tariff did, one sentence at a time, beside one picture that changes. docs/research/design-references.md,
// part 1.10. The words and numbers are in rwanda/story.ts.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Source } from "../../data/scorecard.ts";
import { loadAtlas } from "../data.ts";
import { useNarrow } from "../parts/measure.ts";
import { Failed, PlaceName, Waiting } from "../parts/small.tsx";
import "./rwanda/page.css";
import { Picture } from "./rwanda/Picture.tsx";
import { FOUND, shortAnswer, storyOf, unknowns, whyOwn, type Item } from "./rwanda/story.ts";
import { loadCard, loadRwanda, useLoaded } from "./scorecard/files.ts";

const load = async () => {
  const [records, atlas, card] = await Promise.all([loadRwanda(), loadAtlas(), loadCard()]);
  return { records, atlas, rows: card?.rows ?? [] };
};

export default function RwandaPage() {
  const { got, failed, retry } = useLoaded(load);
  if (!got) {
    return (
      <div className="frame">
        <Layout>{failed ? <Failed what="Rwanda’s records" onRetry={retry} /> : <Waiting>Loading Rwanda’s records.</Waiting>}</Layout>
      </div>
    );
  }
  const why = whyOwn(got.records, got.atlas.yearly);
  return (
    <div className="frame">
      <Story {...got} />
      <section className="unknown">
        <h2>What these records can’t say</h2>
        <Items of={unknowns(got.records)} />
      </section>
      <section className="unknown" id="found">
        <h2>What others have found</h2>
        <Items of={FOUND} />
      </section>
      <section className="unknown">
        <h2>Why the globe has other numbers</h2>
        <p>{why.text}</p>
        <Sources of={why.sources!} />
      </section>
    </div>
  );
}

const Items = ({ of }: { of: Item[] }) => (
  <ul>
    {of.map(({ text, sources }) => (
      <li key={text}>
        {text}
        {sources && <Sources of={sources} />}
      </li>
    ))}
  </ul>
);

/** The name with the picture under it, and beside them the text. On a phone the text goes below. */
function Layout({ picture, children }: { picture?: ReactNode; children: ReactNode }) {
  const phone = useNarrow();
  return (
    <div className="story">
      <div className="picture">
        <PlaceName as="p" sizes={[phone ? 44 : 64]}>
          Rwanda
        </PlaceName>
        <div aria-hidden="true">{picture}</div>
      </div>
      <div className="telling">
        <h1 className="heading">Did Rwanda’s tariff keep used clothes out?</h1>
        {children}
      </div>
    </div>
  );
}

function Story({ records, atlas, rows }: Awaited<ReturnType<typeof load>>) {
  const phone = useNarrow();
  const steps = useMemo(() => storyOf(records, atlas.yearly, rows), [records, atlas, rows]);
  // The step whose first line has come past this part of the window. On a phone the picture covers the upper part.
  const [list, now] = useStep(steps.length, phone ? 0.68 : 0.55);
  return (
    <Layout picture={<Picture steps={steps} now={now} records={records} atlas={atlas} />}>
      <p>{shortAnswer(records)}</p>
      <ol ref={list}>
        {steps.map((step, n) => (
          <li key={step.id} data-now={n === now || undefined}>
            <p className="step">{step.text}</p>
            {step.so && <p>{step.so}</p>}
            {step.verdicts?.map(({ of, word, because }) => (
              <p key={of}>
                {of}: <b>{word}.</b> {because}
              </p>
            ))}
            {step.note && (
              <p className="note">
                {step.note}
                {/* The picture has no room to say this on a phone. */}
                {n === 0 && <span className="narrow"> The columns under the bales are what came in each year.</span>}
              </p>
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
