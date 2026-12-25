// The model's words, shared by the solver, the command line, the web worker and the site.
// `docs/MODEL.md` defines every one of them; section numbers below point there.

/** Section 4. `percent` is a share, so 0.35 is 35%. `perKg` is US$ per kilo. */
export type Duty = {
  percent: number;
  perKg: number;
  /** "sum" adds the two parts, "max" takes whichever is higher. */
  rule: "sum" | "max";
};

/** What a country charges today, and the lower rate, as a share, of each supplier with a trade deal. */
export type PresentDuty = Duty & { deals?: Record<string, number> };

/** One thing a scenario changes. Countries are ids from countries.json. */
export type Change =
  /** "general" changes the general duty, so a supplier with a trade deal keeps its own lower rate. */
  | { kind: "duty"; importers: string[]; exporters: string[] | "all" | "general"; duty: Duty }
  /** Each of them keeps the duties it has today. No one duty says that when they differ. */
  | { kind: "today"; importers: string[] }
  | { kind: "ban"; importers: string[]; exporters: string[] | "all" }
  | { kind: "exportBan"; exporters: string[]; importers: string[] | "all" }
  /** Section 6: `factor` 1.2 means the country gives away 20% more used clothes. */
  | { kind: "supply"; exporters: string[]; factor: number };

/** On each route the last thing said about the importer's rules counts. An exporter's own ban holds whatever the importer does. */
export type Scenario = { changes: Change[] };

/** Section 9. */
export type Params = {
  sigma: number;
  epsilon: number;
  eta: number;
  choke: number;
  freight: number;
  newPerUsed: number;
};

/** Section 2: the starting point. Routes are columns; `from` and `to` index into `ids`. */
export type Base = {
  years: number[];
  ids: string[];
  from: Uint16Array;
  to: Uint16Array;
  /** Thousand US$ a year, FOB. */
  value: Float64Array;
  /** Tonnes a year. */
  tonnes: Float64Array;
  /** US$ per kg, kept within a factor of 4 of the importer's normal price (u* in section 2). */
  price: Float64Array;
  /** Each country's duty today, by index into `ids`. */
  duties: Duty[];
  /** By route: what a supplier with a trade deal pays instead. */
  deals: (Duty | undefined)[];
  /** False where the duty is not known and was set to zero. */
  dutyKnown: boolean[];
  /** True on routes between two EU members, where no duty or ban applies. */
  free: boolean[];
};

/** What the solver finds. Arrays line up with `Base`. */
export type Solution = {
  /** p_hat_i, by country. 1 for a country that exported nothing in the base, 0 for one that has lost every buyer. */
  exportPrice: Float64Array;
  /** P_hat_j, by country. 1 for a country that imports nothing. */
  importPrice: Float64Array;
  /** M_hat_ij, by route. */
  quantity: Float64Array;
  /** Tbase_ij and Tnew_ij, by route. */
  dutyBefore: Float64Array;
  dutyAfter: Float64Array;
  /** Routes closed by a ban, or by a duty as good as one (section 7). */
  closed: boolean[];
  /** Countries whose new duty worked like a ban on at least one route. */
  pricedOut: string[];
  steps: number;
  /** The largest gap left between supply and demand, in logs. */
  gap: number;
};

/** Before and after, in the units named. */
export type Pair = { before: number; after: number };

export type ImporterOutcome = {
  id: string;
  tonnes: Pair;
  /** Thousand US$, FOB. */
  value: Pair;
  /** Thousand US$ of duty collected. */
  revenue: Pair;
  /** Duty-paid price at the border, 1 = no change. */
  borderPrice: number;
  /** Estimated shop price, 1 = no change (section 8, side sum). */
  shopPrice: number;
  /** Buyers' gain, thousand US$ a year. Negative is a loss. */
  buyers: number;
  /** Tonnes of new clothes bought instead (section 8, side sum). Negative when used imports grow. */
  newClothes: number;
};

export type ExporterOutcome = {
  id: string;
  tonnes: Pair;
  value: Pair;
  /** Price per kilo at the exporter's port, 1 = no change. */
  price: number;
  /** Sellers' gain, thousand US$ a year. */
  sellers: number;
};

export type RouteOutcome = { from: string; to: string; tonnes: Pair };

export type Outcome = {
  importers: ImporterOutcome[];
  exporters: ExporterOutcome[];
  routes: RouteOutcome[];
  worldTonnes: Pair;
  worldValue: Pair;
  /** By importer: the average duty on the trade of before, by the old rules and by the new ones. Trade that moves doesn't change it. */
  tariffs: Record<string, Pair>;
  /** What each country buys and ships at the prices of before, in thousand US$, FOB. The model balances this, and not tonnes. */
  atOldPrices: Record<"buys" | "ships", Record<string, Pair>>;
  pricedOut: string[];
};

/** The 5th and 95th percentile over the random draws. */
export type Range = { low: number; high: number };

export type ImporterRange = {
  id: string;
  tonnes: Range;
  value: Range;
  revenue: Range;
  borderPrice: Range;
  shopPrice: Range;
  buyers: Range;
  newClothes: Range;
};
export type ExporterRange = { id: string; tonnes: Range; value: Range; price: Range; sellers: Range };

/** The countries whose own rules, or whose giving, a scenario changes. */
export type Actors = { buyers: string[]; sellers: string[] };

export type Ranges = {
  draws: number;
  importers: ImporterRange[];
  exporters: ExporterRange[];
  worldTonnes: Range;
  /** Every seller's gain or loss, added up within each draw. */
  worldSellers: Range;
  /** The gain or loss of every buyer, and of every seller, that is not among the `Actors`, added up within each draw. */
  otherBuyers: Range;
  otherSellers: Range;
  /** All of the scenario's `Actors` added up within each draw. Prices don't add up, so they are left out. */
  together: {
    buyers: Record<"tonnes" | "value" | "revenue" | "buyers" | "newClothes", Range>;
    sellers: Record<"tonnes" | "value" | "sellers", Range>;
  };
};

/** Messages between the site and the worker. `id` lets the site ignore answers to old questions. */
export type WorkerRequest = {
  id: number;
  scenario: Scenario;
  draws: number;
  /** The reader's own guess at how fast buyers walk away. The range then covers only the other numbers. */
  epsilon?: number;
};
export type WorkerReply =
  /** `notes` say why all or part of the scenario does nothing, if so. */
  | { id: number; kind: "outcome"; outcome: Outcome; notes: string[] }
  | { id: number; kind: "progress"; done: number; of: number }
  | { id: number; kind: "ranges"; ranges: Ranges }
  | { id: number; kind: "error"; message: string };
