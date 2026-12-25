// The fields for one change: who does it, to whose clothes, and what it is.
import { Checkbox } from "@base-ui/react/checkbox";
import { useRef, useState } from "react";
import type { Country } from "../../../data/format.ts";
import type { Change, Outcome } from "../../../model/types.ts";
import { Either } from "../../parts/Either.tsx";
import { Check } from "../../parts/icons.tsx";
import { priceOf } from "./answer.ts";
import { endDeals, haveDeals, kindOf, oneTariff, partnersOf, setDuty, setFactor, setKind, setPartners, setWho, today, whoOf, type Duties, type Kind } from "./form.ts";
import type { Naming } from "./groups.ts";
import { todayNotes, unionNote } from "./notes.ts";
import { Rule } from "./Rule.tsx";
import { Limit, NumberBox, Slide } from "./Slide.tsx";
import { Who } from "./Who.tsx";

/** What stays the same whatever the reader asks. `base` is any answer of the model: the trade before is the same in all. */
export type Known = { duties: Duties; naming: Naming; ids: string[]; base?: Outcome };
type Props = Known & { change: Change; onSet: (change: Change) => void };

const KINDS: { value: Kind; text: string }[] = [
  { value: "duty", text: "Tariff" },
  { value: "ban", text: "Ban" },
  { value: "exportBan", text: "Stop exports" },
  { value: "supply", text: "Give more or less" },
];
const ASKS: Record<Kind, { who: string; partners?: string }> = {
  duty: { who: "Who changes the rules?", partners: "On clothes from" },
  ban: { who: "Who changes the rules?", partners: "On clothes from" },
  exportBan: { who: "Who stops shipping?", partners: "To" },
  supply: { who: "Who gives more or less?" },
};

export function ChangeFields({ change, onSet, duties, naming, ids, base }: Props) {
  const kind = kindOf(change);
  const who = whoOf(change);
  const rare = kind === "exportBan" || kind === "supply";
  const [more, setMore] = useState(false);
  const all = [...naming.byId.values()];
  const trading = (side: "importers" | "exporters"): Country[] => base?.[side].flatMap((c) => naming.byId.get(c.id) ?? []) ?? all;
  const [mine, theirs] = rare ? (["exporters", "importers"] as const) : (["importers", "exporters"] as const);
  const asks = ASKS[kind];
  const charge = today(who, duties);
  const now = rare ? [] : todayNotes(who, duties, naming);
  /** The other kinds as they were left, for whoever comes back to one. A case, a reset or the Back button ends that. */
  const left = useRef<{ here?: Change; kinds: Partial<Record<Kind, Change>> }>({ kinds: {} });
  const kinds = () => (left.current.here === change ? left.current.kinds : {});
  const set = (next: Change) => {
    left.current = { here: next, kinds: kinds() };
    onSet(next);
  };
  /** The tariff that has just taken the place of the button that asked for it. */
  const [asked, setAsked] = useState<Change>();
  const setOne = () => {
    const next = oneTariff(who, "all", duties);
    setAsked(next);
    set(next);
  };
  const setKindTo = (next: Kind) => {
    const was = kinds();
    const here = setKind(change, next, duties, was[next]);
    left.current = { here, kinds: { ...was, [kind]: change } };
    onSet(here);
  };

  return (
    <>
      <div className="boxes">
        <Who
          label={asks.who}
          places={trading(mine)}
          naming={naming}
          value={who}
          note={unionNote(who, kind, naming)}
          onPick={(ids) => ids !== "all" && set(setWho(change, ids, duties))}
        />
        {asks.partners && (
          <Who
            label={asks.partners}
            places={trading(theirs).filter((c) => who.length > 1 || c.id !== who[0])}
            naming={naming}
            value={partnersOf(change)}
            everyone="Everywhere"
            onPick={(ids) => set(setPartners(change, ids, duties))}
          />
        )}
        <div className="kinds" data-all={more || rare || undefined}>
          <Either label="What changes?" value={kind} choices={more || rare ? KINDS : KINDS.slice(0, 2)} onPick={setKindTo} />
          {!rare && (
            <button type="button" className="button" aria-expanded={more} onClick={() => setMore(!more)}>
              {more ? "Hide" : "Other"}
            </button>
          )}
        </div>
      </div>
      {change.kind === "today" ? (
        <div className="field">
          <span className="label">New tariff</span>
          <button type="button" className="button" onClick={setOne}>
            {`Set ${who.length > 1 ? `one tariff for ${who.length > 2 ? `all ${who.length}` : "both"}` : "a tariff"}`}
          </button>
          <p className="note">{now.join(" ")}</p>
        </div>
      ) : change.kind === "duty" ? (
        <Rule
          key={who.join()}
          asked={asked === change}
          duty={change.duty}
          now={charge.same && !charge.unknown ? charge.duty : undefined}
          price={base && priceOf(who, base)}
          notes={now}
          onSet={(duty) => set(setDuty(change, duty, ids))}
        />
      ) : (
        now.length > 0 && <p className="note">{now.join(" ")}</p>
      )}
      {change.kind === "duty" && typeof change.exporters === "string" && haveDeals(who, duties) && (
        <label className="tick">
          <Checkbox.Root checked={change.exporters === "all"} onCheckedChange={(end) => set(endDeals(change, end))} className="tick-box">
            <Checkbox.Indicator>
              <Check />
            </Checkbox.Indicator>
          </Checkbox.Root>
          End trade deals too
        </label>
      )}
      {change.kind === "supply" && <Giving factor={change.factor} onSet={(factor) => set(setFactor(change, factor, ids))} />}
    </>
  );
}

/** In percent. The box takes more than the line has room for. */
const GIVING = { line: { least: -50, most: 100 }, typed: { least: -90, most: 400 } };

function Giving({ factor, onSet }: { factor: number; onSet: (factor: number) => void }) {
  const percent = +((factor - 1) * 100).toFixed(4);
  const [limit, setLimit] = useState<{ percent: number; text: string }>();
  const beyond = limit?.percent === percent ? limit.text : undefined;
  const set = (x: number, asked?: number) => {
    setLimit(asked === undefined ? undefined : { percent: x, text: `The lab goes ${asked > 0 ? "up" : "down"} to ${moreOrLess(x)}, so the model used that.` });
    onSet(+(1 + x / 100).toFixed(6));
  };
  const words = percent ? moreOrLess(percent) : "as much as before";
  return (
    <div className="field">
      <span className="label">How much more or less?</span>
      <div className="rule-row">
        <NumberBox label="Percent more or less" value={percent} {...GIVING.typed} step={1} large={10} format={{ maximumFractionDigits: 2, signDisplay: "exceptZero" }} onType={set} />
        <span>% of what they gave before</span>
      </div>
      <Slide label="Percent more or less" value={percent} {...GIVING.line} step={1} large={10} say={words} mark={{ at: 0, text: "Before" }} ends={["Half", "Twice"]} onSlide={(x) => set(x)} />
      <Limit>{beyond}</Limit>
      {!beyond && percent !== 0 && <p className="note">{`At the old prices they would ship ${words}. Prices then move, so shipments change by less than that.`}</p>}
    </div>
  );
}
const moreOrLess = (percent: number) => `${Math.abs(percent)}% ${percent > 0 ? "more" : "less"}`;
