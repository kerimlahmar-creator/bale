// The answer as a file: what was asked, how it was worked out, and every country's numbers in full.
import { MIDDLE } from "../../../model/draws.ts";
import { describe } from "../../../model/scenario.ts";
import type { Outcome, Range, Ranges } from "../../../model/types.ts";
import type { Ask } from "./form.ts";
import type { Naming } from "./groups.ts";
import { VERSION } from "./link.ts";

/** To the kilo, for places that buy next to nothing. The model does not know the others that well. */
const tonnes = (x: number) => +x.toFixed(3);

/** "Kenya and 3 others" becomes "bale-lab-kenya-and-3-others.csv". */
export const fileFor = (title: string): string => `bale-lab-${title.normalize("NFD").replace(/[^\w\s-]/g, "").replace(/\s+/g, "-").toLowerCase()}.csv`;

/** `careful` is what the page says about trusting the answer. The file travels without the page. */
type Asked = { ask: Ask; link: string; outcome: Outcome; ranges?: Ranges; careful: string[] };

export function toLines({ ask, link, outcome, ranges, careful }: Asked, { byId }: Pick<Naming, "byId">): (string | number)[][] {
  const nameOf = (id: string) => byId.get(id)?.name ?? id;
  const rows = (role: string, all: { id: string; tonnes: { before: number; after: number } }[], spread?: { id: string; tonnes: Range }[]) => {
    const found = new Map(spread?.map((r) => [r.id, r.tonnes]));
    return [...all]
      .sort((a, b) => b.tonnes.before - a.tonnes.before)
      .map(({ id, tonnes: t }) => {
        const range = found.get(id);
        return [nameOf(id), id, role, tonnes(t.before), tonnes(t.after), ...(range ? [tonnes(range.low), tonnes(range.high)] : ["", ""])];
      });
  };
  const mine = ask.buyers === MIDDLE.epsilon ? "the middle value" : "set by the reader, so the range leaves it alone";
  return [
    ["Bale: policy lab"],
    ...careful.map((text) => ["Careful", text]),
    ["What was asked", describe({ changes: ask.changes }, nameOf)],
    ["Link", link],
    ["Version of the model", VERSION],
    ["How fast buyers walk away (epsilon)", ask.buyers, mine],
    ["Unit", "tonnes a year"],
    ["Rules it starts from", "the tariffs and trade deals of 2023, or of the closest year on record"],
    ["Before", "the 2021 to 2023 average on record"],
    ["After", "what the model says, a few years later"],
    ["Low and high", ranges ? `the 5th and 95th percentile of ${ranges.draws} runs with other plausible numbers` : "not worked out yet when this was saved"],
    [],
    ["country", "code", "as", "before", "after", "low", "high"],
    ...rows("buyer", outcome.importers, ranges?.importers),
    ...rows("seller", outcome.exporters, ranges?.exporters),
  ];
}
