// The five addresses. vite.config.ts makes an index.html for each of them, and main.tsx shows the right page.

export type PageId = "globe" | "lab" | "rwanda" | "scorecard" | "method";

export type Page = {
  id: PageId;
  /** The folder in the address. Empty for the globe, which is the root. */
  folder: string;
  link: string;
  /** Shorter words for phones, where all five links share one row. */
  short?: string;
  title: string;
  description: string;
  /** Files in public/data that it can't show anything without. The browser asks for them along with the scripts. */
  early?: string[];
};

export const PAGES: Page[] = [
  {
    id: "globe",
    folder: "",
    link: "Globe",
    title: "Bale: the world’s used-clothing trade",
    description: "See who ships used clothes to whom, country by country, every year since 1995.",
    early: ["countries.json", "yearly.json"],
  },
  {
    id: "lab",
    folder: "lab/",
    link: "Policy lab",
    short: "Lab",
    title: "Bale: policy lab",
    description: "Change a country’s tariff on used clothes, or ban them, and see what a trade model says would happen.",
    early: ["countries.json", "duties.json"],
  },
  {
    id: "rwanda",
    folder: "rwanda/",
    link: "Rwanda",
    title: "Bale: Rwanda’s 2016 tariff",
    description: "What happened to used clothes after Rwanda raised its tariff in 2016, step by step.",
    early: ["rwanda.json", "yearly.json", "countries.json", "scorecard.json"],
  },
  {
    id: "scorecard",
    folder: "scorecard/",
    link: "Scorecard",
    title: "Bale: scorecard",
    description: "Real policy changes, what the model said about each one, and what happened.",
    early: ["scorecard.json", "countries.json", "forecast.json"],
  },
  {
    id: "method",
    folder: "method/",
    link: "Method",
    title: "Bale: method",
    description: "Where the numbers come from, how the model works, and what it leaves out.",
  },
];
