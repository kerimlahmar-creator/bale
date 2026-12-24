// Where someone points in a drawing, with a mouse or with a finger.
import { useEffect, useState, type Dispatch, type MouseEvent, type PointerEvent, type SetStateAction } from "react";

/** Something that is opened by pointing at it. A finger can't leave it the way a mouse does, so the next touch and scrolling close it. */
export function useOpened<T>(): [T | undefined, Dispatch<SetStateAction<T | undefined>>] {
  const [open, setOpen] = useState<T>();
  const isOpen = open !== undefined;
  useEffect(() => {
    if (!isOpen) return;
    const close = (e: Event) => {
      if (!(e instanceof PointerEvent && e.pointerType === "mouse")) setOpen(undefined);
    };
    const until = ["scroll", "pointerdown"];
    for (const event of until) addEventListener(event, close, { passive: true });
    return () => until.forEach((event) => removeEventListener(event, close));
  }, [isOpen]);
  return [open, setOpen];
}

/**
 * The place pointed at, in pixels from the corner of the element that gets these handlers. A mouse only has to be over
 * it. A finger taps, or moves sideways if the element has `touch-action: pan-y`.
 */
export function usePoint() {
  const [at, setAt] = useOpened<{ x: number; y: number }>();
  const look = (e: MouseEvent<HTMLElement>) => {
    const { left, top } = e.currentTarget.getBoundingClientRect();
    setAt({ x: e.clientX - left, y: e.clientY - top });
  };
  const leave = (e: PointerEvent) => e.pointerType === "mouse" && setAt(undefined);
  return [at, { onPointerMove: look, onClick: look, onPointerLeave: leave }] as const;
}
