// Sizes of things on the page: how wide a box is, and how wide a word will be.
import { useLayoutEffect, useState, useSyncExternalStore, type RefObject } from "react";

/** The size of an element, kept up to date. 0 until it is on the page. */
export function useSize(ref: RefObject<HTMLElement | null>): { width: number; height: number } {
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const look = () => {
      const [width, height] = [element.clientWidth, element.clientHeight];
      setSize((old) => (old.width === width && old.height === height ? old : { width, height }));
    };
    look();
    const watcher = new ResizeObserver(look);
    watcher.observe(element);
    return () => watcher.disconnect();
  }, [ref]);
  return size;
}

let pen: CanvasRenderingContext2D | null | undefined;
/** The width of a word in pixels, without putting it on the page. `font` is written as in CSS. */
export function textWidth(text: string, font: string): number {
  pen ??= document.createElement("canvas").getContext("2d");
  if (!pen) return text.length * 9;
  pen.font = font;
  return pen.measureText(text).width;
}

/** False until the site's own typefaces are ready, because widths measured before that are wrong. */
export function useFontsReady(): boolean {
  return useSyncExternalStore(
    (tell) => {
      document.fonts.addEventListener("loadingdone", tell);
      return () => document.fonts.removeEventListener("loadingdone", tell);
    },
    () => document.fonts.check("600 14px Archivo") && document.fonts.check('800 68px "Stick No Bills"'),
  );
}

const narrow = typeof matchMedia === "undefined" ? undefined : matchMedia("(max-width: 699px)");
/** True where the phone's layout applies. The same width as in style.css. */
export function useNarrow(): boolean {
  return useSyncExternalStore(
    (tell) => {
      narrow?.addEventListener("change", tell);
      return () => narrow?.removeEventListener("change", tell);
    },
    () => narrow?.matches ?? false,
  );
}
