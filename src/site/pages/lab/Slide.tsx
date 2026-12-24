// A line to drag along. It always has another way to the same number: the arrow keys, a click on the line, or a box to type in.
import { Slider } from "@base-ui/react/slider";
import { useRef, useState, type PointerEvent } from "react";
import { readNumber } from "./form.ts";

type Props = {
  /** For screen readers, which hear it with the value. */
  label: string;
  value: number;
  least?: number;
  most: number;
  step: number;
  /** For Page Up and Page Down. */
  large: number;
  /** The value in words: "35% of the price". */
  say: string;
  /** A tick under the line, such as today's tariff. The line is thick from there to the handle. */
  mark?: { at: number; text: string };
  /** What the two ends of the line stand for: "Slowly" and "Quickly". */
  ends: [string, string];
  onSlide: (value: number) => void;
};

/** Where the middle of the handle is. The handle is 24 px wide and stops at the ends of the line. */
const place = (share: number) => `calc(12px + (100% - 24px) * ${share})`;

export function Slide({ label, value, least = 0, most, step, large, say, mark, ends, onSlide }: Props) {
  const inside = (x: number) => Math.min(most, Math.max(least, x));
  const share = (x: number) => (inside(x) - least) / (most - least);
  const at = mark && share(mark.at);
  const [from, to] = [at ?? 0, share(value)].sort((a, b) => a - b) as [number, number];
  const { change, watch } = useFinger(onSlide);
  return (
    <Slider.Root className="slide" value={inside(value)} min={least} max={most} step={step} largeStep={large} thumbAlignment="edge" onValueChange={change}>
      <Slider.Control className="slide-control" {...watch}>
        <Slider.Track className="slide-line">
          {mark && <i className="slide-moved" style={{ left: place(from), width: `calc((100% - 24px) * ${to - from})` }} />}
          <Slider.Thumb className="slide-thumb" aria-label={label} getAriaValueText={() => say} />
        </Slider.Track>
      </Slider.Control>
      <div className="slide-marks">
        {at !== undefined && (
          <>
            <i style={{ left: place(at) }} />
            {/* The word leans inward near the ends, so that it never sticks out. */}
            <span style={{ left: place(at), transform: `translateX(${-at * 100}%)` }}>{mark!.text}</span>
          </>
        )}
        {/* The ends make room for it. A screen reader hears them with the slider. */}
        {ends.map((text, n) => (Math.abs((at ?? 0.5) - n) > 0.3 ? <span key={n} className="slide-end" aria-hidden="true" style={n ? { right: 0 } : { left: 0 }}>{text}</span> : null))}
      </div>
    </Slider.Root>
  );
}

/** A finger has to move this far, in pixels, before it is clear where it is going. */
const CLEAR = 6;

/**
 * A finger that lands on the line may only want to scroll the page, and then nothing may change. So it has the handle
 * once it moves more sideways than up or down, or when it lifts again without having moved, which the browser calls a
 * click. A mouse has the handle at once.
 */
function useFinger(onSlide: Props["onSlide"]) {
  const finger = useRef<{ x: number; y: number; sideways?: boolean; /** Where a tap would put the handle. */ tap?: number }>(undefined);
  return {
    change(next: number, { reason }: Slider.Root.ChangeEventDetails) {
      const held = finger.current;
      const byHand = reason === "track-press" || reason === "drag";
      if (!byHand || !held || held.sideways) onSlide(next);
      else if (reason === "track-press") held.tap = next;
    },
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
        if (sideways === undefined && tap !== undefined) onSlide(tap);
      },
    },
  };
}

type BoxProps = {
  label: string;
  value: number;
  least?: number;
  most: number;
  step: number;
  /** For the arrow keys with Shift. */
  large: number;
  format: Intl.NumberFormatOptions & { maximumFractionDigits: number };
  /** `asked` is what was typed, if it is beyond one end and `value` is that end. */
  onType: (value: number, asked?: number) => void;
};

/**
 * A number to type. It takes "1.5" and "1,5", and nothing but numbers. What is typed stays as it is until the reader
 * leaves the box, which then shows the number in use. An empty box changes nothing.
 */
export function NumberBox({ label, value, least = 0, most, step, large, format, onType }: BoxProps) {
  const [typed, setTyped] = useState<string>();
  const use = (x: number) => {
    const inside = Math.min(most, Math.max(least, x));
    // With no more digits than the box shows, so that it never hides a part of the number in use.
    onType(+inside.toFixed(format.maximumFractionDigits), inside === x ? undefined : x);
  };
  return (
    <input
      type="text"
      className="number-box"
      aria-label={label}
      autoComplete="off"
      // A phone's number keys have no minus.
      inputMode={least < 0 ? "text" : "decimal"}
      value={typed ?? value.toLocaleString("en-US", format)}
      onChange={(e) => {
        const text = e.target.value.replace(/[^\d.,\s−-]/g, "");
        setTyped(text);
        const x = readNumber(text);
        if (x !== undefined) use(x);
      }}
      onBlur={() => setTyped(undefined)}
      onKeyDown={(e) => {
        const way = { ArrowUp: 1, ArrowDown: -1 }[e.key];
        if (e.key === "Enter") setTyped(undefined);
        if (!way) return;
        e.preventDefault();
        setTyped(undefined);
        use(value + way * (e.shiftKey ? large : step));
      }}
    />
  );
}

/** Says that the number someone typed is beyond a limit. It is read out, and takes no room while there is nothing to say. */
export const Limit = ({ children }: { children?: string }) => (
  <p className={children ? "limit" : "unseen"} role="status">
    {children}
  </p>
);
