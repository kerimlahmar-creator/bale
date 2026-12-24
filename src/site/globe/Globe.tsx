// The globe: docs/research/design-references.md, part 1.7. It takes plain data and draws it, first as a flat drawing and
// then, if the browser can, with WebGL. Everything on it is also in the page's menus and table.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from "react";
import type { Country } from "../../data/format.ts";
import { loadLand } from "../data.ts";
import { onScale, type Unit } from "../numbers.ts";
import { useLoaded } from "../pages/scorecard/files.ts";
import { textWidth, useFont, useSize } from "../parts/measure.ts";
import { settle, useCalm, useSliding } from "../parts/motion.ts";
import { Colors, Failed, Late, Tip, type Meaning } from "../parts/small.tsx";
import { plainName, shortName } from "../places.ts";
import { aside } from "./aside.ts";
import { Flat } from "./Flat.tsx";
import "./globe.css";
import type { Live } from "./live.ts";
import { MISTAKEN } from "./names.ts";
import { pick, type Found, type Place } from "./pick.ts";
import { boldOf, draw, lettersOf, makeReady, radiusOf, samplesOf, scaleBy, widthsOf, type Route } from "./picture.ts";
import type { Scale } from "./routes.ts";
import { bestLook, between, inReach, OCEAN, onBall, type Look, type Middle } from "./sphere.ts";

export type { Route } from "./picture.ts";
export type { Scale } from "./routes.ts";
export type GlobeName = {
  id: string;
  text: string;
  /** A thin ring, for a place that also resells. The key under the globe says so. */
  ring?: boolean;
  /** Too small to name on the map. It gets its name only if it is behind the globe, where its dot can't be seen. */
  small?: boolean;
};

type Props = {
  countries: Map<string, Country>;
  routes: Route[];
  /** The country in the middle, filled with ink. The globe writes its name. */
  focus?: string;
  /** Countries that act together, instead of a focus. They are filled with ink too, and kept in sight. */
  group?: string[];
  /** The globe turns and draws its arrows again when this changes. Left out: when the focus or its side does. */
  scene?: string;
  /** How wide an arrow is. Without it, the largest route here sets the scale. */
  scale?: Scale;
  /** Most important first. A name is left out when there is no room for it. */
  names: GlobeName[];
  unit: Unit;
  /** What it shows, for people who can't see it. */
  label: string;
  /** The place or route being pointed at, here or elsewhere on the page. */
  marked?: string;
  onMark?: (id: string | undefined) => void;
  /** What a click or a tap on a country does. Arrows only ever say what they are. */
  onPick?: (id: string, by: "mouse" | "touch") => void;
  /** Which places can be picked. All of them if left out. */
  canPick?: (id: string) => boolean;
  /** The second line of the tooltip, for a place or for an arrow, by its route's id. */
  about?: (id: string, kind: Found["kind"]) => string | undefined;
  /** What the colors of the arrows stand for, right under the globe. */
  colors?: Meaning[];
  /** In one row with the key. */
  beside?: ReactNode;
  /** Between the globe and the key. */
  children?: ReactNode;
};

/** The name of a black country stands in a black box, with this much on each side. */
const INKED = 6;
/** More than this many black countries would be all names. */
const FEW = 6;
const TURNING = 700;
const RAD = Math.PI / 180;

export function Globe(props: Props) {
  const { countries, routes, focus, group, names, unit, label, marked, onMark, onPick, canPick, about, colors, beside, children } = props;
  const holder = useRef<HTMLDivElement>(null);
  const [box, { width, height }] = useSize();
  const bold = boldOf(width, height);
  const radius = radiusOf(width, height);
  const letters = lettersOf(bold);
  const font = `600 ${letters}px Archivo`;
  const fonts = useFont(font);

  // ---- The map, then the live globe. The arrows and names don't wait for it. ----
  const { got: land, failed, retry } = useLoaded(loadLand);
  const [live, setLive] = useState<Live>();
  useEffect(() => {
    if (!land) return;
    let left = false;
    let mine: Live | undefined;
    import("./live.ts")
      .then(({ startLive }) => {
        if (left || !holder.current) return;
        mine = startLive(holder.current, land, () => setLive(undefined));
        setLive(mine);
      })
      .catch(() => undefined); // no WebGL, so the flat globe stays
    return () => {
      left = true;
      setLive(undefined);
      mine?.end();
    };
  }, [land]);

  // ---- Turning ----
  /** A new country, or its other side, turns the globe and draws the arrows once. Other changes leave it where it is. */
  const scene = props.scene ?? `${focus ?? "world"}/${routes[0]?.from === focus}/${routes.length > 0}`;
  const aim = (): Look => {
    if (!focus && !group) return OCEAN;
    const at = (id: string) => {
      const c = countries.get(id);
      return c ? [onBall(c)] : [];
    };
    const ends = routes.flatMap((r) => [r.from, r.to].filter((id) => id !== focus).flatMap((id) => at(id).map((v) => ({ at: v, weight: r.amount }))));
    const all = routes.reduce((sum, r) => sum + r.amount, 0);
    const together = (group ?? []).flatMap((id) => at(id).map((v) => ({ at: v, weight: all / group!.length })));
    return bestLook(focus ? at(focus)[0] : undefined, [...ends, ...together]);
  };
  const [trip, setTrip] = useState(() => ({ scene, to: aim() }));
  if (trip.scene !== scene) setTrip({ scene, to: aim() });
  const { look, part, moving, setMiddle } = useTurning(trip.to);

  // ---- The picture ----
  const scale = useMemo(() => props.scale ?? scaleBy(routes), [props.scale, routes]);
  const goal = useMemo(() => widthsOf(routes, scale, bold), [routes, scale, bold]);
  const widths = useSliding(goal, scene);
  const black = useMemo(() => [...(focus ? [focus] : []), ...(group ?? [])].flatMap((id) => countries.get(id) ?? []), [countries, focus, group]);
  const labels = useMemo(() => {
    // One black country always has its name. Several may cover arrows with theirs, and so may the most important of the
    // others, but not stand beside the wrong place. The rest are written if there is room.
    const own = black.length > FEW ? [] : black.map((c) => ({ id: c.id, text: shortName(c), inked: true, most: black.length > 1 ? MISTAKEN : Infinity }));
    return [...own, ...names.map((n, k) => ({ ...n, inked: false, most: k ? undefined : MISTAKEN }))].map((n) => ({ ...n, width: Math.ceil(textWidth(n.text, font)) + 2 + (n.inked ? 2 * INKED : 0) }));
  }, [black, names, font]);
  const ready = useMemo(
    () => makeReady({ countries, routes, widths, focus, labels: fonts ? labels : [], shapes: land?.shapes, ball: radius * trip.to.near }),
    [countries, routes, widths, focus, labels, fonts, land, radius, trip],
  );
  const [spots, setSpots] = useState(() => new Map<string, number>());
  const picture = useMemo(() => draw(ready, { middle: look, width, height, part, marked }, spots), [ready, look, width, height, part, marked, spots]);
  // Names keep to the spot they had while the globe is still turning.
  const now = picture.names.map((n) => `${n.id}${n.spot}`).join();
  const [kept, setKept] = useState("");
  if (now !== kept) {
    setKept(now);
    setSpots(new Map([...spots, ...picture.names.map((n) => [n.id, n.spot] as const)]));
  }

  const [dragging, setDragging] = useState(false);
  const inked = useMemo(() => black.flatMap((c) => c.shape ?? []), [black]);
  useLayoutEffect(() => {
    if (width > 0) live?.draw(picture, { width, height }, { inked, moving: moving || dragging });
  }, [live, picture, width, height, inked, moving, dragging]);

  // ---- Pointing, picking and dragging ----
  const places = useMemo(
    () => [...countries.values()].filter((c) => canPick?.(c.id) ?? true).map((c): Place => ({ id: c.id, shape: c.shape, at: onBall(c) })),
    [countries, canPick],
  );
  const [over, setOver] = useState<Found & { x: number; y: number }>();
  const drag = useRef<{ x: number; y: number; from: Middle; far: boolean } | undefined>(undefined);

  const spot = (e: PointerEvent) => {
    const at = e.currentTarget.getBoundingClientRect();
    return [e.clientX - at.left - width / 2, e.clientY - at.top - height / 2] as const;
  };
  const point = (found: Found | undefined, x = 0, y = 0) => {
    setOver(found && { ...found, x, y });
    const drawn = found?.kind === "arrow" || routes.some((r) => r.from === found?.id || r.to === found?.id);
    onMark?.(drawn && found?.id !== focus ? found?.id : undefined);
  };
  function down(e: PointerEvent) {
    if (!e.isPrimary) return cancel(); // two fingers zoom the page
    if (e.button !== 0) return;
    drag.current = { x: e.clientX, y: e.clientY, from: look, far: false };
  }
  function move(e: PointerEvent) {
    const d = drag.current;
    if (!d) {
      if (e.pointerType === "mouse") {
        const [x, y] = spot(e);
        point(pick(x, y, "mouse", picture, places, land?.shapes), x, y);
      }
      return;
    }
    const [dx, dy] = [e.clientX - d.x, e.clientY - d.y];
    if (!d.far && Math.hypot(dx, dy) < 5) return;
    if (!d.far) {
      d.far = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      setDragging(true);
      point(undefined);
    }
    const degree = picture.ball * RAD;
    setMiddle(inReach({ lat: d.from.lat + dy / degree, lon: d.from.lon - dx / degree / Math.cos(d.from.lat * RAD) }));
  }
  function up(e: PointerEvent) {
    const d = drag.current;
    drag.current = undefined;
    setDragging(false);
    if (!d || d.far) return;
    const by = e.pointerType === "mouse" ? "mouse" : "touch";
    const [x, y] = spot(e);
    const found = pick(x, y, by, picture, places, land?.shapes);
    if (found?.kind === "place" && onPick) onPick(found.id, by);
    // A finger can't point without a tap, so a tap says what is there, and another one takes that away.
    else if (by === "touch") point(found?.id === over?.id ? undefined : found, x, y);
  }
  const cancel = () => {
    drag.current = undefined;
    setDragging(false);
    point(undefined);
  };

  const samples = samplesOf(scale, bold);
  const besideIt = (own: { width: number; height: number }) => {
    const { x, y } = aside(over!.id, over!, own, { width, height }, picture);
    return { left: x + width / 2, top: y + height / 2 };
  };
  const route = over?.kind === "arrow" ? routes.find((r) => r.id === over.id) : undefined;
  const title = (route ? [route.from, route.to] : over?.kind === "place" ? [over.id] : []).flatMap((id) => countries.get(id) ?? []).map(plainName).join(" to ");
  /** With something pointed at, only the arrows that belong to it stay, and the names at their ends. */
  const lit = marked && new Set([marked, focus, ...picture.arrows.filter((a) => !a.faded).flatMap((a) => [a.from, a.to])]);
  return (
    <>
      <div
        ref={box}
        className="globe"
        role="img"
        aria-label={label}
        data-drawn={live ? "live" : "flat"}
        data-dragging={dragging || undefined}
        data-over={(over?.kind === "place" && onPick && !dragging) || undefined}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={cancel}
        onPointerLeave={(e) => e.pointerType === "mouse" && !drag.current?.far && cancel()}
      >
        {!live && width > 0 && <Flat picture={picture} land={land} inked={inked} width={width} height={height} />}
        <div ref={holder} className="globe-live" />
        {part > 0.5 &&
          picture.names.map((n) => {
            const { text, inked } = labels.find((l) => l.id === n.id)!;
            return (
              <span
                key={n.id}
                className="globe-name"
                style={{ left: n.x + width / 2, top: n.y + height / 2, width: n.width, font: `600 ${letters}px/${n.height}px var(--body)` }}
                data-inked={inked || undefined}
                data-behind={n.hidden || undefined}
                data-faded={(lit && !lit.has(n.id)) || undefined}
              >
                {text}
              </span>
            );
          })}
        {over && title && !dragging && (
          <Tip x={over.x + width / 2} y={over.y + height / 2} width={width} title={title} clipped place={route && besideIt}>
            {about?.(over.id, over.kind)}
          </Tip>
        )}
      </div>
      {failed ? <Failed what="The map" onRetry={retry} /> : !land && <Late what="The map" />}
      {children}
      {colors && (
        <ul className="key globe-colors">
          <Colors of={colors} />
        </ul>
      )}
      <div className="globe-foot">
        {samples.length > 0 && (
          <ul className="key">
            {samples.map((s) => (
              <li key={s.amount}>
                {/* Not a box: a browser rounds the height of a box, and then 20,000 t looks as thick as 50,000 t. */}
                <svg className="sample" width="28" height="16" aria-hidden="true">
                  <path d="M0 8h28" stroke="currentColor" strokeWidth={s.width} />
                </svg>
                {onScale(s.amount, unit)}
              </li>
            ))}
            {names.some((n) => n.ring) && (
              <li>
                <i className="ring" />
                Also resells
              </li>
            )}
          </ul>
        )}
        {beside}
      </div>
      <p className="note globe-hint">
        <span className="with-mouse">Drag to turn the globe. Point at an arrow or a country for numbers.{onPick && " Click a country to open it."}</span>
        <span className="with-finger">Swipe to turn the globe. Tap arrows or countries.</span> Gray names are behind the globe.
      </p>
    </>
  );
}

/** Turns the globe to where it should be seen from, and draws the arrows meanwhile. A drag can take over at any time. */
function useTurning(to: Look) {
  const calm = useCalm();
  const [state, setState] = useState({ look: to, part: 0, moving: true });
  const now = useRef(state);
  const frame = useRef(0);
  useEffect(() => {
    const from = now.current.look;
    const began = performance.now();
    const step = (time: number) => {
      const t = calm ? 1 : Math.min(1, Math.max(0, (time - began) / TURNING));
      const k = settle(t);
      const look = t < 1 ? { ...between(from, to, k), near: from.near * (to.near / from.near) ** k } : to;
      now.current = { look, part: k, moving: t < 1 };
      setState(now.current);
      if (t < 1) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame.current);
  }, [to, calm]);
  const setMiddle = (middle: Middle) => {
    cancelAnimationFrame(frame.current);
    now.current = { look: { ...middle, near: now.current.look.near }, part: 1, moving: false };
    setState(now.current);
  };
  return { ...state, setMiddle };
}
