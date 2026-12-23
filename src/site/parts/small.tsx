// Small parts that every page can use.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toCsv } from "../rows.ts";
import { textStart, textWidth, useFont, useSize } from "./measure.ts";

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

/** Shows only if the wait is long enough to notice. As the first thing on a page, it takes over from "Loading." in style.css. */
export function Waiting({ children }: { children: ReactNode }) {
  const [delay] = useState(() => (document.querySelector("main:empty") ? Math.max(0, 500 - performance.now()) : 400));
  return (
    <p className="notice waiting" style={{ animationDelay: `${delay}ms` }}>
      {children}
    </p>
  );
}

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
/**
 * The big stencil name. It takes the largest of `sizes` that fits on one line, or wraps at the smallest. Its first
 * letter lines up with the left edge of what is under it. It is the page's heading, unless `as` says otherwise.
 */
export function PlaceName({ children, sizes, as: Tag = "h1" }: { children: string; sizes: number[]; as?: "h1" | "p" }) {
  const [box, { width }] = useSize();
  const fonts = useFont(STENCIL);
  const { at100, start } = useMemo(() => {
    const word = children.toUpperCase();
    return fonts ? { at100: textWidth(word, STENCIL), start: textStart(word, STENCIL) / 100 } : { at100: 0, start: 0 };
  }, [children, fonts]);
  const size = sizes.find((s) => (at100 * s) / 100 <= width) ?? sizes.at(-1);
  return (
    <Tag ref={box} className="place" style={{ "--place": `${size}px`, textIndent: `${-start}em` }}>
      {children}
    </Tag>
  );
}
