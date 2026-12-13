import * as THREE from 'three';
import type { City } from './cities';
import { mat, rng } from './dino-models';
import { addNoSpawnZone, setNoSpawnZones, setPlayArea } from './spawn';
import { SPAWN, type Obstacle, type World } from './world';

/**
 * Season 2, level 5 — Grécia Antiga (há cerca de 2500 anos, docs/season2.md): Athens with the Acropolis (a rocky hill
 * reached on foot by a ramp through the Propylaea gate, the Parthenon on top with the great statue of Athena), the agora
 * (a stoa, Socrates, market stalls, a potter), an open-air theatre, the stadium of the Olympic Games, the long-jump pit
 * and the discus field. White houses with red-tiled roofs, olive trees and cypresses, dry hills all round.
 * This file builds the scenery; greeceplay.ts brings it to life.
 *
 * Layout (she arrives at SPAWN (7, 7) facing +X, the time machine right behind her):
 *   Acropolis NW (ramp down to the east) · agora N · discus field NE · long jump E · stadium SE · theatre SW.
 */

export const GRE_HALF = 60;
export const GRE_MACHINE = { x: SPAWN.x - 8, z: SPAWN.z } as const;
/** The Acropolis: a flat rocky top (x0..x1, z0..z1) at height h, with a ramp down to the east (+X) at z. */
export const ACRO = { x0: -50, x1: -16, z0: -46, z1: -16, h: 4.5 } as const;
export const RAMP = { top: -16, foot: -2, z: -31, half: 2.2 } as const;
/** The Parthenon on top of the Acropolis: stylobate footprint, floor height, column height. Entrance on the east. */
export const PARTH = { x0: -45, x1: -23, z0: -37, z1: -25, step: 0.45, colH: 5.2 } as const;
export const PARTH_FLOOR = ACRO.h + PARTH.step;
export const PARTH_Z = (PARTH.z0 + PARTH.z1) / 2;
/** Athena's statue (west end of the temple, facing east) and the lyre at her feet (the treasure, found by following its music). */
export const ATHENA = { x: PARTH.x0 + 3.6, z: PARTH_Z } as const;
export const LYRE = { x: ATHENA.x + 2.4, z: PARTH_Z } as const;
/** The Propylaea: the gate at the top of the ramp. */
export const GATE_X = -18.2;
/** The theatre: orchestra centre; the seats rise in a half ring towards +Z; the stage and the skene to −Z. */
export const THEATRE = { x: -28, z: 24, r0: 6.5, rows: 6, rowW: 1.4, rowH: 0.45 } as const;
export const STAGE = { z0: 17.5, z1: 20, h: 0.7, half: 8 } as const;
export const SKENE = { z0: 14.8, z1: 17.5, h: 4.4 } as const;
/** The stadium: a straight track along X between two stepped stone stands. */
export const STAD = { x0: 2, x1: 56, z: 33, half: 4, bank: 3, start: 6, finish: 50 } as const;
/** Long jump: run-up along +X, the white take-off board, the sand pit. */
export const JUMP = { z: 14, x0: 24, board: 38, pit1: 47, half: 1.5 } as const;
/** Discus: the throwing circle; the field goes towards −Z between flags. */
export const DISCUS = { x: 44, z: -6, r: 1.25, far: -40, half: 8 } as const;
/** The agora: the stoa (a long portico) on its north side; Socrates, stalls, a potter. */
export const STOA = { x0: 2, x1: 28, z0: -28, z1: -23.5 } as const;
export const SOCRATES = { x: 9, z: -14 } as const;
export const STALLS = { x: 21, z: -12 } as const;
export const POTTER = { x: 24, z: -1 } as const;
/**
 * Two courtyard houses north of the agora (Telmo 2026-12-13): rooms all round an open courtyard, entered from the south
 * (+Z) by a passage. House 0 has the well and a woman at her loom; house 1 the family altar, an olive tree, grandfather
 * and two children playing knucklebones. `s` = outer size, COURT_HALF = half the open courtyard.
 */
export const COURT_HOUSES = [
  { x: 5, z: -44, s: 14 },
  { x: 23, z: -44, s: 14 },
] as const;
export const COURT_HALF = 4.2;
export const HOUSE_H = 3.0;
/**
 * The bathhouse (balaneion, Telmo 2026-12-13): a walled yard, door in the east wall at z = door; inside, a round marble
 * floor with seven terracotta hip-baths in a ring, facing the middle (as in the round Greek baths). Open to the sky.
 */
export const BATHS = { x0: -46, x1: -30, z0: -10, z1: 6, door: -2, h: 3.2 } as const;
export const BATH_C = { x: -39.5, z: -2, r: 3.6 } as const;
/** The tubs' angles on the ring (the east one is left out: the way in from the door). */
export const BATH_TUBS = [1, 2, 3, 4, 5, 6, 7].map((k) => (k * Math.PI) / 4);
/** The basin on a pedestal by the door (louterion). */
export const LOUTERION = { x: BATHS.x1 - 2.2, z: BATHS.door - 2.6 } as const;
/** The creatures and the guide never go into the bathhouse (main.ts). */
export function greeceBlocked(x: number, z: number): boolean {
  return x > BATHS.x0 - 1 && x < BATHS.x1 + 1 && z > BATHS.z0 - 1 && z < BATHS.z1 + 1;
}

const KEEP_CLEAR: { x: number; z: number; r: number }[] = [
  { x: SPAWN.x, z: SPAWN.z, r: 10 },
  { x: GRE_MACHINE.x, z: GRE_MACHINE.z, r: 5 },
  { x: SOCRATES.x, z: SOCRATES.z, r: 7 },
  { x: STALLS.x, z: STALLS.z, r: 7 },
  { x: POTTER.x, z: POTTER.z, r: 6 },
  { x: (RAMP.top + RAMP.foot) / 2, z: RAMP.z, r: 9 },
  { x: RAMP.foot + 3, z: RAMP.z, r: 5 },
];
const inRect = (x: number, z: number, x0: number, x1: number, z0: number, z1: number, m = 0) => x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m;
const inTheatre = (x: number, z: number, m: number) => inRect(x, z, THEATRE.x - THEATRE.r0 - THEATRE.rows * THEATRE.rowW, THEATRE.x + THEATRE.r0 + THEATRE.rows * THEATRE.rowW, SKENE.z0, THEATRE.z + THEATRE.r0 + THEATRE.rows * THEATRE.rowW, m);
const clearOf = (x: number, z: number, extra = 0) =>
  KEEP_CLEAR.every((c) => Math.hypot(x - c.x, z - c.z) > c.r + extra) &&
  !inRect(x, z, ACRO.x0, ACRO.x1, ACRO.z0, ACRO.z1, 4 + extra) &&
  !inRect(x, z, RAMP.top, RAMP.foot, RAMP.z - RAMP.half, RAMP.z + RAMP.half, 3 + extra) &&
  !inTheatre(x, z, 3 + extra) &&
  !inRect(x, z, STAD.x0, STAD.x1, STAD.z - STAD.half - STAD.bank, STAD.z + STAD.half + STAD.bank, 2 + extra) &&
  !inRect(x, z, JUMP.x0 - 2, JUMP.pit1, JUMP.z - JUMP.half, JUMP.z + JUMP.half, 3 + extra) &&
  !inRect(x, z, DISCUS.x - DISCUS.half, DISCUS.x + DISCUS.half, DISCUS.far, DISCUS.z + 3, 2 + extra) &&
  !inRect(x, z, STOA.x0, STOA.x1, STOA.z0, STOA.z1, 2 + extra) &&
  !inRect(x, z, BATHS.x0, BATHS.x1, BATHS.z0, BATHS.z1, 2.5 + extra) &&
  COURT_HOUSES.every((h) => !inRect(x, z, h.x - h.s / 2, h.x + h.s / 2, h.z - h.s / 2, h.z + h.s / 2, 2.5 + extra));

/** Height of the ground she walks on: the Acropolis top, the ramp, the Parthenon's steps. */
export function greeceHeight(x: number, z: number): number {
  const A = ACRO;
  if (x >= A.x0 && x <= A.x1 && z >= A.z0 && z <= A.z1) {
    // the temple's platform: a step up of 0.45 m, eased over half a metre at its edge
    const inside = Math.min(x - PARTH.x0, PARTH.x1 - x, z - PARTH.z0, PARTH.z1 - z);
    return A.h + (inside > 0 ? PARTH.step * Math.min(1, inside / 0.5) : 0);
  }
  if (x > RAMP.top && x <= RAMP.foot && Math.abs(z - RAMP.z) <= RAMP.half + 0.05) return (A.h * (RAMP.foot - x)) / (RAMP.foot - RAMP.top);
  return 0;
}

function groundMesh(): THREE.Mesh {
  const g = new THREE.PlaneGeometry(520, 520, 130, 130);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const colors: number[] = [];
  const c = new THREE.Color();
  const r = rng(31);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const edge = Math.max(Math.abs(x), Math.abs(z));
    let y = 0;
    if (edge > GRE_HALF + 4) {
      // dry hills all round, with mountains further off
      const k = Math.min(1, (edge - GRE_HALF - 4) / 80);
      const a = Math.atan2(z, x);
      y = k * k * (16 + 7 * Math.sin(a * 5) + 4 * Math.sin(a * 11 + 2));
    }
    pos.setY(i, y);
    const g0 = 0.9 + r() * 0.18;
    // dry summer grass, paler dust where people walk
    c.setRGB(0.66 * g0, 0.66 * g0, 0.4 * g0);
    if (y > 2) c.lerp(new THREE.Color(0.5, 0.55, 0.36), Math.min(1, y / 14));
    if (y > 14) c.lerp(new THREE.Color(0.62, 0.6, 0.55), Math.min(1, (y - 14) / 8));
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
  m.receiveShadow = true;
  return m;
}

function greekSky(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(340, 32, 16);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vP;
      void main(){
        float h = clamp(vP.y, -0.2, 1.0);
        vec3 horizon = vec3(0.92, 0.95, 1.0);
        vec3 top = vec3(0.18, 0.48, 0.92);
        gl_FragColor = vec4(mix(horizon, top, smoothstep(0.0, 0.5, h)), 1.0);
      }`,
  });
  return new THREE.Mesh(geo, m);
}

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}
/** The Greek key (meander) band, white on blue or black on terracotta. */
export function meanderTex(bg = '#2f5fb3', fg = '#f5efe0'): THREE.CanvasTexture {
  return canvasTex(256, 32, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, 256, 32);
    g.strokeStyle = fg;
    g.lineWidth = 3;
    for (let x = 0; x < 256; x += 32) {
      g.beginPath();
      g.moveTo(x + 2, 28);
      g.lineTo(x + 2, 4);
      g.lineTo(x + 26, 4);
      g.lineTo(x + 26, 22);
      g.lineTo(x + 12, 22);
      g.lineTo(x + 12, 12);
      g.lineTo(x + 18, 12);
      g.moveTo(x + 2, 28);
      g.lineTo(x + 32, 28);
      g.stroke();
    }
  }, [1, 1]);
}

// ---------------------------------------------------------------- pieces
/** A fluted marble column (Doric): shaft, capital, abacus. Base at y = 0. */
function column(h: number, r: number, m: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.85, r, h - 0.35, 16), m);
  shaft.position.y = (h - 0.35) / 2;
  shaft.castShadow = true;
  g.add(shaft);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.15, r * 0.85, 0.2, 16), m);
  cap.position.y = h - 0.25;
  g.add(cap);
  const abacus = new THREE.Mesh(new THREE.BoxGeometry(r * 2.5, 0.15, r * 2.5), m);
  abacus.position.y = h - 0.075;
  g.add(abacus);
  return g;
}
/** An olive tree: a short gnarled trunk and a wide silvery-green crown. */
export function oliveTree(seed: number, s = 1): THREE.Group {
  const g = new THREE.Group();
  const r = rng(seed);
  const bark = mat(0x6b5a46);
  const leaf = mat(0x8a9a5b);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 1.6, 7), bark);
  trunk.position.y = 0.8;
  trunk.rotation.z = (r() - 0.5) * 0.4;
  g.add(trunk);
  for (let k = 0; k < 5; k++) {
    const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9 + r() * 0.5, 0), leaf);
    blob.position.set((r() - 0.5) * 1.8, 1.9 + r() * 0.8, (r() - 0.5) * 1.8);
    blob.scale.y = 0.7;
    blob.castShadow = true;
    g.add(blob);
  }
  g.scale.setScalar(s);
  return g;
}
function cypress(h: number): THREE.Group {
  const g = new THREE.Group();
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.8, 5), mat(0x5c4630));
  t.position.y = 0.4;
  g.add(t);
  const c = new THREE.Mesh(new THREE.ConeGeometry(0.75, h, 8), mat(0x2f5a2e));
  c.position.y = h / 2 + 0.5;
  c.scale.set(1, 1, 1);
  c.castShadow = true;
  g.add(c);
  return g;
}
/** A white house with a low red-tiled gable roof, a wooden door, a shuttered window and a stone plinth. */
function house(w: number, d: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const walls = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(0xf3eee2));
  walls.position.y = h / 2;
  walls.castShadow = walls.receiveShadow = true;
  g.add(walls);
  // low-pitched gable roof of terracotta tiles (Telmo 2026-12-13: the old one was upside down): a triangle across the
  // width, extruded along the depth, with a little overhang; ridge along the depth
  const ow = w / 2 + 0.35;
  const rise = Math.min(1.1, w * 0.22);
  const tri = new THREE.Shape();
  tri.moveTo(-ow, 0);
  tri.lineTo(ow, 0);
  tri.lineTo(0, rise);
  tri.lineTo(-ow, 0);
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: d + 0.6, bevelEnabled: false }), mat(0xb5532d));
  roof.position.set(0, h, -(d + 0.6) / 2);
  roof.castShadow = true;
  g.add(roof);
  // the gable ends (white, under the eaves)
  for (const zz of [-d / 2 - 0.01, d / 2 + 0.01]) {
    const gs = new THREE.Shape();
    gs.moveTo(-w / 2, 0);
    gs.lineTo(w / 2, 0);
    gs.lineTo(0, rise * (w / 2) / ow);
    gs.lineTo(-w / 2, 0);
    const gable = new THREE.Mesh(new THREE.ShapeGeometry(gs), mat(0xf3eee2, { side: THREE.DoubleSide }));
    gable.position.set(0, h, zz);
    g.add(gable);
  }
  // a wooden door and a small shuttered window (no glass in ancient Greece)
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.8, 0.06), mat(0x6b4a2b));
  door.position.set(-w / 6, 0.9, d / 2 + 0.02);
  g.add(door);
  const win = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.4, 0.06), mat(0x5c3d24));
  win.position.set(w / 4, h * 0.7, d / 2 + 0.02);
  g.add(win);
  // a plinth of stone at the foot of the walls
  const base = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.35, d + 0.1), mat(0xb9ad97));
  base.position.y = 0.17;
  g.add(base);
  return g;
}
/** An amphora (two-handled jar). */
export function amphora(c = 0xc2652a): THREE.Group {
  const g = new THREE.Group();
  const m = mat(c);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), m);
  body.scale.set(1, 1.5, 1);
  body.position.y = 0.38;
  g.add(body);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.25, 8), m);
  neck.position.y = 0.8;
  g.add(neck);
  for (const s of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, 4, 8, Math.PI), m);
    h.position.set(s * 0.12, 0.76, 0);
    h.rotation.z = s * -Math.PI / 2;
    g.add(h);
  }
  const foot = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.15, 8), m);
  foot.rotation.x = Math.PI;
  foot.position.y = 0.04;
  g.add(foot);
  return g;
}

// ---------------------------------------------------------------- the Acropolis and the Parthenon
function buildAcropolis(scene: THREE.Scene, obstacles: Obstacle[]): void {
  const A = ACRO;
  const rock = mat(0xb4a48a);
  const rockDark = mat(0x9c8b72);
  const r = rng(17);
  // the hill: a rocky block with sloping, lumpy sides
  const w = A.x1 - A.x0;
  const d = A.z1 - A.z0;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.12, A.h, 4, 3), rock);
  body.rotation.y = Math.PI / 4;
  body.scale.set(w / Math.SQRT2, 1, d / Math.SQRT2);
  body.position.set((A.x0 + A.x1) / 2, A.h / 2 - 0.01, (A.z0 + A.z1) / 2);
  body.castShadow = body.receiveShadow = true;
  scene.add(body);
  // boulders round the foot (not on the ramp)
  for (let i = 0; i < 46; i++) {
    const side = Math.floor(r() * 4);
    const t = r();
    let x = A.x0 + t * w;
    let z = A.z0 + t * d;
    if (side === 0) z = A.z0 - 1.2;
    else if (side === 1) z = A.z1 + 1.2;
    else if (side === 2) x = A.x0 - 1.2;
    else x = A.x1 + 1.2;
    if (side === 3 && Math.abs(z - RAMP.z) < RAMP.half + 2.5) continue;
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(0.7 + r() * 1.2, 0), r() < 0.5 ? rock : rockDark);
    b.position.set(x, 0.4 + r() * 0.8, z);
    b.rotation.set(r() * 3, r() * 3, r() * 3);
    scene.add(b);
  }
  // the flat top: pale paving and dry grass
  const top = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.2, d - 0.2), mat(0xd8ccb0));
  top.rotation.x = -Math.PI / 2;
  top.position.set((A.x0 + A.x1) / 2, A.h + 0.01, (A.z0 + A.z1) / 2);
  top.receiveShadow = true;
  scene.add(top);
  // the ramp up (stone, with low walls)
  const len = RAMP.foot - RAMP.top;
  const slope = Math.atan2(A.h, len);
  const rampGeo = new THREE.BoxGeometry(Math.hypot(len, A.h), 0.4, RAMP.half * 2);
  const ramp = new THREE.Mesh(rampGeo, mat(0xcfc2a5));
  ramp.position.set((RAMP.top + RAMP.foot) / 2, A.h / 2 - 0.2, RAMP.z);
  ramp.rotation.z = -slope;
  ramp.receiveShadow = true;
  scene.add(ramp);
  // the solid under the ramp (a wedge of rock)
  const wedgeShape = new THREE.Shape();
  wedgeShape.moveTo(0, 0);
  wedgeShape.lineTo(len, 0);
  wedgeShape.lineTo(0, A.h - 0.05);
  wedgeShape.lineTo(0, 0);
  const wedge = new THREE.Mesh(new THREE.ExtrudeGeometry(wedgeShape, { depth: RAMP.half * 2, bevelEnabled: false }), rockDark);
  wedge.position.set(RAMP.top, 0, RAMP.z - RAMP.half);
  scene.add(wedge);
  for (const s of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(len, A.h), 0.6, 0.35), mat(0xbcae90));
    wall.position.set((RAMP.top + RAMP.foot) / 2, A.h / 2 + 0.25, RAMP.z + s * (RAMP.half + 0.17));
    wall.rotation.z = -slope;
    scene.add(wall);
  }
  // obstacles: the edge of the hill (she can't fall off nor walk into the cliff), open where the ramp arrives
  const B = 0.7;
  const O = 1.6;
  obstacles.push(
    { minX: A.x0 - O, maxX: A.x0 + B, minZ: A.z0 - O, maxZ: A.z1 + O },
    { minX: A.x0 - O, maxX: A.x1 + O, minZ: A.z0 - O, maxZ: A.z0 + B },
    { minX: A.x0 - O, maxX: A.x1 + O, minZ: A.z1 - B, maxZ: A.z1 + O },
    { minX: A.x1 - B, maxX: A.x1 + O, minZ: A.z0 - O, maxZ: RAMP.z - RAMP.half },
    { minX: A.x1 - B, maxX: A.x1 + O, minZ: RAMP.z + RAMP.half, maxZ: A.z1 + O },
    // the ramp's walls (from the ground they also stop her walking under it)
    { minX: RAMP.top, maxX: RAMP.foot, minZ: RAMP.z - RAMP.half - 0.4, maxZ: RAMP.z - RAMP.half },
    { minX: RAMP.top, maxX: RAMP.foot, minZ: RAMP.z + RAMP.half, maxZ: RAMP.z + RAMP.half + 0.4 },
  );
  addNoSpawnZone({ minX: A.x0 - 3, maxX: RAMP.foot + 2, minZ: A.z0 - 3, maxZ: A.z1 + 3 });

  // the Propylaea: a gate of columns and a lintel at the top of the ramp
  const marble = mat(0xf1ece0);
  for (const z of [-35.4, -33.4, -28.6, -26.6]) {
    const c = column(4.2, 0.36, marble);
    c.position.set(GATE_X, A.h, z);
    scene.add(c);
    obstacles.push({ minX: GATE_X - 0.45, maxX: GATE_X + 0.45, minZ: z - 0.45, maxZ: z + 0.45 });
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.7, 10), marble);
  lintel.position.set(GATE_X, A.h + 4.55, RAMP.z);
  lintel.castShadow = true;
  scene.add(lintel);
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 5.3, 1.3, 3, 1), marble);
  ped.rotation.set(0, 0, 0);
  ped.scale.set(1, 1, 0.12);
  ped.rotation.y = Math.PI / 2;
  ped.position.set(GATE_X, A.h + 5.55, RAMP.z);
  scene.add(ped);
}

function buildParthenon(scene: THREE.Scene, obstacles: Obstacle[]): THREE.Group {
  const P = PARTH;
  const g = new THREE.Group();
  scene.add(g);
  const marble = mat(0xf1ece0);
  const marbleDark = mat(0xe2d9c6);
  const base = ACRO.h;
  const w = P.x1 - P.x0;
  const d = P.z1 - P.z0;
  const cx = (P.x0 + P.x1) / 2;
  const cz = PARTH_Z;
  // the stylobate: three steps
  for (let k = 0; k < 3; k++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2 - k * 0.6, P.step / 3, d + 1.2 - k * 0.6), k % 2 ? marbleDark : marble);
    s.position.set(cx, base + (P.step / 3) * (k + 0.5), cz);
    s.receiveShadow = true;
    g.add(s);
  }
  const floor = PARTH_FLOOR;
  // the peristyle: 9 columns on the long sides, 6 on the fronts
  const colAt: [number, number][] = [];
  for (let i = 0; i < 9; i++) for (const z of [P.z0 + 0.6, P.z1 - 0.6]) colAt.push([P.x0 + 0.6 + (i * (w - 1.2)) / 8, z]);
  // six on each front (an even number, like the real one: the middle is a way in)
  for (let i = 1; i < 5; i++) for (const x of [P.x0 + 0.6, P.x1 - 0.6]) colAt.push([x, P.z0 + 0.6 + (i * (d - 1.2)) / 5]);
  for (const [x, z] of colAt) {
    const c = column(P.colH, 0.42, marble);
    c.position.set(x, floor, z);
    g.add(c);
    obstacles.push({ minX: x - 0.48, maxX: x + 0.48, minZ: z - 0.48, maxZ: z + 0.48 });
  }
  // the entablature with a painted frieze (blue and red, like the real one once was)
  const top = floor + P.colH;
  const arch = new THREE.Mesh(new THREE.BoxGeometry(w, 0.6, d), marble);
  arch.position.set(cx, top + 0.3, cz);
  arch.castShadow = true;
  g.add(arch);
  const friezeM = new THREE.MeshStandardMaterial({ map: meanderTex('#2f5fb3', '#f5efe0'), roughness: 0.9 });
  friezeM.map!.repeat.set(8, 1);
  friezeM.map!.wrapS = THREE.RepeatWrapping;
  const frieze = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.45, d + 0.04), [friezeM, friezeM, marble, marble, friezeM, friezeM]);
  frieze.position.set(cx, top + 0.82, cz);
  g.add(frieze);
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.2, d + 0.5), marbleDark);
  cornice.position.set(cx, top + 1.15, cz);
  g.add(cornice);
  // the roof: two slopes of red tiles, the pediments at the ends
  const roofH = 2.0;
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-(d + 0.5) / 2, 0);
  roofShape.lineTo((d + 0.5) / 2, 0);
  roofShape.lineTo(0, roofH);
  roofShape.lineTo(-(d + 0.5) / 2, 0);
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(roofShape, { depth: w + 0.5, bevelEnabled: false }), mat(0xb5532d));
  roof.rotation.y = Math.PI / 2;
  roof.position.set(P.x0 - 0.25, top + 1.25, cz);
  roof.castShadow = true;
  g.add(roof);
  for (const x of [P.x0 - 0.27, P.x1 + 0.27]) {
    const pedShape = new THREE.Shape();
    pedShape.moveTo(-(d + 0.3) / 2, 0);
    pedShape.lineTo((d + 0.3) / 2, 0);
    pedShape.lineTo(0, roofH - 0.1);
    pedShape.lineTo(-(d + 0.3) / 2, 0);
    const ped = new THREE.Mesh(new THREE.ShapeGeometry(pedShape), new THREE.MeshStandardMaterial({ color: 0xe8e1d0, side: THREE.DoubleSide }));
    ped.rotation.y = Math.PI / 2;
    ped.position.set(x, top + 1.25, cz);
    g.add(ped);
    // a blue background with little figures in the pediment (painted statues)
    const inner = new THREE.Mesh(new THREE.ShapeGeometry(pedShape), new THREE.MeshStandardMaterial({ color: 0x3f6fb8, side: THREE.DoubleSide }));
    inner.scale.set(0.8, 0.7, 1);
    inner.rotation.y = Math.PI / 2;
    inner.position.set(x + (x < cx ? -0.02 : 0.02), top + 1.32, cz);
    g.add(inner);
  }
  // the ceiling under the roof (seen from inside), painted blue with gold stars
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.4, d - 0.4), new THREE.MeshStandardMaterial({ color: 0x4a6fb5, emissive: 0x1c2f5c, roughness: 1, side: THREE.DoubleSide }));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(cx, top - 0.01, cz);
  g.add(ceil);
  // the inner columns round Athena (two rows), short of the statue
  for (let i = 0; i < 4; i++)
    for (const z of [cz - 2.6, cz + 2.6]) {
      const x = P.x0 + 3.2 + i * 2.6;
      const c = column(P.colH, 0.3, marbleDark);
      c.position.set(x, floor, z);
      g.add(c);
      obstacles.push({ minX: x - 0.36, maxX: x + 0.36, minZ: z - 0.36, maxZ: z + 0.36 });
    }
  // Athena: a tall statue of gold and ivory with a helmet, a shield and a spear, on a plinth, facing east
  const A = new THREE.Group();
  A.position.set(ATHENA.x, floor, ATHENA.z);
  A.rotation.y = -Math.PI / 2; // her front (+Z in the group) towards +X
  g.add(A);
  const gold = mat(0xf2c94c, { metalness: 0.55, roughness: 0.3 });
  const ivory = mat(0xf3e6cc);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.7, 2.0), marbleDark);
  plinth.position.y = 0.35;
  A.add(plinth);
  const dress = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.95, 2.6, 14), gold);
  dress.position.y = 0.7 + 1.3;
  A.add(dress);
  for (let k = 0; k < 7; k++) {
    const fold = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.4, 0.08), mat(0xd9ad3a, { metalness: 0.5, roughness: 0.35 }));
    const a = -0.9 + k * 0.3;
    fold.position.set(Math.sin(a) * 0.78, 1.95, Math.cos(a) * 0.78);
    fold.rotation.y = a;
    fold.rotation.x = -0.12;
    A.add(fold);
  }
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 1.0, 12), gold);
  chest.position.y = 3.8;
  A.add(chest);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), ivory);
  head.position.y = 4.65;
  A.add(head);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), gold);
  helmet.position.y = 4.72;
  A.add(helmet);
  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.9), mat(0xb03a2e));
  crest.position.set(0, 5.2, -0.05);
  A.add(crest);
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 1.2, 8), ivory);
    arm.position.set(s * 0.62, 3.6, 0.15);
    arm.rotation.z = s * 0.25;
    A.add(arm);
  }
  // the spear (upright, in her left hand) and the round shield resting at her side
  const spear = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 5.4, 6), gold);
  spear.position.set(0.95, 3.4, 0.2);
  A.add(spear);
  const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.12, 20), gold);
  shield.rotation.z = Math.PI / 2;
  shield.rotation.y = 0.3;
  shield.position.set(1.05, 1.55, 0.1);
  A.add(shield);
  // the little Nike (Victory) on her right hand
  const nike = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 8), gold);
  nike.position.set(-0.85, 3.35, 0.55);
  A.add(nike);
  obstacles.push({ minX: ATHENA.x - 1.1, maxX: ATHENA.x + 1.0, minZ: ATHENA.z - 1.4, maxZ: ATHENA.z + 1.4 });
  return g;
}

// ---------------------------------------------------------------- the theatre
/** One row of stone seats: a half ring (towards +Z) between r0 and r1, standing h high. */
function seatRow(r0: number, r1: number, h: number, m: THREE.Material): THREE.Mesh {
  const s = new THREE.Shape();
  s.absarc(0, 0, r1, 0, Math.PI, false);
  s.lineTo(-r0, 0);
  s.absarc(0, 0, r0, Math.PI, 0, true);
  s.lineTo(r1, 0);
  const geo = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 28 });
  // the shape lies in XY (arc towards +Y); extrude along +Z: turn it so the arc goes to +Z and the height is +Y
  geo.rotateX(Math.PI / 2);
  geo.translate(0, h, 0);
  const mesh = new THREE.Mesh(geo, m);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
function buildTheatre(scene: THREE.Scene, obstacles: Obstacle[]): THREE.Group {
  const T = THEATRE;
  const g = new THREE.Group();
  g.position.set(T.x, 0, T.z);
  scene.add(g);
  const stone = mat(0xd8ccb0);
  const stoneDark = mat(0xc4b796);
  for (let k = 0; k < T.rows; k++) {
    const r0 = T.r0 + k * T.rowW;
    const row = seatRow(r0, r0 + T.rowW, (k + 1) * T.rowH, k % 2 ? stoneDark : stone);
    g.add(row);
  }
  // the stairs that split the seats into wedges (darker lines)
  for (const a of [Math.PI * 0.25, Math.PI * 0.5, Math.PI * 0.75]) {
    for (let k = 0; k < T.rows; k++) {
      const r = T.r0 + (k + 0.5) * T.rowW;
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.04, T.rowW), mat(0xa89a7a));
      st.position.set(Math.cos(a) * r, (k + 1) * T.rowH + 0.02, Math.sin(a) * r);
      st.rotation.y = -a + Math.PI / 2;
      g.add(st);
    }
  }
  // the orchestra: a round floor of beaten earth with a stone rim
  const orch = new THREE.Mesh(new THREE.CircleGeometry(T.r0 - 0.4, 32), mat(0xc9b58c));
  orch.rotation.x = -Math.PI / 2;
  orch.position.y = 0.02;
  g.add(orch);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(T.r0 - 0.4, 0.1, 4, 40), stoneDark);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.05;
  g.add(rim);
  const altar = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 0.8, 10), stone);
  altar.position.set(0, 0.4, 1.5);
  g.add(altar);
  // the stage (a low platform) and the skene behind it: a building with three doors and columns
  const stage = new THREE.Mesh(new THREE.BoxGeometry(STAGE.half * 2, STAGE.h, STAGE.z1 - STAGE.z0), mat(0xb08a5c));
  stage.position.set(0, STAGE.h / 2, (STAGE.z0 + STAGE.z1) / 2 - T.z);
  stage.receiveShadow = true;
  g.add(stage);
  const skene = new THREE.Mesh(new THREE.BoxGeometry(STAGE.half * 2 + 1, SKENE.h, SKENE.z1 - SKENE.z0), mat(0xe6dcc5));
  skene.position.set(0, SKENE.h / 2, (SKENE.z0 + SKENE.z1) / 2 - T.z);
  skene.castShadow = true;
  g.add(skene);
  const roofS = new THREE.Mesh(new THREE.BoxGeometry(STAGE.half * 2 + 1.6, 0.3, SKENE.z1 - SKENE.z0 + 0.6), mat(0xb5532d));
  roofS.position.set(0, SKENE.h + 0.15, (SKENE.z0 + SKENE.z1) / 2 - T.z);
  g.add(roofS);
  for (const x of [-4.5, 0, 4.5]) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(x === 0 ? 1.6 : 1.1, 2.4, 0.06), mat(0x5c3d24));
    door.position.set(x, STAGE.h + 1.2, SKENE.z1 - T.z + 0.03);
    g.add(door);
  }
  for (const x of [-7, -2.4, 2.4, 7]) {
    const c = column(SKENE.h - STAGE.h, 0.22, stone);
    c.position.set(x, STAGE.h, SKENE.z1 - T.z + 0.35);
    g.add(c);
  }
  const painted = new THREE.Mesh(new THREE.BoxGeometry(STAGE.half * 2 + 1.02, 0.35, 0.05), new THREE.MeshStandardMaterial({ map: meanderTex('#b03a2e', '#f5efe0'), roughness: 0.9 }));
  (painted.material as THREE.MeshStandardMaterial).map!.repeat.set(6, 1);
  (painted.material as THREE.MeshStandardMaterial).map!.wrapS = THREE.RepeatWrapping;
  painted.position.set(0, SKENE.h - 0.4, SKENE.z1 - T.z + 0.04);
  g.add(painted);
  // obstacles: the seats (merged z-rows of 1 m), the stage and the skene
  const R1 = T.r0 + T.rows * T.rowW;
  for (let dz = 0; dz < R1; dz += 1) {
    const zm = dz + 0.5;
    const xo = Math.sqrt(Math.max(0, R1 * R1 - zm * zm));
    const xi = zm < T.r0 ? Math.sqrt(T.r0 * T.r0 - zm * zm) : 0;
    if (xo <= 0) continue;
    if (xi > 0) {
      obstacles.push({ minX: T.x - xo, maxX: T.x - xi + 0.2, minZ: T.z + dz, maxZ: T.z + dz + 1, height: 2.5 });
      obstacles.push({ minX: T.x + xi - 0.2, maxX: T.x + xo, minZ: T.z + dz, maxZ: T.z + dz + 1, height: 2.5 });
    } else obstacles.push({ minX: T.x - xo, maxX: T.x + xo, minZ: T.z + dz, maxZ: T.z + dz + 1, height: 2.5 });
  }
  obstacles.push(
    { minX: T.x - STAGE.half, maxX: T.x + STAGE.half, minZ: STAGE.z0, maxZ: STAGE.z1, height: STAGE.h },
    { minX: T.x - STAGE.half - 0.5, maxX: T.x + STAGE.half + 0.5, minZ: SKENE.z0, maxZ: SKENE.z1 },
    { minX: T.x - 0.45, maxX: T.x + 0.45, minZ: T.z + 1.05, maxZ: T.z + 1.95 }, // the little altar
  );
  addNoSpawnZone({ minX: T.x - R1 - 1, maxX: T.x + R1 + 1, minZ: SKENE.z0 - 1, maxZ: T.z + R1 + 1 });
  return g;
}

// ---------------------------------------------------------------- the stadium, the jump, the discus field
function buildStadium(scene: THREE.Scene, obstacles: Obstacle[]): void {
  const S = STAD;
  // orange like a tartan track (Telmo 2026-12-13), with a green start zone behind the line in her lane
  const track = new THREE.Mesh(new THREE.PlaneGeometry(S.x1 - S.x0, S.half * 2), mat(0xd9622b, { roughness: 0.95 }));
  track.rotation.x = -Math.PI / 2;
  track.position.set((S.x0 + S.x1) / 2, 0.02, S.z);
  track.receiveShadow = true;
  scene.add(track);
  const raceZone = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.04, 1.8), mat(0x40c057, { emissive: 0x1b5e20, emissiveIntensity: 0.25 }));
  raceZone.position.set(S.start - 1.25, 0.03, S.z);
  scene.add(raceZone);
  // the stands where people watch: three steps of pale stone each side (Telmo 2026-12-13: not green — it looked like grass)
  const standA = mat(0xe6dfcf);
  const standB = mat(0xcdc3ae);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const dep = S.bank / 3;
      const hk = 0.45 * (k + 1);
      const step = new THREE.Mesh(new THREE.BoxGeometry(S.x1 - S.x0, hk, dep), k % 2 ? standB : standA);
      step.position.set((S.x0 + S.x1) / 2, hk / 2, S.z + s * (S.half + dep * (k + 0.5)));
      step.castShadow = step.receiveShadow = true;
      scene.add(step);
    }
    obstacles.push({ minX: S.x0, maxX: S.x1, minZ: S.z + s * S.half + (s < 0 ? -S.bank : 0), maxZ: S.z + s * S.half + (s > 0 ? S.bank : 0), height: 1.4 });
  }
  // the stone start and finish lines (with grooves for the toes) and their posts
  for (const x of [S.start, S.finish]) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, S.half * 2), mat(0xf1ece0));
    line.position.set(x, 0.04, S.z);
    scene.add(line);
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.6, 6), mat(0xf1ece0));
      post.position.set(x, 0.8, S.z + s * (S.half - 0.2));
      scene.add(post);
    }
  }
  // a ribbon across the finish (red)
  const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, S.half * 2 - 0.4), mat(0xd6336c));
  ribbon.position.set(S.finish, 1.5, S.z);
  scene.add(ribbon);
  addNoSpawnZone({ minX: S.x0 - 1, maxX: S.x1 + 1, minZ: S.z - S.half - S.bank - 1, maxZ: S.z + S.half + S.bank + 1 });

  // the long jump: a run-up track, the white board, the sand pit, the mark to beat (a peg with a red ribbon)
  const J = JUMP;
  // orange like a tartan track (Telmo 2026-12-13: the beige run-up looked like the sand)
  const run = new THREE.Mesh(new THREE.PlaneGeometry(J.board - J.x0, J.half * 2), mat(0xd9622b, { roughness: 0.95 }));
  run.rotation.x = -Math.PI / 2;
  run.position.set((J.x0 + J.board) / 2, 0.02, J.z);
  scene.add(run);
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.05, J.half * 2), mat(0xffffff));
  board.position.set(J.board, 0.04, J.z);
  board.name = 'jumpBoard';
  scene.add(board);
  // the sand pit: pale sand with a very gentle relief (little dunes, a few cm)
  const pitGeo = new THREE.PlaneGeometry(J.pit1 - J.board - 0.3, J.half * 2 + 0.6, 24, 8);
  const pp = pitGeo.attributes.position;
  for (let i = 0; i < pp.count; i++) {
    const px = pp.getX(i), py = pp.getY(i);
    const edge = Math.abs(px) > (J.pit1 - J.board - 0.3) / 2 - 0.05 || Math.abs(py) > J.half + 0.25;
    pp.setZ(i, edge ? 0 : 0.035 * Math.sin(px * 1.7 + py * 0.9) + 0.025 * Math.sin(px * 3.1 - py * 2.3) + 0.03);
  }
  pitGeo.computeVertexNormals();
  const pit = new THREE.Mesh(pitGeo, new THREE.MeshStandardMaterial({ color: 0xf0ddb0, roughness: 1, flatShading: true }));
  pit.rotation.x = -Math.PI / 2;
  pit.position.set((J.board + 0.3 + J.pit1) / 2, 0.03, J.z);
  pit.receiveShadow = true;
  scene.add(pit);
  // the green start zone: stand here and the run-up starts (Telmo 2026-12-13)
  const startZone = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.04, J.half * 2), mat(0x40c057, { emissive: 0x1b5e20, emissiveIntensity: 0.25 }));
  startZone.position.set(J.x0 - 1.4, 0.03, J.z);
  scene.add(startZone);
  const startStone = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, J.half * 2), mat(0xf1ece0));
  startStone.position.set(J.x0, 0.04, J.z);
  scene.add(startStone);
  addNoSpawnZone({ minX: J.x0 - 2, maxX: J.pit1 + 1, minZ: J.z - J.half - 1.5, maxZ: J.z + J.half + 1.5 });

  // the discus: a stone circle and a field between two lines of little flags
  const D = DISCUS;
  const circle = new THREE.Mesh(new THREE.RingGeometry(D.r - 0.12, D.r, 28), mat(0xf1ece0, { side: THREE.DoubleSide }));
  circle.rotation.x = -Math.PI / 2;
  circle.position.set(D.x, 0.04, D.z);
  scene.add(circle);
  const pad = new THREE.Mesh(new THREE.CircleGeometry(D.r - 0.12, 28), mat(0xc9b58c));
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(D.x, 0.03, D.z);
  scene.add(pad);
  addNoSpawnZone({ minX: D.x - 3, maxX: D.x + 3, minZ: D.z - 3, maxZ: D.z + 3 });
}

/** The stoa: a long portico with a back wall, a tiled roof and a row of columns facing the agora (+Z). */
function buildStoa(scene: THREE.Scene, obstacles: Obstacle[]): void {
  const S = STOA;
  const marble = mat(0xf1ece0);
  const w = S.x1 - S.x0;
  const cx = (S.x0 + S.x1) / 2;
  const back = new THREE.Mesh(new THREE.BoxGeometry(w, 4.4, 0.5), mat(0xe9e0cc));
  back.position.set(cx, 2.2, S.z0 + 0.25);
  back.castShadow = true;
  scene.add(back);
  for (let i = 0; i <= 10; i++) {
    const x = S.x0 + 0.5 + (i * (w - 1)) / 10;
    const c = column(4.0, 0.3, marble);
    c.position.set(x, 0, S.z1 - 0.4);
    scene.add(c);
    obstacles.push({ minX: x - 0.36, maxX: x + 0.36, minZ: S.z1 - 0.76, maxZ: S.z1 - 0.04 });
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.5, S.z1 - S.z0 + 0.4), marble);
  beam.position.set(cx, 4.25, (S.z0 + S.z1) / 2);
  beam.castShadow = true;
  scene.add(beam);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.25, S.z1 - S.z0 + 1.2), mat(0xb5532d));
  roof.position.set(cx, 4.65, (S.z0 + S.z1) / 2);
  roof.rotation.x = -0.12;
  scene.add(roof);
  obstacles.push({ minX: S.x0, maxX: S.x1, minZ: S.z0, maxZ: S.z0 + 0.6 });
  for (const x of [S.x0 + 0.1, S.x1 - 0.1]) obstacles.push({ minX: x - 0.3, maxX: x + 0.3, minZ: S.z0, maxZ: S.z1 });
  // amphorae along the back wall
  for (let i = 0; i < 6; i++) {
    const a = amphora(i % 2 ? 0xc2652a : 0x8a4f2a);
    a.position.set(S.x0 + 2 + i * 4.2, 0, S.z0 + 1.1);
    scene.add(a);
  }
  addNoSpawnZone({ minX: S.x0 - 1, maxX: S.x1 + 1, minZ: S.z0 - 1, maxZ: S.z1 + 1 });
}

// ---------------------------------------------------------------- the courtyard houses
/**
 * A Greek house built round an open courtyard: four wings of rooms (white walls, a red-tiled roof sloping down towards
 * the courtyard), a passage in from the south, dark doorways to the rooms, a porch of three columns on the north side.
 * The walls are obstacles with a height, so the camera can look in over them.
 */
function buildCourtHouse(scene: THREE.Scene, obstacles: Obstacle[], hx: number, hz: number, s: number, variant: number): void {
  const H = HOUSE_H;
  const c = COURT_HALF;
  const o = s / 2;
  const white = mat(0xf3eee2);
  const tile = mat(0xb5532d);
  const wing = (x0: number, x1: number, z0: number, z1: number, tiltX: number, tiltZ: number) => {
    const w = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, H, z1 - z0), white);
    w.position.set((x0 + x1) / 2, H / 2, (z0 + z1) / 2);
    w.castShadow = w.receiveShadow = true;
    scene.add(w);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 + 0.5, 0.14, z1 - z0 + 0.5), tile);
    roof.position.set((x0 + x1) / 2, H + 0.3, (z0 + z1) / 2);
    roof.rotation.set(tiltX, 0, tiltZ);
    roof.castShadow = true;
    scene.add(roof);
    obstacles.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, height: H + 0.4 });
  };
  const gap = 0.85; // half the entrance passage
  const tilt = 0.2;
  wing(hx - o, hx + o, hz - o, hz - c, -tilt, 0); // north wing (the courtyard is to its +Z: roof slopes down that way)
  wing(hx - o, hx - gap, hz + c, hz + o, tilt, 0); // south wing, west of the passage
  wing(hx + gap, hx + o, hz + c, hz + o, tilt, 0); // south wing, east of the passage
  wing(hx - o, hx - c, hz - c, hz + c, 0, -tilt); // west wing
  wing(hx + c, hx + o, hz - c, hz + c, 0, tilt); // east wing
  // the passage: a tiled roof over it, the street door standing open against its wall
  const lid = new THREE.Mesh(new THREE.BoxGeometry(gap * 2 + 0.4, 0.14, o - c + 0.5), tile);
  lid.position.set(hx, H + 0.3, hz + (o + c) / 2);
  lid.rotation.x = tilt;
  scene.add(lid);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.0, 1.1), mat(0x6b4a2b));
  door.position.set(hx - gap + 0.05, 1.0, hz + o - 0.7);
  scene.add(door);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(gap * 2, 0.04, o - c), mat(0xc9bfa8));
  sill.position.set(hx, 0.02, hz + (o + c) / 2);
  scene.add(sill);
  // a stone plinth all round the outside
  for (const [x0, x1, z0, z1] of [
    [hx - o - 0.05, hx + o + 0.05, hz - o - 0.05, hz - o + 0.3],
    [hx - o - 0.05, hx - gap, hz + o - 0.3, hz + o + 0.05],
    [hx + gap, hx + o + 0.05, hz + o - 0.3, hz + o + 0.05],
    [hx - o - 0.05, hx - o + 0.3, hz - o, hz + o],
    [hx + o - 0.3, hx + o + 0.05, hz - o, hz + o],
  ] as const) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.35, z1 - z0), mat(0xb9ad97));
    p.position.set((x0 + x1) / 2, 0.17, (z0 + z1) / 2);
    scene.add(p);
  }
  // small shuttered windows high on the outside walls (no glass in ancient Greece)
  for (const [x, z, ry] of [
    [hx - o / 2, hz + o + 0.02, 0],
    [hx + o / 2, hz + o + 0.02, 0],
    [hx - o - 0.02, hz, Math.PI / 2],
    [hx + o + 0.02, hz, Math.PI / 2],
  ] as const) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 0.05), mat(0x5c3d24));
    win.position.set(x, H * 0.72, z);
    win.rotation.y = ry;
    scene.add(win);
  }
  // the courtyard floor: packed earth with a border of flat stones
  const yard = new THREE.Mesh(new THREE.PlaneGeometry(c * 2, c * 2), mat(0xd8c9a3));
  yard.rotation.x = -Math.PI / 2;
  yard.position.set(hx, 0.02, hz);
  yard.receiveShadow = true;
  scene.add(yard);
  // dark doorways into the rooms (on the courtyard side of each wing)
  const dark = mat(0x3a2a1c);
  const doorway = (x: number, z: number, ry: number) => {
    const d = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 2.0), dark);
    d.position.set(x, 1.0, z);
    d.rotation.y = ry;
    scene.add(d);
  };
  doorway(hx - 1.6, hz - c - 0.01 + 0.02, 0);
  doorway(hx + 1.6, hz - c - 0.01 + 0.02, 0);
  doorway(hx - c + 0.02, hz - 0.8, Math.PI / 2);
  doorway(hx + c - 0.02, hz + 0.8, -Math.PI / 2);
  // a meander band round the courtyard, under the eaves
  for (const [x, z, w, ry] of [
    [hx, hz - c + 0.015, c * 2, 0],
    [hx - c + 0.015, hz, c * 2, Math.PI / 2],
    [hx + c - 0.015, hz, c * 2, -Math.PI / 2],
    [hx - (c + gap) / 2, hz + c - 0.015, c - gap, Math.PI],
    [hx + (c + gap) / 2, hz + c - 0.015, c - gap, Math.PI],
  ] as const) {
    const t = meanderTex();
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.set(w / 1.6, 1);
    const band = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.22), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }));
    band.position.set(x, H - 0.3, z);
    band.rotation.y = ry;
    scene.add(band);
  }
  // the porch: three columns in front of the north wing, a beam and a little tiled roof
  const marble = mat(0xf1ece0);
  for (const dx of [-2.2, 0, 2.2]) {
    const col = column(H - 0.2, 0.16, marble);
    col.position.set(hx + dx, 0, hz - c + 1.3);
    scene.add(col);
    obstacles.push({ minX: hx + dx - 0.22, maxX: hx + dx + 0.22, minZ: hz - c + 1.08, maxZ: hz - c + 1.52, height: H });
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.2, 0.3), marble);
  beam.position.set(hx, H - 0.1, hz - c + 1.3);
  scene.add(beam);
  const porch = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.1, 1.6), tile);
  porch.position.set(hx, H + 0.02, hz - c + 0.75);
  porch.rotation.x = 0.12;
  scene.add(porch);
  // the household things (the people and the moving bits are in greeceplay.ts)
  if (variant === 0) {
    // the well: a round stone wellhead with a wooden frame
    const wx = hx + 1.4;
    const wz = hz + 0.9;
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.75, 14, 1, true), mat(0xbdb29c, { side: THREE.DoubleSide }));
    head.position.set(wx, 0.375, wz);
    scene.add(head);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.07, 6, 16), mat(0xa89c86));
    rim.rotation.x = Math.PI / 2;
    rim.position.set(wx, 0.75, wz);
    scene.add(rim);
    const deep = new THREE.Mesh(new THREE.CircleGeometry(0.5, 14), mat(0x1c2733));
    deep.rotation.x = -Math.PI / 2;
    deep.position.set(wx, 0.3, wz);
    scene.add(deep);
    for (const sx of [-0.6, 0.6]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.7, 0.1), mat(0x6b4a2b));
      post.position.set(wx + sx, 0.85, wz);
      scene.add(post);
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 6), mat(0x6b4a2b));
    bar.rotation.z = Math.PI / 2;
    bar.position.set(wx, 1.6, wz);
    scene.add(bar);
    obstacles.push({ minX: wx - 0.65, maxX: wx + 0.65, minZ: wz - 0.65, maxZ: wz + 0.65, height: 0.8 });
    // water jars by the wall
    for (let k = 0; k < 3; k++) {
      const a = amphora(k % 2 ? 0xc2652a : 0x8a4f2a);
      a.position.set(hx + c - 0.5, 0, hz - 1.6 + k * 0.65);
      scene.add(a);
    }
    obstacles.push({ minX: hx + c - 0.8, maxX: hx + c, minZ: hz - 1.9, maxZ: hz + 0.0, height: 0.9 });
  } else {
    // the family altar (Zeus of the courtyard): a small stone block with a garland and a little flame
    const ax = hx - 1.3;
    const az = hz + 1.0;
    const alt = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.85, 0.7), mat(0xe9e2d0));
    alt.position.set(ax, 0.425, az);
    scene.add(alt);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.12, 0.85), mat(0xd9cfb8));
    top.position.set(ax, 0.9, az);
    scene.add(top);
    const garland = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 5, 12, Math.PI), mat(0x5f8a3a));
    garland.position.set(ax, 0.72, az + 0.36);
    garland.rotation.z = Math.PI;
    scene.add(garland);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.28, 6), new THREE.MeshBasicMaterial({ color: 0xffa23a }));
    flame.position.set(ax, 1.1, az);
    flame.name = 'altarFlame';
    scene.add(flame);
    obstacles.push({ minX: ax - 0.55, maxX: ax + 0.55, minZ: az - 0.45, maxZ: az + 0.45, height: 1.0 });
    // an olive tree in the corner of the courtyard
    const t = oliveTree(91, 0.75);
    t.position.set(hx + c - 1.0, 0, hz + c - 1.0);
    scene.add(t);
    obstacles.push({ minX: hx + c - 1.35, maxX: hx + c - 0.65, minZ: hz + c - 1.35, maxZ: hz + c - 0.65, height: 1.5 });
    // a bench under the porch
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.42, 0.45), mat(0x8a6a44));
    bench.position.set(hx + 1.1, 0.21, hz - c + 0.5);
    scene.add(bench);
  }
  addNoSpawnZone({ minX: hx - o - 1, maxX: hx + o + 1, minZ: hz - o - 1, maxZ: hz + o + 2 });
}

// ---------------------------------------------------------------- the bathhouse
/** A terracotta hip-bath: a round tub with a high back (on the outside of the ring), warm water inside. Back towards −Z. */
function hipBath(): THREE.Group {
  const g = new THREE.Group();
  const clay = mat(0xc2652a, { side: THREE.DoubleSide });
  const tub = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.5, 0.5, 16, 1, true), clay);
  tub.position.y = 0.25;
  g.add(tub);
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.5, 16), clay);
  bottom.rotation.x = -Math.PI / 2;
  bottom.position.y = 0.03;
  g.add(bottom);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.045, 5, 18), mat(0xa9541f));
  lip.rotation.x = Math.PI / 2;
  lip.position.y = 0.5;
  g.add(lip);
  // the high back
  const back = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.55, 12, 1, true, Math.PI / 2 + 0.6, Math.PI - 1.2), clay);
  back.position.y = 0.75;
  g.add(back);
  // a black band painted round it
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.585, 0.56, 0.06, 16, 1, true), mat(0x2a1d16, { side: THREE.DoubleSide }));
  band.position.y = 0.34;
  g.add(band);
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.52, 16), new THREE.MeshStandardMaterial({ color: 0x8fd3d6, roughness: 0.15, transparent: true, opacity: 0.88 }));
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.42;
  g.add(water);
  return g;
}
function buildBaths(scene: THREE.Scene, obstacles: Obstacle[]): void {
  const B = BATHS;
  const wallM = mat(0xf3eee2);
  const t = 0.6;
  const seg = (x0: number, x1: number, z0: number, z1: number) => {
    const w = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, B.h, z1 - z0), wallM);
    w.position.set((x0 + x1) / 2, B.h / 2, (z0 + z1) / 2);
    w.castShadow = w.receiveShadow = true;
    scene.add(w);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 + 0.2, 0.22, z1 - z0 + 0.2), mat(0xb5532d));
    cap.position.set((x0 + x1) / 2, B.h + 0.11, (z0 + z1) / 2);
    scene.add(cap);
    obstacles.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, height: B.h + 0.2 });
  };
  seg(B.x0, B.x1, B.z0, B.z0 + t);
  seg(B.x0, B.x1, B.z1 - t, B.z1);
  seg(B.x0, B.x0 + t, B.z0, B.z1);
  seg(B.x1 - t, B.x1, B.z0, B.door - 1.4);
  seg(B.x1 - t, B.x1, B.door + 1.4, B.z1);
  // a blue meander band round the outside, and the doorway with two columns and a lintel
  for (const [x, z, w, ry] of [
    [(B.x0 + B.x1) / 2, B.z1 + 0.01, B.x1 - B.x0, 0],
    [(B.x0 + B.x1) / 2, B.z0 - 0.01, B.x1 - B.x0, Math.PI],
    [B.x0 - 0.01, (B.z0 + B.z1) / 2, B.z1 - B.z0, -Math.PI / 2],
    [B.x1 + 0.01, (B.z0 + B.door - 1.4) / 2, B.door - 1.4 - B.z0, Math.PI / 2],
    [B.x1 + 0.01, (B.door + 1.4 + B.z1) / 2, B.z1 - B.door - 1.4, Math.PI / 2],
  ] as const) {
    const tx = meanderTex();
    tx.wrapS = THREE.RepeatWrapping;
    tx.repeat.set(w / 1.6, 1);
    const band = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.3), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.9 }));
    band.position.set(x, B.h - 0.45, z);
    band.rotation.y = ry;
    scene.add(band);
  }
  const marble = mat(0xf1ece0);
  for (const z of [B.door - 1.5, B.door + 1.5]) {
    const c = column(B.h + 0.4, 0.22, marble);
    c.position.set(B.x1 + 0.35, 0, z);
    scene.add(c);
    obstacles.push({ minX: B.x1 + 0.08, maxX: B.x1 + 0.62, minZ: z - 0.27, maxZ: z + 0.27, height: B.h + 0.4 });
  }
  const lint = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 3.8), marble);
  lint.position.set(B.x1 + 0.2, B.h + 0.62, B.door);
  scene.add(lint);
  const ped = new THREE.Shape();
  ped.moveTo(-2.0, 0);
  ped.lineTo(2.0, 0);
  ped.lineTo(0, 0.7);
  ped.lineTo(-2.0, 0);
  const pediment = new THREE.Mesh(new THREE.ExtrudeGeometry(ped, { depth: 0.6, bevelEnabled: false }), marble);
  pediment.rotation.y = Math.PI / 2;
  pediment.position.set(B.x1 - 0.1, B.h + 0.87, B.door);
  scene.add(pediment);
  // the floor: pale stone; the round room's floor a ring of red and white pebble mosaic
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(B.x1 - B.x0 - 1.2, B.z1 - B.z0 - 1.2), mat(0xe6dccb));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set((B.x0 + B.x1) / 2, 0.02, (B.z0 + B.z1) / 2);
  floor.receiveShadow = true;
  scene.add(floor);
  const C = BATH_C;
  const mosaic = canvasTex(256, 256, (g) => {
    g.fillStyle = '#efe7d6';
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#b5532d';
    g.lineWidth = 10;
    g.beginPath();
    g.arc(128, 128, 118, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 4;
    g.strokeStyle = '#2f5fb3';
    for (let k = 0; k < 16; k++) {
      // waves round the edge
      const a = (k / 16) * Math.PI * 2;
      g.beginPath();
      g.arc(128 + Math.cos(a) * 96, 128 + Math.sin(a) * 96, 9, a, a + Math.PI);
      g.stroke();
    }
    g.fillStyle = '#2f5fb3';
    for (let k = 0; k < 3; k++) {
      // three fish in the middle
      const a = (k / 3) * Math.PI * 2;
      g.save();
      g.translate(128 + Math.cos(a) * 34, 128 + Math.sin(a) * 34);
      g.rotate(a + Math.PI / 2);
      g.beginPath();
      g.ellipse(0, 0, 16, 7, 0, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.moveTo(-14, 0);
      g.lineTo(-24, -8);
      g.lineTo(-24, 8);
      g.fill();
      g.restore();
    }
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(C.r + 0.9, 40), new THREE.MeshStandardMaterial({ map: mosaic, roughness: 0.8 }));
  disc.rotation.x = -Math.PI / 2;
  disc.position.set(C.x, 0.03, C.z);
  disc.receiveShadow = true;
  scene.add(disc);
  // the hip-baths in a ring, backs to the outside, facing the middle
  for (const a of BATH_TUBS) {
    const x = C.x + Math.cos(a) * C.r;
    const z = C.z + Math.sin(a) * C.r;
    const tb = hipBath();
    tb.position.set(x, 0, z);
    tb.rotation.y = Math.atan2(-(C.x - x), -(C.z - z)) + Math.PI; // back (−Z of the model) away from the middle
    scene.add(tb);
    obstacles.push({ minX: x - 0.6, maxX: x + 0.6, minZ: z - 0.6, maxZ: z + 0.6, height: 1.0 });
  }
  // the basin on a pedestal by the door (they washed their hands and faces here)
  const L = LOUTERION;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 0.85, 10), marble);
  stem.position.set(L.x, 0.425, L.z);
  scene.add(stem);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.3, 0.22, 18), marble);
  bowl.position.set(L.x, 0.95, L.z);
  scene.add(bowl);
  const bw = new THREE.Mesh(new THREE.CircleGeometry(0.54, 18), new THREE.MeshStandardMaterial({ color: 0x8fd3d6, roughness: 0.15 }));
  bw.rotation.x = -Math.PI / 2;
  bw.position.set(L.x, 1.05, L.z);
  scene.add(bw);
  obstacles.push({ minX: L.x - 0.6, maxX: L.x + 0.6, minZ: L.z - 0.6, maxZ: L.z + 0.6, height: 1.1 });
  // a bench along the south wall, with towels and oil flasks
  const bench = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.42, 0.5), mat(0xe2d9c6));
  bench.position.set(B.x1 - 4.2, 0.21, B.z1 - 0.95);
  scene.add(bench);
  obstacles.push({ minX: B.x1 - 6.2, maxX: B.x1 - 2.2, minZ: B.z1 - 1.2, maxZ: B.z1 - 0.6, height: 0.45 });
  for (let k = 0; k < 3; k++) {
    const towel = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.4), mat([0xf5f1e6, 0xc9d6e8, 0xe8c9c9][k]));
    towel.position.set(B.x1 - 5.6 + k * 1.3, 0.46, B.z1 - 0.95);
    scene.add(towel);
  }
  addNoSpawnZone({ minX: B.x0 - 1, maxX: B.x1 + 2.5, minZ: B.z0 - 1, maxZ: B.z1 + 1 });
}

export interface GreeceWorld extends World {
  /** The theatre's group (greeceplay.ts puts the actors and the audience in it). */
  theatre: THREE.Group;
}

export function createGreeceWorld(scene: THREE.Scene, city: City): GreeceWorld {
  scene.background = new THREE.Color(city.sky);
  scene.fog = new THREE.Fog(0xe9f0f5, 80, 320);
  scene.add(greekSky());
  const hemi = new THREE.HemisphereLight(0xf4f8ff, 0x7a7350, 1.5);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff6e0, 2.4);
  sun.position.set(40, 75, 30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -(GRE_HALF + 15);
  sc.right = GRE_HALF + 15;
  sc.top = GRE_HALF + 15;
  sc.bottom = -(GRE_HALF + 15);
  sc.near = 1;
  sc.far = 230;
  scene.add(sun);

  const ground = groundMesh();
  ground.name = 'ground';
  scene.add(ground);

  const obstacles: Obstacle[] = [];
  setNoSpawnZones([]);
  setPlayArea(GRE_HALF);
  const e = GRE_HALF;
  obstacles.push({ minX: -e - 20, maxX: -e, minZ: -e - 20, maxZ: e + 20 });
  obstacles.push({ minX: e, maxX: e + 20, minZ: -e - 20, maxZ: e + 20 });
  obstacles.push({ minX: -e - 20, maxX: e + 20, minZ: -e - 20, maxZ: -e });
  obstacles.push({ minX: -e - 20, maxX: e + 20, minZ: e, maxZ: e + 20 });

  buildAcropolis(scene, obstacles);
  buildParthenon(scene, obstacles);
  const theatre = buildTheatre(scene, obstacles);
  buildStadium(scene, obstacles);
  buildStoa(scene, obstacles);
  COURT_HOUSES.forEach((h, i) => buildCourtHouse(scene, obstacles, h.x, h.z, h.s, i));
  buildBaths(scene, obstacles);
  // the far sea to the south-west, beyond the hills (a glimpse of blue)
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(400, 120), mat(0x2f7fc1, { roughness: 0.2 }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(-60, 3.5, 230);
  scene.add(sea);

  // --- the town: white houses with red roofs; olive trees and cypresses
  const r = rng(47);
  const placed: { x: number; z: number; w: number; d: number }[] = [];
  for (let i = 0, n = 0; i < 1200 && n < 18; i++) {
    const x = (r() * 2 - 1) * (GRE_HALF - 7);
    const z = (r() * 2 - 1) * (GRE_HALF - 7);
    const w = 4 + Math.floor(r() * 3) * 1.2;
    const d = 4 + Math.floor(r() * 2) * 1.2;
    if (!clearOf(x, z, Math.max(w, d) / 2 + 1.5)) continue;
    if (placed.some((p) => Math.abs(p.x - x) < (p.w + w) / 2 + 3 && Math.abs(p.z - z) < (p.d + d) / 2 + 3)) continue;
    const h = 2.8 + r() * 1.0;
    const g = house(w, d, h);
    g.position.set(x, 0, z);
    g.rotation.y = Math.floor(r() * 4) * (Math.PI / 2);
    scene.add(g);
    const sw = g.rotation.y % Math.PI === 0 ? w : d;
    const sd = g.rotation.y % Math.PI === 0 ? d : w;
    obstacles.push({ minX: x - sw / 2, maxX: x + sw / 2, minZ: z - sd / 2, maxZ: z + sd / 2 });
    addNoSpawnZone({ minX: x - sw / 2 - 1, maxX: x + sw / 2 + 1, minZ: z - sd / 2 - 1, maxZ: z + sd / 2 + 1 });
    placed.push({ x, z, w: sw, d: sd });
    n++;
  }
  for (let i = 0, n = 0; i < 1200 && n < 44; i++) {
    const x = (r() * 2 - 1) * (GRE_HALF + 30);
    const z = (r() * 2 - 1) * (GRE_HALF + 30);
    const inside = Math.max(Math.abs(x), Math.abs(z)) < GRE_HALF;
    if (inside) {
      if (!clearOf(x, z, 1.5)) continue;
      if (placed.some((p) => Math.abs(p.x - x) < p.w / 2 + 2.5 && Math.abs(p.z - z) < p.d / 2 + 2.5)) continue;
      obstacles.push({ minX: x - 0.4, maxX: x + 0.4, minZ: z - 0.4, maxZ: z + 0.4 });
      placed.push({ x, z, w: 1.5, d: 1.5 });
    }
    const t = n % 4 === 3 ? cypress(5 + r() * 3) : oliveTree(i + 5, 0.9 + r() * 0.4);
    t.position.set(x, inside ? 0 : greeceHillY(x, z), z);
    scene.add(t);
    n++;
  }
  // a few cypresses lining the ramp's foot
  for (const z of [RAMP.z - 4.5, RAMP.z + 4.5]) {
    const c = cypress(6);
    c.position.set(RAMP.foot + 1.5, 0, z);
    scene.add(c);
    obstacles.push({ minX: RAMP.foot + 1.1, maxX: RAMP.foot + 1.9, minZ: z - 0.4, maxZ: z + 0.4 });
  }

  return {
    ground,
    hemi,
    sun,
    obstacles,
    interactables: [],
    buildings: new Set(),
    clearArea() {},
    update() {},
    theatre,
    heightAt: greeceHeight,
  };
}

/** The ground's height out in the hills (trees outside the play area stand on it). */
function greeceHillY(x: number, z: number): number {
  const edge = Math.max(Math.abs(x), Math.abs(z));
  if (edge <= GRE_HALF + 4) return 0;
  const k = Math.min(1, (edge - GRE_HALF - 4) / 80);
  const a = Math.atan2(z, x);
  return k * k * (16 + 7 * Math.sin(a * 5) + 4 * Math.sin(a * 11 + 2));
}
