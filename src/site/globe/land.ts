// Turns the map file into what the two globes draw. Runs in a worker (land.worker.ts), because it takes a phone
// about a second and the page should stay smooth meanwhile.
import { Earcut } from "three/src/extras/Earcut.js";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import { onBall } from "./sphere.ts";
import { groupBy } from "../../model/group.ts";

export type Shape = {
  /** Three digits, as in Country.shape. Empty for the few places the atlas gives no number. */
  id: string;
  /** Rough outlines in degrees, longitude and latitude in turn. For the flat globe, and to find what was tapped. */
  rings: Float32Array[];
  /** Half the width of its largest piece, in radians. */
  size: number;
  /** Which part of `faces` it is. */
  start: number;
  count: number;
};

export type Land = {
  shapes: Shape[];
  /** Points on a ball of radius 1, three numbers each. */
  points: Float32Array;
  /** Triangles between those points. */
  faces: Uint32Array;
  /** Coasts and borders in short pieces, each from one point on the ball to another: six numbers. */
  borders: Float32Array;
  /** The same coasts and borders, rougher, as whole lines on the ball. For the flat globe. */
  lines: Float32Array[];
};

type Line = [lon: number, lat: number][];
const RAD = Math.PI / 180;
/** Degrees of detail given up. At most half a pixel on the live globe, and about one on the flat one. */
const FINE = 0.05;
const ROUGH = 0.2;
/** Flat triangles would cut through the ball, so none may be wider than this many degrees. */
const FACE = 8;

/** Lines cross the 180th meridian by jumping from one side of the map to the other. This takes the jumps out. */
function unwrap(line: Line): Line {
  let turn = 0;
  return line.map(([lon, lat], n) => {
    const step = n ? lon - line[n - 1]![0] : 0;
    if (Math.abs(step) > 180) turn -= Math.sign(step) * 360;
    return [lon + turn, lat];
  });
}

/** Drops points that change the line by less than `most` degrees (Douglas-Peucker). */
function simplify(line: Line, most: number): Line {
  const end = line.length - 1;
  if (end < 4) return line;
  const keep = new Set([0, end]);
  const parts: [number, number][] = [[0, end]];
  const [x0, y0] = line[0]!;
  const away = line.map(([x, y]) => Math.hypot((x - x0) * Math.cos(y * RAD), y - y0));
  if (away[end]! < 1e-9) {
    // An island ends where it began, so start from its two far sides. A tiny one keeps its shape.
    const far = away.indexOf(Math.max(...away));
    keep.add(far);
    parts.splice(0, 1, [0, far], [far, end]);
    most = Math.min(most, away[far]! / 6);
  }
  for (let part = parts.pop(); part; part = parts.pop()) {
    const [a, b] = part;
    const [ax, ay] = line[a]!;
    const [bx, by] = line[b]!;
    const k = Math.cos(((ay + by) / 2) * RAD);
    const [dx, dy] = [(bx - ax) * k, by - ay];
    const long = Math.hypot(dx, dy);
    let far = most;
    let at = -1;
    for (let n = a + 1; n < b; n++) {
      const [px, py] = [(line[n]![0] - ax) * k, line[n]![1] - ay];
      const off = long ? Math.abs(px * dy - py * dx) / long : Math.hypot(px, py);
      if (off > far) [far, at] = [off, n];
    }
    if (at > 0) {
      keep.add(at);
      parts.push([a, at], [at, b]);
    }
  }
  return line.filter((_, n) => keep.has(n));
}

/** Borders like the 49th parallel are straight on a map and curved on a ball, so long pieces get points in between. */
function bend(line: Line): Line {
  return line.flatMap(([lon, lat], n) => {
    const next = line[n + 1];
    const steps = next ? Math.ceil(Math.abs(next[0] - lon) / 2) || 1 : 1;
    return Array.from({ length: steps }, (_, k): [number, number] =>
      next ? [lon + ((next[0] - lon) * k) / steps, lat + ((next[1] - lat) * k) / steps] : [lon, lat],
    );
  });
}

const toBall = (line: Line): Float32Array => Float32Array.from(line.flatMap(([lon, lat]) => [...onBall({ lat, lon })]));

/** Takes out the packing of the file: each point is stored as a step from the one before. */
function unpack({ arcs, transform }: Topology): Line[] {
  const { scale, translate } = transform!;
  return arcs.map((arc) => {
    let [x, y] = [0, 0];
    return unwrap(arc.map(([dx, dy]) => [(x += dx!) * scale[0] + translate[0], (y += dy!) * scale[1] + translate[1]]));
  });
}

/** The outlines of every country, made from simplified lines so that neighbors still fit together. */
function outlines(map: Topology, arcs: Line[]) {
  const plain: Topology = { type: "Topology", objects: map.objects, arcs };
  const all = feature(plain, map.objects.countries as GeometryCollection).features.map(({ id, geometry: g }) => {
    const pieces = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
    // The file has a line along the South Pole as a ring of its own. `closed` does that job here.
    const real = (ring: Line) => ring.some(([, lat]) => lat > -89.9);
    return { id: String(id ?? ""), pieces: pieces.map((rings) => (rings as Line[]).filter(real).map((ring) => closed(unwrap(ring)))) };
  });
  // The file has Australia and Ashmore Reef apart, with the same number. Here a number is one country.
  return [...groupBy(all, (s) => s.id)].map(([id, same]) => ({ id, pieces: same.flatMap((s) => s.pieces) }));
}

/** Drops the repeated last point. Antarctica goes all the way round, so it is closed through the pole. */
function closed(ring: Line): Line {
  const [first, last] = [ring[0]!, ring.at(-1)!];
  if (Math.abs(first[0] - last[0]) > 180) return bend([...ring, [last[0], -90], [first[0], -90]]);
  return ring.slice(0, -1);
}

export function toLand(map: Topology): Land {
  const arcs = unpack(map);
  const fine = arcs.map((arc) => bend(simplify(arc, FINE)));
  const rough = arcs.map((arc) => bend(simplify(arc, ROUGH)));

  const points: number[] = [];
  const faces: number[] = [];
  /** Adds one piece of land as triangles, cutting each one until it is small enough to follow the ball. */
  function fill(rings: Line[]) {
    const spots = rings.flat();
    const holes = rings.slice(0, -1).reduce<number[]>((at, ring) => [...at, (at.at(-1) ?? 0) + ring.length], []);
    const base = points.length / 3;
    const cut = new Map<string, number>();
    const wide = (a: number, b: number) => Math.max(Math.abs(spots[a]![0] - spots[b]![0]), Math.abs(spots[a]![1] - spots[b]![1]));
    const middle = (a: number, b: number) => {
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      if (!cut.has(key)) cut.set(key, spots.push([(spots[a]![0] + spots[b]![0]) / 2, (spots[a]![1] + spots[b]![1]) / 2]) - 1);
      return cut.get(key)!;
    };
    function add(a: number, b: number, c: number) {
      const [ab, bc, ca] = [wide(a, b), wide(b, c), wide(c, a)];
      const most = Math.max(ab, bc, ca);
      if (most <= FACE) return void faces.push(base + a, base + b, base + c);
      if (most === bc) [a, b, c] = [b, c, a];
      else if (most === ca) [a, b, c] = [c, a, b];
      const m = middle(a, b);
      add(a, m, c);
      add(m, b, c);
    }
    const corners = Earcut.triangulate(spots.flat(), holes);
    for (let n = 0; n < corners.length; n += 3) add(corners[n]!, corners[n + 1]!, corners[n + 2]!);
    for (const [lon, lat] of spots) points.push(...onBall({ lat, lon }));
  }

  const roughOnes = outlines(map, rough);
  const shapes = outlines(map, fine).map(({ id, pieces }, n): Shape => {
    const start = faces.length;
    pieces.forEach(fill);
    const size = Math.max(...pieces.map(([ring]) => {
      const [lons, lats] = [ring!.map((p) => p[0]), ring!.map((p) => p[1])];
      const [south, north] = [Math.min(...lats), Math.max(...lats)];
      return Math.max((Math.max(...lons) - Math.min(...lons)) * Math.cos(((south + north) / 2) * RAD), north - south) / 2;
    })) * RAD;
    const rings = roughOnes[n]!.pieces.flat().map((ring) => Float32Array.from(ring.flat()));
    return { id, rings, size, start, count: faces.length - start };
  });

  const borders = fine.map(toBall);
  const pairs = borders.flatMap((line) => {
    const out: number[] = [];
    for (let n = 3; n < line.length; n += 3) out.push(line[n - 3]!, line[n - 2]!, line[n - 1]!, line[n]!, line[n + 1]!, line[n + 2]!);
    return out;
  });
  return {
    shapes,
    points: Float32Array.from(points),
    faces: Uint32Array.from(faces),
    borders: Float32Array.from(pairs),
    lines: rough.map(toBall),
  };
}

/** The country at a spot on the map, if there is one. */
export function shapeAt(shapes: Shape[], { lat, lon }: { lat: number; lon: number }): string | undefined {
  const inside = (ring: Float32Array, x: number) => {
    let within = false;
    for (let n = 0, m = ring.length - 2; n < ring.length; m = n, n += 2) {
      const [ax, ay, bx, by] = [ring[n]!, ring[n + 1]!, ring[m]!, ring[m + 1]!];
      if (ay > lat !== by > lat && x < ((bx - ax) * (lat - ay)) / (by - ay) + ax) within = !within;
    }
    return within;
  };
  // A country on the 180th meridian runs past 180 degrees, so look one turn to each side as well.
  // Holes count as crossings too, so Lesotho is not South Africa.
  const hit = shapes.find((s) => [0, 360, -360].some((turn) => s.rings.filter((r) => inside(r, lon + turn)).length % 2 === 1));
  return hit?.id || undefined;
}
