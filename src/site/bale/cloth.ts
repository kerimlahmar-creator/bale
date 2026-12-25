// The shape of a bale, in pixels. The first two functions are the ones tested in design-references.md, part 1.1.

/** Units between wires: 1, 2 or 5 x 10^n, so the longest bale gets 3 to 7 wires (2 to 5 on a phone). */
export function wireEvery(longest: number, phone = false): number {
  const least = longest / (phone ? 5 : 7.5);
  const ten = 10 ** Math.floor(Math.log10(least));
  return [1, 2, 5, 10].map((k) => k * ten).find((step) => step >= least * 0.999999)!;
}

/** Wires that stand still are at least 50 px apart. Nearer than this, a bale is sliding down from a far larger one, and they would make it black. */
const TOO_TIGHT = 20;

/** The outline of the cloth, which bulges about 5 px between wires. `apart` is the distance between wires in px. */
export function cloth(width: number, apart: number, height: number): { d: string; wires: number[] } {
  const gap = apart < TOO_TIGHT ? Infinity : apart;
  const spans: [number, number][] = [];
  for (let a = 0; a < width - 1; a += gap) spans.push([a, Math.min(width, a + gap)]);
  const bulge = (a: number, b: number) => Math.min(5, (b - a) / 14) * 1.6;
  const n = (x: number) => x.toFixed(1);
  let d = "M0,3";
  for (const [a, b] of spans) d += `Q${n((a + b) / 2)},${n(-bulge(a, b))} ${n(b)},3`;
  d += `L${n(width)},${height - 3}`;
  for (const [a, b] of spans.toReversed()) d += `Q${n((a + b) / 2)},${n(height + bulge(a, b))} ${n(a)},${height - 3}`;
  return { d: `${d}Z`, wires: spans.map(([a]) => a).filter((a) => a > 0) };
}

/** Puts pieces end to end, starting at `from`. Pieces of nothing are left out. */
export function endToEnd<T>(pieces: T[], widthOf: (piece: T) => number, from = 0): (T & { x: number; width: number })[] {
  let x = from;
  return pieces.flatMap((piece) => {
    const width = widthOf(piece);
    if (width <= 0) return [];
    x += width;
    return [{ ...piece, x: x - width, width }];
  });
}

/** Cloth on each side of a wire, at least. */
const HOLDS = 4;

/**
 * What is left of pieces that lie end to end when a gap parts them. The gap comes out of the end of a piece, and a thin one
 * keeps at least half of itself. With `wires`, a gap makes way for a wire, which would stand alone in it.
 */
export function parted(pieces: { x: number; width: number }[], gap: number, wires: number[] = []): { x: number; width: number }[] {
  const left = pieces.map(({ x, width }) => ({ x, width }));
  for (const [n, piece] of left.slice(0, -1).entries()) {
    const next = left[n + 1]!;
    const wide = Math.min(gap, piece.width / 2);
    const usual = next.x - wide;
    const wire = wires.find((w) => w > usual - HOLDS && w < next.x + HOLDS);
    const from = wire === undefined ? usual : [wire - HOLDS - wide, wire + HOLDS].sort((a, b) => Math.abs(a - usual) - Math.abs(b - usual))[0]!;
    // Never more than half of either piece.
    const fits = from >= piece.x + piece.width / 2 && from + wide <= next.x + next.width / 2;
    const start = fits ? from : usual;
    piece.width = start - piece.x;
    next.width -= start + wide - next.x;
    next.x = start + wide;
  }
  return left;
}

/** The same numbers every time, so the cloth never flickers. */
function* dice(seed: number): Generator<number, never> {
  for (let a = seed; ; ) {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    yield ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  }
}

/** Layers of folded cloth: thin upright lines, 3 to 8 px apart. Four paths, light and dark, thin and thick. */
export function threads(width: number, height: number, seed = 7): { d: string; light: boolean; thick: boolean }[] {
  const roll = dice(seed);
  const next = () => roll.next().value;
  const paths = [0, 1, 2, 3].map((k) => ({ d: "", light: k % 2 === 0, thick: k > 1 }));
  for (let x = 3; x < width; x += 3 + next() * 5) {
    const lean = (next() - 0.5) * 3;
    paths[Math.floor(next() * 4)]!.d += `M${x.toFixed(1)},-6Q${(x + lean).toFixed(1)},${height / 2} ${(x + lean / 3).toFixed(1)},${height + 6}`;
  }
  return paths;
}

/** Breaks a text into lines no wider than `room`. Nothing if one of its words is too long. */
export function wrap(text: string, room: number, widthOf: (text: string) => number): string[] | undefined {
  const lines: string[] = [];
  for (const word of text.split(" ")) {
    const longer = lines.length ? `${lines.at(-1)} ${word}` : word;
    if (lines.length && widthOf(longer) <= room) lines[lines.length - 1] = longer;
    else if (widthOf(word) <= room) lines.push(word);
    else return undefined;
  }
  return lines;
}

export type Tag<T> = T & { x: number; width: number };
/** Space inside a tag on each side of its name, and between a tag and the edge of its fold. */
const TAG_PAD = 6;
const TAG_GAP = 4;

/**
 * Where a fold's name goes: halfway between two wires if it fits there, otherwise across one, otherwise nowhere. A wire
 * never runs along the edge of a tag, where it would look like part of it. Tags stay inside their own fold, so they can
 * never touch each other. `names` runs from the best to the narrowest. `centered` puts it in the middle of the fold if it
 * can, wire or not: between two wires it would name only that part of a fold that looks like the next one.
 */
export function placeTag<T extends { width: number }>(fold: { x: number; width: number }, wires: number[], names: T[], centered = false): Tag<T> | undefined {
  const middle = fold.x + fold.width / 2;
  const edges = [fold.x, ...wires.filter((w) => w > fold.x && w < fold.x + fold.width), fold.x + fold.width];
  for (const name of names) {
    const width = name.width + 2 * TAG_PAD;
    const nearest = (spots: number[]) => spots.sort((a, b) => Math.abs(a + width / 2 - middle) - Math.abs(b + width / 2 - middle))[0];
    const halfway = edges.slice(1).flatMap((right, n) => (right - edges[n]! >= width + 2 * TAG_GAP ? [(edges[n]! + right - width) / 2] : []));
    const across = [middle - width / 2, ...wires.flatMap((w) => [w - TAG_PAD, w + TAG_PAD, w - width - TAG_PAD, w - width + TAG_PAD])].filter(
      (x) =>
        x >= fold.x + TAG_GAP - 0.01 &&
        x + width <= fold.x + fold.width - TAG_GAP + 0.01 &&
        wires.every((w) => Math.min(Math.abs(w - x), Math.abs(w - x - width)) > TAG_PAD - 0.01),
    );
    const x = centered ? nearest([...across, ...halfway]) : (nearest(halfway) ?? nearest(across));
    if (x !== undefined) return { ...name, x, width };
  }
  return undefined;
}
