/**
 * Pássaros no céu (Telmo, 2026-11-28: "Pode haver alguns pássaros a voar em algumas cidades").
 *
 * Only some cities, each with its own birds: Porto gaivotas · Roma estorninhos (murmuration) + andorinhas ·
 * Londres pombos · Tóquio corvos + pardais · Rio fragatas + gaivotas over the beach (+Z) + periquitos verdes ·
 * Reiquiavique papagaios-do-mar + gaivotas. Never on the Moon.
 *
 * Flocks: some glide in wide circles high over the city, some cross the sky now and then, and every so often a
 * pair passes low near her. If she walks right under a low bird it swerves up with a soft chirp (no UI).
 *
 * Cost: one InstancedMesh per species (a handful of triangles per bird); the wing flap is done in the vertex
 * shader (wing vertices rotate about the shoulder), the CPU only writes ~10–90 instance matrices per frame.
 * Daytime only: at dusk they leave (fewer and fewer until none at night); fewer in rain, none in storms.
 * `dispose()` on city change.
 */
import * as THREE from 'three';
import type { WeatherKind } from './weather';
import { tone } from './audio';

type SpeciesId = 'gaivota' | 'fragata' | 'periquito' | 'corvo' | 'pardal' | 'pombo' | 'papagaio-do-mar' | 'estorninho' | 'andorinha';

interface Shape {
  span: number; // wingspan (m) — a bit bigger than life so they read from the ground
  len: number; // body length (m)
  body: number;
  belly: number;
  wing: number;
  tip: number; // wing tip colour
  beak?: number;
  hz: number; // flaps per second
  amp: number; // flap angle (rad)
  glide: number; // 0 = always flapping … 1 = mostly gliding
  speed: number; // cruising speed (m/s)
  sweep: number; // how far back the wing tips sit (fraction of span)
}

const SHAPES: Record<SpeciesId, Shape> = {
  gaivota: { span: 1.7, len: 0.6, body: 0xf4f6f8, belly: 0xffffff, wing: 0xb8c2cc, tip: 0x30343a, beak: 0xf2c230, hz: 2.2, amp: 0.55, glide: 0.65, speed: 9, sweep: 0.12 },
  fragata: { span: 2.6, len: 0.9, body: 0x1d1f24, belly: 0x2a2d33, wing: 0x23262c, tip: 0x15171b, beak: 0x8a8f99, hz: 1.4, amp: 0.4, glide: 0.9, speed: 8, sweep: 0.22 },
  periquito: { span: 0.6, len: 0.4, body: 0x3fcf4a, belly: 0x9be86a, wing: 0x2fb83c, tip: 0x1e7fd0, beak: 0xff8a3d, hz: 7, amp: 0.8, glide: 0.1, speed: 11, sweep: 0.1 },
  corvo: { span: 1.2, len: 0.5, body: 0x1a1b20, belly: 0x26282f, wing: 0x202229, tip: 0x111216, beak: 0x2c2e34, hz: 3, amp: 0.6, glide: 0.4, speed: 8, sweep: 0.08 },
  pardal: { span: 0.45, len: 0.25, body: 0x9a6a42, belly: 0xd9c3a0, wing: 0x7a5232, tip: 0x4a3220, beak: 0x3a2c22, hz: 9, amp: 0.85, glide: 0.15, speed: 10, sweep: 0.06 },
  pombo: { span: 0.85, len: 0.4, body: 0x8f98ad, belly: 0xa9b1c4, wing: 0x9aa3b8, tip: 0x4a4f5c, beak: 0xd8a0a8, hz: 4.5, amp: 0.7, glide: 0.25, speed: 9, sweep: 0.06 },
  'papagaio-do-mar': { span: 0.75, len: 0.38, body: 0x15161a, belly: 0xffffff, wing: 0x1c1d22, tip: 0x15161a, beak: 0xff6a1a, hz: 7.5, amp: 0.75, glide: 0.05, speed: 10, sweep: 0.05 },
  estorninho: { span: 0.45, len: 0.25, body: 0x23242c, belly: 0x2e3038, wing: 0x2a2c34, tip: 0x181920, hz: 8, amp: 0.8, glide: 0.2, speed: 12, sweep: 0.12 },
  andorinha: { span: 0.5, len: 0.3, body: 0x1d2a55, belly: 0xf3ece0, wing: 0x1a2448, tip: 0x111833, beak: 0xc0392b, hz: 6, amp: 0.65, glide: 0.45, speed: 13, sweep: 0.25 },
};

type Flock =
  | { kind: 'circle'; sp: SpeciesId; n: number; x: number; z: number; r: number; h: number }
  | { kind: 'cross'; sp: SpeciesId; n: number; h: number; every: number }
  | { kind: 'low'; sp: SpeciesId; n: number; every: number }
  | { kind: 'swarm'; sp: SpeciesId; n: number; x: number; z: number; r: number; h: number };

/** Which birds live in which city. Cities not listed have none. Map is ±140 m; Rio beach/sea on +Z (z ≥ 110). */
const CITY_BIRDS: Record<string, Flock[]> = {
  // gulls from the river side (south edge): two rings + a line crossing + a low pair
  Porto: [
    { kind: 'circle', sp: 'gaivota', n: 7, x: 20, z: 95, r: 45, h: 34 },
    { kind: 'circle', sp: 'gaivota', n: 4, x: -60, z: 40, r: 30, h: 26 },
    { kind: 'cross', sp: 'gaivota', n: 5, h: 22, every: 40 },
    { kind: 'low', sp: 'gaivota', n: 2, every: 50 },
  ],
  Roma: [
    { kind: 'swarm', sp: 'estorninho', n: 90, x: -30, z: -40, r: 55, h: 42 },
    { kind: 'circle', sp: 'andorinha', n: 6, x: 10, z: 10, r: 35, h: 18 },
    { kind: 'low', sp: 'andorinha', n: 2, every: 40 },
  ],
  Londres: [
    { kind: 'circle', sp: 'pombo', n: 8, x: -20, z: 30, r: 28, h: 20 },
    { kind: 'cross', sp: 'pombo', n: 7, h: 16, every: 35 },
    { kind: 'low', sp: 'pombo', n: 2, every: 40 },
  ],
  Tóquio: [
    { kind: 'circle', sp: 'corvo', n: 5, x: 30, z: -30, r: 40, h: 30 },
    { kind: 'circle', sp: 'corvo', n: 3, x: -50, z: 50, r: 22, h: 22 },
    { kind: 'cross', sp: 'pardal', n: 9, h: 12, every: 35 },
    { kind: 'low', sp: 'pardal', n: 2, every: 40 },
  ],
  'Rio de Janeiro': [
    { kind: 'circle', sp: 'fragata', n: 5, x: 0, z: 135, r: 55, h: 45 },
    { kind: 'circle', sp: 'gaivota', n: 6, x: -40, z: 125, r: 30, h: 20 },
    { kind: 'cross', sp: 'periquito', n: 6, h: 14, every: 30 },
    { kind: 'low', sp: 'periquito', n: 2, every: 45 },
  ],
  Reiquiavique: [
    { kind: 'circle', sp: 'gaivota', n: 5, x: 40, z: -60, r: 40, h: 30 },
    { kind: 'cross', sp: 'papagaio-do-mar', n: 6, h: 15, every: 35 },
    { kind: 'low', sp: 'papagaio-do-mar', n: 2, every: 45 },
  ],
};

/** How many birds each kind of weather leaves in the sky. */
const WEATHER_BIRDS: Record<WeatherKind, number> = {
  clear: 1, partly: 1, overcast: 0.8, fog: 0.5, drizzle: 0.5, rain: 0.3, snow: 0.35, storm: 0,
};

/** `?nobirds` turns them off (QA: fps with/without). */
export const hasBirds = (city: string): boolean => !!CITY_BIRDS[city] && !new URLSearchParams(location.search).has('nobirds');

/** Low-poly bird facing +Z, wings along X. Attribute aWing = 1 on wing vertices (rotated about the shoulder in the shader). */
function birdGeometry(s: Shape): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const wingA: number[] = [];
  const c = new THREE.Color();
  const tri = (a: number[], b: number[], d: number[], color: number, wing = 0, tipColor?: number[]) => {
    for (const [i, v] of [a, b, d].entries()) {
      pos.push(v[0], v[1], v[2]);
      c.setHex(tipColor && tipColor[i] ? tipColor[i] : color);
      col.push(c.r, c.g, c.b);
      wingA.push(wing);
    }
  };
  const L = s.len;
  const bw = L * 0.16;
  const bh = L * 0.14;
  const nose = [0, 0.02 * L, L * 0.5];
  const tail = [0, 0, -L * 0.42];
  const left = [-bw, 0, 0.05 * L];
  const right = [bw, 0, 0.05 * L];
  const top = [0, bh, 0.1 * L];
  const bot = [0, -bh, 0.05 * L];
  // body (top + belly)
  tri(nose, top, left, s.body);
  tri(nose, right, top, s.body);
  tri(tail, left, top, s.body);
  tri(tail, top, right, s.body);
  tri(nose, left, bot, s.belly);
  tri(nose, bot, right, s.belly);
  tri(tail, bot, left, s.belly);
  tri(tail, right, bot, s.belly);
  // tail fan (swallows: forked)
  const tw = L * 0.18;
  const tl = s.sweep > 0.2 ? L * 0.45 : L * 0.25;
  tri(tail, [-tw, 0, -L * 0.42 - tl], [tw, 0, -L * 0.42 - tl], s.body);
  // beak
  if (s.beak !== undefined) {
    const bl = L * 0.14;
    tri([0, 0.035 * L, L * 0.48], [-0.03 * L, 0.0, L * 0.47], [0, 0.01 * L, L * 0.5 + bl], s.beak);
    tri([0, 0.035 * L, L * 0.48], [0, 0.01 * L, L * 0.5 + bl], [0.03 * L, 0.0, L * 0.47], s.beak);
  }
  // wings: shoulder at x = ±bw, chord 0.3·L at the root, tips swept back
  const half = s.span / 2;
  const cr = L * 0.18;
  const sw = s.sweep * s.span;
  for (const sgn of [-1, 1]) {
    const rf = [sgn * bw, 0.01, 0.12 * L + cr * 0.4];
    const rb = [sgn * bw, 0.01, 0.12 * L - cr];
    const mf = [sgn * half * 0.55, 0.01, 0.12 * L + cr * 0.25 - sw * 0.35];
    const mb = [sgn * half * 0.55, 0.01, 0.12 * L - cr * 0.9 - sw * 0.4];
    const tp = [sgn * half, 0.01, 0.12 * L - cr * 0.2 - sw];
    tri(rf, rb, mf, s.wing, 1);
    tri(rb, mb, mf, s.wing, 1);
    tri(mf, mb, tp, s.tip, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aWing', new THREE.Float32BufferAttribute(wingA, 1));
  g.computeVertexNormals();
  return g;
}

interface Bird {
  flock: number;
  idx: number; // index inside its flock
  /** per-bird constants */
  a: number;
  b: number;
  c: number;
  scale: number;
  pos: THREE.Vector3;
  prev: THREE.Vector3;
  yaw: number;
  pitch: number;
  roll: number;
  /** extra height after a swerve (eases back to 0) */
  lift: number;
  chirped: number;
  visible: boolean;
}

interface FlockState {
  def: Flock;
  /** cross/low: time until the next pass, and the current line (start + dir) */
  wait: number;
  t: number;
  sx: number;
  sz: number;
  dx: number;
  dz: number;
  h: number;
  active: boolean;
}

interface SpeciesMesh {
  sp: SpeciesId;
  mesh: THREE.InstancedMesh;
  flap: THREE.InstancedBufferAttribute; // per instance: phase, amplitude, hz
  birds: Bird[];
}

export interface BirdsOpts {
  daylight: () => number;
  kind: () => WeatherKind;
  /** Her position (for the low passes and the swerve). */
  her: () => THREE.Vector3;
}

const uTime = { value: 0 };

export class Birds {
  private group = new THREE.Group();
  private meshes: SpeciesMesh[] = [];
  private flocks: FlockState[] = [];
  private time = Math.random() * 100;
  private amount = -1; // 0..1 of the birds in the sky (daylight × weather)
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler(0, 0, 0, 'YXZ');
  private sc = new THREE.Vector3();
  private mats: THREE.Material[] = [];

  constructor(
    private scene: THREE.Scene,
    city: string,
    private opts: BirdsOpts,
  ) {
    this.group.name = 'birds';
    const defs = CITY_BIRDS[city] ?? [];
    const bySp = new Map<SpeciesId, Bird[]>();
    defs.forEach((def, fi) => {
      this.flocks.push({ def, wait: def.kind === 'cross' || def.kind === 'low' ? 5 + Math.random() * def.every * 0.6 : 0, t: 0, sx: 0, sz: 0, dx: 0, dz: 0, h: 0, active: def.kind === 'circle' || def.kind === 'swarm' });
      const list = bySp.get(def.sp) ?? [];
      for (let i = 0; i < def.n; i++) {
        list.push({
          flock: fi,
          idx: i,
          a: i / def.n,
          b: Math.random(),
          c: Math.random(),
          scale: 1.25 + Math.random() * 0.4, // a bit bigger than life so they read from the ground
          pos: new THREE.Vector3(0, -50, 0),
          prev: new THREE.Vector3(0, -50, 0),
          yaw: 0,
          pitch: 0,
          roll: 0,
          lift: 0,
          chirped: 0,
          visible: false,
        });
      }
      bySp.set(def.sp, list);
    });
    for (const [sp, birds] of bySp) {
      const s = SHAPES[sp];
      const geo = birdGeometry(s);
      const flap = new THREE.InstancedBufferAttribute(new Float32Array(birds.length * 3), 3);
      flap.setUsage(THREE.DynamicDrawUsage);
      for (let i = 0; i < birds.length; i++) flap.setXYZ(i, Math.random() * 6.28, s.amp, s.hz * (0.9 + Math.random() * 0.2));
      geo.setAttribute('aFlap', flap);
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uBirdTime = uTime;
        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            '#include <common>\nattribute float aWing;\nattribute vec3 aFlap;\nuniform float uBirdTime;',
          )
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            if (aWing > 0.5) {
              float ang = sin(uBirdTime * aFlap.z * 6.2832 + aFlap.x) * aFlap.y + 0.08;
              float sx = sign(transformed.x);
              float sh = ${(s.len * 0.16).toFixed(4)};
              float d = abs(transformed.x) - sh;
              transformed.x = sx * (sh + d * cos(ang));
              transformed.y += d * sin(ang);
            }`,
          );
        // a little self-light from their own colour: seen from below a white gull still looks white
        shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += vColor.rgb * 0.35;');
      };
      mat.customProgramCacheKey = () => `bird-${s.len}`;
      this.mats.push(mat);
      const mesh = new THREE.InstancedMesh(geo, mat, birds.length);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false; // instances span the whole sky
      mesh.count = 0;
      mesh.name = `birds-${sp}`;
      this.group.add(mesh);
      this.meshes.push({ sp, mesh, flap, birds });
    }
    scene.add(this.group);
  }

  private startPass(f: FlockState): void {
    const her = this.opts.her();
    const ang = Math.random() * Math.PI * 2;
    f.dx = Math.cos(ang);
    f.dz = Math.sin(ang);
    if (f.def.kind === 'low') {
      // a line passing ~2–6 m beside her, low over the roofs
      const side = (Math.random() < 0.5 ? -1 : 1) * (2 + Math.random() * 4);
      f.sx = her.x - f.dx * 80 - f.dz * side;
      f.sz = her.z - f.dz * 80 + f.dx * side;
      f.h = 5.5 + Math.random() * 2.5;
    } else {
      // across the map through a random point near the middle
      const px = (Math.random() - 0.5) * 120;
      const pz = (Math.random() - 0.5) * 120;
      f.sx = px - f.dx * 190;
      f.sz = pz - f.dz * 190;
      f.h = (f.def as { h: number }).h + (Math.random() - 0.5) * 6;
    }
    f.t = 0;
    f.active = true;
  }

  update(dt: number): void {
    if (this.meshes.length === 0) return;
    if (this.group.parent !== this.scene) this.scene.add(this.group);
    this.time += dt;
    uTime.value = this.time;
    const day = this.opts.daylight();
    const target = THREE.MathUtils.clamp((day - 0.35) / 0.35, 0, 1) * WEATHER_BIRDS[this.opts.kind()];
    // first frame: start as the sky is (no slow fade-in on arrival)
    this.amount = this.amount < 0 ? target : this.amount + (target - this.amount) * Math.min(1, dt * 0.3);
    this.group.visible = this.amount > 0.02;
    if (!this.group.visible) return;
    const t = this.time;
    const her = this.opts.her();

    for (const f of this.flocks) {
      if (f.def.kind !== 'cross' && f.def.kind !== 'low') continue;
      if (f.active) {
        f.t += dt;
        const len = f.def.kind === 'low' ? 170 : 400;
        if (f.t * SHAPES[f.def.sp].speed > len) {
          f.active = false;
          f.wait = f.def.every * (0.7 + Math.random() * 0.6);
        }
      } else if ((f.wait -= dt) <= 0) this.startPass(f);
    }

    for (const sm of this.meshes) {
      const s = SHAPES[sm.sp];
      const n = sm.birds.length;
      let count = 0;
      for (let i = 0; i < n; i++) {
        const b = sm.birds[i];
        const f = this.flocks[b.flock];
        const d = f.def;
        // fewer birds at dusk / in rain: each bird has its own threshold (b.c)
        let show = b.c < this.amount;
        if ((d.kind === 'cross' || d.kind === 'low') && !f.active) show = false;
        b.prev.copy(b.pos);
        let glideAmp = 1;
        if (d.kind === 'circle') {
          const w = (s.speed * 0.75) / d.r; // rad/s
          const th = t * w + b.a * Math.PI * 2 + b.b * 0.4;
          const r = d.r * (0.8 + b.b * 0.4) + Math.sin(t * 0.13 + b.a * 9) * 4;
          b.pos.set(d.x + Math.cos(th) * r, d.h + (b.c - 0.5) * 10 + Math.sin(t * 0.3 + b.a * 7) * 1.5, d.z + Math.sin(th) * r);
          b.roll = -0.35; // banking into the turn
          glideAmp = Math.sin(t * 0.25 + b.a * 11) > 1 - 2 * (1 - s.glide) ? 1 : 0.06;
        } else if (d.kind === 'swarm') {
          // murmuration: a moving cloud that stretches and folds
          const cx = d.x + Math.cos(t * 0.05) * d.r;
          const cz = d.z + Math.sin(t * 0.07) * d.r * 0.7;
          const k = b.a * 6.2832;
          const breathe = 1 + 0.5 * Math.sin(t * 0.21);
          b.pos.set(
            cx + (Math.sin(k * 3 + t * 0.6) * 11 + Math.sin(b.b * 20 + t * 0.9) * 5) * breathe,
            d.h + Math.sin(k * 2 + t * 0.5) * 6 + Math.sin(b.c * 17 + t * 1.1) * 2.5,
            cz + (Math.cos(k * 5 + t * 0.45) * 8 + Math.cos(b.c * 23 + t * 0.8) * 4) / breathe,
          );
          b.roll = 0;
        } else if (f.active) {
          const along = f.t * s.speed;
          let lat: number;
          let back: number;
          if (d.kind === 'low') {
            lat = (b.a - 0.5) * 3;
            back = b.a * 2.5;
          } else {
            // loose V: the leader first, the others behind on alternating sides
            const rank = Math.ceil(b.idx / 2);
            lat = (b.idx % 2 ? 1 : -1) * rank * 2.4 + (b.b - 0.5) * 1.2;
            back = rank * 2.6 + b.c * 1.5;
          }
          const p = along - back;
          b.pos.set(
            f.sx + f.dx * p - f.dz * lat,
            f.h + Math.sin(t * 0.8 + b.a * 5) * 0.6 + (d.kind === 'cross' ? (b.b - 0.5) * 2 : 0),
            f.sz + f.dz * p + f.dx * lat,
          );
          b.roll = 0;
          glideAmp = d.kind === 'low' ? 1 : Math.sin(t * 0.6 + b.a * 7) > 1 - 2 * (1 - s.glide) ? 1 : 0.1;
        }
        // swerve up (and a soft chirp) when she is right under a low bird
        const hx = b.pos.x - her.x;
        const hz = b.pos.z - her.z;
        const under = hx * hx + hz * hz < 30 && b.pos.y < 14;
        b.lift += ((under ? 4.5 : 0) - b.lift) * Math.min(1, dt * (under ? 3 : 0.4));
        if (under && show && t - b.chirped > 6) {
          b.chirped = t;
          const base = sm.sp === 'gaivota' ? 1300 : sm.sp === 'pombo' ? 700 : 2400;
          [1, 1.25, 1.1].forEach((m, j) => tone(base * m, j * 0.09, 0.08, 'sine', 0.035));
        }
        b.pos.y += b.lift;
        const vx = b.pos.x - b.prev.x;
        const vy = b.pos.y - b.prev.y;
        const vz = b.pos.z - b.prev.z;
        const hv = Math.hypot(vx, vz);
        if (hv > 1e-4) {
          b.yaw = Math.atan2(vx, vz);
          b.pitch = THREE.MathUtils.clamp(-Math.atan2(vy, hv), -0.6, 0.6);
        }
        if (!show) continue;
        sm.flap.setY(count, s.amp * glideAmp);
        sm.flap.setX(count, ((i * 1.7) % 6.28) + b.b);
        sm.flap.setZ(count, s.hz * (0.9 + b.b * 0.2) * (b.lift > 0.5 ? 1.4 : 1));
        this.e.set(b.pitch, b.yaw, b.roll);
        this.q.setFromEuler(this.e);
        this.sc.setScalar(b.scale);
        this.m.compose(b.pos, this.q, this.sc);
        sm.mesh.setMatrixAt(count++, this.m);
      }
      sm.mesh.count = count;
      sm.mesh.instanceMatrix.needsUpdate = true;
      sm.flap.needsUpdate = true;
    }
  }

  /** QA under ?debug: species and how many are in the sky. */
  debug(): { species: string[]; count: number; amount: number } {
    return {
      species: this.meshes.map((m) => m.sp),
      count: this.group.visible ? this.meshes.reduce((a, m) => a + m.mesh.count, 0) : 0,
      amount: +Math.max(0, this.amount).toFixed(2),
    };
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const m of this.meshes) {
      m.mesh.geometry.dispose();
      m.mesh.dispose();
    }
    for (const m of this.mats) m.dispose();
    this.meshes = [];
    this.mats = [];
  }
}
