// A real table with an optional square of color beside each name. Every drawing on the site has one next to it.
import { useState, type ReactNode } from "react";
import { paint, type Color } from "../places.ts";
import { Go } from "./small.tsx";

export type TableRow = {
  id: string;
  name: string;
  color?: Color;
  /** One for each heading after the first. */
  cells: ReactNode[];
  /** Where its name leads. */
  href?: string;
};

type Props = {
  /** Read out by screen readers before the table. */
  caption: string;
  /** The first one is over the names. */
  head: string[];
  rows: TableRow[];
  /** The last line: totals. */
  foot?: string[];
  /** Show this many at first, with a button for the rest. */
  first?: number;
  /** More buttons, in one row with that one. */
  beside?: ReactNode;
  /** The row being pointed at, here or in a drawing. */
  marked?: string;
  onMark?: (id: string | undefined) => void;
  /** Follows the link of a row on the same page. */
  onOpen?: (id: string) => void;
};

export function Table({ caption, head, rows, foot, first = Infinity, beside, marked, onMark, onOpen }: Props) {
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, first);
  return (
    <>
      <table className="table">
        <caption className="unseen">{caption}</caption>
        <thead>
          <tr>
            {head.map((h, n) => (
              <th key={h} scope="col" className={n ? "number" : undefined}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {shown.map((r) => (
            <tr
              key={r.id}
              data-marked={marked === r.id || undefined}
              onPointerEnter={(e) => e.pointerType === "mouse" && onMark?.(r.id)}
              onPointerLeave={(e) => e.pointerType === "mouse" && onMark?.(undefined)}
            >
              <th scope="row">
                <span className="named">
                  {r.color && <i className="swatch" style={{ "--swatch": paint(r.color) }} />}
                  {r.href ? (
                    <Go to={r.href} onGo={() => onOpen?.(r.id)}>
                      {r.name}
                    </Go>
                  ) : (
                    r.name
                  )}
                </span>
              </th>
              {r.cells.map((c, n) => (
                <td key={n} className="number">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {foot && (
          <tfoot>
            <tr>
              {foot.map((c, n) =>
                n ? (
                  <td key={n} className="number">
                    {c}
                  </td>
                ) : (
                  <th key={n} scope="row">
                    {c}
                  </th>
                ),
              )}
            </tr>
          </tfoot>
        )}
      </table>
      {(rows.length > first || beside) && (
        <div className="buttons">
          {rows.length > first && (
            <button type="button" className="button" aria-expanded={all} onClick={() => setAll(!all)}>
              {all ? `Show the first ${first}` : `Show all ${rows.length}`}
            </button>
          )}
          {beside}
        </div>
      )}
    </>
  );
}
