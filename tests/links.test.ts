// The README links to films that the site serves, because GitHub doesn't play files that big.
import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";

test("the films that the README links to are on the site", () => {
  const films = [...readFileSync("README.md", "utf8").matchAll(/\(https:\/\/kerimlahmar-creator\.github\.io\/bale\/(film\/[^)]+)\)/g)].map(([, file]) => file!);
  expect(films.length).toBeGreaterThan(0);
  for (const file of films) expect(existsSync(`public/${file}`), file).toBe(true);
});
