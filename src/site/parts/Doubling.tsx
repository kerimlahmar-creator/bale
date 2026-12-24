// One test on the doubling axis: what the model said, with its range, and under it what happened. Halving and doubling
// are equally far from the middle. docs/research/design-references.md, part 1.9.
import { change, REACH, spot, TICKS } from "../changes.ts";
import { textWidth, useFont, useSize } from "./measure.ts";
import "./doubling.css";

type Props = {
  /** All of these are ln(new tonnes / old tonnes). Leave out what there is nothing to say about. */
  model?: { value: number; low: number; high: number; text?: string };
  happened?: number;
  /** How far countries move when no tariff changes, either way. */
  normal?: number;
  /** The same in words, for people who can't see it. */
  label: string;
};

/** The marks stand this far above and below the middle of the row. The lines run through its whole height. */
const APART = 10;
/** The band stops short of the row's edges, so that every row has its own. */
const INSET = 5;
/** Room for half a dot at each end. Whatever would go past it is an arrow. */
const EDGE = 9;
/** Whatever the model says is dashed or hatched, on every page. */
const DASHED = "5 3";
/** The model's dot is smaller than the caps at the ends of its range, so that a narrow range still shows. */
const DOT = 4;
const CAP = 7;
/** From a mark to its number, and the same from an arrow's tip. */
const GAP = 12;
const PAST = 17;

export function Doubling({ model, happened, normal, label }: Props) {
  const [box, { width, height }] = useSize();
  const fonts = useFont("700 14px Archivo");
  const at = (x: number) => spot(x, width);
  const inside = (x: number) => Math.max(0, Math.min(width, at(x)));
  const off = (x: number) => (at(x) < EDGE ? -1 : at(x) > width - EDGE ? 1 : 0);
  const middle = width / 2;
  // With nothing to compare it with, the model's line has the middle to itself.
  const [modelAt, happenedAt] = [height / 2 - (happened === undefined ? 0 : APART), height / 2 + (model ? APART : 0)];
  const goesOn = model && happened !== undefined ? height / 2 : INSET + 10;

  /**
   * A number beside its mark, which runs from `from` to `to`: on the side away from "No change", so that it never crosses
   * that line, or on the other side if there is no room.
   */
  function write(text: string, y: number, from: number, to: number, bold: boolean, gap: number) {
    const long = textWidth(text, `${bold ? 700 : 400} 14px Archivo`);
    const left = (from + to) / 2 < middle ? from - gap - long >= 0 : to + gap + long > width;
    const x = left ? from - gap : to + gap;
    const [start, end] = left ? [x - long, x] : [x, x + long];
    // The edge around the letters is there to cut the lines behind them, so it takes the color that most of them stand on.
    const onBand = normal !== undefined && Math.min(end, at(normal)) - Math.max(start, at(-normal)) > long / 2;
    return (
      <text x={x} y={y + 5} textAnchor={left ? "end" : "start"} fontWeight={bold ? 700 : 400} stroke={onBand ? "var(--sacking)" : "var(--cotton)"}>
        {text}
      </text>
    );
  }
  const arrow = (side: number, y: number) => {
    const tip = side < 0 ? 0 : width;
    return <path d={`M${tip},${y}l${-side * 11},-5.5v11z`} fill="var(--ink)" />;
  };

  return (
    <div ref={box} className="doubling" role="img" aria-label={label}>
      {width > 0 && (
        <svg width={width} height={height} aria-hidden="true">
          {normal !== undefined && (
            <g>
              <rect x={inside(-normal)} y={INSET} width={inside(normal) - inside(-normal)} height={height - 2 * INSET} fill="var(--sacking)" />
              {[-normal, normal].map((x) =>
                at(x) === inside(x) ? (
                  <path key={x} d={`M${at(x)},${INSET}V${height - INSET}`} stroke="var(--seam)" />
                ) : (
                  // It goes on past the edge, and says so where no mark can be.
                  <path key={x} d={`M${x < 0 ? 7 : width - 7},${goesOn - 4}l${x < 0 ? -4 : 4},4l${x < 0 ? 4 : -4},4`} fill="none" stroke="var(--soft-ink)" strokeWidth="1.5" />
                ),
              )}
            </g>
          )}
          {TICKS.map((t) => (
            <path key={t.name} d={`M${Math.round(at(t.at * Math.LN2)) + 0.5},0V${height}`} stroke={t.at ? "var(--seam)" : "var(--ink)"} strokeWidth={t.at ? 1 : 1.5} opacity={t.at ? 0.6 : 1} />
          ))}
          {model && (
            <>
              <path d={`M${inside(model.low)},${modelAt}H${inside(model.high)}`} stroke="var(--ink)" strokeWidth="2" strokeDasharray={DASHED} />
              {[model.low, model.high].map((end, n) =>
                off(end) ? <g key={n}>{arrow(off(end), modelAt)}</g> : <path key={n} d={`M${at(end)},${modelAt - CAP}v${2 * CAP}`} stroke="var(--ink)" strokeWidth="2" />,
              )}
              {!off(model.value) && <circle cx={at(model.value)} cy={modelAt} r={DOT} fill="var(--cotton)" stroke="var(--ink)" strokeWidth="2" />}
              {fonts > 0 && write(model.text ?? change(model.value), modelAt, inside(model.low), inside(model.high), false, off(model.value) ? PAST : GAP)}
            </>
          )}
          {happened !== undefined && (
            <>
              {off(happened) ? arrow(off(happened), happenedAt) : <circle cx={at(happened)} cy={happenedAt} r="6.5" fill="var(--ink)" />}
              {fonts > 0 && write(change(happened), happenedAt, inside(happened), inside(happened), true, off(happened) ? PAST : GAP)}
            </>
          )}
        </svg>
      )}
    </div>
  );
}

/** The names of the lines, to go over or under the rows. Give it the same width. `ticks` can name fewer, or other words. */
export const DoublingAxis = ({ ticks = TICKS }: { ticks?: typeof TICKS }) => (
  <div className="doubling-axis" aria-hidden="true">
    {ticks.map((t) => (
      <span key={t.name} style={{ left: `${50 * (1 + t.at / REACH)}%` }}>
        {t.name}
      </span>
    ))}
  </div>
);

const MARKS = [
  {
    id: "model",
    name: "What the model said, with its range",
    sign: (
      <svg width="42" height="16" aria-hidden="true">
        <path d="M1,8H41" stroke="var(--ink)" strokeWidth="2" strokeDasharray={DASHED} />
        <path d="M1,1V15M41,1V15" stroke="var(--ink)" strokeWidth="2" />
        <circle cx="21" cy="8" r={DOT} fill="var(--cotton)" stroke="var(--ink)" strokeWidth="2" />
      </svg>
    ),
  },
  {
    id: "happened",
    name: "What happened",
    sign: (
      <svg width="13" height="16" aria-hidden="true">
        <circle cx="6.5" cy="8" r="6.5" fill="var(--ink)" />
      </svg>
    ),
  },
  {
    id: "normal",
    name: "Normal ups and downs",
    sign: (
      <svg width="28" height="16" aria-hidden="true">
        <rect x="0.5" y="0.5" width="27" height="15" fill="var(--sacking)" stroke="var(--seam)" />
      </svg>
    ),
  },
] as const;

/** What the marks mean: their names in a row, or, with `means`, one under the other with a sentence for each that needs one. */
export const DoublingKey = ({ means }: { means?: Partial<Record<(typeof MARKS)[number]["id"], string>> }) => (
  <ul className="key doubling-key" data-told={means ? "" : undefined}>
    {MARKS.map(({ id, name, sign }) => (
      <li key={id}>
        {sign}
        {means ? (
          <span>
            <b>{name}.</b> {means[id]}
          </span>
        ) : (
          name
        )}
      </li>
    ))}
  </ul>
);
