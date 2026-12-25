// Where the clothes go instead: a globe with the routes that change most, and the countries at the other end of them.
import { memo, useMemo, useState } from "react";
import type { Change, Outcome } from "../../../model/types.ts";
import { Globe, type GlobeName, type Route } from "../../globe/Globe.tsx";
import { loadAtlas } from "../../data.ts";
import { brief, threeDigits } from "../../numbers.ts";
import { useNarrow } from "../../parts/measure.ts";
import { useLoaded } from "../scorecard/files.ts";
import { Table } from "../../parts/Table.tsx";
import { alsoResells, regionOf, shortName } from "../../places.ts";
import { movedBy, type Subject } from "./answer.ts";
import { said, type Naming } from "./groups.ts";
import { hubsNote, startsApart } from "./notes.ts";
import { movedWords, shifted } from "./tables.ts";
import { groupBy } from "../../../model/group.ts";

const ROUTES = { phone: 8, desktop: 12 };
/** Suppliers with less of the drawn tonnes than this are named only when they are behind the globe. So are buyers, on a phone. */
const NAME_ABOVE = 0.05;

type Props = { changes: Change[]; outcome: Outcome; subject: Subject; naming: Naming };

export const Elsewhere = memo(function Elsewhere({ changes, outcome, subject, naming }: Props) {
  const phone = useNarrow();
  const { byId } = naming;
  const { got: atlas } = useLoaded(loadAtlas);
  const [marked, setMarked] = useState<string>();
  const [asTable, setAsTable] = useState(false);
  const moved = useMemo(() => movedBy(changes, subject, outcome, ROUTES[phone ? "phone" : "desktop"]), [changes, subject, outcome, phone]);

  const { routes, names } = useMemo(() => {
    const routes = moved.routes.flatMap((r): Route[] => {
      const from = byId.get(r.from);
      return from && byId.has(r.to) ? [{ id: `${r.from}-${r.to}`, from: r.from, to: r.to, amount: Math.abs(r.tonnes), color: regionOf(from).color, dashed: true }] : [];
    });
    const world = outcome.worldTonnes.before;
    const trade = (side: "importers" | "exporters", id: string) => outcome[side].find((c) => c.id === id)?.tonnes.before ?? 0;
    const parts = (end: "from" | "to") =>
      [...groupBy(routes, (r) => r[end])].map(([id, list]) => [id, list.reduce((sum, r) => sum + r.amount, 0) / moved.drawn] as const).sort((a, b) => b[1] - a[1]);
    // Where the clothes go is what the picture is about, so those names come before the names of the suppliers.
    const going = parts("to");
    const names = [
      ...going.map(([id, part]) => ({ id, small: phone && part <= NAME_ABOVE })),
      ...parts("from").flatMap(([id, part]) => (going.some(([other]) => other === id) ? [] : [{ id, small: part <= NAME_ABOVE }])),
    ]
      .filter(({ id }) => !subject.ids.includes(id))
      .map(({ id, small }): GlobeName => ({ id, small, text: shortName(byId.get(id)!), ring: alsoResells(trade("importers", id), trade("exporters", id), world) }));
    return { routes, names };
  }, [moved, outcome, subject, byId, phone]);

  if (!routes.length) return null;
  const words = movedWords(moved, said(subject.ids, naming), changes[0]!);
  const most = Math.max(...moved.countries.map((c) => Math.abs(c.tonnes)));
  const tonnesOf = (id: string) => outcome.importers.find((c) => c.id === id)?.tonnes;
  const nameOf = (id: string) => byId.get(id)?.name ?? id;
  const alone = subject.ids.length === 1 ? subject.ids[0] : undefined;
  const listed = moved.countries.map((c) => c.id);
  const hubs = moved.way === "more" ? hubsNote(listed, outcome, naming) : undefined;
  return (
    <section className="elsewhere">
      <h2>{words.title}</h2>
      <div>
        <Globe
          countries={byId}
          routes={routes}
          names={names}
          focus={alone}
          group={alone ? undefined : subject.ids}
          scene={`${subject.ids.join()}/${moved.arrows}`}
          unit="tonnes"
          label={`A globe. ${words.under} The largest changes are in the table.`}
          marked={marked}
          onMark={setMarked}
          about={(id) => {
            const at = tonnesOf(id);
            const change = moved.routes.find((r) => `${r.from}-${r.to}` === id)?.tonnes ?? (at && at.after - at.before);
            return change === undefined ? undefined : `The model says ${change ? `${shifted(change)} a year` : "no change"}`;
          }}
        />
        <p className="note">
          {words.filled} {words.under}
        </p>
      </div>
      <div className="gains">
        <Table
          caption={`${words.head[0]} than before, in tonnes a year. The model’s answer, not a record.`}
          head={words.head}
          rows={moved.countries.map((c) => ({
            id: c.id,
            name: nameOf(c.id),
            cells: [
              <span key="adds" className="adds">
                <span aria-hidden="true">
                  <i style={{ width: `${(100 * Math.abs(c.tonnes)) / most}%` }} />
                </span>
                <span>{shifted(c.tonnes)}</span>
              </span>,
            ],
          }))}
          foot={moved.others.count ? [moved.others.count === 1 ? "1 other" : `${moved.others.count} others`, shifted(moved.others.tonnes)] : undefined}
          marked={marked}
          onMark={setMarked}
        />
        {hubs && <p className="note">{hubs}</p>}
        {startsApart(listed, atlas, naming).map((note) => (
          <p key={note} className="note">
            {note}
          </p>
        ))}
        <button type="button" className="textlink" aria-expanded={asTable} onClick={() => setAsTable(!asTable)}>
          {asTable ? "Hide the table" : "Show the arrows as a table"}
        </button>
      </div>
      {asTable && (
        <div className="whole">
          <Table
            caption="The routes drawn on the globe, in tonnes a year"
            head={["From and to", "Before", "Model says"]}
            rows={moved.routes.map(({ from, to }) => {
              const { before, after } = outcome.routes.find((r) => r.from === from && r.to === to)!.tonnes;
              return { id: `${from}-${to}`, name: `${nameOf(from)} to ${nameOf(to)}`, color: byId.has(from) ? regionOf(byId.get(from)!).color : undefined, cells: [brief(before, "tonnes"), brief(threeDigits(after), "tonnes")] };
            })}
            marked={marked}
            onMark={setMarked}
          />
        </div>
      )}
    </section>
  );
});
