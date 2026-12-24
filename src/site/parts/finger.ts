// For a slider that lies in the way of someone who scrolls the page with a finger.
import { useRef, type PointerEvent } from "react";

/** A finger has to move this far, in pixels, before it is clear where it is going. */
const CLEAR = 6;

/**
 * A finger that lands on a slider may only want to scroll the page, and then nothing may change. So it has the handle
 * once it moves more sideways than up or down, or when it lifts again without having moved, which the browser calls a
 * click. A mouse has the handle at once.
 */
export function useFinger<T>(onSlide: (value: T) => void) {
  const finger = useRef<{ x: number; y: number; sideways?: boolean; /** Where a tap would put the handle. */ tap?: { value: T } }>(undefined);
  return {
    /** For the slider's `onValueChange`. */
    change(value: T, { reason }: { reason: string }) {
      const held = finger.current;
      const byHand = reason === "track-press" || reason === "drag";
      if (!byHand || !held || held.sideways) onSlide(value);
      else if (reason === "track-press") held.tap = { value };
    },
    /** For its control. */
    watch: {
      onPointerDown: (e: PointerEvent) => void (finger.current = e.pointerType === "mouse" ? undefined : { x: e.clientX, y: e.clientY }),
      onPointerMove(e: PointerEvent) {
        const held = finger.current;
        if (!held || held.sideways !== undefined) return;
        const [across, along] = [Math.abs(e.clientX - held.x), Math.abs(e.clientY - held.y)];
        if (Math.max(across, along) > CLEAR) held.sideways = across > along;
      },
      // The browser has begun to scroll. A finger that already has the handle keeps it.
      onPointerCancel: () => void (finger.current && (finger.current.sideways ??= false)),
      onClick() {
        const { sideways, tap } = finger.current ?? {};
        if (sideways === undefined && tap) onSlide(tap.value);
      },
    },
  };
}
