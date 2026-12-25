// Movement that answers what someone did. With "reduce motion" on, everything jumps straight to the end.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

const calm = typeof matchMedia === "undefined" ? undefined : matchMedia("(prefers-reduced-motion: reduce)");
export function useCalm(): boolean {
  return useSyncExternalStore(
    (tell) => {
      calm?.addEventListener("change", tell);
      return () => calm?.removeEventListener("change", tell);
    },
    () => calm?.matches ?? true,
  );
}

/** Fast at first, then settling. */
export const settle = (t: number) => 1 - (1 - t) ** 3;

type Amounts = Record<string, number>;

/**
 * Slides numbers to their new values in 0.3 seconds. Names that are new grow from nothing, and names that are gone
 * shrink to nothing before they leave. A new `scene` starts at its values, with no sliding.
 */
export function useSliding(goal: Amounts, scene = "", ms = 300): Amounts {
  const [shown, setShown] = useState({ scene, amounts: goal });
  // Another scene starts where it is going. Without this, the old amounts of a scene would be back when a reader returns to it.
  if (shown.scene !== scene) setShown({ scene, amounts: goal });
  const now = useRef({ scene, amounts: goal });
  const still = useCalm();
  const key = JSON.stringify(goal);
  useEffect(() => {
    const to = JSON.parse(key) as Amounts;
    if (now.current.scene !== scene) now.current = { scene, amounts: to };
    const from = now.current.amounts;
    const names = [...new Set([...Object.keys(from), ...Object.keys(to)])];
    if (names.every((n) => from[n] === to[n])) return;
    const began = performance.now();
    let frame = requestAnimationFrame(function step(time) {
      const t = still ? 1 : Math.min(1, Math.max(0, (time - began) / ms));
      const k = settle(t);
      const amounts = t === 1 ? to : Object.fromEntries(names.map((n) => [n, (from[n] ?? 0) + ((to[n] ?? 0) - (from[n] ?? 0)) * k]));
      now.current = { scene, amounts };
      setShown(now.current);
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [key, ms, scene, still]);
  return shown.scene === scene ? shown.amounts : goal;
}
