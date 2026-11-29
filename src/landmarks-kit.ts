import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AIRPORT_ZONE } from './airport';
import { tone } from './audio';
import type { GameCtx } from './gamectx';
import type { towerClimb } from './landmarks';
import { inNoSpawn } from './spawn';
import { ROADS, SPAWN, type Interactable, type Obstacle, type World } from './world';

/**
 * Shared helpers for the per-city landmark modules built 2026-11-28 (Madrid, Vilnius, Nuuk):
 * merged vertex-coloured geometry (one draw call per landmark), plot picking (off roads, venues, airport and the
 * start point; only placeholder buildings may be cleared), a local plot frame and small sound helpers.
 * Same approach as landmarks-mexico.ts (kept separate so that file is untouched).
 */

/** What landmarks.ts hands to a city builder. */
export interface CityKit {
  setDebug(d: Record<string, unknown>): void;
  climb: typeof towerClimb;
  diamondAt(ctx: GameCtx, key: string, at: THREE.Vector3, mesh: THREE.Object3D): Interactable;
}

export const UP = new THREE.Vector3(0, 1, 0);

/* ------------------------------------------------------------------ merged, vertex-coloured geometry */

export const vcMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 });

/** Collects coloured parts and merges them into ONE mesh (one draw call). */
export class Painter {
  private parts: THREE.BufferGeometry[] = [];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private s = new THREE.Vector3();
  private p = new THREE.Vector3();

  get empty(): boolean {
    return this.parts.length === 0;
  }
  add(geo: THREE.BufferGeometry, color: number, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1): void {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    geo.dispose();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    this.e.set(rx, ry, rz, 'YXZ');
    this.q.setFromEuler(this.e);
    this.m.compose(this.p.set(x, y, z), this.q, this.s.set(sx, sy, sz));
    g.applyMatrix4(this.m);
    const n = g.getAttribute('position').count;
    const c = new THREE.Color(color);
    const cols = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      cols[i * 3] = c.r;
      cols[i * 3 + 1] = c.g;
      cols[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    this.parts.push(g);
  }
  box(color: number, sx: number, sy: number, sz: number, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0): void {
    this.add(new THREE.BoxGeometry(sx, sy, sz), color, x, y, z, ry, rx, rz);
  }
  cyl(color: number, rTop: number, rBot: number, h: number, x: number, y: number, z: number, seg = 8, ry = 0, rx = 0, rz = 0): void {
    this.add(new THREE.CylinderGeometry(rTop, rBot, h, seg), color, x, y, z, ry, rx, rz);
  }
  cone(color: number, r: number, h: number, x: number, y: number, z: number, seg = 8, ry = 0): void {
    this.add(new THREE.ConeGeometry(r, h, seg), color, x, y, z, ry);
  }
  /** Square pyramid roof / frustum: half sides at the bottom / top, from y0 to y1. */
  frustum(color: number, halfBot: number, halfTop: number, y0: number, y1: number, x = 0, z = 0): void {
    this.add(new THREE.CylinderGeometry(halfTop * Math.SQRT2, halfBot * Math.SQRT2, y1 - y0, 4, 1), color, x, (y0 + y1) / 2, z, Math.PI / 4);
  }
  ball(color: number, r: number, x: number, y: number, z: number, sy = 1, detail = 0): void {
    this.add(new THREE.IcosahedronGeometry(r, detail), color, x, y, z, 0, 0, 0, 1, sy, 1);
  }
  /** Ellipsoid (sphere scaled). */
  blob(color: number, r: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, rx = 0, ry = 0, rz = 0): void {
    this.add(new THREE.SphereGeometry(r, 8, 6), color, x, y, z, ry, rx, rz, sx, sy, sz);
  }
  /** Gable roof (ridge along X) of width w (x), depth d (z), height h, eaves at y0. */
  gable(color: number, w: number, d: number, h: number, x: number, y0: number, z: number, ry = 0): void {
    this.add(profileGeo([[-d / 2, 0], [d / 2, 0], [0, h]], w), color, x, y0, z, ry);
  }
  mesh(material: THREE.Material = vcMat): THREE.Mesh {
    const geo = mergeGeometries(this.parts);
    for (const p of this.parts) p.dispose();
    this.parts = [];
    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}

/** A side profile (z, y) extruded `width` m across X, centred on x = 0. */
export function profileGeo(pts: [number, number][], width: number): THREE.BufferGeometry {
  const shape = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false });
  geo.rotateY(-Math.PI / 2); // shape x → local +Z, extrusion → -X
  geo.translate(width / 2, 0, 0);
  return geo;
}

/** An arch-topped opening shape (front view, x / y), centred on x = 0, from y = 0. */
export function archShape(w: number, h: number): THREE.Path {
  const r = w / 2;
  const p = new THREE.Path();
  p.moveTo(-r, 0);
  p.lineTo(r, 0);
  p.lineTo(r, h - r);
  p.absarc(0, h - r, r, 0, Math.PI, false);
  p.lineTo(-r, 0);
  return p;
}

/* ------------------------------------------------------------------ placement */

const rectHitsRoad = (minX: number, maxX: number, minZ: number, maxZ: number, m: number): boolean =>
  ROADS.xs.some((rx) => maxX > rx - ROADS.width / 2 - m && minX < rx + ROADS.width / 2 + m) ||
  ROADS.zs.some((rz) => maxZ > rz - ROADS.width / 2 - m && minZ < rz + ROADS.width / 2 + m);

export interface Plot {
  x: number;
  z: number;
  yaw: number;
  removed: number;
}

export interface PlotOpts {
  /** Preferred distance from the start point. */
  ideal: number;
  /** Keep this far from earlier landmarks. */
  away: { x: number; z: number; d: number }[];
  margin?: number;
}

/** World AABB of a plot (half sizes hw × hd in its local frame). */
export function plotBox(p: { x: number; z: number; yaw: number }, hw: number, hd: number): Obstacle {
  const side = Math.abs(Math.sin(p.yaw)) > 0.5;
  const ehw = side ? hd : hw;
  const ehd = side ? hw : hd;
  return { minX: p.x - ehw, maxX: p.x + ehw, minZ: p.z - ehd, maxZ: p.z + ehd };
}

/** Footprint check shared by both pickers: −1 = not allowed, else the number of placeholder buildings in the way. */
function footprintCost(world: World, obstacles: Obstacle[], b: Obstacle, margin: number, lim: number): number {
  if (Math.max(Math.abs(b.minX), Math.abs(b.maxX), Math.abs(b.minZ), Math.abs(b.maxZ)) > lim) return -1;
  if (rectHitsRoad(b.minX, b.maxX, b.minZ, b.maxZ, 2.5)) return -1;
  const a = AIRPORT_ZONE;
  if (b.maxX + 4 > a.minX && b.minX - 4 < a.maxX && b.maxZ + 4 > a.minZ && b.minZ - 4 < a.maxZ) return -1;
  const sx = Math.max(b.minX, Math.min(SPAWN.x, b.maxX));
  const sz = Math.max(b.minZ, Math.min(SPAWN.z, b.maxZ));
  if (Math.hypot(sx - SPAWN.x, sz - SPAWN.z) < 25) return -1;
  for (let x = b.minX; x <= b.maxX + 0.01; x += (b.maxX - b.minX) / 8) {
    for (let z = b.minZ; z <= b.maxZ + 0.01; z += (b.maxZ - b.minZ) / 8) {
      if (inNoSpawn(x, z, 3)) return -1;
    }
  }
  let removed = 0;
  for (const ob of obstacles) {
    if (ob.maxX + margin > b.minX && ob.minX - margin < b.maxX && ob.maxZ + margin > b.minZ && ob.minZ - margin < b.maxZ) {
      if (world.buildings.has(ob)) removed++;
      else return -1;
    }
  }
  return removed;
}

/**
 * A plot of half sizes hw × hd (local frame: front = +Z, turned to face the nearest road), off roads, venues,
 * airport and the start point; only placeholder buildings may be in the way (cleared). Fewer removed is better.
 */
export function pickPlot(world: World, obstacles: Obstacle[], rng: () => number, hw: number, hd: number, o: PlotOpts): Plot | null {
  const margin = o.margin ?? 3;
  let best: (Plot & { score: number }) | null = null;
  const lim = ROADS.extent - 10;
  const off = rng() * 4;
  for (let cx = -lim + off; cx <= lim; cx += 3) {
    for (let cz = -lim + off; cz <= lim; cz += 3) {
      if (o.away.some((a) => Math.hypot(cx - a.x, cz - a.z) < a.d)) continue;
      let gap = Infinity;
      let yaw = 0;
      for (const rz of ROADS.zs) {
        const d = Math.abs(rz - cz);
        if (d < gap) {
          gap = d;
          yaw = rz > cz ? 0 : Math.PI;
        }
      }
      for (const rx of ROADS.xs) {
        const d = Math.abs(rx - cx);
        if (d < gap) {
          gap = d;
          yaw = rx > cx ? Math.PI / 2 : -Math.PI / 2;
        }
      }
      const b = plotBox({ x: cx, z: cz, yaw }, hw, hd);
      const removed = footprintCost(world, obstacles, b, margin, lim);
      if (removed < 0) continue;
      const ehd = Math.abs(Math.sin(yaw)) > 0.5 ? hw : hd;
      const frontGap = gap - ehd - ROADS.width / 2;
      const dist = Math.hypot(cx - SPAWN.x, cz - SPAWN.z);
      const score = removed * 10 + Math.abs(frontGap - 3) + Math.abs(dist - o.ideal) * 0.25;
      if (!best || score < best.score) best = { x: cx, z: cz, yaw, removed, score };
    }
  }
  return best;
}

/**
 * A plot whose BACK (local −Z) lies on the edge of the walkable map (|x| or |z| ≈ 139), front facing into the city.
 * For scenery that must sit at the end of the world (the Nuuk glacier and its fjord).
 */
export function pickEdgePlot(world: World, obstacles: Obstacle[], rng: () => number, hw: number, hd: number, o: PlotOpts): Plot | null {
  const margin = o.margin ?? 3;
  const lim = ROADS.extent - 10;
  const back = lim - 1;
  let best: (Plot & { score: number }) | null = null;
  const off = rng() * 3;
  const edges: [number, number][] = [
    [0, 1],
    [0, -1],
    [1, 0],
    [-1, 0],
  ];
  for (const [dx, dz] of edges) {
    const yaw = Math.atan2(-dx, -dz); // local −Z → outward (dx, dz)
    for (let t = -lim + off; t <= lim; t += 3) {
      const cx = dx !== 0 ? dx * (back - hd) : t;
      const cz = dz !== 0 ? dz * (back - hd) : t;
      if (o.away.some((a) => Math.hypot(cx - a.x, cz - a.z) < a.d)) continue;
      const b = plotBox({ x: cx, z: cz, yaw }, hw, hd);
      const removed = footprintCost(world, obstacles, b, margin, lim);
      if (removed < 0) continue;
      const dist = Math.hypot(cx - SPAWN.x, cz - SPAWN.z);
      const score = removed * 10 + Math.abs(dist - o.ideal) * 0.25;
      if (!best || score < best.score) best = { x: cx, z: cz, yaw, removed, score };
    }
  }
  return best;
}

/** Plot frame: local (front = +Z) → world, local boxes → world obstacles. */
export function frame(plot: Plot, obstacles: Obstacle[]) {
  const c = new THREE.Vector3(plot.x, 0, plot.z);
  const W = (lx: number, lz: number, ly = 0): THREE.Vector3 => new THREE.Vector3(lx, ly, lz).applyAxisAngle(UP, plot.yaw).add(c);
  const box = (minX: number, maxX: number, minZ: number, maxZ: number): Obstacle => {
    const a = W(minX, minZ);
    const b = W(maxX, maxZ);
    return { minX: Math.min(a.x, b.x), maxX: Math.max(a.x, b.x), minZ: Math.min(a.z, b.z), maxZ: Math.max(a.z, b.z) };
  };
  const solid = (minX: number, maxX: number, minZ: number, maxZ: number, height?: number): void => {
    const o = box(minX, maxX, minZ, maxZ);
    if (height !== undefined) o.height = height;
    obstacles.push(o);
  };
  return { W, box, solid };
}

export function plotRoot(scene: THREE.Scene, plot: Plot): THREE.Group {
  const g = new THREE.Group();
  g.position.set(plot.x, 0, plot.z);
  g.rotation.y = plot.yaw;
  scene.add(g);
  return g;
}

export function paving(root: THREE.Object3D, w: number, d: number, color: number, z = 0, x = 0): THREE.Mesh {
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ color, roughness: 1 }));
  p.rotation.x = -Math.PI / 2;
  p.position.set(x, 0.02, z);
  p.receiveShadow = true;
  root.add(p);
  return p;
}

/**
 * Place several plots in a row: each found plot is guarded (whole plot kept as a temporary obstacle so the next
 * one lands elsewhere; placeholder buildings cleared). Call `release()` at the end to drop the guards.
 */
export function plotGuards(world: World, obstacles: Obstacle[]) {
  const guards: Obstacle[] = [];
  return {
    guard(plot: Plot, hw: number, hd: number): void {
      const o = plotBox(plot, hw, hd);
      world.clearArea(o, 2); // placeholder buildings only
      guards.push(o);
      obstacles.push(o);
    },
    release(): void {
      for (const g of guards) {
        const i = obstacles.indexOf(g);
        if (i >= 0) obstacles.splice(i, 1);
      }
      guards.length = 0;
    },
  };
}

export const r1 = (v: number): number => +v.toFixed(1);
export const xz = (v: THREE.Vector3): [number, number] => [r1(v.x), r1(v.z)];

/* ------------------------------------------------------------------ sounds */

/** Church bells: a few slow, ringing strokes (deep bell + its overtone). */
export function bells(strokes = 4, base = 330): void {
  for (let i = 0; i < strokes; i++) {
    const f = i % 2 === 0 ? base : base * 0.84;
    tone(f, i * 0.55, 1.6, 'sine', 0.11);
    tone(f * 2.4, i * 0.55, 0.9, 'sine', 0.035);
    tone(f * 0.5, i * 0.55, 1.2, 'triangle', 0.03);
  }
}

/** A splash (water): a quick spray of high blips over a low thump. */
export function splash(big = false): void {
  tone(big ? 70 : 110, 0, big ? 0.7 : 0.35, 'sine', big ? 0.18 : 0.1);
  for (let i = 0; i < (big ? 9 : 5); i++) tone(900 + Math.random() * 1400, 0.03 + i * 0.035, 0.06, 'triangle', 0.025);
}

/** A narrator line with a cooldown (so walking in and out does not repeat it every time). */
export function sayEvery(ctx: GameCtx, secs: number): (lines: string[]) => boolean {
  let last = -1e9;
  return (lines) => {
    const now = performance.now() / 1000;
    if (now - last < secs) return false;
    last = now;
    ctx.say(lines);
    return true;
  };
}
