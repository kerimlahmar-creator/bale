// The new tariff: a number to type, % or $ a kilo, and a line to drag along. A rule can have two parts.
import { useEffect, useRef, useState } from "react";
import type { Duty } from "../../../model/types.ts";
import { Either } from "../../parts/Either.tsx";
import { percent } from "../../numbers.ts";
import { inOnePart, mainPart, partsOf, sameDuty, type Part } from "./form.ts";
import { ruleInWords } from "./say.ts";
import { Limit, NumberBox, Slide } from "./Slide.tsx";

type Props = {
  duty: Duty;
  /** What they charged before, if they all charged the same. */
  now?: Duty;
  /** What a kilo costs them at the border on average, in dollars. */
  price?: number;
  /** What to know about the tariff they have now. */
  notes: string[];
  /** It takes the place of the button that asked for it. The keyboard was on that. */
  asked: boolean;
  onSet: (duty: Duty) => void;
};

const UNITS: { value: Part; text: string }[] = [
  { value: "percent", text: "%" },
  { value: "perKg", text: "$ a kilo" },
];
const RULES: { value: Duty["rule"]; text: string }[] = [
  { value: "max", text: "The higher one" },
  { value: "sum", text: "Both added up" },
];
/** `line` is as far as the slider goes, `further` by how much it grows for a higher tariff, and `typed` as far as the box does. */
const SCALE = {
  percent: { name: "% of the price", line: 100, further: 50, typed: 1000, step: 1, large: 10, format: { maximumFractionDigits: 2 } },
  perKg: { name: "dollars a kilo", line: 5, further: 5, typed: 100, step: 0.05, large: 0.5, format: { minimumFractionDigits: 2, maximumFractionDigits: 3 } },
} satisfies Record<Part, { format: Intl.NumberFormatOptions } & Record<string, unknown>>;
const NONE: Duty = { percent: 0, perKg: 0, rule: "sum" };

const read = (duty: Duty, part: Part) => (part === "percent" ? +(duty.percent * 100).toFixed(4) : duty.perKg);
/** "e-2" and not "/ 100", so that it is the very number that a link gives back. */
const write = (duty: Duty, part: Part, x: number): Duty => ({ ...duty, [part]: part === "percent" ? Number(`${x}e-2`) : x });

export function Rule({ duty, now, price, notes, asked, onSet }: Props) {
  const field = useRef<HTMLDivElement>(null);
  // It goes on to the slider: a box to type in would open a phone's keyboard over the answer. The handle is hidden for a
  // moment, until it has been measured.
  useEffect(() => {
    if (!asked) return;
    const wait = setTimeout(() => field.current?.querySelector<HTMLElement>("[type=range]")?.focus({ preventScroll: true }));
    return () => clearTimeout(wait);
  }, [asked]);
  // A part that is dragged down to nothing keeps its line, so what is shown can't be read off the tariff alone.
  const [mine, setMine] = useState<{ duty: Duty; parts: Part[] }>();
  const parts = mine && sameDuty(mine.duty, duty) ? mine.parts : partsOf(duty);
  /** Why the number in use is not the one that was typed. It goes as soon as the tariff is another one. */
  const [limit, setLimit] = useState<{ duty: Duty; text: string }>();
  const beyond = limit && sameDuty(limit.duty, duty) ? limit.text : undefined;
  /** How far the sliders go while the reader is at them. If one got shorter on the way down, its handle would run off. */
  const [held, setHeld] = useState<{ duty: Duty; most: Partial<Record<Part, number>> }>();
  const goes = held && sameDuty(held.duty, duty) ? held.most : {};
  const set = (next: Duty, shown = parts, { text, most = {} }: { text?: string; most?: typeof goes } = {}) => {
    setMine({ duty: next, parts: shown });
    setLimit(text ? { duty: next, text } : undefined);
    setHeld({ duty: next, most });
    onSet(next);
  };
  const only = parts.length === 1 ? parts[0]! : undefined;
  const main = now && mainPart(now, price);
  /** The part that stays when the other one goes. */
  const kept = mainPart(duty, price) ?? "percent";

  const partOf = (part: Part) => {
    const { name, line, further, typed, step, large, format } = SCALE[part];
    const [value, today] = [read(duty, part), now && read(now, part)];
    const reach = (x: number) => (x > line ? Math.ceil(x / further) * further : line);
    const most = Math.max(reach(value), reach(today ?? 0), goes[part] ?? 0);
    const marked = today !== undefined && (only ? main === part || sameDuty(now!, NONE) : partsOf(now!).includes(part));
    const type = (x: number, asked?: number) => {
      const highest = ruleInWords(write(NONE, part, typed)).replaceAll(" ", "\u00A0");
      const text = asked === undefined ? undefined : asked < 0 ? "A tariff can’t be below zero, so the model used 0." : `The lab goes up to ${highest}, so the model used that.`;
      set(write(duty, part, x), parts, { text, most: { ...goes, [part]: undefined } });
    };
    return (
      <div key={part} className="rule-part">
        <div className="rule-row">
          <NumberBox label={`New tariff, ${name}`} value={value} most={typed} step={step} large={large} format={format} onType={type} />
          {only ? (
            <Either label="Measured in" value={part} choices={UNITS} onPick={(unit) => unit !== part && set(inOnePart(duty, unit, price), [unit])} />
          ) : (
            <span>{part === "percent" ? "% of the price" : "$ a kilo"}</span>
          )}
        </div>
        <Slide
          label={`New tariff, ${name}`}
          value={value}
          most={most}
          step={step}
          large={large}
          say={ruleInWords(write(NONE, part, value))}
          mark={marked ? { at: today, text: "Before" } : undefined}
          ends={part === "percent" ? ["0%", percent(most / 100)] : ["$0", `$${most}`]}
          onSlide={(x) => set(write(duty, part, x), parts, { most: { ...goes, [part]: most } })}
        />
      </div>
    );
  };

  return (
    <div className="field" ref={field}>
      <div className="field-top">
        <span className="label">New tariff</span>
        {only ? (
          <button type="button" className="textlink" onClick={() => set({ ...duty, rule: "max" }, ["percent", "perKg"])}>
            {only === "percent" ? "Also charge by the kilo" : "Also charge a %"}
          </button>
        ) : (
          <button type="button" className="textlink" onClick={() => onePart(inOnePart(duty, kept, undefined))}>
            {`Only charge ${kept === "percent" ? "a %" : "by the kilo"}`}
          </button>
        )}
      </div>
      {parts.map(partOf)}
      {!only && <Either label="Which part counts" value={duty.rule} choices={RULES} onPick={(rule) => set({ ...duty, rule }, parts, { most: goes })} />}
      <Limit>{beyond}</Limit>
      <p className="note">{[beyond ? "" : note(), ...notes].join(" ")}</p>
    </div>
  );

  function onePart(next: Duty) {
    set(next, partsOf(next));
  }
  function note(): string {
    if (!only) return `They pay ${ruleInWords(duty)}.`;
    if (only === "percent" || !price || !duty.perKg) return "";
    return `About ${percent(duty.perKg / price)} of the average price at the border.`;
  }
}
