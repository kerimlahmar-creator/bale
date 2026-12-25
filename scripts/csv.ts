import { readFileSync } from "node:fs";

/** The cells of one line of a CSV file, in which a cell with commas is in quotes. */
const cells = (line: string) => Array.from(line.matchAll(/(?:^|,)(?:"([^"]*)"|([^,]*))/g), (m) => m[1] ?? m[2]!);

/** Every line of a file in data/ but its first, which names the columns. */
export const rowsOf = (file: string): string[][] => readFileSync(`data/${file}`, "utf8").trim().split("\n").slice(1).map(cells);
