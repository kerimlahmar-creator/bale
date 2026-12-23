// The first page: one country's trade in used clothes, or the whole world's. docs/research/design-references.md, part 1.6.
import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { Bales, type Bale } from "../bale/Bales.tsx";
import { largerSide } from "../data.ts";
import { placeFacts, worldFacts, type PlaceFacts } from "../facts.ts";
import { Globe } from "../globe/Globe.tsx";
import { goTo, HOME, writeLink, type Side } from "../link.ts";
import { amount, percent, type Unit } from "../numbers.ts";
import { Either } from "../parts/Either.tsx";
import { useTrade, useView } from "../parts/hooks.ts";
import { useNarrow, useSize } from "../parts/measure.ts";
import { PlacePicker } from "../parts/PlacePicker.tsx";
import { Download, Failed, PlaceName, Said, Waiting } from "../parts/small.tsx";
import { Table } from "../parts/Table.tsx";
import { YearPicker } from "../parts/YearPicker.tsx";
import { YearStrip } from "../parts/YearStrip.tsx";
import { countedIn, missingNote, nameInSentence, plainName, regionOf, REGIONS, startSentence, WORLD, yearLabel } from "../places.ts";
import { NAMED } from "../rows.ts";
import { Film } from "./globe/Film.tsx";
import "./globe/page.css";
import { placeOnGlobe, worldOnGlobe } from "./globe/onGlobe.ts";
import { cells, everyone, headings, placeCsv, rowsOf, worldCsv } from "./globe/tables.ts";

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
  const [marked, setMarked] = useState<string>();
  const [tapped, setTapped] = useState<{ id: string; open: boolean }>();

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

  const { years, totals, unit } = facts;
  const last = years.length - 1;
  const name = country ? nameInSentence(country) : "the world";
  const side: Side = at?.side ?? "buys";
  const doing = at ? `used clothing ${name} ${side === "buys" ? "bought" : "shipped"}` : "used clothing that crossed a border";

  const bales = years.map((year, k): Bale => ({
    id: `${k - last}`, // the later year keeps its bale when an earlier one is added, so it slides
    title: yearLabel(year),
    folds: facts.rows.map((r) => ({ id: r.id, name: r.name, short: r.short, color: r.color, amount: r.amounts[k]! })),
  }));
  const colors = at?.side === "ships"
    ? [{ name: `Shipped from ${name}`, color: regionOf(at.country).color }]
    : REGIONS.filter((r) => facts.rows.some((row) => row.color === r.color));

  const n = atlas.yearly.years.indexOf(years[last]!);
  const inYear = (id: string) => ({ bought: atlas.yearly.usedInTonnes[id]?.[n] ?? 0, shipped: atlas.yearly.usedOutTonnes[id]?.[n] ?? 0 });
  function about(id: string): string {
    if (at) {
      if (id === at.country.id) return `${startSentence(side === "buys" ? "bought" : "shipped")} ${amount(totals[last]!, unit)}`;
      const partner = at.partners.find((p) => p.country.id === id)?.amounts[last] ?? 0;
      if (partner > 0) return `${amount(partner, unit)}, ${percent(partner / totals[last]!)}`;
      return `Nothing ${side === "buys" ? "shipped to" : "bought from"} ${name}`;
    }
    const { bought, shipped } = inYear(id);
    return `Bought ${amount(bought, "tonnes")}, shipped ${amount(shipped, "tonnes")}`;
  }

  const missing = missingNote(place, at?.side);
  const hollow = facts.history.some((h) => h.amount > 0 && at?.estimated.includes(h.year));
  const before = countedIn(place);
  const rings = onGlobe.names.some((g) => g.ring);
  const switches = (
    <div className="controls">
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
  const download = <Download file={`used-clothing-${place}-${years.join("-")}.csv`} lines={() => (at ? placeCsv(at) : worldCsv(world!))} />;
  return (
    <>
      <div className="frame page">
        <div className="controls">
          <PlacePicker label="Country" places={places} value={place} onPick={open} />
          <YearPicker years={view.years} place={place} side={at?.side} onPick={setYears} />
        </div>

        <div className="numbers" data-waiting={waiting || undefined}>
          {failed && <Failed what={`The data for ${view.years.join(" and ")}`} onRetry={retry} />}
          <PlaceName sizes={phone ? [68, 52] : [104, 84, 64]}>
            {title}
          </PlaceName>
          <Sentence key={place}>{facts.sentence}</Sentence>
          <Said>{facts.sentence}</Said>
          {totals.some((t) => t > 0) && <Bales bales={bales} unit={unit} label={facts.sentence} colors={colors} marked={marked} onMark={setMarked} />}
          <p className="titled">
            <b>Every year</b> in {unit === "tonnes" ? "tonnes" : "US dollars"}
          </p>
          <YearStrip history={facts.history} years={view.years} unit={unit} label={startSentence(doing)} place={place} side={at?.side} estimated={at?.estimated} onPick={setYears} ready={!waiting} />
          {missing && <p className="note">{missing}</p>}
          {hollow && <p className="note">Hollow columns: at least half of that year’s weight is an estimate from the price, because the one on record can’t be right.</p>}
          {before && <p className="note">Until {`${before.until}, ${name} was counted in ${nameInSentence(atlas.byId.get(before.as)!)}.`}</p>}
        </div>

        <div className="side" data-waiting={waiting || undefined}>
          {!phone && switches}
          <Globe
            countries={atlas.byId}
            routes={onGlobe.routes}
            names={onGlobe.names}
            focus={country?.id}
            total={at && totals[last]}
            unit={unit}
            label={`A globe. ${facts.sentence} ${onGlobe.caption && `${onGlobe.caption} The same numbers are in the table.`}`}
            marked={marked}
            onMark={setMarked}
            about={about}
            onPick={(id, by) => (by === "mouse" ? open(id) : setTapped({ id, open: true }))}
          />
          <p className="note">{onGlobe.caption}</p>
          <p className="links">
            {place === HOME && <a href="./rwanda/">What Rwanda’s 2016 tariff did</a>}
            {country && (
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
            )}
            <a href="#film">Watch Bale in 41 seconds</a>
          </p>
          {phone && switches /* Above the globe, they would push it off the first screen. */}
        </div>

        <div className="rest" data-waiting={waiting || undefined}>
          {totals.some((t) => t > 0) && (
            <Table
              caption={`${startSentence(doing)}, by ${side === "buys" ? "where it was shipped from" : "buyer"}`}
              head={headings(side === "buys" ? "Shipped from" : "Bought by", years)}
              rows={rowsOf(facts)}
              foot={["Total", ...cells({ amounts: totals }, totals, unit)]}
              marked={marked}
              onMark={setMarked}
            />
          )}
          {world && (
            <>
              <h2>The largest routes</h2>
              <Table
                caption="The largest routes"
                head={headings("From and to", years)}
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
          {at && totals.some((t) => t > 0) && (
            <More key={`${place}${side}`} at={at}>
              {download}
            </More>
          )}
          {rings && (
            <p className="note">
              A ring on the globe marks a place that also resells. It buys and ships at least 1% of the world’s tonnes, and buys at least a third as much as it ships.
            </p>
          )}
        </div>
      </div>
      {/* Outside the grid above, or its globe, which stays in view, would slide over it. */}
      <Film />
      {tapped && (
        <Suspense>
          <Sheet trade={trade} id={tapped.id} unit={unit} open={tapped.open} onClose={() => setTapped({ ...tapped, open: false })} onOpen={open} />
        </Suspense>
      )}
    </>
  );
}

const goToWorld = (view: Parameters<typeof goTo>[0]) => ({ ...view, ...goTo(view, WORLD) });

/** For those who want more than the folds of the bale: every supplier or buyer by itself, and the file. */
function More({ at, children }: { at: PlaceFacts; children: ReactNode }) {
  const [shown, setShown] = useState(false);
  const who = at.side === "ships" ? "buyers" : "suppliers";
  return (
    <>
      <div className="buttons">
        {at.partners.length > NAMED && (
          <button type="button" className="button" aria-expanded={shown} onClick={() => setShown(!shown)}>
            {shown ? `Hide the list of all ${who}` : `Show all ${at.partners.length} ${who}`}
          </button>
        )}
        {children}
      </div>
      {shown && <Table caption={`All ${who}`} head={headings(at.side === "buys" ? "Shipped from" : "Bought by", at.years)} rows={everyone(at)} />}
    </>
  );
}
