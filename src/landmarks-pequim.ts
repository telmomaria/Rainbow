import * as THREE from 'three';
import { tone } from './audio';
import type { GameCtx } from './gamectx';
import { frame, paving, Painter, pickPlot, plotGuards, plotRoot, profileGeo, sayEvery, vcMat, xz, type CityKit, type Plot } from './landmarks-kit';
import { gemMesh } from './places';
import { onRoad, type Interactable, type Obstacle, type World } from './world';

/**
 * Pequim — o Palácio Imperial (a Cidade Proibida), além da Grande Muralha (Telmo, 2026-12-07). Construído depois da
 * muralha (landmarks.ts), longe dela.
 *
 *  - Muralha vermelha à volta com telhado de telha amarela e torres nos cantos.
 *  - À frente, a porta (Porta do Meridiano / da Paz Celestial): base vermelha com 5 portas em arco (só a do meio está
 *    aberta, as outras são portas vermelhas com pregos dourados) e, por cima, o pavilhão de colunas vermelhas com
 *    telhado duplo amarelo de beirais curvados para cima. Leões de bronze de cada lado da porta.
 *  - Lá dentro, a praça com o Rio da Água Dourada (canal curvo com balaustrada de mármore branco) e 5 pontes.
 *  - Ao fundo, o Salão da Harmonia Suprema sobre três terraços de mármore branco, escadaria com a rampa do dragão
 *    ao meio, colunas vermelhas, telhado duplo amarelo; incensários e leões à frente.
 *
 * Interação (sem UI): passar a porta do meio = gongo grave + narradora; chegar ao fundo da escadaria = as lanternas
 * vermelhas acendem e as portas do salão abrem-se; clique/Enter na escadaria = sobe ao terraço (towerClimb), joia num
 * pedestal ao lado dela (`gem:Pequim:palacio`).
 *
 * Uma malha (cores por vértice) para o palácio, outra para a escadaria (é o que se clica para subir), e à parte só o
 * que se mexe/acende (portas, lanternas, joia).
 */

const HW = 19;
const HD = 24;

const RED = 0x9e2a1f; // wall oxblood
const RED_D = 0x7d1f17;
const COL = 0xb3261b; // columns / doors
const YEL = 0xe8b62c; // glazed tiles
const YEL_D = 0xbf8f18;
const MARBLE = 0xf2f0ea;
const MARBLE_D = 0xd6d2c6;
const BRONZE = 0x5a4528;
const BRONZE_D = 0x3d2f1c;
const GOLD = 0xd8a92a;
const TEAL = 0x2c6e68; // painted brackets under the eaves
const BLUE = 0x2f4f8c;
const PAVE = 0xb8b0a1;
const WATER = 0x3b7d78;
const DARK = 0x24140c;

// front gate (local z range) and the hall terrace
const GZ0 = 16;
const GZ1 = 21.4;
const GATE_HW = 11;
const GATE_H = 6.5;
const PASS = 1.6; // half width of the middle passage
const PASS_H = 4.6;
const TER_Y = 3; // top terrace height
const STAIR_Z0 = -1.5; // bottom step (front)
const STAIR_Z1 = -9; // top of the stairs (front of the top terrace)
const STAIR_N = 12;
const GEM_X = 2;
const GEM_Z = -10.2;

/** Golden Water River: centre line z(x) — bows towards the gate. */
const canalZ = (x: number): number => 8 + 3 * (1 - (x / 17) ** 2);
const CANAL_HW = 1.3;
const BRIDGES: [number, number][] = [
  [0, 1.7],
  [-5, 1.1],
  [5, 1.1],
  [-10.5, 1.1],
  [10.5, 1.1],
];

/* ------------------------------------------------------------------ geometry helpers */

/** Rectangular frustum (half sizes bottom bw×bd → top tw×td), y from 0 to h; faces wound outward. */
function rectFrustumGeo(bw: number, bd: number, tw: number, td: number, h: number): THREE.BufferGeometry {
  const B = [
    [-bw, 0, -bd],
    [bw, 0, -bd],
    [bw, 0, bd],
    [-bw, 0, bd],
  ];
  const T = [
    [-tw, h, -td],
    [tw, h, -td],
    [tw, h, td],
    [-tw, h, td],
  ];
  const pos: number[] = [];
  const c = new THREE.Vector3(0, h / 2, 0);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const d = new THREE.Vector3();
  const tri = (p: number[], q: number[], r: number[]) => {
    a.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    b.set(r[0] - p[0], r[1] - p[1], r[2] - p[2]);
    const n = a.clone().cross(b);
    if (n.lengthSq() < 1e-10) return;
    d.set((p[0] + q[0] + r[0]) / 3, (p[1] + q[1] + r[1]) / 3, (p[2] + q[2] + r[2]) / 3).sub(c);
    if (n.dot(d) < 0) [q, r] = [r, q];
    pos.push(...p, ...q, ...r);
  };
  const quad = (p: number[], q: number[], r: number[], s: number[]) => {
    tri(p, q, r);
    tri(p, r, s);
  };
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    quad(B[i], B[j], T[j], T[i]);
  }
  quad(T[0], T[1], T[2], T[3]);
  quad(B[0], B[1], B[2], B[3]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * Hip roof with the Chinese curve: flat near the eaves, steep near the ridge, corners turned up, a ridge with end
 * ornaments. Eaves half sizes hw × hd at y0, ridge at y0 + h. `skirt` = only the lower part (lower roof of a
 * double-eaved hall: the upper storey stands on it).
 */
function hipRoof(p: Painter, cx: number, cz: number, hw: number, hd: number, y0: number, h: number, skirt = false): void {
  const F = skirt ? [0, 0.22, 0.42] : [0, 0.25, 0.5, 0.75, 1];
  const yOf = (f: number) => y0 + h * f ** 1.7;
  for (let i = 0; i < F.length - 1; i++) {
    const f0 = F[i];
    const f1 = F[i + 1];
    const bw = hw - f0 * hd;
    const bd = hd - f0 * hd;
    const tw = Math.max(0.05, hw - f1 * hd);
    const td = Math.max(0.06, hd - f1 * hd);
    p.add(rectFrustumGeo(bw, bd, tw, td, yOf(f1) - yOf(f0)), i % 2 ? YEL_D : YEL, cx, yOf(f0), cz);
  }
  // painted bracket band under the eaves
  p.add(rectFrustumGeo(hw - 0.5, hd - 0.5, hw - 0.7, hd - 0.7, 0.45), TEAL, cx, y0 - 0.45, cz);
  // corners turned up
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      p.box(YEL_D, 0.3, 0.18, 1.3, cx + sx * (hw + 0.05), y0 + 0.28, cz + sz * (hd + 0.05), Math.atan2(sx, sz), -0.55);
      p.ball(YEL, 0.14, cx + sx * (hw + 0.45), y0 + 0.62, cz + sz * (hd + 0.45));
    }
  }
  if (skirt) return;
  // ridge + end ornaments (the curled «chiwen»)
  const rl = Math.max(0.6, hw - hd) * 2 + 0.3;
  const ry = y0 + h;
  p.box(YEL_D, rl, 0.4, 0.4, cx, ry + 0.12, cz);
  for (const s of [-1, 1]) {
    p.box(YEL_D, 0.35, 1.0, 0.45, cx + s * (rl / 2), ry + 0.55, cz);
    p.box(YEL_D, 0.55, 0.3, 0.45, cx + s * (rl / 2 - 0.2), ry + 1.0, cz);
  }
  // little beasts along the hips (a row of bumps on each corner ridge)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (let k = 1; k <= 3; k++) {
        const f = 0.12 * k;
        p.ball(YEL_D, 0.13, cx + sx * (hw - f * hd), yOf(f) + 0.15, cz + sz * (hd - f * hd));
      }
    }
  }
}

/** A seated guardian lion (bronze) on a stone pedestal, facing local +Z rotated by `ry`. */
function lion(p: Painter, x: number, z: number, ry: number, female = false): void {
  const W = (lx: number, lz: number): [number, number] => [x + lx * Math.cos(ry) + lz * Math.sin(ry), z - lx * Math.sin(ry) + lz * Math.cos(ry)];
  p.box(MARBLE_D, 1.2, 0.9, 1.7, x, 0.45, z, ry);
  p.box(MARBLE, 1.35, 0.15, 1.85, x, 0.97, z, ry);
  const y = 1.05;
  let [a, b] = W(0, -0.25);
  p.blob(BRONZE, 0.45, a, y + 0.55, b, 1, 1.35, 1.1); // body (sitting up)
  [a, b] = W(0, 0.2);
  p.ball(BRONZE, 0.42, a, y + 1.35, b, 1, 1); // head + mane
  for (let i = 0; i < 7; i++) {
    const ang = (i / 7) * Math.PI * 2;
    [a, b] = W(Math.cos(ang) * 0.38, 0.05 + Math.sin(ang) * 0.05);
    p.ball(BRONZE_D, 0.14, a, y + 1.35 + Math.sin(ang) * 0.36, b); // curls
  }
  [a, b] = W(0, 0.55);
  p.blob(BRONZE_D, 0.18, a, y + 1.25, b, 1.2, 0.8, 0.8); // muzzle
  for (const s of [-1, 1]) {
    [a, b] = W(s * 0.17, 0.58);
    p.ball(GOLD, 0.06, a, y + 1.45, b); // eyes
    [a, b] = W(s * 0.25, 0.35);
    p.box(BRONZE, 0.2, 0.75, 0.22, a, y + 0.38, b, ry); // front legs
  }
  // the ball (male) or the cub (female) under a paw
  [a, b] = W(0.42, 0.45);
  if (female) p.blob(BRONZE, 0.17, a, y + 0.17, b, 1.2, 0.9, 1);
  else p.ball(GOLD, 0.2, a, y + 0.2, b, 1, 1);
}

/** Bronze incense burner: three legs, round pot, lid with a little roof. */
function incense(p: Painter, x: number, z: number): void {
  p.box(MARBLE_D, 1.4, 0.35, 1.4, x, 0.17, z);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    p.cyl(BRONZE_D, 0.07, 0.09, 0.6, x + Math.cos(a) * 0.38, 0.62, z + Math.sin(a) * 0.38, 6);
  }
  p.blob(BRONZE, 0.55, x, 1.15, z, 1, 0.7, 1);
  p.cyl(BRONZE_D, 0.5, 0.55, 0.12, x, 1.52, z, 10);
  p.cone(BRONZE, 0.55, 0.55, x, 1.85, z, 8);
  p.ball(GOLD, 0.1, x, 2.18, z);
  for (const s of [-1, 1]) p.box(BRONZE_D, 0.08, 0.35, 0.3, x + s * 0.6, 1.4, z);
}

/** A closed red door in an arch (front face at z, facing +Z when dir = 1): gold studs in rows. */
function closedArch(p: Painter, x: number, z: number, w: number, h: number, dir: number): void {
  const r = w / 2;
  p.box(RED_D, w + 0.3, h - r + 0.15, 0.08, x, (h - r) / 2, z + dir * 0.02);
  p.cyl(RED_D, r + 0.15, r + 0.15, 0.08, x, h - r, z + dir * 0.02, 12, 0, Math.PI / 2);
  p.box(COL, w, h - r, 0.1, x, (h - r) / 2, z + dir * 0.06);
  p.cyl(COL, r, r, 0.1, x, h - r, z + dir * 0.06, 12, 0, Math.PI / 2);
  p.box(DARK, 0.05, h - r, 0.12, x, (h - r) / 2, z + dir * 0.07);
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 3; j++) {
      for (const s of [-1, 1]) p.ball(GOLD, 0.06, x + s * (0.18 + j * ((r - 0.3) / 2)), 0.5 + i * ((h - r - 0.8) / 3), z + dir * 0.13);
    }
  }
}

/** A white marble balustrade from (x0, z0) to (x1, z1) at height y. */
function balustrade(p: Painter, x0: number, z0: number, x1: number, z1: number, y: number, h = 0.75): void {
  const L = Math.hypot(x1 - x0, z1 - z0);
  if (L < 0.05) return;
  const ry = Math.atan2(-(z1 - z0), x1 - x0);
  p.box(MARBLE, L, 0.12, 0.18, (x0 + x1) / 2, y + h, (z0 + z1) / 2, ry);
  p.box(MARBLE_D, L, 0.12, 0.16, (x0 + x1) / 2, y + 0.1, (z0 + z1) / 2, ry);
  const n = Math.max(1, Math.round(L / 1.4));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    p.box(MARBLE, 0.18, h + 0.15, 0.18, x0 + (x1 - x0) * t, y + (h + 0.15) / 2, z0 + (z1 - z0) * t);
  }
}

/* ------------------------------------------------------------------ the palace */

function buildPalace(scene: THREE.Scene, obstacles: Obstacle[], plot: Plot, ctx: GameCtx, kit: CityKit) {
  const root = plotRoot(scene, plot);
  root.userData.landmark = 'palacio';
  const F = frame(plot, obstacles);
  paving(root, HW * 2, HD * 2, PAVE);
  const p = new Painter();

  // —— outer wall (red, yellow tiled coping) with corner towers
  const WALL_H = 4.6;
  const wall = (x0: number, x1: number, z0: number, z1: number) => {
    p.box(RED, x1 - x0, WALL_H, z1 - z0, (x0 + x1) / 2, WALL_H / 2, (z0 + z1) / 2);
    p.box(MARBLE_D, x1 - x0 + 0.1, 0.35, z1 - z0 + 0.1, (x0 + x1) / 2, 0.17, (z0 + z1) / 2);
    const alongX = x1 - x0 > z1 - z0;
    if (alongX) p.gable(YEL, x1 - x0 + 0.4, z1 - z0 + 0.9, 0.7, (x0 + x1) / 2, WALL_H, (z0 + z1) / 2);
    else p.gable(YEL, z1 - z0 + 0.4, x1 - x0 + 0.9, 0.7, (x0 + x1) / 2, WALL_H, (z0 + z1) / 2, Math.PI / 2);
    F.solid(x0, x1, z0, z1);
  };
  const T = 1.2;
  wall(-HW, HW, -HD, -HD + T); // back
  wall(-HW, -HW + T, -HD + T, GZ1); // left
  wall(HW - T, HW, -HD + T, GZ1); // right
  wall(GATE_HW, HW - T, GZ1 - T, GZ1); // front, right of the gate
  wall(-HW + T, -GATE_HW, GZ1 - T, GZ1); // front, left of the gate
  for (const [cx, cz] of [
    [-HW + 0.6, -HD + 0.6],
    [HW - 0.6, -HD + 0.6],
    [-HW + 0.6, GZ1 - 0.6],
    [HW - 0.6, GZ1 - 0.6],
  ]) {
    p.box(RED, 3, 2.2, 3, cx, WALL_H + 1.1, cz);
    p.box(DARK, 1.0, 1.2, 3.05, cx, WALL_H + 1.0, cz);
    p.box(DARK, 3.05, 1.2, 1.0, cx, WALL_H + 1.0, cz);
    hipRoof(p, cx, cz, 2.3, 2.3, WALL_H + 2.6, 1.6);
  }

  // —— the gate: red base with the middle passage cut through, 4 closed arched doors, pavilion on top
  {
    const s = new THREE.Shape();
    s.moveTo(-GATE_HW, 0);
    s.lineTo(-PASS, 0);
    s.lineTo(-PASS, PASS_H - PASS);
    s.absarc(0, PASS_H - PASS, PASS, Math.PI, 0, true);
    s.lineTo(PASS, 0);
    s.lineTo(GATE_HW, 0);
    s.lineTo(GATE_HW, GATE_H);
    s.lineTo(-GATE_HW, GATE_H);
    s.lineTo(-GATE_HW, 0);
    const geo = new THREE.ExtrudeGeometry(s, { depth: GZ1 - GZ0, bevelEnabled: false, curveSegments: 10 });
    p.add(geo, RED, 0, 0, GZ0);
  }
  p.box(MARBLE_D, GATE_HW * 2 + 0.3, 0.35, GZ1 - GZ0 + 0.3, 0, GATE_H + 0.17, (GZ0 + GZ1) / 2); // top slab edge
  // frame of the middle passage (gold-studded open doors folded back inside)
  for (const dir of [1, -1]) {
    const z = dir > 0 ? GZ1 : GZ0;
    p.box(MARBLE_D, 0.3, PASS_H - PASS, 0.12, -PASS - 0.15, (PASS_H - PASS) / 2, z + dir * 0.04);
    p.box(MARBLE_D, 0.3, PASS_H - PASS, 0.12, PASS + 0.15, (PASS_H - PASS) / 2, z + dir * 0.04);
    for (const [x, w, h] of [
      [-4.6, 2.0, 3.7],
      [4.6, 2.0, 3.7],
      [-8.2, 1.6, 3.1],
      [8.2, 1.6, 3.1],
    ]) {
      closedArch(p, x, z, w, h, dir);
    }
    // marble balustrade along the top of the base
    balustrade(p, -GATE_HW + 0.2, z - dir * 0.15, GATE_HW - 0.2, z - dir * 0.15, GATE_H + 0.35, 0.6);
  }
  // the gate's own studded doors, open, against the passage walls
  for (const s of [-1, 1]) {
    p.box(COL, 0.08, PASS_H - PASS - 0.1, 1.5, s * (PASS - 0.05), (PASS_H - PASS) / 2, GZ1 - 0.9);
  }
  // pavilion on top: 12 red columns front and back, a body with lattice doors, double roof
  {
    const y0 = GATE_H + 0.35;
    const zc = (GZ0 + GZ1) / 2;
    p.box(MARBLE, 19.6, 0.3, GZ1 - GZ0 - 0.4, 0, y0 + 0.15, zc);
    const colH = 3.7;
    for (let i = 0; i < 12; i++) {
      const x = -9 + (i * 18) / 11;
      for (const z of [GZ0 + 0.55, GZ1 - 0.55]) p.cyl(COL, 0.22, 0.24, colH, x, y0 + 0.3 + colH / 2, z, 8);
    }
    p.box(COL, 17.4, colH, GZ1 - GZ0 - 2.4, 0, y0 + 0.3 + colH / 2, zc);
    for (let i = 0; i < 11; i++) {
      const x = -9 + ((i + 0.5) * 18) / 11;
      for (const s of [-1, 1]) p.box(i % 2 ? RED_D : 0x8c3a22, 1.1, 2.6, 0.06, x, y0 + 1.75, zc + s * ((GZ1 - GZ0 - 2.4) / 2 + 0.03));
    }
    // painted beam above the columns
    p.box(BLUE, 19, 0.45, GZ1 - GZ0 - 0.6, 0, y0 + 0.3 + colH + 0.1, zc);
    const ry = y0 + 0.3 + colH + 0.35;
    hipRoof(p, 0, zc, 10.6, (GZ1 - GZ0) / 2 + 1.0, ry + 0.45, 2.0, true);
    p.box(COL, 15.4, 1.3, GZ1 - GZ0 - 2.6, 0, ry + 1.15, zc);
    p.box(TEAL, 15.6, 0.3, GZ1 - GZ0 - 2.4, 0, ry + 1.7, zc);
    hipRoof(p, 0, zc, 9.4, (GZ1 - GZ0) / 2 + 0.5, ry + 2.2, 2.6);
  }
  F.solid(-GATE_HW, -PASS, GZ0, GZ1);
  F.solid(PASS, GATE_HW, GZ0, GZ1);
  // gate lions (outside, either side of the middle door)
  lion(p, -3.4, GZ1 + 1.4, 0, true);
  lion(p, 3.4, GZ1 + 1.4, 0);
  F.solid(-4.1, -2.7, GZ1 + 0.5, GZ1 + 2.3, 2.5);
  F.solid(2.7, 4.1, GZ1 + 0.5, GZ1 + 2.3, 2.5);

  // —— the Golden Water River: curved canal, marble kerbs and balustrades, five bridges
  const inBridge = (x: number, m = 0) => BRIDGES.some(([bx, bh]) => Math.abs(x - bx) < bh + m);
  const CX = HW - T - 0.1;
  const STEP = 0.5;
  for (let x = -CX; x < CX - 1e-6; x += STEP) {
    const x1 = Math.min(CX, x + STEP);
    const z0 = canalZ(x);
    const z1 = canalZ(x1);
    const L = Math.hypot(x1 - x, z1 - z0) + 0.04;
    const ry = Math.atan2(-(z1 - z0), x1 - x);
    const mx = (x + x1) / 2;
    const mz = (z0 + z1) / 2;
    // normal (pointing +Z side)
    const nl = Math.hypot(z1 - z0, x1 - x);
    const nx = -(z1 - z0) / nl;
    const nz = (x1 - x) / nl;
    p.box(WATER, L, 0.06, CANAL_HW * 2, mx, 0.04, mz, ry);
    for (const s of [-1, 1]) {
      const ex = mx + nx * s * (CANAL_HW + 0.15);
      const ez = mz + nz * s * (CANAL_HW + 0.15);
      p.box(MARBLE_D, L, 0.3, 0.3, ex, 0.15, ez, ry);
      if (!inBridge(mx, 0.1)) {
        p.box(MARBLE, L, 0.12, 0.16, ex, 0.95, ez, ry);
        if (Math.round((x + CX) / STEP) % 3 === 0) p.box(MARBLE, 0.18, 0.95, 0.18, ex, 0.55, ez);
      }
    }
  }
  for (const [bx, bh] of BRIDGES) {
    const zc = canalZ(bx);
    const len = CANAL_HW * 2 + 1.4;
    // gentle hump (kept low: she walks over it)
    p.add(
      profileGeo(
        [
          [-len / 2, 0],
          [len / 2, 0],
          [len / 2 - 0.8, 0.14],
          [0, 0.2],
          [-len / 2 + 0.8, 0.14],
        ],
        bh * 2,
      ),
      MARBLE,
      bx,
      0.02,
      zc,
    );
    for (const s of [-1, 1]) {
      const x = bx + s * (bh + 0.05);
      balustrade(p, x, zc - len / 2, x, zc - 0.6, 0.1, 0.75);
      balustrade(p, x, zc - 0.6, x, zc + 0.6, 0.3, 0.75);
      balustrade(p, x, zc + 0.6, x, zc + len / 2, 0.1, 0.75);
    }
  }
  // canal solids: everything except the bridge decks
  {
    const free: [number, number][] = [];
    const cuts = BRIDGES.map(([bx, bh]) => [bx - bh, bx + bh] as [number, number]).sort((a, b) => a[0] - b[0]);
    let x0 = -CX;
    for (const [a, b] of cuts) {
      free.push([x0, a]);
      x0 = b;
    }
    free.push([x0, CX]);
    for (const [a, b] of free) {
      const n = Math.max(1, Math.ceil((b - a) / 1));
      for (let i = 0; i < n; i++) {
        const u0 = a + ((b - a) * i) / n;
        const u1 = a + ((b - a) * (i + 1)) / n;
        const zs = [canalZ(u0), canalZ(u1)];
        F.solid(u0, u1, Math.min(...zs) - CANAL_HW - 0.3, Math.max(...zs) + CANAL_HW + 0.3, 1.1);
      }
    }
    // bridge parapets (keep her on the deck)
    for (const [bx, bh] of BRIDGES) {
      const zc = canalZ(bx);
      for (const s of [-1, 1]) F.solid(bx + s * bh - 0.15, bx + s * bh + 0.15, zc - CANAL_HW - 0.3, zc + CANAL_HW + 0.3, 1.1);
    }
  }

  // —— three marble terraces, the stairs with the dragon carriageway, the Hall of Supreme Harmony
  const tiers: [number, number, number, number][] = [
    [14, -19.2, -6, 1],
    [12.6, -18.6, -7.5, 2],
    [11.2, -18, -9, TER_Y],
  ];
  for (const [hx, z0, z1, h] of tiers) {
    const yb = h - 1;
    p.box(MARBLE_D, hx * 2, 0.85, z1 - z0, 0, yb + 0.42, (z0 + z1) / 2);
    p.box(MARBLE, hx * 2 + 0.2, 0.15, z1 - z0 + 0.2, 0, h - 0.07, (z0 + z1) / 2);
    // balustrades round each tier (a gap where the stairs come up)
    const y = h;
    balustrade(p, -hx + 0.1, z1 - 0.1, -2.7, z1 - 0.1, y, 0.6);
    balustrade(p, 2.7, z1 - 0.1, hx - 0.1, z1 - 0.1, y, 0.6);
    balustrade(p, -hx + 0.1, z0 + 0.1, hx - 0.1, z0 + 0.1, y, 0.6);
    balustrade(p, -hx + 0.1, z0 + 0.1, -hx + 0.1, z1 - 0.1, y, 0.6);
    balustrade(p, hx - 0.1, z0 + 0.1, hx - 0.1, z1 - 0.1, y, 0.6);
    // little drain heads (the dragon heads round the real terraces)
    for (let x = -hx + 0.6; x <= hx - 0.6; x += 1.4) if (Math.abs(x) > 3) p.box(MARBLE_D, 0.18, 0.18, 0.4, x, yb + 0.8, z1 + 0.2);
  }
  F.solid(-14, 14, -19.2, -6);

  // hall
  {
    const y0 = TER_Y;
    const hz0 = -16.6;
    const hz1 = -12.4;
    const colH = 4.6;
    p.box(RED, 17, colH, hz1 - hz0, 0, y0 + colH / 2, (hz0 + hz1) / 2);
    // lattice doors / windows between the columns (front), dark doorway in the middle
    for (let i = 0; i < 9; i++) {
      const x = -8.5 + ((i + 0.5) * 17) / 9;
      if (i === 4) {
        p.box(DARK, 1.8, 3.4, 0.06, x, y0 + 1.7, hz1 + 0.03);
        // throne in the dark, glimpsed when the doors open
        p.box(GOLD, 0.9, 0.9, 0.5, x, y0 + 0.75, hz1 + 0.07);
        p.box(GOLD, 1.1, 1.4, 0.06, x, y0 + 1.5, hz1 + 0.05);
        continue;
      }
      p.box(0x8c3a22, 1.5, 3.3, 0.06, x, y0 + 1.75, hz1 + 0.03);
      for (let k = 0; k < 5; k++) p.box(GOLD, 1.3, 0.05, 0.08, x, y0 + 0.6 + k * 0.6, hz1 + 0.07);
    }
    for (let i = 0; i < 10; i++) {
      const x = -8.5 + (i * 17) / 9;
      p.cyl(COL, 0.27, 0.3, colH, x, y0 + colH / 2, -11.4, 10);
      p.cyl(MARBLE, 0.4, 0.4, 0.15, x, y0 + 0.07, -11.4, 10);
    }
    // painted beams over the porch
    p.box(BLUE, 17.6, 0.45, 0.4, 0, y0 + colH + 0.1, -11.4);
    p.box(TEAL, 17.6, 0.3, 5.6, 0, y0 + colH + 0.4, -14);
    p.box(GOLD, 1.6, 0.9, 0.1, 0, y0 + colH - 0.2, -11.15); // name board
    p.box(BLUE, 1.4, 0.7, 0.12, 0, y0 + colH - 0.2, -11.12);
    const ry = y0 + colH + 0.55;
    hipRoof(p, 0, -14, 10.4, 4.4, ry + 0.45, 2.4, true);
    p.box(COL, 15, 1.4, 3.8, 0, ry + 1.2, -14.2);
    for (let i = 0; i < 8; i++) p.box(0x8c3a22, 1.3, 0.8, 0.06, -6.1 + i * 1.75, ry + 1.25, -12.27);
    p.box(TEAL, 15.2, 0.3, 4, 0, ry + 1.8, -14.2);
    hipRoof(p, 0, -14.2, 9.2, 3.5, ry + 2.3, 3.0);
  }
  // incense burners (courtyard and terrace) and the lions at the foot of the stairs
  incense(p, -7, 1.5);
  incense(p, 7, 1.5);
  F.solid(-7.7, -6.3, 0.8, 2.2, 2.2);
  F.solid(6.3, 7.7, 0.8, 2.2, 2.2);
  lion(p, -4.6, -0.6, 0, true);
  lion(p, 4.6, -0.6, 0);
  F.solid(-5.3, -3.9, -1.5, 0.3, 2.5);
  F.solid(3.9, 5.3, -1.5, 0.3, 2.5);
  // bronze cauldrons (fire water jars) on the top terrace and the gem pedestal
  for (const s of [-1, 1]) {
    p.cyl(BRONZE, 0.55, 0.45, 0.9, s * 7.5, TER_Y + 0.45, -10, 10);
    p.cyl(BRONZE_D, 0.6, 0.6, 0.1, s * 7.5, TER_Y + 0.92, -10, 10);
  }
  p.box(MARBLE_D, 0.9, 0.9, 0.9, GEM_X, TER_Y + 0.45, GEM_Z);
  p.box(MARBLE, 1.05, 0.12, 1.05, GEM_X, TER_Y + 0.95, GEM_Z);

  const palace = p.mesh();
  root.add(palace);

  // —— the stairs (own mesh: it is what she clicks to climb)
  const sp = new Painter();
  const d = (STAIR_Z0 - STAIR_Z1) / STAIR_N;
  for (let i = 0; i < STAIR_N; i++) {
    const h = ((i + 1) * TER_Y) / STAIR_N;
    const zf = STAIR_Z0 - i * d;
    for (const s of [-1, 1]) sp.box(i % 2 ? MARBLE : MARBLE_D, 1.6, h, zf - STAIR_Z1 + 0.4, s * 1.7, h / 2, (zf + STAIR_Z1 - 0.4) / 2);
  }
  // dragon carriageway: a carved slope between the two flights
  sp.add(
    profileGeo(
      [
        [STAIR_Z0 + 0.2, 0],
        [STAIR_Z0 + 0.2, 0.2],
        [STAIR_Z1, TER_Y],
        [STAIR_Z1 - 0.4, TER_Y],
        [STAIR_Z1 - 0.4, 0],
      ],
      1.8,
    ),
    0xe6e2d6,
    0,
    0,
    0,
  );
  for (let k = 0; k < 6; k++) {
    const t = (k + 0.5) / 6;
    const z = STAIR_Z0 + 0.2 + (STAIR_Z1 - STAIR_Z0 - 0.2) * t;
    const y = 0.2 + (TER_Y - 0.2) * t;
    sp.ball(k % 2 ? 0xc9c3b2 : 0xd9d3c3, 0.35, (k % 2 ? 0.3 : -0.3), y + 0.05, z, 0.45); // dragon & cloud relief
  }
  for (const s of [-1, 1]) {
    const x = s * 2.6;
    const L = Math.hypot(STAIR_Z0 - STAIR_Z1, TER_Y);
    sp.box(MARBLE, 0.18, 0.12, L, x, TER_Y / 2 + 0.75, (STAIR_Z0 + STAIR_Z1) / 2, 0, -Math.atan2(TER_Y, STAIR_Z0 - STAIR_Z1));
    for (let k = 0; k <= 5; k++) {
      const t = k / 5;
      sp.box(MARBLE, 0.2, 0.95, 0.2, x, t * TER_Y + 0.42, STAIR_Z0 + (STAIR_Z1 - STAIR_Z0) * t);
    }
  }
  const stairs = sp.mesh();
  root.add(stairs);
  F.solid(-2.7, 2.7, -6, STAIR_Z0);

  // —— the hall's middle doors (open when she arrives), lanterns (light up)
  const doorMat = vcMat;
  const leaves: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const lp = new Painter();
    lp.box(COL, 0.9, 3.4, 0.1, -s * 0.45, 1.7, 0);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) lp.ball(GOLD, 0.05, -s * (0.18 + j * 0.27), 0.5 + i * 0.6, 0.07);
    const hinge = new THREE.Group();
    hinge.position.set(s * 0.9, TER_Y, -12.32);
    hinge.add(lp.mesh(doorMat));
    root.add(hinge);
    leaves.push(hinge);
  }
  const lanternMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.6, emissive: 0xff3b1f, emissiveIntensity: 0 });
  const lpn = new Painter();
  const lanterns: [number, number, number][] = [];
  for (const x of [-7.6, -4.7, -2.2, 2.2, 4.7, 7.6]) lanterns.push([x, TER_Y + 3.6, -10.5]);
  for (const x of [-6.5, -2.6, 2.6, 6.5]) lanterns.push([x, GATE_H + 2.6, GZ1 + 0.6]);
  for (const [x, y, z] of lanterns) {
    lpn.box(0x3a2a1a, 0.04, 0.9, 0.04, x, y + 0.95, z);
    lpn.blob(0xd8261a, 0.42, x, y, z, 1, 0.85, 1);
    lpn.cyl(GOLD, 0.22, 0.22, 0.1, x, y + 0.36, z, 8);
    lpn.cyl(GOLD, 0.22, 0.22, 0.1, x, y - 0.36, z, 8);
    lpn.box(0xffc23d, 0.06, 0.35, 0.06, x, y - 0.55, z); // tassel
  }
  const lanternMesh = lpn.mesh(lanternMat);
  lanternMesh.castShadow = false;
  root.add(lanternMesh);
  const glow = new THREE.PointLight(0xff6a2a, 0, 14, 1.6);
  glow.position.set(0, TER_Y + 3, -9.5);
  root.add(glow);

  const gem = gemMesh(0xffd43b, 1.3);
  gem.position.set(GEM_X, TER_Y + 1.55, GEM_Z);
  root.add(gem);

  // —— interactions
  const gateAt = F.W(0, (GZ0 + GZ1) / 2);
  const foot = F.W(0, STAIR_Z0 + 1.6);
  const hallAt = F.W(0, STAIR_Z0 + 1.2);
  const top = F.W(-0.5, STAIR_Z1 - 1.1, TER_Y + 0.02);
  const path: THREE.Vector3[] = [];
  path.push(F.W(-1.7, STAIR_Z0 + 0.3, 0.02));
  for (let i = 1; i < STAIR_N; i += 2) path.push(F.W(-1.7, STAIR_Z0 - (i - 0.5) * d, ((i + 1) * TER_Y) / STAIR_N + 0.02));
  path.push(F.W(-1.4, STAIR_Z1 - 0.5, TER_Y + 0.02));
  const fwd = F.W(0, 1).sub(F.W(0, 0));
  const vista = { fromX: top.x + fwd.x * 0.6, fromZ: top.z + fwd.z * 0.6, h: TER_Y + 4.2, x: top.x + fwd.x * 40, z: top.z + fwd.z * 40, lookY: 2 };
  const climb = kit.climb({
    ctx,
    object: stairs,
    foot,
    top,
    steps: path,
    gem,
    gemKey: `gem:${ctx.city()}:palacio`,
    sayTop: ['Estás no terraço do Salão da Harmonia Suprema!'],
    sayGem: ['Três joias do ex-líbris! Guarda-as bem!'],
    interactAt: foot,
    radius: 3.6,
    vista,
  });

  const sayGate = sayEvery(ctx, 60);
  const sayHall = sayEvery(ctx, 45);
  let gongCool = 0;
  let open = 0; // 0 closed → 1 open
  let openTarget = 0;
  let lit = 0;
  let litTarget = 0;
  let litHold = 0;
  return {
    things: [
      climb,
      {
        object: palace,
        position: gateAt,
        radius: 2.4,
        interact() {
          if (gongCool <= 0) {
            gongCool = 6;
            // deep bronze gong with a long shimmer, then a low temple bell
            tone(82, 0, 3.0, 'sine', 0.15);
            tone(123, 0, 2.4, 'sine', 0.07);
            tone(164.5, 0.02, 1.8, 'triangle', 0.04);
            tone(440, 0.02, 1.0, 'sine', 0.018);
          }
          sayGate(['É o Palácio Imperial!', 'Aqui viviam os imperadores da China.']);
        },
        update(dt) {
          if (gongCool > 0) gongCool -= dt;
        },
      } satisfies Interactable,
      {
        object: lanternMesh,
        position: hallAt,
        radius: 2.8,
        interact() {
          if (litTarget < 1) {
            [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.1 + i * 0.18, 0.9, 'sine', 0.05));
            tone(110, 0, 2.2, 'sine', 0.08);
          }
          litTarget = 1;
          openTarget = 1;
          litHold = 45;
          sayHall(['O Salão da Harmonia Suprema!', 'Aqui ficava o trono do imperador.']);
        },
        update(dt) {
          if (litHold > 0) {
            litHold -= dt;
            if (litHold <= 0) {
              litTarget = 0;
              openTarget = 0;
            }
          }
          if (open !== openTarget) {
            open = openTarget > open ? Math.min(1, open + dt * 0.6) : Math.max(0, open - dt * 0.4);
            const a = (1 - Math.cos(open * Math.PI)) / 2;
            leaves[0].rotation.y = -a * 1.35;
            leaves[1].rotation.y = a * 1.35;
          }
          if (lit !== litTarget) {
            lit = litTarget > lit ? Math.min(1, lit + dt * 0.5) : Math.max(0, lit - dt * 0.3);
            lanternMat.emissiveIntensity = lit * 1.4;
            glow.intensity = lit * 6;
          }
          if (lit > 0.01) lanternMat.emissiveIntensity = lit * (1.3 + Math.sin(performance.now() * 0.006) * 0.12);
        },
      } satisfies Interactable,
    ],
    debug: {
      at: [plot.x, plot.z],
      yaw: +plot.yaw.toFixed(2),
      outside: xz(F.W(0, HD + 4)),
      gate: xz(gateAt),
      inside: xz(F.W(0, GZ0 - 1.5)),
      bridge: xz(F.W(0, canalZ(0))),
      foot: xz(foot),
      hall: xz(F.W(0, -14)),
      top: [...xz(top), TER_Y],
      gem: xz(F.W(GEM_X, GEM_Z)),
      removed: plot.removed,
    },
  };
}

/* ------------------------------------------------------------------ builder */

/**
 * Keep the way in free: placeholder buildings standing between the plot's front and the street are cleared
 * (same as landmarks-paris.ts), so the gate is reachable and seen from the street.
 */
function clearApproach(world: World, obstacles: Obstacle[], plot: Plot, hd: number, hw: number): void {
  const F = frame(plot, obstacles);
  let d = 0;
  while (d < 40) {
    const q = F.W(0, hd + d + 0.5);
    if (onRoad(q.x, q.z)) break;
    d += 1;
  }
  if (d > 0 && d < 40) world.clearArea(F.box(-hw, hw, hd, hd + d), 0.5);
}

/** Palácio Imperial, placed after the Great Wall (which stays in landmarks.ts). */
export function buildPequimExtras(
  scene: THREE.Scene,
  obstacles: Obstacle[],
  rng: () => number,
  ctx: GameCtx,
  world: World,
  kit: CityKit,
  away: { x: number; z: number; d: number }[],
): { things: Interactable[]; debug: Record<string, unknown>; spots: Record<string, { x: number; z: number }> } {
  const things: Interactable[] = [];
  const debug: Record<string, unknown> = {};
  const spots: Record<string, { x: number; z: number }> = {};
  const G = plotGuards(world, obstacles);
  const pl =
    pickPlot(world, obstacles, rng, HW, HD, { ideal: 70, away }) ??
    pickPlot(world, obstacles, rng, HW, HD, { ideal: 70, away, margin: 1.5 }) ??
    pickPlot(world, obstacles, rng, HW, HD, { ideal: 70, away: away.map((a) => ({ ...a, d: a.d * 0.6 })), margin: 1.5 });
  if (pl) {
    G.guard(pl, HW, HD);
    clearApproach(world, obstacles, pl, HD, 6);
    const r = buildPalace(scene, obstacles, pl, ctx, kit);
    things.push(...r.things);
    debug.palacio = r.debug;
    spots.palacio = { x: pl.x, z: pl.z };
  } else debug.failed = ['palacio'];
  G.release();
  return { things, debug, spots };
}
