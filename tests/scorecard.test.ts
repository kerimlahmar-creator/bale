import { describe, expect, it } from "vitest";
import { verdict } from "../src/data/scorecard.ts";

const row = (model: number, low: number, high: number, happened: number, normal: number) => ({
  model, happened, normal,
  inRange: happened >= low && happened <= high,
  clear: Math.abs(happened) > normal,
});

describe("the word for a row on the scorecard", () => {
  it.each([
    ["In range", row(-0.7, -1, -0.4, -0.8, 0.3)],
    ["Too weak", row(-0.2, -0.3, -0.1, -0.9, 0.5)],
    ["Too strong", row(-1.5, -2, -1, -0.5, 0.3)],
    ["Wrong way", row(-0.7, -1, -0.4, 0.6, 0.3)],
    // No bigger than normal, but a change the size the model said would have stood out.
    ["Too strong", row(-1.5, -2, -1, -0.2, 0.3)],
    ["Can't tell", row(-0.2, -0.3, -0.1, -0.2, 0.5)],
    ["Can't tell", row(-0.2, -0.3, -0.1, 0.2, 0.5)],
  ])("is %s", (word, r) => expect(verdict(r)).toBe(word));
});
