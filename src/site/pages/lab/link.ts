// The lab's address: ?v=1&do=KEN.ban&buyers=1.4. It holds only what differs from the first case.
import { decode, encode } from "../../../model/scenario.ts";
import { CASES } from "./cases.ts";
import { BUYERS, MOST_CHANGES, type Ask } from "./form.ts";

/** The version of docs/MODEL.md. An answer from another version would not be the one that was sent. */
export const VERSION = "1";

/** What a link opened with. `trouble` says why it is not what the link asked for. */
export type Opened = { ask: Ask; trouble?: "damaged" | "outdated" };

export const start = (ids: string[]): Ask => ({ changes: decode(CASES[0]!.code, ids).changes, buyers: BUYERS.middle });

export function readLink(search: string, ids: string[]): Opened {
  const asked = new URLSearchParams(search);
  const [version, code, buyers] = ["v", "do", "buyers"].map((name) => asked.get(name));
  const ask = start(ids);
  if (version && version !== VERSION) return { ask, trouble: "outdated" };
  try {
    const changes = code ? decode(code, ids).changes : ask.changes;
    const speed = buyers ? Number(buyers) : ask.buyers;
    // Written so that "not a number" fails too.
    if (changes.length > MOST_CHANGES || !(speed >= BUYERS.low && speed <= BUYERS.high)) return { ask, trouble: "damaged" };
    return { ask: { changes, buyers: speed } };
  } catch {
    return { ask, trouble: "damaged" };
  }
}

export function writeLink({ changes, buyers }: Ask): string {
  const code = encode({ changes });
  const parts = [...(code === CASES[0]!.code ? [] : [`do=${code}`]), ...(buyers === BUYERS.middle ? [] : [`buyers=${buyers}`])];
  return parts.length ? `?v=${VERSION}&${parts.join("&")}` : "";
}
