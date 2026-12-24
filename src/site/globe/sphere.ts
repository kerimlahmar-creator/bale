// Points on a ball of radius 1, and turning it. x is right, y is up, and z comes toward the reader.

export type Vec = readonly [number, number, number];
/** What is in the middle of the globe. North is always up. */
export type Middle = { lat: number; lon: number };
/** A rotation: nine numbers, row by row. */
export type Turn = readonly number[];

const RAD = Math.PI / 180;

export function onBall({ lat, lon }: Middle): Vec {
  const a = lat * RAD;
  const b = lon * RAD;
  return [Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b)];
}
export const whereIs = ([x, y, z]: Vec): Middle => ({ lat: Math.asin(Math.max(-1, Math.min(1, y))) / RAD, lon: Math.atan2(x, z) / RAD });

/** The rotation that brings `middle` to the front. */
export function turnTo({ lat, lon }: Middle): Turn {
  const [sa, ca, sb, cb] = [Math.sin(lat * RAD), Math.cos(lat * RAD), Math.sin(lon * RAD), Math.cos(lon * RAD)];
  return [cb, 0, -sb, -sa * sb, ca, -sa * cb, ca * sb, sa, ca * cb];
}
export const apply = (m: Turn, [x, y, z]: Vec): Vec => [
  m[0]! * x + m[1]! * y + m[2]! * z,
  m[3]! * x + m[4]! * y + m[5]! * z,
  m[6]! * x + m[7]! * y + m[8]! * z,
];
/** Turning back: from the reader's view to the ball. */
export const undo = (m: Turn, [x, y, z]: Vec): Vec => [
  m[0]! * x + m[3]! * y + m[6]! * z,
  m[1]! * x + m[4]! * y + m[7]! * z,
  m[2]! * x + m[5]! * y + m[8]! * z,
];

/** The angle between two points, in radians. */
export const angle = (a: Vec, b: Vec): number => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));

/** Part of the way from one middle to another, the short way round. */
export const between = (a: Middle, b: Middle, t: number): Middle => ({
  lat: a.lat + (b.lat - a.lat) * t,
  lon: a.lon + (((((b.lon - a.lon) % 360) + 540) % 360) - 180) * t,
});

/** What is in the middle, and how many times nearer it is than a whole globe. */
export type Look = Middle & { near: number };

/** Where the world opens: over the Indian Ocean. In every year, most of what is bought is bought in sight of it. */
export const OCEAN: Look = { lat: 15, lon: 60, near: 1 };

/** How far the globe may tip. Closer to a pole, north would stop looking like up. */
export const TIP = 55;
export const inReach = ({ lat, lon }: Middle): Middle => ({ lat: Math.max(-TIP, Math.min(TIP, lat)), lon: ((lon + 540) % 360) - 180 });

/**
 * What to put in the middle: the picked place near the center, and as much of its trade as possible on the near side.
 * Without a picked place, only the trade counts.
 */
export function bestMiddle(focus: Vec | undefined, ends: { at: Vec; weight: number }[]): Middle {
  const all = ends.reduce((sum, e) => sum + e.weight, 0) || 1;
  let best: Middle = focus ? inReach(whereIs(focus)) : { lat: 20, lon: 20 };
  let most = -Infinity;
  for (let lat = -40; lat <= 50; lat += 5) {
    for (let lon = -180; lon < 180; lon += 5) {
      const at = onBall({ lat, lon });
      const off = focus ? angle(at, focus) : 0;
      if (off > 0.75) continue; // about 43 degrees: any further and the picked place slides to the edge
      // A partner counts in full up to 65 degrees from the middle, and not at all past the edge.
      const near = ends.reduce((sum, e) => sum + e.weight * Math.max(0, Math.min(1, (1.52 - angle(at, e.at)) / 0.4)), 0) / all;
      const score = near - off * 0.25 - Math.abs(lat) * 0.0008;
      if (score > most) [most, best] = [score, { lat, lon }];
    }
  }
  return best;
}

/** How much nearer the globe can come, and the least that is worth it. */
const NEARER = [1.3, 4] as const;
/**
 * Where to look from: a whole globe if a place's trade goes far. Trade between neighbors would be a knot in the middle
 * of that, so for them the globe comes nearer, until four fifths of the trade fills 0.6 of the way to its edge.
 */
export function bestLook(focus: Vec | undefined, ends: { at: Vec; weight: number }[]): Look {
  const whole = { ...bestMiddle(focus, ends), near: 1 };
  if (!focus || !ends.length) return whole;
  const all = ends.reduce((sum, e) => sum + e.weight, 0);
  const here = whereIs(focus);
  let best: Middle = here;
  let least = Infinity;
  for (let lat = Math.max(-TIP, here.lat - 20); lat <= Math.min(TIP, here.lat + 20); lat += 2) {
    for (let lon = here.lon - 40; lon <= here.lon + 40; lon += 2) {
      const at = onBall({ lat, lon });
      let reach = angle(at, focus);
      let held = 0;
      const byDistance = ends.map((e) => ({ far: angle(at, e.at), weight: e.weight })).sort((a, b) => a.far - b.far);
      for (const e of byDistance) {
        if (held >= 0.8 * all) break;
        held += e.weight;
        reach = Math.max(reach, e.far);
      }
      if (reach < least) [least, best] = [reach, inReach({ lat, lon })];
    }
  }
  const near = 0.6 / Math.sin(Math.min(least, Math.PI / 2));
  return near < NEARER[0] ? whole : { ...best, near: Math.min(NEARER[1], near) };
}
