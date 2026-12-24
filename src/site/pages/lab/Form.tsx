// The panel on the left: a ready-made case to start from, up to three changes, and how buyers react.
import { Select } from "@base-ui/react/select";
import { useEffect, useMemo, useRef, useState } from "react";
import { describe } from "../../../model/scenario.ts";
import type { Change, Outcome } from "../../../model/types.ts";
import { percent } from "../../numbers.ts";
import { useBack } from "../../parts/back.ts";
import { Down } from "../../parts/icons.tsx";
import { useSize } from "../../parts/measure.ts";
import { PlacePicker } from "../../parts/PlacePicker.tsx";
import { askOf, caseOf, CASES } from "./cases.ts";
import { ChangeFields, type Known } from "./ChangeFields.tsx";
import { addChange, BUYERS, isUnchanged, MOST_CHANGES, reset, type Ask } from "./form.ts";
import { inAList, type Naming } from "./groups.ts";
import { onPage } from "./notes.ts";
import { Slide } from "./Slide.tsx";

type Props = Known & { ask: Ask; onAsk: (next: Ask) => void };

export function Form({ ask, onAsk, ...known }: Props) {
  const { duties, naming, ids, base } = known;
  const { changes } = ask;
  const [open, setOpen] = useState(0);
  const at = Math.min(open, changes.length - 1);
  /** Where the keyboard goes when the button it was on is gone. */
  const [landing, setLanding] = useState<{ on: "fields" | "end" }>();
  const fields = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (landing) (landing.on === "end" ? end : fields).current?.querySelector("button")?.focus();
  }, [landing]);
  /** On a window lower than itself it stays in view by its lower end, so that it never needs a scroll bar of its own. */
  const [panel, { height }] = useSize();

  const set = (n: number, change: Change) => onAsk({ ...ask, changes: changes.map((c, k) => (k === n ? change : c)) });
  const show = (n: number) => {
    setOpen(n);
    setLanding({ on: "fields" });
  };
  function remove(n: number) {
    onAsk({ ...ask, changes: changes.filter((_, k) => k !== n) });
    setOpen(0);
    setLanding({ on: "end" });
  }
  const nameOf = (id: string) => naming.byId.get(id)?.name ?? id;
  const several = changes.length > 1;
  const unchanged = isUnchanged(ask, duties);

  return (
    <form
      ref={panel}
      className="panel"
      style={{ top: `min(16px, 100vh - ${height + 16}px)` }}
      aria-label="What changes"
      onSubmit={(e) => e.preventDefault()}
      // While its upper end is over the edge of the window, no browser can scroll to what the keyboard is on.
      onFocus={({ target, currentTarget }) => target.getBoundingClientRect().top < 0 && currentTarget.parentElement?.scrollIntoView()}
    >
      <CasePicker
        ask={ask}
        ids={ids}
        otherwise={unchanged ? "Today’s rules" : "Your own change"}
        onPick={(next) => {
          setOpen(0);
          onAsk(next);
        }}
      />
      {changes.map((change, n) => {
        const which = `${n + 1} of ${changes.length}`;
        const top = several && (
          <div className="field-top">
            <b>{`Change ${which}`}</b>
            <span className="field-top">
              {n !== at && (
                <button type="button" className="textlink" aria-label={`Edit change ${n + 1}`} onClick={() => show(n)}>
                  Edit
                </button>
              )}
              <button type="button" className="textlink" aria-label={`Remove change ${n + 1}`} onClick={() => remove(n)}>
                Remove
              </button>
            </span>
          </div>
        );
        return n === at ? (
          <div key={n} className="change" role={several ? "group" : undefined} aria-label={several ? `Change ${which}` : undefined}>
            {top}
            <div ref={fields} className="change-fields">
              <ChangeFields change={change} onSet={(next) => set(n, next)} {...known} />
            </div>
          </div>
        ) : (
          <div key={n} className="change">
            {top}
            <p>{onPage(describe({ changes: [change] }, nameOf))}</p>
          </div>
        );
      })}
      {several && <p className="note">Where two changes are about the same trade, the later one counts.</p>}

      <div className="field buyers">
        <span className="label">How fast do buyers walk away?</span>
        <Slide
          label="How fast buyers walk away when prices rise"
          value={ask.buyers}
          least={BUYERS.low}
          most={BUYERS.high}
          step={BUYERS.step}
          large={BUYERS.step * 5}
          say={`${buyLess(ask.buyers)} less for every 10% that prices rise`}
          onSlide={(speed) => onAsk({ ...ask, buyers: +speed.toFixed(1) })}
        />
        <div className="ends" aria-hidden="true">
          <span>Slowly</span>
          <span>Quickly</span>
        </div>
        <p className="note">
          If prices rise by 10%, they buy {buyLess(ask.buyers)} less: an elasticity of {ask.buyers.toLocaleString("en-US", { minimumFractionDigits: 1 })}
          {ask.buyers === BUYERS.middle ? ", the model’s middle guess" : ""}. Under a tariff, no other number matters as much.
        </p>
      </div>

      <div ref={end} className="field-top">
        {changes.length < MOST_CHANGES && base && (
          <AddAnother
            base={base}
            naming={naming}
            onPick={(id) => {
              onAsk(addChange(ask, id, duties));
              setOpen(changes.length);
            }}
            landing={() => fields.current?.querySelector("button") ?? null}
          />
        )}
        <button type="button" className="textlink" onClick={() => onAsk(reset(ask, duties))} disabled={unchanged && ask.buyers === BUYERS.middle && !several}>
          Reset to today’s rules
        </button>
      </div>
    </form>
  );
}

type Another = { base: Outcome; naming: Naming; onPick: (id: string) => void; /** The first box of the new change. */ landing: () => HTMLElement | null };

/** It asks who, and nothing changes until somebody is picked. */
function AddAnother({ base, naming, onPick, landing }: Another) {
  const buyers = useMemo(() => inAList(base.importers.flatMap((c) => naming.byId.get(c.id) ?? [])), [base, naming]);
  const picked = useRef(false);
  return (
    <PlacePicker
      link
      says="Add another change"
      label="Add another change"
      search="Who else changes the rules?"
      places={buyers}
      value=""
      onPick={(id) => {
        picked.current = true;
        onPick(id);
      }}
      finalFocus={() => {
        const target = picked.current ? landing() : true;
        picked.current = false;
        return target;
      }}
    />
  );
}

/** What the slider's number means, for a price 10% higher. */
const buyLess = (epsilon: number) => percent(1 - 1.1 ** -epsilon);

/** Seven cases to start from. It names the one that is asked, and says `otherwise` as soon as anything differs. */
function CasePicker({ ask, ids, otherwise, onPick }: { ask: Ask; ids: string[]; otherwise: string; onPick: (ask: Ask) => void }) {
  const now = useMemo(() => caseOf(ask, ids), [ask, ids]);
  const [open, setOpen] = useState(false);
  useBack(open, () => setOpen(false));
  return (
    <div className="box">
      <span className="box-asks">Start from</span>
      <Select.Root
        items={CASES.map((c, n) => ({ value: String(n), label: c.name }))}
        value={now ? String(CASES.indexOf(now)) : null}
        onValueChange={(n) => n && onPick(askOf(CASES[Number(n)]!, ids))}
        open={open}
        onOpenChange={setOpen}
      >
        <Select.Trigger className="pick" aria-label="Start from">
          <span>{now?.name ?? otherwise}</span>
          <Down />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner className="over" align="start" sideOffset={-2} alignItemWithTrigger={false}>
            <Select.Popup className="popup cases">
              <Select.List aria-label="Start from">
                {CASES.map((c, n) => (
                  <Select.Item key={c.code} value={String(n)} className="choice">
                    <Select.ItemText>{c.name}</Select.ItemText>
                  </Select.Item>
                ))}
              </Select.List>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    </div>
  );
}
