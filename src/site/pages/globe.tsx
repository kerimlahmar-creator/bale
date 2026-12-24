// The first page: one country's trade in used clothes, or the whole world's. docs/research/design-references.md, part 1.6.
import { Fragment, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { noReport } from "../../model/notes.ts";
import { Bales, type Bale } from "../bale/Bales.tsx";
import { largerSide } from "../data.ts";
import { yearInSentence, yearLabel } from "../doubts.ts";
import { placeFacts, worldFacts, type PlaceFacts } from "../facts.ts";
import { Globe } from "../globe/Globe.tsx";
import { goTo, HOME, writeLink, type Side } from "../link.ts";
import { amount, percent, type Unit } from "../numbers.ts";
import { Either } from "../parts/Either.tsx";
import { useTrade, useView } from "../parts/hooks.ts";
import { Play } from "../parts/icons.tsx";
import { useNarrow, useSize } from "../parts/measure.ts";
import { PlacePicker } from "../parts/PlacePicker.tsx";
import { Download, Failed, Late, PlaceName, Said, Waiting } from "../parts/small.tsx";
import { Table } from "../parts/Table.tsx";
import { YearPicker } from "../parts/YearPicker.tsx";
import { EveryYear, YearStrip } from "../parts/YearStrip.tsx";
import { countedIn, missingFrom, missingNote, nameInSentence, plainName, regionOf, REGIONS, startSentence, WORLD } from "../places.ts";
import { NAMED } from "../rows.ts";
import { Film, type Player } from "./globe/Film.tsx";
import "./globe/page.css";
import { placeOnGlobe, worldOnGlobe } from "./globe/onGlobe.ts";
import { cells, everyone, headings, placeCsv, rowsOf, totalLine, worldCsv } from "./globe/tables.ts";

const Sheet = lazy(() => import("./globe/Sheet.tsx"));

/** It keeps the most room it has had for a place, so that the button that plays the years stays under the pointer. */
function Sentence({ children }: { children: string }) {
  const [words, size] = useSize();
  const [room, setRoom] = useState(size);
  if (size.width !== room.width || size.height > room.height) setRoom(size);
  return (
    <p className="lead" style={{ "--room": `${room.height}px` } as CSSProperties}>
      <span ref={words}>{children}</span>
    </p>
  );
}

const SIDES: { value: Side; text: string }[] = [
  { value: "buys", text: "Buys" },
  { value: "ships", text: "Ships" },
];
const UNITS: { value: Unit; text: string }[] = [
  { value: "tonnes", text: "Tonnes" },
  { value: "dollars", text: "Dollars" },
];

export default function GlobePage() {
  const [view, change] = useView();
  const { trade, waiting, failed, retry } = useTrade(view.years);
  const phone = useNarrow();
  const [page, { width }] = useSize();
  /** A screen that can have everything a size larger. */
  const large = width >= 1500;
  const [marked, setMarked] = useState<string>();
  const [tapped, setTapped] = useState<{ id: string; open: boolean }>();
  const film = useRef<Player>(null);

  const atlas = trade?.atlas;
  const place = !atlas || view.place === WORLD || atlas.byId.has(view.place) ? view.place : HOME;
  const country = atlas?.byId.get(place);
  const at = useMemo(() => (trade && country ? placeFacts(trade, country.id, view.unit, view.side) : undefined), [trade, country, view.unit, view.side]);
  const world = useMemo(() => (trade && !country ? worldFacts(trade, view.unit) : undefined), [trade, country, view.unit]);
  const facts = at ?? world;
  const onGlobe = useMemo(() => (atlas && at ? placeOnGlobe(atlas, at, phone) : atlas && world ? worldOnGlobe(atlas, world, phone) : undefined), [atlas, at, world, phone]);

  const places = useMemo(() => {
    const names = (atlas?.countries ?? []).map((c) => ({ id: c.id, name: c.name })).sort((a, b) => a.name.localeCompare(b.name, "en"));
    return [{ id: WORLD, name: "The world" }, ...names];
  }, [atlas]);

  const title = country ? plainName(country) : "The world";
  useEffect(() => {
    if (atlas) document.title = place === HOME ? "Bale: the world’s used-clothing trade" : `Bale: ${title}`;
  }, [atlas, place, title]);

  const open = useCallback(
    (id: string) => {
      setMarked(undefined);
      setTapped((old) => old && { ...old, open: false });
      change(goTo(view, id));
      scrollTo(0, 0);
    },
    [change, view],
  );
  const setYears = useCallback((years: number[]) => change({ years }), [change]);

  if (!trade || !facts || !onGlobe || !atlas) {
    return (
      <div className="frame">
        <h1 className="unseen">The world’s used-clothing trade</h1>
        {failed ? <Failed what="The trade data" onRetry={retry} /> : <Waiting>Loading the trade data.</Waiting>}
      </div>
    );
  }

  const { years, totals, unit, doubts } = facts;
  const last = years.length - 1;
  const name = country ? nameInSentence(country) : "the world";
  const side: Side = at?.side ?? "buys";
  const doing = at ? `used clothing ${name} ${side === "buys" ? "bought" : "shipped"}` : "used clothing that crossed a border";

  const bales = years.map((year, k): Bale => ({
    id: `${k - last}`, // the later year keeps its bale when an earlier one is added, so it slides
    title: yearLabel(year, doubts),
    folds: facts.rows.map((r) => ({ id: r.id, name: r.name, short: r.short, color: r.color, amount: r.amounts[k]! })),
  }));
  const colors = at?.side === "ships"
    ? [{ name: `Shipped from ${name}`, color: regionOf(at.country).color }]
    : REGIONS.filter((r) => facts.rows.some((row) => row.color === r.color)).map((r) => ({ name: phone ? r.short : r.name, color: r.color }));

  const n = atlas.yearly.years.indexOf(years[last]!);
  const inYear = (id: string) => ({ bought: atlas.yearly.usedInTonnes[id]?.[n] ?? 0, shipped: atlas.yearly.usedOutTonnes[id]?.[n] ?? 0 });
  const inThatYear = `in ${yearInSentence(years[last]!, doubts)}`;
  function about(id: string, kind: "arrow" | "place"): string {
    const ofAll = (part: number) => `${percent(part / totals[last]!)} of ${at ? "the total" : "the world’s"}`;
    if (at) {
      if (id === at.country.id) return `${startSentence(side === "buys" ? "bought" : "shipped")} ${amount(totals[last]!, unit)} ${inThatYear}`;
      const partner = at.partners.find((p) => p.country.id === id)?.amounts[last] ?? 0;
      if (!partner) return `Nothing ${side === "buys" ? "shipped to" : "bought from"} ${name} ${inThatYear}`;
      // An arrow's title has both ends of it, and a country's has only its own name.
      return `${amount(partner, unit)} ${kind === "arrow" ? "" : `${side === "buys" ? "to" : "from"} ${name} `}${inThatYear}, ${ofAll(partner)}`;
    }
    const route = world!.routes.find((r) => `${r.from.id}-${r.to.id}` === id)?.amounts[last];
    if (route) return `${amount(route, unit)} ${inThatYear}, ${ofAll(route)}`;
    const { bought, shipped } = inYear(id);
    return `Bought ${amount(bought, "tonnes")} and shipped ${amount(shipped, "tonnes")} ${inThatYear}`;
  }

  /** What is lit in the bale. The world's folds are regions: a route belongs to the one that shipped it, a country to none. */
  const pointed = world?.routes.find((r) => `${r.from.id}-${r.to.id}` === marked);
  const fold = !world || world.rows.some((r) => r.id === marked) ? marked : pointed && regionOf(pointed.from).color;

  const missing = missingFrom(place, at?.side);
  const before = countedIn(place);
  const incomplete = missing && years.some((y) => missing.years.includes(y));
  const notes = [
    // The sentence has said what is missing if one of the years on the page is without it.
    incomplete ? missing.more : missingNote(place, at?.side),
    country && !incomplete ? noReport(name, country.unreported, years) : undefined,
    before && `Until ${before.until}, ${name} was counted in ${nameInSentence(atlas.byId.get(before.as)!)}.`,
  ].filter((note) => note !== undefined);
  const rings = onGlobe.names.some((g) => g.ring);
  const switches = (
    <div className="controls switches">
      {at && (
        <Either
          label={`What ${name} does`}
          value={side}
          choices={SIDES}
          onPick={(next) => change({ side: next === largerSide(atlas, place, years) ? undefined : next })}
        />
      )}
      <Either label="Measured in" value={unit} choices={UNITS} onPick={(next) => change({ unit: next })} />
    </div>
  );
  const strip = (
    <YearStrip
      history={facts.history}
      years={view.years}
      unit={unit}
      label={startSentence(doing)}
      title={<EveryYear unit={unit} />}
      doubts={doubts}
      onPick={setYears}
      ready={!waiting}
      high={large ? 76 : undefined}
    />
  );
  const toWorld = country && (
    <a
      href={writeLink(goToWorld(view))}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return; // opens a new tab, as any link would
        e.preventDefault();
        open(WORLD);
      }}
    >
      See the whole world
    </a>
  );
  const download = <Download file={`used-clothing-${place}-${years.join("-")}.csv`} lines={() => (at ? placeCsv(at) : worldCsv(world!))} />;
  return (
    <>
      <div className="frame page" ref={page}>
        <div className="intro">
          <p>
            <span>Many of the clothes people give away are sold abroad in bales.</span> <span>Bale shows who ships them and who buys them, every year since 1995.</span>
          </p>
          <a className="button" href="#film" onClick={(e) => e.metaKey || e.ctrlKey || e.shiftKey || film.current?.play()}>
            <Play /> Watch Bale in 41 seconds
          </a>
        </div>
        <div className="controls">
          <PlacePicker label="Country" places={places} value={place} onPick={open} />
          <YearPicker years={view.years} doubts={doubts} onPick={setYears} />
        </div>
        {!phone && switches}

        <div className="name">
          <PlaceName sizes={phone ? [68, 52] : large ? [168, 136, 104, 84] : [104, 84, 64]}>{title}</PlaceName>
          {place === HOME && (
            <p>
              In July 2016 it raised its tariff on used clothes. <a href="./rwanda/">Did that keep them out?</a>
            </p>
          )}
        </div>

        <div className="side" data-waiting={waiting || undefined}>
          <Globe
            countries={atlas.byId}
            routes={onGlobe.routes}
            names={onGlobe.names}
            focus={country?.id}
            scale={onGlobe.scale}
            unit={unit}
            label={`A globe. ${facts.sentence} ${onGlobe.caption && `${onGlobe.caption} The same numbers are in the table.`}`}
            marked={marked}
            onMark={setMarked}
            about={about}
            colors={colors}
            onPick={(id, by) => (by === "mouse" ? open(id) : setTapped({ id, open: true }))}
            beside={!phone && toWorld}
          >
            {phone && strip /* So that someone who plays the years sees the arrows change. */}
          </Globe>
          <p className="note">{onGlobe.caption}</p>
          {phone && toWorld}
        </div>

        {phone && switches /* Above the globe, they would push it off the first screen. */}
        <div className="numbers" data-waiting={waiting || undefined}>
          {failed && <Failed what={`The data for ${view.years.join(" and ")}`} onRetry={retry} />}
          {waiting && <Late key={view.years.join()} what={`The data for ${view.years.join(" and ")}`} />}
          <Sentence key={place}>{facts.sentence}</Sentence>
          <Said>{facts.sentence}</Said>
          {!phone && strip}
          {totals.some((t) => t > 0) && (
            <Bales
              bales={bales}
              unit={unit}
              label={facts.sentence}
              says={`A bale of cloth, with a stripe for each ${at ? `large ${side === "buys" ? "supplier" : "buyer"}` : "region that shipped it"}`}
              most={facts.most}
              colors={phone ? colors : [] /* On a wider screen they are right beside it, under the globe. */}
              marked={fold}
              onMark={setMarked}
              high={large ? 84 : undefined}
            />
          )}
          {notes.length > 0 && <p className="note">{notes.map(withLink)}</p>}
        </div>

        <div className="rest" data-waiting={waiting || undefined}>
          {at && totals.some((t) => t > 0) && (
            <Partners key={`${place}${side}`} at={at} caption={`${startSentence(doing)}, by ${side === "buys" ? "where it was shipped from" : "buyer"}`} marked={marked} onMark={setMarked}>
              {download}
            </Partners>
          )}
          {world && (
            <>
              <Table caption="Used clothing that crossed a border, by where it was shipped from" head={headings("Shipped from", years, doubts)} rows={rowsOf(world)} foot={totalLine(world)} marked={fold} onMark={setMarked} />
              <h2>The largest routes</h2>
              <Table
                caption="The largest routes"
                head={headings("From and to", years, doubts)}
                rows={world.routes.slice(0, 80).map((r) => ({
                  id: `${r.from.id}-${r.to.id}`,
                  name: `${r.from.name} to ${r.to.name}`,
                  color: regionOf(r.from).color,
                  cells: cells(r, totals, unit),
                }))}
                first={10}
                beside={download}
                marked={marked}
                onMark={setMarked}
              />
            </>
          )}
          {rings && (
            <p className="note">
              A ring on the globe marks a place that also resells. It buys and ships at least 1% of the world’s tonnes, and buys at least a third as much as it ships.
            </p>
          )}
        </div>
      </div>
      {/* Outside the grid above, or its globe, which stays in view, would slide over it. */}
      <Film ref={film} />
      {tapped && (
        <Suspense>
          <Sheet trade={trade} id={tapped.id} unit={unit} open={tapped.open} onClose={() => setTapped({ ...tapped, open: false })} onOpen={open} />
        </Suspense>
      )}
    </>
  );
}

const goToWorld = (view: Parameters<typeof goTo>[0]) => ({ ...view, ...goTo(view, WORLD) });

/** A note that names the Rwanda page leads there. */
function withLink(note: string) {
  const name = "the Rwanda page";
  const [start, end] = note.split(name);
  return (
    <Fragment key={note}>
      {start}
      {end !== undefined && <a href="./rwanda/">{name}</a>}
      {end}{" "}
    </Fragment>
  );
}

type PartnersProps = { at: PlaceFacts; caption: string; marked?: string; onMark: (id: string | undefined) => void; children: ReactNode };
/** The folds of the bale as a table, which can also list every supplier or buyer by itself. */
function Partners({ at, caption, marked, onMark, children }: PartnersProps) {
  const [all, setAll] = useState(false);
  const [first, who] = at.side === "ships" ? ["Bought by", "buyers"] : ["Shipped from", "suppliers"];
  return (
    <>
      <Table caption={caption} head={headings(first, at.years, at.doubts)} rows={all ? everyone(at) : rowsOf(at)} foot={totalLine(at)} marked={marked} onMark={onMark} />
      <div className="buttons">
        {at.partners.length > NAMED && (
          <button type="button" className="button" aria-expanded={all} onClick={() => setAll(!all)}>
            {all ? `Show the ${NAMED} largest ${who}` : `Show all ${at.partners.length} ${who}`}
          </button>
        )}
        {children}
      </div>
    </>
  );
}
