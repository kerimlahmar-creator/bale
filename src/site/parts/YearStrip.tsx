// Thirty years as thirty columns, which are also the slider for the year. The picked years are in ink.
import { Slider } from "@base-ui/react/slider";
import { useEffect, useState, type PointerEvent, type ReactNode } from "react";
import { isWhole, largest, reasons, yearLabel, type Doubts } from "../doubts.ts";
import { amount as inWords, type Unit } from "../numbers.ts";
import { followAddress } from "./back.ts";
import { useFinger } from "./finger.ts";
import { Play, Stop } from "./icons.tsx";
import { useSize } from "./measure.ts";
import "./strip.css";

type Props = {
  history: { year: number; amount: number }[];
  /** One year, or the earlier and the later of two. */
  years: number[];
  unit: Unit;
  /** What the columns are: "Used clothing Rwanda bought". */
  label: string;
  /** Above the columns. What a hollow one means is written after it. */
  title: ReactNode;
  /** Years to read with care. Their columns are hollow. */
  doubts: Doubts;
  /** Leave it out and the strip is only a picture. */
  onPick?: (years: number[]) => void;
  /** The data for the years picked is on the page. Playing waits for it. */
  ready?: boolean;
  /** Of the tallest column, in a picture that has little room. */
  high?: number;
};

const HEIGHT = 56;
/** A lower column has no room for a hole. It is pale instead. */
const HOLLOW = 6;
/** Under the columns, for the handle. */
const HANDLE = 8;
/** How long a dragged year has to stay put before its data is asked for. */
const PAUSE = 120;
/** How long every year stays while they play. */
const BEAT = 900;

export function YearStrip({ history, years, unit, label, title, doubts, onPick, ready = true, high = HEIGHT }: Props) {
  const [box, { width }] = useSize();
  const first = history[0]?.year ?? 0;
  const last = history.at(-1)?.year ?? 0;
  const most = largest(history, doubts);
  const tall = (amount: number) => (most ? Math.min(high, Math.max(amount > 0 ? 1.5 : 0, (amount / most) * (high - 2))) : 0);
  /** One that may be a mistake can be higher than the chart. Its outline has no top. */
  const beyond = (amount: number) => amount > most;
  const hollow = history.filter((h) => doubts[h.year] && tall(h.amount) >= HOLLOW).map((h) => h.year);
  const tooHigh = history.filter((h) => beyond(h.amount)).map((h) => h.year);
  const step = width / history.length;

  // The columns follow the finger at once, and the page follows when it rests.
  const [draft, setDraft] = useState<number[]>();
  const shown = draft ?? years;
  useEffect(() => {
    if (!draft) return;
    const wait = setTimeout(() => {
      onPick?.(draft);
      setDraft(undefined);
    }, PAUSE);
    return () => clearTimeout(wait);
  }, [draft, onPick]);

  // Playing shows one year after another: all that have a record, up to the last one that is final and complete.
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState<number>();
  const now = years.at(-1)!;
  const sound = history.filter((h) => h.amount > 0 && isWhole(h.year, doubts));
  const end = sound.at(-1)?.year ?? first;
  useEffect(() => {
    if (!playing || !ready) return;
    const wait = setTimeout(() => (now < end ? onPick?.([now + 1]) : setPlaying(false)), BEAT);
    return () => clearTimeout(wait);
  }, [playing, ready, now, end, onPick]);
  // Back returns to years that stand still, and they stay so.
  useEffect(() => followAddress(() => setPlaying(false)), []);
  function play() {
    if (playing) setPaused(now);
    // It goes on from where it was stopped, and starts over from anywhere else.
    else if (years.length > 1 || paused !== now || now >= end) onPick?.([sound[0]?.year ?? first]);
    setPlaying(!playing);
  }

  const finger = useFinger((value: number | readonly number[]) => {
    setPlaying(false);
    setDraft([...(value as number[])]);
  });
  const [over, setOver] = useState<number>();
  const point = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    const x = e.clientX - e.currentTarget.getBoundingClientRect().left;
    setOver(Math.min(history.length - 1, Math.max(0, Math.floor(x / step))));
  };
  const at = (year: number) => (year - first) * step;
  const say = (year: number) => `${yearLabel(year, doubts)}: ${inWords(history.find((h) => h.year === year)?.amount ?? 0, unit)}`;
  /** The handle someone has reached with the Tab key. Its tooltip shows without a mouse. */
  const [focused, setFocused] = useState<number>();
  const n = focused === undefined ? over : (shown[focused] ?? now) - first;
  const tip = n === undefined ? undefined : history[n];

  const columns = (
    <>
      {width > 0 && (
        <svg width={width} height={high} aria-hidden="true">
          {history.map((h) => {
            const y = high - tall(h.amount);
            const color = shown.includes(h.year) ? "var(--ink)" : "var(--offcut)";
            // An outline is drawn over its own edge, so it stands half its width further in.
            return hollow.includes(h.year) ? (
              <path
                key={h.year}
                d={`M${at(h.year) + 1.75},${high}V${beyond(h.amount) ? 0 : y + 0.75}${beyond(h.amount) ? "m" : "h"}${step - 3.5}${beyond(h.amount) ? ",0" : ""}V${high}`}
                fill="none"
                stroke={color}
                strokeWidth="1.5"
              />
            ) : (
              <rect key={h.year} x={at(h.year) + 1} y={y} width={step - 2} height={high - y} fill={color} fillOpacity={doubts[h.year] ? 0.5 : undefined} />
            );
          })}
          <path d={`M0,${high - 0.5}H${width}`} stroke="var(--ink)" />
        </svg>
      )}
      {tip && width > 0 && (
        <div className="tip" style={{ bottom: "calc(100% + 8px)", ...(n! < 15 ? { left: at(tip.year) } : { right: width - at(tip.year) - step }) }}>
          <b>{yearLabel(tip.year, tip.amount > 0 ? doubts : {})}</b>
          {tip.amount > 0 ? inWords(tip.amount, unit) : "no record"}
        </div>
      )}
    </>
  );
  return (
    <>
      <p className="titled strip-title">
        <span>{title}</span>
        {hollow.length > 0 && (
          <span className="note hollow">
            <i /> {reasons(hollow, doubts)}
            {tooHigh.length > 0 && `. ${tooHigh.join(" and ")} ${tooHigh.length > 1 ? "are" : "is"} too high for this chart`}
          </span>
        )}
      </p>
      <div className="strip">
      {onPick && (
        <button type="button" className="button strip-play" onClick={play} aria-label={playing ? "Stop" : "Play the years"}>
          {playing ? <Stop /> : <Play />}
        </button>
      )}
      <div ref={box} className="strip-box">
        {onPick ? (
          <Slider.Root
            aria-label="Years"
            value={shown}
            min={first}
            max={last}
            largeStep={5}
            minStepsBetweenValues={1}
            thumbCollisionBehavior="none"
            onValueChange={finger.change}
          >
            <Slider.Control
              className="strip-control"
              style={{ height: high + HANDLE, paddingInline: step / 2 }}
              {...finger.watch}
              onPointerMove={(e) => {
                finger.watch.onPointerMove(e);
                point(e);
              }}
              onPointerLeave={() => setOver(undefined)}
            >
              {columns}
              <Slider.Track className="strip-track">
                {shown.map((_, n) => (
                  <Slider.Thumb
                    key={n}
                    index={n}
                    className="strip-thumb"
                    style={{ width: Math.max(12, step - 2) }}
                    aria-label={`${shown.length < 2 ? "Year" : n ? "Later year" : "Earlier year"}. ${label}`}
                    getAriaValueText={(_, value) => say(value)}
                    onFocus={(e) => e.target.matches(":focus-visible") && setFocused(n)}
                    onBlur={() => setFocused(undefined)}
                  />
                ))}
              </Slider.Track>
            </Slider.Control>
          </Slider.Root>
        ) : (
          <div className="strip-control" style={{ height: high + HANDLE }}>
            {columns}
          </div>
        )}
        {width > 0 && <Labels {...{ shown, first, last, step, width }} />}
      </div>
      </div>
    </>
  );
}

/** The usual title. */
export const EveryYear = ({ unit }: { unit: Unit }) => (
  <>
    <b>Every year</b> in {unit === "tonnes" ? "tonnes" : "US dollars"}
  </>
);

/** The picked years under their columns, and the two ends wherever they don't touch those. */
function Labels({ shown, first, last, step, width }: { shown: number[]; first: number; last: number; step: number; width: number }) {
  const WORD = 36;
  const middle = (year: number) => (year - first + 0.5) * step;
  // Two years close together lean away from each other.
  const close = shown.length > 1 && middle(shown[1]!) - middle(shown[0]!) < WORD + 4;
  const left = (year: number, n: number) => {
    const x = middle(year) - WORD / 2 + (close ? (n ? 1 : -1) * ((WORD + 4 - (middle(shown[1]!) - middle(shown[0]!))) / 2) : 0);
    return Math.max(0, Math.min(width - WORD, x));
  };
  const taken = shown.map(left);
  // At an edge only one of them can give way.
  if (close) {
    taken[0] = Math.min(taken[0]!, width - 2 * WORD - 4);
    taken[1] = Math.max(taken[1]!, taken[0] + WORD + 4);
  }
  const free = (from: number, to: number) => taken.every((x) => x > to + 8 || x + WORD < from - 8);
  return (
    <p className="strip-years" aria-hidden="true">
      {free(0, WORD) && <span style={{ left: 0 }}>{first}</span>}
      {shown.map((year, n) => (
        <b key={n} style={{ left: taken[n], width: WORD }}>
          {year}
        </b>
      ))}
      {free(width - WORD, width) && <span style={{ right: 0 }}>{last}</span>}
    </p>
  );
}
