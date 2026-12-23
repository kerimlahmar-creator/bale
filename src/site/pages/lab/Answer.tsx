// The first half of the results: who it is about, the sentence, the two bales and the range under the second one.
import { useMemo, useState } from "react";
import type { RwandaRecords } from "../../../data/format.ts";
import { actorsOf } from "../../../model/scenario.ts";
import type { Outcome } from "../../../model/types.ts";
import { Bales, type Bale, type Scale } from "../../bale/Bales.tsx";
import { brief, threeDigits } from "../../numbers.ts";
import { useNarrow } from "../../parts/measure.ts";
import { PlaceName, Said } from "../../parts/small.tsx";
import { Table } from "../../parts/Table.tsx";
import { nameInSentence, regionOf, REGIONS, type Color } from "../../places.ts";
import { toRows } from "../../rows.ts";
import { cutOff, lostBy, membersOf, partnersIn, type Subject } from "./answer.ts";
import { BUYERS, whoOf } from "./form.ts";
import { titled, type Naming } from "./groups.ts";
import type { Answer as Given } from "./model.ts";
import { banNote, closedNotes, heavierNote, insideNote, onPage, resellNote, rwandaNote } from "./notes.ts";
import { cutOffLine, headline, lostInWords, rangeInWords, type Told } from "./say.ts";
import { Spread } from "./Soon.tsx";
import { spreadInTable } from "./tables.ts";

type Props = { answer: Given; subject: Subject; told: Told; naming: Naming; rwanda?: RwandaRecords };

/** How many members of a group are listed before "Show all". */
const FEW = 5;
/** A dashed box narrower than this has no room for its name and its amount. */
const ROOM = 100;
/** "1.42 million" stays on one line. */
const glued = (text: string) => text.replaceAll(" million", "\u00A0million");

export function Answer({ answer, subject, told, naming, rwanda }: Props) {
  const phone = useNarrow();
  const { byId } = naming;
  const { ask, outcome, notes, ranges, progress } = answer;
  const { side, ids, tonnes } = subject;
  const [marked, setMarked] = useState<string>();
  const [asTable, setAsTable] = useState(false);
  /** What the page opened on is there to be read. Only what comes after it is read out. */
  const [opening] = useState(ask);

  const partners = useMemo(() => partnersIn(outcome, subject, byId), [outcome, subject, byId]);
  const color = useMemo(() => colorOf(subject, outcome, byId), [subject, outcome, byId]);
  const rows = toRows(partners, side, color);
  const folds = (k: 0 | 1) => rows.map((r) => ({ id: r.id, name: r.name, short: r.short, color: r.color, amount: r.amounts[k]! }));
  const lost = lostBy(subject, ask.changes, outcome);

  const range = ranges?.together[side === "buys" ? "buyers" : "sellers"].tonnes;
  /** There is nothing to compare: one bale, no range. */
  const quiet = told.unchanged || told.still || tonnes.before === 0;
  const waiting = progress ? `Working out the range, ${progress.done} of ${progress.of}` : "Working out the range";
  const inWords = quiet ? "" : range ? rangeInWords(range, ask.buyers !== BUYERS.middle) : waiting;
  const sentence = headline(told);

  // When trade grows, the range can end beyond the longer bale. The last one keeps its room until the next one is there.
  const who = `${side}/${ids.join()}`;
  const [room, setRoom] = useState({ who, high: 0 });
  if (room.who !== who || (range && range.high !== room.high)) setRoom({ who, high: range?.high ?? 0 });
  const longest = Math.max(tonnes.before, tonnes.after, room.who === who ? room.high : 0);

  const bales: Bale[] = [
    { id: "before", title: "What happened", per: "a year", folds: folds(0) },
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
              side === "buys" ? { name: "Goes to other countries", short: "Elsewhere", amount: lost.elsewhere } : { name: "Shipped by others", short: "By others", amount: lost.elsewhere },
              { name: "Not shipped", amount: lost.unshipped },
            ],
            below: (scale: Scale) => (
              <div className="spread">
                <RangeLine scale={scale} middle={tonnes.after} range={range} />
                <p data-working={!range || undefined}>{inWords}</p>
                {lost && <p className={[lost.elsewhere, lost.unshipped].some((x) => x > 0 && x * scale.px < ROOM) ? "note" : "unseen"}>{lostInWords(lost, told.name, side)}</p>}
              </div>
            ),
          } satisfies Bale,
        ]),
  ];
  const key = side === "buys" ? REGIONS.filter((r) => rows.some((row) => row.color === r.color)) : [{ name: `Shipped from ${told.name}`, color }];

  const warning = rwandaNote(subject, outcome, rwanda);
  const cut = cutOff(ask.changes).flatMap((id) => {
    const buyer = outcome.importers.find((c) => c.id === id);
    if (!buyer || !byId.has(id)) return [];
    const from = new Set(ask.changes.flatMap((c) => (c.kind === "exportBan" && c.importers.includes(id) ? whoOf(c) : [])));
    const gap = outcome.routes.reduce((sum, r) => sum + (r.to === id && from.has(r.from) ? r.tonnes.before : 0), 0);
    return gap > 0 ? [cutOffLine(nameInSentence(byId.get(id)!), buyer.tonnes, gap, ranges?.importers.find((r) => r.id === id)?.tonnes)] : [];
  });
  const beside = quiet
    ? told.still && tonnes.before > 0
      ? notes.map(onPage)
      : []
    : [...closedNotes(outcome, ids, naming), ...notes.map(onPage), banNote(ask.changes), heavierNote(subject, outcome, naming), resellNote(outcome, ids, naming), insideNote(subject, outcome)].filter(
        (note) => note !== undefined,
      );
  // With a change on each side, the other side's countries are listed too, or their answer would be nowhere.
  const actors = actorsOf(ask);
  const [others, does] = side === "buys" ? ([actors.sellers, ["buys", "ships"]] as const) : ([actors.buyers, ["ships", "buys"]] as const);
  const mixed = others.length > 0;
  const listed = (which: "buys" | "ships", list: string[]) =>
    membersOf(which, list, outcome, ranges).map((m) => ({ ...m, id: `${which}/${m.id}`, name: `${byId.get(m.id)?.name ?? m.id}${mixed ? `, ${which}` : ""}` }));
  const members = ids.length > 1 || mixed ? [...listed(does[0], ids), ...listed(does[1], others)] : [];

  return (
    <>
      <PlaceName sizes={phone ? [52, 44, 36] : [64, 52, 44]}>{titled(ids, naming)}</PlaceName>
      {warning && (
        <p className={warning.aside ? "note" : "warning"}>
          <b>{warning.bold}</b> {warning.text}
        </p>
      )}
      <p className="lead">{glued(sentence)}</p>
      <Said>{sentence}</Said>
      <Said>{range && ask !== opening ? inWords : ""}</Said>
      <p className="note">{quiet ? "The average from 2021 to 2023." : "This is for a few years after the change, compared with the average from 2021 to 2023."}</p>
      {tonnes.before > 0 && <Bales bales={bales} unit="tonnes" label={`${sentence} ${range ? inWords : ""}`} longest={longest} colors={key} marked={marked} onMark={setMarked} />}
      {cut.map((line) => (
        <p key={line}>{line}</p>
      ))}
      {beside.map((note) => (
        <p key={note} className="note">
          {note}
        </p>
      ))}
      {tonnes.before > 0 && (
        <button type="button" className="textlink" aria-expanded={asTable} onClick={() => setAsTable(!asTable)}>
          {asTable ? "Hide the table" : "Show the bales as a table"}
        </button>
      )}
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
            head={["Country", "Before", "Model says", "Range"]}
            first={members.length > FEW + 2 ? FEW : undefined}
            rows={members.map((m) => ({
              id: m.id,
              name: m.name,
              cells: [brief(m.tonnes.before, "tonnes"), brief(threeDigits(m.tonnes.after), "tonnes"), <Spread key="range" text={m.range && spreadInTable(m.range)} />],
            }))}
          />
        </section>
      )}
    </>
  );
}

/** What a seller ships has the color of its region. For several, it is the region that ships nearly all of it, if one does. */
function colorOf({ ids }: Subject, { exporters }: Outcome, byId: Naming["byId"]): Color {
  const shipped = new Map<Color, number>();
  for (const { id, tonnes } of exporters) {
    if (ids.includes(id) && byId.has(id)) shipped.set(regionOf(byId.get(id)!).color, (shipped.get(regionOf(byId.get(id)!).color) ?? 0) + tonnes.before);
  }
  const [[color, most] = ["offcut" as const, 0]] = [...shipped].sort((a, b) => b[1] - a[1]);
  return most > 0.9 * [...shipped.values()].reduce((a, b) => a + b, 0) ? color : "offcut";
}

/** Drawn to the bale's scale: a hollow dot for the middle answer, on a line as long as the range. */
function RangeLine({ scale: { px, width }, middle, range }: { scale: Scale; middle: number; range?: { low: number; high: number } }) {
  const x = (tonnes: number) => Math.min(width - 6, Math.max(6, tonnes * px));
  return (
    <svg width={width} height="20" aria-hidden="true">
      {range && <path d={`M${x(range.low)},4V16M${x(range.low)},10H${x(range.high)}M${x(range.high)},4V16`} fill="none" stroke="var(--ink)" strokeWidth="2" />}
      <circle cx={x(middle)} cy="10" r="5" fill="var(--cotton)" stroke="var(--ink)" strokeWidth="2" />
    </svg>
  );
}
