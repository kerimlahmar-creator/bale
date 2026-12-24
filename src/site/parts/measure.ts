// Sizes of things on the page: how wide a box is, and how wide a word will be.
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

/** The size of an element, kept up to date, and the `ref` to give that element. 0 until it is on the page. */
export function useSize() {
  const [size, setSize] = useState({ width: 0, height: 0 });
  // React calls this when the element arrives, which can be later than the component: a page waits for its data first.
  const ref = useCallback((element: HTMLElement | null) => {
    if (!element) return;
    const look = () => {
      const [width, height] = [element.clientWidth, element.clientHeight];
      setSize((old) => (old.width === width && old.height === height ? old : { width, height }));
    };
    look();
    const watcher = new ResizeObserver(look);
    watcher.observe(element);
    return () => watcher.disconnect();
  }, []);
  return [ref, size] as const;
}

let pen: CanvasRenderingContext2D | null | undefined;
/** Measures a word in pixels, without putting it on the page. `font` is written as in CSS. */
function measure(text: string, font: string): TextMetrics | undefined {
  pen ??= document.createElement("canvas").getContext("2d");
  if (!pen) return undefined;
  pen.font = font;
  return pen.measureText(text);
}
/** How wide Archivo's narrower letters are next to its normal ones, at most. */
const NARROWER = [["semi-condensed", 0.92], ["condensed", 0.84]] as const;
export function textWidth(text: string, font: string): number {
  const width = measure(text, font)?.width ?? text.length * 9;
  const narrower = NARROWER.find(([name]) => font.includes(name));
  // Safari's canvas gives narrower letters the width of normal ones.
  return narrower && measure(text, font.replace(narrower[0], "normal"))?.width === width ? width * narrower[1] : width;
}
/** The empty strip that a typeface leaves before the first letter. In large type it looks like a mistake. */
export const textStart = (text: string, font: string): number => -(measure(text, font)?.actualBoundingBoxLeft ?? 0);

/**
 * 0 until a typeface can be measured, because widths measured before that are wrong. After two seconds, or if it can't
 * be had, words are measured in the typeface that shows instead, and again if it still arrives.
 */
export function useFont(font: string): 0 | 1 | 2 {
  const [state, setState] = useState<0 | 1 | 2>(() => (document.fonts.check(font) ? 2 : 0));
  const here = state === 2;
  useEffect(() => {
    if (here) return;
    let left = false;
    const without = () => left || setState((old) => old || 1);
    const late = setTimeout(without, 2000);
    document.fonts.load(font).then(() => left || setState(2), without);
    return () => {
      left = true;
      clearTimeout(late);
    };
  }, [font, here]);
  return state;
}

/** What a media query says now, for sizes that CSS can't set. Make `list` once, outside the component. */
export const media = (query: string) => (typeof matchMedia === "undefined" ? undefined : matchMedia(query));
export function useMedia(list: MediaQueryList | undefined): boolean {
  return useSyncExternalStore(
    (tell) => {
      list?.addEventListener("change", tell);
      return () => list?.removeEventListener("change", tell);
    },
    () => list?.matches ?? false,
  );
}
const narrow = media("(max-width: 699px)");
/** True where the phone's layout applies. The same width as in style.css. */
export const useNarrow = (): boolean => useMedia(narrow);
