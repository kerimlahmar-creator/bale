// The first half of the results: who it is about and the sentence, then the two bales with the range under the second one.
import { Fragment, useMemo, useState, type ReactNode } from "react";
import { LAB_YEARS } from "../../../model/base.ts";
import { actorsOf, cutOff } from "../../../model/scenario.ts";
import type { Range } from "../../../model/types.ts";
import { Bales, type Bale, type Scale } from "../../bale/Bales.tsx";
import { loadTrade } from "../../data.ts";
import { brief, threeDigits } from "../../numbers.ts";
import { useNarrow } from "../../parts/measure.ts";
import { PlaceName, Said } from "../../parts/small.tsx";
import { Table } from "../../parts/Table.tsx";
import { nameInSentence, REGIONS } from "../../places.ts";
import type { Row } from "../../rows.ts";
import { useLoaded } from "../scorecard/files.ts";
import { lostBy, membersOf, type Subject } from "./answer.ts";
import { BUYERS, whoOf } from "./form.ts";
import type { Naming } from "./groups.ts";
import type { Answer as Given } from "./model.ts";
import { agreeNotes, banNote, closedNotes, heavierNote, insideNote, listsNotes, mixedNote, noRowNote, onPage, onPaperNote, resellNotes, silentNote, startNotes, startsApart, weightNote, type Warning } from "./notes.ts";
import { cutOffLine, headline, isQuiet, lostInWords, rangeInWords, type Told } from "./say.ts";
import { Spread } from "./Soon.tsx";
import { spreadInTable } from "./tables.ts";

/** `rows` are the folds of both bales. Buttons that need the answer are the children. */
type Props = { answer: Given; subject: Subject; rows: Row[]; told: Told; naming: Naming; children: ReactNode };

/** How many members of a group are listed before "Show all". */
const FEW = 5;
/** A dashed box narrower than this has no room for its name and its amount. */
const ROOM = 100;
const BEFORE = `${LAB_YEARS[0]} to ${LAB_YEARS.at(-1)}`;
const loadStart = () => loadTrade(LAB_YEARS);
/** "1.42 million" stays on one line. */
const glued = (text: string) => text.replaceAll(" million", "\u00A0million");

/** The answer in a sentence, under the name of whoever it is about. What it is worth is the children. */
export function Head({ told, title, warning, children }: { told: Told; title: string; warning?: Warning; children: ReactNode }) {
  const phone = useNarrow();
  const sentence = headline(told);
  return (
    <div className="head">
      <PlaceName sizes={phone ? [52, 44, 36] : [64, 52, 44]}>{title}</PlaceName>
      {warning && (
        <p className={warning.aside ? "note" : "warning"}>
          <b>{warning.bold}</b> {warning.text}
        </p>
      )}
      <p className="lead">{glued(sentence)}</p>
      <Said>{sentence}</Said>
      {children}
    </div>
  );
}

export function Answer({ answer, subject, rows, told, naming, children }: Props) {
  const { byId } = naming;
  const { ask, outcome, notes, ranges, wide: whole, progress } = answer;
  const { side, ids, tonnes } = subject;
  const [marked, setMarked] = useState<string>();
  const [asTable, setAsTable] = useState(false);
  /** What the page opened on is there to be read. Only what comes after it is read out. */
  const [opening] = useState(ask);
  /** Every year of every place, and every route of the lab's years, for what the start rests on. The answer doesn't wait for it. */
  const { got: records, failed: noRecords } = useLoaded(loadStart);
  const asked = ids.join(" ");
  const lists = useMemo(() => listsNotes({ side, ids: asked.split(" ") }, records, naming), [side, asked, records, naming]);

  const folds = (k: 0 | 1) => rows.map((r) => ({ id: r.id, name: r.name, short: r.short, color: r.color, amount: r.amounts[k]! }));
  const lost = lostBy(subject, ask.changes, outcome);

  const [range, wide] = [ranges, whole].map((r) => r?.together[side === "buys" ? "buyers" : "sellers"].tonnes);
  const quiet = isQuiet(told);
  const waiting = progress ? `Working out the range, ${progress.done} of ${progress.of}` : "Working out the range";
  /** The reader's guess has a range of its own, and the model's stands under it. A ban gives one answer whatever the guess. */
  const guess = ask.buyers !== BUYERS.middle && tonnes.after > 0;
  const spreads = [{ range, whose: guess ? ("reader" as const) : undefined }, ...(guess ? [{ range: wide, whose: "model" as const }] : [])];
  const inWords = quiet ? "" : range ? spreads.flatMap((s) => (s.range ? [rangeInWords(s.range, s.whose)] : [])).join(" ") : waiting;

  // When trade grows, the range can end beyond the longer bale. The last one keeps its room until the next one is there.
  const who = `${side}/${ids.join()}`;
  const [room, setRoom] = useState({ who, high: 0 });
  const far = range && Math.max(range.high, wide?.high ?? 0);
  if (room.who !== who || (far && far !== room.high)) setRoom({ who, high: far ?? 0 });
  const longest = Math.max(tonnes.before, tonnes.after, room.who === who ? room.high : 0);

  const bales: Bale[] = [
    { id: "before", title: quiet ? BEFORE : `Before, ${BEFORE}`, per: "a year", folds: folds(0) },
    ...(quiet
      ? []
      : [
          {
            id: "after",
            title: "What the model says",
            per: "a year",
            model: true,
            folds: folds(1),
            gone: lost && [
              side === "buys" ? { name: "Goes to other countries", short: "To others", amount: lost.elsewhere } : { name: "Shipped by others", short: "By others", amount: lost.elsewhere },
              { name: "Not shipped", amount: lost.unshipped },
            ],
            below: (scale: Scale) => (
              <div className="spread">
                {spreads.map((s) => (
                  <Fragment key={s.whose ?? "all"}>
                    {tonnes.after > 0 && <RangeLine scale={scale} middle={s.whose === "model" ? undefined : tonnes.after} range={s.range} />}
                    <p data-working={!s.range || undefined}>{s.range ? rangeInWords(s.range, s.whose) : waiting}</p>
                  </Fragment>
                ))}
                {lost && <p className={[lost.elsewhere, lost.unshipped].some((x) => x > 0 && x * scale.px < ROOM) ? "note" : "unseen"}>{lostInWords(lost, told.name, side)}</p>}
              </div>
            ),
          } satisfies Bale,
        ]),
  ];
  const key = side === "buys" ? REGIONS.filter((r) => rows.some((row) => row.color === r.color)) : [{ name: `Shipped from ${told.name}`, color: rows[0]?.color ?? "offcut" }];

  const cut = cutOff(ask.changes).flatMap((id) => {
    const buyer = outcome.importers.find((c) => c.id === id);
    if (!buyer || !byId.has(id)) return [];
    const from = new Set(ask.changes.flatMap((c) => (c.kind === "exportBan" && c.importers.includes(id) ? whoOf(c) : [])));
    const gap = outcome.routes.reduce((sum, r) => sum + (r.to === id && from.has(r.from) ? r.tonnes.before : 0), 0);
    return gap > 0 ? [cutOffLine(nameInSentence(byId.get(id)!), buyer.tonnes, gap, ranges?.importers.find((r) => r.id === id)?.tonnes)] : [];
  });
  const ofAnswer = [weightNote(subject, outcome, naming), mixedNote(ask.changes, subject, outcome), onPaperNote(ask.changes, subject, outcome, naming), ...agreeNotes(ask.changes, naming), ...closedNotes(outcome, ids, naming), ...notes.map(onPage), banNote(ask.changes), heavierNote(subject, outcome, naming), ...resellNotes(outcome, ids, cutOff(ask.changes), naming), insideNote(subject, outcome)];
  const start = [silentNote(ids, naming), ...lists, ...startNotes(subject, records?.atlas, naming, noRecords)];
  const ofRecords = tonnes.before > 0 ? [...(told.still ? notes.map(onPage) : []), ...start] : [];
  const beside = (quiet ? ofRecords : [...ofAnswer, ...start]).filter((note) => note !== undefined);
  // With a change on each side, the other side's countries are listed too, or their answer would be nowhere.
  const actors = actorsOf(ask);
  const [others, does] = side === "buys" ? ([actors.sellers, ["buys", "ships"]] as const) : ([actors.buyers, ["ships", "buys"]] as const);
  const mixed = others.length > 0;
  const listed = (which: "buys" | "ships", list: string[]) =>
    membersOf(which, list, outcome, ranges).map((m) => ({ ...m, id: `${which}/${m.id}`, name: `${byId.get(m.id)?.name ?? m.id}${mixed ? `, ${which}` : ""}` }));
  const members = ids.length > 1 || mixed ? [...listed(does[0], ids), ...listed(does[1], others)] : [];
  const underTable = [
    noRowNote(subject, membersOf(side, ids, outcome).map((m) => m.id), naming),
    ...(ids.length > 1 && side === "buys" ? startsApart(ids, records?.atlas, naming) : []),
  ].filter((note) => note !== undefined);

  return (
    <div className="picture">
      <Said>{range && ask !== opening ? inWords : ""}</Said>
      {tonnes.before > 0 && <Bales bales={bales} unit="tonnes" label={`${headline(told)} ${range ? inWords : ""}`} longest={longest} colors={key} marked={marked} onMark={setMarked} />}
      {cut.map((line) => (
        <p key={line}>{line}</p>
      ))}
      <p className="note">{quiet ? "This is the average of those years." : "The model’s answer is for a few years after the change."}</p>
      {beside.map((note) => (
        <p key={note} className="note">
          {note}
        </p>
      ))}
      <div className="buttons">
        {children}
        {tonnes.before > 0 && (
          <button type="button" className="button" aria-expanded={asTable} onClick={() => setAsTable(!asTable)}>
            {asTable ? "Hide the table" : "Show as a table"}
          </button>
        )}
      </div>
      {asTable && (
        <Table
          caption={side === "buys" ? "By where it was shipped from, in tonnes a year" : "By buyer, in tonnes a year"}
          head={[side === "buys" ? "Shipped from" : "Bought by", "Before", "Model says"]}
          rows={rows.map((r) => ({ id: r.id, name: r.name, color: r.color, cells: [brief(r.amounts[0]!, "tonnes"), brief(threeDigits(r.amounts[1]!), "tonnes")] }))}
          foot={["Total", brief(tonnes.before, "tonnes"), brief(threeDigits(tonnes.after), "tonnes")]}
          marked={marked}
          onMark={setMarked}
        />
      )}
      {members.length > 1 && !quiet && (
        <section className="members">
          <h2>Country by country</h2>
          <Table
            caption="Each country before the change and after it, in tonnes a year"
            head={["Country", "Before", "Model says", ask.buyers === BUYERS.middle ? "Range" : "Range, if your guess is right"]}
            first={members.length > FEW + 2 ? FEW : undefined}
            rows={members.map((m) => ({
              id: m.id,
              name: m.name,
              cells: [brief(m.tonnes.before, "tonnes"), brief(threeDigits(m.tonnes.after), "tonnes"), <Spread key="range" text={m.range && spreadInTable(m.range)} />],
            }))}
          />
          {underTable.map((note) => (
            <p key={note} className="note">
              {note}
            </p>
          ))}
        </section>
      )}
    </div>
  );
}

/** Drawn to the bale's scale: a hollow dot for the middle answer, on a line as long as the range. Dashed, as all that the model says. */
function RangeLine({ scale: { px, width }, middle, range }: { scale: Scale; /** Not for the range of another guess. */ middle?: number; range?: Range }) {
  const x = (tonnes: number) => Math.min(width - 6, Math.max(6, tonnes * px));
  // So short that its two ends would only cross out the dot.
  const line = range && x(range.high) - x(range.low) > 16 ? range : undefined;
  return (
    <svg width={width} height="20" aria-hidden="true">
      {line && (
        <g fill="none" stroke="var(--ink)" strokeWidth="2">
          <path d={`M${x(line.low)},3V17M${x(line.high)},3V17`} />
          <path d={`M${x(line.low)},10H${x(line.high)}`} strokeDasharray="5 3" />
        </g>
      )}
      {middle !== undefined && <circle cx={x(middle)} cy="10" r="4" fill="var(--cotton)" stroke="var(--ink)" strokeWidth="2" />}
    </svg>
  );
}
