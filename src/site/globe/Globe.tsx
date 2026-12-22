// The globe: docs/research/design-references.md, part 1.7. It takes plain data and draws it, first as a flat drawing and
// then, if the browser can, with WebGL. Everything on it is also in the page's menus and table.
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from "react";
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
import { draw, makeReady, radiusOf, widthsOf, type Route } from "./picture.ts";
import { bestMiddle, inReach, onBall, type Middle } from "./sphere.ts";

export type { Route } from "./picture.ts";
export type GlobeName = { id: string; text: string; /** A second line, such as "also resells". */ note?: string; /** A thin ring, for places that resell. */ ring?: boolean };

type Props = {
  countries: Map<string, Country>;
  routes: Route[];
  /** The country in the middle, filled with ink. */
  focus?: string;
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
const NOTE_FONT = "400 14px Archivo";
const TURNING = 700;
const RAD = Math.PI / 180;

export function Globe(props: Props) {
  const { countries, routes, focus, total, names, unit, label, marked, onMark, onPick, canPick, about } = props;
  const box = useRef<HTMLDivElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const { width, height } = useSize(box);
  const phone = width < PHONE;
  const radius = radiusOf(width, height, phone);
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
  const scene = `${focus ?? "world"}/${routes[0]?.from === focus}/${routes.length > 0}`;
  const aim = (): Middle => {
    const at = (id: string) => {
      const c = countries.get(id);
      return c ? [onBall(c)] : [];
    };
    const ends = routes.flatMap((r) => [r.from, r.to].filter((id) => id !== focus).flatMap((id) => at(id).map((v) => ({ at: v, weight: r.amount }))));
    return bestMiddle(focus ? at(focus)[0] : undefined, ends);
  };
  const [trip, setTrip] = useState(() => ({ scene, to: aim() }));
  if (trip.scene !== scene) setTrip({ scene, to: aim() });
  const { middle, part, moving, setMiddle } = useTurning(trip.to);

  // ---- The picture ----
  const goal = useMemo(() => widthsOf(routes, total, phone), [routes, total, phone]);
  const widths = useSliding(goal, scene);
  const ready = useMemo(() => {
    const labels = names.map((n) => {
      const bare = Math.ceil(textWidth(n.text, NAME_FONT)) + 12;
      return { ...n, bare, width: Math.max(bare, n.note ? Math.ceil(textWidth(n.note, NOTE_FONT)) + 12 : 0) };
    });
    return makeReady({ countries, routes, widths, focus, labels: fonts ? labels : [], shapes: land?.shapes, radius });
  }, [countries, routes, widths, focus, names, fonts, land, radius]);
  const [spots, setSpots] = useState(() => new Map<string, number>());
  const picture = useMemo(() => draw(ready, { middle, width, height, phone, part, marked }, spots), [ready, middle, width, height, phone, part, marked, spots]);
  // Names keep to the spot they had while the globe is still turning.
  const now = picture.names.map((n) => `${n.id}${n.spot}`).join();
  const [kept, setKept] = useState("");
  if (now !== kept) {
    setKept(now);
    setSpots(new Map([...spots, ...picture.names.map((n) => [n.id, n.spot] as const)]));
  }

  const [dragging, setDragging] = useState(false);
  const shape = countries.get(focus ?? "")?.shape ?? undefined;
  useLayoutEffect(() => {
    if (width > 0) live?.draw(picture, { width, height }, { focus: shape, moving: moving || dragging });
  }, [live, picture, width, height, shape, moving, dragging]);

  // ---- Pointing, picking and dragging ----
  const places = useMemo(
    () => [...countries.values()].filter((c) => canPick?.(c.id) ?? true).map((c): Place => ({ id: c.id, shape: c.shape, at: onBall(c) })),
    [countries, canPick],
  );
  const [over, setOver] = useState<{ id: string; x: number; y: number }>();
  const drag = useRef<{ x: number; y: number; from: Middle; far: boolean } | undefined>(undefined);

  const spot = (e: PointerEvent) => {
    const at = box.current!.getBoundingClientRect();
    return [e.clientX - at.left - width / 2, e.clientY - at.top - height / 2] as const;
  };
  const point = (id: string | undefined, x = 0, y = 0) => {
    setOver(id ? { id, x, y } : undefined);
    onMark?.(id && routes.some((r) => r.from === id || r.to === id) && id !== focus ? id : undefined);
  };
  function down(e: PointerEvent) {
    if (e.button !== 0) return;
    drag.current = { x: e.clientX, y: e.clientY, from: middle, far: false };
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
    setMiddle(inReach({ lat: d.from.lat + dy / radius / RAD, lon: d.from.lon - dx / radius / RAD / Math.cos(d.from.lat * RAD) }));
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

  const samples = scaleFor(routes, goal);
  const tip = over && countries.get(over.id);
  return (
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
      {!live && width > 0 && <Flat picture={picture} land={land} focus={shape} width={width} height={height} />}
      <div ref={holder} className="globe-live" />
      {part > 0.5 &&
        picture.names.map((n) => {
          const { text, note } = names.find((m) => m.id === n.id) ?? { text: "" };
          const faded = (marked && marked !== n.id) || undefined;
          const { lead } = n;
          return (
            <Fragment key={n.id}>
              {lead && <i className="globe-lead" style={{ left: lead.x + width / 2, top: lead.y + height / 2, width: lead.length, rotate: `${lead.angle}rad` }} data-faded={faded} />}
              <span className="globe-name" style={{ left: n.x + width / 2, top: n.y + height / 2, width: n.width }} data-faded={faded}>
                <b>{text}</b>
                {note && !n.hidden && <span>{note}</span>}
              </span>
            </Fragment>
          );
        })}
      {samples.length > 0 && (
        <ul className="globe-scale">
          {samples.map((s) => (
            <li key={s.amount}>
              <i style={{ height: s.width }} />
              {onScale(s.amount, unit)}
            </li>
          ))}
        </ul>
      )}
      {tip && !dragging && (
        <div className="tip" style={{ left: over.x + width / 2, top: over.y + height / 2, transform: `translate(${over.x > 0 ? "calc(-100% - 12px)" : "16px"}, ${over.y > 0 ? "calc(-100% - 10px)" : "16px"})` }}>
          <b>{tip.name}</b>
          {about?.(tip.id)}
        </div>
      )}
    </div>
  );
}

/** Two round amounts and how wide they are drawn, because a square root makes small routes look bigger than they are. */
function scaleFor(routes: Route[], widths: Record<string, number>): { amount: number; width: number }[] {
  const largest = routes.reduce<Route | undefined>((a, r) => (!a || r.amount > a.amount ? r : a), undefined);
  if (!largest || largest.amount < 2) return [];
  const round = (x: number) => {
    const ten = 10 ** Math.floor(Math.log10(x));
    return [5, 2, 1].map((k) => k * ten).find((k) => k <= x)!;
  };
  const big = round(largest.amount);
  return [big, round(big / 8)].map((amount) => ({ amount, width: Math.max(1, widths[largest.id]! * Math.sqrt(amount / largest.amount)) }));
}

/** Turns the globe to a new middle and draws the arrows meanwhile. A drag can take over at any time. */
function useTurning(to: Middle) {
  const calm = useCalm();
  const [state, setState] = useState({ middle: to, part: 0, moving: true });
  const now = useRef(state);
  const frame = useRef(0);
  useEffect(() => {
    const from = now.current.middle;
    const far = Math.hypot(to.lat - from.lat, ((((to.lon - from.lon) % 360) + 540) % 360) - 180);
    const began = performance.now();
    const step = (time: number) => {
      const t = calm ? 1 : Math.min(1, Math.max(0, (time - began) / TURNING));
      const k = settle(t);
      const lon = from.lon + (((((to.lon - from.lon) % 360) + 540) % 360) - 180) * k;
      now.current = { middle: far < 0.01 ? to : { lat: from.lat + (to.lat - from.lat) * k, lon }, part: k, moving: t < 1 };
      setState(now.current);
      if (t < 1) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame.current);
  }, [to, calm]);
  const setMiddle = (middle: Middle) => {
    cancelAnimationFrame(frame.current);
    now.current = { middle, part: 1, moving: false };
    setState(now.current);
  };
  return { ...state, setMiddle };
}
