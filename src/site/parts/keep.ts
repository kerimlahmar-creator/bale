// What a browser forgets when it leaves a page: where the reader stood, what was open, and which country was on the globe.

/** Set while the page stands where the reader left it, and not where its address leads. */
let returning = false;

/** For the `ref` of a part that has an `id`. The browser looks for "#found" before the page is drawn, so this goes there again. */
export const arrive = (part: HTMLElement | null): void => {
  if (part && !returning && location.hash === `#${part.id}`) part.scrollIntoView();
};

/** For what a reader can open on a page. `wasOpen` is only true for somebody who comes back to it. */
export const keepOpen = (id: string, open: boolean): void => void kept(`open ${id}`, open ? "yes" : "");
export const wasOpen = (id: string): boolean => returning && kept(`open ${id}`) === "yes";

/** For as long as the tab is open. A browser can refuse to keep anything, and then a page starts as it does for a new reader. */
function kept(what: string, write?: string): string {
  try {
    if (write !== undefined) sessionStorage.setItem(what, write);
    return sessionStorage.getItem(what) ?? "";
  } catch {
    return "";
  }
}

/**
 * After Back, or when the page is loaded again, the browser scrolls to where the reader was. But it does so before the
 * page is drawn, when there is little to scroll. So this waits until the page is tall enough again.
 */
export function keepPlace(): void {
  // Not in the state of the address: Chrome forgets what is written there while a page is loaded again.
  const place = () => `stood ${location.href}`;
  addEventListener("pagehide", () => kept(place(), String(Math.round(scrollY))));
  const [arrival] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  const stood = kept(place());
  if (!stood || !arrival || arrival.type === "navigate") return;
  returning = true;
  const page = document.documentElement;
  let rest: ReturnType<typeof setTimeout> | undefined;
  const size = new ResizeObserver(() => {
    if (page.scrollHeight - innerHeight < Number(stood)) return;
    scrollTo(0, Number(stood));
    // Whatever arrives a little later moves the page again.
    clearTimeout(rest);
    rest = setTimeout(stop, 1000);
  });
  const stop = () => size.disconnect();
  size.observe(document.body);
  // Not if the reader has started to do something, or if the page has become shorter for good.
  for (const type of ["wheel", "touchstart", "pointerdown", "keydown"]) addEventListener(type, stop, { once: true, passive: true });
  setTimeout(stop, 10_000);
}

const GLOBE = "globe";
/** `view` is the part of the address after the "?", with it. */
export const keepGlobe = (view: string): void => void kept(GLOBE, view);

/** The menu of the other pages leads back to the country that was on the globe, in this tab. */
export function leadBack(): void {
  const link = document.querySelector<HTMLAnchorElement>("nav a:not([aria-current])");
  if (!link || document.documentElement.dataset.page === "globe") return;
  const start = link.getAttribute("href")!;
  // Also when the page comes back as it was, with another country picked in the meantime.
  const set = () => link.setAttribute("href", start.replace(/\?.*/, "") + kept(GLOBE));
  addEventListener("pageshow", set);
  set();
}
