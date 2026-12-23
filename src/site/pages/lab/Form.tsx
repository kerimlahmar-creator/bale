// The panel on the left: a ready-made case to start from, up to three changes, and how buyers react.
import { Select } from "@base-ui/react/select";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { decode, describe, encode } from "../../../model/scenario.ts";
import type { Change } from "../../../model/types.ts";
import { percent } from "../../numbers.ts";
import { Down } from "../../parts/icons.tsx";
import { CASES } from "./cases.ts";
import { ChangeFields, type Known } from "./ChangeFields.tsx";
import { addChange, BUYERS, isUnchanged, MOST_CHANGES, reset, whoOf, type Ask } from "./form.ts";
import { onPage } from "./notes.ts";
import { Slide } from "./Slide.tsx";

type Props = Known & { ask: Ask; onAsk: (next: Ask) => void; /** Buttons that need the answer. */ children: ReactNode };

export function Form({ ask, onAsk, children, ...known }: Props) {
  const { duties, naming, ids, base } = known;
  const { changes } = ask;
  const [open, setOpen] = useState(0);
  const at = Math.min(open, changes.length - 1);
  /** Where the keyboard goes when the button it was on is gone. */
  const [landing, setLanding] = useState<{ on: "fields" | "add" }>();
  const fields = useRef<HTMLDivElement>(null);
  const add = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (landing) (landing.on === "add" ? add.current : fields.current?.querySelector<HTMLElement>(".pick"))?.focus();
  }, [landing]);

  const set = (n: number, change: Change) => onAsk({ ...ask, changes: changes.map((c, k) => (k === n ? change : c)) });
  const show = (n: number) => {
    setOpen(n);
    setLanding({ on: "fields" });
  };
  function another() {
    // Someone near the first one, so that the two are likely to touch each other.
    const taken = new Set(changes.flatMap(whoOf));
    const region = naming.byId.get(whoOf(changes[0]!)[0]!)?.region;
    const free = [...(base?.importers ?? [])].sort((a, b) => b.tonnes.before - a.tonnes.before).filter((c) => !taken.has(c.id));
    const next = free.find((c) => naming.byId.get(c.id)?.region === region) ?? free[0];
    if (!next) return;
    onAsk(addChange(ask, next.id, duties));
    show(changes.length);
  }
  function remove(n: number) {
    onAsk({ ...ask, changes: changes.filter((_, k) => k !== n) });
    setOpen(0);
    setLanding({ on: "add" });
  }
  const nameOf = (id: string) => naming.byId.get(id)?.name ?? id;

  return (
    <form className="panel" aria-label="What changes" onSubmit={(e) => e.preventDefault()}>
      <CasePicker
        ask={ask}
        ids={ids}
        onPick={(next) => {
          setOpen(0);
          onAsk(next);
        }}
      />
      {changes.map((change, n) => {
        const several = changes.length > 1;
        return n === at ? (
          <div key={n} ref={fields} className={several ? "change" : "change only"} role={several ? "group" : undefined} aria-label={several ? `Change ${n + 1} of ${changes.length}` : undefined}>
            {several && (
              <div className="field-top">
                <b>{`Change ${n + 1} of ${changes.length}`}</b>
                <button type="button" className="textlink" aria-label={`Remove change ${n + 1}`} onClick={() => remove(n)}>
                  Remove
                </button>
              </div>
            )}
            <ChangeFields change={change} onSet={(next) => set(n, next)} {...known} />
          </div>
        ) : (
          <div key={n} className="change">
            <div className="field-top">
              <b>{`Change ${n + 1} of ${changes.length}`}</b>
              <span className="field-top">
                <button type="button" className="textlink" aria-label={`Edit change ${n + 1}`} onClick={() => show(n)}>
                  Edit
                </button>
                <button type="button" className="textlink" aria-label={`Remove change ${n + 1}`} onClick={() => remove(n)}>
                  Remove
                </button>
              </span>
            </div>
            <p>{onPage(describe({ changes: [change] }, nameOf))}</p>
          </div>
        );
      })}
      <div className="change">
        {changes.length > 1 && <p className="note">Where two changes are about the same trade, the later one counts.</p>}
        {changes.length < MOST_CHANGES && (
          <button type="button" ref={add} className="textlink" onClick={another} disabled={!base}>
            Add another change
          </button>
        )}
      </div>

      <div className="field">
        <span className="label">How fast do buyers walk away when prices rise?</span>
        <Slide
          label="How fast buyers walk away when prices rise"
          value={ask.buyers}
          least={BUYERS.low}
          most={BUYERS.high}
          step={BUYERS.step}
          large={BUYERS.step * 5}
          say={`${buyLess(ask.buyers)} less for every 10% that prices rise`}
          onSlide={(buyers) => onAsk({ ...ask, buyers: +buyers.toFixed(1) })}
        />
        <div className="ends" aria-hidden="true">
          <span>Slowly</span>
          <span>Quickly</span>
        </div>
        <p className="note">
          If prices rise by 10%, they buy {buyLess(ask.buyers)} less: an elasticity of demand of {ask.buyers.toLocaleString("en-US", { minimumFractionDigits: 1 })}
          {ask.buyers === BUYERS.middle ? ", the model’s middle guess" : ""}. Under a tariff, no other number in the model matters as much.
        </p>
      </div>

      <div className="buttons">{children}</div>
      <button type="button" className="textlink" onClick={() => onAsk(reset(ask, duties))} disabled={isUnchanged(ask, duties) && ask.buyers === BUYERS.middle && changes.length === 1}>
        Reset to today’s rules
      </button>
    </form>
  );
}

/** What the slider's number means, for a price 10% higher. */
const buyLess = (epsilon: number) => percent(1 - 1.1 ** -epsilon);

/** Seven cases to start from. Its note stays while the reader changes the numbers, so nothing moves under the pointer. */
function CasePicker({ ask, ids, onPick }: { ask: Ask; ids: string[]; onPick: (ask: Ask) => void }) {
  const code = encode(ask);
  const exact = CASES.findIndex((c) => c.code === code);
  const [from, setFrom] = useState(exact);
  if (exact >= 0 && exact !== from) setFrom(exact);
  const started = CASES[from];
  const same = started && alike(decode(started.code, ids).changes, ask.changes) ? started : undefined;
  return (
    <div className="field">
      <span className="label">Start from</span>
      <Select.Root
        items={CASES.map((c, n) => ({ value: String(n), label: c.name }))}
        // Nothing is on once the reader has changed something, so that the same case can be picked again.
        value={exact < 0 ? null : String(exact)}
        onValueChange={(n) => n && onPick({ changes: decode(CASES[Number(n)]!.code, ids).changes, buyers: BUYERS.middle })}
      >
        <Select.Trigger className="pick" aria-label="Start from">
          <span>{same?.name ?? "Your own change"}</span>
          <Down />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner className="over" align="start" sideOffset={-2} alignItemWithTrigger={false}>
            <Select.Popup className="popup cases" aria-label="Start from">
              <Select.List>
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
      {same && (
        <p className="note">
          {same.about}
          {same.source && (
            <>
              {" "}
              Source: <a href={same.source.url}>{same.source.title}</a>.
            </>
          )}
        </p>
      )}
    </div>
  );
}

/** The same countries doing the same kind of thing, whatever the numbers. */
const alike = (a: Change[], b: Change[]) => a.length === b.length && a.every((c, n) => c.kind === b[n]!.kind && whoOf(c).join() === whoOf(b[n]!).join());
