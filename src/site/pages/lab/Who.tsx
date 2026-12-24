// Picking one country, several, or a group. Picking replaces who was there, "Add a country" adds to them.
import { useEffect, useMemo, useRef, useState } from "react";
import type { Country } from "../../../data/format.ts";
import { Cross } from "../../parts/icons.tsx";
import { PlacePicker } from "../../parts/PlacePicker.tsx";
import { groupOf, inAList, type Naming } from "./groups.ts";

type Props = {
  label: string;
  /** Countries that trade. The model's first answer says which ones do. */
  places: Country[];
  naming: Naming;
  value: string[] | "all";
  /** "Everywhere", where that can be picked. */
  everyone?: string;
  /** Something to know about these countries. */
  note?: string;
  onPick: (value: string[] | "all") => void;
};

const ALL = "all";
/** More names than this wait behind a button. */
const FEW = 6;

export function Who({ label, places, naming, value, everyone, note, onPick }: Props) {
  const { byId, groups } = naming;
  const picked = value === "all" ? [] : value;
  const group = groupOf(picked, groups);
  const countries = useMemo(() => inAList(places).map((c) => ({ ...c, under: "Countries" })), [places]);
  const offered = useMemo(
    () => [...(everyone ? [{ id: ALL, name: everyone }] : []), ...groups.map((g) => ({ id: g.id, name: g.name, under: "Groups" })), ...countries],
    [everyone, groups, countries],
  );
  const pick = (id: string) => onPick(id === ALL ? "all" : (groups.find((g) => g.id === id)?.ids ?? [id]));

  const nameOf = (id: string) => byId.get(id)?.name ?? id;
  const several = !group && picked.length > 1;
  const says = several ? (picked.length === 2 ? picked.map(nameOf).join(" and ") : `${nameOf(picked[0]!)} and ${picked.length - 1} others`) : undefined;
  const remarks = [group?.about, note].filter((text) => text !== undefined);
  return (
    <div className="box">
      <div className="box-top">
        <span>{label}</span>
        {picked.length > 0 && !group && (
          <PlacePicker
            link
            says="Add a country"
            label={`Add a country to “${label}”`}
            places={countries.filter((c) => !picked.includes(c.id))}
            value=""
            onPick={(id) => onPick([...picked, id])}
          />
        )}
      </div>
      <PlacePicker label={label} search="Search countries and groups" places={offered} value={value === "all" ? ALL : (group?.id ?? (several ? "" : picked[0]!))} says={says} onPick={pick} />
      {(remarks.length > 0 || picked.length > 1) && (
        <div className="box-more">
          {remarks.map((text) => (
            <p key={text} className="note">
              {text}
            </p>
          ))}
          {picked.length > 1 && <Picked ids={picked} nameOf={nameOf} onPick={onPick} />}
        </div>
      )}
    </div>
  );
}

/** Everyone picked, each with a way out. */
function Picked({ ids, nameOf, onPick }: { ids: string[]; nameOf: (id: string) => string; onPick: (ids: string[]) => void }) {
  const [all, setAll] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  /** A name that was pressed is gone, so the next one takes over the keyboard. */
  const [next, setNext] = useState<number>();
  useEffect(() => {
    if (next !== undefined) list.current?.querySelectorAll("button")[Math.min(next, ids.length - 1)]?.focus();
  }, [next, ids.length]);
  const few = ids.length <= FEW;
  return (
    <>
      {!few && (
        <button type="button" className="textlink" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? "Hide the names" : `Show all ${ids.length}, or take one out`}
        </button>
      )}
      {(few || all) && (
        <ul className="picked" ref={list}>
          {ids.map((id, n) => (
            <li key={id}>
              <button
                type="button"
                aria-label={`Take out ${nameOf(id)}`}
                onClick={() => {
                  setNext(n);
                  onPick(ids.filter((other) => other !== id));
                }}
              >
                {nameOf(id)}
                <Cross />
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
