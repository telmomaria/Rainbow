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
  profileGeo,
  sayEvery,
  splash,
  UP,
  xz,
  type CityKit,
  type Plot,
} from './landmarks-kit';
import { gemMesh } from './places';
import { onRoad, type Interactable, type Obstacle, type World } from './world';

/**
 * Paris — mais três ex-líbris além da Torre Eiffel (Telmo, 2026-12-07). Construídos depois da torre (landmarks.ts).
 *
 *  - Arco do Triunfo: arco monumental (abertura grande ao meio + aberturas laterais que atravessam os pilares),
 *    grupos esculpidos, relevos, friso, cornija e ático com escudos, numa praça redonda (a Étoile, com as avenidas
 *    desenhadas no chão). Por baixo do arco, a chama. Passar por baixo = a chama aviva + fanfarra + narradora.
 *  - Gioconda: pavilhão envidraçado com telhado em pirâmide de vidro (como a do Louvre); lá dentro, numa parede
 *    escura, o quadro (desenhado em canvas: domínio público, Leonardo da Vinci) com moldura dourada, vidro à frente
 *    e cordão. Chegar ao cordão = a luz acende sobre o quadro + narradora.
 *  - Palácio de Versailles: fachada creme em U com telhados de ardósia e dourados, grade com portão dourado à frente
 *    e jardins à francesa (canteiros de sebes baixas, topiárias, fonte com repuxos). Chegar ao portão = abre-se,
 *    os repuxos sobem e a narradora fala. Joia nos jardins.
 *
 * Sem UI; uma malha (cores por vértice) por monumento; partes animadas à parte.
 */

const STONE = 0xeddcbc;
const STONE_D = 0xcdbf9f;
const STONE_L = 0xf5eedf;
const GOLD = 0xe8b830;

const goldMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, metalness: 0.25, roughness: 0.45 });

/** A box from a to b (local), thickness th — for lattices and rails. */
function bar(p: Painter, color: number, a: THREE.Vector3, b: THREE.Vector3, th: number): void {
  const d = b.clone().sub(a);
  const len = d.length();
  const ry = Math.atan2(d.x, d.z);
  const rx = -Math.asin(d.y / (len || 1));
  p.add(new THREE.BoxGeometry(th, th, len), color, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, ry, rx);
}

/** Local position of the player in a plot frame. */
function toLocal(plot: Plot, w: THREE.Vector3): THREE.Vector3 {
  return new THREE.Vector3(w.x - plot.x, 0, w.z - plot.z).applyAxisAngle(UP, -plot.yaw);
}

/* ------------------------------------------------------------------ Arco do Triunfo */

const AR_HW = 12.5;
const SPAN = 3.3; // half width of the big opening
const PIER = 4; // pier width (x)
const OUT = SPAN + PIER; // 7.3 — half width of the arch
const DEP = 3.6; // half depth (z)
const BODY_H = 12;
const SPRING = 7; // springing line of the big arch
const SIDE_HW = 1.5; // half width of the side (transverse) openings
const SIDE_SPRING = 5;

/** A pier: side profile (z/y) with the transverse arch, extruded PIER m along x, outer face at x = ±OUT. */
function pierGeo(s: 1 | -1): THREE.BufferGeometry {
  const sh = new THREE.Shape();
  sh.moveTo(-DEP, 0);
  sh.lineTo(-SIDE_HW, 0);
  sh.lineTo(-SIDE_HW, SIDE_SPRING);
  sh.absarc(0, SIDE_SPRING, SIDE_HW, Math.PI, 0, true);
  sh.lineTo(SIDE_HW, 0);
  sh.lineTo(DEP, 0);
  sh.lineTo(DEP, BODY_H);
  sh.lineTo(-DEP, BODY_H);
  sh.lineTo(-DEP, 0);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: PIER, bevelEnabled: false, curveSegments: 10 });
  geo.rotateY(-Math.PI / 2); // shape x → z, extrusion → x ∈ [−PIER, 0]
  geo.translate(s > 0 ? OUT : -SPAN, 0, 0);
  return geo;
}

/** The part above the big opening (front view x/y), extruded through the whole depth. */
function spandrelGeo(): THREE.BufferGeometry {
  const sh = new THREE.Shape();
  sh.moveTo(-SPAN, SPRING);
  sh.absarc(0, SPRING, SPAN, Math.PI, 0, true);
  sh.lineTo(SPAN, BODY_H);
  sh.lineTo(-SPAN, BODY_H);
  sh.lineTo(-SPAN, SPRING);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: DEP * 2, bevelEnabled: false, curveSegments: 14 });
  geo.translate(0, 0, -DEP);
  return geo;
}

/** A sculpted group (relief): a few standing figures and a winged one above, on a panel. Front = +Z (or −Z). */
function sculptGroup(p: Painter, x: number, z: number, f: 1 | -1, big: boolean): void {
  const zf = z + f * 0.18;
  if (big) {
    p.box(STONE_D, 3.1, 4.9, 0.3, x, 3.55, z);
    for (const [dx, h] of [
      [-0.95, 1.0],
      [0, 1.15],
      [0.95, 0.95],
    ] as const) {
      p.blob(STONE_L, 0.42, x + dx, 2.4 + h * 0.3, zf, 0.9, 2.0 * h, 0.6);
      p.ball(STONE_L, 0.28, x + dx, 3.55 + h * 0.55, zf, 1, 0);
    }
    // the winged figure above (arms out, wings spread)
    p.blob(STONE_L, 0.36, x, 5.0, zf, 0.9, 1.4, 0.6);
    p.ball(STONE_L, 0.24, x, 5.7, zf, 1, 0);
    p.box(STONE_L, 1.3, 0.35, 0.12, x - 0.75, 5.35, zf, 0, 0, 0.5);
    p.box(STONE_L, 1.3, 0.35, 0.12, x + 0.75, 5.35, zf, 0, 0, -0.5);
    p.box(STONE_L, 0.9, 0.12, 0.12, x + 0.55, 5.85, zf, 0, 0, 0.6); // raised arm with a sword
  } else {
    p.box(STONE_D, 3.3, 2.1, 0.22, x, 9.3, z);
    for (let i = 0; i < 5; i++) {
      const dx = -1.25 + i * 0.62;
      p.blob(STONE_L, 0.2, x + dx, 9.05, zf, 1, 2.2, 0.6);
      p.ball(STONE_L, 0.14, x + dx, 9.75, zf, 1, 0);
    }
  }
}

function buildArc(scene: THREE.Scene, obstacles: Obstacle[], plot: Plot, ctx: GameCtx, kit: CityKit) {
  const root = plotRoot(scene, plot);
  const F = frame(plot, obstacles);
  // the round square (Étoile) with its avenues drawn on the ground
  const sq = new THREE.Mesh(new THREE.CircleGeometry(AR_HW - 0.3, 48), new THREE.MeshStandardMaterial({ color: 0xcbc3b2, roughness: 1 }));
  sq.rotation.x = -Math.PI / 2;
  sq.position.y = 0.02;
  sq.receiveShadow = true;
  root.add(sq);
  const p = new Painter();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
    const r = 9.6;
    p.box(0xa8a090, 0.35, 0.02, 4.2, Math.sin(a) * r, 0.035, Math.cos(a) * r, a);
  }
  p.add(new THREE.RingGeometry(AR_HW - 0.9, AR_HW - 0.3, 48).rotateX(-Math.PI / 2), 0x9c9484, 0, 0.032, 0);
  p.box(0xb9b09f, SPAN * 2, 0.02, DEP * 2, 0, 0.03, 0); // under the arch

  // —— the arch
  p.add(pierGeo(1), STONE, 0, 0, 0);
  p.add(pierGeo(-1), STONE, 0, 0, 0);
  p.add(spandrelGeo(), STONE, 0, 0, 0);
  for (const f of [1, -1] as const) {
    const zf = f * (DEP + 0.05);
    for (const s of [-1, 1]) {
      const px = s * (SPAN + PIER / 2);
      // plinths of the pier parts (never across the side opening)
      const zc = f * ((DEP + SIDE_HW) / 2 + 0.07);
      p.box(STONE_D, PIER + 0.3, 0.9, DEP - SIDE_HW + 0.15, px, 0.45, zc);
      sculptGroup(p, px, f * (DEP + 0.15), f, true);
      sculptGroup(p, px, f * (DEP + 0.11), f, false);
      p.box(STONE_D, PIER, 0.35, 0.25, px, SPRING - 0.6, zf); // impost band
      // the winged figures over the big arch
      p.blob(STONE_L, 0.4, s * 2.45, 10.75, zf + f * 0.1, 2.4, 0.7, 0.4, 0, 0, s * 0.35);
      p.box(STONE_L, 1.2, 0.3, 0.1, s * 2.0, 11.15, zf + f * 0.12, 0, 0, -s * 0.5);
    }
    // archivolt round the big opening + keystone
    p.add(new THREE.TorusGeometry(SPAN + 0.22, 0.2, 6, 18, Math.PI), STONE_D, 0, SPRING, zf, f > 0 ? 0 : Math.PI);
    for (const s of [-1, 1]) p.box(STONE_D, 0.4, SPRING - 0.9, 0.3, s * (SPAN + 0.22), (SPRING + 0.9) / 2, zf);
    p.box(STONE_L, 0.7, 1.1, 0.4, 0, SPRING + SPAN + 0.2, zf);
    // shields on the attic
    for (let i = 0; i < 10; i++) {
      const x = -6.3 + i * 1.4;
      p.cyl(STONE_L, 0.36, 0.36, 0.12, x, 13.6, f * (DEP + 0.07), 10, 0, Math.PI / 2);
    }
  }
  // side faces: frames round the transverse arches, reliefs above, shields
  for (const s of [-1, 1]) {
    const xf = s * (OUT + 0.05);
    p.add(new THREE.TorusGeometry(SIDE_HW + 0.18, 0.16, 6, 12, Math.PI), STONE_D, xf, SIDE_SPRING, 0, Math.PI / 2);
    for (const z of [-1, 1]) p.box(STONE_D, 0.25, SIDE_SPRING - 0.9, 0.32, xf, (SIDE_SPRING + 0.9) / 2, z * (SIDE_HW + 0.18));
    p.box(STONE_D, 0.25, 2.2, 5.2, s * (OUT + 0.1), 9.3, 0);
    for (let i = 0; i < 4; i++) p.blob(STONE_L, 0.2, s * (OUT + 0.25), 9.05, -1.8 + i * 1.2, 0.6, 2.2, 1);
    for (let i = 0; i < 4; i++) p.cyl(STONE_L, 0.36, 0.36, 0.12, s * (OUT + 0.07), 13.6, -2.4 + i * 1.6, 10, 0, 0, Math.PI / 2);
  }
  // frieze, cornice, attic, top cornice
  p.box(STONE_D, OUT * 2 + 0.1, 0.8, DEP * 2 + 0.1, 0, 11.4, 0);
  p.box(STONE_L, OUT * 2 + 0.8, 0.45, DEP * 2 + 0.8, 0, 12.2, 0);
  p.box(STONE, OUT * 2, 2.8, DEP * 2, 0, 13.82, 0);
  p.box(STONE_D, OUT * 2 + 0.15, 0.25, DEP * 2 + 0.15, 0, 14.6, 0);
  p.box(STONE_L, OUT * 2 + 0.4, 0.4, DEP * 2 + 0.4, 0, 15.4, 0);
  // the tomb slab under the arch (bronze edge) — the flame rises from its middle
  p.box(0x55524a, 0.95, 0.14, 1.7, 0, 0.07, 0);
  p.cyl(0x8c6b3a, 0.32, 0.36, 0.22, 0, 0.18, 0, 10);
  // jewel pedestal on the square
  const GX = -8.6;
  const GZ = 6.2;
  p.box(STONE_L, 0.9, 0.9, 0.9, GX, 0.45, GZ);
  const arch = p.mesh();
  root.add(arch);

  // the flame
  const flameMat = new THREE.MeshStandardMaterial({ color: 0xffa94d, emissive: 0xff7b1c, emissiveIntensity: 1.3, transparent: true, opacity: 0.92 });
  const coreMat = new THREE.MeshStandardMaterial({ color: 0xfff3bf, emissive: 0xffd43b, emissiveIntensity: 1.4 });
  const flame = new THREE.Group();
  flame.position.set(0, 0.28, 0);
  const tongues: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.7, 7), i === 0 ? coreMat : flameMat);
    const a = i * 2.1;
    m.position.set(i === 0 ? 0 : Math.cos(a) * 0.12, 0.35, i === 0 ? 0 : Math.sin(a) * 0.12);
    if (i === 0) m.scale.set(0.7, 0.8, 0.7);
    flame.add(m);
    tongues.push(m);
  }
  root.add(flame);

  // solids: the four pier parts (side openings stay free), the slab
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? SPAN : -OUT;
    const x1 = s > 0 ? OUT : -SPAN;
    F.solid(x0 - (s < 0 ? 0.15 : 0), x1 + (s > 0 ? 0.15 : 0), SIDE_HW, DEP + 0.25);
    F.solid(x0 - (s < 0 ? 0.15 : 0), x1 + (s > 0 ? 0.15 : 0), -DEP - 0.25, -SIDE_HW);
  }
  F.solid(-0.45, 0.45, -0.85, 0.85, 0.4);
  F.solid(GX - 0.45, GX + 0.45, GZ - 0.45, GZ + 0.45, 0.9);

  const gem = gemMesh(0x4dabf7, 1.3);
  gem.position.set(GX, 1.45, GZ);
  root.add(gem);

  const say = sayEvery(ctx, 25);
  let flare = 0;
  let t = 0;
  const under = F.W(0, 1.6);
  return {
    things: [
      kit.diamondAt(ctx, `gem:${ctx.city()}:arco`, F.W(GX, GZ), gem),
      {
        object: arch,
        position: under,
        radius: 2.4,
        interact() {
          if (flare < 1) {
            flare = 6;
            fanfare();
          }
          say(['É o Arco do Triunfo!']);
        },
        update(dt) {
          t += dt;
          if (flare > 0) flare = Math.max(0, flare - dt);
          const k = flare > 0 ? Math.min(1, (6 - flare) / 0.4, flare / 1.5) : 0;
          const h = 1 + k * 1.1;
          tongues.forEach((m, i) => {
            const f = 1 + Math.sin(t * (9 + i * 2.3) + i) * 0.14 + Math.sin(t * 23 + i * 4) * 0.06;
            const base = i === 0 ? 0.8 : 1;
            m.scale.set(base * (1 + k * 1.2), base * f * h, base * (1 + k * 1.2));
            m.position.y = 0.35 * f * h * base;
          });
          flameMat.emissiveIntensity = 1.3 + k * 1.2;
        },
      } satisfies Interactable,
    ],
    debug: { at: [plot.x, plot.z], yaw: +plot.yaw.toFixed(2), centre: xz(F.W(0, 0)), front: xz(F.W(0, AR_HW + 2)), gem: xz(F.W(GX, GZ)), removed: plot.removed },
  };
}

/** A short trumpet fanfare. */
function fanfare(): void {
  const notes: [number, number, number][] = [
    [392, 0, 0.16],
    [392, 0.18, 0.1],
    [523, 0.3, 0.16],
    [659, 0.48, 0.16],
    [784, 0.66, 0.5],
    [659, 1.2, 0.14],
    [784, 1.36, 0.9],
  ];
  for (const [f, s, d] of notes) {
    tone(f, s, d, 'sawtooth', 0.035);
    tone(f * 2, s, d, 'triangle', 0.02);
  }
  tone(131, 0, 0.3, 'sine', 0.12); // drum
  tone(131, 0.66, 0.3, 'sine', 0.12);
  tone(98, 1.36, 0.6, 'sine', 0.12);
}

/* ------------------------------------------------------------------ Gioconda (pavilhão) */

const MU_HW = 7.2;
const MU_HD = 8.4;
const RZ = -1.3; // room centre (z)
const RH = 5; // room half width (x)
const RD = 6.5; // room half depth (z) — deep enough for the camera to stay inside when she is at the rope
const WALL_H = 5;

/** The painting (Leonardo da Vinci, public domain), drawn so that it reads from a few metres away. */
export function giocondaTexture(): THREE.CanvasTexture {
  const W = 320;
  const H = 480;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const ell = (x: number, y: number, rx: number, ry: number, col: string, rot = 0) => {
    g.fillStyle = col;
    g.beginPath();
    g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    g.fill();
  };
  const poly = (pts: [number, number][], col: string) => {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (const [x, y] of pts.slice(1)) g.lineTo(x, y);
    g.closePath();
    g.fill();
  };

  // hazy sky and the blue-green landscape behind her (sfumato: blurred)
  const sky = g.createLinearGradient(0, 0, 0, H * 0.7);
  sky.addColorStop(0, '#8fae9c');
  sky.addColorStop(0.5, '#b4c4a4');
  sky.addColorStop(1, '#9aa57c');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  g.filter = 'blur(5px)';
  poly([[0, 210], [30, 170], [60, 185], [95, 160], [120, 200], [120, 330], [0, 330]], '#6f9488'); // left mountains (lower)
  poly([[200, 190], [230, 130], [262, 150], [292, 115], [320, 140], [320, 330], [200, 330]], '#6a8f86'); // right (higher)
  ell(55, 225, 50, 10, '#c7d3b6'); // lake on the left
  ell(270, 170, 40, 9, '#c9d5ba'); // lake on the right
  poly([[0, 250], [120, 240], [120, 330], [0, 330]], '#7d7f55');
  poly([[200, 230], [320, 220], [320, 330], [200, 330]], '#7a7b50');
  g.filter = 'blur(2px)';
  g.strokeStyle = '#b08a52';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(15, 300);
  g.bezierCurveTo(70, 280, 30, 262, 95, 248); // the winding road (left)
  g.stroke();
  g.fillStyle = '#9b7a4a'; // the little bridge (right)
  g.fillRect(238, 262, 60, 8);
  for (let i = 0; i < 3; i++) ell(250 + i * 18, 272, 6, 5, '#6f7a52');
  g.filter = 'none';
  // the low wall (parapet) of the loggia behind her
  g.fillStyle = '#5b4a2e';
  g.fillRect(0, 318, W, 22);

  // hair falling to the shoulders (behind the face), parted in the middle
  poly([[104, 110], [130, 66], [165, 56], [200, 66], [226, 110], [236, 190], [248, 292], [206, 298], [196, 214], [134, 214], [124, 300], [82, 294], [94, 190]], '#2b1d12');
  // dress (very dark) and the golden-brown sleeves with folds
  poly([[60, 300], [112, 262], [222, 258], [272, 298], [320, 400], [320, 480], [0, 480], [0, 410]], '#2a2a1c');
  g.filter = 'blur(1px)';
  poly([[52, 312], [100, 300], [122, 356], [168, 396], [214, 402], [214, 446], [150, 456], [62, 450], [28, 404]], '#86672f'); // her right arm, across the front
  poly([[236, 296], [276, 308], [306, 378], [302, 432], [262, 442], [246, 412], [256, 368]], '#7a5c2b'); // her left arm, on the armrest
  g.strokeStyle = 'rgba(45,30,10,0.55)';
  g.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    g.beginPath();
    g.moveTo(52 + i * 22, 410 - i * 4);
    g.quadraticCurveTo(66 + i * 22, 425, 60 + i * 24, 448);
    g.stroke();
  }
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    g.moveTo(262 + i * 12, 330 + i * 10);
    g.lineTo(272 + i * 10, 420);
    g.stroke();
  }
  g.filter = 'none';
  // the hands: her right hand resting on her left wrist
  ell(262, 424, 24, 14, '#d3ab70', -0.5);
  ell(228, 420, 34, 14, '#e2c088', 0.2);
  g.strokeStyle = 'rgba(120,80,40,0.5)';
  g.lineWidth = 1.4;
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.moveTo(236 + i * 6, 410 + i * 2);
    g.lineTo(256 + i * 5, 422 + i * 3);
    g.stroke();
  }
  // neck and the open, rounded neckline with its embroidered edge
  const ng = g.createLinearGradient(130, 0, 200, 0);
  ng.addColorStop(0, '#d7b278');
  ng.addColorStop(0.6, '#c9a46a');
  ng.addColorStop(1, '#9e7646');
  g.filter = 'blur(1.5px)';
  g.fillStyle = ng;
  g.beginPath();
  g.moveTo(142, 196);
  g.lineTo(188, 196);
  g.lineTo(198, 272);
  g.lineTo(130, 272);
  g.closePath();
  g.fill();
  g.filter = 'none';
  poly([[112, 214], [128, 196], [128, 272], [100, 280]], '#2b1d12'); // hair over the shoulders, either side of the neck
  poly([[200, 196], [214, 214], [232, 280], [200, 272]], '#2b1d12');
  g.fillStyle = '#ddb97e';
  g.beginPath();
  g.moveTo(108, 268);
  g.quadraticCurveTo(166, 318, 226, 264);
  g.lineTo(108, 268);
  g.fill();
  g.strokeStyle = '#8a6a33';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(108, 268);
  g.quadraticCurveTo(166, 320, 226, 264);
  g.stroke();
  g.strokeStyle = 'rgba(140,110,60,0.6)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(112, 273);
  g.quadraticCurveTo(166, 326, 222, 269);
  g.stroke();

  // the face: a soft oval, lit from the left, shading to the right
  const fg = g.createLinearGradient(118, 0, 212, 0);
  fg.addColorStop(0, '#ecca90');
  fg.addColorStop(0.55, '#e0bb80');
  fg.addColorStop(1, '#b08550');
  g.fillStyle = fg;
  g.beginPath();
  g.ellipse(164, 150, 45, 60, 0.04, 0, Math.PI * 2);
  g.fill();
  // high forehead with the hair parted in the middle over it
  g.fillStyle = '#2b1d12';
  g.beginPath();
  g.moveTo(116, 150);
  g.quadraticCurveTo(116, 76, 165, 72);
  g.quadraticCurveTo(214, 76, 212, 150);
  g.quadraticCurveTo(206, 108, 168, 100);
  g.quadraticCurveTo(124, 106, 116, 150);
  g.fill();
  // the very fine veil: a faint line over the forehead and a soft haze over the hair
  g.strokeStyle = 'rgba(30,22,12,0.55)';
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(120, 112);
  g.quadraticCurveTo(166, 94, 210, 112);
  g.stroke();
  g.fillStyle = 'rgba(70,55,35,0.25)';
  g.beginPath();
  g.moveTo(98, 140);
  g.quadraticCurveTo(102, 58, 165, 52);
  g.quadraticCurveTo(230, 58, 234, 140);
  g.quadraticCurveTo(220, 70, 165, 64);
  g.quadraticCurveTo(110, 70, 98, 140);
  g.fill();
  // eyes (no eyebrows), heavy lids, looking at us
  g.filter = 'blur(0.7px)';
  for (const [x, w] of [
    [145, 11],
    [183, 10],
  ] as const) {
    ell(x, 138, w + 4, 6, 'rgba(160,110,60,0.45)'); // shadow round the eye
    ell(x, 140, w, 3.6, '#efdab0');
    ell(x + 1.5, 140, 3.8, 3.6, '#3a2716');
    g.strokeStyle = '#5a3d22';
    g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(x - w, 140);
    g.quadraticCurveTo(x, 133.5, x + w, 139);
    g.stroke();
  }
  // nose: a soft shadow down its right side, small nostrils
  g.strokeStyle = 'rgba(150,100,55,0.55)';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(171, 142);
  g.quadraticCurveTo(176, 162, 175, 176);
  g.stroke();
  ell(167, 180, 4, 2.4, 'rgba(120,75,40,0.55)');
  ell(179, 180, 4, 2.4, 'rgba(120,75,40,0.6)');
  ell(173, 176, 9, 5, 'rgba(240,210,160,0.35)');
  // the famous little smile: closed lips, corners just turned up, soft shadows at the corners
  g.strokeStyle = '#874d33';
  g.lineWidth = 2.6;
  g.beginPath();
  g.moveTo(150, 194);
  g.quadraticCurveTo(167, 199, 186, 193);
  g.stroke();
  g.strokeStyle = 'rgba(120,70,40,0.45)';
  g.lineWidth = 2.5;
  for (const [x0, x1] of [
    [150, 146],
    [186, 190],
  ] as const) {
    g.beginPath();
    g.moveTo(x0, 194);
    g.lineTo(x1, 190);
    g.stroke();
  }
  ell(168, 201, 12, 3, 'rgba(190,120,85,0.4)'); // lower lip
  ell(172, 216, 22, 6, 'rgba(160,115,65,0.25)'); // chin shadow
  g.filter = 'none';

  // old varnish: a warm yellow-brown glaze and dark corners
  g.fillStyle = 'rgba(130,100,30,0.16)';
  g.fillRect(0, 0, W, H);
  const v = g.createRadialGradient(W / 2, H * 0.42, 80, W / 2, H / 2, 300);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(30,20,5,0.55)');
  g.fillStyle = v;
  g.fillRect(0, 0, W, H);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildMuseum(scene: THREE.Scene, obstacles: Obstacle[], plot: Plot, ctx: GameCtx, kit: CityKit) {
  const root = plotRoot(scene, plot);
  const F = frame(plot, obstacles);
  paving(root, MU_HW * 2, MU_HD * 2, 0xdcd3c2);
  const p = new Painter();
  const z0 = RZ - RD; // back wall
  const z1 = RZ + RD; // front (glass) wall
  const METAL = 0x5c636b;
  const WALL_IN = 0x2f4a5e; // the dark blue wall of the room
  const FLOOR = 0xc9bba3;

  p.box(FLOOR, RH * 2, 0.06, RD * 2, 0, 0.05, RZ);
  // back wall: stone outside, dark blue inside
  p.box(STONE, RH * 2 + 0.4, WALL_H, 0.4, 0, WALL_H / 2, z0 - 0.2);
  p.box(WALL_IN, RH * 2 - 0.2, WALL_H - 0.1, 0.05, 0, WALL_H / 2, z0 + 0.03);
  // glass sides and front: metal posts + top/bottom frames (the glass itself is a separate mesh)
  const posts = (ax: number, az: number, bx: number, bz: number, n: number, skip?: (i: number) => boolean) => {
    for (let i = 0; i <= n; i++) {
      if (skip?.(i)) continue;
      const x = ax + ((bx - ax) * i) / n;
      const z = az + ((bz - az) * i) / n;
      p.box(METAL, 0.12, WALL_H, 0.12, x, WALL_H / 2, z);
    }
  };
  posts(-RH, z0, -RH, z1, 10);
  posts(RH, z0, RH, z1, 10);
  posts(-RH, z1, RH, z1, 8, (i) => i === 3 || i === 4 || i === 5);
  p.box(METAL, 0.14, WALL_H, 0.14, -1.6, WALL_H / 2, z1);
  p.box(METAL, 0.14, WALL_H, 0.14, 1.6, WALL_H / 2, z1);
  p.box(METAL, 3.2, 0.25, 0.16, 0, 3.0, z1); // over the door
  for (const s of [-1, 1]) {
    p.box(METAL, 0.16, 0.2, RD * 2, s * RH, 0.1, RZ);
    p.box(METAL, (RH - 1.6) + 0.1, 0.2, 0.16, s * (1.6 + (RH - 1.6) / 2), 0.1, z1);
  }
  // top ring (stone) and the glass pyramid's metal lattice
  p.box(STONE_L, RH * 2 + 0.5, 0.35, 0.5, 0, WALL_H + 0.17, z0 - 0.1);
  for (const s of [-1, 1]) p.box(METAL, 0.14, 0.14, RD * 2 + 0.2, s * RH, WALL_H + 0.1, RZ);
  const PY_H = 4.2;
  const apex = new THREE.Vector3(0, WALL_H + 0.3 + PY_H, RZ);
  const cornersL: [number, number][] = [
    [-RH, -RD],
    [RH, -RD],
    [RH, RD],
    [-RH, RD],
  ];
  for (let i = 0; i < 4; i++) {
    const [ax, az] = cornersL[i];
    const [bx, bz] = cornersL[(i + 1) % 4];
    const A = new THREE.Vector3(ax, WALL_H + 0.3, RZ + az);
    const B = new THREE.Vector3(bx, WALL_H + 0.3, RZ + bz);
    bar(p, METAL, A, apex, 0.1);
    for (let k = 1; k < 4; k++) {
      // diamond lattice: lines from the base to the opposite edge
      const t = k / 4;
      const Pa = A.clone().lerp(B, t);
      bar(p, METAL, Pa, A.clone().lerp(apex, t), 0.035);
      bar(p, METAL, Pa, B.clone().lerp(apex, 1 - t), 0.035);
    }
  }
  // the painting: gold frame on the dark wall
  const PW = 1.5;
  const PH = 2.2;
  const PY = 2.75;
  const PZ = z0 + 0.12;
  p.box(GOLD, PW + 0.4, PH + 0.4, 0.12, 0, PY, z0 + 0.08);
  p.box(0xb8860b, PW + 0.18, PH + 0.18, 0.14, 0, PY, z0 + 0.09);
  // the lamp over it
  p.box(0x343a40, 0.9, 0.12, 0.6, 0, 4.45, z0 + 0.35);
  // the rope: brass posts and a red velvet rope in two swags
  const ROPE_Z = z0 + 1.35;
  for (const x of [-1.9, 0, 1.9]) {
    p.cyl(GOLD, 0.06, 0.06, 0.95, x, 0.5, ROPE_Z, 8);
    p.ball(GOLD, 0.09, x, 1.0, ROPE_Z, 1, 0);
    p.cyl(GOLD, 0.2, 0.22, 0.06, x, 0.06, ROPE_Z, 10);
  }
  for (const [a, b] of [
    [-1.9, 0],
    [0, 1.9],
  ] as const) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(a, 0.95, ROPE_Z),
      new THREE.Vector3((a + b) / 2, 0.72, ROPE_Z),
      new THREE.Vector3(b, 0.95, ROPE_Z),
    ]);
    p.add(new THREE.TubeGeometry(curve, 10, 0.04, 5, false), 0xa61e2a, 0, 0, 0);
  }
  // a bench for visitors and the small pools in front (like the Louvre)
  p.box(0x6b4f35, 2.2, 0.12, 0.6, -3.0, 0.48, z1 - 2.8);
  for (const x of [-3.9, -2.1]) p.box(0x343a40, 0.1, 0.45, 0.5, x, 0.22, z1 - 2.8);
  for (const s of [-1, 1]) p.box(STONE_D, 3.6, 0.4, 2.2, s * 4.4, 0.2, z1 + 1.6);
  // jewel pedestal (front right corner of the room)
  const GX = 3.4;
  const GZ = z1 - 2.4;
  p.box(STONE_L, 0.9, 0.9, 0.9, GX, 0.45, GZ);
  const hall = p.mesh();
  root.add(hall);

  // glass: walls and the pyramid
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xb9d7e8,
    transparent: true,
    opacity: 0.16,
    roughness: 0.05,
    metalness: 0.3,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const gp = new Painter();
  for (const s of [-1, 1]) gp.box(0xffffff, 0.04, WALL_H - 0.3, RD * 2, s * RH, WALL_H / 2 + 0.1, RZ);
  for (const s of [-1, 1]) gp.box(0xffffff, RH - 1.6, WALL_H - 0.3, 0.04, s * (1.6 + (RH - 1.6) / 2), WALL_H / 2 + 0.1, z1);
  gp.box(0xffffff, 3.2, WALL_H - 3.2, 0.04, 0, (WALL_H + 3.1) / 2, z1);
  gp.add(new THREE.ConeGeometry(RH * Math.SQRT2, PY_H, 4, 1, true).rotateY(Math.PI / 4).scale(1, 1, RD / RH), 0xffffff, 0, WALL_H + 0.3 + PY_H / 2, RZ);
  const glassMesh = gp.mesh(glassMat);
  glassMesh.castShadow = false;
  glassMesh.renderOrder = 2;
  root.add(glassMesh);
  // pool water
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x4f8fb8, roughness: 0.1, metalness: 0.2 });
  for (const s of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.8), waterMat);
    w.rotation.x = -Math.PI / 2;
    w.position.set(s * 4.4, 0.41, z1 + 1.6);
    root.add(w);
  }

  // the painting itself (lights up when she comes to the rope) + its protective glass + the light cone
  const tex = giocondaTexture();
  const paintMat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.12, roughness: 0.8 });
  const painting = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), paintMat);
  painting.position.set(0, PY, PZ + 0.06);
  root.add(painting);
  const pane = new THREE.Mesh(
    new THREE.PlaneGeometry(PW + 0.5, PH + 0.5),
    new THREE.MeshStandardMaterial({ color: 0xdff3ff, transparent: true, opacity: 0.12, roughness: 0.02, metalness: 0.5, depthWrite: false }),
  );
  pane.position.set(0, PY, PZ + 0.3);
  root.add(pane);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff1c2, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const beam = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.0, 16, 1, true), beamMat);
  beam.position.set(0, 3.4, z0 + 0.6);
  beam.rotation.x = -0.12;
  root.add(beam);
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0x6c6c6c, emissive: 0xffe8a3, emissiveIntensity: 0 });
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.3), bulbMat);
  bulb.position.set(0, 4.37, z0 + 0.35);
  root.add(bulb);

  // solids: back wall, glass sides, front either side of the door, the rope, the pools, bench, pedestal
  F.solid(-RH - 0.2, RH + 0.2, z0 - 0.4, z0 + 0.1);
  for (const s of [-1, 1]) {
    F.solid(s > 0 ? RH - 0.1 : -RH - 0.1, s > 0 ? RH + 0.1 : -RH + 0.1, z0, z1 + 0.1);
    F.solid(s > 0 ? 1.55 : -RH - 0.1, s > 0 ? RH + 0.1 : -1.55, z1 - 0.1, z1 + 0.1);
    F.solid(s * 4.4 - 1.8, s * 4.4 + 1.8, z1 + 0.5, z1 + 2.7, 0.4);
  }
  F.solid(-2.0, 2.0, z0, ROPE_Z + 0.1, 1.0);
  F.solid(-4.1, -1.9, z1 - 3.1, z1 - 2.5, 0.6);
  F.solid(GX - 0.45, GX + 0.45, GZ - 0.45, GZ + 0.45, 0.9);

  const gem = gemMesh(0xffd43b, 1.3);
  gem.position.set(GX, 1.45, GZ);
  root.add(gem);

  const say = sayEvery(ctx, 30);
  const spot = F.W(0, ROPE_Z + 1.8);
  let lit = 0; // 0..1
  let want = false;
  return {
    things: [
      kit.diamondAt(ctx, `gem:${ctx.city()}:gioconda`, F.W(GX, GZ), gem),
      {
        object: painting,
        position: spot,
        radius: 2.2,
        interact() {
          if (!want) {
            want = true;
            tone(880, 0, 0.5, 'sine', 0.05);
            tone(1320, 0.12, 0.7, 'sine', 0.04);
            tone(1760, 0.24, 0.9, 'sine', 0.03);
          }
          say(['É a Gioconda, pintada por Leonardo da Vinci!']);
        },
        update(dt) {
          if (want && ctx.player.distanceTo(spot) > 6) want = false;
          lit = THREE.MathUtils.clamp(lit + (want ? dt / 0.8 : -dt / 2), 0, 1);
          paintMat.emissiveIntensity = 0.12 + lit * 0.55;
          beamMat.opacity = lit * 0.07;
          bulbMat.emissiveIntensity = lit * 1.5;
          beam.visible = lit > 0.01;
        },
      } satisfies Interactable,
    ],
    debug: {
      at: [plot.x, plot.z],
      yaw: +plot.yaw.toFixed(2),
      door: xz(F.W(0, z1 + 2.5)),
      spot: xz(spot),
      painting: xz(F.W(0, PZ)),
      gem: xz(F.W(GX, GZ)),
      removed: plot.removed,
    },
  };
}

/* ------------------------------------------------------------------ Palácio de Versailles */

const VE_HW = 22;
const VE_HD = 17;
const CREAM = 0xf0e0bc;
const CREAM_D = 0xd6c194;
const SLATE = 0x4b5663;
const WIN = 0x5d7488;
const FRAME = 0xfbf7ee;
const HEDGE = 0x2e6b33;
const LAWN = 0x6fae4f;
const IRON = 0x1f2633;
const FENCE_Z = 16.4;
const GATE_HW = 2.5;
const FOUNT_Z = 2;
const FOUNT_R = 2.6;

/** A window on a face: (x, z) on the face, `ry` turns local +Z to the outside; tall arched (ground) or square (upper). */
function windowAt(p: Painter, x: number, y: number, z: number, ry: number, arched: boolean): void {
  const o = new THREE.Vector3(0, 0, 1).applyAxisAngle(UP, ry);
  const at = (d: number) => [x + o.x * d, z + o.z * d] as const;
  const [fx, fz] = at(0.03);
  const [gx, gz] = at(0.07);
  p.add(new THREE.BoxGeometry(1.25, 2.3, 0.1), FRAME, fx, y, fz, ry);
  p.add(new THREE.BoxGeometry(0.95, 2.05, 0.1), WIN, gx, y - 0.05, gz, ry);
  if (arched) p.add(new THREE.CylinderGeometry(0.48, 0.48, 0.1, 10), WIN, gx, y + 0.98, gz, ry, Math.PI / 2);
  else p.add(new THREE.BoxGeometry(1.45, 0.18, 0.16), CREAM_D, fx, y + 1.25, fz, ry);
}

function buildVersailles(scene: THREE.Scene, obstacles: Obstacle[], plot: Plot, ctx: GameCtx, kit: CityKit) {
  const root = plotRoot(scene, plot);
  const F = frame(plot, obstacles);
  paving(root, VE_HW * 2, VE_HD * 2, 0xe4d9bf); // gravel
  const p = new Painter();
  const gp = new Painter(); // gilded parts

  // —— the palace: main body at the back + two wings forward (a U round the gardens)
  const BZ0 = -17;
  const BZ1 = -11.5;
  const BCZ = (BZ0 + BZ1) / 2;
  const WZ1 = -4;
  const WCZ = (BZ0 + WZ1) / 2;
  const H = 7;
  p.box(CREAM, 30, H, BZ1 - BZ0, 0, H / 2, BCZ);
  for (const s of [-1, 1]) p.box(CREAM, 6, H, WZ1 - BZ0, s * 18, H / 2, WCZ);
  // string course and top cornice
  p.box(CREAM_D, 30.2, 0.3, BZ1 - BZ0 + 0.2, 0, 3.6, BCZ);
  p.box(CREAM_D, 30.5, 0.45, BZ1 - BZ0 + 0.5, 0, H, BCZ);
  for (const s of [-1, 1]) {
    p.box(CREAM_D, 6.2, 0.3, WZ1 - BZ0 + 0.2, s * 18, 3.6, WCZ);
    p.box(CREAM_D, 6.5, 0.45, WZ1 - BZ0 + 0.5, s * 18, H, WCZ);
  }
  // slate mansard roofs with gilded crests and finials
  const roofProf: [number, number][] = [
    [-2.95, 0],
    [2.95, 0],
    [1.5, 2.4],
    [-1.5, 2.4],
  ];
  p.add(profileGeo(roofProf, 30), SLATE, 0, H + 0.2, BCZ);
  gp.box(GOLD, 30, 0.18, 0.25, 0, H + 2.7, BCZ);
  gp.box(GOLD, 30.2, 0.12, 0.12, 0, H + 0.3, BZ1 + 0.2);
  for (let x = -13.5; x <= 13.5; x += 3) {
    gp.ball(GOLD, 0.2, x, H + 3.0, BCZ, 1.3, 0);
    p.box(CREAM, 0.9, 1.2, 0.9, x, H + 1.0, BZ1 - 0.55); // dormer
    p.box(WIN, 0.5, 0.75, 0.05, x, H + 0.95, BZ1 - 0.08);
    gp.ball(GOLD, 0.12, x, H + 1.75, BZ1 - 0.5, 1, 0);
  }
  for (const x of [-12, -6, 6, 12]) p.box(CREAM_D, 0.8, 1.6, 0.8, x, H + 3.0, BCZ);
  for (const s of [-1, 1]) {
    p.add(profileGeo(roofProf, WZ1 - BZ0), SLATE, s * 18, H + 0.2, WCZ, Math.PI / 2);
    gp.box(GOLD, 0.25, 0.18, WZ1 - BZ0, s * 18, H + 2.7, WCZ);
    for (let z = BZ0 + 1.5; z <= WZ1 - 1; z += 3) gp.ball(GOLD, 0.2, s * 18, H + 3.0, z, 1.3, 0);
  }
  // windows: main front (+Z), wing inner faces, wing ends, outer faces and the back
  for (let x = -13.75; x <= 13.8; x += 2.5) {
    if (Math.abs(x) < 4.5) continue; // the centre block has its own
    windowAt(p, x, 1.95, BZ1, 0, true);
    windowAt(p, x, 5.25, BZ1, 0, false);
    windowAt(p, x, 1.95, BZ0, Math.PI, true);
    windowAt(p, x, 5.25, BZ0, Math.PI, false);
  }
  for (const s of [-1, 1]) {
    for (let z = -10; z <= -5; z += 2.5) {
      windowAt(p, s * 15, 1.95, z, (s * Math.PI) / 2 + Math.PI, true);
      windowAt(p, s * 15, 5.25, z, (s * Math.PI) / 2 + Math.PI, false);
    }
    for (let z = -15.5; z <= -5; z += 2.6) {
      windowAt(p, s * 21, 1.95, z, (s * Math.PI) / 2, true);
      windowAt(p, s * 21, 5.25, z, (s * Math.PI) / 2, false);
    }
    for (const x of [16.5, 19.5]) {
      windowAt(p, s * x, 1.95, WZ1, 0, true);
      windowAt(p, s * x, 5.25, WZ1, 0, false);
    }
  }
  // centre block: forward, with a pediment, a gold clock, a gilded balcony and the door
  p.box(CREAM, 8, H + 0.6, 0.8, 0, (H + 0.6) / 2, BZ1 + 0.4);
  p.gable(CREAM_D, 0.9, 8.6, 1.7, 0, H + 0.6, BZ1 + 0.4, Math.PI / 2);
  gp.cyl(GOLD, 0.55, 0.55, 0.12, 0, H + 1.25, BZ1 + 0.88, 14, 0, Math.PI / 2);
  for (const x of [-2.6, 2.6]) {
    windowAt(p, x, 1.95, BZ1 + 0.8, 0, true);
    windowAt(p, x, 5.25, BZ1 + 0.8, 0, false);
  }
  windowAt(p, 0, 5.25, BZ1 + 0.8, 0, false);
  p.box(WIN, 1.7, 2.9, 0.1, 0, 1.45, BZ1 + 0.84);
  gp.add(new THREE.TorusGeometry(0.95, 0.09, 5, 12, Math.PI), GOLD, 0, 2.9, BZ1 + 0.87);
  gp.box(GOLD, 7.6, 0.1, 0.1, 0, 4.4, BZ1 + 1.35);
  gp.box(GOLD, 7.6, 0.1, 0.1, 0, 3.75, BZ1 + 1.35);
  for (let x = -3.7; x <= 3.71; x += 0.35) gp.box(GOLD, 0.05, 0.65, 0.05, x, 4.07, BZ1 + 1.35);
  p.box(CREAM_D, 7.8, 0.15, 0.6, 0, 3.7, BZ1 + 1.1);
  for (const x of [-3.6, -1.2, 1.2, 3.6]) p.box(CREAM_D, 0.35, H, 0.15, x, H / 2, BZ1 + 0.85); // pilasters
  // statues on top of the centre block
  for (const x of [-3.4, 3.4]) {
    p.blob(STONE_L, 0.25, x, H + 1.15, BZ1 + 0.4, 1, 2, 1);
    p.ball(STONE_L, 0.17, x, H + 1.75, BZ1 + 0.4, 1, 0);
  }

  // —— the railing with gold spear tips; stone pillars with gold urns
  const fenceRun = (ax: number, az: number, bx: number, bz: number) => {
    const len = Math.hypot(bx - ax, bz - az);
    const ry = Math.atan2(bx - ax, bz - az);
    const n = Math.max(1, Math.round(len / 0.32));
    p.add(new THREE.BoxGeometry(0.4, 0.45, len), CREAM_D, (ax + bx) / 2, 0.22, (az + bz) / 2, ry);
    p.add(new THREE.BoxGeometry(0.06, 0.08, len), IRON, (ax + bx) / 2, 0.75, (az + bz) / 2, ry);
    p.add(new THREE.BoxGeometry(0.06, 0.08, len), IRON, (ax + bx) / 2, 2.05, (az + bz) / 2, ry);
    for (let i = 0; i <= n; i++) {
      const x = ax + ((bx - ax) * i) / n;
      const z = az + ((bz - az) * i) / n;
      p.box(IRON, 0.05, 1.8, 0.05, x, 1.35, z);
      gp.cone(GOLD, 0.06, 0.2, x, 2.33, z, 5);
    }
    const m = Math.max(1, Math.round(len / 6));
    for (let i = 0; i <= m; i++) {
      const x = ax + ((bx - ax) * i) / m;
      const z = az + ((bz - az) * i) / m;
      p.box(CREAM, 0.55, 2.5, 0.55, x, 1.25, z);
      gp.cyl(GOLD, 0.16, 0.1, 0.35, x, 2.68, z, 8);
      gp.ball(GOLD, 0.15, x, 2.95, z, 1, 0);
    }
  };
  fenceRun(-21.3, FENCE_Z, -GATE_HW - 0.5, FENCE_Z);
  fenceRun(GATE_HW + 0.5, FENCE_Z, 21.3, FENCE_Z);
  for (const s of [-1, 1]) fenceRun(s * 21.3, FENCE_Z, s * 21.3, WZ1);
  // gate piers + the golden crown over the gate (a sun in the middle, like the Sun King's)
  for (const s of [-1, 1]) {
    p.box(CREAM, 0.9, 3.8, 0.9, s * (GATE_HW + 0.45), 1.9, FENCE_Z);
    p.box(CREAM_D, 1.1, 0.25, 1.1, s * (GATE_HW + 0.45), 3.85, FENCE_Z);
    gp.cyl(GOLD, 0.3, 0.18, 0.6, s * (GATE_HW + 0.45), 4.3, FENCE_Z, 8);
    gp.ball(GOLD, 0.25, s * (GATE_HW + 0.45), 4.75, FENCE_Z, 1.2, 0);
  }
  gp.add(new THREE.TorusGeometry(GATE_HW, 0.08, 5, 16, Math.PI), GOLD, 0, 3.6, FENCE_Z, 0, 0, 0, 1, 0.55, 1);
  gp.cyl(GOLD, 0.45, 0.45, 0.1, 0, 5.15, FENCE_Z, 14, 0, Math.PI / 2);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    gp.box(GOLD, 0.08, 0.4, 0.06, Math.sin(a) * 0.7, 5.15 + Math.cos(a) * 0.7, FENCE_Z, 0, 0, -a);
  }

  // —— the French gardens: four parterres of low hedges, lawn and flowers, topiary cones, gravel walks
  const parterres: [number, number, number, number][] = [];
  for (const s of [-1, 1]) {
    parterres.push([s > 0 ? 5 : -12, s > 0 ? 12 : -5, 7, 13.6]);
    parterres.push([s > 0 ? 5 : -12, s > 0 ? 12 : -5, -8.5, -3]);
  }
  const flowers = [0xe03131, 0xf783ac, 0xfcc419, 0xffffff];
  let fi = 0;
  for (const [x0, x1, pz0, pz1] of parterres) {
    const cx = (x0 + x1) / 2;
    const cz = (pz0 + pz1) / 2;
    const w = x1 - x0;
    const d = pz1 - pz0;
    p.box(LAWN, w, 0.06, d, cx, 0.04, cz);
    // hedge border
    p.box(HEDGE, w, 0.55, 0.35, cx, 0.3, pz0 + 0.18);
    p.box(HEDGE, w, 0.55, 0.35, cx, 0.3, pz1 - 0.18);
    p.box(HEDGE, 0.35, 0.55, d, x0 + 0.18, 0.3, cz);
    p.box(HEDGE, 0.35, 0.55, d, x1 - 0.18, 0.3, cz);
    // inner pattern: a ring of hedge, a cross of flowers, a cone in the middle and at the corners
    p.add(new THREE.TorusGeometry(Math.min(w, d) * 0.3, 0.17, 4, 22).rotateX(Math.PI / 2), HEDGE, cx, 0.25, cz);
    p.box(flowers[fi++ % 4], w - 1.4, 0.18, 0.4, cx, 0.12, cz);
    p.box(flowers[fi++ % 4], 0.4, 0.18, d - 1.4, cx, 0.12, cz);
    p.cone(HEDGE, 0.45, 1.6, cx, 0.85, cz, 8);
    for (const [ex, ez] of [
      [x0 + 0.6, pz0 + 0.6],
      [x1 - 0.6, pz0 + 0.6],
      [x0 + 0.6, pz1 - 0.6],
      [x1 - 0.6, pz1 - 0.6],
    ]) {
      p.cone(HEDGE, 0.42, 1.7, ex, 0.95, ez, 8);
    }
  }
  // topiary cones in white tubs along the sides
  const cones: [number, number][] = [];
  for (const s of [-1, 1]) for (const z of [0, 4.5, 8.5, 12.5]) cones.push([s * 17, z]);
  for (const [x, z] of cones) {
    p.box(FRAME, 0.9, 0.7, 0.9, x, 0.35, z);
    p.cone(HEDGE, 0.6, 2.4, x, 1.9, z, 8);
  }
  // the fountain: round basin, tiered centre with a gilded figure
  p.cyl(CREAM_D, FOUNT_R, FOUNT_R + 0.1, 0.55, 0, 0.27, FOUNT_Z, 28);
  p.cyl(CREAM, 0.6, 0.8, 1.0, 0, 0.6, FOUNT_Z, 12);
  p.cyl(CREAM_D, 1.1, 0.9, 0.18, 0, 1.15, FOUNT_Z, 14);
  gp.blob(GOLD, 0.3, 0, 1.7, FOUNT_Z, 1, 1.8, 1);
  gp.ball(GOLD, 0.2, 0, 2.3, FOUNT_Z, 1, 0);
  // jewel pedestal in the gardens (between the parterres on the right)
  const GX = 8.5;
  const GZ = 2;
  p.box(CREAM_D, 0.9, 0.9, 0.9, GX, 0.45, GZ);
  const palace = p.mesh();
  root.add(palace);
  const gilt = gp.mesh(goldMat);
  root.add(gilt);

  const water = new THREE.Mesh(
    new THREE.CircleGeometry(FOUNT_R - 0.15, 28),
    new THREE.MeshStandardMaterial({ color: 0x4dabf7, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.88 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, 0.5, FOUNT_Z);
  root.add(water);
  const jetGeo = new THREE.CylinderGeometry(0.04, 0.1, 1, 6);
  jetGeo.translate(0, 0.5, 0);
  const jetMat = new THREE.MeshStandardMaterial({ color: 0xd0ebff, transparent: true, opacity: 0.65, roughness: 0.1 });
  const jets: { m: THREE.Mesh; base: number; ph: number }[] = [];
  const addJet = (x: number, y: number, z: number, base: number, lx = 0, lz = 0) => {
    const m = new THREE.Mesh(jetGeo, jetMat);
    m.position.set(x, y, z);
    m.rotation.set(lx, 0, lz);
    m.scale.y = base;
    root.add(m);
    jets.push({ m, base, ph: jets.length * 0.9 });
  };
  addJet(0, 2.45, FOUNT_Z, 1.2);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = FOUNT_R - 0.45;
    addJet(Math.sin(a) * r, 0.5, FOUNT_Z + Math.cos(a) * r, 0.8, -Math.cos(a) * 0.35, Math.sin(a) * 0.35);
  }

  // the gate leaves (gilded), hinged on the piers, opening inwards
  const leaves: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const lp = new Painter();
    const sx = -s; // leaf extends from the hinge towards the middle
    const L = GATE_HW;
    for (let x = 0.1; x < L - 0.05; x += 0.2) lp.box(GOLD, 0.05, 2.9, 0.05, sx * x, 1.55, 0);
    for (const y of [0.15, 1.0, 2.95]) lp.box(GOLD, L, 0.1, 0.08, (sx * L) / 2, y, 0);
    for (let x = 0.1; x < L - 0.05; x += 0.2) lp.cone(GOLD, 0.06, 0.22, sx * x, 3.1, 0, 5);
    lp.add(new THREE.TorusGeometry(0.38, 0.05, 5, 14), GOLD, (sx * L) / 2, 2.0, 0);
    lp.box(GOLD, 0.12, 3.0, 0.1, sx * (L - 0.04), 1.55, 0);
    lp.box(GOLD, 0.12, 3.0, 0.1, sx * 0.04, 1.55, 0);
    const leaf = lp.mesh(goldMat);
    const pivot = new THREE.Group();
    pivot.position.set(s * GATE_HW, 0, FENCE_Z);
    pivot.add(leaf);
    root.add(pivot);
    leaves.push(pivot);
  }

  // solids: palace body, wings, centre block, fences (front and sides), gate (moves away when open), pillars,
  // parterres (low), cones, fountain, pedestal
  F.solid(-15, 15, BZ0, BZ1);
  F.solid(-4.1, 4.1, BZ1, BZ1 + 0.9);
  for (const s of [-1, 1]) F.solid(s > 0 ? 15 : -21, s > 0 ? 21 : -15, BZ0, WZ1);
  F.solid(-21.6, -GATE_HW - 0.2, FENCE_Z - 0.3, FENCE_Z + 0.3, 2.4);
  F.solid(GATE_HW + 0.2, 21.6, FENCE_Z - 0.3, FENCE_Z + 0.3, 2.4);
  F.solid(-21.6, -20.9, WZ1 - 0.5, FENCE_Z + 0.3, 2.4);
  F.solid(20.9, 21.6, WZ1 - 0.5, FENCE_Z + 0.3, 2.4);
  const gateBox = F.box(-GATE_HW, GATE_HW, FENCE_Z - 0.2, FENCE_Z + 0.2);
  gateBox.height = 3;
  const gateClosed = { ...gateBox };
  obstacles.push(gateBox);
  for (const [x0, x1, pz0, pz1] of parterres) F.solid(x0, x1, pz0, pz1, 0.6);
  for (const [x, z] of cones) F.solid(x - 0.5, x + 0.5, z - 0.5, z + 0.5);
  F.solid(-FOUNT_R, FOUNT_R, FOUNT_Z - FOUNT_R, FOUNT_Z + FOUNT_R, 0.6);
  F.solid(GX - 0.45, GX + 0.45, GZ - 0.45, GZ + 0.45, 0.9);

  const gem = gemMesh(0xb197fc, 1.3);
  gem.position.set(GX, 1.45, GZ);
  root.add(gem);

  const say = sayEvery(ctx, 40);
  const outside = F.W(0, FENCE_Z + 2.0);
  const edge = F.W(0, FOUNT_Z + FOUNT_R + 1.0);
  let open = false;
  let openK = 0;
  let boost = 0;
  let t = 0;
  const BOOST = 7;
  const kick = () => {
    if (boost < 1) {
      boost = BOOST;
      splash(true);
    }
  };
  return {
    things: [
      kit.diamondAt(ctx, `gem:${ctx.city()}:versailles`, F.W(GX, GZ), gem),
      {
        object: palace,
        position: outside,
        radius: 3.2,
        interact() {
          kick();
          say(['É o Palácio de Versailles!']);
        },
        update(dt) {
          t += dt;
          // the gate opens when she comes near it (from either side) or is inside the gardens; never shuts her in
          const lp = toLocal(plot, ctx.player);
          const inside = Math.abs(lp.x) < 21 && lp.z > BZ0 && lp.z < FENCE_Z;
          const near = Math.hypot(lp.x, lp.z - FENCE_Z) < 7;
          const want = inside || near;
          if (want !== open) {
            open = want;
            if (open) {
              Object.assign(gateBox, { minX: 1e6, maxX: 1e6, minZ: 1e6, maxZ: 1e6 });
              tone(196, 0, 0.35, 'sawtooth', 0.03);
              [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25 + i * 0.12, 0.35, 'triangle', 0.05));
            } else Object.assign(gateBox, gateClosed);
          }
          openK = THREE.MathUtils.clamp(openK + (open ? dt : -dt) / 1.4, 0, 1);
          const e = openK * openK * (3 - 2 * openK);
          leaves[0].rotation.y = e * 1.6;
          leaves[1].rotation.y = -e * 1.6;
          const k = boost > 0 ? Math.min(1, (BOOST - boost) / 0.8, boost / 1.2) : 0;
          if (boost > 0) boost = Math.max(0, boost - dt);
          for (const j of jets) j.m.scale.y = j.base * (1 + k * 2.5) + Math.sin(t * 6 + j.ph) * 0.06;
        },
      } satisfies Interactable,
      {
        object: water,
        position: edge,
        radius: 1.8,
        interact() {
          kick();
        },
      } satisfies Interactable,
    ],
    debug: {
      at: [plot.x, plot.z],
      yaw: +plot.yaw.toFixed(2),
      outside: xz(outside),
      gate: xz(F.W(0, FENCE_Z)),
      fountain: xz(F.W(0, FOUNT_Z)),
      palace: xz(F.W(0, BZ1)),
      gem: xz(F.W(GX, GZ)),
      removed: plot.removed,
    },
  };
}

/* ------------------------------------------------------------------ builder */

/** Versailles + Arco do Triunfo + Gioconda, placed after the Eiffel tower (which stays in landmarks.ts). */
export function buildParisExtras(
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
  const failed: string[] = [];
  const G = plotGuards(world, obstacles);
  const far = [...away];
  const pick = (hw: number, hd: number, ideal: number) =>
    pickPlot(world, obstacles, rng, hw, hd, { ideal, away: far }) ?? pickPlot(world, obstacles, rng, hw, hd, { ideal, away: far, margin: 1.5 });

  const ve = pick(VE_HW, VE_HD, 85);
  if (ve) {
    G.guard(ve, VE_HW, VE_HD);
    clearApproach(world, obstacles, ve, VE_HD, 5);
    const r = buildVersailles(scene, obstacles, ve, ctx, kit);
    things.push(...r.things);
    debug.versailles = r.debug;
    spots.versailles = { x: ve.x, z: ve.z };
    far.push({ x: ve.x, z: ve.z, d: 45 });
  } else failed.push('versailles');

  const ar = pick(AR_HW, AR_HW, 60);
  if (ar) {
    G.guard(ar, AR_HW, AR_HW);
    clearApproach(world, obstacles, ar, AR_HW, 4);
    const r = buildArc(scene, obstacles, ar, ctx, kit);
    things.push(...r.things);
    debug.arco = r.debug;
    spots.arco = { x: ar.x, z: ar.z };
    far.push({ x: ar.x, z: ar.z, d: 32 });
  } else failed.push('arco');

  const mu = pick(MU_HW, MU_HD, 45);
  if (mu) {
    G.guard(mu, MU_HW, MU_HD);
    clearApproach(world, obstacles, mu, MU_HD, 4);
    const r = buildMuseum(scene, obstacles, mu, ctx, kit);
    things.push(...r.things);
    debug.gioconda = r.debug;
    spots.gioconda = { x: mu.x, z: mu.z };
  } else failed.push('gioconda');

  G.release();
  if (failed.length) debug.failed = failed;
  return { things, debug, spots };
}

/**
 * Keep the way in free: placeholder buildings standing between the plot's front and the street are cleared
 * (a strip half `hw` wide from the front edge to the road), so the entrance is reachable and seen from the street.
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
