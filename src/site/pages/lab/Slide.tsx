// A line to drag along. It always has another way to the same number: the arrow keys, a click on the line, or a box to type in.
import { NumberField } from "@base-ui/react/number-field";
import { Slider } from "@base-ui/react/slider";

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
  onSlide: (value: number) => void;
};

/** Where the middle of the handle is. The handle is 24 px wide and stops at the ends of the line. */
const place = (share: number) => `calc(12px + (100% - 24px) * ${share})`;

export function Slide({ label, value, least = 0, most, step, large, say, mark, onSlide }: Props) {
  const inside = (x: number) => Math.min(most, Math.max(least, x));
  const share = (x: number) => (inside(x) - least) / (most - least);
  const at = mark && share(mark.at);
  const [from, to] = [at ?? 0, share(value)].sort((a, b) => a - b) as [number, number];
  return (
    <Slider.Root className="slide" value={inside(value)} min={least} max={most} step={step} largeStep={large} thumbAlignment="edge" onValueChange={onSlide}>
      <Slider.Control className="slide-control">
        <Slider.Track className="slide-line">
          {mark && <i className="slide-moved" style={{ left: place(from), width: `calc((100% - 24px) * ${to - from})` }} />}
          <Slider.Thumb className="slide-thumb" aria-label={label} getAriaValueText={() => say} />
        </Slider.Track>
      </Slider.Control>
      {at !== undefined && (
        <div className="slide-marks">
          <i style={{ left: place(at) }} />
          {/* The word leans inward near the ends, so that it never sticks out. */}
          <span style={{ left: place(at), transform: `translateX(${-at * 100}%)` }}>{mark!.text}</span>
        </div>
      )}
    </Slider.Root>
  );
}

type BoxProps = {
  label: string;
  value: number;
  least?: number;
  most: number;
  step: number;
  large: number;
  format: Intl.NumberFormatOptions;
  onType: (value: number) => void;
};

/** An empty box changes nothing, so the last number stays until there is a new one. */
export function NumberBox({ label, value, least = 0, most, step, large, format, onType }: BoxProps) {
  return (
    <NumberField.Root
      value={value}
      min={least}
      max={most}
      step={step}
      smallStep={step}
      largeStep={large}
      format={format}
      locale="en-US"
      className="number-box"
      onValueChange={(next) => next !== null && next !== value && onType(next)}
    >
      <NumberField.Input aria-label={label} />
    </NumberField.Root>
  );
}
