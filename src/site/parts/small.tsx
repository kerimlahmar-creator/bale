// Small parts that every page can use.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { paint, type Color } from "../places.ts";
import { toCsv } from "../rows.ts";
import { textStart, textWidth, useFont, useSize } from "./measure.ts";

/** A link to another view of the same page. A plain click goes there without loading the page again. */
export function Go({ to, onGo, children }: { to: string; onGo: () => void; children: ReactNode }) {
  return (
    <a
      href={to}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return; // opens a new tab, as any link would
        e.preventDefault();
        onGo();
      }}
    >
      {children}
    </a>
  );
}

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
    <>
      <p className="notice waiting" style={{ animationDelay: `${delay}ms` }}>
        {children}
      </p>
      <Late what="This" />
    </>
  );
}

/** Some downloads never end and never fail. After this long the page says so. */
const LONG = 15_000;
/**
 * Put it on a page for as long as something loads. What still arrives is used. Trying again loads the page again, which
 * is the only thing that ends a request that hangs, and the address brings back the same view.
 */
export function Late({ what }: { what: string }) {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const wait = setTimeout(() => setLate(true), LONG);
    return () => clearTimeout(wait);
  }, []);
  return (
    late && (
      <div className="notice" role="alert">
        <p>{what} is taking long. You can keep waiting, or try again.</p>
        <button type="button" className="button" onClick={() => location.reload()}>
          Try again
        </button>
      </div>
    )
  );
}

/**
 * A tooltip above a point in a drawing, pushed sideways so that it never leaves it. A drawing that is `clipped` hides
 * what goes over its edges. So there it goes under a point near the top, and stays clear of the sides.
 */
type TipProps = {
  x: number;
  y: number;
  width: number;
  title: string;
  clipped?: boolean;
  /** Another place for it, once its size is known. */
  place?: (own: { width: number; height: number }) => { left: number; top: number };
  children: ReactNode;
};
export function Tip({ x, y, width, title, clipped, place, children }: TipProps) {
  const [box, own] = useSize();
  const [wide, high] = [own.width + 4, own.height + 4]; // with its border
  const above = y - high - 12;
  const side = clipped ? 6 : 0;
  return (
    <div
      ref={box}
      className="tip"
      style={{
        ...(place?.({ width: wide, height: high }) ?? {
          left: Math.max(side, Math.min(width - wide - side, x - wide / 2)),
          top: clipped && above < 0 ? y + 20 : above,
        }),
        width: "max-content", // or it would get narrower near the right edge
        maxWidth: width - 2 * side,
        whiteSpace: "normal",
        visibility: own.width ? "visible" : "hidden",
      }}
    >
      <b>{title}</b>
      {children}
    </div>
  );
}

/** What a color stands for. */
export type Meaning = { name: string; color: Color };
/** For a list with the class "key". */
export const Colors = ({ of }: { of: Meaning[] }) =>
  of.map((c) => (
    <li key={c.name}>
      <i className="swatch" style={{ "--swatch": paint(c.color) }} />
      {c.name}
    </li>
  ));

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
    <Tag ref={box} className="place" data-accents={children.normalize("NFD") !== children || undefined} style={{ "--place": `${size}px`, textIndent: `${-start}em` }}>
      {children}
    </Tag>
  );
}
