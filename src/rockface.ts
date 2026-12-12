import * as THREE from 'three';
import type { Obstacle } from './world';

/**
 * A natural rock hill with caves dug into its face (Season 2 Cavernas; Telmo 2026-12-12: "as cavernas estão
 * quadrangulares… tem que ter um aspeto mais bruto, escavado na rocha ou natural").
 *
 * One rough vertical sheet runs along Z (the cliff face); every niche pushes its vertices deep into the rock along a
 * rounded profile, so each cave is a hollow with a rough floor line, sloping walls and a vaulted ceiling — no boxes.
 * Behind the top edge a cap slopes down to the ground (a hill of rock, snow-dusted). Both sheets are drawn from the
 * front only: when the camera ends up inside the rock it sees through it instead of a closed box.
 */

export interface Niche {
  /** Centre of the mouth along Z. */
  z: number;
  /** Half width of the mouth at the floor. */
  hw: number;
  /** Height of the vault (at the centre of the mouth). */
  h: number;
  /** How deep into the rock (at the back). */
  depth: number;
  /** Fraction of the radius that is "back of the cave" (full depth): bigger = flatter back wall. */
  flat?: number;
  /** Shape exponent (2 = elliptic vault, 3 = squarer back for a painted wall). */
  p?: number;
}

export interface RockFaceOpts {
  /** X of the cliff face (outside the niches). */
  x: number;
  /** +1: the face looks towards +X (the rock is at smaller x). −1: looks towards −X. */
  facing: 1 | -1;
  z0: number;
  z1: number;
  /** Cliff height along Z (before the ends taper). */
  height: (z: number) => number;
  /** How far the rock goes back from the face before it meets the ground. */
  capDepth: number;
  niches: Niche[];
  seed?: number;
  rock?: number;
  dark?: number;
  /** Colour of the hill top (snow). */
  top?: number;
}

const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

export function rockFace(opts: RockFaceOpts): { mesh: THREE.Group; obstacles: Obstacle[] } {
  const { x: X, facing: s, z0, z1, capDepth, niches } = opts;
  const seed = opts.seed ?? 1;
  const rock = new THREE.Color(opts.rock ?? 0x8d8174);
  const dark = new THREE.Color(opts.dark ?? 0x6f6458);
  const deep = new THREE.Color(0x3a2e24);
  const top = new THREE.Color(opts.top ?? 0xe9eef1);
  // deterministic little hash per grid point (faceted roughness) + soft lumps
  const hash = (a: number, b: number) => {
    const v = Math.sin(a * 127.1 + b * 311.7 + seed * 74.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const lumps = (y: number, z: number) =>
    0.45 * Math.sin(z * 0.55 + Math.sin(y * 0.6 + seed) * 2) * Math.sin(y * 0.8 + z * 0.21) + 0.22 * Math.sin(z * 1.9 + y * 1.4 + seed);
  const ends = (z: number) => Math.min(smooth(z0, z0 + 6, z), 1 - smooth(z1 - 6, z1, z));
  const H = (z: number) => 0.3 + (opts.height(z) - 0.3) * ends(z);
  /** How far into the rock the face is pushed at (y, z): 0 outside the niches, up to `depth` at the back. */
  const dig = (y: number, z: number): { d: number; k: number } => {
    let best = { d: 0, k: 0 };
    for (const n of niches) {
      const p = n.p ?? 2;
      const r = Math.pow(Math.pow(Math.abs(z - n.z) / n.hw, p) + Math.pow(Math.max(0, y) / n.h, p), 1 / p);
      const k = 1 - smooth(n.flat ?? 0.55, 1, r);
      if (k * n.depth > best.d) best = { d: k * n.depth, k };
    }
    return best;
  };

  const STEP = 0.32;
  const nz = Math.ceil((z1 - z0) / STEP) + 1;
  const maxH = Math.max(...Array.from({ length: nz }, (_, i) => H(z0 + i * STEP)));
  const ny = Math.ceil(maxH / STEP) + 1;

  // ---- the face: grid (i along z, j up); row j is at fraction j/(ny−1) of the local height
  const pos: number[] = [];
  const col: number[] = [];
  const c = new THREE.Color();
  const topRow: THREE.Vector3[] = [];
  for (let i = 0; i < nz; i++) {
    const z = z0 + i * STEP;
    const h = H(z);
    for (let j = 0; j < ny; j++) {
      const y = (j / (ny - 1)) * h;
      const { d, k } = dig(y, z);
      const rough = (hash(i, j) - 0.5) * 0.28 + lumps(y, z);
      // at the back of a niche the roughness only goes deeper (the painted wall stays in front of it)
      const off = k > 0.95 ? Math.abs(rough) * 0.6 : rough * (j === 0 ? 0.3 : 1);
      const x = X - s * (d + off);
      const zz = z + (j > 0 && j < ny - 1 && i > 0 && i < nz - 1 ? (hash(j, i) - 0.5) * 0.12 : 0);
      pos.push(x, y + (j > 0 && j < ny - 1 ? (hash(i + 7, j) - 0.5) * 0.1 : 0), zz);
      // strata + lumps for colour; darker the deeper inside a cave
      const band = 0.5 + 0.5 * Math.sin(y * 2.3 + z * 0.12 + lumps(z, y));
      c.copy(rock).lerp(dark, 0.25 + 0.5 * band * hash(i + 3, j + 5));
      c.lerp(deep, Math.min(1, d / 2.2) * 0.75);
      col.push(c.r, c.g, c.b);
      if (j === ny - 1) topRow.push(new THREE.Vector3(x, y, z));
    }
  }
  const idx: number[] = [];
  for (let i = 0; i < nz - 1; i++)
    for (let j = 0; j < ny - 1; j++) {
      const a = i * ny + j;
      const b = (i + 1) * ny + j;
      const cc = i * ny + j + 1;
      const dd = (i + 1) * ny + j + 1;
      // winding so the face looks towards `facing`
      if (s > 0) idx.push(a, cc, b, b, cc, dd);
      else idx.push(a, b, cc, b, dd, cc);
    }
  const faceGeo = new THREE.BufferGeometry();
  faceGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  faceGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  faceGeo.setIndex(idx);
  faceGeo.computeVertexNormals();

  // ---- the cap: from the top edge back into the rock, sloping down to the ground (a hill)
  const nb = Math.ceil(capDepth / 0.9) + 1;
  const cpos: number[] = [];
  const ccol: number[] = [];
  for (let i = 0; i < nz; i++) {
    const t0 = topRow[i];
    for (let k = 0; k < nb; k++) {
      const t = k / (nb - 1);
      const back = t * capDepth;
      const y = k === 0 ? t0.y : t0.y * Math.cos((t * Math.PI) / 2) + (k < nb - 1 ? (hash(i + 11, k) - 0.3) * 0.5 : -0.2);
      cpos.push(k === 0 ? t0.x : X - s * back, y, t0.z);
      c.copy(rock).lerp(dark, hash(i, k + 9) * 0.5).lerp(top, k === 0 ? 0.2 : 0.55 + hash(k, i) * 0.25);
      ccol.push(c.r, c.g, c.b);
    }
  }
  const cidx: number[] = [];
  for (let i = 0; i < nz - 1; i++)
    for (let k = 0; k < nb - 1; k++) {
      const a = i * nb + k;
      const b = (i + 1) * nb + k;
      const cc = i * nb + k + 1;
      const dd = (i + 1) * nb + k + 1;
      // normal up: (b−a) = +z, (cc−a) = −s·x → z × (−s·x) = −s·y
      if (s > 0) cidx.push(a, cc, b, b, cc, dd);
      else cidx.push(a, b, cc, b, dd, cc);
    }
  const capGeo = new THREE.BufferGeometry();
  capGeo.setAttribute('position', new THREE.Float32BufferAttribute(cpos, 3));
  capGeo.setAttribute('color', new THREE.Float32BufferAttribute(ccol, 3));
  capGeo.setIndex(cidx);
  capGeo.computeVertexNormals();

  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
  const face = new THREE.Mesh(faceGeo, m);
  const cap = new THREE.Mesh(capGeo, m);
  face.castShadow = face.receiveShadow = cap.castShadow = cap.receiveShadow = true;
  const mesh = new THREE.Group();
  mesh.add(face, cap);

  // ---- obstacles: per slice along z, from the wall at knee height back to where the hill is lower than 0.5 m
  const obstacles: Obstacle[] = [];
  const SL = 0.5;
  let run: { minZ: number; maxZ: number; near: number; far: number } | null = null;
  const flush = () => {
    if (!run) return;
    const a = X - s * run.near;
    const b = X - s * run.far;
    obstacles.push({ minX: Math.min(a, b), maxX: Math.max(a, b), minZ: run.minZ, maxZ: run.maxZ });
    run = null;
  };
  for (let z = z0; z < z1 - 1e-6; z += SL) {
    const zm = z + SL / 2;
    const h = H(zm);
    if (h < 0.5) {
      flush();
      continue;
    }
    // the wall: the shallowest dig between knee and head height (she must not walk into a sloping wall)
    let near = Infinity;
    for (const y of [0.3, 0.9, 1.5]) near = Math.min(near, dig(y, zm).d);
    near = Math.max(0, near - 0.35);
    const far = Math.max(near + 0.5, capDepth * (2 / Math.PI) * Math.acos(Math.min(1, 0.5 / h)));
    if (run && Math.abs(run.near - near) < 0.25 && Math.abs(run.far - far) < 1.5) {
      run.maxZ = z + SL;
      run.far = Math.max(run.far, far);
      run.near = Math.min(run.near, near);
    } else {
      flush();
      run = { minZ: z, maxZ: z + SL, near, far };
    }
  }
  flush();
  return { mesh, obstacles };
}
