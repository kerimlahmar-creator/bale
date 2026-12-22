// Small parts that every page can use.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toCsv } from "../rows.ts";
import { textWidth, useFont } from "./measure.ts";

/** What went wrong and what to do about it. */
export function Failed({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <div className="notice" role="alert">
      <p>{what} did not load. Check your connection and try again.</p>
      <button type="button" className="button" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}

/** Shows only if the wait is long enough to notice. */
export const Waiting = ({ children }: { children: ReactNode }) => <p className="notice waiting">{children}</p>;

/**
 * Read out by screen readers when it changes and then stays the same for a moment, so a moving slider is not read out.
 * What it says at first is on the page anyway, so that is not read out either.
 */
export function Said({ children }: { children: string }) {
  const first = useRef(children);
  const [said, setSaid] = useState("");
  useEffect(() => {
    const wait = setTimeout(() => setSaid((old) => (old || children !== first.current ? children : "")), 900);
    return () => clearTimeout(wait);
  }, [children]);
  return (
    <p className="unseen" aria-live="polite">
      {said}
    </p>
  );
}

/** Saves a CSV file made in the browser. `lines` is only called when the button is pressed. */
export function Download({ file, lines, children = "Download CSV" }: { file: string; lines: () => (string | number)[][]; children?: ReactNode }) {
  function save() {
    // The mark at the front tells Excel that the letters are UTF-8.
    const address = URL.createObjectURL(new Blob(["\uFEFF", toCsv(lines())], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href: address, download: file }).click();
    setTimeout(() => URL.revokeObjectURL(address), 1000);
  }
  return (
    <button type="button" className="button" onClick={save}>
      {children}
    </button>
  );
}

const STENCIL = '800 100px "Stick No Bills"';
/** The big stencil name. It takes the largest of `sizes` that fits on one line, or wraps at the smallest. */
export function PlaceName({ children, width, sizes }: { children: string; width: number; sizes: number[] }) {
  const fonts = useFont(STENCIL);
  const size = useMemo(() => {
    const at100 = fonts ? textWidth(children.toUpperCase(), STENCIL) : 0;
    return sizes.find((s) => (at100 * s) / 100 <= width) ?? sizes.at(-1);
  }, [children, fonts, sizes, width]);
  return (
    <h1 className="place" style={{ "--place": `${size}px` }}>
      {children}
    </h1>
  );
}
