// The globe drawn by the graphics chip, with three.js. It loads after the page can be read (see Globe.tsx).
// It draws only when told to, so a page nobody touches uses no power.
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  LinearSRGBColorSpace,
  Matrix3,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  WebGLRenderer,
  type IUniform,
} from "three";
import type { Land } from "./land.ts";
import type { Dot, Picture } from "./picture.ts";
import { grow, type Line } from "./routes.ts";

export type Live = {
  /** `inked`: the outlines to fill with ink. */
  draw(picture: Picture, size: { width: number; height: number }, look: { inked: string[]; moving: boolean }): void;
  /** Gives back all the memory it took from the graphics chip. */
  end(): void;
};

/** Sharpness while it moves, in pixels per CSS pixel. A still globe is always drawn at the first one. */
const STEPS = [2, 1.5, 1, 0.75];
/** GitHub's rule for its globe: too slow is when the last 50 frames average under 55.5 a second. */
const SLOW = 55.5;
const FRAMES = 50;

// Colors go straight to the screen as they are in style.css, so both globes and the page match.
const PLAIN = `
  uniform vec3 color; uniform float inner; varying float near; varying vec2 at;
  void main() { if (near < 0.0 || length(at) > inner) discard; gl_FragColor = vec4(color, 1.0); }`;

const LAND = `
  uniform mat3 turn; uniform float ball; varying float near; varying vec2 at;
  void main() {
    vec3 spot = turn * position;
    near = spot.z;
    at = spot.xy * ball;
    gl_Position = projectionMatrix * vec4(at, 0.0, 1.0);
  }`;

/** One corner of a short piece of coast or border from a to b, made as wide as asked in pixels. See `ribbons`. */
const BORDER = `
  uniform mat3 turn; uniform float ball; uniform float wide; attribute vec4 a; attribute vec4 b; varying float near; varying vec2 at;
  void main() {
    vec3 from = turn * a.xyz, to = turn * b.xyz, spot = mix(from, to, a.w);
    vec2 along = to.xy - from.xy;
    along /= max(length(along), 1e-6);
    near = spot.z;
    at = spot.xy * ball + (vec2(-along.y, along.x) * b.w + along * (a.w - 0.5)) * 0.5 * wide;
    gl_Position = projectionMatrix * vec4(at, 0.0, 1.0);
  }`;

/** A disc or a ring with soft edges: everything between `inner` and `outer` pixels from the middle. */
const ROUND = `
  uniform vec3 color; uniform float inner; uniform float outer; varying vec2 at;
  void main() {
    float far = length(at), soft = fwidth(far) * 0.7;
    float full = smoothstep(inner - soft, inner + soft, far) * (1.0 - smoothstep(outer - soft, outer + soft, far));
    gl_FragColor = vec4(color, full);
  }`;

const SPREAD = `
  uniform float outer; varying vec2 at;
  void main() {
    at = position.xy * (outer + 2.0);
    gl_Position = projectionMatrix * vec4(at, 0.0, 1.0);
  }`;

const TOP = `
  attribute vec4 tint; varying vec4 paint; varying vec2 at;
  void main() { paint = tint; at = position.xy; gl_Position = projectionMatrix * vec4(at, 0.0, 1.0); }`;
/** An alpha of 2 or more marks something that goes under the globe's edge, so it stops at `inner`. */
const TINT = `
  uniform float inner; varying vec4 paint; varying vec2 at;
  void main() {
    bool under = paint.a > 1.5;
    if (under && length(at) > inner) discard;
    gl_FragColor = vec4(paint.rgb, under ? paint.a - 2.0 : paint.a);
  }`;

/** Corners and colors for the arrows and dots, written again for every picture. */
class Sheet {
  readonly shape = new BufferGeometry();
  private spots = new Float32Array(0);
  private tints = new Float32Array(0);
  private used = 0;
  private color = [0, 0, 0, 1];

  paint(color: Color, alpha = 1, under = false) {
    this.color = [color.r, color.g, color.b, alpha + (under ? 2 : 0)];
  }
  private corner(x: number, y: number) {
    if (this.used * 3 >= this.spots.length) {
      const [spots, tints] = [this.spots, this.tints];
      const room = Math.max(4096, this.used * 2);
      this.spots = new Float32Array(room * 3);
      this.tints = new Float32Array(room * 4);
      this.spots.set(spots);
      this.tints.set(tints);
    }
    this.spots[this.used * 3] = x;
    this.spots[this.used * 3 + 1] = -y; // the picture has y down, and the graphics chip has it up
    this.tints.set(this.color, this.used * 4);
    this.used++;
  }
  triangle([ax, ay, bx, by, cx, cy]: Line) {
    this.corner(ax!, ay!);
    this.corner(bx!, by!);
    this.corner(cx!, cy!);
  }
  /** A line with a width: two edges, joined at each bend. */
  line(line: Line, width: number) {
    // An arrow that comes over the top of the globe turns back on itself. It gets a round end there, then goes on.
    const turn = turnsBack(line);
    if (turn) {
      this.disc(line[turn]!, line[turn + 1]!, width / 2);
      this.line(line.slice(0, turn + 2), width);
      line = line.slice(turn);
    }
    let left: [number, number] | undefined;
    let right: [number, number] | undefined;
    const end = line.length / 2 - 1;
    for (let n = 0; n <= end; n++) {
      const [x, y] = [line[n * 2]!, line[n * 2 + 1]!];
      const [px, py] = n ? [line[n * 2 - 2]!, line[n * 2 - 1]!] : [x, y];
      const [qx, qy] = n < end ? [line[n * 2 + 2]!, line[n * 2 + 3]!] : [x, y];
      const far = Math.hypot(qx - px, qy - py);
      if (far < 1e-6) continue;
      const [ux, uy] = [(qx - px) / far, (qy - py) / far];
      const l: [number, number] = [x - (uy * width) / 2, y + (ux * width) / 2];
      const r: [number, number] = [x + (uy * width) / 2, y - (ux * width) / 2];
      if (left && right) {
        this.triangle([...left, ...right, ...l]);
        this.triangle([...right, ...r, ...l]);
      }
      [left, right] = [l, r];
    }
  }
  /** All of a disc, or the part between two angles. */
  disc(x: number, y: number, r: number, from = 0, to = 2 * Math.PI) {
    const steps = Math.ceil((to - from) * 4.5);
    const at = (n: number) => [x + r * Math.cos(from + ((to - from) * n) / steps), y + r * Math.sin(from + ((to - from) * n) / steps)];
    for (let n = 0; n < steps; n++) this.triangle([x, y, ...at(n), ...at(n + 1)]);
  }
  /** The round start of a line. Only half a disc: a whole one would show through where the arrow is faded. */
  start([x, y, tx, ty]: Line, width: number) {
    const back = Math.atan2(y! - ty!, x! - tx!);
    this.disc(x!, y!, width / 2, back - Math.PI / 2, back + Math.PI / 2);
  }
  begin() {
    this.used = 0;
  }
  finish() {
    const { shape, spots } = this;
    if (shape.getAttribute("position")?.array !== spots) {
      shape.dispose(); // frees the smaller buffers it had before
      shape.setAttribute("position", new BufferAttribute(spots, 3).setUsage(DynamicDrawUsage));
      shape.setAttribute("tint", new BufferAttribute(this.tints, 4).setUsage(DynamicDrawUsage));
    }
    for (const name of ["position", "tint"]) (shape.getAttribute(name) as BufferAttribute).needsUpdate = true;
    shape.setDrawRange(0, this.used);
  }
}

/** Puts a live globe in `holder`, or throws if this browser can't. `lost` is called if the chip takes its memory back. */
export function startLive(holder: HTMLElement, land: Land, lost: () => void): Live {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "low-power" });
  if (!context) throw new Error("No WebGL here");
  const renderer = new WebGLRenderer({ canvas, context });
  canvas.addEventListener("webglcontextlost", lost);

  const css = getComputedStyle(document.documentElement);
  const colors = new Map<string, Color>();
  /** A color from style.css, by the name of its variable. */
  const colorOf = (name: string) => {
    if (!colors.has(name)) colors.set(name, new Color().setStyle(css.getPropertyValue(`--${name}`).trim(), LinearSRGBColorSpace));
    return colors.get(name)!;
  };
  renderer.setClearColor(new Color(1, 1, 1), 1);

  const turn = { value: new Matrix3() };
  const radius = { value: 1 };
  const ball = { value: 1 };
  const wide = { value: 1 };
  // All of them count as see-through, because three.js draws those last and in the order asked for.
  const layer = (vertexShader: string, fragmentShader: string, uniforms: Record<string, IUniform>) =>
    new ShaderMaterial({ vertexShader, fragmentShader, uniforms, side: DoubleSide, depthTest: false, depthWrite: false, transparent: true });

  const ground = new BufferGeometry().setAttribute("position", new BufferAttribute(land.points, 3)).setIndex(new BufferAttribute(land.faces, 1));
  // The picked countries are the same shape again, with only their own triangles.
  const own = new BufferGeometry().setAttribute("position", ground.getAttribute("position")).setIndex(ground.getIndex());
  const borders = ribbons(land.borders);
  const sheet = new Sheet();
  const square = new PlaneGeometry(2, 2);

  const inner = { value: 0 };
  const outer = { value: 0 };
  const layers = [
    new Mesh(square, layer(SPREAD, ROUND, { color: { value: colorOf("sacking") }, inner: { value: -9 }, outer: radius })),
    new Mesh(ground, layer(LAND, PLAIN, { turn, ball, inner, color: { value: colorOf("cotton") } })),
    new Mesh(own, [layer(LAND, PLAIN, { turn, ball, inner, color: { value: colorOf("ink") } })]), // a list, so that it draws its groups
    new Mesh(borders, layer(BORDER, PLAIN, { turn, ball, inner, wide, color: { value: colorOf("seam") } })),
    new Mesh(square, layer(SPREAD, ROUND, { color: { value: colorOf("ink") }, inner, outer })),
    new Mesh(sheet.shape, layer(TOP, TINT, { inner })),
  ];
  const scene = new Scene();
  layers.forEach((mesh, n) => {
    mesh.frustumCulled = false; // three.js can't tell where these shaders put things
    mesh.renderOrder = n;
    scene.add(mesh);
  });
  const camera = new OrthographicCamera(-1, 1, 1, -1, -1, 1);

  let step = 0;
  let times: number[] = [];

  function setDot(d: Dot) {
    const cloth = colorOf(d.fill);
    if (d.edge !== "none") {
      sheet.paint(colorOf(d.edge));
      sheet.disc(d.x, d.y, d.r + (d.edge === "cotton" ? 1.5 : d.edge === "ink" ? 0.75 : 0.5));
    }
    sheet.paint(cloth);
    sheet.disc(d.x, d.y, d.edge === "ink" ? d.r - 0.75 : d.edge === "seam" ? d.r - 0.5 : d.r);
  }

  return {
    draw(picture, { width, height }, { inked, moving }) {
      if (moving) {
        times = [...times.slice(-FRAMES), performance.now()];
        const frames = times.length - 1;
        const rate = (frames * 1000) / (times[frames]! - times[0]!);
        // A machine that is much too slow doesn't have to sit through all 50.
        if (rate < SLOW && (frames === FRAMES || (frames > 5 && rate < SLOW / 2))) {
          step = Math.min(step + 1, STEPS.length - 1);
          times = [];
        }
      } else times = [];
      const sharp = Math.min(devicePixelRatio, moving ? STEPS[step]! : STEPS[0]!);
      if (renderer.getPixelRatio() !== sharp) renderer.setPixelRatio(sharp);
      if (canvas.width !== Math.floor(width * sharp) || canvas.height !== Math.floor(height * sharp)) renderer.setSize(width, height, false);

      Object.assign(camera, { left: -width / 2, right: width / 2, top: height / 2, bottom: -height / 2 });
      camera.updateProjectionMatrix();
      turn.value.set(...(picture.turn as Parameters<Matrix3["set"]>));
      radius.value = picture.radius;
      ball.value = picture.ball;
      inner.value = picture.radius - 1;
      outer.value = picture.radius + 1;

      own.clearGroups();
      for (const s of land.shapes) if (s.id && inked.includes(s.id)) own.addGroup(s.start, s.count, 0);

      sheet.begin();
      const white = colorOf("cotton");
      const small = picture.dots.filter((d) => d.edge === "seam");
      small.forEach(setDot);
      for (const a of picture.arrows) {
        const see = a.faded ? 0.25 : 1;
        for (const [color, wide, head] of [[white, a.width + 2, a.head && grow(a.head)], [colorOf(a.color), a.width, a.head]] as const) {
          sheet.paint(color, see, a.under);
          for (const line of a.lines) sheet.line(line, wide);
          if (a.lines[0] && !a.dashed) sheet.start(a.lines[0], wide);
          if (head) sheet.triangle(head);
        }
      }
      picture.dots.filter((d) => d.edge !== "seam").forEach(setDot);
      sheet.finish();
      renderer.render(scene, camera);
      if (!canvas.isConnected) holder.append(canvas); // only once there is something on it
    },
    end() {
      canvas.removeEventListener("webglcontextlost", lost);
      for (const mesh of layers) {
        mesh.geometry.dispose();
        for (const material of [mesh.material].flat()) material.dispose();
      }
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}

/** Where a line turns back by more than a right angle, or 0. */
function turnsBack(line: Line): number {
  for (let n = line.length - 4; n > 0; n -= 2) {
    const [x, y] = [line[n]!, line[n + 1]!];
    if ((x - line[n - 2]!) * (line[n + 2]! - x) + (y - line[n - 1]!) * (line[n + 3]! - y) < 0) return n;
  }
  return 0;
}

/**
 * Two triangles for every piece of border. three.js could draw one ribbon 24,000 times instead, which needs less memory,
 * but slow graphics chips take 40 times as long over that. Each corner knows both ends of its piece, which end it is at
 * (a.w, 0 or 1) and on which side (b.w, -1 or 1). Whole numbers up to 32767 stand for 0 to 1, in half the memory.
 */
function ribbons(borders: Float32Array): BufferGeometry {
  const pieces = borders.length / 6;
  const a = new Int16Array(pieces * 16);
  const b = new Int16Array(pieces * 16);
  const faces = new Uint32Array(pieces * 6);
  for (let n = 0; n < pieces; n++) {
    for (let corner = 0; corner < 4; corner++) {
      const at = (n * 4 + corner) * 4;
      for (let k = 0; k < 3; k++) {
        a[at + k] = Math.round(borders[n * 6 + k]! * 32767);
        b[at + k] = Math.round(borders[n * 6 + 3 + k]! * 32767);
      }
      a[at + 3] = corner % 2 ? 32767 : 0;
      b[at + 3] = corner < 2 ? -32767 : 32767;
    }
    const first = n * 4;
    faces.set([first, first + 1, first + 2, first + 2, first + 1, first + 3], n * 6);
  }
  const shape = new BufferGeometry().setIndex(new BufferAttribute(faces, 1));
  return shape.setAttribute("a", new BufferAttribute(a, 4, true)).setAttribute("b", new BufferAttribute(b, 4, true));
}
