import * as THREE from 'three';
import { tone } from './audio';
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
  xz,
  type CityKit,
  type Plot,
} from './landmarks-kit';
import { gemMesh } from './places';
import type { Interactable, Obstacle, World } from './world';

/**
 * Madrid — ex-líbris (Telmo, 2026-11-28). Tudo só nesta cidade (BY_CITY em landmarks.ts).
 *
 *  - Porta de Alcalá: arco do triunfo neoclássico de granito com 5 aberturas (3 arcos + 2 retangulares nas pontas),
 *    colunas, ático com frontão e troféus no cimo. Passa-se a pé por qualquer abertura; ao passar pelo arco do meio
 *    os pombos levantam voo do ático e a narradora diz o nome. Joia do ex-líbris num pedestal ao lado.
 *  - Praça de Cibeles: rotunda com a fonte de Cibeles (a deusa num carro puxado por dois leões, repuxos) e a fachada
 *    branca do Palácio de Cibeles atrás. A fonte não se pisa; tocar/chegar à borda = os repuxos sobem.
 *  - O Urso e o Medronheiro: urso de bronze de pé a chegar ao medronheiro, num plinto de pedra. Tocar = caem
 *    medronhos vermelhos.
 *
 * Sem UI; uma malha (cores por vértice) por monumento; partes animadas à parte.
 */

const GRANITE = 0xd8cfbf;
const GRANITE_D = 0xbfb39c;
const COLUMN = 0xeae4d8;

/* ------------------------------------------------------------------ Porta de Alcalá */

const PA_HW = 15;
const PA_HD = 9;
const PA_W = 11; // half width of the gate
const PA_T = 1.8; // half thickness
const PA_H = 9;
/** Openings: [centre x, width, top height, arched]. */
const OPENINGS: [number, number, number, boolean][] = [
  [-8.6, 2.2, 3.8, false],
  [-4.2, 2.8, 5.2, true],
  [0, 3.6, 6.4, true],
  [4.2, 2.8, 5.2, true],
  [8.6, 2.2, 3.8, false],
];

function gateShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-PA_W, 0);
  for (const [cx, w, h, arched] of OPENINGS) {
    const l = cx - w / 2;
    const r = cx + w / 2;
    s.lineTo(l, 0);
    if (arched) {
      s.lineTo(l, h - w / 2);
      s.absarc(cx, h - w / 2, w / 2, Math.PI, 0, true);
    } else {
      s.lineTo(l, h);
      s.lineTo(r, h);
    }
    s.lineTo(r, 0);
  }
  s.lineTo(PA_W, 0);
  s.lineTo(PA_W, PA_H);
  s.lineTo(-PA_W, PA_H);
  s.lineTo(-PA_W, 0);
  return s;
}

function buildPuerta(scene: THREE.Scene, obstacles: Obstacle[], plot: Plot, ctx: GameCtx, kit: CityKit) {
  const root = plotRoot(scene, plot);
  const F = frame(plot, obstacles);
  paving(root, PA_HW * 2, PA_HD * 2, 0xcfc6b4);
  const p = new Painter();
  const body = new THREE.ExtrudeGeometry(gateShape(), { depth: PA_T * 2, bevelEnabled: false, curveSegments: 8 });
  body.translate(0, 0, -PA_T);
  p.add(body, GRANITE, 0, 0, 0);
  // plinth band, cornice and the stepped attic over the middle
  p.box(GRANITE_D, PA_W * 2 + 0.3, 0.5, PA_T * 2 + 0.3, 0, PA_H + 0.25, 0);
  p.box(GRANITE, PA_W * 2 - 0.6, 0.9, PA_T * 2 - 0.2, 0, PA_H + 0.95, 0);
  p.box(GRANITE, 9.4, 1.8, PA_T * 2, 0, PA_H + 2.3, 0);
  p.box(GRANITE_D, 9.8, 0.3, PA_T * 2 + 0.2, 0, PA_H + 3.3, 0);
  p.gable(GRANITE, PA_T * 2 + 0.1, 9.8, 1.6, 0, PA_H + 3.45, 0, Math.PI / 2); // pediment (ridge along x)
  // coat of arms on both faces of the attic, a small trophy group on each corner of the cornice
  for (const s of [-1, 1]) {
    p.box(0xc9a65a, 1.6, 1.3, 0.2, 0, PA_H + 2.3, s * (PA_T + 0.05));
    p.box(0xe0c27a, 0.9, 0.7, 0.24, 0, PA_H + 2.35, s * (PA_T + 0.06));
  }
  for (const x of [-PA_W + 1.2, -6.8, 6.8, PA_W - 1.2]) {
    p.box(GRANITE_D, 1.2, 0.5, 1.2, x, PA_H + 1.65, 0);
    p.cyl(COLUMN, 0.35, 0.5, 1.2, x, PA_H + 2.5, 0, 8);
    p.ball(COLUMN, 0.45, x, PA_H + 3.3, 0);
  }
  // columns on both faces between the arches, pilasters at the ends; capitals and bases
  for (const s of [-1, 1]) {
    const z = s * (PA_T + 0.3);
    for (const x of [-6.4, -2.3, 2.3, 6.4]) {
      p.cyl(COLUMN, 0.32, 0.36, PA_H - 1.0, x, (PA_H - 1.0) / 2 + 0.5, z, 10);
      p.box(GRANITE_D, 0.9, 0.5, 0.9, x, 0.25, z);
      p.box(GRANITE_D, 0.95, 0.5, 0.95, x, PA_H - 0.25, z);
    }
    for (const x of [-PA_W + 0.5, PA_W - 0.5]) p.box(COLUMN, 0.8, PA_H - 0.4, 0.3, x, (PA_H - 0.4) / 2, s * (PA_T + 0.12));
    // keystones and little lion heads over the arches
    for (const [cx, , h, arched] of OPENINGS) if (arched) p.box(GRANITE_D, 0.5, 0.7, 0.2, cx, h + 0.25, s * (PA_T + 0.08));
  }
  // flower beds at the ends (the real gate stands in a garden roundabout)
  for (const s of [-1, 1]) {
    p.box(0x8a7a62, 3.0, 0.35, 5.0, s * 13.2, 0.175, 0);
    for (let i = 0; i < 8; i++) p.ball(i % 2 ? 0xe03131 : 0xffd43b, 0.32, s * 13.2 + ((i % 2) - 0.5) * 1.2, 0.5, -2 + i * 0.55);
  }
  // jewel pedestal (front right, clear of the openings)
  p.box(GRANITE_D, 0.9, 0.9, 0.9, 7.2, 0.45, 6);
  const gate = p.mesh();
  root.add(gate);

  // solids: the piers (never the openings), flower beds, pedestal
  const edges = [-PA_W, ...OPENINGS.flatMap(([cx, w]) => [cx - w / 2, cx + w / 2]), PA_W];
  for (let i = 0; i < edges.length; i += 2) F.solid(edges[i], edges[i + 1], -PA_T - 0.4, PA_T + 0.4, PA_H + 4);
  for (const s of [-1, 1]) F.solid(s * 13.2 - 1.5, s * 13.2 + 1.5, -2.5, 2.5, 0.6);
  F.solid(6.75, 7.65, 5.55, 6.45, 0.9);

  const gem = gemMesh(0xffd43b, 1.3);
  gem.position.set(7.2, 1.45, 6);
  root.add(gem);

  // pigeons on the attic: they fly round the gate when she walks through the middle arch
  const flock = new THREE.Group();
  flock.position.set(0, PA_H + 3.6, 0);
  root.add(flock);
  const birdMat = new THREE.MeshStandardMaterial({ color: 0x8d99ae, flatShading: true });
  const birds: { m: THREE.Group; home: THREE.Vector3; wings: THREE.Mesh[] }[] = [];
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Group();
    const bodyM = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 5), birdMat);
    bodyM.scale.set(0.9, 0.8, 1.4);
    b.add(bodyM);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 5), birdMat);
    head.position.set(0, 0.14, 0.22);
    b.add(head);
    const wings: THREE.Mesh[] = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 0.2), birdMat);
      w.position.set(s * 0.22, 0.05, 0);
      b.add(w);
      wings.push(w);
    }
    const home = new THREE.Vector3(-4 + i * 1.6, (i % 2) * 0.2 - 1.3, (i % 2 ? 1 : -1) * 0.6);
    b.position.copy(home);
    flock.add(b);
    birds.push({ m: b, home, wings });
  }
  let fly = 0;
  let t = 0;
  const FLY = 7;
  const say = sayEvery(ctx, 25);
  const centre = F.W(0, 0);
  return {
    things: [
      kit.diamondAt(ctx, `gem:${ctx.city()}:alcala`, F.W(7.2, 6), gem),
      {
        object: gate,
        position: centre,
        radius: 1.7,
        interact() {
          if (fly < 0.5) {
            fly = FLY;
            for (let i = 0; i < 8; i++) tone(240 + (i % 3) * 40, i * 0.05, 0.05, 'square', 0.02); // wing flutter
          }
          [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.14, 0.3, 'triangle', 0.05)); // little fanfare
          say(['É a Porta de Alcalá!']);
        },
        update(dt) {
          t += dt;
          const k = fly > 0 ? Math.min(1, (FLY - fly) / 0.5, fly / 1.2) : 0;
          if (fly > 0) fly = Math.max(0, fly - dt);
          birds.forEach((b, i) => {
            const a = t * 1.3 + i * 1.05;
            const ox = Math.cos(a) * (6 + i * 0.4);
            const oz = Math.sin(a) * (4 + (i % 3));
            b.m.position.set(
              THREE.MathUtils.lerp(b.home.x, ox, k),
              THREE.MathUtils.lerp(b.home.y, 2.5 + Math.sin(a * 1.7) * 0.8, k),
              THREE.MathUtils.lerp(b.home.z, oz, k),
            );
            b.m.rotation.y = k > 0.05 ? -a : i * 0.7;
            const flap = k > 0.05 ? Math.sin(t * 20 + i) * 0.9 : 0;
            b.wings[0].rotation.z = flap;
            b.wings[1].rotation.z = -flap;
            if (k < 0.05) b.m.position.y = b.home.y + Math.abs(Math.sin(t * 2 + i * 2)) * 0.03; // pecking
          });
        },
      } satisfies Interactable,
    ],
    debug: { at: [plot.x, plot.z], yaw: +plot.yaw.toFixed(2), centre: xz(centre), front: xz(F.W(0, 6)), back: xz(F.W(0, -6)), outer: xz(F.W(8.6, 0)), removed: plot.removed },
  };
}

/* ------------------------------------------------------------------ Plaza de Cibeles */

const CI_HW = 17;
const CI_HD = 17;
const FZ = 3.5; // fountain centre (local z)
const BASIN_R = 5.4;
const GEM_X = -5.0;
const GEM_Z = FZ + 5.6;

function lion(p: Painter, x: number, y: number, z: number, c: number, mane: number): void {
  p.blob(c, 1, x, y + 1.0, z, 0.55, 0.5, 1.0); // body
  for (const [lx, lz] of [[-0.3, 0.6], [0.3, 0.6], [-0.3, -0.6], [0.3, -0.6]] as const) p.box(c, 0.25, 0.8, 0.28, x + lx, y + 0.45, z + lz);
  p.ball(mane, 0.5, x, y + 1.55, z + 0.95, 1, 1);
  p.ball(c, 0.34, x, y + 1.5, z + 1.25, 1, 1); // face
  p.box(0x5c544a, 0.14, 0.1, 0.1, x, y + 1.46, z + 1.58); // nose
  for (const s of [-1, 1]) p.box(0x3b342c, 0.07, 0.07, 0.05, x + s * 0.13, y + 1.62, z + 1.55); // eyes
  for (const s of [-1, 1]) p.ball(mane, 0.12, x + s * 0.28, y + 1.82, z + 1.1); // ears
  p.cyl(c, 0.08, 0.1, 1.0, x, y + 1.2, z - 1.1, 5, 0, 0.9); // tail
}

function buildCibeles(scene: THREE.Scene, obstacles: Obstacle[], plot: Plot, ctx: GameCtx, kit: CityKit) {
  const root = plotRoot(scene, plot);
  const F = frame(plot, obstacles);
  paving(root, CI_HW * 2, CI_HD * 2, 0xd9d2c4);
  const p = new Painter();
  // round island: grass ring with flowers, white kerb
  const isl = new THREE.Mesh(new THREE.CircleGeometry(8.4, 32), new THREE.MeshStandardMaterial({ color: 0x69a84f, roughness: 1 }));
  isl.rotation.x = -Math.PI / 2;
  isl.position.set(0, 0.04, FZ);
  root.add(isl);
  p.add(new THREE.TorusGeometry(8.4, 0.15, 4, 40), 0xf1ece2, 0, 0.08, FZ, 0, Math.PI / 2);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    p.ball([0xe03131, 0xffd43b, 0xf783ac, 0xffffff][i % 4], 0.28, Math.cos(a) * 7.4, 0.3, FZ + Math.sin(a) * 7.4);
  }
  // basin (stone rim), the rock with the chariot, goddess and two lions (facing +Z, to the street)
  const STONE = 0xe9e4da;
  const LION = 0xd9d0bf;
  p.cyl(STONE, BASIN_R, BASIN_R + 0.2, 0.8, 0, 0.4, FZ, 24);
  p.cyl(0xcfc7b8, BASIN_R - 0.3, BASIN_R - 0.3, 0.04, 0, 0.8, FZ, 24); // rim top shade (the water covers the middle)
  p.cyl(0xb5ab98, 2.3, 2.8, 1.6, 0, 1.0, FZ - 0.4, 9); // rock
  const cy = 1.8;
  const cz = FZ - 1.0;
  p.box(STONE, 1.9, 1.1, 2.0, 0, cy + 0.55, cz); // chariot body
  p.box(0xc9b58a, 2.0, 0.2, 2.1, 0, cy + 1.15, cz);
  for (const s of [-1, 1]) {
    p.cyl(STONE, 0.85, 0.85, 0.2, s * 1.05, cy + 0.6, cz, 14, 0, 0, Math.PI / 2); // wheels
    p.cyl(0xc9b58a, 0.2, 0.2, 0.26, s * 1.05, cy + 0.6, cz, 8, 0, 0, Math.PI / 2);
  }
  // Cibeles seated: robe, torso, head with a little tower crown, sceptre in the right hand, key in the left
  p.cyl(STONE, 0.55, 0.85, 1.2, 0, cy + 1.8, cz - 0.1, 10);
  p.cyl(STONE, 0.38, 0.48, 0.9, 0, cy + 2.8, cz - 0.1, 10);
  p.ball(0xf3eee6, 0.32, 0, cy + 3.5, cz - 0.1, 1, 1);
  p.cyl(0xe0d6c2, 0.28, 0.3, 0.35, 0, cy + 3.9, cz - 0.1, 8);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    p.box(0xe0d6c2, 0.1, 0.16, 0.1, Math.cos(a) * 0.25, cy + 4.12, cz - 0.1 + Math.sin(a) * 0.25);
  }
  p.cyl(0xc9b58a, 0.05, 0.05, 1.8, 0.62, cy + 3.0, cz + 0.2, 5);
  p.box(STONE, 0.2, 0.45, 0.2, 0.55, cy + 2.6, cz + 0.2);
  p.box(STONE, 0.2, 0.45, 0.2, -0.55, cy + 2.6, cz + 0.2);
  // the lions on the rock, pulling to the front
  lion(p, -0.8, cy - 0.2, cz + 2.4, LION, 0xbfa06a);
  lion(p, 0.8, cy - 0.2, cz + 2.4, LION, 0xbfa06a);
  p.box(0xc9b58a, 0.12, 0.12, 1.8, 0, cy + 1.0, cz + 1.6); // chariot pole
  // jewel pedestal on the grass ring, beside the basin (never in the water)
  p.box(STONE, 0.9, 0.9, 0.9, GEM_X, 0.45, GEM_Z);

  // —— Palácio de Cibeles (white façade at the back)
  const WHITE = 0xf6f3ec;
  const SLATE = 0x5b6c7d;
  const WIN = 0x3b4a5c;
  const PZ0 = -CI_HD + 0.5; // back
  const PZ1 = -CI_HD + 6.5; // façade
  const PH = 11;
  p.box(WHITE, 30, PH, PZ1 - PZ0, 0, PH / 2, (PZ0 + PZ1) / 2);
  p.box(0xe3ddd0, 30.4, 0.5, PZ1 - PZ0 + 0.4, 0, PH + 0.25, (PZ0 + PZ1) / 2);
  p.frustum(SLATE, 3.2, 2.2, PH + 0.5, PH + 2.5, -10, (PZ0 + PZ1) / 2);
  p.frustum(SLATE, 3.2, 2.2, PH + 0.5, PH + 2.5, 10, (PZ0 + PZ1) / 2);
  // central tower with tiers and a spire; two corner turrets
  p.box(WHITE, 6, 7, 5, 0, PH + 3.5, (PZ0 + PZ1) / 2 + 0.5);
  p.box(WHITE, 3.6, 4, 3.6, 0, PH + 9, (PZ0 + PZ1) / 2 + 0.5);
  p.frustum(SLATE, 2.2, 0.2, PH + 11, PH + 15, 0, (PZ0 + PZ1) / 2 + 0.5);
  for (const s of [-1, 1]) {
    p.box(WHITE, 3.4, 4, 3.4, s * 13.5, PH + 2, PZ1 - 1.7);
    p.frustum(SLATE, 2, 0.1, PH + 4, PH + 7, s * 13.5, PZ1 - 1.7);
    p.box(WHITE, 2.2, 2.0, 2.2, s * 5, PH + 1.0, PZ1 - 1.1); // little pinnacles
    p.cone(SLATE, 1.2, 1.8, s * 5, PH + 2.9, PZ1 - 1.1, 4, Math.PI / 4);
  }
  // windows (arched tops), the big entrance arches
  for (let row = 0; row < 3; row++) {
    for (let i = -6; i <= 6; i++) {
      if (row === 0 && Math.abs(i) <= 1) continue;
      const x = i * 2.15;
      const y = 2.2 + row * 3.1;
      p.box(WIN, 1.0, 1.8, 0.1, x, y, PZ1 + 0.05);
      p.cyl(WIN, 0.5, 0.5, 0.1, x, y + 0.9, PZ1 + 0.05, 8, 0, Math.PI / 2);
      p.box(0xe3ddd0, 1.3, 0.15, 0.2, x, y - 1.0, PZ1 + 0.1);
    }
  }
  for (const x of [-2.15, 0, 2.15]) {
    p.box(0x4a3b2f, 1.6, 3.0, 0.12, x, 1.5, PZ1 + 0.06);
    p.cyl(0x4a3b2f, 0.8, 0.8, 0.12, x, 3.0, PZ1 + 0.06, 10, 0, Math.PI / 2);
  }
  for (const y of [5.1, 8.2]) p.box(0xe3ddd0, 30.2, 0.2, 0.3, 0, y - 1.3, PZ1 + 0.1); // string courses
  // tower clock face
  p.cyl(0xffffff, 1.0, 1.0, 0.1, 0, PH + 5, (PZ0 + PZ1) / 2 + 3.05, 16, 0, Math.PI / 2);
  p.box(0x343a40, 0.08, 0.8, 0.12, 0, PH + 5.25, (PZ0 + PZ1) / 2 + 3.1);
  const square = p.mesh();
  root.add(square);

  // water in the basin + the jets (animated)
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(BASIN_R - 0.3, 28),
    new THREE.MeshStandardMaterial({ color: 0x4dabf7, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.85 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, 0.72, FZ);
  root.add(water);
  const jetGeo = new THREE.CylinderGeometry(0.05, 0.13, 1, 6);
  jetGeo.translate(0, 0.5, 0);
  const jetMat = new THREE.MeshStandardMaterial({ color: 0xd0ebff, transparent: true, opacity: 0.65, roughness: 0.1 });
  const jets: { m: THREE.Mesh; base: number; ph: number }[] = [];
  const addJet = (x: number, y: number, z: number, base: number, lean = 0) => {
    const m = new THREE.Mesh(jetGeo, jetMat);
    m.position.set(x, y, z);
    m.rotation.z = lean;
    m.scale.y = base;
    root.add(m);
    jets.push({ m, base, ph: jets.length * 0.9 });
  };
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addJet(Math.cos(a) * 3.6, 0.72, FZ + Math.sin(a) * 3.6, 1.0);
  }
  addJet(-0.75, cy + 1.3, cz + 3.6, 0.6, 0.0); // from the lions' mouths (straight up, a little)
  addJet(0.75, cy + 1.3, cz + 3.6, 0.6, 0.0);

  // solids: fountain (no walking in it), palace
  F.solid(-BASIN_R - 0.3, BASIN_R + 0.3, FZ - BASIN_R - 0.3, FZ + BASIN_R + 0.3, 0.8);
  F.solid(-15.2, 15.2, PZ0 - 0.2, PZ1 + 0.3);
  F.solid(GEM_X - 0.45, GEM_X + 0.45, GEM_Z - 0.45, GEM_Z + 0.45, 0.9);
  const gem = gemMesh(0x74c0fc, 1.3);
  gem.position.set(GEM_X, 1.45, GEM_Z);
  root.add(gem);

  let boost = 0;
  let t = 0;
  const BOOST = 6;
  const say = sayEvery(ctx, 20);
  const edge = F.W(0, FZ + BASIN_R + 1.4);
  return {
    things: [
      kit.diamondAt(ctx, `gem:${ctx.city()}:cibeles`, F.W(GEM_X, GEM_Z), gem),
      {
        object: square,
        position: edge,
        radius: 2.2,
        interact() {
          if (boost < 1) {
            boost = BOOST;
            splash(true);
          }
          say(['É a fonte da Cibeles! Os leões puxam o carro da deusa.']);
        },
        update(dt) {
          t += dt;
          const k = boost > 0 ? Math.min(1, (BOOST - boost) / 0.6, boost / 1.0) : 0;
          if (boost > 0) boost = Math.max(0, boost - dt);
          for (const j of jets) j.m.scale.y = j.base * (1 + k * 3.2) + Math.sin(t * 6 + j.ph) * 0.08;
          water.rotation.z = t * 0.05;
        },
      } satisfies Interactable,
    ],
    debug: { at: [plot.x, plot.z], yaw: +plot.yaw.toFixed(2), edge: xz(edge), fountain: xz(F.W(0, FZ)), removed: plot.removed },
  };
}

/* ------------------------------------------------------------------ El Oso y el Madroño */

const OS_HW = 5;
const OS_HD = 5;
const bronzeMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.45, metalness: 0.55 });

function buildOso(scene: THREE.Scene, obstacles: Obstacle[], plot: Plot, ctx: GameCtx, kit: CityKit) {
  const root = plotRoot(scene, plot);
  const F = frame(plot, obstacles);
  paving(root, OS_HW * 2, OS_HD * 2, 0xd3cab8);
  const stone = new Painter();
  stone.box(0xb7ae9e, 3.0, 0.3, 3.0, 0, 0.15, 0);
  stone.box(0xcfc6b5, 2.2, 1.4, 2.2, 0, 1.0, 0);
  stone.box(0xb7ae9e, 2.5, 0.25, 2.5, 0, 1.82, 0);
  stone.box(0x9c917d, 1.2, 0.5, 0.08, 0, 1.0, 1.12); // plaque
  root.add(stone.mesh());
  const TOP = 1.95;
  const b = new Painter();
  const BR = 0x7a5530;
  const BRD = 0x5e3f22;
  // the strawberry tree: twisted trunk, a few branches (bronze), patinated leafy crown
  b.cyl(BRD, 0.18, 0.28, 3.0, 0.35, TOP + 1.5, -0.35, 7, 0, 0.08, -0.06);
  b.cyl(BRD, 0.1, 0.14, 1.3, 0.0, TOP + 2.8, -0.3, 6, 0, 0, 0.7);
  b.cyl(BRD, 0.1, 0.14, 1.2, 0.8, TOP + 2.9, -0.4, 6, 0, 0, -0.6);
  for (const [x, y, z, r] of [[0.35, 3.6, -0.35, 1.0], [-0.4, 3.3, -0.2, 0.75], [1.05, 3.4, -0.4, 0.75], [0.3, 3.2, 0.35, 0.7], [0.4, 3.3, -1.0, 0.7]] as const) {
    b.ball(0x56703f, r, x, TOP + y, z, 0.85, 1);
  }
  // the bear, standing on its hind legs, front paws up on the trunk, nose in the leaves
  const bx = -0.2;
  const bz = 0.45;
  for (const s of [-1, 1]) b.blob(BR, 1, bx + s * 0.22, TOP + 0.45, bz, 0.2, 0.45, 0.24); // hind legs
  for (const s of [-1, 1]) b.blob(BRD, 1, bx + s * 0.24, TOP + 0.06, bz + 0.12, 0.17, 0.08, 0.3); // feet
  b.blob(BR, 1, bx + 0.05, TOP + 1.15, bz - 0.1, 0.48, 0.68, 0.42, -0.28); // body leaning to the tree
  b.blob(BR, 1, bx + 0.12, TOP + 1.9, bz - 0.35, 0.3, 0.28, 0.32); // head
  b.blob(BRD, 1, bx + 0.15, TOP + 1.86, bz - 0.62, 0.13, 0.12, 0.17); // muzzle (to the tree)
  for (const s of [-1, 1]) b.ball(BR, 0.1, bx + 0.12 + s * 0.2, TOP + 2.15, bz - 0.3); // ears
  for (const s of [-1, 1]) b.cyl(BR, 0.1, 0.13, 0.9, bx + 0.2 + s * 0.25, TOP + 1.75, bz - 0.55, 6, 0, -0.9); // front legs up
  b.blob(BRD, 1, bx + 0.05, TOP + 0.85, bz + 0.3, 0.12, 0.1, 0.1); // little tail
  // turned a quarter so the street sees the bear side-on, paws up the trunk
  const turn = new THREE.Group();
  turn.rotation.y = Math.PI / 2;
  root.add(turn);
  const statue = b.mesh(bronzeMat);
  turn.add(statue);
  F.solid(-1.5, 1.5, -1.5, 1.5, TOP + 2);
  // jewel on the plinth, at the front-left corner (she reaches it from the paving)
  const gem = gemMesh(0xff6b6b, 1.2);
  gem.position.set(-0.85, TOP + 0.45, 0.85);
  root.add(gem);

  // madroño berries: hang in the crown, fall on a touch, roll a little, then grow back
  const berryMat = new THREE.MeshStandardMaterial({ color: 0xe8361f, roughness: 0.5, emissive: 0x400000 });
  const berryGeo = new THREE.SphereGeometry(0.09, 6, 5);
  type Berry = { m: THREE.Mesh; home: THREE.Vector3; v: THREE.Vector3; land: number };
  const berries: Berry[] = [];
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4;
    const r = 0.55 + (i % 3) * 0.22;
    const home = new THREE.Vector3(0.3 + Math.cos(a) * r, TOP + 2.9 + (i % 4) * 0.15, -0.35 + Math.sin(a) * r * 0.8);
    const m = new THREE.Mesh(berryGeo, berryMat);
    m.position.copy(home);
    turn.add(m);
    berries.push({ m, home, v: new THREE.Vector3(), land: 0 });
  }
  let fall = 0;
  let t = 0;
  const say = sayEvery(ctx, 20);
  const front = F.W(0, 2.4);
  return {
    things: [
      kit.diamondAt(ctx, `gem:${ctx.city()}:oso`, F.W(-0.85, 0.85), gem),
      {
        object: statue,
        position: front,
        radius: 1.9,
        interact() {
          if (fall <= 0) {
            fall = 6;
            berries.forEach((bb, i) => {
              if (i % 2) return; // half of them fall each time
              bb.v.set((Math.random() - 0.5) * 1.6, 0.5, 0.6 + Math.random() * 1.2);
              bb.land = 0;
            });
            [1568, 1319, 1175, 1047, 988].forEach((f, i) => tone(f, 0.1 + i * 0.12, 0.08, 'triangle', 0.035));
          }
          say(['É o Urso e o Medronheiro, o símbolo de Madrid!']);
        },
        update(dt) {
          t += dt;
          if (fall <= 0) {
            for (const bb of berries) bb.m.position.y = bb.home.y + Math.sin(t * 1.5 + bb.home.x * 5) * 0.015;
            return;
          }
          fall -= dt;
          for (let i = 0; i < berries.length; i += 2) {
            const bb = berries[i];
            if (fall <= 0) {
              bb.m.position.copy(bb.home); // grown back
              bb.m.scale.setScalar(1);
              continue;
            }
            if (fall < 1) {
              bb.m.scale.setScalar(Math.max(0.01, fall));
              continue;
            }
            const p = bb.m.position;
            const inPlinth = Math.abs(p.x) < 1.25 && Math.abs(p.z) < 1.25;
            const floor = inPlinth ? TOP + 0.09 : 0.11;
            bb.v.y -= 9.8 * dt;
            p.addScaledVector(bb.v, dt);
            if (p.y < floor) {
              p.y = floor;
              if (bb.land === 0) tone(1800 + i * 60, 0, 0.04, 'sine', 0.03);
              bb.land++;
              bb.v.y = Math.abs(bb.v.y) * 0.3;
              bb.v.x *= 0.6;
              bb.v.z *= 0.6;
            }
          }
        },
      } satisfies Interactable,
    ],
    debug: { at: [plot.x, plot.z], yaw: +plot.yaw.toFixed(2), front: xz(front), removed: plot.removed },
  };
}

/* ------------------------------------------------------------------ builder */

export function buildMadrid(scene: THREE.Scene, obstacles: Obstacle[], rng: () => number, ctx: GameCtx, world: World, kit: CityKit): Interactable[] {
  const things: Interactable[] = [];
  const debug: Record<string, unknown> = {};
  const spots: Record<string, { x: number; z: number }> = {};
  const failed: string[] = [];
  const G = plotGuards(world, obstacles);
  const away: { x: number; z: number; d: number }[] = [];

  const pa = pickPlot(world, obstacles, rng, PA_HW, PA_HD, { ideal: 55, away });
  if (pa) {
    G.guard(pa, PA_HW, PA_HD);
    const r = buildPuerta(scene, obstacles, pa, ctx, kit);
    things.push(...r.things);
    debug.alcala = r.debug;
    spots.alcala = spots.main = { x: pa.x, z: pa.z };
    away.push({ x: pa.x, z: pa.z, d: 40 });
  } else failed.push('alcala');

  const ci = pickPlot(world, obstacles, rng, CI_HW, CI_HD, { ideal: 75, away }) ?? pickPlot(world, obstacles, rng, CI_HW, CI_HD, { ideal: 75, away, margin: 1.5 });
  if (ci) {
    G.guard(ci, CI_HW, CI_HD);
    const r = buildCibeles(scene, obstacles, ci, ctx, kit);
    things.push(...r.things);
    debug.cibeles = r.debug;
    spots.cibeles = { x: ci.x, z: ci.z };
    away.push({ x: ci.x, z: ci.z, d: 40 });
  } else failed.push('cibeles');

  const os = pickPlot(world, obstacles, rng, OS_HW, OS_HD, { ideal: 45, away });
  if (os) {
    G.guard(os, OS_HW, OS_HD);
    const r = buildOso(scene, obstacles, os, ctx, kit);
    things.push(...r.things);
    debug.oso = r.debug;
    spots.oso = { x: os.x, z: os.z };
  } else failed.push('oso');

  G.release();
  if (failed.length) debug.failed = failed;
  kit.setDebug({ ...debug, spots, count: Object.keys(spots).filter((k) => k !== 'main').length });
  return things;
}
