import * as THREE from 'three';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { audioContext, tone } from './audio';
import { SCORES, TICKS, type Score } from './casadamusica-score';
import type { GameCtx } from './gamectx';
import {
  bells,
  frame,
  paving,
  Painter,
  pickEdgePlot,
  pickPlot,
  plotGuards,
  plotRoot,
  sayEvery,
  xz,
  type CityKit,
  type Plot,
} from './landmarks-kit';
import { gemMesh } from './places';
import { addNoSpawnZone, setGroundHeight } from './spawn';
import { onRoad, type Interactable, type Obstacle, type World } from './world';

/**
 * Porto — mais dois ex-líbris além da Torre dos Clérigos (Telmo, 2026-12-07). Construídos depois dos Clérigos.
 *
 *  - Ponte D. Luís I sobre o rio Douro: um troço de rio numa borda do mapa (pickEdgePlot), com a margem de Gaia do lado
 *    de lá (cais alto, armazéns de vinho com telhados de telha, o monte com casinhas e o mosteiro redondo lá em cima).
 *    Arco de ferro único (duas nervuras em treliça), tabuleiro de cima no topo do arco (com um metro amarelo que vai e
 *    vem), tabuleiro de baixo pendurado a meio, pilares de granito nas pontas. Atravessa-se a pé pelo tabuleiro de baixo:
 *    rampa no lado do Porto, cais de Gaia ao nível do tabuleiro (world.heightAt). O rio não se pisa. Chegar ao meio da
 *    ponte = um barco rabelo passa por baixo e buzina + narradora. Joia num pedestal no cais de Gaia.
 *  - Igreja do Carmo: fachada barroca de granito, porta, torre sineira e a parede lateral coberta de azulejos azuis e
 *    brancos (textura em canvas). Chegar à porta = sinos + narradora. Joia ao lado dos degraus.
 *
 * Sem UI; uma malha (cores por vértice) por monumento; partes animadas à parte.
 */

const GRANITE = 0xcfc8ba;
const GRANITE_D = 0xa79f90;
const IRON = 0x4f5359;
const IRON_D = 0x3d4146;

/* ------------------------------------------------------------------ helpers */

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
/** A straight beam (box of section t × t) from a to b, added to the painter. */
function beam(p: Painter, color: number, a: THREE.Vector3, b: THREE.Vector3, t = 0.22): void {
  const d = _b.copy(b).sub(a);
  const len = d.length();
  if (len < 0.01) return;
  const mid = _a.copy(a).addScaledVector(d, 0.5);
  const yaw = Math.atan2(d.x, d.z);
  const pitch = -Math.atan2(d.y, Math.hypot(d.x, d.z));
  p.add(new THREE.BoxGeometry(t, t, len), color, mid.x, mid.y, mid.z, yaw, pitch);
}
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** A ship's horn: two long low blasts. */
function horn(): void {
  for (const s of [0, 1.15]) {
    tone(98, s, 0.95, 'sawtooth', 0.045);
    tone(147, s, 0.95, 'sawtooth', 0.03);
    tone(196, s, 0.9, 'triangle', 0.03);
  }
}

/** A barco rabelo (local +X = bow): long low hull, high steering platform at the stern, wine barrels, mast + sail. */
function rabelo(mast: number, sail: boolean): THREE.Mesh {
  const p = new Painter();
  const WOOD = 0x6b4426;
  const WOOD_D = 0x4a2e19;
  p.box(WOOD, 6.4, 0.7, 1.9, 0, 0.35, 0);
  p.box(WOOD_D, 6.5, 0.12, 2.0, 0, 0.72, 0); // gunwale
  p.box(WOOD, 1.6, 0.6, 1.3, 3.6, 0.55, 0, 0, 0, 0.35); // raised bow
  p.box(WOOD, 1.4, 1.5, 1.9, -2.6, 0.95, 0); // stern platform (where the helmsman stands)
  p.box(WOOD_D, 1.5, 0.1, 2.0, -2.6, 1.72, 0);
  p.box(WOOD_D, 4.2, 0.1, 0.12, -4.6, 1.9, 0, 0, 0, -0.18); // the long steering oar (espadela)
  p.box(WOOD_D, 0.7, 0.08, 0.5, -6.6, 1.5, 0, 0, 0, -0.18);
  // barrels of wine lying on the deck
  for (const [x, z] of [
    [-1.1, -0.45],
    [-1.1, 0.45],
    [0.1, -0.45],
    [0.1, 0.45],
    [1.3, 0],
  ] as const) {
    p.add(new THREE.CylinderGeometry(0.36, 0.36, 0.85, 10), 0x8a5a34, x, 1.1, z, 0, 0, Math.PI / 2);
    p.add(new THREE.CylinderGeometry(0.375, 0.375, 0.08, 10), 0x2f2f2f, x - 0.28, 1.1, z, 0, 0, Math.PI / 2);
    p.add(new THREE.CylinderGeometry(0.375, 0.375, 0.08, 10), 0x2f2f2f, x + 0.28, 1.1, z, 0, 0, Math.PI / 2);
  }
  if (mast > 0) {
    p.cyl(WOOD_D, 0.07, 0.09, mast, 0.6, 0.7 + mast / 2, 0, 6);
    if (sail) {
      const sh = mast * 0.62;
      p.box(0xf3ead6, 0.05, sh, Math.min(2.6, mast * 0.55), 0.68, 0.7 + mast - sh / 2 - 0.15, 0);
      p.box(0xb23a2e, 0.06, 0.22, Math.min(2.6, mast * 0.55), 0.69, 0.7 + mast - sh * 0.55, 0); // red band
      p.box(WOOD_D, 0.08, 0.08, Math.min(2.8, mast * 0.6), 0.66, 0.7 + mast - 0.1, 0); // yard
    } else {
      p.box(0xe9dfc8, 0.25, 0.25, 2.4, 0.66, 0.7 + mast - 0.25, 0); // sail furled on the yard
    }
  }
  return p.mesh();
}

/* ------------------------------------------------------------------ Ponte D. Luís I */

const PO_HW = 28;
const PO_HD = 20;
const DY = 3; // lower deck height
const DW = 2.4; // lower deck half width (the walking corridor)
const RIV0 = -18; // Gaia quay wall (local z)
const RIV1 = 6; // Porto quay edge
const ABUT1 = 8; // end of the Porto abutment / top of the ramp
const RAMP1 = 18; // foot of the ramp
const QUAY0 = -27; // back of the walkable Gaia quay (cellars behind)
const CELL0 = -34; // back of the cellars (hill behind)
const ZC = -6; // arch centre
const SH = 11.6; // arch half span
const APEX = 13; // extrados at the crown
const UY = 13.7; // top of the upper deck
const UZ0 = -46; // the upper deck enters the Gaia hill here
const UZ1 = 8.6; // …and ends on the Porto pylons
const BLUFF = 6; // rocky bluffs closing the river at both ends (width)
const BOAT_Z = -6;
const BOAT_X = PO_HW - BLUFF - 3.5;

const archTop = (u: number) => 0.6 + (APEX - 0.6) * (1 - u * u);
const archBot = (u: number) => archTop(u) - (0.6 + 1.4 * (1 - u * u));
/** The two ribs lean in a little towards the crown. */
const ribX = (y: number) => 3.7 - 0.8 * Math.min(1, Math.max(0, y / APEX));

/** Gaia hill profile (local z → height). */
function hillY(z: number): number {
  const pts: [number, number][] = [
    [-34, DY + 1],
    [-40, 9],
    [-47, 14.5],
    [-63, 18],
  ];
  if (z >= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    if (z >= pts[i][0]) {
      const k = (z - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]);
      return pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k;
    }
  }
  return pts[pts.length - 1][1];
}

/** Flowing ripples for the Douro (scrolled every frame). */
function rippleTex(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#2f617f';
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 70; i++) {
    const x = Math.random() * 128;
    const y = Math.random() * 128;
    g.strokeStyle = Math.random() < 0.5 ? 'rgba(170,210,230,0.35)' : 'rgba(30,70,95,0.5)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + 8, y - 3, x + 16 + Math.random() * 10, y);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function buildBridge(scene: THREE.Scene, obstacles: Obstacle[], plot: Plot, ctx: GameCtx, kit: CityKit, world: World, rng: () => number) {
  const root = plotRoot(scene, plot);
  const F = frame(plot, obstacles);
  const QX = PO_HW - BLUFF; // the Gaia quay / river run between the bluffs (|x| < QX)
  paving(root, PO_HW * 2 - 2 * BLUFF, PO_HD - RIV1, 0xbdb5a6, (RIV1 + PO_HD) / 2);

  // —— the river (scrolling ripples)
  const tex = rippleTex();
  tex.repeat.set((QX * 2 + 4) / 9, (RIV1 - RIV0 + 2) / 9);
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(QX * 2 + 4, RIV1 - RIV0 + 1),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.25, metalness: 0.15 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, 0.06, (RIV0 + RIV1) / 2 - 0.5);
  water.receiveShadow = true;
  root.add(water);

  const p = new Painter();
  // —— Porto side: granite abutment, the ramp down to the quay with its parapets, the river parapet, bollards
  p.box(GRANITE, DW * 2, DY, ABUT1 - RIV1, 0, DY / 2, (RIV1 + ABUT1) / 2);
  const rampPts: [number, number][] = [
    [ABUT1, 0],
    [RAMP1, 0],
    [ABUT1, DY],
  ];
  const ramp = new THREE.Mesh(
    (() => {
      const shape = new THREE.Shape(rampPts.map(([z, y]) => new THREE.Vector2(z, y)));
      const g = new THREE.ExtrudeGeometry(shape, { depth: DW * 2, bevelEnabled: false });
      g.rotateY(-Math.PI / 2);
      g.translate(DW, 0, 0);
      return g;
    })(),
    new THREE.MeshStandardMaterial({ color: 0xb7afa1, roughness: 1, flatShading: true }),
  );
  ramp.receiveShadow = true;
  root.add(ramp);
  for (let z = ABUT1 + 0.5; z < RAMP1; z += 0.9) p.box(0x9e978a, DW * 2, 0.04, 0.12, 0, DY * ((RAMP1 - z) / (RAMP1 - ABUT1)) + 0.02, z, 0, Math.atan2(DY, RAMP1 - ABUT1)); // cobble lines
  for (const s of [-1, 1]) {
    const wall = new THREE.Shape(
      ([
        [RIV1, 0],
        [RAMP1, 0],
        [RAMP1, 0.9],
        [ABUT1, DY + 0.9],
        [RIV1, DY + 0.9],
      ] as [number, number][]).map(([z, y]) => new THREE.Vector2(z, y)),
    );
    const g = new THREE.ExtrudeGeometry(wall, { depth: 0.5, bevelEnabled: false });
    g.rotateY(-Math.PI / 2);
    g.translate(s * (DW + 0.25) + 0.25, 0, 0);
    p.add(g, GRANITE_D, 0, 0, 0);
    // river parapet on the Porto quay
    p.box(GRANITE, QX - DW - 2.5, 0.8, 0.5, s * (DW + 2.5 + (QX - DW - 2.5) / 2), 0.4, RIV1 - 0.25);
    for (let x = DW + 4; x < QX - 1; x += 4) p.cyl(0x3b3b3b, 0.18, 0.22, 0.7, s * x, 0.35, RIV1 + 0.6, 8);
  }

  // —— Gaia side: the quay (stone wall up to the deck level, paved top), cellars with tile roofs, barrels
  p.box(0x9d9483, QX * 2, DY, RIV0 - CELL0, 0, DY / 2, (RIV0 + CELL0) / 2);
  p.box(0x6f675b, QX * 2, 0.5, 0.1, 0, 0.35, RIV0 + 0.02); // dark water line
  p.box(0xc2bba9, QX * 2, 0.05, RIV0 - QUAY0, 0, DY + 0.02, (RIV0 + QUAY0) / 2);
  for (let x = -QX + 2; x < QX; x += 5) if (Math.abs(x) > DW + 3) p.cyl(0x3b3b3b, 0.16, 0.2, 0.6, x, DY + 0.3, RIV0 - 0.6, 8);
  const cellarCols = [0xf1ece1, 0xe9c98f, 0xf1ece1, 0xdcb27a];
  let ci = 0;
  for (const s of [-1, 1]) {
    const x0 = 4.8;
    const x1 = QX - 0.5;
    const n = 3;
    const w = (x1 - x0) / n;
    for (let i = 0; i < n; i++) {
      const cx = s * (x0 + w * (i + 0.5));
      const h = 3.6 + (i % 2) * 0.8;
      const col = cellarCols[ci++ % cellarCols.length];
      p.box(col, w - 0.2, h, QUAY0 - CELL0, cx, DY + h / 2, (QUAY0 + CELL0) / 2);
      p.gable(0xb5532f, w + 0.1, QUAY0 - CELL0 + 0.6, 1.8, cx, DY + h, (QUAY0 + CELL0) / 2);
      // big arched doors facing the river, little windows
      for (const dx of [-w / 4, w / 4]) {
        p.box(0x4a3424, 1.5, 2.2, 0.1, cx + dx, DY + 1.1, QUAY0 + 0.05);
        p.cyl(0x4a3424, 0.75, 0.75, 0.1, cx + dx, DY + 2.2, QUAY0 + 0.05, 10, 0, Math.PI / 2);
        p.box(0x3b4a57, 0.6, 0.5, 0.1, cx + dx, DY + h - 0.7, QUAY0 + 0.05);
      }
    }
    // barrels stacked outside the cellars
    for (const bx of [9, 15]) {
      for (const [dx, dy] of [
        [-0.45, 0.38],
        [0.45, 0.38],
        [0, 1.05],
      ] as const) {
        p.add(new THREE.CylinderGeometry(0.36, 0.36, 0.85, 10), 0x8a5a34, s * bx + dx, DY + dy, QUAY0 + 0.9, Math.PI / 2, 0, Math.PI / 2);
      }
    }
  }
  // the lane between the cellars up to the hill foot
  p.box(0xc2bba9, 9.4, 0.05, QUAY0 - CELL0 + 2, 0, DY + 0.02, (QUAY0 + CELL0) / 2 - 1);

  // —— the hill of Gaia behind: green slope, little houses, the round monastery on top
  const hillPts: [number, number][] = [
    [-34, 0],
    [-34, DY + 1],
    [-40, 9],
    [-47, 14.5],
    [-63, 18],
    [-63, 0],
  ];
  p.add(
    (() => {
      const shape = new THREE.Shape(hillPts.map(([z, y]) => new THREE.Vector2(z, y)));
      const g = new THREE.ExtrudeGeometry(shape, { depth: PO_HW * 2, bevelEnabled: false });
      g.rotateY(-Math.PI / 2);
      g.translate(PO_HW, 0, 0);
      return g;
    })(),
    0x6f9a4a,
    0,
    0,
    0,
  );
  const houseCols = [0xf4e1c1, 0xf6d6d6, 0xd8e7f3, 0xfff1b8, 0xe9e4da, 0xf2c79b];
  for (let i = 0; i < 26; i++) {
    const x = -PO_HW + 3 + rng() * (PO_HW * 2 - 6);
    if (Math.abs(x) < 6 || (x < -7 && x > -18 && i % 2 === 0)) continue;
    const z = -36 - rng() * 22;
    const y = hillY(z);
    const w = 2.4 + rng() * 1.6;
    const h = 2.4 + rng() * 2;
    p.box(houseCols[i % houseCols.length], w, h + 2, 2.6, x, y + h / 2 - 1, z, (rng() - 0.5) * 0.2);
    p.gable(0xb5532f, w + 0.3, 3, 1.1, x, y + h, z);
    p.box(0x3b4a57, 0.5, 0.6, 0.05, x - w / 4, y + h - 0.9, z + 1.32);
    p.box(0x3b4a57, 0.5, 0.6, 0.05, x + w / 4, y + h - 0.9, z + 1.32);
  }
  for (let i = 0; i < 14; i++) {
    const x = -PO_HW + 2 + rng() * (PO_HW * 2 - 4);
    if (Math.abs(x) < 5) continue;
    const z = -35 - rng() * 26;
    const y = hillY(z);
    p.ball(0x3f7d3a, 1.2 + rng() * 0.6, x, y + 1.4, z, 1.1, 1);
  }
  // the round monastery church on the hilltop (domed, white) + its cloister block
  const MX = -12;
  const MZ = -54;
  const my = hillY(MZ);
  p.cyl(0xf1ece1, 3.6, 3.6, 5, MX, my + 2.5, MZ, 16);
  p.cyl(GRANITE_D, 3.8, 3.8, 0.35, MX, my + 5.1, MZ, 16);
  p.ball(0xd9d2c4, 3.0, MX, my + 5.2, MZ, 0.75, 1);
  p.cyl(0xf1ece1, 0.6, 0.7, 1.4, MX, my + 8.1, MZ, 8);
  p.cone(GRANITE_D, 0.8, 1.0, MX, my + 9.3, MZ, 8);
  p.box(0xf1ece1, 9, 4, 6, MX + 6.5, my + 2, MZ - 1);
  p.gable(0xb5532f, 9.4, 6.4, 1.4, MX + 6.5, my + 4, MZ - 1);

  // —— bluffs: dark rock outcrops with green tops closing the river troço at both ends
  for (const s of [-1, 1]) {
    for (let z = CELL0 - 2; z <= RIV1 - 1; z += 3.4) {
      // low towards the Porto quay (the arch stays in view from the city), high against the Gaia hill
      const k = (RIV1 - z) / (RIV1 - CELL0);
      const h = 2.5 + k * 8 + rng() * 2.5;
      const x = s * (PO_HW - BLUFF / 2 + (rng() - 0.5) * 1.6);
      const r = rng();
      p.blob(r < 0.5 ? 0x7d6e5d : 0x6e6152, 1, x, h * 0.42, z, BLUFF / 2 + 0.4 + r, h / 2, 2.2 + r);
      p.blob(r < 0.3 ? 0x6f9a4a : 0x5c8a3c, 1, x, h * 0.42 + h * 0.4, z, BLUFF / 2 - 0.3 + r * 0.6, Math.max(0.8, h / 4), 2);
    }
  }

  // —— granite pylons: Porto pair (on the abutment), Gaia pair (on the quay), back pair (at the hill foot)
  const pylon = (z0: number, z1: number, y0: number) => {
    for (const s of [-1, 1]) {
      const x = s * (DW + 1.5);
      p.box(GRANITE, 2, UY - 0.6 - y0, z1 - z0, x, (UY - 0.6 + y0) / 2, (z0 + z1) / 2);
      p.box(GRANITE_D, 2.4, 0.4, z1 - z0 + 0.4, x, UY - 0.8, (z0 + z1) / 2);
      for (let y = y0 + 2.5; y < UY - 1; y += 2.5) p.box(GRANITE_D, 2.1, 0.12, z1 - z0 + 0.1, x, y, (z0 + z1) / 2);
    }
    // a granite lintel joining the pair above the lower deck
    p.box(GRANITE_D, DW * 2 + 1, 0.9, z1 - z0, 0, Math.max(DY + 4.4, y0 + 4.4), (z0 + z1) / 2);
  };
  pylon(5.8, ABUT1 + 0.6, 0);
  pylon(RIV0 - 3, RIV0 - 0.2, DY);
  pylon(-34.5, -31.8, DY);

  // —— the iron arch: two leaning lattice ribs (crescent: deep at the crown), braced to each other
  const ip = new Painter(); // the arch: tapping it walks her to the middle of the bridge
  const N = 22;
  const pts: { z: number; top: number; bot: number }[] = [];
  for (let i = 0; i <= N; i++) {
    const u = -1 + (2 * i) / N;
    pts.push({ z: ZC + u * SH, top: archTop(u), bot: archBot(u) });
  }
  for (const s of [-1, 1]) {
    const T = (q: { z: number; top: number }) => V(s * ribX(q.top), q.top, q.z);
    const B = (q: { z: number; bot: number }) => V(s * ribX(q.bot), q.bot, q.z);
    for (let i = 0; i < N; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      beam(ip, IRON, T(a), T(b), 0.42);
      beam(ip, IRON, B(a), B(b), 0.42);
      beam(ip, IRON_D, T(a), B(a), 0.16);
      beam(ip, IRON_D, i % 2 ? T(a) : B(a), i % 2 ? B(b) : T(b), 0.14);
    }
    beam(ip, IRON_D, T(pts[N]), B(pts[N]), 0.16);
    // springing blocks on both banks
    p.box(GRANITE, 1.8, 1.2, 2.2, s * ribX(0), 0.5, ZC - SH - 0.2);
    p.box(GRANITE, 1.8, 1.2, 2.2, s * ribX(0), 0.5, ZC + SH + 0.2);
  }
  // cross bracing between the ribs (X on top of the arch) — never across the lower deck's walkway: where the arch
  // top passes the deck (near the banks) a brace would cut through her path at head height (Telmo, 2026-12-07)
  for (let i = 0; i < N; i += 2) {
    const a = pts[i];
    const b = pts[i + 2];
    const lo = Math.min(a.top, b.top);
    const hi = Math.max(a.top, b.top);
    if (hi > DY - 0.6 && lo < DY + 3.4) continue;
    beam(ip, IRON_D, V(-ribX(a.top), a.top, a.z), V(ribX(a.top), a.top, a.z), 0.14);
    beam(ip, IRON_D, V(-ribX(a.top), a.top, a.z), V(ribX(b.top), b.top, b.z), 0.1);
    beam(ip, IRON_D, V(ribX(a.top), a.top, a.z), V(-ribX(b.top), b.top, b.z), 0.1);
  }

  // —— lower deck (hung from the arch in the middle): slab, pavements, lattice railings, hangers
  const DZ0 = RIV0;
  const DZ1 = RIV1;
  p.box(0x55595e, DW * 2 + 0.4, 0.4, DZ1 - DZ0, 0, DY - 0.2, (DZ0 + DZ1) / 2);
  p.box(0x6b6f75, DW * 2 - 1.6, 0.03, DZ1 - DZ0, 0, DY + 0.01, (DZ0 + DZ1) / 2); // roadway
  for (const s of [-1, 1]) {
    p.box(0xa9a49a, 0.8, 0.08, DZ1 - DZ0, s * (DW - 0.4), DY + 0.04, (DZ0 + DZ1) / 2); // pavements
    // railing: two chords with an X lattice
    const x = s * (DW + 0.08);
    beam(p, IRON, V(x, DY + 1.1, DZ0), V(x, DY + 1.1, DZ1), 0.14);
    beam(p, IRON, V(x, DY + 0.12, DZ0), V(x, DY + 0.12, DZ1), 0.14);
    for (let z = DZ0; z < DZ1 - 0.1; z += 1.2) {
      beam(p, IRON_D, V(x, DY + 0.12, z), V(x, DY + 1.1, z + 1.2), 0.06);
      beam(p, IRON_D, V(x, DY + 1.1, z), V(x, DY + 0.12, z + 1.2), 0.06);
    }
    // girder under the deck edge
    p.box(IRON_D, 0.3, 0.9, DZ1 - DZ0, x, DY - 0.75, (DZ0 + DZ1) / 2);
  }
  // hangers from the bottom chord down to the deck edges (where the arch is above the deck)
  for (let i = 1; i < N; i++) {
    const q = pts[i];
    if (q.bot < DY + 0.6) continue;
    for (const s of [-1, 1]) beam(ip, IRON_D, V(s * ribX(q.bot), q.bot, q.z), V(s * (DW + 0.1), DY + 1.1, q.z), 0.1);
  }

  // —— upper deck on top of the arch: slab, lattice girders, railings, lamp posts, tram rails; posts down to the arch
  const UZM = (UZ0 + UZ1) / 2;
  const UL = UZ1 - UZ0;
  p.box(0x55595e, 7.4, 0.5, UL, 0, UY - 0.25, UZM);
  p.box(0x6b6f75, 4.6, 0.03, UL, 0, UY + 0.01, UZM);
  for (const s of [-1, 1]) {
    p.box(0x9aa0a6, 0.08, 0.06, UL, s * 0.7, UY + 0.05, UZM); // rails
    p.box(0xa9a49a, 1.3, 0.08, UL, s * 3.0, UY + 0.04, UZM);
    const x = s * 3.65;
    beam(p, IRON, V(x, UY + 1.1, UZ0), V(x, UY + 1.1, UZ1), 0.12);
    for (let z = UZ0 + 0.5; z < UZ1; z += 1.5) p.box(IRON_D, 0.06, 1.1, 0.06, x, UY + 0.55, z);
    // truss under the deck
    beam(p, IRON, V(x, UY - 1.6, UZ0 + 14), V(x, UY - 1.6, UZ1), 0.24);
    for (let z = UZ0 + 14; z < UZ1 - 0.1; z += 2) {
      beam(p, IRON_D, V(x, UY - 0.5, z), V(x, UY - 1.6, z + 1), 0.1);
      beam(p, IRON_D, V(x, UY - 1.6, z + 1), V(x, UY - 0.5, z + 2), 0.1);
    }
    for (let z = UZ0 + 6; z < UZ1; z += 9) {
      p.box(0x2f3338, 0.1, 3.2, 0.1, s * 3.4, UY + 1.6, z);
      p.box(0x2f3338, 0.6, 0.08, 0.08, s * 3.1, UY + 3.15, z);
      p.box(0xfff3bf, 0.25, 0.25, 0.25, s * 2.85, UY + 3.0, z);
    }
  }
  // posts from the arch up to the upper deck (near the springings, where there's room)
  for (let i = 1; i < N; i++) {
    const q = pts[i];
    if (UY - 1.6 - q.top < 1.0) continue;
    for (const s of [-1, 1]) beam(ip, IRON, V(s * ribX(q.top), q.top, q.z), V(s * 3.65, UY - 1.6, q.z), 0.22);
  }

  // jewel pedestal on the Gaia quay (right of where she steps off the bridge)
  const GX = 7.5;
  const GZ = (RIV0 + QUAY0) / 2 - 0.5;
  p.box(GRANITE_D, 0.8, 0.85, 0.8, GX, DY + 0.42, GZ);
  const banks = p.mesh();
  root.add(banks);
  const bridge = ip.mesh();
  root.add(bridge);

  // —— moored rabelos along the Gaia quay (tall masts, away from the bridge) + the one that sails under it
  const moored: { m: THREE.Mesh; ph: number }[] = [];
  for (const [x, z, sail] of [
    [-15.5, RIV0 + 1.6, false],
    [-9.5, RIV0 + 1.6, true],
    [11, RIV0 + 1.6, false],
    [16.5, RIV0 + 1.6, true],
  ] as const) {
    const m = rabelo(6 + rng() * 1.5, sail);
    m.position.set(x, 0, z);
    m.rotation.y = rng() < 0.5 ? 0 : Math.PI;
    root.add(m);
    moored.push({ m, ph: rng() * 6 });
  }
  const boat = new THREE.Group();
  boat.add(rabelo(1.6, true)); // short mast: it fits under the lower deck
  boat.position.set(-BOAT_X, 0, BOAT_Z);
  root.add(boat);

  // —— the little yellow metro on the upper deck (comes and goes)
  const tram = new THREE.Group();
  const tp = new Painter();
  tp.box(0xf2c12e, 2.5, 2.3, 9, 0, 1.35, 0);
  tp.box(0x2f3a45, 2.55, 0.8, 8.2, 0, 1.75, 0);
  tp.box(0x2f3a45, 2.0, 0.9, 0.1, 0, 1.7, 4.52);
  tp.box(0x2f3a45, 2.0, 0.9, 0.1, 0, 1.7, -4.52);
  tp.box(0x8a8f96, 2.3, 0.2, 9, 0, 0.15, 0);
  tp.box(0x2f2f2f, 0.06, 1.0, 0.06, 0, 3.0, 1.5, 0, 0.6); // pantograph
  tram.add(tp.mesh());
  tram.position.set(0, UY, UZ0 + 8);
  root.add(tram);

  // —— solids: the river (the corridor of the deck stays open), the ramp walls, the pylons, the Gaia quay sides,
  // cellars, hill and bluffs; the jewel pedestal
  F.solid(-PO_HW, -DW, RIV0, RIV1 + 0.1, 0.8);
  F.solid(DW, PO_HW, RIV0, RIV1 + 0.1, 0.8);
  for (const s of [-1, 1]) {
    const lo = s < 0 ? -1 : 1;
    F.solid(lo < 0 ? -DW - 0.5 : DW, lo < 0 ? -DW : DW + 0.5, RIV1, RAMP1, 1); // ramp parapets
    F.solid(lo < 0 ? -DW - 2.5 : DW + 0.5, lo < 0 ? -DW - 0.5 : DW + 2.5, 5.8, ABUT1 + 0.6); // Porto pylons
    F.solid(lo < 0 ? -DW - 2.5 : DW + 0.5, lo < 0 ? -DW - 0.5 : DW + 2.5, RIV0 - 3, RIV0); // Gaia pylons
    F.solid(lo < 0 ? -QX - 0.3 : 4.6, lo < 0 ? -4.6 : QX + 0.3, CELL0 - 30, QUAY0); // cellars (and the hill behind)
    F.solid(lo < 0 ? -PO_HW : QX, lo < 0 ? -QX : PO_HW, CELL0 - 30, RIV1 + 0.1); // bluffs
  }
  F.solid(-4.6, 4.6, CELL0 - 30, -31.8); // hill foot (behind the lane)
  F.solid(GX - 0.4, GX + 0.4, GZ - 0.4, GZ + 0.4, DY + 0.85);

  // nothing spawns on the deck or the ramp (coins / people would sink under it)
  addNoSpawnZone(F.box(-DW - 0.5, DW + 0.5, RIV0 - 1, RAMP1 + 0.5));

  // —— feet height: deck + Gaia quay at DY, the ramp in between
  const c = Math.cos(plot.yaw);
  const sn = Math.sin(plot.yaw);
  const h0 = world.heightAt;
  const deckHeight = (x: number, z: number): number | null => {
    const dx = x - plot.x;
    const dz = z - plot.z;
    const lx = c * dx - sn * dz;
    const lz = sn * dx + c * dz;
    if (Math.abs(lx) < PO_HW && lz < RIV0 && lz > CELL0 - 30) return DY;
    if (Math.abs(lx) < DW + 0.25) {
      if (lz >= RIV0 && lz < ABUT1) return DY;
      if (lz >= ABUT1 && lz < RAMP1) return (DY * (RAMP1 - lz)) / (RAMP1 - ABUT1);
    }
    return null;
  };
  world.heightAt = (x, z) => deckHeight(x, z) ?? h0?.(x, z) ?? 0;
  // the climbs' 'never leave her floating' safety (towerClimb, play.ts) reads this: she may stand on the deck
  setGroundHeight((x, z) => (ctx.city() === 'Porto' ? (deckHeight(x, z) ?? 0) : 0));
  // a tap on the deck / ramp / Gaia quay is a place to walk to (main.ts raycasts world.walkable)
  const inv = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(DW * 2, 0.02, ABUT1 - QUAY0), inv);
  deck.position.set(0, DY + 0.02, (ABUT1 + QUAY0) / 2);
  const quay = new THREE.Mesh(new THREE.BoxGeometry(QX * 2, 0.02, RIV0 - QUAY0), inv);
  quay.position.set(0, DY + 0.02, (RIV0 + QUAY0) / 2);
  const rampGeo = new THREE.BufferGeometry();
  rampGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([-DW, DY, ABUT1, DW, DY, ABUT1, DW, 0.02, RAMP1, -DW, DY, ABUT1, DW, 0.02, RAMP1, -DW, 0.02, RAMP1], 3),
  );
  const rampHit = new THREE.Mesh(rampGeo, inv);
  root.add(deck, quay, rampHit);
  root.updateMatrixWorld(true);
  world.walkable = world.walkable ?? [];
  world.walkable.push(deck, quay, rampHit);

  const gem = gemMesh(0x4dabf7, 1.3);
  gem.position.set(GX, DY + 1.4, GZ);
  root.add(gem);

  // —— the boat: idle at one end; when she reaches the middle of the bridge it sails under to the other end, hooting
  let from = -BOAT_X;
  let to = -BOAT_X;
  let bt = 1;
  let passes = 0;
  let t = 0;
  let tramDir = 1;
  let tramWait = 0;
  const say = sayEvery(ctx, 25);
  const mid = F.W(0, ZC);
  const foot = F.W(0, RAMP1 + 1);
  const gaia = F.W(-3, (RIV0 + QUAY0) / 2);
  const dbg: Record<string, unknown> = {
    at: [plot.x, plot.z],
    yaw: +plot.yaw.toFixed(2),
    mid: xz(mid),
    foot: xz(foot),
    gaia: xz(gaia),
    river: xz(F.W(10, ZC)),
    gem: xz(F.W(GX, GZ)),
    removed: plot.removed,
    passes: 0,
    boat: 0,
  };
  return {
    things: [
      kit.diamondAt(ctx, `gem:${ctx.city()}:ponte`, F.W(GX, GZ), gem),
      {
        object: bridge,
        position: mid,
        radius: 2.6,
        interact() {
          if (bt >= 1) {
            from = boat.position.x;
            to = from < 0 ? BOAT_X : -BOAT_X;
            bt = 0;
            passes++;
            horn();
          }
          say(['É a Ponte D. Luís, sobre o rio Douro!', 'Olha o barco rabelo!']);
        },
        update(dt) {
          t += dt;
          tex.offset.x = (tex.offset.x + dt * 0.03) % 1;
          for (const m of moored) {
            m.m.position.y = Math.sin(t * 1.1 + m.ph) * 0.06;
            m.m.rotation.x = Math.sin(t * 0.9 + m.ph) * 0.025;
          }
          if (bt < 1) {
            bt = Math.min(1, bt + dt / 12);
            const k = bt < 0.5 ? 2 * bt * bt : 1 - Math.pow(-2 * bt + 2, 2) / 2;
            boat.position.x = from + (to - from) * k;
            boat.rotation.y = to > from ? 0 : Math.PI;
          }
          boat.position.y = Math.sin(t * 1.3) * 0.06;
          boat.rotation.z = Math.sin(t * 0.8) * 0.02;
          // the metro: across, a pause at each end, back
          if (tramWait > 0) tramWait -= dt;
          else {
            tram.position.z += tramDir * dt * 3.2;
            if (tram.position.z > UZ1 - 5.5 || tram.position.z < UZ0 + 6) {
              tram.position.z = THREE.MathUtils.clamp(tram.position.z, UZ0 + 6, UZ1 - 5.5);
              tramDir = -tramDir;
              tramWait = 6;
            }
          }
          dbg.passes = passes;
          dbg.boat = +boat.position.x.toFixed(1);
        },
      } satisfies Interactable,
    ],
    debug: dbg,
  };
}

/* ------------------------------------------------------------------ Igreja do Carmo */

const CA_HW = 9;
const CA_HD = 10;

/** The side wall's tile panel: blue figures on white, three scenes in decorated frames, tile joints. */
function azulejoTex(): THREE.CanvasTexture {
  const W = 1536;
  const H = 990;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d')!;
  const BLUE = '#1f4e9c';
  const MID = '#4a78c2';
  const PALE = '#a9c3ea';
  g.fillStyle = '#f7f6f0';
  g.fillRect(0, 0, W, H);
  const panelW = W / 3;
  const top = 70;
  const bot = H - 90;
  // friezes top and bottom (repeating little motifs)
  const frieze = (y: number, h: number) => {
    g.fillStyle = PALE;
    g.fillRect(0, y, W, h);
    g.strokeStyle = BLUE;
    g.lineWidth = 4;
    g.strokeRect(2, y + 2, W - 4, h - 4);
    for (let x = 20; x < W; x += 44) {
      g.fillStyle = BLUE;
      g.beginPath();
      g.arc(x, y + h / 2, h * 0.22, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#f7f6f0';
      g.beginPath();
      g.arc(x, y + h / 2, h * 0.1, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = MID;
      g.beginPath();
      g.moveTo(x + 8, y + h / 2);
      g.quadraticCurveTo(x + 22, y + 6, x + 36, y + h / 2);
      g.quadraticCurveTo(x + 22, y + h - 6, x + 8, y + h / 2);
      g.stroke();
    }
  };
  frieze(0, top - 8);
  frieze(bot + 8, H - bot - 8);

  const figure = (x: number, y: number, s: number, robe: string, arms: 'up' | 'down' | 'pray', halo = false, crown = false) => {
    // robe (a long bell), head, halo
    g.fillStyle = robe;
    g.strokeStyle = BLUE;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x - 0.16 * s, y - 0.62 * s);
    g.quadraticCurveTo(x - 0.34 * s, y - 0.1 * s, x - 0.3 * s, y);
    g.lineTo(x + 0.3 * s, y);
    g.quadraticCurveTo(x + 0.34 * s, y - 0.1 * s, x + 0.16 * s, y - 0.62 * s);
    g.closePath();
    g.fill();
    g.stroke();
    for (let k = -1; k <= 1; k++) {
      g.beginPath();
      g.moveTo(x + k * 0.07 * s, y - 0.55 * s);
      g.lineTo(x + k * 0.14 * s, y - 0.04 * s);
      g.stroke();
    }
    g.lineWidth = 0.07 * s;
    g.lineCap = 'round';
    g.strokeStyle = robe === BLUE ? MID : BLUE;
    g.beginPath();
    if (arms === 'up') {
      g.moveTo(x - 0.13 * s, y - 0.55 * s);
      g.lineTo(x - 0.3 * s, y - 0.85 * s);
      g.moveTo(x + 0.13 * s, y - 0.55 * s);
      g.lineTo(x + 0.3 * s, y - 0.85 * s);
    } else if (arms === 'pray') {
      g.moveTo(x - 0.13 * s, y - 0.55 * s);
      g.lineTo(x, y - 0.45 * s);
      g.lineTo(x + 0.13 * s, y - 0.55 * s);
    } else {
      g.moveTo(x - 0.15 * s, y - 0.55 * s);
      g.lineTo(x - 0.24 * s, y - 0.3 * s);
      g.moveTo(x + 0.15 * s, y - 0.55 * s);
      g.lineTo(x + 0.24 * s, y - 0.3 * s);
    }
    g.stroke();
    g.lineCap = 'butt';
    g.lineWidth = 3;
    g.strokeStyle = BLUE;
    if (halo) {
      g.fillStyle = PALE;
      g.beginPath();
      g.arc(x, y - 0.75 * s, 0.17 * s, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    g.fillStyle = '#f7f6f0';
    g.beginPath();
    g.arc(x, y - 0.74 * s, 0.1 * s, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    if (crown) {
      g.fillStyle = MID;
      g.beginPath();
      g.moveTo(x - 0.09 * s, y - 0.82 * s);
      for (let k = 0; k <= 4; k++) g.lineTo(x - 0.09 * s + k * 0.045 * s, y - (k % 2 ? 0.88 : 0.95) * s);
      g.lineTo(x + 0.09 * s, y - 0.82 * s);
      g.closePath();
      g.fill();
      g.stroke();
    }
  };
  const cloud = (x: number, y: number, r: number) => {
    g.fillStyle = PALE;
    g.strokeStyle = MID;
    g.lineWidth = 2;
    for (const [dx, dy, k] of [
      [-1.1, 0.2, 0.7],
      [0, 0, 1],
      [1.1, 0.15, 0.75],
      [0.5, -0.45, 0.65],
      [-0.5, -0.4, 0.6],
    ]) {
      g.beginPath();
      g.arc(x + dx * r, y + dy * r, k * r, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
  };
  const angel = (x: number, y: number, s: number) => {
    g.fillStyle = PALE;
    g.strokeStyle = BLUE;
    g.lineWidth = 2.5;
    for (const d of [-1, 1]) {
      g.beginPath();
      g.ellipse(x + d * 0.22 * s, y, 0.22 * s, 0.1 * s, d * -0.5, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    g.fillStyle = '#f7f6f0';
    g.beginPath();
    g.arc(x, y, 0.13 * s, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  };
  const tree = (x: number, y: number, s: number) => {
    g.fillStyle = BLUE;
    g.fillRect(x - 0.04 * s, y - 0.5 * s, 0.08 * s, 0.5 * s);
    g.fillStyle = MID;
    g.strokeStyle = BLUE;
    g.lineWidth = 2.5;
    for (const [dx, dy, k] of [
      [0, -0.75, 0.28],
      [-0.2, -0.55, 0.2],
      [0.2, -0.57, 0.2],
    ]) {
      g.beginPath();
      g.arc(x + dx * s, y + dy * s, k * s, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
  };
  const ground = (x0: number, x1: number, y: number) => {
    g.fillStyle = PALE;
    g.beginPath();
    g.moveTo(x0, bot);
    g.lineTo(x0, y);
    g.bezierCurveTo(x0 + (x1 - x0) * 0.3, y - 40, x0 + (x1 - x0) * 0.7, y + 30, x1, y - 10);
    g.lineTo(x1, bot);
    g.closePath();
    g.fill();
    g.strokeStyle = MID;
    g.lineWidth = 2;
    for (let k = 0; k < 14; k++) {
      const hx = x0 + 20 + ((x1 - x0 - 40) * k) / 13;
      g.beginPath();
      g.moveTo(hx, bot - 20 - (k % 3) * 18);
      g.lineTo(hx + 18, bot - 28 - (k % 3) * 18);
      g.stroke();
    }
  };
  for (let i = 0; i < 3; i++) {
    const x0 = i * panelW + 34;
    const x1 = (i + 1) * panelW - 34;
    const cx = (x0 + x1) / 2;
    // light sky wash at the top of each scene
    const grd = g.createLinearGradient(0, top, 0, top + 380);
    grd.addColorStop(0, 'rgba(120,160,220,0.45)');
    grd.addColorStop(1, 'rgba(120,160,220,0)');
    g.fillStyle = grd;
    g.fillRect(x0, top + 10, x1 - x0, 380);
    if (i === 0) {
      ground(x0, x1, bot - 160);
      tree(x0 + 70, bot - 120, 170);
      figure(cx - 60, bot - 70, 330, BLUE, 'up', true);
      figure(cx + 110, bot - 60, 240, MID, 'pray');
      cloud(cx + 40, top + 120, 46);
      angel(cx + 40, top + 105, 110);
      angel(x1 - 80, top + 200, 80);
    } else if (i === 1) {
      ground(x0, x1, bot - 120);
      cloud(cx, top + 300, 70);
      figure(cx, top + 520, 380, MID, 'down', true, true);
      angel(cx - 150, top + 140, 110);
      angel(cx + 150, top + 140, 110);
      angel(cx - 120, top + 330, 80);
      angel(cx + 120, top + 330, 80);
      figure(x0 + 70, bot - 40, 220, BLUE, 'pray');
      figure(x1 - 70, bot - 40, 220, BLUE, 'pray');
    } else {
      // Mount Carmel: a hill with a little church, trees and pilgrims walking up
      g.fillStyle = PALE;
      g.strokeStyle = MID;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(x0, bot);
      g.lineTo(x0, bot - 140);
      g.quadraticCurveTo(cx - 40, top + 170, cx + 40, top + 190);
      g.quadraticCurveTo(x1 - 40, bot - 220, x1, bot - 160);
      g.lineTo(x1, bot);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = '#f7f6f0';
      g.strokeStyle = BLUE;
      g.fillRect(cx - 40, top + 120, 90, 70);
      g.strokeRect(cx - 40, top + 120, 90, 70);
      g.beginPath();
      g.moveTo(cx - 50, top + 122);
      g.lineTo(cx + 5, top + 80);
      g.lineTo(cx + 60, top + 122);
      g.closePath();
      g.fillStyle = MID;
      g.fill();
      g.stroke();
      g.fillStyle = BLUE;
      g.fillRect(cx - 2, top + 150, 16, 40);
      g.fillRect(cx + 3, top + 52, 4, 30);
      g.fillRect(cx - 5, top + 60, 18, 4);
      tree(x0 + 60, bot - 150, 150);
      tree(x1 - 70, bot - 170, 160);
      figure(cx - 110, bot - 60, 230, BLUE, 'down', true);
      figure(cx + 10, bot - 110, 190, MID, 'down');
      figure(cx + 120, bot - 150, 160, BLUE, 'pray');
      for (let k = 0; k < 4; k++) {
        // birds
        const bx = x0 + 60 + k * 70;
        const by = top + 60 + (k % 2) * 30;
        g.strokeStyle = BLUE;
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(bx - 14, by);
        g.quadraticCurveTo(bx - 7, by - 10, bx, by);
        g.quadraticCurveTo(bx + 7, by - 10, bx + 14, by);
        g.stroke();
      }
    }
    // decorated frame (double line + corner scrolls)
    g.strokeStyle = BLUE;
    g.lineWidth = 8;
    g.strokeRect(x0 - 14, top + 4, x1 - x0 + 28, bot - top - 8);
    g.lineWidth = 3;
    g.strokeRect(x0 - 2, top + 16, x1 - x0 + 4, bot - top - 32);
    for (const [ax, ay] of [
      [x0 - 14, top + 4],
      [x1 + 14, top + 4],
      [x0 - 14, bot - 4],
      [x1 + 14, bot - 4],
    ]) {
      g.fillStyle = MID;
      g.beginPath();
      g.arc(ax, ay, 22, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
  }
  // tile joints (the 14 cm tiles read as a grid)
  g.strokeStyle = 'rgba(120,130,150,0.35)';
  g.lineWidth = 1.5;
  const tile = W / 56;
  for (let x = 0; x <= W; x += tile) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, H);
    g.stroke();
  }
  for (let y = 0; y <= H; y += tile) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function buildCarmo(scene: THREE.Scene, obstacles: Obstacle[], plot: Plot, ctx: GameCtx, kit: CityKit) {
  const root = plotRoot(scene, plot);
  const F = frame(plot, obstacles);
  paving(root, CA_HW * 2, CA_HD * 2, 0xd3ccbf);
  const p = new Painter();
  const CX = -2.5; // the church sits left; the tiled side wall (+X) looks over the open side of the plot
  const W = 7;
  const L = 14;
  const H = 9;
  const FZ = 5; // façade (local z)
  const BZ = FZ - L;
  const XR = CX + W / 2; // the tiled wall
  // nave: granite plinth, walls, roof
  p.box(GRANITE, W, H, L, CX, H / 2, FZ - L / 2);
  p.box(GRANITE_D, W + 0.3, 0.6, L + 0.3, CX, 0.3, FZ - L / 2);
  p.gable(0x9a5a3a, L + 0.4, W + 0.8, 2.6, CX, H, FZ - L / 2, Math.PI / 2);
  // granite frame round the tiled wall + two pilasters dividing it in three panels
  const TY0 = 0.6;
  const TY1 = H - 0.5;
  for (const z of [BZ + 0.2, BZ + L / 3, BZ + (2 * L) / 3, FZ - 0.2]) p.box(GRANITE_D, 0.24, TY1 - TY0 + 0.6, 0.4, XR + 0.08, (TY0 + TY1) / 2, z);
  p.box(GRANITE_D, 0.24, 0.5, L, XR + 0.08, TY1 + 0.25, FZ - L / 2);
  p.box(GRANITE, W + 0.5, 0.35, L + 0.5, CX, H + 0.05, FZ - L / 2); // eaves cornice
  // the baroque façade: wider and taller than the nave, pilasters, cornice, curved pediment, statues, door, windows
  const FW = W + 1.2;
  p.box(GRANITE, FW, H + 0.8, 0.8, CX, (H + 0.8) / 2, FZ + 0.1);
  for (const dx of [-FW / 2 + 0.3, -1.6, 1.6, FW / 2 - 0.3]) p.box(GRANITE_D, 0.55, H + 0.8, 0.3, CX + dx, (H + 0.8) / 2, FZ + 0.6);
  p.box(GRANITE_D, FW + 0.4, 0.4, 1.1, CX, 5.0, FZ + 0.3);
  p.box(GRANITE_D, FW + 0.5, 0.45, 1.2, CX, H + 0.8, FZ + 0.3);
  const ped = new THREE.Shape();
  const PW = FW / 2;
  ped.moveTo(-PW, 0);
  ped.lineTo(PW, 0);
  ped.lineTo(PW, 0.6);
  ped.bezierCurveTo(PW - 0.6, 0.6, PW - 1.2, 1.6, PW - 1.6, 1.6); // volute up to the shoulder
  ped.bezierCurveTo(1.6, 1.6, 1.2, 3.2, 0, 3.4);
  ped.bezierCurveTo(-1.2, 3.2, -1.6, 1.6, -PW + 1.6, 1.6);
  ped.bezierCurveTo(-PW + 1.2, 1.6, -PW + 0.6, 0.6, -PW, 0.6);
  ped.lineTo(-PW, 0);
  const pedGeo = new THREE.ExtrudeGeometry(ped, { depth: 0.7, bevelEnabled: false, curveSegments: 8 });
  p.add(pedGeo, GRANITE, CX, H + 1.0, FZ - 0.25);
  p.cyl(0x8aa6c1, 0.55, 0.55, 0.1, CX, H + 2.1, FZ + 0.5, 12, 0, Math.PI / 2); // round window in the pediment
  p.box(GRANITE_D, 0.12, 1.0, 0.12, CX, H + 4.9, FZ + 0.1); // cross
  p.box(GRANITE_D, 0.6, 0.12, 0.12, CX, H + 5.1, FZ + 0.1);
  for (const s of [-1, 1]) p.ball(GRANITE_D, 0.3, CX + s * (PW - 0.3), H + 1.9, FZ + 0.1); // finials
  // door (arched, dark wood) with a carved frame; windows above; statues in two niches
  p.box(GRANITE_D, 2.4, 3.6, 0.2, CX, 1.8, FZ + 0.55);
  p.box(0x4a2f1e, 1.7, 2.6, 0.12, CX, 1.3, FZ + 0.66);
  p.cyl(0x4a2f1e, 0.85, 0.85, 0.12, CX, 2.6, FZ + 0.66, 12, 0, Math.PI / 2);
  p.box(0x3b4a57, 1.2, 1.8, 0.1, CX, 6.9, FZ + 0.56);
  p.cyl(0x3b4a57, 0.6, 0.6, 0.1, CX, 7.8, FZ + 0.56, 12, 0, Math.PI / 2);
  for (const s of [-1, 1]) {
    const nx = CX + s * 2.6;
    p.box(0x8d8576, 1.0, 1.9, 0.1, nx, 2.6, FZ + 0.56);
    p.cyl(0x8d8576, 0.5, 0.5, 0.1, nx, 3.55, FZ + 0.56, 10, 0, Math.PI / 2);
    p.cyl(0xe8e2d6, 0.18, 0.3, 1.3, nx, 2.4, FZ + 0.62, 8);
    p.ball(0xe8e2d6, 0.2, nx, 3.25, FZ + 0.62);
    p.box(0x3b4a57, 0.8, 1.5, 0.1, nx, 6.9, FZ + 0.56);
  }
  // steps up to the door
  for (let i = 0; i < 3; i++) p.box(GRANITE_D, 3.6 - i * 0.5, 0.18, 0.5, CX, 0.09 + i * 0.18, FZ + 1.45 - i * 0.35);
  // the bell tower at the back-left corner: square shaft, open belfry, little dome + cross
  const TX = CX - W / 2 - 1.3;
  const TZ = BZ + 1.4;
  const TH = 13;
  p.box(GRANITE, 2.6, TH, 2.6, TX, TH / 2, TZ);
  for (const y of [4.5, 9]) p.box(GRANITE_D, 2.8, 0.25, 2.8, TX, y, TZ);
  for (const [x, z] of [
    [-1.05, -1.05],
    [1.05, -1.05],
    [-1.05, 1.05],
    [1.05, 1.05],
  ] as const)
    p.box(GRANITE, 0.5, 2.6, 0.5, TX + x, TH + 1.3, TZ + z);
  p.box(GRANITE_D, 3.0, 0.35, 3.0, TX, TH + 2.7, TZ);
  p.ball(0x7b8794, 1.15, TX, TH + 2.9, TZ, 0.9, 1);
  p.box(GRANITE_D, 0.1, 1.0, 0.1, TX, TH + 4.4, TZ);
  p.box(GRANITE_D, 0.5, 0.1, 0.1, TX, TH + 4.5, TZ);
  // jewel pedestal by the steps (right)
  const GX = CX + 3.0;
  const GZ = FZ + 1.9;
  p.box(GRANITE_D, 0.8, 0.85, 0.8, GX, 0.42, GZ);
  const church = p.mesh();
  root.add(church);

  // the tiled wall itself (one textured plane facing +X)
  const tiles = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.2, TY1 - TY0), new THREE.MeshStandardMaterial({ map: azulejoTex(), roughness: 0.3, metalness: 0.05 }));
  tiles.rotation.y = Math.PI / 2;
  tiles.position.set(XR + 0.03, (TY0 + TY1) / 2, FZ - L / 2);
  tiles.receiveShadow = true;
  root.add(tiles);

  const bell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.5, 0.8, 12).translate(0, -0.4, 0),
    new THREE.MeshStandardMaterial({ color: 0xd4a73a, metalness: 0.6, roughness: 0.35 }),
  );
  bell.position.set(TX, TH + 2.3, TZ);
  root.add(bell);

  const gem = gemMesh(0x748ffc, 1.2);
  gem.position.set(GX, 1.4, GZ);
  root.add(gem);

  F.solid(CX - W / 2 - 0.2, CX + W / 2 + 0.2, BZ - 0.2, FZ + 0.6);
  F.solid(TX - 1.4, TX + 1.4, TZ - 1.4, TZ + 1.4);
  F.solid(GX - 0.4, GX + 0.4, GZ - 0.4, GZ + 0.4, 0.85);

  let ring = 0;
  let t = 0;
  const say = sayEvery(ctx, 25);
  const door = F.W(CX, FZ + 2.0);
  return {
    things: [
      kit.diamondAt(ctx, `gem:${ctx.city()}:carmo`, F.W(GX, GZ), gem),
      {
        object: church,
        position: door,
        radius: 1.9,
        interact() {
          if (ring < 1) {
            ring = 4.5;
            bells(5, 392);
          }
          say(['É a Igreja do Carmo!', 'Olha os azulejos azuis e brancos!']);
        },
        update(dt) {
          t += dt;
          if (ring > 0) ring = Math.max(0, ring - dt);
          bell.rotation.x = Math.sin(t * 5.2) * 0.6 * Math.min(1, ring);
        },
      } satisfies Interactable,
    ],
    debug: { at: [plot.x, plot.z], yaw: +plot.yaw.toFixed(2), door: xz(door), tiles: xz(F.W(XR + 6, FZ - L / 2)), gem: xz(F.W(GX, GZ)), removed: plot.removed },
  };
}

/* ------------------------------------------------------------------ Casa da Música */

/**
 * Casa da Música (Telmo, 2026-12-07): the white faceted concert hall on its travertine plaza with the wavy reliefs.
 * The big hall (Sala Suggia) runs through the building and ends in the corrugated-glass window over the plaza: from
 * outside you see the orchestra playing and the audience sitting. A door in the glass lets her walk in (aisle between
 * the seats up to the stage). The orchestra plays three public-domain pieces in a loop (notes from the Mutopia
 * Project's MIDI files, src/casadamusica-score.ts), synthesised with WebAudio: clear inside, muffled outside, fading
 * with distance; silent far away, in the game's pause and after leaving the city. Wall-clock cycle (reload = same bar).
 */

const CM_HW = 19;
const CM_HD = 19;
const CM_FZ = 6; // the glass front (local z)
const HALL = { x0: -6.6, x1: 6.6, z0: -14.2, z1: CM_FZ, h: 9.6 };
const ST_Z1 = -8.3; // front edge of the stage
const ST_H = 0.7;
const SEAT_X = [1.85, 2.75, 3.65, 4.55, 5.45]; // right block (mirrored for the left one)
const SEAT_Z = [1.8, 0.7, -0.4, -1.5, -2.6, -3.7, -4.8];
const DOOR_HW = 1.6;
const DOOR_H = 2.8;
const CM_WHITE = 0xeeebe4;
const TRAVERTINE = 0xd8d0bf;

/** Hull points (local): front face (z = CM_FZ), back face, sides and the tilted roof ridge. */
const HULL_FRONT: [number, number][] = [
  [-13, 0],
  [13, 0],
  [13.5, 8.5],
  [5, 14.5],
  [-11.5, 13],
];
const HULL_REST: [number, number, number][] = [
  [-12, 0, -17],
  [11, 0, -17],
  [12.5, 14, -17],
  [-12.5, 9.5, -16],
  [-15, 0, -8],
  [14.5, 0, -6],
  [15.2, 11, -11],
  [-14.6, 12, -5],
  [-7, 15.8, 0],
  [6.5, 17, -4],
  [-4, 17.6, -12],
  [9.5, 15, -14.5],
];

function cmShell(): THREE.BufferGeometry {
  const pts = [...HULL_FRONT.map(([x, y]) => new THREE.Vector3(x, y, CM_FZ)), ...HULL_REST.map(([x, y, z]) => new THREE.Vector3(x, y, z))];
  const g = new ConvexGeometry(pts);
  const pos = g.getAttribute('position');
  const nor = g.getAttribute('normal');
  const P: number[] = [];
  const N: number[] = [];
  for (let i = 0; i < pos.count; i += 3) {
    let front = true;
    let bottom = true;
    for (let k = 0; k < 3; k++) {
      if (Math.abs(pos.getZ(i + k) - CM_FZ) > 0.01) front = false;
      if (Math.abs(pos.getY(i + k)) > 0.01) bottom = false;
    }
    if (front || bottom) continue; // the front is the facade with the window (built apart); nobody sees the floor
    for (let k = 0; k < 3; k++) {
      P.push(pos.getX(i + k), pos.getY(i + k), pos.getZ(i + k));
      N.push(nor.getX(i + k), nor.getY(i + k), nor.getZ(i + k));
    }
  }
  g.dispose();
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  return out;
}

/** A corrugated glass panel (vertical waves), x0..x1 × y0..y1 at z. */
function corrugated(x0: number, x1: number, y0: number, y1: number, z: number): THREE.BufferGeometry {
  const w = x1 - x0;
  const seg = Math.max(4, Math.round(w / 0.15));
  const g = new THREE.PlaneGeometry(w, y1 - y0, seg, 1);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(((pos.getX(i) + w / 2) / 0.6) * Math.PI * 2) * 0.09);
  g.computeVertexNormals();
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, z);
  return g;
}

/* ---- the music: score → timed notes ---- */

type InstName = 'vn1' | 'vn2' | 'va' | 'vc' | 'cb' | 'fl';
const INST: Record<InstName, { gain: number; lp: number; flute?: boolean }> = {
  vn1: { gain: 0.05, lp: 3600 },
  vn2: { gain: 0.042, lp: 3200 },
  va: { gain: 0.045, lp: 2300 },
  vc: { gain: 0.06, lp: 1500 },
  cb: { gain: 0.04, lp: 650 },
  fl: { gain: 0.085, lp: 6000, flute: true },
};
const INST_NAMES = Object.keys(INST) as InstName[];
interface CmNote {
  t: number; // seconds from the piece start
  d: number;
  f: number;
  i: InstName;
}
/** One section's note onsets (in beats) — moves the bows / the winds. */
interface Line {
  s: number[];
  d: number[];
}
type Grp = 'vn1' | 'vn2' | 'va' | 'vc' | 'wind';
interface CmPiece {
  score: Score;
  spb: number;
  reps: number;
  len: number; // seconds
  notes: CmNote[];
  lines: Partial<Record<Grp, Line>>;
}
const midiHz = (m: number): number => 440 * 2 ** ((m - 69) / 12);

function cmPiece(score: Score, reps: number): CmPiece {
  const spb = 60 / score.bpm;
  const notes: CmNote[] = [];
  const v: Record<string, number[]> = { ...score.voices };
  if (!v.vn1 && v.fl) v.vn1 = v.fl; // the hymn: the first violins double the flutes' melody
  const lineOf = (arr: number[] | undefined): Line | undefined => {
    if (!arr) return undefined;
    const s: number[] = [];
    const d: number[] = [];
    for (let i = 0; i < arr.length; i += 3) {
      const b = arr[i] / TICKS;
      if (s.length && Math.abs(s[s.length - 1] - b) < 1e-4) continue; // a chord = one stroke
      s.push(b);
      d.push(arr[i + 2] / TICKS);
    }
    return { s, d };
  };
  for (let r = 0; r < reps; r++) {
    const off = r * score.beats * spb;
    for (const [name, arr] of Object.entries(v)) {
      if (!(name in INST)) continue;
      const inst = name as InstName;
      for (let i = 0; i < arr.length; i += 3) {
        const t = off + (arr[i] / TICKS) * spb;
        const d = (arr[i + 2] / TICKS) * spb;
        notes.push({ t, d, f: midiHz(arr[i + 1]), i: inst });
        // the double basses: the cello line an octave lower
        if (inst === 'vc' && arr[i + 1] - 12 >= 28) notes.push({ t, d, f: midiHz(arr[i + 1] - 12), i: 'cb' });
      }
    }
  }
  notes.sort((a, b) => a.t - b.t);
  return {
    score,
    spb,
    reps,
    len: reps * score.beats * spb + 1.2,
    notes,
    lines: { vn1: lineOf(v.vn1), vn2: lineOf(v.vn2), va: lineOf(v.va), vc: lineOf(v.vc), wind: lineOf(score.voices.fl) },
  };
}

interface CmSeg {
  kind: 'intro' | 'play' | 'clap' | 'rest';
  start: number;
  end: number;
  piece: number;
}
const CM_INTRO = 3.5;
const CM_CLAP = 6;
const CM_REST = 12;

/** Last index i with arr[i] ≤ x (−1 if none). */
function lastLE(arr: number[], x: number): number {
  let lo = 0;
  let hi = arr.length - 1;
  let r = -1;
  while (lo <= hi) {
    const m = (lo + hi) >> 1;
    if (arr[m] <= x) {
      r = m;
      lo = m + 1;
    } else hi = m - 1;
  }
  return r;
}

/** Module state: the previous build's audio (rebuilding Porto disconnects it), the QA listener, and "she's inside". */
let cmOut: { disconnect(): void } | null = null;
let cmTimeListener: ((e: Event) => void) | null = null;
let cmInside = false;
let cmSeen = 0;
/** True while she is inside the Casa da Música hall (main: no idle pause while she listens). */
export function casaDaMusicaInside(): boolean {
  return cmInside && performance.now() - cmSeen < 600;
}

type Look = { cloth: number; skin: number; hair: number; legs: number };
const CM_SKINS = [0xf2d3b3, 0xe8b98f, 0xc68c5a, 0x8d5a3b, 0xf5dcc4, 0xd9a273];
const CM_HAIRS = [0x2b1d14, 0x5a3a22, 0xd9b26a, 0x1b1b1b, 0x8a4b2a, 0xb9b2a6];
const CM_CLOTH = [0x3d5a99, 0x9b3d4a, 0x4f7a4a, 0xd9a441, 0x6b4f8a, 0x2f6f7a, 0xe8e1d4, 0x8a5a3a, 0xc2577a];

function buildCasaDaMusica(scene: THREE.Scene, obstacles: Obstacle[], plot: Plot, ctx: GameCtx, kit: CityKit, rng: () => number) {
  const root = plotRoot(scene, plot);
  const F = frame(plot, obstacles);
  paving(root, CM_HW * 2, CM_HD * 2, TRAVERTINE);

  // —— the white faceted building (hull without its front face) + crisp edges; the front facade around the window
  const shellGeo = cmShell();
  const shell = new THREE.Mesh(shellGeo, new THREE.MeshStandardMaterial({ color: CM_WHITE, roughness: 0.8, flatShading: true, emissive: 0x45433e }));
  shell.castShadow = true;
  shell.receiveShadow = true;
  root.add(shell);
  root.add(new THREE.LineSegments(new THREE.EdgesGeometry(shellGeo, 15), new THREE.LineBasicMaterial({ color: 0xbdb7aa })));
  const fs = new THREE.Shape();
  const outline: [number, number][] = [[-13, 0], [HALL.x0, 0], [HALL.x0, HALL.h], [HALL.x1, HALL.h], [HALL.x1, 0], ...HULL_FRONT.slice(1)];
  outline.forEach(([x, y], i) => (i ? fs.lineTo(x, y) : fs.moveTo(x, y)));
  const facade = new THREE.Mesh(new THREE.ShapeGeometry(fs), new THREE.MeshStandardMaterial({ color: CM_WHITE, roughness: 0.8, side: THREE.DoubleSide, emissive: 0x5e5c56 }));
  facade.position.z = CM_FZ;
  facade.castShadow = true;
  facade.receiveShadow = true;
  root.add(facade);
  // the corrugated glass (with the door opening at the bottom middle)
  const glass = new THREE.Mesh(
    mergeGeometries([
      corrugated(HALL.x0, HALL.x1, DOOR_H, HALL.h, CM_FZ),
      corrugated(HALL.x0, -DOOR_HW, 0, DOOR_H, CM_FZ),
      corrugated(DOOR_HW, HALL.x1, 0, DOOR_H, CM_FZ),
    ]),
    new THREE.MeshStandardMaterial({ color: 0xd4e6ee, transparent: true, opacity: 0.26, roughness: 0.08, metalness: 0.4, side: THREE.DoubleSide, depthWrite: false }),
  );
  root.add(glass);

  const p = new Painter(); // outside: window frame, canopy, plaza reliefs
  p.box(CM_WHITE, HALL.x1 - HALL.x0 + 0.4, 0.22, 0.35, 0, HALL.h, CM_FZ);
  p.box(CM_WHITE, 0.25, DOOR_H, 0.3, -DOOR_HW - 0.1, DOOR_H / 2, CM_FZ);
  p.box(CM_WHITE, 0.25, DOOR_H, 0.3, DOOR_HW + 0.1, DOOR_H / 2, CM_FZ);
  p.box(CM_WHITE, HALL.x1 - HALL.x0, 0.2, 0.3, 0, DOOR_H, CM_FZ);
  for (const x of [HALL.x0 + 0.05, HALL.x1 - 0.05]) p.box(CM_WHITE, 0.25, HALL.h, 0.35, x, HALL.h / 2, CM_FZ);
  p.box(0xcfcac0, 4.6, 0.18, 1.8, 0, DOOR_H + 0.25, CM_FZ + 0.9); // the little canopy over the door
  // the plaza's wavy travertine reliefs (low humps, children skate on them), clear of the way in
  const humps: [number, number, number, number][] = [
    [-12.5, 10, 3.4, 4.2],
    [-11.5, 16, 3.0, 2.4],
    [12.5, 10.5, 3.2, 4],
    [11.8, 16.2, 2.8, 2.2],
  ];
  for (const [x, z, sx, sz] of humps) {
    p.blob(TRAVERTINE, 1, x, 0, z, sx, 1.05, sz);
    p.blob(0xe2dbcc, 1, x, 0.05, z + sz * 0.15, sx * 0.7, 0.95, sz * 0.6);
  }
  root.add(p.mesh());

  // —— the hall (Sala Suggia): inward-facing walls (seen through the glass, never from outside), gold walls, stage,
  // organ pipes, red seats, the audience, the orchestra's static parts — one merged mesh with a warm glow
  const hallMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x3a2a18 }); // Lambert: cheaper per pixel (the hall fills the screen)
  const h = new Painter();
  const HD = HALL.z1 - HALL.z0;
  const HZ = (HALL.z0 + HALL.z1) / 2;
  const plane = (w: number, ht: number) => new THREE.PlaneGeometry(w, ht);
  h.add(plane(HALL.x1 - HALL.x0, HD), 0x7a4a28, 0, 0.03, HZ, 0, -Math.PI / 2); // wooden floor
  h.add(plane(HD, HALL.h), 0xc99a4c, HALL.x0, HALL.h / 2, HZ, Math.PI / 2); // left wall (faces +X)
  h.add(plane(HD, HALL.h), 0xc99a4c, HALL.x1, HALL.h / 2, HZ, -Math.PI / 2); // right wall
  h.add(plane(HALL.x1 - HALL.x0, HALL.h), 0xb98a44, 0, HALL.h / 2, HALL.z0); // back wall (behind the stage)
  h.add(plane(HALL.x1 - HALL.x0, HD), 0x6b4a2c, 0, HALL.h - 0.02, HZ, 0, Math.PI / 2); // ceiling (faces down)
  // gold-leaf "wood grain": vertical strips + a dark band low on the side walls
  for (let z = HALL.z0 + 0.8; z < HALL.z1 - 0.4; z += 1.3) {
    for (const s of [-1, 1]) h.box(0xe0b65e, 0.04, HALL.h - 1.2, 0.12, s * (HALL.x1 - 0.03), HALL.h / 2 + 0.3, z);
  }
  for (const s of [-1, 1]) h.box(0x8f5f2e, 0.05, 0.9, HD, s * (HALL.x1 - 0.03), 0.45, HZ);
  // stage + front lip, wind riser, conductor's podium, organ pipes on the back wall
  h.box(0xb07a45, HALL.x1 - HALL.x0, ST_H, ST_Z1 - HALL.z0, 0, ST_H / 2, (ST_Z1 + HALL.z0) / 2);
  h.box(0x5e3a1e, HALL.x1 - HALL.x0, ST_H, 0.06, 0, ST_H / 2, ST_Z1 + 0.02);
  h.box(0x9c6a3a, 5.6, 0.3, 1.9, 0, ST_H + 0.15, -13.0);
  h.box(0x2a2a2a, 0.8, 0.2, 0.8, 0, ST_H + 0.1, -8.85);
  for (let i = 0; i < 17; i++) {
    const x = -4 + i * 0.5;
    const ph = 1.6 + Math.abs(Math.sin(i * 0.55)) * 2.2 + (8 - Math.abs(i - 8)) * 0.18;
    h.cyl(0xd9dde2, 0.13, 0.13, ph, x, 4.4 + ph / 2, HALL.z0 + 0.25, 8);
    h.cone(0xb8bec6, 0.13, 0.25, x, 4.2, HALL.z0 + 0.25, 8);
  }
  h.box(0x8f5f2e, 9, 0.35, 0.3, 0, 4.15, HALL.z0 + 0.2);
  // jewel pedestal in the foyer, by the glass
  const GX = 4.8;
  const GZ = 3.4;
  h.box(0xd9d4c8, 0.8, 0.85, 0.8, GX, 0.42, GZ);

  type Pt = (lx: number, ly: number, lz: number) => THREE.Vector3;
  /** Local frame of a figure at (x, y0, z) turned by yaw (local +Z = where it looks) → hall coordinates. */
  const at = (x: number, y0: number, z: number, yaw: number): Pt => {
    const c = Math.cos(yaw);
    const sn = Math.sin(yaw);
    return (lx, ly, lz) => new THREE.Vector3(x + c * lx + sn * lz, y0 + ly, z - sn * lx + c * lz);
  };
  const part = (pt: Pt, yaw: number, geo: THREE.BufferGeometry, col: number, lx: number, ly: number, lz: number, ry = 0, rx = 0, rz = 0) => {
    const v = pt(lx, ly, lz);
    h.add(geo, col, v.x, v.y, v.z, yaw + ry, rx, rz);
  };
  const B = (sx: number, sy: number, sz: number) => new THREE.BoxGeometry(sx, sy, sz);
  const chairAt = (pt: Pt, yaw: number, col: number, stool = 0) => {
    part(pt, yaw, B(0.46, 0.08, 0.44), col, 0, 0.42 + stool, 0.02);
    part(pt, yaw, B(0.46, 0.55, 0.06), col, 0, 0.72 + stool, -0.2);
    if (stool) part(pt, yaw, B(0.06, 0.42 + stool, 0.06), 0x2a2a2a, 0, (0.42 + stool) / 2, 0.02);
  };
  const seated = (x: number, y0: number, z: number, yaw: number, lk: Look, chair: number, stool = 0): Pt => {
    const pt = at(x, y0, z, yaw);
    chairAt(pt, yaw, chair, stool);
    part(pt, yaw, B(0.34, 0.14, 0.42), lk.legs, 0, 0.52 + stool, 0.14);
    part(pt, yaw, B(0.3, 0.46 + stool, 0.12), lk.legs, 0, (0.46 + stool) / 2, 0.34);
    part(pt, yaw, B(0.4, 0.56, 0.24), lk.cloth, 0, 0.86 + stool, -0.05);
    part(pt, yaw, new THREE.IcosahedronGeometry(0.125, 0), lk.skin, 0, 1.3 + stool, -0.02);
    part(pt, yaw, new THREE.SphereGeometry(0.135, 6, 3, 0, Math.PI * 2, 0, Math.PI * 0.55), lk.hair, 0, 1.31 + stool, -0.04);
    return pt;
  };
  const look = (cloth: number): Look => ({
    cloth,
    skin: CM_SKINS[Math.floor(rng() * CM_SKINS.length)],
    hair: CM_HAIRS[Math.floor(rng() * CM_HAIRS.length)],
    legs: 0x2b2b33,
  });

  // the audience: red seats in two blocks either side of the aisle, ~3/4 taken
  const people: THREE.Vector3[] = [];
  for (const s of [-1, 1]) {
    for (const z of SEAT_Z) {
      for (const sx of SEAT_X) {
        const x = s * sx;
        if (rng() < 0.74) {
          seated(x, 0, z, Math.PI, look(CM_CLOTH[Math.floor(rng() * CM_CLOTH.length)]), 0x9b2335);
          people.push(new THREE.Vector3(x, 0, z));
        } else chairAt(at(x, 0, z, Math.PI), Math.PI, 0x9b2335);
      }
    }
  }

  // the orchestra (in black), in arcs facing the conductor: first violins left, then seconds, violas, cellos right,
  // basses at the back right, flutes + clarinets on the riser at the back
  type Kind = 'vn' | 'va' | 'vc' | 'cb' | 'fl' | 'cl';
  interface Player {
    kind: Kind;
    grp: Grp;
    pt: Pt;
    yaw: number;
    ph: number;
  }
  const players: Player[] = [];
  const seats: [number, number, Kind, Grp][] = [
    [2.3, -72, 'vn', 'vn1'],
    [2.3, -52, 'vn', 'vn1'],
    [2.3, -32, 'vn', 'vn1'],
    [2.3, -12, 'vn', 'vn1'],
    [2.3, 12, 'va', 'va'],
    [2.3, 32, 'va', 'va'],
    [2.3, 54, 'vc', 'vc'],
    [2.3, 74, 'vc', 'vc'],
    [3.6, -70, 'vn', 'vn2'],
    [3.6, -55, 'vn', 'vn2'],
    [3.6, -40, 'vn', 'vn2'],
    [3.6, -25, 'vn', 'vn2'],
    [3.6, 24, 'va', 'va'],
    [3.6, 39, 'va', 'va'],
    [3.6, 55, 'vc', 'vc'],
    [3.6, 71, 'cb', 'vc'],
    [4.75, -21, 'fl', 'wind'],
    [4.75, -8, 'fl', 'wind'],
    [4.75, 8, 'cl', 'wind'],
    [4.75, 21, 'cl', 'wind'],
    [4.9, 50, 'cb', 'vc'],
  ];
  for (const [r, deg, kind, grp] of seats) {
    const a = (deg * Math.PI) / 180;
    const x = r * Math.sin(a);
    const z = -8.4 - r * Math.cos(a);
    const yaw = Math.atan2(-x, -8.85 - z);
    const y0 = ST_H + (kind === 'fl' || kind === 'cl' ? 0.3 : 0);
    const big = kind === 'cb';
    const pt = seated(x, y0, z, yaw, look(0x1d1d22), 0x3a3a3a, big ? 0.28 : 0);
    if (kind === 'vn' || kind === 'va') {
      const k = kind === 'va' ? 1.15 : 1;
      part(pt, yaw, B(0.11 * k, 0.05, 0.34 * k), 0x8a3f17, 0.14, 1.12, 0.18, 0.42, 0.15);
      part(pt, yaw, B(0.03, 0.03, 0.22), 0x2a1a10, 0.24, 1.14, 0.41, 0.42, 0.15);
    } else if (kind === 'vc' || big) {
      part(pt, yaw, B(big ? 0.5 : 0.38, big ? 1.0 : 0.66, big ? 0.22 : 0.17), big ? 0x6a3414 : 0x8a3f17, 0, big ? 0.8 : 0.55, big ? 0.5 : 0.42, 0, -0.2);
      part(pt, yaw, B(0.05, big ? 0.75 : 0.5, 0.05), 0x2a1a10, 0, big ? 1.58 : 1.06, big ? 0.36 : 0.32, 0, -0.2);
      part(pt, yaw, B(0.02, 0.22, 0.02), 0x9a9a9a, 0, 0.1, big ? 0.62 : 0.52);
    }
    players.push({ kind, grp, pt, yaw, ph: rng() * 6 });
  }
  // the conductor: standing on the podium, back to the audience, black tailcoat
  const cpt = at(0, ST_H + 0.2, -8.85, Math.PI);
  part(cpt, Math.PI, B(0.14, 0.82, 0.16), 0x1a1a1f, -0.1, 0.41, 0);
  part(cpt, Math.PI, B(0.14, 0.82, 0.16), 0x1a1a1f, 0.1, 0.41, 0);
  part(cpt, Math.PI, B(0.44, 0.64, 0.26), 0x1a1a1f, 0, 1.14, 0);
  part(cpt, Math.PI, B(0.3, 0.5, 0.06), 0x1a1a1f, 0, 0.72, -0.12); // coat tails
  part(cpt, Math.PI, B(0.12, 0.2, 0.02), 0xf4f4f4, 0, 1.33, 0.13);
  part(cpt, Math.PI, new THREE.IcosahedronGeometry(0.13, 1), 0xe8b98f, 0, 1.62, 0);
  part(cpt, Math.PI, new THREE.SphereGeometry(0.145, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.55), 0xdcdcdc, 0, 1.64, -0.02);

  const hall = h.mesh(hallMat);
  hall.castShadow = false;
  hall.receiveShadow = false;
  root.add(hall);

  // —— the moving parts: arms (2 per musician + conductor), bows (+ baton), wind instruments, clapping hands
  const arms = new THREE.InstancedMesh(new THREE.BoxGeometry(0.085, 1, 0.085), new THREE.MeshStandardMaterial({ color: 0x1d1d22, roughness: 0.9 }), players.length * 2 + 2);
  const nBows = players.filter((pl) => pl.kind !== 'fl' && pl.kind !== 'cl').length + 1;
  const bows = new THREE.InstancedMesh(new THREE.BoxGeometry(0.014, 0.014, 1), new THREE.MeshStandardMaterial({ color: 0xe8e2cf, roughness: 0.6 }), nBows);
  const winds = players.filter((pl) => pl.kind === 'fl' || pl.kind === 'cl');
  const pipes = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.4 }), winds.length);
  winds.forEach((w, i) => pipes.setColorAt(i, new THREE.Color(w.kind === 'fl' ? 0xd8dde3 : 0x1c1c1c)));
  const hands = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.1, 0.08), new THREE.MeshStandardMaterial({ color: 0xe8b98f, roughness: 0.8 }), Math.max(1, people.length));
  for (const m of [arms, bows, pipes, hands]) {
    m.frustumCulled = false;
    root.add(m);
  }
  hands.visible = false;

  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _s = new THREE.Vector3();
  const _d = new THREE.Vector3();
  const _mid = new THREE.Vector3();
  const YA = new THREE.Vector3(0, 1, 0);
  const ZA = new THREE.Vector3(0, 0, 1);
  /** Instance i of `mesh` (a unit-long part along `axis`) stretched from a to b, `thick` × across. */
  const span = (mesh: THREE.InstancedMesh, i: number, a: THREE.Vector3, b: THREE.Vector3, axis: THREE.Vector3, thick = 1) => {
    _d.copy(b).sub(a);
    const len = Math.max(0.01, _d.length());
    _q.setFromUnitVectors(axis, _d.multiplyScalar(1 / len));
    _mid.copy(a).add(b).multiplyScalar(0.5);
    if (axis === YA) _s.set(thick, len, thick);
    else _s.set(thick, thick, len);
    _m.compose(_mid, _q, _s);
    mesh.setMatrixAt(i, _m);
  };

  /** Pose everyone for this moment: beat (−1 = not playing), the piece (which sections play), applause. */
  const VB = new THREE.Vector3(0.91, 0, -0.41); // violin bow direction (figure-local)
  const dir = new THREE.Vector3();
  const pose = (beat: number, piece: CmPiece | null, clap: boolean, t: number) => {
    let ai = 0;
    let bi = 0;
    let wi = 0;
    // where each section's bow is: the stroke flips on every new note
    const stroke = (pl: Player): { k: number; on: boolean } => {
      const line = piece?.lines[pl.grp];
      if (!piece || !line || beat < 0) return { k: 0.5, on: false };
      const b = piece.reps > 1 ? beat % piece.score.beats : beat;
      const i = lastLE(line.s, b + 0.02);
      if (i < 0) return { k: 0.5, on: false };
      const d = Math.max(0.25, line.d[i]);
      const u = Math.min(1, (b - line.s[i]) / d);
      return { k: i % 2 ? 1 - u : u, on: b - line.s[i] < d + 0.6 };
    };
    for (const pl of players) {
      const P = pl.pt;
      const rs = P(-0.21, 1.08, -0.04);
      const ls = P(0.21, 1.08, -0.04);
      if (pl.kind === 'vn' || pl.kind === 'va') {
        const { k } = stroke(pl);
        dir.copy(VB).applyAxisAngle(YA, pl.yaw);
        const hand = P(0.06, 1.13, 0.3).addScaledVector(dir, -(0.08 + 0.42 * k));
        span(arms, ai++, rs, hand, YA);
        span(arms, ai++, ls, P(0.27, 1.14, 0.47), YA);
        span(bows, bi++, hand, hand.clone().addScaledVector(dir, 0.62), ZA);
      } else if (pl.kind === 'vc' || pl.kind === 'cb') {
        const { k } = stroke(pl);
        const big = pl.kind === 'cb';
        dir.set(1, 0, 0).applyAxisAngle(YA, pl.yaw);
        const hand = P(0, big ? 0.8 : 0.52, big ? 0.66 : 0.55).addScaledVector(dir, -(0.1 + 0.45 * k));
        span(arms, ai++, rs, hand, YA);
        span(arms, ai++, ls, P(0.06, big ? 1.45 : 1.05, big ? 0.42 : 0.33), YA);
        span(bows, bi++, hand, hand.clone().addScaledVector(dir, 0.7), ZA);
      } else {
        // winds: instrument up while their line plays, resting on the lap otherwise
        const on = stroke(pl).on;
        const sway = on ? Math.sin(t * 2.2 + pl.ph) * 0.03 : 0;
        if (pl.kind === 'fl') {
          span(pipes, wi++, on ? P(0.02, 1.27 + sway, 0.14) : P(0.3, 0.64, 0.22), on ? P(-0.6, 1.24 + sway, 0.22) : P(-0.3, 0.64, 0.22), YA, 0.02);
          span(arms, ai++, rs, on ? P(-0.45, 1.24, 0.21) : P(-0.15, 0.66, 0.2), YA);
          span(arms, ai++, ls, on ? P(-0.12, 1.25, 0.18) : P(0.15, 0.66, 0.2), YA);
        } else {
          span(pipes, wi++, on ? P(0, 1.25 + sway, 0.13) : P(0.12, 0.56, 0.32), on ? P(0, 0.78 + sway, 0.45) : P(0.12, 1.1, 0.3), YA, 0.028);
          span(arms, ai++, rs, on ? P(0, 0.92, 0.38) : P(0.05, 0.7, 0.3), YA);
          span(arms, ai++, ls, on ? P(0, 1.1, 0.26) : P(0.1, 0.9, 0.3), YA);
        }
      }
    }
    // the conductor: the baton dips on every beat; arms down while the orchestra rests
    const rsC = cpt(-0.23, 1.42, 0);
    const lsC = cpt(0.23, 1.42, 0);
    if (beat >= 0) {
      const ph = beat % 1;
      const bar = (beat % 4) / 4;
      const handR = cpt(-0.34 + 0.14 * Math.sin(bar * Math.PI * 2), 1.22 + 0.32 * Math.sin(Math.PI * ph), 0.4);
      span(arms, ai++, rsC, handR, YA);
      span(arms, ai++, lsC, cpt(0.32 - 0.06 * Math.sin(bar * Math.PI * 2), 1.2 + 0.16 * Math.sin(Math.PI * ph), 0.36), YA);
      dir.set(0.1, 0.45, 1).normalize().applyAxisAngle(YA, Math.PI);
      span(bows, bi++, handR, handR.clone().addScaledVector(dir, 0.42), ZA, 0.8);
    } else {
      const handR = cpt(-0.28, 0.75, 0.05);
      span(arms, ai++, rsC, handR, YA);
      span(arms, ai++, lsC, cpt(0.28, 0.75, 0.05), YA);
      span(bows, bi++, handR, cpt(-0.3, 0.45, 0.15), ZA, 0.8);
    }
    arms.instanceMatrix.needsUpdate = true;
    bows.instanceMatrix.needsUpdate = true;
    pipes.instanceMatrix.needsUpdate = true;
    // the audience claps after each piece
    hands.visible = clap;
    if (clap) {
      people.forEach((pp, i) => {
        const w = Math.abs(Math.sin(t * 13 + i * 1.7));
        _m.compose(_mid.set(pp.x, 1.0 + 0.1 * w, pp.z - 0.24), _q.identity(), _s.set(0.5 + 0.6 * w, 1, 1));
        hands.setMatrixAt(i, _m);
      });
      hands.instanceMatrix.needsUpdate = true;
    }
  };

  const gem = gemMesh(0xf06595, 1.2);
  gem.position.set(GX, 1.4, GZ);
  root.add(gem);

  // —— solids: the building masses either side of / behind the hall, the glass (door open), the seat blocks, the
  // stage, the jewel pedestal, the plaza humps
  F.solid(-14.6, HALL.x0, -17.2, CM_FZ + 0.2);
  F.solid(HALL.x1, 14.6, -17.2, CM_FZ + 0.2);
  F.solid(HALL.x0, HALL.x1, -17.2, HALL.z0);
  F.solid(HALL.x0, -DOOR_HW, CM_FZ - 0.2, CM_FZ + 0.2);
  F.solid(DOOR_HW, HALL.x1, CM_FZ - 0.2, CM_FZ + 0.2);
  for (const s of [-1, 1]) {
    const a = s * (SEAT_X[0] - 0.4);
    const b = s * (SEAT_X[SEAT_X.length - 1] + 0.5);
    F.solid(Math.min(a, b), Math.max(a, b), SEAT_Z[SEAT_Z.length - 1] - 0.45, SEAT_Z[0] + 0.4, 1.2);
  }
  F.solid(HALL.x0, HALL.x1, HALL.z0, ST_Z1, 2.4);
  F.solid(GX - 0.4, GX + 0.4, GZ - 0.4, GZ + 0.4, 0.85);
  for (const [x, z, sx, sz] of humps) F.solid(x - sx * 0.85, x + sx * 0.85, z - sz * 0.85, z + sz * 0.85, 1.05);
  // nothing spawns in the building or the hall
  addNoSpawnZone(F.box(-14.8, 14.8, -17.5, CM_FZ + 0.5));

  // —— the music: Mozart → applause → Vivaldi → applause → Beethoven (the hymn twice) → applause → a short rest
  const pieces = [cmPiece(SCORES[0], 1), cmPiece(SCORES[1], 1), cmPiece(SCORES[2], 2)];
  const segs: CmSeg[] = [];
  let tc = 0;
  pieces.forEach((pc, i) => {
    segs.push({ kind: 'intro', start: tc, end: tc + CM_INTRO, piece: i });
    tc += CM_INTRO;
    segs.push({ kind: 'play', start: tc, end: tc + pc.len, piece: i });
    tc += pc.len;
    segs.push({ kind: 'clap', start: tc, end: tc + CM_CLAP, piece: i });
    tc += CM_CLAP;
  });
  segs.push({ kind: 'rest', start: tc, end: tc + CM_REST, piece: -1 });
  const CYCLE = tc + CM_REST;

  cmOut?.disconnect();
  cmOut = null;
  if (cmTimeListener) window.removeEventListener('rainbow-cdm-time', cmTimeListener);
  let qaOffset = 0;
  // QA (?debug): jump to second `detail` of the cycle
  cmTimeListener = (e: Event) => {
    const want = Number((e as CustomEvent).detail);
    if (!Number.isFinite(want)) return;
    const w = Date.now() / 1000;
    qaOffset = want - (((w % CYCLE) + CYCLE) % CYCLE);
  };
  window.addEventListener('rainbow-cdm-time', cmTimeListener);

  let bus: GainNode | null = null;
  let master: GainNode | null = null;
  let muffle: BiquadFilterNode | null = null;
  let vib: GainNode | null = null;
  let noiseBuf: AudioBuffer | null = null;
  const instIn: Partial<Record<InstName, AudioNode>> = {};
  const ensureAudio = (): AudioContext | null => {
    const ac = audioContext();
    if (!ac) return null;
    if (!bus) {
      const m = ac.createGain();
      m.gain.value = 0;
      master = m;
      muffle = ac.createBiquadFilter();
      muffle.type = 'lowpass';
      muffle.frequency.value = 850;
      bus = ac.createGain();
      // a little hall reverb (generated impulse)
      const conv = ac.createConvolver();
      const len = Math.floor(ac.sampleRate * 1.6);
      const ir = ac.createBuffer(2, len, ac.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.6;
      }
      conv.buffer = ir;
      const wet = ac.createGain();
      wet.gain.value = 0.3;
      bus.connect(muffle);
      bus.connect(conv).connect(wet).connect(muffle);
      muffle.connect(m).connect(ac.destination);
      // one shared vibrato for the strings and the flutes
      const lfo = ac.createOscillator();
      lfo.frequency.value = 5.4;
      vib = ac.createGain();
      vib.gain.value = 9; // cents
      lfo.connect(vib);
      lfo.start();
      for (const n of INST_NAMES) {
        const f = ac.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = INST[n].lp;
        f.connect(bus);
        instIn[n] = f;
      }
      const nl = Math.floor(ac.sampleRate * 0.5);
      noiseBuf = ac.createBuffer(1, nl, ac.sampleRate);
      const nd = noiseBuf.getChannelData(0);
      for (let i = 0; i < nl; i++) nd[i] = Math.random() * 2 - 1;
      cmOut = {
        disconnect() {
          m.gain.value = 0;
          m.disconnect();
          lfo.stop();
        },
      };
    }
    return ac;
  };
  const playNote = (ac: AudioContext, n: CmNote, at: number) => {
    const spec = INST[n.i];
    const dest = instIn[n.i];
    if (!dest) return;
    const g = ac.createGain();
    const att = Math.min(spec.flute ? 0.06 : 0.035, n.d * 0.3);
    const rel = spec.flute ? 0.12 : 0.16;
    const end = at + Math.max(0.06, n.d * 0.94);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(spec.gain, at + att);
    g.gain.setValueAtTime(spec.gain * 0.85, end);
    g.gain.exponentialRampToValueAtTime(0.0001, end + rel);
    g.connect(dest);
    const oscs: OscillatorNode[] = [];
    if (spec.flute) {
      const o = ac.createOscillator();
      o.type = 'sine';
      o.frequency.value = n.f;
      const o2 = ac.createOscillator();
      o2.type = 'triangle';
      o2.frequency.value = n.f * 2;
      const g2 = ac.createGain();
      g2.gain.value = 0.18;
      o.connect(g);
      o2.connect(g2).connect(g);
      oscs.push(o, o2);
    } else {
      for (const det of [-7, 7]) {
        const o = ac.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = n.f;
        o.detune.value = det;
        o.connect(g);
        oscs.push(o);
      }
    }
    for (const o of oscs) {
      if (vib && n.d > 0.3) vib.connect(o.detune);
      o.start(at);
      o.stop(end + rel + 0.05);
    }
  };
  const applause = (ac: AudioContext, at: number, secs: number) => {
    if (!noiseBuf || !bus) return;
    for (let i = 0; i < secs * 30; i++) {
      const t = at + Math.random() * secs * Math.random() ** 0.35;
      const src = ac.createBufferSource();
      src.buffer = noiseBuf;
      const f = ac.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 1000 + Math.random() * 1600;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.06 + Math.random() * 0.06, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
      src.connect(f).connect(g).connect(bus);
      src.start(t, Math.random() * 0.4);
      src.stop(t + 0.06);
    }
  };

  const wall = (): number => Date.now() / 1000 + qaOffset;
  let audioOffset: number | null = null;
  const clock = (ac: AudioContext | null): number => {
    const w = wall();
    if (ac && ac.state === 'running') {
      if (audioOffset === null || Math.abs(ac.currentTime + audioOffset - w) > 0.25) audioOffset = w - ac.currentTime;
      return ac.currentTime + audioOffset;
    }
    audioOffset = null;
    return w;
  };

  const c0 = Math.cos(plot.yaw);
  const s0 = Math.sin(plot.yaw);
  const centre = F.W(0, (HALL.z0 + HALL.z1) / 2);
  const door = F.W(0, CM_FZ + 1.4);
  const say = sayEvery(ctx, 40);
  const INTRO_FLAG = 'casadamusica:intro';
  let segIdx = -1;
  let lastC = -1;
  let evIdx = 0;
  let vol = 0;
  let lastVol = -1;
  let lastCut = -1;
  let posed = false;
  const dbg: Record<string, unknown> = {
    at: [plot.x, plot.z],
    yaw: +plot.yaw.toFixed(2),
    door: xz(door),
    hall: xz(F.W(0, -2)),
    aisle: xz(F.W(0, -7.2)),
    gem: xz(F.W(GX, GZ)),
    glass: xz(F.W(0, CM_FZ + 6)),
    removed: plot.removed,
    cycle: +CYCLE.toFixed(1),
    plan: segs.map((s) => `${s.kind[0]}${s.piece}@${Math.round(s.start)}`).join(' '),
    musicians: players.length,
    audience: people.length,
  };

  return {
    things: [
      kit.diamondAt(ctx, `gem:${ctx.city()}:casadamusica`, F.W(GX, GZ), gem),
      {
        object: shell,
        position: door,
        radius: 2.2,
        interact() {
          if (!ctx.flag(INTRO_FLAG)) {
            ctx.setFlag(INTRO_FLAG, 1);
            ctx.say(['É a Casa da Música!', 'Está a dar um concerto de música clássica.']);
            return;
          }
          const sg = segs[segIdx];
          if (sg && sg.piece >= 0 && sg.kind !== 'clap') say([`Está a tocar ${pieces[sg.piece].score.composer}!`]);
        },
        update() {
          const ac = ensureAudio();
          const now = clock(ac);
          const k = Math.floor(now / CYCLE);
          const c = now - k * CYCLE;
          const base = k * CYCLE;
          const dx = ctx.player.x - plot.x;
          const dz = ctx.player.z - plot.z;
          const lx = c0 * dx - s0 * dz;
          const lz = s0 * dx + c0 * dz;
          const inside = lx > HALL.x0 && lx < HALL.x1 && lz > HALL.z0 && lz < HALL.z1;
          cmInside = inside;
          cmSeen = performance.now();
          const dist = Math.hypot(ctx.player.x - centre.x, ctx.player.z - centre.z);
          const paused = ctx.isPaused();

          // volume: clear inside, muffled outside and fading with distance, silent far away / in the pause
          const target = paused ? 0 : inside ? 1 : Math.max(0, 1 - dist / 62) * 0.38;
          const cut = inside ? 14000 : 850;
          if (ac && master && muffle) {
            if (Math.abs(target - lastVol) > 0.01) {
              master.gain.setTargetAtTime(target, ac.currentTime, paused ? 0.02 : 0.3);
              lastVol = target;
            }
            if (cut !== lastCut) {
              muffle.frequency.setTargetAtTime(cut, ac.currentTime, 0.25);
              lastCut = cut;
            }
          }
          vol = target;

          // a new part of the concert: announce the piece, applause (only when reached naturally)
          let si = segs.findIndex((s) => c >= s.start && c < s.end);
          if (si < 0) si = segs.length - 1;
          const sg = segs[si];
          const jumped = lastC < 0 || (c - lastC + CYCLE) % CYCLE > 2;
          if (si !== segIdx || jumped) {
            const fresh = si !== segIdx && !jumped && c - sg.start < 1.5;
            segIdx = si;
            if (sg.kind === 'play') {
              const ev = pieces[sg.piece].notes;
              evIdx = 0;
              while (evIdx < ev.length && sg.start + ev[evIdx].t < c - 0.05) evIdx++;
            }
            const near = !paused && (inside || dist < 26);
            if (fresh && sg.kind === 'intro' && near) ctx.say([`Agora: ${pieces[sg.piece].score.composer}!`]);
            if (fresh && sg.kind === 'clap' && ac && vol > 0) applause(ac, ac.currentTime + 0.05, CM_CLAP - 1.5);
          }
          lastC = c;

          // notes: scheduled a little ahead on the audio clock; nothing at all when she's far away
          let beat = -1;
          if (sg.kind === 'play') {
            const pc = pieces[sg.piece];
            const ev = pc.notes;
            while (evIdx < ev.length && sg.start + ev[evIdx].t <= c + 0.3) {
              const n = ev[evIdx++];
              const atC = sg.start + n.t;
              if (ac && vol > 0.005 && audioOffset !== null && atC >= c - 0.05) playNote(ac, n, Math.max(ac.currentTime, base + atC - audioOffset));
            }
            const b = (c - sg.start) / pc.spb;
            if (b < pc.reps * pc.score.beats) beat = b;
          }

          dbg.state = sg.kind;
          dbg.piece = sg.piece >= 0 ? pieces[sg.piece].score.composer : null;
          dbg.cycleT = +c.toFixed(1);
          dbg.beat = +beat.toFixed(2);
          dbg.inside = inside;
          dbg.vol = +vol.toFixed(2);
          dbg.audio = !!master;
          dbg.next = evIdx;

          // the animation only when she's around to see it
          if (dist > 75 && posed) return;
          posed = true;
          pose(beat, sg.kind === 'play' ? pieces[sg.piece] : null, sg.kind === 'clap', c);
        },
      } satisfies Interactable,
    ],
    debug: dbg,
  };
}

/* ------------------------------------------------------------------ builder */

/**
 * Keep the way in free: placeholder buildings between the plot's front edge and the street are cleared (a strip
 * half `hw` wide), so the façade is seen from the street and nothing stands right in front of it (as in Paris).
 */
function clearFront(world: World, obstacles: Obstacle[], plot: Plot, hd: number, hw: number): void {
  const F = frame(plot, obstacles);
  let d = 0;
  while (d < 40 && !onRoad(F.W(0, hd + d + 0.5).x, F.W(0, hd + d + 0.5).z)) d += 1;
  world.clearArea(F.box(-hw, hw, hd - 1, hd + Math.min(d, 40) + 1), 1);
}

/** Ponte D. Luís I + Igreja do Carmo + Casa da Música, placed after the Clérigos (which stays in landmarks.ts). */
export function buildPortoExtras(
  scene: THREE.Scene,
  obstacles: Obstacle[],
  rng: () => number,
  ctx: GameCtx,
  world: World,
  kit: CityKit,
  away0: { x: number; z: number }[],
): { things: Interactable[]; debug: Record<string, unknown>; spots: Record<string, { x: number; z: number }> } {
  const things: Interactable[] = [];
  const debug: Record<string, unknown> = {};
  const spots: Record<string, { x: number; z: number }> = {};
  const failed: string[] = [];
  const G = plotGuards(world, obstacles);
  const away: { x: number; z: number; d: number }[] = away0.map((a) => ({ ...a, d: 30 }));

  const po =
    pickEdgePlot(world, obstacles, rng, PO_HW, PO_HD, { ideal: 115, away }) ??
    pickEdgePlot(world, obstacles, rng, PO_HW, PO_HD, { ideal: 115, away, margin: 1.5 });
  if (po) {
    G.guard(po, PO_HW, PO_HD);
    const r = buildBridge(scene, obstacles, po, ctx, kit, world, rng);
    things.push(...r.things);
    debug.ponte = r.debug;
    spots.ponte = { x: po.x, z: po.z };
    away.push({ x: po.x, z: po.z, d: 45 });
  } else failed.push('ponte');

  const ca = pickPlot(world, obstacles, rng, CA_HW, CA_HD, { ideal: 45, away }) ?? pickPlot(world, obstacles, rng, CA_HW, CA_HD, { ideal: 45, away, margin: 1.5 });
  if (ca) {
    G.guard(ca, CA_HW, CA_HD);
    clearFront(world, obstacles, ca, CA_HD, CA_HW); // nothing standing right in front of the façade
    const r = buildCarmo(scene, obstacles, ca, ctx, kit);
    things.push(...r.things);
    debug.carmo = r.debug;
    spots.carmo = { x: ca.x, z: ca.z };
    away.push({ x: ca.x, z: ca.z, d: 40 });
  } else failed.push('carmo');

  const cm =
    pickPlot(world, obstacles, rng, CM_HW, CM_HD, { ideal: 70, away }) ?? pickPlot(world, obstacles, rng, CM_HW, CM_HD, { ideal: 70, away, margin: 1.5 });
  if (cm) {
    G.guard(cm, CM_HW, CM_HD);
    clearFront(world, obstacles, cm, CM_HD, 8);
    const r = buildCasaDaMusica(scene, obstacles, cm, ctx, kit, rng);
    things.push(...r.things);
    debug.casadamusica = r.debug;
    spots.casadamusica = { x: cm.x, z: cm.z };
  } else failed.push('casadamusica');

  G.release();
  if (failed.length) debug.failed = failed;
  return { things, debug, spots };
}
