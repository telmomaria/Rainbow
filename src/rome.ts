import * as THREE from 'three';
import type { City } from './cities';
import { mat, rng } from './dino-models';
import { amphora } from './greece';
import { addNoSpawnZone, setNoSpawnZones, setPlayArea } from './spawn';
import { SPAWN, type Obstacle, type World } from './world';

/**
 * Season 2, level 6 — Império Romano (há cerca de 2000 anos, docs/season2.md): Rome with the Fórum (the Temple of
 * Saturn, a fountain fed by the aqueduct, statues), the aqueduct coming down from the hills with water running in its
 * channel, stone roads, the baths (termas), the Colosseum (a gladiator show she watches from her seat) and the Circus
 * Maximus (the chariot race she drives herself), the quay on the river Tiber with the merchant's boat.
 * This file builds the scenery; romeplay.ts brings it to life.
 *
 * Layout (she arrives at SPAWN (7, 7) facing +X, the time machine right behind her):
 *   Fórum N · aqueduct NE (along z = −30, ending over the Fórum fountain) · termas E · Colosseum NW · quay + Tiber W ·
 *   the Circus Maximus S (entrance gap in its north wall, by the emperor's box).
 */

export const ROM_HALF = 70;
export const ROM_MACHINE = { x: SPAWN.x - 8, z: SPAWN.z } as const;
/**
 * The Circus Maximus: the spina runs along X (x0..x1) at z; the track goes round it between rIn and rOut from its
 * centre line; the outer wall at `wall`. `fin` = x of the start / finish line, on the north straight.
 */
export const CIRCUS = { x0: -30, x1: 26, z: 42, rIn: 3.4, rOut: 10.4, wall: 11.4, fin: -4 } as const;
/** The emperor's box, on the north side over the finish line. */
export const BOX = { x: -4, x0: -8.5, x1: 0.5, z0: 25.6, z1: 30.2, floor: 2.4 } as const;
/** The way into the circus: a gap in its north wall. */
export const CGATE = { x0: 4, x1: 9 } as const;
/** The Colosseum: an ellipse (half-axes a along X, b along Z), the arena inside at ra of it; entrance on the south. */
export const COLOS = { x: -34, z: -24, a: 16, b: 13, h: 12, ra: 0.56, podium: 2.2, step: 0.05, rise: 0.8, rows: 9 } as const;
/** The Fórum: a paved square; the Temple of Saturn at its north end; the fountain the aqueduct pours into. */
export const FORUM = { x0: -12, x1: 20, z0: -52, z1: -16 } as const;
export const TEMPLE = { x: 2, z0: -52, z1: -41, half: 6, podium: 1.6 } as const;
export const FOUNTAIN = { x: 13.4, z: -30, r: 2.6 } as const;
/** The aqueduct: an arcade along z from x0 (the low end, over the fountain) to x1 (in the hills); top heights h0..h1. */
export const AQUA = { z: -30, x0: 16, x1: 76, h0: 3.6, h1: 8.6, span: 4 } as const;
/** The golden denarius on the fountain's rim (south side). */
export const DENARIO = { x: FOUNTAIN.x, z: FOUNTAIN.z + FOUNTAIN.r - 0.2 } as const;
/** The Tiber west of x, the quay along it. */
export const RIVER_X = -60;
export const QUAY = { x0: -60, x1: -55.5, z0: -6, z1: 22 } as const;
/** The little amphora on a crate on the quay, by the merchant's boat. */
export const ANFORA = { x: -57.2, z: 9 } as const;
/** The baths: a walled courtyard (door in the west wall, at z = door) with the warm pool. */
export const TERMAS = { x0: 36, x1: 58, z0: -16, z1: 4, door: 1.5 } as const;
export const POOL = { x0: 41, x1: 53, z0: -12, z1: -1 } as const;
/** The unfinished floor mosaic (a dolphin) and its mosaicist. */
export const MOSAIC = { x: -18, z: 14, s: 3.6 } as const;
/** The bakery and the grape stall, at the south edge of the Fórum. */
export const STALLS = { x: -4, z: -11 } as const;
export const SENATOR = { x: -4, z: -26 } as const;
export const KIDS = { x: 24, z: 16 } as const;

/** The track (Circus Maximus): length of a straight, the reference radius, a lap. */
export const TRACK_L = CIRCUS.x1 - CIRCUS.x0;
export const TRACK_R = (CIRCUS.rIn + CIRCUS.rOut) / 2;
export const TRACK_U = 2 * TRACK_L + 2 * Math.PI * TRACK_R;
/** Progress (u) of the finish line on the north straight. */
export const U_LINE = TRACK_L + Math.PI * TRACK_R + (CIRCUS.x1 - CIRCUS.fin);

/** A point on the track: progress u (any number: it wraps), distance r from the spina's centre line. */
export function trackPos(u: number, r: number): { x: number; z: number; heading: number; curve: boolean } {
  const C = CIRCUS;
  const L = TRACK_L;
  const half = Math.PI * TRACK_R;
  const s = ((u % TRACK_U) + TRACK_U) % TRACK_U;
  if (s < L) return { x: C.x0 + s, z: C.z + r, heading: -Math.PI / 2, curve: false };
  if (s < L + half) {
    const th = (s - L) / TRACK_R;
    return { x: C.x1 + r * Math.sin(th), z: C.z + r * Math.cos(th), heading: Math.atan2(-Math.cos(th), Math.sin(th)), curve: true };
  }
  if (s < 2 * L + half) return { x: C.x1 - (s - L - half), z: C.z - r, heading: Math.PI / 2, curve: false };
  const th = (s - 2 * L - half) / TRACK_R;
  return { x: C.x0 - r * Math.sin(th), z: C.z - r * Math.cos(th), heading: Math.atan2(Math.cos(th), -Math.sin(th)), curve: true };
}

/** The creatures never go into the circus, the baths or onto the quay's edge (romeplay / main.ts Monsters.blocked). */
export function romeBlocked(x: number, z: number): boolean {
  const C = CIRCUS;
  if (x > C.x0 - C.wall - 1 && x < C.x1 + C.wall + 1 && z > BOX.z0 - 1 && z < C.z + C.wall + 7) return true;
  if (x > TERMAS.x0 - 1 && x < TERMAS.x1 + 1 && z > TERMAS.z0 - 1 && z < TERMAS.z1 + 1) return true;
  return false;
}

const KEEP_CLEAR: { x: number; z: number; r: number }[] = [
  { x: SPAWN.x, z: SPAWN.z, r: 10 },
  { x: ROM_MACHINE.x, z: ROM_MACHINE.z, r: 5 },
  { x: MOSAIC.x, z: MOSAIC.z, r: 6 },
  { x: STALLS.x, z: STALLS.z, r: 7 },
  { x: KIDS.x, z: KIDS.z, r: 6 },
  { x: -26.5, z: -7.5, r: 5 }, // the Colosseum's ticket booth
];
const inRect = (x: number, z: number, x0: number, x1: number, z0: number, z1: number, m = 0) => x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m;
const inEllipse = (x: number, z: number, m: number) => ((x - COLOS.x) / (COLOS.a + m)) ** 2 + ((z - COLOS.z) / (COLOS.b + m)) ** 2 < 1;
/** Roads: [x0, x1, z0, z1]. */
export const ROADS: [number, number, number, number][] = [
  [6, 9, -16, 4], // north, to the Fórum
  [-56, 6, 0, 3], // west, to the quay
  [9, 36, 0, 3], // east, to the baths' door
  [6, 9, 10, 30.6], // south, to the circus gate
  [-35.5, -32.5, -11, 0], // to the Colosseum's entrance
];
const clearOf = (x: number, z: number, extra = 0) =>
  KEEP_CLEAR.every((c) => Math.hypot(x - c.x, z - c.z) > c.r + extra) &&
  !inRect(x, z, CIRCUS.x0 - CIRCUS.wall, CIRCUS.x1 + CIRCUS.wall, BOX.z0 - 1, CIRCUS.z + CIRCUS.wall + 7, 2 + extra) &&
  !inEllipse(x, z, 3 + extra) &&
  !inRect(x, z, FORUM.x0, FORUM.x1, FORUM.z0, FORUM.z1, 2 + extra) &&
  !inRect(x, z, AQUA.x0 - 1, AQUA.x1, AQUA.z - 1, AQUA.z + 1, 2.5 + extra) &&
  !inRect(x, z, TERMAS.x0, TERMAS.x1, TERMAS.z0, TERMAS.z1, 2 + extra) &&
  !inRect(x, z, -80, QUAY.x1, -80, 80, 2 + extra) &&
  ROADS.every(([x0, x1, z0, z1]) => !inRect(x, z, x0, x1, z0, z1, 1.5 + extra));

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
/** Running water: light streaks on blue (offset animated by romeplay.ts → it flows). */
export function flowTex(): THREE.CanvasTexture {
  return canvasTex(64, 128, (g) => {
    g.fillStyle = '#3f8fd0';
    g.fillRect(0, 0, 64, 128);
    const r = rng(5);
    for (let i = 0; i < 26; i++) {
      g.fillStyle = `rgba(220,240,255,${0.35 + r() * 0.5})`;
      g.fillRect(r() * 60, r() * 128, 2 + r() * 4, 10 + r() * 22);
    }
  }, [1, 1]);
}
/** Roman road: big polygonal grey basalt stones. */
function basaltTex(): THREE.CanvasTexture {
  return canvasTex(128, 128, (g) => {
    g.fillStyle = '#4b4b4f';
    g.fillRect(0, 0, 128, 128);
    const r = rng(9);
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) {
        const cx = x * 32 + 16 + (r() - 0.5) * 6;
        const cy = y * 32 + 16 + (r() - 0.5) * 6;
        const shade = 100 + Math.floor(r() * 40);
        g.fillStyle = `rgb(${shade},${shade},${shade + 6})`;
        g.beginPath();
        const n = 5 + Math.floor(r() * 2);
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2 + r() * 0.3;
          const rr = 13 + r() * 3;
          if (k === 0) g.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
          else g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
        }
        g.closePath();
        g.fill();
      }
  }, [1, 1]);
}
/** Travertine paving of the Fórum: big pale slabs. */
function slabTex(): THREE.CanvasTexture {
  return canvasTex(128, 128, (g) => {
    g.fillStyle = '#cdbf9f';
    g.fillRect(0, 0, 128, 128);
    const r = rng(13);
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 2; x++) {
        const s = 200 + Math.floor(r() * 30);
        g.fillStyle = `rgb(${s},${s - 12},${s - 40})`;
        g.fillRect(x * 64 + (y % 2) * 32 + 1, y * 32 + 1, 62, 30);
      }
  }, [1, 1]);
}
/** The Colosseum's outer wall: three rows of arches with half columns, and the attic with small windows. */
function colosseumTex(): THREE.CanvasTexture {
  return canvasTex(128, 256, (g) => {
    g.fillStyle = '#d9c9a3';
    g.fillRect(0, 0, 128, 256);
    g.fillStyle = '#c9b78e';
    g.fillRect(0, 0, 128, 56); // the attic
    for (let k = 0; k < 2; k++) {
      g.fillStyle = '#3a3226';
      g.fillRect(24 + k * 64, 22, 14, 12);
    }
    for (let row = 0; row < 3; row++) {
      const y0 = 64 + row * 64;
      g.fillStyle = '#bfae86';
      g.fillRect(0, y0 - 4, 128, 6); // cornice
      for (let k = 0; k < 2; k++) {
        const cx = 32 + k * 64;
        g.fillStyle = '#3a3226';
        g.beginPath();
        g.moveTo(cx - 18, y0 + 58);
        g.lineTo(cx - 18, y0 + 22);
        g.arc(cx, y0 + 22, 18, Math.PI, 0);
        g.lineTo(cx + 18, y0 + 58);
        g.closePath();
        g.fill();
        // half columns between the arches
        g.fillStyle = '#e6d8b5';
        g.fillRect(cx + 26, y0 + 4, 8, 56);
      }
    }
  }, [22, 1]);
}
/** The dolphin mosaic (complete or with the middle still bare mortar). */
export function mosaicTex(done: boolean): THREE.CanvasTexture {
  return canvasTex(256, 256, (g) => {
    const r = rng(21);
    // tesserae: a grid of little squares
    const T = 8;
    const sea = (x: number, y: number) => {
      const d = Math.hypot(x - 128, y - 128);
      if (d > 118) return '#1b1b1b';
      if (d > 108) return '#f0e6d0';
      return y + Math.sin(x / 18) * 8 > 170 ? '#2f6fb3' : '#e9dcc0';
    };
    const dolphin = (x: number, y: number) => {
      // a leaping dolphin: an arched body + fins (blue-grey), a white belly
      const ax = (x - 128) / 70;
      const ay = (y - 140 + Math.cos(ax * 1.6) * 40) / 16;
      if (Math.abs(ax) < 1 && Math.abs(ay) < 1 - ax * ax * 0.6) return ay > 0.3 ? '#dfe7ef' : '#4a6a8a';
      if (Math.hypot(x - 128, y - 98) < 14 && y < 98) return '#4a6a8a'; // dorsal fin
      if (x > 190 && x < 214 && Math.abs(y - 120 + (x - 190) * 0.8) < 8) return '#4a6a8a'; // tail
      return null;
    };
    for (let y = 0; y < 256; y += T)
      for (let x = 0; x < 256; x += T) {
        const cx = x + T / 2;
        const cy = y + T / 2;
        const bare = !done && Math.hypot(cx - 128, cy - 130) < 62;
        let c = dolphin(cx, cy) ?? sea(cx, cy);
        if (bare) c = '#b8ad98';
        g.fillStyle = c;
        g.fillRect(x + 0.6, y + 0.6, T - 1.2 - r() * 0.6, T - 1.2 - r() * 0.6);
      }
  });
}

function groundMesh(): THREE.Mesh {
  const g = new THREE.PlaneGeometry(520, 520, 130, 130);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const colors: number[] = [];
  const c = new THREE.Color();
  const r = rng(37);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    let y = romeHillY(x, z);
    // the Tiber's bed to the west (the water sits at −0.25)
    if (x < RIVER_X && x > -86) y = Math.min(y, -1.6 * Math.min(1, (RIVER_X - x) / 4));
    pos.setY(i, y);
    const g0 = 0.9 + r() * 0.18;
    // green Roman countryside, paler where it's trodden
    c.setRGB(0.5 * g0, 0.62 * g0, 0.34 * g0);
    if (y < -0.2) c.setRGB(0.45, 0.4, 0.3);
    if (y > 3) c.lerp(new THREE.Color(0.36, 0.5, 0.28), Math.min(1, y / 14));
    if (y > 16) c.lerp(new THREE.Color(0.58, 0.58, 0.52), Math.min(1, (y - 16) / 8));
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
  m.receiveShadow = true;
  return m;
}
/** The hills round Rome (outside the play area): trees out there stand on them. */
export function romeHillY(x: number, z: number): number {
  const edge = Math.max(Math.abs(x), Math.abs(z));
  if (edge <= ROM_HALF + 4) return 0;
  const k = Math.min(1, (edge - ROM_HALF - 4) / 80);
  const a = Math.atan2(z, x);
  return k * k * (14 + 6 * Math.sin(a * 7) + 4 * Math.sin(a * 13 + 1));
}

function romanSky(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(340, 32, 16);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vP;
      void main(){
        float h = clamp(vP.y, -0.2, 1.0);
        vec3 horizon = vec3(0.96, 0.93, 0.86);
        vec3 top = vec3(0.22, 0.5, 0.9);
        gl_FragColor = vec4(mix(horizon, top, smoothstep(0.0, 0.5, h)), 1.0);
      }`,
  });
  return new THREE.Mesh(geo, m);
}

// ---------------------------------------------------------------- pieces
/** A marble column (Corinthian-ish: a leafy capital). Base at y = 0. */
export function column(h: number, r: number, m: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.25, r * 1.3, 0.2, 14), m);
  base.position.y = 0.1;
  g.add(base);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.88, r, h - 0.6, 14), m);
  shaft.position.y = 0.2 + (h - 0.6) / 2;
  shaft.castShadow = true;
  g.add(shaft);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.35, r * 0.9, 0.32, 14), m);
  cap.position.y = h - 0.26;
  g.add(cap);
  const abacus = new THREE.Mesh(new THREE.BoxGeometry(r * 2.8, 0.1, r * 2.8), m);
  abacus.position.y = h - 0.05;
  g.add(abacus);
  return g;
}
function cypress(h: number): THREE.Group {
  const g = new THREE.Group();
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.8, 5), mat(0x5c4630));
  t.position.y = 0.4;
  g.add(t);
  const c = new THREE.Mesh(new THREE.ConeGeometry(0.75, h, 8), mat(0x2f5a2e));
  c.position.y = h / 2 + 0.5;
  c.castShadow = true;
  g.add(c);
  return g;
}
/** The umbrella pine of Rome: a tall bare trunk and a wide flat crown. */
function umbrellaPine(seed: number, s = 1): THREE.Group {
  const g = new THREE.Group();
  const r = rng(seed);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 6, 7), mat(0x7a5a3e));
  trunk.position.y = 3;
  trunk.rotation.z = (r() - 0.5) * 0.25;
  g.add(trunk);
  const leaf = mat(0x3f6b2f);
  for (let k = 0; k < 4; k++) {
    const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6 + r() * 0.6, 0), leaf);
    blob.position.set((r() - 0.5) * 2.4, 6.2 + r() * 0.5, (r() - 0.5) * 2.4);
    blob.scale.y = 0.42;
    blob.castShadow = true;
    g.add(blob);
  }
  g.scale.setScalar(s);
  return g;
}
/** A Roman house: ochre / terracotta walls, a red tiled roof, a dark doorway, small windows (sometimes 2 floors). */
function house(w: number, d: number, h: number, wall: number): THREE.Group {
  const g = new THREE.Group();
  const walls = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(wall));
  walls.position.y = h / 2;
  walls.castShadow = walls.receiveShadow = true;
  g.add(walls);
  const roofGeo = new THREE.ConeGeometry(Math.SQRT1_2, 1.1, 4);
  roofGeo.rotateY(Math.PI / 4); // a square base of side 1
  const roof = new THREE.Mesh(roofGeo, mat(0xb5532d));
  roof.scale.set(w + 0.4, 1, d + 0.4);
  roof.position.y = h + 0.55;
  roof.castShadow = true;
  g.add(roof);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.9, 0.05), mat(0x4a3320));
  door.position.set(0, 0.95, d / 2 + 0.02);
  g.add(door);
  const dark = mat(0x3a2a1e);
  const floors = h > 4.5 ? 2 : 1;
  for (let f = 0; f < floors; f++)
    for (const s of [-1, 1]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.05), dark);
      win.position.set(s * w * 0.3, 1.9 + f * 2.4 + (f === 0 ? 0.4 : 0), d / 2 + 0.02);
      g.add(win);
    }
  if (floors > 1) {
    // a wooden balcony
    const bal = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, 0.1, 0.7), mat(0x7a5a3e));
    bal.position.set(0, 3.0, d / 2 + 0.35);
    g.add(bal);
  }
  return g;
}

// ---------------------------------------------------------------- the Fórum
function buildForum(scene: THREE.Scene, obstacles: Obstacle[]): void {
  const F = FORUM;
  const paveT = slabTex();
  paveT.repeat.set((F.x1 - F.x0) / 4, (F.z1 - F.z0) / 4);
  const pave = new THREE.Mesh(new THREE.PlaneGeometry(F.x1 - F.x0, F.z1 - F.z0), new THREE.MeshStandardMaterial({ map: paveT, roughness: 0.95 }));
  pave.rotation.x = -Math.PI / 2;
  pave.position.set((F.x0 + F.x1) / 2, 0.015, (F.z0 + F.z1) / 2);
  pave.receiveShadow = true;
  scene.add(pave);

  // the Temple of Saturn: a high podium with steps at the front (south), 6 columns in front, the cella behind
  const T = TEMPLE;
  const marble = mat(0xefe8d8);
  const stone = mat(0xd6c8a8);
  const w = T.half * 2;
  const podium = new THREE.Mesh(new THREE.BoxGeometry(w, T.podium, T.z1 - T.z0 - 2.4), stone);
  podium.position.set(T.x, T.podium / 2, (T.z0 + T.z1 - 2.4) / 2);
  podium.castShadow = podium.receiveShadow = true;
  scene.add(podium);
  for (let k = 0; k < 5; k++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(w - 2, T.podium * ((k + 1) / 5), 0.48), stone);
    st.position.set(T.x, (T.podium * ((k + 1) / 5)) / 2, T.z1 - k * 0.48 - 0.24);
    scene.add(st);
  }
  const floor = T.podium;
  const colH = 7;
  const front = T.z1 - 3.0;
  for (let i = 0; i < 6; i++) {
    const x = T.x - T.half + 0.8 + (i * (w - 1.6)) / 5;
    const c = column(colH, 0.42, marble);
    c.position.set(x, floor, front);
    scene.add(c);
  }
  for (const s of [-1, 1])
    for (let k = 1; k <= 2; k++) {
      const c = column(colH, 0.42, marble);
      c.position.set(T.x + s * (T.half - 0.8), floor, front - k * 2.4);
      scene.add(c);
    }
  const cella = new THREE.Mesh(new THREE.BoxGeometry(w - 1.6, colH, T.z1 - T.z0 - 8.4), mat(0xe2d6bb));
  cella.position.set(T.x, floor + colH / 2, T.z0 + (T.z1 - T.z0 - 8.4) / 2 + 0.2);
  cella.castShadow = true;
  scene.add(cella);
  const door = new THREE.Mesh(new THREE.BoxGeometry(2.2, 4, 0.06), mat(0x8a6a3a, { metalness: 0.4 }));
  door.position.set(T.x, floor + 2, T.z0 + (T.z1 - T.z0 - 8.4) + 0.24);
  scene.add(door);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 1.0, T.z1 - T.z0 - 2.2), marble);
  beam.position.set(T.x, floor + colH + 0.5, (T.z0 + T.z1 - 2.6) / 2);
  beam.castShadow = true;
  scene.add(beam);
  const ped = new THREE.Shape();
  ped.moveTo(-(w + 0.3) / 2, 0);
  ped.lineTo((w + 0.3) / 2, 0);
  ped.lineTo(0, 2.2);
  ped.lineTo(-(w + 0.3) / 2, 0);
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(ped, { depth: T.z1 - T.z0 - 2.2, bevelEnabled: false }), mat(0xb5532d));
  roof.position.set(T.x, floor + colH + 1.0, T.z0 + 0.2);
  roof.castShadow = true;
  scene.add(roof);
  const tymp = new THREE.Mesh(new THREE.ShapeGeometry(ped), marble);
  tymp.scale.set(0.98, 0.95, 1);
  tymp.position.set(T.x, floor + colH + 1.0, T.z1 - 2.38);
  scene.add(tymp);
  obstacles.push({ minX: T.x - T.half, maxX: T.x + T.half, minZ: T.z0, maxZ: T.z1 - 2.4 + 0.1 });
  obstacles.push({ minX: T.x - T.half + 1, maxX: T.x + T.half - 1, minZ: T.z1 - 2.4, maxZ: T.z1 });
  addNoSpawnZone({ minX: T.x - T.half - 1, maxX: T.x + T.half + 1, minZ: T.z0 - 1, maxZ: T.z1 + 1.5 });

  // a portico along the west side of the square (columns, a back wall, a tiled roof), amphorae under it
  const px = F.x0;
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 4.4, 24), mat(0xe6d8bb));
  back.position.set(px + 0.25, 2.2, -36);
  back.castShadow = true;
  scene.add(back);
  obstacles.push({ minX: px, maxX: px + 0.6, minZ: -48, maxZ: -24 });
  for (let i = 0; i < 9; i++) {
    const z = -47 + i * 3;
    const c = column(4.0, 0.3, marble);
    c.position.set(px + 3.6, 0, z);
    scene.add(c);
    obstacles.push({ minX: px + 3.25, maxX: px + 3.95, minZ: z - 0.35, maxZ: z + 0.35 });
  }
  const pr = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.3, 24.6), mat(0xb5532d));
  pr.position.set(px + 2, 4.25, -36);
  pr.rotation.z = 0.1;
  scene.add(pr);
  for (let i = 0; i < 5; i++) {
    const a = amphora(i % 2 ? 0xc2652a : 0x8a4f2a);
    a.position.set(px + 1.1, 0, -45 + i * 4.5);
    scene.add(a);
  }
  addNoSpawnZone({ minX: px - 1, maxX: px + 4.5, minZ: -49, maxZ: -23 });

  // the fountain the aqueduct pours into: a round basin with a stone rim and a central bowl
  const Fo = FOUNTAIN;
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(Fo.r, Fo.r + 0.1, 0.6, 32, 1, true), stone);
  rim.position.set(Fo.x, 0.3, Fo.z);
  scene.add(rim);
  const rimTop = new THREE.Mesh(new THREE.TorusGeometry(Fo.r, 0.14, 6, 40), mat(0xe2d6bb));
  rimTop.rotation.x = Math.PI / 2;
  rimTop.position.set(Fo.x, 0.6, Fo.z);
  scene.add(rimTop);
  const ped2 = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 1.2, 10), stone);
  ped2.position.set(Fo.x, 0.6, Fo.z);
  scene.add(ped2);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.3, 0.3, 16), stone);
  bowl.position.set(Fo.x, 1.25, Fo.z);
  scene.add(bowl);
  obstacles.push({ minX: Fo.x - Fo.r, maxX: Fo.x + Fo.r, minZ: Fo.z - Fo.r, maxZ: Fo.z + Fo.r, height: 0.6 });
  addNoSpawnZone({ minX: Fo.x - Fo.r - 1, maxX: Fo.x + Fo.r + 1, minZ: Fo.z - Fo.r - 1, maxZ: Fo.z + Fo.r + 1 });

  // two statues on pedestals: the emperor Augustus (arm raised) and a lady in a long stola
  for (const [x, z, rot, arm] of [[-6, -40, Math.PI * 0.85, true], [16, -44, -Math.PI * 0.85, false]] as const) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.6, 1.4), stone);
    base.position.set(x, 0.8, z);
    scene.add(base);
    const st = marbleStatue(arm);
    st.position.set(x, 1.6, z);
    st.rotation.y = rot;
    scene.add(st);
    obstacles.push({ minX: x - 0.75, maxX: x + 0.75, minZ: z - 0.75, maxZ: z + 0.75 });
  }
  addNoSpawnZone({ minX: F.x0, maxX: F.x1, minZ: F.z0, maxZ: F.z1 });
}
/** A white marble statue (the folk silhouette, in marble): a toga, the right arm raised like Augustus. Faces −Z. */
function marbleStatue(arm: boolean): THREE.Group {
  const m = mat(0xf1ece0);
  const g = new THREE.Group();
  const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.45, 1.5, 12), m);
  robe.position.y = 0.75;
  g.add(robe);
  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.33, 0.45, 4, 10), m);
  chest.position.y = 1.65;
  g.add(chest);
  const drape = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.2, 0.7), m);
  drape.position.set(-0.32, 1.4, 0);
  drape.rotation.z = 0.2;
  g.add(drape);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 12, 10), m);
  head.position.y = 2.3;
  g.add(head);
  const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.55, 4, 8), m);
  if (arm) {
    armR.position.set(0.42, 2.2, -0.2);
    armR.rotation.x = 2.3;
    armR.rotation.z = -0.2;
  } else {
    armR.position.set(0.4, 1.5, 0);
  }
  g.add(armR);
  return g;
}

// ---------------------------------------------------------------- the aqueduct
interface AquaParts {
  water: THREE.Texture;
  stream: THREE.Texture;
}
const aquaTop = (x: number) => AQUA.h0 + ((AQUA.h1 - AQUA.h0) * (x - AQUA.x0)) / (AQUA.x1 - AQUA.x0);
function buildAqueduct(scene: THREE.Scene, obstacles: Obstacle[]): AquaParts {
  const A = AQUA;
  const stone = mat(0xc9b48e);
  const n = Math.round((A.x1 - A.x0) / A.span);
  const slope = Math.atan2(A.h1 - A.h0, A.x1 - A.x0);
  // piers (one instanced box, scaled to each height)
  const pierGeo = new THREE.BoxGeometry(1, 1, 1.6);
  pierGeo.translate(0, 0.5, 0);
  const piers = new THREE.InstancedMesh(pierGeo, stone, n + 1);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i <= n; i++) {
    const x = A.x0 + 0.5 + i * A.span;
    const spring = aquaTop(x) - 2.6;
    m4.compose(new THREE.Vector3(x, 0, A.z), new THREE.Quaternion(), new THREE.Vector3(1, spring + 0.05, 1));
    piers.setMatrixAt(i, m4);
    if (Math.abs(x) < ROM_HALF + 2) obstacles.push({ minX: x - 0.55, maxX: x + 0.55, minZ: A.z - 0.85, maxZ: A.z + 0.85 });
  }
  piers.castShadow = true;
  scene.add(piers);
  // spandrels (an arch cut out of a block) and the deck with the channel, span by span
  const sp = new THREE.Shape();
  const half = (A.span - 1) / 2;
  sp.moveTo(-half, 0);
  sp.lineTo(-half - 0.5, 0);
  sp.lineTo(-half - 0.5, 1.8);
  sp.lineTo(half + 0.5, 1.8);
  sp.lineTo(half + 0.5, 0);
  sp.lineTo(half, 0);
  sp.absarc(0, 0, half, 0, Math.PI, false);
  const spGeo = new THREE.ExtrudeGeometry(sp, { depth: 1.6, bevelEnabled: false, curveSegments: 12 });
  spGeo.translate(0, 0, -0.8);
  const spandrels = new THREE.InstancedMesh(spGeo, stone, n);
  const deckGeo = new THREE.BoxGeometry(A.span + 0.02, 0.8, 1.7);
  const decks = new THREE.InstancedMesh(deckGeo, mat(0xbfa982), n + 1);
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, slope));
  for (let i = 0; i < n; i++) {
    const xm = A.x0 + 0.5 + (i + 0.5) * A.span;
    const top = aquaTop(xm);
    m4.compose(new THREE.Vector3(xm, top - 2.6, A.z), q, new THREE.Vector3(1, 1, 1));
    spandrels.setMatrixAt(i, m4);
    m4.compose(new THREE.Vector3(xm, top - 0.4, A.z), q, new THREE.Vector3(1, 1, 1));
    decks.setMatrixAt(i, m4);
  }
  // the spout: the deck runs on a little past the last pier, over the fountain
  m4.compose(new THREE.Vector3(A.x0 - 0.5, aquaTop(A.x0 - 0.5) - 0.4, A.z), q, new THREE.Vector3(0.5, 1, 1));
  decks.setMatrixAt(n, m4);
  spandrels.castShadow = decks.castShadow = true;
  scene.add(spandrels, decks);
  // the channel on top: two low walls and the running water
  const x0 = A.x0 - 1.5;
  const len = A.x1 - x0;
  const mid = (x0 + A.x1) / 2;
  for (const s of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(len / Math.cos(slope), 0.35, 0.25), stone);
    wall.position.set(mid, aquaTop(mid) + 0.17, A.z + s * 0.72);
    wall.rotation.z = slope;
    scene.add(wall);
  }
  const water = flowTex();
  water.repeat.set(1, len / 3);
  const wm = new THREE.Mesh(new THREE.PlaneGeometry(1.2, len / Math.cos(slope)), new THREE.MeshStandardMaterial({ map: water, roughness: 0.2, emissive: 0x0d2c4a }));
  const wg = new THREE.Group();
  wg.position.set(mid, aquaTop(mid) + 0.04, A.z);
  wg.rotation.z = slope;
  wm.rotation.set(-Math.PI / 2, 0, Math.PI / 2); // along X, the texture's V running along the channel
  wg.add(wm);
  scene.add(wg);
  // the waterfall into the fountain
  const stream = flowTex();
  stream.repeat.set(1, 1);
  const fallTop = aquaTop(x0) + 0.05;
  const fallH = fallTop - 0.5;
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(0.7, fallH), new THREE.MeshStandardMaterial({ map: stream, transparent: true, opacity: 0.85, side: THREE.DoubleSide, emissive: 0x0d2c4a }));
  fall.position.set(x0 + 0.1, 0.5 + fallH / 2, A.z);
  fall.rotation.y = Math.PI / 2;
  scene.add(fall);
  const fall2 = fall.clone();
  fall2.rotation.y = 0;
  scene.add(fall2);
  addNoSpawnZone({ minX: A.x0 - 3, maxX: A.x1 + 2, minZ: A.z - 2, maxZ: A.z + 2 });
  return { water, stream };
}

// ---------------------------------------------------------------- the Colosseum (seen from outside; she watches from her seat)
function buildColosseum(scene: THREE.Scene, obstacles: Obstacle[]): void {
  const C = COLOS;
  const g = new THREE.Group();
  g.position.set(C.x, 0, C.z);
  scene.add(g);
  // the outer wall: an elliptical open cylinder with the arches painted on both faces
  const wallT = colosseumTex();
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, C.h, 64, 1, true), new THREE.MeshStandardMaterial({ map: wallT, roughness: 0.95 }));
  outer.scale.set(C.a, 1, C.b);
  outer.position.y = C.h / 2;
  outer.castShadow = true;
  g.add(outer);
  const innerFace = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, C.h - 0.5, 64, 1, true), new THREE.MeshStandardMaterial({ color: 0xc9b78e, roughness: 1, side: THREE.BackSide }));
  innerFace.scale.set(C.a - 0.6, 1, C.b - 0.6);
  innerFace.position.y = (C.h - 0.5) / 2;
  g.add(innerFace);
  const crown = new THREE.Mesh(new THREE.TorusGeometry(1, 0.025, 4, 64), mat(0xc9b78e));
  crown.rotation.x = Math.PI / 2;
  crown.scale.set(C.a - 0.3, C.b - 0.3, 12);
  crown.position.y = C.h;
  g.add(crown);
  // the stands inside: a stepped bowl (lathe, squashed to the ellipse)
  const prof: THREE.Vector2[] = [new THREE.Vector2(C.ra, 0), new THREE.Vector2(C.ra, C.podium)];
  for (let k = 0; k < C.rows; k++) {
    const r0 = C.ra + k * C.step;
    const y = C.podium + k * C.rise;
    prof.push(new THREE.Vector2(r0 + C.step, y));
    prof.push(new THREE.Vector2(r0 + C.step, y + C.rise));
  }
  prof.push(new THREE.Vector2(0.985, C.podium + C.rows * C.rise));
  prof.push(new THREE.Vector2(0.985, C.h - 0.5));
  const bowlGeo = new THREE.LatheGeometry(prof, 64);
  const bowl = new THREE.Mesh(bowlGeo, new THREE.MeshStandardMaterial({ color: 0xd8c9a6, roughness: 1, side: THREE.DoubleSide, flatShading: true }));
  bowl.scale.set(C.a, 1, C.b);
  bowl.receiveShadow = true;
  g.add(bowl);
  // the podium wall (marble, a red band) and the arena's sand
  const pod = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, C.podium, 64, 1, true), new THREE.MeshStandardMaterial({ color: 0xece3cf, roughness: 0.9, side: THREE.DoubleSide }));
  pod.scale.set(C.a * C.ra - 0.02, 1, C.b * C.ra - 0.02);
  pod.position.y = C.podium / 2;
  g.add(pod);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.25, 64, 1, true), new THREE.MeshStandardMaterial({ color: 0x9c2f2f, side: THREE.DoubleSide }));
  band.scale.set(C.a * C.ra - 0.04, 1, C.b * C.ra - 0.04);
  band.position.y = C.podium - 0.3;
  g.add(band);
  const sand = new THREE.Mesh(new THREE.CircleGeometry(1, 48), mat(0xe8d3a0));
  sand.rotation.x = -Math.PI / 2;
  sand.scale.set(C.a * C.ra, C.b * C.ra, 1);
  sand.position.y = 0.04;
  sand.receiveShadow = true;
  g.add(sand);
  // the two gates of the arena (east and west), dark
  for (const s of [-1, 1]) {
    const gate = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.0, 2.2), mat(0x2a2218));
    gate.position.set(s * (C.a * C.ra - 0.06), 1.0, 0);
    g.add(gate);
  }
  // the main entrance on the south: a big dark arch and a lintel
  const ent = new THREE.Mesh(new THREE.BoxGeometry(3.2, 4.2, 0.4), mat(0x2a2218));
  ent.position.set(0, 2.1, C.b + 0.05);
  g.add(ent);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.6, 0.6), mat(0xe6d8b5));
  lintel.position.set(0, 4.5, C.b + 0.1);
  g.add(lintel);
  // the emperor's box on the north podium: a purple canopy on four little columns
  const bz = -C.b * (C.ra + C.step / 2);
  const can = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 1.8), mat(0x6a2c70));
  can.position.set(0, C.podium + 2.6, bz - 0.2);
  g.add(can);
  for (const [x, z] of [[-1.5, 0.6], [1.5, 0.6], [-1.5, -1.0], [1.5, -1.0]]) {
    const c = column(2.6, 0.08, mat(0xf1ece0));
    c.position.set(x, C.podium, bz + z);
    g.add(c);
  }
  // obstacles: the whole ellipse (she never walks in: she watches from her seat)
  for (let dz = -C.b; dz < C.b; dz += 1) {
    const zm = dz + 0.5;
    const hw = C.a * Math.sqrt(Math.max(0, 1 - (zm / C.b) ** 2));
    obstacles.push({ minX: C.x - hw, maxX: C.x + hw, minZ: C.z + dz, maxZ: C.z + dz + 1 });
  }
  addNoSpawnZone({ minX: C.x - C.a - 1.5, maxX: C.x + C.a + 1.5, minZ: C.z - C.b - 1.5, maxZ: C.z + C.b + 1.5 });
}

// ---------------------------------------------------------------- the Circus Maximus
/** Stone stands along a straight: rows rising away from the track (dir = +1 towards +Z). */
function stands(scene: THREE.Scene, obstacles: Obstacle[], x0: number, x1: number, zEdge: number, dir: number, rows: number): void {
  const m = [mat(0xd6c8a8), mat(0xc9b896)];
  for (let k = 0; k < rows; k++) {
    const h = 0.6 * (k + 1);
    const z = zEdge + dir * (k * 1.2 + 0.6);
    const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, h, 1.2), m[k % 2]);
    b.position.set((x0 + x1) / 2, h / 2, z);
    b.receiveShadow = true;
    scene.add(b);
  }
  const zA = zEdge;
  const zB = zEdge + dir * rows * 1.2;
  obstacles.push({ minX: x0, maxX: x1, minZ: Math.min(zA, zB), maxZ: Math.max(zA, zB), height: 0.6 * rows });
}
function buildCircus(scene: THREE.Scene, obstacles: Obstacle[]): void {
  const C = CIRCUS;
  // the sand: the track's outline (a long oval)
  const shape = new THREE.Shape();
  shape.moveTo(C.x0, C.z - C.wall);
  shape.lineTo(C.x1, C.z - C.wall);
  shape.absarc(C.x1, C.z, C.wall, -Math.PI / 2, Math.PI / 2, false);
  shape.lineTo(C.x0, C.z + C.wall);
  shape.absarc(C.x0, C.z, C.wall, Math.PI / 2, (Math.PI * 3) / 2, false);
  const sandGeo = new THREE.ShapeGeometry(shape, 24);
  sandGeo.rotateX(Math.PI / 2);
  const sand = new THREE.Mesh(sandGeo, mat(0xe3c98f, { side: THREE.DoubleSide }));
  sand.position.y = 0.03;
  sand.receiveShadow = true;
  scene.add(sand);
  // the spina: a long low wall down the middle, an obelisk, little shrines; the metae (three gilded cones) at each end
  const stone = mat(0xd9cdb2);
  const spina = new THREE.Mesh(new THREE.BoxGeometry(C.x1 - C.x0, 1.0, 2.4), stone);
  spina.position.set((C.x0 + C.x1) / 2, 0.5, C.z);
  spina.castShadow = true;
  scene.add(spina);
  const water = new THREE.Mesh(new THREE.BoxGeometry(C.x1 - C.x0 - 2, 0.05, 1.6), mat(0x4a8fc9, { roughness: 0.2 }));
  water.position.set((C.x0 + C.x1) / 2, 1.02, C.z);
  scene.add(water);
  const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.7, 9, 4), mat(0xc98f6a));
  obelisk.rotation.y = Math.PI / 4;
  obelisk.position.set(-2, 5.5, C.z);
  obelisk.castShadow = true;
  scene.add(obelisk);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.8, 4), mat(0xf2c94c, { metalness: 0.5, roughness: 0.3 }));
  tip.rotation.y = Math.PI / 4;
  tip.position.set(-2, 10.4, C.z);
  scene.add(tip);
  for (const x of [-18, 12]) {
    const sh = column(2.6, 0.15, mat(0xf1ece0));
    sh.position.set(x, 1.0, C.z);
    scene.add(sh);
    const statue = marbleStatue(x > 0);
    statue.scale.setScalar(0.7);
    statue.position.set(x, 3.6, C.z);
    statue.rotation.y = x > 0 ? Math.PI / 2 : -Math.PI / 2;
    scene.add(statue);
  }
  const gold = mat(0xf2c94c, { metalness: 0.55, roughness: 0.3 });
  for (const x of [C.x0 - 0.6, C.x1 + 0.6]) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.6, 1.0, 20, 1, false, x > 0 ? 0 : Math.PI, Math.PI), stone);
    base.position.set(x, 0.5, C.z);
    scene.add(base);
    for (const dz of [-0.9, 0, 0.9]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.38, 3.0, 10), gold);
      cone.position.set(x + (x > 0 ? 0.5 : -0.5), 2.5, C.z + dz);
      cone.castShadow = true;
      scene.add(cone);
    }
  }
  obstacles.push({ minX: C.x0 - 2.2, maxX: C.x1 + 2.2, minZ: C.z - 1.3, maxZ: C.z + 1.3, height: 1.0 });
  // the start / finish line (white) on the north straight, in front of the emperor
  const line = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, C.rOut - C.rIn + 1), mat(0xffffff));
  line.position.set(C.fin, 0.05, C.z - (C.rIn + C.rOut) / 2);
  scene.add(line);
  // the outer wall: straights (the north one open at the gate) and the rounded ends
  const wallM = mat(0xe6d8bb);
  const red = mat(0x9c2f2f);
  const wallSeg = (x0: number, x1: number, z: number) => {
    const w = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 1.3, 0.4), wallM);
    w.position.set((x0 + x1) / 2, 0.65, z);
    scene.add(w);
    const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.15, 0.42), red);
    b.position.set((x0 + x1) / 2, 1.1, z);
    scene.add(b);
    obstacles.push({ minX: x0, maxX: x1, minZ: z - 0.25, maxZ: z + 0.25, height: 1.3 });
  };
  const zn = C.z - C.wall;
  const zs = C.z + C.wall;
  wallSeg(C.x0, CGATE.x0, zn);
  wallSeg(CGATE.x1, C.x1, zn);
  wallSeg(C.x0, C.x1, zs);
  for (const [cx, a0] of [[C.x1, -Math.PI / 2], [C.x0, Math.PI / 2]] as const) {
    const N = 12;
    for (let i = 0; i < N; i++) {
      const a = a0 + ((i + 0.5) / N) * Math.PI;
      const x = cx + Math.cos(a) * C.wall;
      const z = C.z + Math.sin(a) * C.wall;
      const len = (Math.PI * C.wall) / N + 0.1;
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.3, len), wallM);
      w.position.set(x, 0.65, z);
      w.rotation.y = -a;
      scene.add(w);
      obstacles.push({ minX: x - 0.9, maxX: x + 0.9, minZ: z - 0.9, maxZ: z + 0.9, height: 1.3 });
    }
  }
  // the gate posts
  for (const x of [CGATE.x0, CGATE.x1]) {
    const p = column(2.4, 0.2, mat(0xf1ece0));
    p.position.set(x, 0, zn);
    scene.add(p);
  }
  // the stands: all along the south, and on the north west of the emperor's box and east of the gate
  stands(scene, obstacles, C.x0 - 4, C.x1 + 4, zs + 0.2, 1, 4);
  stands(scene, obstacles, C.x0 - 4, BOX.x0 - 0.3, zn - 0.2, -1, 3);
  stands(scene, obstacles, CGATE.x1 + 1, C.x1 + 4, zn - 0.2, -1, 3);
  // the emperor's box: a high platform with a purple canopy on four columns, steps behind
  const B = BOX;
  const plat = new THREE.Mesh(new THREE.BoxGeometry(B.x1 - B.x0, B.floor, B.z1 - B.z0), mat(0xece3cf));
  plat.position.set((B.x0 + B.x1) / 2, B.floor / 2, (B.z0 + B.z1) / 2);
  plat.castShadow = true;
  scene.add(plat);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(B.x1 - B.x0 + 0.05, 0.3, B.z1 - B.z0 + 0.05), mat(0x6a2c70));
  trim.position.set((B.x0 + B.x1) / 2, B.floor - 0.2, (B.z0 + B.z1) / 2);
  scene.add(trim);
  for (const [x, z] of [[B.x0 + 0.4, B.z0 + 0.4], [B.x1 - 0.4, B.z0 + 0.4], [B.x0 + 0.4, B.z1 - 0.4], [B.x1 - 0.4, B.z1 - 0.4]]) {
    const c = column(3.2, 0.16, mat(0xf1ece0));
    c.position.set(x, B.floor, z);
    scene.add(c);
  }
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(B.x1 - B.x0 + 0.4, 0.15, B.z1 - B.z0 + 0.4), mat(0x6a2c70));
  canopy.position.set((B.x0 + B.x1) / 2, B.floor + 3.25, (B.z0 + B.z1) / 2);
  scene.add(canopy);
  const fringe = new THREE.Mesh(new THREE.BoxGeometry(B.x1 - B.x0 + 0.42, 0.25, 0.05), mat(0xf2c94c, { metalness: 0.4 }));
  fringe.position.set((B.x0 + B.x1) / 2, B.floor + 3.1, B.z1 + 0.2);
  scene.add(fringe);
  obstacles.push({ minX: B.x0, maxX: B.x1, minZ: B.z0, maxZ: B.z1 + 0.2, height: B.floor });
  addNoSpawnZone({ minX: C.x0 - C.wall - 1, maxX: C.x1 + C.wall + 1, minZ: B.z0 - 1, maxZ: zs + 6 });
}

// ---------------------------------------------------------------- the baths
interface TermasParts {
  water: THREE.Texture;
}
function buildTermas(scene: THREE.Scene, obstacles: Obstacle[]): TermasParts {
  const T = TERMAS;
  const wallM = mat(0xe8c9a0);
  const H = 4.2;
  const seg = (x0: number, x1: number, z0: number, z1: number) => {
    const w = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, H, z1 - z0), wallM);
    w.position.set((x0 + x1) / 2, H / 2, (z0 + z1) / 2);
    w.castShadow = w.receiveShadow = true;
    scene.add(w);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 + 0.2, 0.25, z1 - z0 + 0.2), mat(0xb5532d));
    cap.position.set((x0 + x1) / 2, H + 0.12, (z0 + z1) / 2);
    scene.add(cap);
    obstacles.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1 });
  };
  const t = 0.6;
  seg(T.x0, T.x1, T.z0, T.z0 + t);
  seg(T.x0, T.x1, T.z1 - t, T.z1);
  seg(T.x1 - t, T.x1, T.z0, T.z1);
  seg(T.x0, T.x0 + t, T.z0, T.door - 1.6);
  seg(T.x0, T.x0 + t, T.door + 1.6, T.z1);
  // the doorway: two columns and a pediment
  for (const z of [T.door - 1.7, T.door + 1.7]) {
    const c = column(4.4, 0.25, mat(0xf1ece0));
    c.position.set(T.x0 - 0.4, 0, z);
    scene.add(c);
  }
  const lint = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.6, 4.4), mat(0xf1ece0));
  lint.position.set(T.x0 - 0.2, 4.6, T.door);
  scene.add(lint);
  // a mosaic floor of black and white tesserae (sea creatures) round the pool
  const floorT = canvasTex(128, 128, (g) => {
    g.fillStyle = '#ece6da';
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#1e1e1e';
    for (let k = 0; k < 4; k++) {
      const x = 16 + (k % 2) * 64;
      const y = 16 + Math.floor(k / 2) * 64;
      g.beginPath();
      g.ellipse(x + 16, y + 16, 14, 7, 0.3, 0, Math.PI * 2); // a fish
      g.fill();
      g.beginPath();
      g.moveTo(x + 2, y + 12);
      g.lineTo(x - 6, y + 4);
      g.lineTo(x - 6, y + 24);
      g.fill();
    }
    g.strokeStyle = '#1e1e1e';
    g.lineWidth = 3;
    g.strokeRect(2, 2, 124, 124);
  }, [5, 5]);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(T.x1 - T.x0 - 1.2, T.z1 - T.z0 - 1.2), new THREE.MeshStandardMaterial({ map: floorT, roughness: 0.8 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set((T.x0 + T.x1) / 2, 0.02, (T.z0 + T.z1) / 2);
  floor.receiveShadow = true;
  scene.add(floor);
  // the warm pool: a marble rim and blue-green water (the steam rises in romeplay.ts)
  const P = POOL;
  const rimM = mat(0xf1ece0);
  const rimH = 0.45;
  const rims: [number, number, number, number][] = [
    [P.x0 - 0.4, P.x1 + 0.4, P.z0 - 0.4, P.z0],
    [P.x0 - 0.4, P.x1 + 0.4, P.z1, P.z1 + 0.4],
    [P.x0 - 0.4, P.x0, P.z0, P.z1],
    [P.x1, P.x1 + 0.4, P.z0, P.z1],
  ];
  for (const [x0, x1, z0, z1] of rims) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, rimH, z1 - z0), rimM);
    r.position.set((x0 + x1) / 2, rimH / 2, (z0 + z1) / 2);
    scene.add(r);
  }
  obstacles.push({ minX: P.x0 - 0.4, maxX: P.x1 + 0.4, minZ: P.z0 - 0.4, maxZ: P.z1 + 0.4, height: rimH });
  const water = flowTex();
  water.repeat.set(3, 3);
  const wm = new THREE.Mesh(new THREE.PlaneGeometry(P.x1 - P.x0, P.z1 - P.z0), new THREE.MeshStandardMaterial({ map: water, color: 0x9fe0d8, roughness: 0.15, transparent: true, opacity: 0.92 }));
  wm.rotation.x = -Math.PI / 2;
  wm.position.set((P.x0 + P.x1) / 2, rimH - 0.08, (P.z0 + P.z1) / 2);
  scene.add(wm);
  // the colonnade round the courtyard (inside the walls)
  const marble = mat(0xf1ece0);
  for (let i = 0; i < 6; i++) {
    for (const z of [T.z0 + 1.8, T.z1 - 1.8]) {
      const x = T.x0 + 3.5 + i * 3.4;
      const c = column(3.6, 0.22, marble);
      c.position.set(x, 0, z);
      scene.add(c);
      obstacles.push({ minX: x - 0.3, maxX: x + 0.3, minZ: z - 0.3, maxZ: z + 0.3 });
    }
  }
  addNoSpawnZone({ minX: T.x0 - 2, maxX: T.x1 + 1, minZ: T.z0 - 1, maxZ: T.z1 + 1 });
  return { water };
}

// ---------------------------------------------------------------- the quay on the Tiber
function buildQuay(scene: THREE.Scene, obstacles: Obstacle[]): THREE.Texture {
  const Q = QUAY;
  const stone = mat(0xbfb39a);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(Q.x1 - Q.x0, Q.z1 - Q.z0), new THREE.MeshStandardMaterial({ map: slabTex(), roughness: 1 }));
  (top.material as THREE.MeshStandardMaterial).map!.repeat.set(1, 6);
  top.rotation.x = -Math.PI / 2;
  top.position.set((Q.x0 + Q.x1) / 2, 0.025, (Q.z0 + Q.z1) / 2);
  scene.add(top);
  // the quay wall down to the water, the whole length of the river bank
  const wall = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.0, 140), stone);
  wall.position.set(RIVER_X - 0.4, -0.95, 0);
  scene.add(wall);
  // the water: the Tiber flows south
  const flow = flowTex();
  flow.repeat.set(6, 40);
  const river = new THREE.Mesh(new THREE.PlaneGeometry(26, 300), new THREE.MeshStandardMaterial({ map: flow, color: 0x9fc6b0, roughness: 0.25 }));
  river.rotation.x = -Math.PI / 2;
  river.position.set(RIVER_X - 13, -0.25, 0);
  scene.add(river);
  obstacles.push({ minX: -120, maxX: RIVER_X + 0.15, minZ: -120, maxZ: 120 });
  // bollards
  for (let z = Q.z0 + 2; z < Q.z1; z += 6) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.6, 8), mat(0x6b6158));
    b.position.set(RIVER_X + 0.5, 0.3, z);
    scene.add(b);
    obstacles.push({ minX: RIVER_X + 0.25, maxX: RIVER_X + 0.75, minZ: z - 0.25, maxZ: z + 0.25 });
  }
  addNoSpawnZone({ minX: -90, maxX: Q.x1 + 1.5, minZ: -80, maxZ: 80 });
  return flow;
}

export interface RomeWorld extends World {
  /** Textures whose offset romeplay.ts moves so the water flows: the aqueduct's channel, its waterfall, the Tiber, the bath. */
  flows: { tex: THREE.Texture; v: number }[];
  /** The mosaic floor's material (romeplay.ts swaps its texture when she has helped). */
  mosaic: THREE.MeshStandardMaterial;
}

export function createRomeWorld(scene: THREE.Scene, city: City): RomeWorld {
  scene.background = new THREE.Color(city.sky);
  scene.fog = new THREE.Fog(0xeef0ea, 90, 330);
  scene.add(romanSky());
  const hemi = new THREE.HemisphereLight(0xf4f8ff, 0x6d7350, 1.5);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff3dc, 2.4);
  sun.position.set(40, 80, 25);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -(ROM_HALF + 12);
  sc.right = ROM_HALF + 12;
  sc.top = ROM_HALF + 12;
  sc.bottom = -(ROM_HALF + 12);
  sc.near = 1;
  sc.far = 240;
  scene.add(sun);

  const ground = groundMesh();
  ground.name = 'ground';
  scene.add(ground);

  const obstacles: Obstacle[] = [];
  setNoSpawnZones([]);
  setPlayArea(ROM_HALF);
  const e = ROM_HALF;
  obstacles.push({ minX: -e - 20, maxX: -e, minZ: -e - 20, maxZ: e + 20 });
  obstacles.push({ minX: e, maxX: e + 20, minZ: -e - 20, maxZ: e + 20 });
  obstacles.push({ minX: -e - 20, maxX: e + 20, minZ: -e - 20, maxZ: -e });
  obstacles.push({ minX: -e - 20, maxX: e + 20, minZ: e, maxZ: e + 20 });

  // the stone roads
  const bas = basaltTex();
  for (const [x0, x1, z0, z1] of ROADS) {
    const t = bas.clone();
    t.needsUpdate = true;
    t.repeat.set((x1 - x0) / 2, (z1 - z0) / 2);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), new THREE.MeshStandardMaterial({ map: t, roughness: 1 }));
    road.rotation.x = -Math.PI / 2;
    road.position.set((x0 + x1) / 2, 0.012, (z0 + z1) / 2);
    road.receiveShadow = true;
    scene.add(road);
  }

  buildForum(scene, obstacles);
  const aqua = buildAqueduct(scene, obstacles);
  buildColosseum(scene, obstacles);
  buildCircus(scene, obstacles);
  const termas = buildTermas(scene, obstacles);
  const tiber = buildQuay(scene, obstacles);

  // the floor mosaic (a dolphin), unfinished in the middle
  const mosaicM = new THREE.MeshStandardMaterial({ map: mosaicTex(false), roughness: 0.85 });
  const mos = new THREE.Mesh(new THREE.PlaneGeometry(MOSAIC.s, MOSAIC.s), mosaicM);
  mos.rotation.x = -Math.PI / 2;
  mos.position.set(MOSAIC.x, 0.03, MOSAIC.z);
  mos.receiveShadow = true;
  scene.add(mos);
  addNoSpawnZone({ minX: MOSAIC.x - 3, maxX: MOSAIC.x + 3, minZ: MOSAIC.z - 3, maxZ: MOSAIC.z + 3 });

  // --- the town: Roman houses; umbrella pines and cypresses
  const r = rng(53);
  const placed: { x: number; z: number; w: number; d: number }[] = [];
  const walls = [0xe8c48f, 0xd98c5f, 0xf2dcb3, 0xc96f4a, 0xe9b27a];
  for (let i = 0, n = 0; i < 1500 && n < 22; i++) {
    const x = (r() * 2 - 1) * (ROM_HALF - 7);
    const z = (r() * 2 - 1) * (ROM_HALF - 7);
    const w = 4.5 + Math.floor(r() * 3) * 1.2;
    const d = 4 + Math.floor(r() * 2) * 1.2;
    if (!clearOf(x, z, Math.max(w, d) / 2 + 1.5)) continue;
    if (placed.some((p) => Math.abs(p.x - x) < (p.w + w) / 2 + 3 && Math.abs(p.z - z) < (p.d + d) / 2 + 3)) continue;
    const h = r() < 0.35 ? 5.6 : 3.2 + r() * 0.8;
    const g = house(w, d, h, walls[Math.floor(r() * walls.length)]);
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
  for (let i = 0, n = 0; i < 1500 && n < 46; i++) {
    const x = (r() * 2 - 1) * (ROM_HALF + 34);
    const z = (r() * 2 - 1) * (ROM_HALF + 34);
    const inside = Math.max(Math.abs(x), Math.abs(z)) < ROM_HALF;
    if (x < RIVER_X + 2 && x > -88) continue; // not in the river
    if (inside) {
      if (!clearOf(x, z, 1.5)) continue;
      if (placed.some((p) => Math.abs(p.x - x) < p.w / 2 + 2.5 && Math.abs(p.z - z) < p.d / 2 + 2.5)) continue;
      obstacles.push({ minX: x - 0.4, maxX: x + 0.4, minZ: z - 0.4, maxZ: z + 0.4 });
      placed.push({ x, z, w: 1.5, d: 1.5 });
    }
    const t = n % 3 === 2 ? cypress(5 + r() * 3) : umbrellaPine(i + 7, 0.85 + r() * 0.35);
    t.position.set(x, inside ? 0 : romeHillY(x, z), z);
    scene.add(t);
    n++;
  }
  // a row of cypresses along the road to the circus
  for (let k = 0; k < 4; k++)
    for (const x of [4.6, 10.4]) {
      const z = 13 + k * 4.5;
      const c = cypress(5.5);
      c.position.set(x, 0, z);
      scene.add(c);
      obstacles.push({ minX: x - 0.4, maxX: x + 0.4, minZ: z - 0.4, maxZ: z + 0.4 });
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
    flows: [
      { tex: aqua.water, v: -0.5 },
      { tex: aqua.stream, v: 1.6 },
      { tex: tiber, v: 0.08 },
      { tex: termas.water, v: 0.03 },
    ],
    mosaic: mosaicM,
  };
}
