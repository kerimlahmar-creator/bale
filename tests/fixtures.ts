// Small worlds with known answers, from section 12 of docs/MODEL.md, and short ways to write a policy.
import { buildBase } from "../src/model/base.ts";
import type { Base, Change, Duty, Params, PresentDuty } from "../src/model/types.ts";

export const percent = (share: number): Duty => ({ percent: share, perKg: 0, rule: "sum" });
export const perKg = (dollars: number): Duty => ({ percent: 0, perKg: dollars, rule: "sum" });
export const duty = (importers: string[], rate: Duty, exporters: string[] | "all" | "general" = "all"): Change => ({
  kind: "duty", importers, exporters, duty: rate,
});
export const ban = (importers: string[], exporters: string[] | "all" = "all"): Change => ({
  kind: "ban", importers, exporters,
});
export const exportBan = (exporters: string[], importers: string[] | "all" = "all"): Change => ({
  kind: "exportBan", exporters, importers,
});

/** The numbers used by the ban and the duty-per-kilo examples. */
export const EXAMPLE: Params = { sigma: 1.7, epsilon: 1, eta: 0.4, choke: 6.5, freight: 0, newPerUsed: 0.45 };

type World = {
  exporters: string[];
  importers: string[];
  /** Exporters down, importers across. */
  value: number[][];
  /** Landed price per kilo in the same shape. 1 everywhere unless given. */
  price?: number[][];
  duties?: Record<string, PresentDuty>;
};

/** One year of trade, with no European Union in it. */
export function world({ exporters, importers, value, price, duties = {} }: World): Base {
  const ids = [...new Set([...exporters, ...importers])];
  const routes = value
    .flatMap((row, i) => row.map((x, j) => ({ i, j, x, kilo: price?.[i]?.[j] ?? 1 })))
    .filter((r) => r.x > 0);
  const flows = {
    year: 2020,
    from: Uint8Array.from(routes, (r) => ids.indexOf(exporters[r.i]!)),
    to: Uint8Array.from(routes, (r) => ids.indexOf(importers[r.j]!)),
    value: Float32Array.from(routes, (r) => r.x),
    tonnes: Float32Array.from(routes, (r) => r.x / r.kilo),
    estimated: new Uint8Array(routes.length),
    unlisted: new Uint8Array(routes.length),
  };
  return buildBase([flows], ids, duties, { union: new Set() });
}

const FOUR = ["USA", "Japan", "EU", "rest of world"];

/** The example that comes with GSIM, in GSIM4x4.XLS. Home sales are included, and each origin meets its own duty. */
export const GSIM = {
  base: world({
    exporters: FOUR,
    importers: FOUR,
    value: [[0, 50, 200, 300], [500, 0, 150, 200], [300, 100, 200, 200], [50, 100, 110, 20]],
  }),
  before: [[1, 1.21, 1.41, 1.22], [1.37, 1, 1.31, 1.23], [1.32, 1.36, 1, 1.18], [1.57, 1.41, 1.25, 1.15]],
  after: [[1, 1.21, 1, 1.22], [1.37, 1, 1.31, 1.23], [1, 1.36, 1, 1.18], [1.57, 1.41, 1.25, 1.15]],
  params: { ...EXAMPLE, sigma: 5, epsilon: 1.25, eta: 1.5 },
  /** GSIM's own answer: the change of each export price. It is a linear model, so it is only right for small changes. */
  published: [0.079181, -0.031621, 0.048049, -0.018372],
  /** What this model has to give for the whole change. Worked out for section 12 of MODEL.md, before there was any code. */
  exportPrice: [1.12646, 0.96771, 1.079329, 0.982674],
  importPrice: [0.90206, 1.039549, 0.90599, 1.053765],
};

/** The same trade without duties. The USA bans goods from the EU. */
export const BAN = {
  base: GSIM.base,
  scenario: { changes: [ban(["USA"], ["EU"])] },
  exportPrice: [0.979643, 1.105068, 0.781802, 1.015057],
  importPrice: [1.658018, 0.903097, 0.939966, 0.946519],
  intoUSA: { Japan: 1.202129, EU: 0, "rest of world": 1.388926 },
};

/** Three origins with cheap, middling and dear bales. Importer X swaps its 35% for "35% or $2.50 per kg". */
const THREE_SELLERS = {
  exporters: ["cheap", "middling", "dear"],
  importers: ["X", "Y"],
  value: [[60, 40], [30, 120], [10, 40]],
  price: [[0.8, 0.9], [1.2, 1.1], [2.5, 2.0]],
};
/** Section 12, "A heavy duty per kilo": the cheapest seller is priced out. */
export const HEAVY = {
  base: world({ ...THREE_SELLERS, duties: { X: { percent: 0.35, perKg: 1, rule: "sum" }, Y: percent(0.35) } }),
  scenario: { changes: [duty(["X"], { percent: 0.35, perKg: 8, rule: "sum" })] },
  exportPrice: [0.598776, 0.856383, 0.877208],
  importPrice: [3.34747, 0.794837],
  intoX: { cheap: 0, middling: 0.266129, dear: 0.488931 },
};
export const PER_KILO = {
  base: world({ ...THREE_SELLERS, duties: { X: percent(0.35), Y: percent(0.35) } }),
  scenario: { changes: [duty(["X"], { percent: 0.35, perKg: 2.5, rule: "max" })] },
  exportPrice: [0.691742, 0.89899, 0.951758],
  importPrice: [2.415519, 0.85891],
  intoX: { cheap: 0.316809, middling: 0.481872, dear: 0.990719 },
};
