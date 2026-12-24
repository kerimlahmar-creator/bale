// Writes the address, and lets the Back button of a phone close a list or a sheet that lies over the page, as in an app.
import { useEffect, useEffectEvent } from "react";
import { useNarrow } from "./measure.ts";

/**
 * What lies over the page has a step of its own in the browser's history. `address` is what the page has come to since,
 * `step` whether that is a new page, and `scrolled` where the page stood. Without `close` it is closed already.
 */
let over: { address: string; step: boolean; scrolled: number; close?: () => void } | undefined;
let closing: ReturnType<typeof setTimeout> | undefined;
/** Browsers stop a page that writes its address many times a second, so a moving slider waits until it rests. */
const REST = 300;
let waiting: { address: string; timer: ReturnType<typeof setTimeout> } | undefined;
const readers = new Set<() => void>();

/** Back or Forward. The one listener for it: Chrome calls several in the order they came, and here the order matters. */
function moved() {
  const was = over;
  over = undefined;
  clearTimeout(closing);
  was?.close?.();
  // Only the step of the list has been taken back. The page under it stays as it is, with what was picked in the meantime.
  if (was && (history.state as { under?: true } | null)?.under) history.replaceState(null, "", was.address);
  else {
    forget();
    for (const read of readers) read();
  }
}

function forget() {
  clearTimeout(waiting?.timer);
  waiting = undefined;
}
/** Before a new step, so that the one it follows ends with what was on screen. */
function settle() {
  if (waiting) writeAddress(waiting.address);
}

/** Calls `read` when Back or Forward has gone to another page. */
export function followAddress(read: () => void): () => void {
  addEventListener("popstate", moved); // adding it again changes nothing
  readers.add(read);
  return () => void readers.delete(read);
}

/** `step` is for a change that Back should undo. */
export function writeAddress(address: string, step = false) {
  if (step) settle();
  forget();
  if (over) {
    over = { ...over, address, step: over.step || step };
    history.replaceState(null, "", address);
  } else if (step) history.pushState(null, "", address);
  else history.replaceState(null, "", address);
}

/** For what changes many times a second. */
export function writeAddressAtRest(address: string) {
  forget();
  waiting = { address, timer: setTimeout(() => writeAddress(address), REST) };
}

export function useBack(open: boolean, close: () => void) {
  const phone = useNarrow();
  const onBack = useEffectEvent(close);
  useEffect(() => {
    if (!open || !phone) return;
    clearTimeout(closing);
    addEventListener("popstate", moved);
    if (!over) {
      settle();
      history.replaceState({ under: true }, "");
      history.pushState(null, "");
      over = { address: location.href, step: false, scrolled: scrollY };
    }
    over.close = () => onBack();
    return () => {
      if (!over) return;
      over.close = undefined;
      // Something was picked that is a new page, and the step is that page now.
      if (over.step) return void (over = undefined);
      // It was closed in another way, so its step has to go. Not at once: another list may be about to open.
      closing = setTimeout(() => {
        // Going back would scroll the page back too.
        if (over!.step || scrollY !== over!.scrolled) over = undefined;
        else history.back();
      });
    };
  }, [open, phone]);
}
