// One row for each test: what the model said, what happened, and the verdict. Each row opens to show why.
import { useCallback, useId, useState, type MouseEvent, type ReactNode } from "react";
import type { Row } from "../../../data/scorecard.ts";
import { Doubling, DoublingAxis } from "../../parts/Doubling.tsx";
import { Down } from "../../parts/icons.tsx";
import { keepOpen, wasOpen } from "../../parts/keep.ts";
import { Opened } from "./Opened.tsx";
import { counts, drawn, enforced, policy, said, says, UNCLEAR } from "./words.ts";

export type Names = (id: string) => string;

/** A row is open from the start if the address ends in its name, as links from the Rwanda page do, or if the reader left it open. */
export function useOpen(id: string) {
  const [open, setOpen] = useState(() => location.hash === `#${id}` || wasOpen(id));
  // The browser looked for it before the scores had loaded.
  const ref = useCallback((element: HTMLElement | null) => {
    if (element && location.hash === `#${element.id}`) element.scrollIntoView();
  }, []);
  /** For the whole row, so that a click anywhere on it counts. The button's clicks end up there too. */
  function flip(e: MouseEvent) {
    const selecting = e.detail > 0 && getSelection()?.toString();
    if (selecting) return;
    keepOpen(id, !open);
    setOpen(!open);
  }
  return { open, flip, ref };
}

/** The drawing of one test. The model says the same of every ban, so that is said once over their rows and not drawn. */
export const Drawn = ({ row }: { row: Row }) => (
  <Doubling
    model={row.ban ? undefined : { value: row.model, low: row.low, high: row.high, text: said(row) }}
    happened={row.happened}
    normal={row.normal}
    label={drawn(row)}
  />
);

export function Rows({ rows, names }: { rows: Row[]; names: Names }) {
  return (
    <div className="tests">
      <div className="tests-axis">
        <DoublingAxis />
      </div>
      <ul>
        {rows.map((row) => (
          <OneRow key={row.id} row={row} name={names(row.country)} />
        ))}
      </ul>
    </div>
  );
}

function OneRow({ row, name }: { row: Row; name: string }) {
  const { open, flip, ref } = useOpen(row.id);
  const panel = useId();
  const { word, because } = row.ban ? enforced(row) : says(row);
  const unclear = word === UNCLEAR;
  // What "Can't tell" means is at the top of the page, so only a row that says more than that gives its reason here.
  const why = !unclear;
  return (
    <li id={row.id} ref={ref} className="test">
      <div className="test-line" onClick={flip}>
        <div className="test-what">
          <h3>
            <Opener open={open} panel={panel}>
              <b>{name}</b> {row.year}
            </Opener>
          </h3>
          {counts(row) && <p>{counts(row)}</p>}
          <p className="note">{policy(row)}</p>
        </div>
        <DoublingAxis />
        <Drawn row={row} />
        <p className="test-word" data-unclear={unclear || undefined}>
          {word}
        </p>
        {why && <p className="test-why note">{because}</p>}
      </div>
      <div id={panel} hidden={!open}>
        {open && <Opened row={row} name={name} because={why ? undefined : because} />}
      </div>
    </li>
  );
}

/** For the keyboard and for screen readers. The row around it has the `flip`. */
export const Opener = ({ open, panel, children }: { open: boolean; panel: string; children: ReactNode }) => (
  <button type="button" className="opener" aria-expanded={open} aria-controls={panel}>
    <span>{children}</span>
    <Down />
  </button>
);
