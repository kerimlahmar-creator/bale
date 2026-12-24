// Talks to the model, which runs in a worker so that the page never waits for it. It gives the middle answer at once
// and starts on the range when nothing has changed for a moment.
import { encode } from "../../../model/scenario.ts";
import type { Outcome, Ranges, WorkerReply, WorkerRequest } from "../../../model/types.ts";
import type { StartMessage } from "../../../model/worker.ts";
import { dataAddress } from "../../data.ts";
import { BUYERS, type Ask, type Duties } from "./form.ts";

export type Answer = {
  /** What was asked. The page shows this and not the form, so a name never stands over someone else's numbers. */
  ask: Ask;
  outcome: Outcome;
  /** Why part of the scenario does nothing. */
  notes: string[];
  ranges?: Ranges;
  /** The range of the same question without the reader's own guess. `ranges` takes that guess as exactly right, so it is narrower. */
  wide?: Ranges;
  /** Only told when the range takes long. */
  progress?: { done: number; of: number };
};

const RUNS = 400;
/** The slider has to rest this long before the range is worked out. */
const REST = 300;
const LONG = 10_000;

const open = () => new Worker(new URL("../../../model/worker.ts", import.meta.url), { type: "module" });
/** Asked for with the page's own script, because the tariffs it has to wait for arrive a little later. */
let first: Worker | undefined = open();

export type Model = { ask(what: Ask): void; end(): void };

const keyOf = (ask: Ask) => `${encode(ask)}/${ask.buyers}`;

export function startModel(duties: Duties, tell: (answer: Answer) => void, fail: () => void): Model {
  const worker = first ?? open();
  first = undefined;
  worker.postMessage({ kind: "start", address: dataAddress(""), duties } satisfies StartMessage);

  let id = 0;
  let wanted: Ask | undefined;
  /** What the worker was last asked, and since when. */
  let asked: { ask: Ask; full: boolean; wide: boolean; since: number } | undefined;
  /** It answers in order, so while it is on its way to a middle answer, newer questions wait and only the last one counts. */
  let busy = false;
  let last: Answer | undefined;
  let rest: ReturnType<typeof setTimeout> | undefined;
  /** The last range that no guess made narrower, and what it is about. Moving only the guess doesn't change it. */
  let whole: { about: string; ranges: Ranges } | undefined;
  const wideFor = (ask: Ask) => (ask.buyers !== BUYERS.middle && whole?.about === encode(ask) ? { wide: whole.ranges } : {});

  function send(full: boolean, wide = false) {
    if (!wanted) return;
    asked = { ask: wanted, full, wide, since: performance.now() };
    busy = true;
    const { changes, buyers } = wanted;
    // A worker always works out a range after its answer. One run is the least it can be asked for.
    worker.postMessage({ id: ++id, scenario: { changes }, draws: full ? RUNS : 1, ...(wide || buyers === BUYERS.middle ? {} : { epsilon: buyers }) } satisfies WorkerRequest);
  }
  const say = (next: Answer) => tell((last = next));

  worker.onmessage = ({ data }: MessageEvent<WorkerReply>) => {
    if (data.id !== id || !asked) return;
    const { ask, full, wide, since } = asked;
    switch (data.kind) {
      case "outcome":
        busy = false;
        if (wide) break;
        // Asked again without a change, such as after a slider went there and back, it keeps its range.
        say(last && keyOf(last.ask) === keyOf(ask) ? { ...last, ask } : { ask, outcome: data.outcome, notes: data.notes, ...wideFor(ask) });
        if (wanted !== ask) send(false);
        break;
      case "progress":
        if (full && !wide && last && performance.now() - since > LONG) say({ ...last, progress: { done: data.done, of: data.of } });
        break;
      case "ranges":
        if (!full || !last) break;
        if (wide || ask.buyers === BUYERS.middle) whole = { about: encode(ask), ranges: data.ranges };
        say({ ...last, ...(wide ? {} : { ranges: data.ranges, progress: undefined }), ...wideFor(ask) });
        if (!wide && ask.buyers !== BUYERS.middle && whole?.about !== encode(ask)) send(true, true);
        break;
      case "error":
        fail();
    }
  };
  worker.onerror = () => fail();

  return {
    ask(what) {
      clearTimeout(rest);
      const opening = !wanted;
      wanted = what;
      if (opening) return send(true);
      if (!busy) send(false);
      rest = setTimeout(() => send(true), REST);
    },
    end() {
      clearTimeout(rest);
      worker.terminate();
    },
  };
}
