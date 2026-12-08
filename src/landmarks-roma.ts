import * as THREE from 'three';
import { audioContext, tone } from './audio';
import type { GameCtx } from './gamectx';
import {
  frame,
  paving,
  Painter,
  pickPlot,
  plotGuards,
  plotRoot,
  sayEvery,
  splash,
  vcMat,
  xz,
  type CityKit,
  type Plot,
} from './landmarks-kit';
import { gemMesh } from './places';
import type { Interactable, Obstacle, World } from './world';

/**
 * Roma — mais dois ex-líbris além da Fonte de Trevi (Telmo, 2026-12-07). Construídos depois da Trevi (landmarks.ts).
 *
 *  - Coliseu: anfiteatro elíptico de travertino com três andares de arcos e o ático; do lado de trás-esquerdo
 *    falta o anel de cima (a "ruína", como o verdadeiro). Entra-se a pé por dois túneis (frente e trás) até à arena
 *    de areia; no meio da arena ouve-se o público a aplaudir, os pombos levantam voo do rebordo e a narradora fala.
 *    Joia num pedestal na arena.
 *  - Escadaria da Praça de Espanha: quatro lanços (o terceiro dividido em dois, com canteiro no meio), vasos de
 *    azáleas cor-de-rosa, casas cor de ocre dos lados e a igreja com duas torres lá em cima (obelisco à frente).
 *    Sobe-se como as torres (towerClimb: clique/Enter nos degraus), joia no terraço. Em baixo, a Barcaça (fonte em
 *    forma de barco): chegar à borda = jatos sobem.
 *
 * Sem UI; uma malha (cores por vértice) por monumento; partes animadas à parte.
 */

const TRAVERTINE = 0xdcc9a2;
const TRAV_D = 0xc4ae84;
const TRAV_L = 0xeee4d0;
const OPENING = 0x5a4a3a;

/* ------------------------------------------------------------------ helpers */

/** Crowd cheering: swelling band-passed noise plus a few whistles. */
function crowdCheer(secs = 3.2): void {
  const ac = audioContext();
  if (!ac || ac.state !== 'running') return;
  const n = Math.floor(ac.sampleRate * secs);
  const buf = ac.createBuffer(1, n, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) {
    // a little "clap" texture: random spikes over the hiss
    d[i] = (Math.random() * 2 - 1) * (Math.random() < 0.02 ? 1 : 0.45);
  }
  const src = ac.createBufferSource();
  src.buffer = buf;
  const f = ac.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 1300;
  f.Q.value = 0.6;
  const g = ac.createGain();
  const t = ac.currentTime;
  g.gain.setValueAtTime(0.001, t);
  g.gain.exponentialRampToValueAtTime(0.2, t + 0.6);
  g.gain.setValueAtTime(0.2, t + secs - 1.2);
  g.gain.exponentialRampToValueAtTime(0.001, t + secs);
  src.connect(f).connect(g).connect(ac.destination);
  src.start(t);
  src.stop(t + secs);
  tone(1900, 0.5, 0.25, 'sine', 0.03);
  tone(2300, 0.75, 0.3, 'sine', 0.025);
  tone(1700, 1.4, 0.35, 'sine', 0.025);
}

/** A few pigeons sitting on a ledge; `fly()` sends them round in circles for a while. */
function pigeons(root: THREE.Object3D, perches: THREE.Vector3[], centre: THREE.Vector3, rx: number, rz: number) {
  const mat = new THREE.MeshStandardMaterial({ color: 0x8d99ae, flatShading: true });
  const birds: { m: THREE.Group; home: THREE.Vector3; wings: THREE.Mesh[] }[] = [];
  for (const home of perches) {
    const b = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 5), mat);
    body.scale.set(0.9, 0.8, 1.4);
    b.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 5), mat);
    head.position.set(0, 0.14, 0.22);
    b.add(head);
    const wings: THREE.Mesh[] = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 0.2), mat);
      w.position.set(s * 0.22, 0.05, 0);
      b.add(w);
      wings.push(w);
    }
    b.position.copy(home);
    root.add(b);
    birds.push({ m: b, home: home.clone(), wings });
  }
  const FLY = 8;
  let fly = 0;
  let t = 0;
  return {
    fly(): void {
      if (fly > 0.5) return;
      fly = FLY;
      for (let i = 0; i < 8; i++) tone(240 + (i % 3) * 40, i * 0.05, 0.05, 'square', 0.02);
    },
    update(dt: number): void {
      t += dt;
      const k = fly > 0 ? Math.min(1, (FLY - fly) / 0.6, fly / 1.5) : 0;
      if (fly > 0) fly = Math.max(0, fly - dt);
      birds.forEach((b, i) => {
        const a = t * 0.9 + i * 0.8;
        b.m.position.set(
          THREE.MathUtils.lerp(b.home.x, centre.x + Math.cos(a) * rx, k),
          THREE.MathUtils.lerp(b.home.y, centre.y + Math.sin(a * 1.6) * 1.2, k),
          THREE.MathUtils.lerp(b.home.z, centre.z + Math.sin(a) * rz, k),
        );
        b.m.rotation.y = k > 0.05 ? -a : i * 0.9;
        const flap = k > 0.05 ? Math.sin(t * 20 + i) * 0.9 : 0;
        b.wings[0].rotation.z = flap;
        b.wings[1].rotation.z = -flap;
        if (k < 0.05) b.m.position.y = b.home.y + Math.abs(Math.sin(t * 2 + i * 2)) * 0.03;
      });
    },
  };
}

/* ------------------------------------------------------------------ Coliseu */

const CO_HW = 18.6;
const CO_HD = 15;
const EZ = 0.78; // ellipse: z radius = x radius × EZ
const R = 17; // outer wall (x radius)
const AR = 9; // arena (x radius)
const BASE_H = 8; // two tiers of arches
const TOP_H = 12.5; // attic top
const GAP = 0.18; // half angle of the tunnels (front φ = 0, back φ = π)
const TUN = 1.5; // tunnel half width
const GATE_HW = 3.3; // gate block half width
const RUIN_A = Math.PI + 0.45; // the upper ring is missing between these angles (back-left), like the real one
const RUIN_B = Math.PI + 1.45;

/** Point on the (scaled) ellipse of x-radius r at angle φ (φ = 0 → +Z, the front). */
const ell = (phi: number, r: number): [number, number] => [r * Math.sin(phi), r * EZ * Math.cos(phi)];
/** Yaw that turns local +Z outward along the ellipse normal at φ. */
const nYaw = (phi: number): number => Math.atan2(Math.sin(phi), Math.cos(phi) / EZ);
const nearGate = (phi: number, d: number): boolean => {
  const a = ((phi % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  return a < d || a > 2 * Math.PI - d || Math.abs(a - Math.PI) < d;
};
const inRuin = (phi: number): boolean => {
  const a = ((phi % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  return a > RUIN_A && a < RUIN_B;
};

function lathe(profile: [number, number][], segs: number, phiStart: number, phiLen: number): THREE.BufferGeometry {
  const pts = [...profile, profile[0]].map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, segs, phiStart, phiLen);
  geo.scale(1, 1, EZ);
  return geo;
}

/** The gate block with its arched tunnel (front view x/y), extruded along z. */
function gateGeo(): THREE.BufferGeometry {
  const h = 4.4;
  const s = new THREE.Shape();
  s.moveTo(-GATE_HW, 0);
  s.lineTo(-TUN, 0);
  s.lineTo(-TUN, h - TUN);
  s.absarc(0, h - TUN, TUN, Math.PI, 0, true);
  s.lineTo(TUN, 0);
  s.lineTo(GATE_HW, 0);
  s.lineTo(GATE_HW, BASE_H);
  s.lineTo(-GATE_HW, BASE_H);
  s.lineTo(-GATE_HW, 0);
  const z0 = AR * EZ * 0.9;
  const z1 = R * EZ + 0.25;
  const geo = new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false, curveSegments: 10 });
  geo.translate(0, 0, z0);
  return geo;
}

function buildColosseum(scene: THREE.Scene, obstacles: Obstacle[], plot: Plot, ctx: GameCtx, kit: CityKit) {
  const root = plotRoot(scene, plot);
  const F = frame(plot, obstacles);
  paving(root, CO_HW * 2, CO_HD * 2, 0xd8d0bf);
  const mat = vcMat.clone();
  mat.side = THREE.DoubleSide; // lathe ends and the inside of the bowl
  const p = new Painter();

  // —— the bowl: outer wall up to the 2nd tier + stepped seats down to the arena wall (two halves, tunnels between)
  const prof: [number, number][] = [
    [AR, 0],
    [R, 0],
    [R, BASE_H],
    [R - 1.4, BASE_H],
  ];
  const STEPS = 6;
  const r0 = R - 1.4;
  const r1 = AR + 0.5;
  const dr = (r0 - r1) / STEPS;
  const dy = (BASE_H - 1.6) / STEPS;
  for (let i = 1; i <= STEPS; i++) {
    prof.push([r0 - i * dr, BASE_H - (i - 1) * dy]);
    prof.push([r0 - i * dr, BASE_H - i * dy]);
  }
  prof.push([AR, 1.6]);
  p.add(lathe(prof, 22, GAP, Math.PI - 2 * GAP), TRAVERTINE, 0, 0, 0);
  p.add(lathe(prof, 22, Math.PI + GAP, Math.PI - 2 * GAP), TRAVERTINE, 0, 0, 0);
  // the attic (upper ring) all round except the ruined sector
  const attic: [number, number][] = [
    [R - 1.2, BASE_H],
    [R, BASE_H],
    [R, TOP_H],
    [R - 1.2, TOP_H],
  ];
  p.add(lathe(attic, 60, RUIN_B, 2 * Math.PI - (RUIN_B - RUIN_A)), TRAVERTINE, 0, 0, 0);
  // broken ends of the attic: stepping down into the ruin
  const chunk = (phi: number, y1: number) => {
    const [x, z] = ell(phi, R - 0.6);
    p.box(TRAV_D, 1.2, y1 - BASE_H, 1.3, x, (BASE_H + y1) / 2, z, nYaw(phi));
  };
  chunk(RUIN_A + 0.02, TOP_H);
  chunk(RUIN_A + 0.08, TOP_H - 1.4);
  chunk(RUIN_A + 0.15, BASE_H + 1.3);
  chunk(RUIN_B - 0.02, TOP_H);
  chunk(RUIN_B - 0.08, TOP_H - 1.6);
  chunk(RUIN_B - 0.15, BASE_H + 1.1);
  // tunnel blocks (front and back)
  p.add(gateGeo(), TRAVERTINE, 0, 0, 0);
  p.add(gateGeo(), TRAVERTINE, 0, 0, 0, Math.PI);

  // —— façade: arches on two tiers, small windows in the attic, pilasters and cornices
  const N = 44;
  for (let k = 0; k < N; k++) {
    const phi = ((k + 0.5) / N) * Math.PI * 2;
    const yaw = nYaw(phi);
    const [ax, az] = ell(phi, R + 0.07);
    const [bx, bz] = ell((k / N) * Math.PI * 2, R);
    const [cx, cz] = ell(((k + 1) / N) * Math.PI * 2, R);
    const seg = Math.hypot(cx - bx, cz - bz) + 0.12;
    const [mx, mz] = ell(phi, R + 0.16);
    if (!nearGate(phi, 0.2)) {
      for (const [y0, y1] of [
        [0.3, 2.6],
        [4.4, 6.5],
      ]) {
        p.box(OPENING, 1.3, y1 - y0, 0.12, ax, (y0 + y1) / 2, az, yaw);
        p.cyl(OPENING, 0.65, 0.65, 0.12, ax, y1, az, 10, yaw, Math.PI / 2);
      }
      for (const y of [4.0, BASE_H - 0.15]) p.box(TRAV_D, seg, 0.3, 0.35, mx, y, mz, yaw);
    }
    if (!inRuin(phi)) {
      if (k % 2 === 0) p.box(OPENING, 0.7, 0.9, 0.12, ax, 10.2, az, yaw);
      p.box(TRAV_D, seg, 0.35, 0.4, mx, TOP_H - 0.1, mz, yaw);
    }
    // pilaster at the start of this bay
    const pp = (k / N) * Math.PI * 2;
    const [px, pz] = ell(pp, R + 0.12);
    const ptop = inRuin(pp) ? BASE_H : TOP_H;
    if (!nearGate(pp, 0.17)) p.box(TRAV_D, 0.32, ptop, 0.25, px, ptop / 2, pz, nYaw(pp));
  }
  // gate faces: a frame round each tunnel mouth and a little cornice
  for (const s of [1, -1]) {
    const z = s * (R * EZ + 0.3);
    p.box(TRAV_D, 0.4, BASE_H, 0.2, -2.6, BASE_H / 2, z);
    p.box(TRAV_D, 0.4, BASE_H, 0.2, 2.6, BASE_H / 2, z);
    p.box(TRAV_D, GATE_HW * 2 + 0.3, 0.35, 0.3, 0, BASE_H - 0.15, z);
    p.box(TRAV_D, GATE_HW * 2, 0.3, 0.25, 0, 4.0, z);
  }
  // jewel pedestal in the arena (to the right of the middle)
  const GX = 3.6;
  p.box(TRAV_L, 0.9, 0.9, 0.9, GX, 0.45, 0);
  const bowl = p.mesh(mat);
  root.add(bowl);

  // arena sand
  const sand = new THREE.Mesh(new THREE.CircleGeometry(AR, 40), new THREE.MeshStandardMaterial({ color: 0xe4c590, roughness: 1 }));
  sand.rotation.x = -Math.PI / 2;
  sand.scale.set(1, EZ, 1); // (rotated: local y → world z)
  sand.position.y = 0.04;
  sand.receiveShadow = true;
  root.add(sand);

  // solids: the ring in pieces (never the tunnels), tunnel walls, pedestal
  const PIECES = 48;
  for (let k = 0; k < PIECES; k++) {
    const a0 = (k / PIECES) * Math.PI * 2;
    const a1 = ((k + 1) / PIECES) * Math.PI * 2;
    for (const [ra, rb] of [
      [AR - 0.2, 13],
      [13, R + 0.25],
    ]) {
      const pts = [ell(a0, ra), ell(a1, ra), ell(a0, rb), ell(a1, rb)];
      const minX = Math.min(...pts.map((q) => q[0]));
      const maxX = Math.max(...pts.map((q) => q[0]));
      const minZ = Math.min(...pts.map((q) => q[1]));
      const maxZ = Math.max(...pts.map((q) => q[1]));
      if (minX < TUN && maxX > -TUN) continue; // tunnel corridor
      F.solid(minX, maxX, minZ, maxZ);
    }
  }
  const tz0 = AR * EZ * 0.9;
  const tz1 = R * EZ + 0.3;
  for (const s of [-1, 1]) {
    F.solid(TUN, GATE_HW, s > 0 ? tz0 : -tz1, s > 0 ? tz1 : -tz0);
    F.solid(-GATE_HW, -TUN, s > 0 ? tz0 : -tz1, s > 0 ? tz1 : -tz0);
  }
  F.solid(GX - 0.45, GX + 0.45, -0.45, 0.45, 0.9);

  const gem = gemMesh(0xff922b, 1.3);
  gem.position.set(GX, 1.45, 0);
  root.add(gem);

  // pigeons on the attic rim (front right); they circle over the arena when the crowd cheers
  const perches: THREE.Vector3[] = [];
  for (let i = 0; i < 7; i++) {
    const [x, z] = ell(0.35 + i * 0.13, R - 0.6);
    perches.push(new THREE.Vector3(x, TOP_H + 0.2, z));
  }
  const flock = pigeons(root, perches, new THREE.Vector3(0, TOP_H + 3, 0), 10, 7);

  const sayIn = sayEvery(ctx, 30);
  const sayOut = sayEvery(ctx, 60);
  const centre = F.W(0, 0);
  const mouth = F.W(0, R * EZ + 2.2);
  let cheerT = 0;
  return {
    things: [
      kit.diamondAt(ctx, `gem:${ctx.city()}:coliseu`, F.W(GX, 0), gem),
      {
        object: sand,
        position: centre,
        radius: 2.6,
        interact() {
          if (cheerT <= 0) {
            cheerT = 10;
            crowdCheer();
            flock.fly();
          }
          sayIn(['Estás na arena do Coliseu! Há muito, muito tempo, cabiam aqui cinquenta mil pessoas!']);
        },
        update(dt) {
          if (cheerT > 0) cheerT -= dt;
          flock.update(dt);
        },
      } satisfies Interactable,
      {
        object: bowl,
        position: mouth,
        radius: 2.4,
        interact() {
          sayOut(['É o Coliseu! Entra pelo arco!']);
        },
      } satisfies Interactable,
    ],
    debug: { at: [plot.x, plot.z], yaw: +plot.yaw.toFixed(2), centre: xz(centre), mouth: xz(mouth), gem: xz(F.W(GX, 0)), removed: plot.removed },
  };
}

/* ------------------------------------------------------------------ Escadaria da Praça de Espanha */

const SS_HW = 12;
const SS_HD = 15;
const TOP_Y = 5.6;
const STAIR_Z0 = 6; // bottom step (front)
const HILL_Z = -10.5; // top of the last flight
const BOAT_Z = 10.6;

interface Flight {
  x0: number;
  x1: number;
  z0: number; // front
  z1: number; // back
  y0: number;
  y1: number;
  n: number;
}

const FLIGHTS: Flight[] = [
  { x0: -7.5, x1: 7.5, z0: 6, z1: 3, y0: 0, y1: 1.2, n: 7 },
  { x0: -4.5, x1: 4.5, z0: 1.5, z1: -1.5, y0: 1.2, y1: 2.6, n: 8 },
  { x0: 2.8, x1: 7, z0: -3.5, z1: -6.5, y0: 2.6, y1: 4.2, n: 9 },
  { x0: -7, x1: -2.8, z0: -3.5, z1: -6.5, y0: 2.6, y1: 4.2, n: 9 },
  { x0: -6, x1: 6, z0: -8, z1: HILL_Z, y0: 4.2, y1: TOP_Y, n: 8 },
];

function buildSpanishSteps(scene: THREE.Scene, obstacles: Obstacle[], plot: Plot, ctx: GameCtx, kit: CityKit) {
  const root = plotRoot(scene, plot);
  const F = frame(plot, obstacles);
  paving(root, SS_HW * 2, SS_HD * 2, 0xd9cfbd);
  const p = new Painter();
  const STEP = TRAV_L;
  const RISER = 0xd9cdb3;
  const BALU = 0xf4eee2;

  // flights: each tread a block from the ground up (one solid mass from the side)
  for (const f of FLIGHTS) {
    const d = (f.z0 - f.z1) / f.n;
    for (let i = 0; i < f.n; i++) {
      const h = f.y0 + ((i + 1) * (f.y1 - f.y0)) / f.n;
      const zf = f.z0 - i * d;
      p.box(i % 2 ? STEP : RISER, f.x1 - f.x0, h, zf - f.z1, (f.x0 + f.x1) / 2, h / 2, (zf + f.z1) / 2);
    }
  }
  // landings (full width) and the blocks beside the narrower flights
  const block = (x0: number, x1: number, z0: number, z1: number, h: number, c = STEP) =>
    p.box(c, x1 - x0, h, z0 - z1, (x0 + x1) / 2, h / 2, (z0 + z1) / 2);
  block(-7.5, 7.5, 3, 1.5, 1.2);
  block(-7.5, -4.5, 1.5, -1.5, 2.6, RISER);
  block(4.5, 7.5, 1.5, -1.5, 2.6, RISER);
  block(-7.5, 7.5, -1.5, -3.5, 2.6);
  block(-2.8, 2.8, -3.5, -6.5, 4.2, RISER); // planter between the two side flights
  block(-7.5, -7, -3.5, -6.5, 4.2, RISER);
  block(7, 7.5, -3.5, -6.5, 4.2, RISER);
  block(-7.5, 7.5, -6.5, -8, 4.2);
  block(-7.5, -6, -8, HILL_Z, TOP_Y, RISER);
  block(6, 7.5, -8, HILL_Z, TOP_Y, RISER);
  // the hill at the back (retaining wall + terrace) and grass with a few trees on the sides
  block(-SS_HW, SS_HW, HILL_Z, -SS_HD, TOP_Y, 0xd8c7a8);
  p.box(0xe7dccb, 13, 0.06, 2.6, 0, TOP_Y + 0.03, HILL_Z - 1.3);
  for (const s of [-1, 1]) {
    p.box(0x6aa84f, 5.2, 0.08, 4.4, s * 9.3, TOP_Y + 0.04, HILL_Z - 2.2);
    for (const tx of [7.8, 10.6]) {
      p.cyl(0x6b4f35, 0.15, 0.2, 1.6, s * tx, TOP_Y + 0.8, HILL_Z - 2.4, 6);
      p.ball(0x3f7d3a, 1.1, s * tx, TOP_Y + 2.2, HILL_Z - 2.4, 1.1, 1);
    }
  }
  // balustrades along the sides of the flights and the landings' edges
  const rail = (x: number, z0: number, z1: number, y0: number, y1: number) => {
    const len = Math.hypot(z0 - z1, y1 - y0);
    p.box(BALU, 0.3, 0.75, len, x, (y0 + y1) / 2 + 0.45, (z0 + z1) / 2, 0, Math.atan2(y1 - y0, z0 - z1));
  };
  for (const s of [-1, 1]) {
    rail(s * 7.35, 6, 3, 0, 1.2);
    rail(s * 4.65, 1.5, -1.5, 1.2, 2.6);
    rail(s * 7.15, -3.5, -6.5, 2.6, 4.2);
    rail(s * 2.95, -3.5, -6.5, 2.6, 4.2);
    rail(s * 6.15, -8, HILL_Z, 4.2, TOP_Y);
    p.box(BALU, 3, 0.75, 0.3, s * 6, 2.6 + 0.4, 1.35);
    p.box(BALU, 1.5, 0.75, 0.3, s * 6.75, TOP_Y + 0.4, -7.85);
    p.box(BALU, 5.7, 0.75, 0.3, s * 9.1, TOP_Y + 0.4, HILL_Z - 0.15);
  }
  // azaleas: pink pots along the landings and in the middle planter
  const pinks = [0xf783ac, 0xe64980, 0xfcc2d7];
  const pot = (x: number, y: number, z: number, i: number) => {
    p.cyl(0xb5653b, 0.26, 0.2, 0.4, x, y + 0.2, z, 6);
    p.ball(pinks[i % 3], 0.34, x, y + 0.6, z, 0.9, 0);
  };
  let pi = 0;
  for (const x of [-6.9, -5.2, 5.2, 6.9]) pot(x, 2.6, 0.2, pi++);
  for (const x of [-6.6, -4.6, 4.6, 6.6]) pot(x, 2.6, -2.6, pi++);
  for (let z = -3.9; z >= -6.2; z -= 0.75) for (const x of [-1.6, 0, 1.6]) pot(x, 4.2, z, pi++);
  for (const x of [-6.6, -4.4, 4.4, 6.6]) pot(x, 4.2, -7.2, pi++);
  for (const x of [-6.8, 6.8]) for (const z of [-8.6, -9.8]) pot(x, TOP_Y, z, pi++);

  // the houses on both sides (ochre on the left, salmon on the right), windows with green shutters
  const houses: [number, number][] = [
    [-1, 0xe8a75d],
    [1, 0xd9826a],
  ];
  for (const [s, col] of houses) {
    const x0 = s * 8;
    const x1 = s * SS_HW;
    const cx = (x0 + x1) / 2;
    p.box(col, 4, 11, STAIR_Z0 - HILL_Z, cx, 5.5, (STAIR_Z0 + HILL_Z) / 2);
    p.box(0xb5653b, 4.4, 0.5, STAIR_Z0 - HILL_Z + 0.4, cx, 11.25, (STAIR_Z0 + HILL_Z) / 2);
    for (let row = 0; row < 3; row++) {
      const y = 2.4 + row * 3;
      // front (to the square)
      p.box(0x3b3b3b, 1.0, 1.5, 0.1, cx, y, STAIR_Z0 + 0.05);
      for (const w of [-1, 1]) p.box(0x3c6e47, 0.45, 1.5, 0.1, cx + w * 0.75, y, STAIR_Z0 + 0.06);
      // side facing the stairs (above the stair mass)
      for (const z of [2.5, -2.5, -7.5]) {
        if (y < 3.5 && z < 0) continue;
        p.box(0x3b3b3b, 0.1, 1.5, 1.0, x0 - s * 0.05, y + (z < 0 ? 2 : 0), z);
      }
    }
    p.box(0x6b4f35, 1.3, 2.4, 0.1, cx, 1.2, STAIR_Z0 + 0.05); // door
  }

  // the church on the hill: twin bell towers with little domes, pediment, door, windows
  const CH = 0xf1e9da;
  const CH_D = 0xd9cdb6;
  const cz = -14;
  p.box(CH, 6, 7.5, 2, 0, TOP_Y + 3.75, cz);
  p.gable(CH_D, 6.4, 2.2, 1.6, 0, TOP_Y + 7.5, cz, Math.PI / 2);
  p.box(0x6b4f35, 1.4, 2.6, 0.1, 0, TOP_Y + 1.3, cz + 1.05);
  p.cyl(0x6b4f35, 0.7, 0.7, 0.1, 0, TOP_Y + 2.6, cz + 1.05, 10, 0, Math.PI / 2);
  p.cyl(0x8aa6c1, 0.6, 0.6, 0.1, 0, TOP_Y + 5.3, cz + 1.05, 12, 0, Math.PI / 2); // round window
  for (const s of [-1, 1]) {
    const tx = s * 4.3;
    p.box(CH, 2.6, 12, 2.6, tx, TOP_Y + 6, cz);
    p.box(CH_D, 2.9, 0.3, 2.9, tx, TOP_Y + 7.5, cz);
    p.box(CH_D, 2.9, 0.3, 2.9, tx, TOP_Y + 12, cz);
    p.box(0x4a4a4a, 0.9, 1.6, 0.1, tx, TOP_Y + 10.2, cz + 1.32); // belfry openings
    p.cyl(0x4a4a4a, 0.45, 0.45, 0.1, tx, TOP_Y + 11.0, cz + 1.32, 8, 0, Math.PI / 2);
    p.box(0x3b3b3b, 0.8, 1.4, 0.1, tx, TOP_Y + 4.5, cz + 1.32);
    p.ball(0x7b8794, 1.15, tx, TOP_Y + 12.4, cz, 0.85, 1); // dome
    p.cyl(0x7b8794, 0.08, 0.12, 1.2, tx, TOP_Y + 13.8, cz, 5);
    p.box(0xc9a65a, 0.5, 0.08, 0.08, tx, TOP_Y + 14.1, cz); // cross
    p.box(0xc9a65a, 0.08, 0.6, 0.08, tx, TOP_Y + 14.1, cz);
  }
  // obelisk in front of the church
  p.box(CH_D, 1.2, 1.0, 1.2, 0, TOP_Y + 0.5, -12.3);
  p.add(new THREE.CylinderGeometry(0.22 * Math.SQRT2, 0.38 * Math.SQRT2, 7, 4, 1), 0xd1c2a4, 0, TOP_Y + 4.5, -12.3, Math.PI / 4);
  p.add(new THREE.ConeGeometry(0.25 * Math.SQRT2, 0.6, 4), 0xd1c2a4, 0, TOP_Y + 8.3, -12.3, Math.PI / 4);
  // jewel pedestal on the terrace (beside where she stops)
  const GX = 3.6;
  const GZ = -11.8;
  p.box(CH_D, 0.8, 0.85, 0.8, GX, TOP_Y + 0.42, GZ);

  // —— the Barcaccia: oval basin, a half-sunk stone boat, water pouring from the middle and over the ends
  const BOAT = 0xb9b09a;
  p.add(new THREE.CylinderGeometry(1, 1, 0.5, 24), 0xcfc4ad, 0, 0.25, BOAT_Z, 0, 0, 0, 3.0, 1, 1.5);
  p.blob(BOAT, 1, 0, 0.55, BOAT_Z, 1.8, 0.45, 0.7);
  for (const s of [-1, 1]) {
    p.box(BOAT, 0.9, 0.5, 0.95, s * 1.8, 0.85, BOAT_Z, 0, 0, -s * 0.4);
    p.ball(0xd8d0bc, 0.28, s * 2.15, 1.05, BOAT_Z); // the little sun faces on the ends
  }
  p.box(BOAT, 0.5, 0.6, 0.5, 0, 0.95, BOAT_Z);
  const steps = p.mesh();
  root.add(steps);

  const water = new THREE.Mesh(
    new THREE.CircleGeometry(1, 28),
    new THREE.MeshStandardMaterial({ color: 0x4dabf7, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.85 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.scale.set(2.8, 1.35, 1);
  water.position.set(0, 0.45, BOAT_Z);
  root.add(water);
  const jetGeo = new THREE.CylinderGeometry(0.05, 0.12, 1, 6);
  jetGeo.translate(0, 0.5, 0);
  const jetMat = new THREE.MeshStandardMaterial({ color: 0xd0ebff, transparent: true, opacity: 0.65, roughness: 0.1 });
  const jets: { m: THREE.Mesh; base: number; ph: number }[] = [];
  const addJet = (x: number, y: number, z: number, base: number, lean = 0) => {
    const m = new THREE.Mesh(jetGeo, jetMat);
    m.position.set(x, y, z);
    m.rotation.z = lean;
    m.scale.y = base;
    root.add(m);
    jets.push({ m, base, ph: jets.length * 1.1 });
  };
  addJet(0, 1.25, BOAT_Z, 0.6);
  addJet(-2.15, 0.95, BOAT_Z, 0.5, 1.9);
  addJet(2.15, 0.95, BOAT_Z, 0.5, -1.9);
  addJet(0, 0.9, BOAT_Z + 0.6, 0.4, -0.0);

  // solids: stairs mass, houses, hill, the fountain
  F.solid(-8, 8, HILL_Z, STAIR_Z0);
  F.solid(-SS_HW, -8, HILL_Z, STAIR_Z0);
  F.solid(8, SS_HW, HILL_Z, STAIR_Z0);
  F.solid(-SS_HW, SS_HW, -SS_HD, HILL_Z);
  F.solid(-3.1, 3.1, BOAT_Z - 1.6, BOAT_Z + 1.6, 0.6);

  const gem = gemMesh(0xda77f2, 1.3);
  gem.position.set(GX, TOP_Y + 1.35, GZ);
  root.add(gem);

  // climb path (world): foot → treads (every second one) → landings → right-hand side flight → terrace
  const L = (x: number, z: number, y = 0) => F.W(x, z, y);
  const foot = L(0, STAIR_Z0 + 1.2);
  const path: THREE.Vector3[] = [];
  const walk = (f: Flight, x: number) => {
    const d = (f.z0 - f.z1) / f.n;
    for (let i = 1; i <= f.n; i += 2) path.push(L(x, f.z0 - (i - 0.5) * d, f.y0 + (i * (f.y1 - f.y0)) / f.n + 0.02));
    path.push(L(x, f.z1 - 0.3, f.y1 + 0.02));
  };
  walk(FLIGHTS[0], 0);
  walk(FLIGHTS[1], 0);
  path.push(L(2.4, -2.6, 2.62));
  walk(FLIGHTS[2], 4.9);
  path.push(L(2.4, -7.4, 4.22));
  walk(FLIGHTS[4], 0);
  const top = L(2.3, -11.3, TOP_Y + 0.02);
  const fwd = F.W(0, 1).sub(F.W(0, 0));
  const vista = { fromX: top.x - fwd.x * 1.6, fromZ: top.z - fwd.z * 1.6, h: TOP_Y + 2.8, x: top.x + fwd.x * 80, z: top.z + fwd.z * 80, lookY: 2 };
  const climb = kit.climb({
    ctx,
    object: steps,
    foot,
    top,
    steps: path,
    gem,
    gemKey: `gem:${ctx.city()}:escadaria`,
    sayTop: ['Subiste a Escadaria de Espanha! Tantos degraus!'],
    sayGem: ['Três joias do ex-líbris! Guarda-as bem!'],
    interactAt: foot,
    radius: 4.2,
    vista,
  });

  let boost = 0;
  let t = 0;
  const BOOST = 6;
  const say = sayEvery(ctx, 20);
  const edge = F.W(0, BOAT_Z + 2.4);
  return {
    things: [
      climb,
      {
        object: water,
        position: edge,
        radius: 2.0,
        interact() {
          if (boost < 1) {
            boost = BOOST;
            splash(true);
          }
          say(['É a Fonte da Barcaça! Tem a forma de um barco.']);
        },
        update(dt) {
          t += dt;
          const k = boost > 0 ? Math.min(1, (BOOST - boost) / 0.6, boost / 1.0) : 0;
          if (boost > 0) boost = Math.max(0, boost - dt);
          for (const j of jets) j.m.scale.y = j.base * (1 + k * 3) + Math.sin(t * 6 + j.ph) * 0.06;
          water.rotation.z = t * 0.05;
        },
      } satisfies Interactable,
    ],
    debug: { at: [plot.x, plot.z], yaw: +plot.yaw.toFixed(2), foot: xz(foot), top: [...xz(top), TOP_Y], edge: xz(edge), removed: plot.removed },
  };
}

/* ------------------------------------------------------------------ builder */

/** Coliseu + Escadaria de Espanha, placed after the Trevi (which stays in landmarks.ts). */
export function buildRomaExtras(
  scene: THREE.Scene,
  obstacles: Obstacle[],
  rng: () => number,
  ctx: GameCtx,
  world: World,
  kit: CityKit,
  trevi: { x: number; z: number },
): { things: Interactable[]; debug: Record<string, unknown>; spots: Record<string, { x: number; z: number }> } {
  const things: Interactable[] = [];
  const debug: Record<string, unknown> = {};
  const spots: Record<string, { x: number; z: number }> = {};
  const failed: string[] = [];
  const G = plotGuards(world, obstacles);
  const away: { x: number; z: number; d: number }[] = [{ x: trevi.x, z: trevi.z, d: 35 }];

  const co = pickPlot(world, obstacles, rng, CO_HW, CO_HD, { ideal: 70, away }) ?? pickPlot(world, obstacles, rng, CO_HW, CO_HD, { ideal: 70, away, margin: 1.5 });
  if (co) {
    G.guard(co, CO_HW, CO_HD);
    const r = buildColosseum(scene, obstacles, co, ctx, kit);
    things.push(...r.things);
    debug.coliseu = r.debug;
    spots.coliseu = { x: co.x, z: co.z };
    away.push({ x: co.x, z: co.z, d: 40 });
  } else failed.push('coliseu');

  const ss = pickPlot(world, obstacles, rng, SS_HW, SS_HD, { ideal: 50, away }) ?? pickPlot(world, obstacles, rng, SS_HW, SS_HD, { ideal: 50, away, margin: 1.5 });
  if (ss) {
    G.guard(ss, SS_HW, SS_HD);
    const r = buildSpanishSteps(scene, obstacles, ss, ctx, kit);
    things.push(...r.things);
    debug.escadaria = r.debug;
    spots.escadaria = { x: ss.x, z: ss.z };
  } else failed.push('escadaria');

  G.release();
  if (failed.length) debug.failed = failed;
  return { things, debug, spots };
}
