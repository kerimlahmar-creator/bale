// The bale: a country's trade drawn as pressed cloth. Length is the amount, folds are the partners, wires are the scale.
// docs/research/design-references.md, parts 1.1 and 1.2.
import { useId, useMemo, useState, type ReactNode } from "react";
import { amount as inWords, onScale, percent, threeDigits, type Unit } from "../numbers.ts";
import { textWidth, useFont, useSize } from "../parts/measure.ts";
import { useSliding } from "../parts/motion.ts";
import { Colors, Tip, type Meaning } from "../parts/small.tsx";
import { paint, type Color } from "../places.ts";
import { cloth, endToEnd, placeTag, threads, wireEvery, wrap } from "./cloth.ts";
import "./bale.css";

export type Fold = { id: string; name: string; short?: string; amount: number; color: Color; faded?: boolean };

/** `short` is used when the box is too small for the name. */
export type Gone = { name: string; short?: string; amount: number };

export type Bale = {
  id: string;
  /** Above the bale: "2017", "What the model says". */
  title: string;
  /** After the amount: "a year". */
  per?: string;
  folds: Fold[];
  /** Where the page has its own total, so that the two are never a tonne apart. */
  total?: number;
  /** Hatched, with a dashed outline: what the model says, not what happened. Its amounts are written with three digits. */
  model?: boolean;
  /** Its folds are all of one color, like years. So a wide gap parts them, and each has its name in its own middle. */
  apart?: boolean;
  /** Dashed empty boxes after the cloth: trade that is gone. Policy lab only. */
  gone?: Gone[];
  /** Goes under the bale and is drawn to its scale, like the line for a range. */
  below?: (scale: Scale) => ReactNode;
};

/** Pixels for one tonne or dollar, and the width there is. */
export type Scale = { px: number; width: number };

type Props = {
  bales: Bale[];
  unit: Unit;
  /** What the drawing says, for people who can't see it. Use the page's sentence. */
  label: string;
  /** What the full width stands for. Leave it out to fit the longest bale here. */
  longest?: number;
  /** The largest bale that these can be compared with, so that a wire is worth the same in all of them. The width if left out. */
  most?: number;
  /** Above the first bale, after its amount: what the drawing is, for those who see it first here. */
  says?: string;
  /** The colors to explain underneath, before the wires. Leave it out when a key is already on the page. */
  colors?: Meaning[];
  /** The fold being pointed at, here or in the table or on the globe. */
  marked?: string;
  onMark?: (id: string | undefined) => void;
  /** Of the cloth in pixels, where a picture has room for more than the usual. */
  high?: number;
};

/** Below this width the phone's sizes apply. */
const PHONE = 480;
const GAP = 2;
/** Wider than a wire, so that it is the gap and not the wire that ends a piece. */
const WIDE_GAP = 9;
/** Room above and below the cloth for its bulges. */
const AIR = 6;
const TAG_FONT = "600 14px Archivo";
/** A name that doesn't fit gets narrower letters before it gets shorter, and never smaller ones. */
const STRETCH = ["normal", "semi-condensed", "condensed"] as const;
/** All tags have slightly narrow letters, so that one that needs narrower ones doesn't stand out. */
const tagsFor = (name: string, short: string) =>
  ([[name, "semi-condensed"], [short, "semi-condensed"], [name, "condensed"], [short, "condensed"]] as const).map(([text, stretch]) => ({
    text,
    stretch,
    width: textWidth(text, `600 ${stretch} 14px Archivo`),
  }));

/** What to write in a dashed box: the name and the amount if there is room, or else less. */
function writeIn({ name, short = name, amount }: Gone, room: number, most: number, unit: Unit) {
  const much = inWords(amount, unit);
  for (const [text, last] of [[name, much], [short, much], [name], [short]] as [string, string?][]) {
    for (const stretch of STRETCH) {
      const widthOf = (t: string) => textWidth(t, `600 ${stretch} 14px Archivo`);
      const lines = wrap(text, room, widthOf);
      if (lines && lines.length + (last ? 1 : 0) <= most && (!last || widthOf(last) <= room)) return { lines, last, stretch };
    }
  }
  return undefined;
}

const lengthOf = (b: Bale) => [...b.folds, ...(b.gone ?? [])].reduce((sum, f) => sum + f.amount, 0);

export function Bales({ bales, unit, label, longest, most, says, colors, marked, onMark, high }: Props) {
  const [box, { width }] = useSize();
  const phone = width < PHONE;
  const height = high ?? (phone ? 56 : 66);
  const full = longest ?? Math.max(...bales.map(lengthOf));

  const goal: Record<string, number> = { full };
  for (const b of bales) for (const f of [...b.folds, ...(b.gone ?? []).map((g) => ({ ...g, id: g.name }))]) goal[`${b.id}/${f.id}`] = f.amount;
  const shown = useSliding(goal);

  if (!(full > 0)) return null;
  const px = width / (shown.full || full);
  const every = wireEvery(most ?? full, phone);

  return (
    <div className="bales">
      <div ref={box} role="img" aria-label={label} className="bales-drawn">
        {width > 0 &&
          bales.map((bale, n) => (
            <OneBale
              key={bale.id}
              bale={bale}
              says={n ? undefined : says}
              amounts={shown}
              total={bale.total ?? bale.folds.reduce((sum, f) => sum + f.amount, 0)}
              {...{ unit, width, height, px, every, marked, onMark }}
            />
          ))}
      </div>
      {colors && (
        <ul className="key">
          <Colors of={colors} />
          <li>
            <i className="wire" />
            One wire every {phone ? onScale(every, unit) : inWords(every, unit)}
          </li>
          {bales.length === 1 && !longest && <li>One bale by itself always fills the width</li>}
        </ul>
      )}
    </div>
  );
}

type OneProps = {
  bale: Bale;
  says?: string;
  /** The amounts on their way to their new values. */
  amounts: Record<string, number>;
  total: number;
  unit: Unit;
  width: number;
  height: number;
  px: number;
  every: number;
  marked?: string;
  onMark?: (id: string | undefined) => void;
};

function OneBale({ bale, says, amounts, total, unit, width, height, px, every, marked, onMark }: OneProps) {
  const id = useId();
  const fonts = useFont(TAG_FONT);
  const layers = useMemo(() => threads(width, height), [width, height]);
  /** The fold under the pointer or finger in this bale, which gets the tooltip. */
  const [at, setAt] = useState<string>();

  const now = (key: string, goal: number) => (amounts[`${bale.id}/${key}`] ?? goal) * px;
  const folds = endToEnd(bale.folds, (f) => now(f.id, f.amount));
  const long = folds.reduce((sum, f) => sum + f.width, 0);
  const gone = endToEnd(bale.gone ?? [], (g) => now(g.name, g.amount), long);
  const { d, wires } = cloth(long, every * px, height);

  // The gap comes out of the fold, but a thin fold keeps at least half of itself.
  const seen = folds.map((f, n) => (n === folds.length - 1 ? f : { x: f.x, width: Math.max(f.width - (bale.apart ? WIDE_GAP : GAP), f.width / 2) }));
  const tags = folds.map((f, n) => (fonts ? placeTag(bale.apart ? seen[n]! : f, wires, tagsFor(f.name, f.short ?? f.name), bale.apart) : undefined));
  const point = (fold: string | undefined) => {
    setAt(fold);
    onMark?.(fold);
  };
  const tip = folds.find((f) => f.id === at && f.id === (marked ?? at));
  const write = (amount: number) => inWords(bale.model ? threeDigits(amount) : amount, unit);

  return (
    <div className="bale" onPointerLeave={(e) => e.pointerType === "mouse" && point(undefined)}>
      <div className="bale-top">
        <p className="titled bale-head">
          <b>{bale.title}</b> {[write(total), bale.per].filter(Boolean).join(" ")}
        </p>
        {says && <p className="note bales-say">{says}</p>}
      </div>
      <svg width={width} height={height + 2 * AIR} viewBox={`0 ${-AIR} ${width} ${height + 2 * AIR}`} aria-hidden="true">
        <defs>
          <clipPath id={`${id}c`}>
            <path d={d} />
          </clipPath>
          {/* White lines 2.6 px wide every 7 px, at 45 degrees. */}
          <pattern id={`${id}h`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="2.6" height="7" fill="var(--cotton)" />
          </pattern>
        </defs>
        {long > 0 && (
          <>
            <g clipPath={`url(#${id}c)`}>
              {folds.map((f, n) => (
                <rect
                  key={f.id}
                  className="fold"
                  x={f.x}
                  y={-AIR}
                  width={seen[n]!.width}
                  height={height + 2 * AIR}
                  fill={paint(f.color)}
                  data-faded={f.faded || (marked && marked !== f.id) || undefined}
                />
              ))}
              {layers.map((l, n) => (
                <path key={n} d={l.d} fill="none" stroke={l.light ? "#fff" : "#000"} strokeOpacity={0.2} strokeWidth={l.thick ? 1.6 : 0.8} />
              ))}
              {/* No thread crosses a wide gap. */}
              {bale.apart &&
                seen.slice(0, -1).map((s, n) => <rect key={n} x={s.x + s.width} y={-AIR} width={folds[n]!.width - s.width} height={height + 2 * AIR} fill="var(--cotton)" />)}
              {bale.model && <rect y={-AIR} width={width} height={height + 2 * AIR} fill={`url(#${id}h)`} />}
            </g>
            {bale.model && <path d={d} fill="none" stroke="var(--ink)" strokeWidth="1.5" strokeDasharray="5 4" />}
            {wires.map((x) => (
              <path key={x} d={`M${x},1V${height - 1}`} stroke="var(--ink)" strokeWidth="2.5" />
            ))}
          </>
        )}
        {gone.map((g) => {
          const text = fonts ? writeIn({ ...g, amount: threeDigits(g.amount) }, g.width - 18, height > 60 ? 3 : 2, unit) : undefined;
          const lines = [...(text?.lines ?? []), ...(text?.last ? [text.last] : [])];
          return (
            <g key={g.name}>
              <rect x={g.x + 3} y="3" width={Math.max(0, g.width - 4)} height={height - 6} fill="none" stroke="var(--ink)" strokeWidth="1.5" strokeDasharray="5 4" />
              {lines.map((line, n) => (
                <text key={n} className="gone" x={g.x + 11} y={height / 2 + 5 + (n - (lines.length - 1) / 2) * 17} style={{ fontStretch: text!.stretch, fontWeight: line === text!.last ? 400 : 600 }}>
                  {line}
                </text>
              ))}
            </g>
          );
        })}
        {tags.map(
          (tag, n) =>
            tag && (
              <g key={folds[n]!.id} data-faded={folds[n]!.faded || undefined} className="tag">
                <rect x={tag.x} y={height / 2 - 12} width={tag.width} height="24" />
                <text x={tag.x + tag.width / 2} y={height / 2 + 5} textAnchor="middle" style={{ fontStretch: tag.stretch }}>
                  {tag.text}
                </text>
              </g>
            ),
        )}
        {onMark &&
          folds.map((f) => (
            <rect
              key={f.id}
              x={f.x}
              y={-AIR}
              width={f.width}
              height={height + 2 * AIR}
              fill="transparent"
              onPointerEnter={(e) => e.pointerType === "mouse" && point(f.id)}
              onClick={(e) => (e.nativeEvent as PointerEvent).pointerType !== "mouse" && point(at === f.id ? undefined : f.id)}
            />
          ))}
      </svg>
      {tip && (
        <Tip x={tip.x + tip.width / 2} y={34} width={width} title={tip.name}>
          {write(tip.amount)}, {percent(tip.amount / total)}
        </Tip>
      )}
      {bale.below?.({ px, width })}
    </div>
  );
}
