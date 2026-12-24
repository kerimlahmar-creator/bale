// How numbers are written. Tonnes are tonnes, and dollars are whole US dollars, not thousands.

export type Unit = "tonnes" | "dollars";

const commas = new Intl.NumberFormat("en-US"); // toLocaleString makes a new one for each number, which is slow
const whole = (x: number) => commas.format(Math.round(x));
/** 1.50 becomes 1.5 and 2.00 becomes 2. */
const trim = (x: number, digits: number) => String(+x.toFixed(digits));

/** For sentences: "17,579 tonnes", "5.47 million tonnes", "400 kg", "$17.2 million". */
export function amount(x: number, unit: Unit): string {
  if (unit === "dollars") return bare(x, unit);
  if (x >= 1 && x < 1.05) return "1 tonne";
  return x > 0 && x < 1 ? bare(x, unit) : `${bare(x, unit)} tonnes`;
}

/** The same number where the unit has just been said: "17,579", "5.47 million", "$17.2 million". */
export function bare(x: number, unit: Unit): string {
  if (unit === "dollars") {
    if (x >= 1e9) return `$${trim(x / 1e9, 2)} billion`;
    if (x >= 1e6) return `$${trim(x / 1e6, 1)} million`;
    const step = x >= 10_000 ? 1000 : x >= 100 ? 100 : 1; // the yearly file has no more than hundreds
    return `$${whole(Math.round(x / step) * step)}`;
  }
  if (x >= 1e6) return `${trim(x / 1e6, 2)} million`;
  if (x >= 10) return whole(x);
  if (x >= 1) return trim(x, 1);
  if (x === 0) return "0";
  return x < 0.001 ? "under 1 kg" : `${whole(x * 1000)} kg`;
}

/** For tables and labels. Every tonne is shown. Dollars stay in millions and weights in tonnes, so that a column can be compared. */
export function brief(x: number, unit: Unit): string {
  if (x === 0) return "none";
  if (unit === "dollars") return x < 5000 ? "under $0.01m" : `$${(x / 1e6).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}m`;
  return x < 0.05 ? "<0.1 t" : `${x < 9.95 ? x.toFixed(1) : whole(x)} t`;
}

/** The model's numbers deserve no more than three digits: 72,068 becomes 72,100. */
export const threeDigits = (x: number): number => Number(x.toPrecision(3));

/** For scales and keys, where every amount is a round one: "5,000 t", "2 t", "$500,000". */
export const onScale = (x: number, unit: Unit): string => (unit === "tonnes" && x >= 1 ? `${bare(x, unit)} t` : bare(x, unit));

/** "26%". Small shares never round to nothing, and only the whole is 100%. */
export function percent(share: number): string {
  if (share === 0) return "0%";
  if (share < 0.005) return "<1%";
  if (share < 1 && share >= 0.995) return ">99%";
  return `${Math.round(share * 100)}%`;
}
/** The same share inside a sentence: "more than 99%". */
export const share = (part: number): string => percent(part).replace("<", "less than ").replace(">", "more than ");
