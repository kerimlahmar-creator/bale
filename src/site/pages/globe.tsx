// The first page: one country's trade in used clothes, or the whole world's. docs/research/design-references.md, part 1.6.
import { Fragment, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Bales, type Bale } from "../bale/Bales.tsx";
import { largerSide } from "../data.ts";
import { yearInSentence, yearLabel } from "../doubts.ts";
import { placeFacts, worldFacts, type PlaceFacts } from "../facts.ts";
import { Globe } from "../globe/Globe.tsx";
import { goTo, HOME, placeInLink, start, writeLink, type Side } from "../link.ts";
import { besides } from "../lists.ts";
import { amount, percent, type Unit } from "../numbers.ts";
import { Either } from "../parts/Either.tsx";
import { useTrade, useView } from "../parts/hooks.ts";
import { Play } from "../parts/icons.tsx";
import { useNarrow, useSize } from "../parts/measure.ts";
import { PlacePicker } from "../parts/PlacePicker.tsx";
import { Download, Failed, Go, Late, PlaceName, Said, Waiting } from "../parts/small.tsx";
import { Table } from "../parts/Table.tsx";
import { YearPicker } from "../parts/YearPicker.tsx";
import { EveryYear, YearStrip } from "../parts/YearStrip.tsx";
import { nameInSentence, plainName, regionOf, REGIONS, startSentence, WORLD } from "../places.ts";
import { NAMED } from "../rows.ts";
import { Film, type Player } from "./globe/Film.tsx";
import { notesOn } from "./globe/notes.ts";
import "./globe/page.css";
import { placeOnGlobe, worldOnGlobe } from "./globe/onGlobe.ts";
import { cells, ESTIMATE, everyone, hasEstimate, headings, placeCsv, rowsOf, totalLine, worldCsv } from "./globe/tables.ts";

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
  const { place } = view;
  const country = atlas?.byId.get(place);
  // A link can name a place that is not in the records. The page opens on Rwanda then, and says so.
  const [linked, setLinked] = useState(() => placeInLink(location.search));
  const lost = atlas && linked && linked !== WORLD && !atlas.byId.has(linked) ? linked : undefined;
  const nowhere = atlas && !country && place !== WORLD;
  useEffect(() => {
    if (lost) change({ ...start(HOME), side: undefined }, true);
  }, [lost, change]);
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
      setLinked(undefined);
      setTapped((old) => old && { ...old, open: false });
      change(goTo(view, id));
      scrollTo(0, 0);
    },
    [change, view],
  );
  const setYears = useCallback((years: number[]) => change({ years }), [change]);

  if (!trade || !facts || !onGlobe || !atlas || nowhere) {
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
    total: totals[k]!,
    folds: facts.rows.map((r) => ({ id: r.id, name: r.name, short: r.short, color: r.color, amount: r.amounts[k]! })),
  }));
  const colors = at?.side === "ships"
    ? [{ name: `Shipped from ${name}`, color: regionOf(at.country).color }]
    : REGIONS.filter((r) => facts.rows.some((row) => row.color === r.color)).map((r) => ({ name: phone ? r.short : r.name, color: r.color }));

  const n = atlas.yearly.years.indexOf(years[last]!);
  const inYear = (id: string) => ({ bought: atlas.yearly.usedInTonnes[id]?.[n] ?? 0, shipped: atlas.yearly.usedOutTonnes[id]?.[n] ?? 0 });
  const inThatYear = `in ${yearInSentence(years[last]!, doubts)}`;
  const onRoute = (guessed: number[]) => `in ${yearInSentence(years[last]!, doubts, true)}${guessed.includes(years[last]!) ? ", an estimate from the price" : ""}`;
  function about(id: string, kind: "arrow" | "place"): string {
    const ofAll = (part: number) => `${percent(part / totals[last]!)} of ${at ? "the total" : "the world’s"}`;
    if (at) {
      if (id === at.country.id) return `${startSentence(side === "buys" ? "bought" : "shipped")} ${amount(totals[last]!, unit)} ${inThatYear}`;
      const partner = at.partners.find((p) => p.country.id === id);
      const traded = partner?.amounts[last];
      if (!partner || !traded) return `Nothing ${side === "buys" ? "shipped to" : "bought from"} ${name} ${inThatYear}`;
      // An arrow's title has both ends of it, and a country's has only its own name.
      const [seller, buyer] = (side === "buys" ? [partner.country, at.country] : [at.country, partner.country]).map(nameInSentence) as [string, string];
      return `${amount(traded, unit)} ${kind === "arrow" ? "" : `${side === "buys" ? "to" : "from"} ${name} `}${onRoute(partner.guessed)}, ${ofAll(traded)}${besides(seller, buyer, partner.unlisted[last])}`;
    }
    const route = world!.routes.find((r) => `${r.from.id}-${r.to.id}` === id);
    if (route?.amounts[last]) return `${amount(route.amounts[last], unit)} ${onRoute(route.guessed)}, ${ofAll(route.amounts[last])}${besides(nameInSentence(route.from), nameInSentence(route.to), route.unlisted[last])}`;
    const { bought, shipped } = inYear(id);
    return `Bought ${amount(bought, "tonnes")} and shipped ${amount(shipped, "tonnes")} ${inThatYear}`;
  }

  /** What is lit in the bale. The world's folds are regions: a route belongs to the one that shipped it, a country to none. */
  const pointed = world?.routes.find((r) => `${r.from.id}-${r.to.id}` === marked);
  const fold = !world || world.rows.some((r) => r.id === marked) ? marked : pointed && regionOf(pointed.from).color;

  const notes = notesOn(atlas, place, years, facts);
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
  const addressOf = (id: string) => writeLink({ ...view, ...goTo(view, id) });
  const toWorld = country && (
    <Go to={addressOf(WORLD)} onGo={() => open(WORLD)}>
      See the whole world
    </Go>
  );
  const words = (
    <>
      {failed && <Failed what={`The data for ${view.years.join(" and ")}`} onRetry={retry} />}
      {waiting && <Late key={view.years.join()} what={`The data for ${view.years.join(" and ")}`} />}
      <Sentence key={place}>{facts.sentence}</Sentence>
      <Said>{facts.sentence}</Said>
    </>
  );
  const arrows = onGlobe.title && <p className="note globe-title">{onGlobe.title}</p>;
  const largest = world?.routes.slice(0, 80).map((r) => ({
    id: `${r.from.id}-${r.to.id}`,
    name: `${r.from.name} to ${r.to.name}`,
    color: regionOf(r.from).color,
    cells: cells(r, world),
  })) ?? [];
  const download = <Download file={`used-clothing-${place}-${years.join("-")}.csv`} lines={() => (at ? placeCsv(at) : worldCsv(world!))} />;
  return (
    <>
      {lost && <p className="frame trouble">There is no place with the code “{lost.slice(0, 20)}” in the records, so this link opened on Rwanda.</p>}
      <div className="frame page" ref={page}>
        <div className="intro">
          <p>
            <span>Many of the clothes people give away are sold abroad in bales.</span> <span>Bale shows who ships them and who buys them, every year since 1995.</span>
          </p>
          <a className="button" href="#film" onClick={(e) => e.metaKey || e.ctrlKey || e.shiftKey || film.current?.play()}>
            <Play /> Watch Bale in 41 seconds, with sound
          </a>
        </div>
        <div className="controls">
          <PlacePicker label="Country" named places={places} value={place} onPick={open} />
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
          {!phone && arrows}
          <Globe
            countries={atlas.byId}
            routes={onGlobe.routes}
            names={onGlobe.names}
            focus={country?.id}
            scale={onGlobe.scale}
            unit={unit}
            label={`A globe. ${facts.sentence} ${onGlobe.title && `${onGlobe.title} ${onGlobe.caption} The same numbers are in the table.`}`}
            marked={marked}
            onMark={setMarked}
            about={about}
            colors={colors}
            onPick={(id, by) => (by === "mouse" ? open(id) : setTapped({ id, open: true }))}
            beside={!phone && toWorld}
          >
            {/* On a phone the globe comes higher, then the answer, and then what changes the arrows, so that they are still in view. */}
            {phone && arrows}
            {phone && words}
            {phone && strip}
            {phone && switches}
          </Globe>
          <p className="note">{onGlobe.caption}</p>
          {phone && toWorld}
        </div>

        <div className="numbers" data-waiting={waiting || undefined}>
          {!phone && words}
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
            <Partners key={`${place}${side}`} at={at} caption={`${startSentence(doing)}, by ${side === "buys" ? "where it was shipped from" : "buyer"}`} marked={marked} onMark={setMarked} addressOf={addressOf} onOpen={open}>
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
                rows={largest}
                first={10}
                beside={download}
                marked={marked}
                onMark={setMarked}
              />
              {hasEstimate(largest) && <p className="note">{ESTIMATE}</p>}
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

type PartnersProps = { at: PlaceFacts; caption: string; marked?: string; onMark: (id: string | undefined) => void; addressOf: (id: string) => string; onOpen: (id: string) => void; children: ReactNode };
/** The folds of the bale as a table, which can also list every supplier or buyer by itself. */
function Partners({ at, caption, marked, onMark, addressOf, onOpen, children }: PartnersProps) {
  const [all, setAll] = useState(false);
  const [first, who] = at.side === "ships" ? ["Bought by", "buyers"] : ["Shipped from", "suppliers"];
  const partners = new Set(at.partners.map((p) => p.country.id));
  const rows = (all ? everyone(at) : rowsOf(at)).map((r) => (partners.has(r.id) ? { ...r, href: addressOf(r.id) } : r));
  return (
    <>
      <Table caption={caption} head={headings(first, at.years, at.doubts)} rows={rows} foot={totalLine(at)} marked={marked} onMark={onMark} onOpen={onOpen} />
      {hasEstimate(rows) && <p className="note">{ESTIMATE}</p>}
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
