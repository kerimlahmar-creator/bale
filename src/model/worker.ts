// The model in a web worker, so that the globe keeps turning while it thinks. The site sends a StartMessage
// once, and then a WorkerRequest for each question. The answer comes in parts: the headline first, then progress,
// then the ranges. A new question makes the worker drop the old one.
import { decodeFlows, type Country } from "../data/format.ts";
import { buildBase, LAB_YEARS } from "./base.ts";
import { drawing, MIDDLE } from "./draws.ts";
import { exceptions } from "./notes.ts";
import { outcomeOf } from "./outcome.ts";
import { countedApart, validate } from "./scenario.ts";
import { policyFor, solve } from "./solve.ts";
import type { Base, PresentDuty, WorkerReply, WorkerRequest } from "./types.ts";

export type StartMessage = {
  kind: "start";
  /** The full address of the data folder, with a slash at the end. What comes after a "?" goes to every file. */
  address: string;
  /** What countries charge today, where that is known: public/data/duties.json. */
  duties?: Record<string, PresentDuty>;
};

/** Milliseconds of work between looks at new messages. */
const SHIFT = 50;

let base: Promise<Base> | undefined;
let newest: number | undefined;

const send = (reply: WorkerReply) => self.postMessage(reply);

async function load({ address, duties = {} }: StartMessage): Promise<Base> {
  const get = async (file: string) => {
    const from = new URL(file, address);
    from.search = new URL(address).search;
    const reply = await fetch(from);
    if (!reply.ok) throw new Error("The trade data could not be loaded. Check the connection and try again.");
    return reply;
  };
  const [countries, ...flows] = await Promise.all([
    get("countries.json").then((reply) => reply.json() as Promise<Country[]>),
    ...LAB_YEARS.map(async (year) => decodeFlows(await (await get(`flows/${year}.bin`)).arrayBuffer())),
  ]);
  return buildBase(flows, countries.map((c) => c.id), duties);
}

async function answer({ id, scenario, draws, epsilon }: WorkerRequest): Promise<void> {
  newest = id;
  try {
    if (!base) throw new Error("The model was asked a question before it was started.");
    const trade = await base;
    if (newest !== id) return;
    validate(scenario, trade.ids);
    const policy = policyFor(trade, scenario);
    const params = { ...MIDDLE, epsilon: epsilon ?? MIDDLE.epsilon };
    const outcome = outcomeOf(trade, policy, solve(trade, policy, params), params);
    send({ id, kind: "outcome", outcome, notes: exceptions(trade, scenario) });

    const work = drawing(trade, policy, draws, { epsilon, actors: countedApart(scenario) });
    let since = performance.now();
    for (;;) {
      const step = work.next();
      if (step.done) return send({ id, kind: "ranges", ranges: step.value });
      if (performance.now() - since < SHIFT) continue;
      send({ id, kind: "progress", done: step.value, of: draws });
      await new Promise((resolve) => setTimeout(resolve)); // a message that is waiting gets its turn here
      if (newest !== id) return;
      since = performance.now();
    }
  } catch (error) {
    send({ id, kind: "error", message: error instanceof Error ? error.message : String(error) });
  }
}

self.onmessage = ({ data }: MessageEvent<StartMessage | WorkerRequest>) => {
  if (!("kind" in data)) return void answer(data);
  base = load(data);
  base.catch(() => {}); // the first question waits for it and reports what went wrong
};
