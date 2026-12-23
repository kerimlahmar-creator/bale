// The globe: docs/research/design-references.md, part 1.7. It takes plain data and draws it, first as a flat drawing and
// then, if the browser can, with WebGL. Everything on it is also in the page's menus and table.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import type { Country } from "../../data/format.ts";
import { loadLand } from "../data.ts";
import { onScale, type Unit } from "../numbers.ts";
import { textWidth, useFont, useSize } from "../parts/measure.ts";
import { settle, useCalm, useSliding } from "../parts/motion.ts";
import { Flat } from "./Flat.tsx";
import "./globe.css";
import type { Land } from "./land.ts";
import type { Live } from "./live.ts";
import { pick, type Place } from "./pick.ts";
import { draw, makeReady, radiusOf, samplesOf, widthsOf, type Route } from "./picture.ts";
import { bestLook, between, inReach, onBall, type Look, type Middle } from "./sphere.ts";

export type { Route } from "./picture.ts";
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
  /** The country in the middle, filled with ink. */
  focus?: string;
  /** Countries that act together, instead of a focus. They are filled with ink too, and kept in sight. */
  group?: string[];
  /** The globe turns and draws its arrows again when this changes. Left out: when the focus or its side does. */
  scene?: string;
  /** All of that country's trade, so that a width is a share of it. Without it, the largest route sets the scale. */
  total?: number;
  /** Most important first. A name is left out when there is no room for it. */
  names: GlobeName[];
  unit: Unit;
  /** What it shows, for people who can't see it. */
  label: string;
  /** The place or route being pointed at, here or elsewhere on the page. */
  marked?: string;
  onMark?: (id: string | undefined) => void;
  /** Leave it out and the globe only turns. */
  onPick?: (id: string, by: "mouse" | "touch") => void;
  /** Which places can be picked. All of them if left out. */
  canPick?: (id: string) => boolean;
  /** The second line of the tooltip. */
  about?: (id: string) => string | undefined;
};

const PHONE = 480;
const NAME_FONT = "600 14px Archivo";
const TURNING = 700;
const RAD = Math.PI / 180;

export function Globe(props: Props) {
  const { countries, routes, focus, group, total, names, unit, label, marked, onMark, onPick, canPick, about } = props;
  const holder = useRef<HTMLDivElement>(null);
  const [box, { width, height }] = useSize();
  const phone = width < PHONE;
  const radius = radiusOf(width, height);
  const fonts = useFont(NAME_FONT);

  // ---- The map, then the live globe ----
  const [land, setLand] = useState<Land>();
  const [live, setLive] = useState<Live>();
  useEffect(() => {
    let left = false;
    // If it fails, the arrows and names still show, and the table below has everything.
    loadLand().then((l) => left || setLand(l), () => undefined);
    return () => void (left = true);
  }, []);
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
  const goal = useMemo(() => widthsOf(routes, total, phone), [routes, total, phone]);
  const widths = useSliding(goal, scene);
  const ready = useMemo(() => {
    const labels = names.map((n) => ({ ...n, width: Math.ceil(textWidth(n.text, NAME_FONT)) + 2 }));
    return makeReady({ countries, routes, widths, focus, labels: fonts ? labels : [], shapes: land?.shapes, ball: radius * trip.to.near });
  }, [countries, routes, widths, focus, names, fonts, land, radius, trip]);
  const [spots, setSpots] = useState(() => new Map<string, number>());
  const picture = useMemo(() => draw(ready, { middle: look, width, height, phone, part, marked }, spots), [ready, look, width, height, phone, part, marked, spots]);
  // Names keep to the spot they had while the globe is still turning.
  const now = picture.names.map((n) => `${n.id}${n.spot}`).join();
  const [kept, setKept] = useState("");
  if (now !== kept) {
    setKept(now);
    setSpots(new Map([...spots, ...picture.names.map((n) => [n.id, n.spot] as const)]));
  }

  const [dragging, setDragging] = useState(false);
  const inked = useMemo(() => [...(focus ? [focus] : []), ...(group ?? [])].flatMap((id) => countries.get(id)?.shape ?? []), [countries, focus, group]);
  useLayoutEffect(() => {
    if (width > 0) live?.draw(picture, { width, height }, { inked, moving: moving || dragging });
  }, [live, picture, width, height, inked, moving, dragging]);

  // ---- Pointing, picking and dragging ----
  const places = useMemo(
    () => [...countries.values()].filter((c) => canPick?.(c.id) ?? true).map((c): Place => ({ id: c.id, shape: c.shape, at: onBall(c) })),
    [countries, canPick],
  );
  const [over, setOver] = useState<{ id: string; x: number; y: number }>();
  const drag = useRef<{ x: number; y: number; from: Middle; far: boolean } | undefined>(undefined);

  const spot = (e: PointerEvent) => {
    const at = e.currentTarget.getBoundingClientRect();
    return [e.clientX - at.left - width / 2, e.clientY - at.top - height / 2] as const;
  };
  const point = (id: string | undefined, x = 0, y = 0) => {
    setOver(id ? { id, x, y } : undefined);
    onMark?.(id && routes.some((r) => r.from === id || r.to === id) && id !== focus ? id : undefined);
  };
  function down(e: PointerEvent) {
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
    const id = pick(...spot(e), by, picture, places, land?.shapes);
    if (id) onPick?.(id, by);
  }
  const cancel = () => {
    drag.current = undefined;
    setDragging(false);
    point(undefined);
  };

  const samples = samplesOf(routes, total, phone);
  const tip = over && countries.get(over.id);
  return (
    <>
      <div
        ref={box}
        className="globe"
        role="img"
        aria-label={label}
        data-drawn={live ? "live" : "flat"}
        data-dragging={dragging || undefined}
        data-over={(over && onPick && !dragging) || undefined}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={cancel}
        onPointerLeave={() => !drag.current?.far && cancel()}
      >
        {!live && width > 0 && <Flat picture={picture} land={land} inked={inked} width={width} height={height} />}
        <div ref={holder} className="globe-live" />
        {part > 0.5 &&
          picture.names.map((n) => {
            const faded = (marked && marked !== n.id) || undefined;
            return (
              <span key={n.id} className="globe-name" style={{ left: n.x + width / 2, top: n.y + height / 2, width: n.width }} data-faded={faded}>
                {names.find((m) => m.id === n.id)?.text}
              </span>
            );
          })}
        {tip && !dragging && (
          <div className="tip" style={{ left: over.x + width / 2, top: over.y + height / 2, transform: `translate(${over.x > 0 ? "calc(-100% - 12px)" : "16px"}, ${over.y > 0 ? "calc(-100% - 10px)" : "16px"})` }}>
            <b>{tip.name}</b>
            {about?.(tip.id)}
          </div>
        )}
      </div>
      {samples.length > 0 && (
        <ul className="key">
          {samples.map((s) => (
            <li key={s.amount}>
              {/* Not a box: a browser rounds the height of a box, and then 20,000 t looks as thick as 50,000 t. */}
              <svg className="sample" width="28" height="14" aria-hidden="true">
                <path d="M0 7h28" stroke="currentColor" strokeWidth={s.width} />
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
