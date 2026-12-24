// The scorer on policy changes that never happened. The Python version, written on its own from docs/MODEL.md, is held
// against the same file (python/tests/test_score.py), so a mistake in either one shows up in one of the two tests.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";

const TRIAL = "python/tests/trial";
const read = (file: string): unknown => JSON.parse(readFileSync(file, "utf8"));

/** Every number, word and yes or no in the file, by where it stands. */
function leaves(value: unknown, at = "", all = new Map<string, unknown>()): Map<string, unknown> {
  if (typeof value === "object" && value !== null) for (const [key, x] of Object.entries(value)) leaves(x, `${at}/${key}`, all);
  else all.set(at, value);
  return all;
}

it("gives the made-up tests the scores that the Python version gives them too", { timeout: 90_000 }, () => {
  const folder = mkdtempSync(join(tmpdir(), "bale-"));
  try {
    const file = join(folder, "scores.json");
    execFileSync("node", ["scripts/score.ts", "--trial", `${TRIAL}/tests.json`, file], { stdio: "pipe" });
    const [now, saved] = [leaves(read(file)), leaves(read(`${TRIAL}/scores.json`))];
    expect([...now.keys()]).toEqual([...saved.keys()]);
    const far = [...saved].filter(([at, x]) => (typeof x === "number" ? !(Math.abs((now.get(at) as number) - x) <= 1e-9 * Math.max(1, Math.abs(x))) : now.get(at) !== x));
    expect(far.map(([at, x]) => `${at}: ${now.get(at)}, and not ${x}`)).toEqual([]);
    expect(saved.size).toBeGreaterThan(300);
  } finally {
    rmSync(folder, { recursive: true });
  }
});
