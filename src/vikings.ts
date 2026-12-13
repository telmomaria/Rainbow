import * as THREE from 'three';
import type { City } from './cities';
import { mat, rng } from './dino-models';
import { addNoSpawnZone, setNoSpawnZones, setPlayArea } from './spawn';
import { SPAWN, type Obstacle, type World } from './world';

/**
 * Season 2, level 9 — os Vikings (há cerca de mil anos — docs/season2.md): a wooden village at the head of a fjord in
 * the north, on a long winter night (the stars, the Pole Star low over the fjord, the aurora boreal from aurora.ts).
 * The casa comprida (an enterable longhouse with its long fire in the middle, benches and the family), the smithy, the
 * harbour with its pier and two longships with dragon heads, her little rowing boat, the fisherwoman on the pebble
 * beach, the boat-builder, the saga-teller's fire, children with wooden swords, rune stones, snowy pines; the fjord
 * runs north between steep snowy cliffs, with icebergs, to a little islet with a stone cairn (the sunstone).
 * This file builds the scenery; vikingplay.ts brings it to life.
 *
 * Layout (she arrives at SPAWN (7, 7) facing +X, the time machine right behind her):
 *   the fjord N (water for z < SHORE) with the pier at x ≈ 10 · the longhouse W · the smithy E · the fisherwoman on the
 *   beach NW · the boat-builder on the beach NE · the saga-teller S · the children SE · the food stall S of the spawn.
 */

export const VIK_HALF = 66;
export const VIK_MACHINE = { x: SPAWN.x - 8, z: SPAWN.z } as const;
/** The shore of the fjord: water for z < SHORE. */
export const SHORE = -24;
export const WATER_Y = -0.5;
/** Boat limits on the fjord (the cliffs are beyond |x| = 52). */
export const FJORD = { x: 47, zFar: -182 } as const;
/** The wooden pier, from the beach out into the fjord. */
export const PIER = { x0: 8.5, x1: 11.5, z0: -40, z1: SHORE + 1.5 } as const;
/** Her rowing boat, moored at the west side of the pier end (bow north). */
export const BOAT_HOME = { x: 6.0, z: -37.2 } as const;
/** Walking to the pier end beside the boat = she gets in. */
export const BOARD = { x: 9.0, z: -38.4 } as const;
/** Where she stands after getting out. */
export const BOAT_OFF = { x: 10, z: -31.5 } as const;
/** The islet with the stone cairn at the end of the fjord (the sunstone), due north of the pier: the Pole Star shows the way. */
export const ISLET = { x: 6, z: -152, r: 6.5 } as const;
/** Where her boat ties up at the islet (south side) and where she steps on/off it (Telmo 2026-12-13: she gets out and
 *  walks to the cairn, then back to the boat and rows home). She walks on the islet within ISLET_WALK of its centre. */
export const ISLET_MOOR = { x: ISLET.x, z: ISLET.z + ISLET.r + 1.7 } as const;
export const ISLET_LAND = { x: ISLET.x, z: ISLET.z + ISLET.r - 1.4 } as const;
export const ISLET_WALK = ISLET.r - 1.0;
/** Icebergs in the fjord (the boat bumps into them): rows with wide gaps between them. */
export const ICEBERGS: { x: number; z: number; r: number }[] = [
  { x: -16, z: -60, r: 3.5 }, { x: 6, z: -61, r: 4 }, { x: 27, z: -59, r: 3.5 },
  { x: -6, z: -83, r: 4 }, { x: 19, z: -84, r: 4 }, { x: 38, z: -82, r: 3 }, { x: -30, z: -80, r: 3.5 },
  { x: -14, z: -105, r: 3.5 }, { x: 8, z: -106, r: 4.5 }, { x: 29, z: -104, r: 3.5 },
  { x: -1, z: -128, r: 3.5 }, { x: 16, z: -129, r: 3.5 }, { x: -23, z: -127, r: 3 }, { x: 34, z: -127, r: 3 },
  { x: -38, z: -140, r: 4 }, { x: 40, z: -150, r: 4 }, { x: -30, z: -165, r: 3.5 }, { x: 28, z: -172, r: 3.5 },
];
/** The two longships moored east of the pier (bow north): centre and length. */
export const LONGSHIPS = [{ x: 15.2, z: -33, len: 14 }, { x: 23.5, z: -35, len: 16 }] as const;

/** The casa comprida: walls x0..x1, z0..z1 (thickness T), the door in the middle of the east gable wall. */
export const LONG = { x0: -44, x1: -18, z0: 3, z1: 12, h: 2.8, t: 0.4, ridge: 6.4 } as const;
export const LONG_DOOR = { z0: 6.3, z1: 8.7 } as const;
export const HEARTH = { x: -31, z: 7.5, w: 4, d: 1.3 } as const;
/** The family inside: the mother by the fire (she gives the drinking horn), the father, the grandmother, a little boy. */
export const MOTHER = { x: -26.5, z: 9.3 } as const;
export const FATHER = { x: -36, z: 10.6 } as const;
export const GRANNY = { x: -39.5, z: 4.6 } as const;
export const LITTLE = { x: -33.5, z: 5.0 } as const;

/** The smithy: an open shed (back wall east), the forge against it, the anvil; the smith hammers on the east side. */
export const SMITHY = { x0: 26, x1: 34, z0: 10, z1: 18, h: 3.9 } as const;
export const ANVIL = { x: 30, z: 14 } as const;
export const SMITH = { x: 31.3, z: 14 } as const;
/** Where she stands to strike (facing +X). */
export const STRIKE = { x: 28.75, z: 14 } as const;
export const FORGE = { x: 32.9, z: 14 } as const;

/** The fisherwoman on the beach (facing the water), her basket beside her. */
export const FISHER = { x: -14, z: -20.4 } as const;
/** The boat-builder on the beach (a boat's keel and ribs on trestles). */
export const BUILDER = { x: 36, z: -16.5 } as const;
export const SAGA = { x: -8, z: 44.6 } as const;
export const SAGA_FIRE = { x: -8, z: 41.2 } as const;
export const KIDS = { x: 27, z: 44 } as const;
/** The food stall (bread and smoked fish), facing −Z. */
export const STALL = { x: 18, z: 27 } as const;
export const RUNESTONES = [{ x: -2, z: 20 }, { x: -52, z: 34 }, { x: 46, z: 48 }] as const;

/** Flat ground everywhere she walks (the beach slope is only seen, not felt) — except the islet's low hump. */
export function vikingHeight(x = 0, z = 0): number {
  const d = Math.hypot(x - ISLET.x, z - ISLET.z);
  if (d >= ISLET.r) return 0;
  const rock = WATER_Y - 0.2 + 0.32 * Math.sqrt(ISLET.r * ISLET.r - d * d);
  const sr = ISLET.r * 0.75;
  const snow = d < sr ? WATER_Y + 0.05 + 0.32 * Math.sqrt(sr * sr - d * d) : -9;
  return Math.max(rock, snow);
}

/** Places the raiders never go: in the longhouse, the smithy, round the saga fire, on the pier. */
export function vikingBlocked(x: number, z: number): boolean {
  if (x > LONG.x0 - 1 && x < LONG.x1 + 1.5 && z > LONG.z0 - 1 && z < LONG.z1 + 1) return true;
  if (x > SMITHY.x0 - 1.5 && x < SMITHY.x1 + 1 && z > SMITHY.z0 - 1 && z < SMITHY.z1 + 1) return true;
  if (Math.hypot(x - SAGA_FIRE.x, z - SAGA_FIRE.z) < 7) return true;
  if (x > PIER.x0 - 2 && x < PIER.x1 + 2 && z < SHORE + 4) return true;
  return false;
}

/** The ground (seen): the village flat, the pebble beach sloping into the fjord, the seabed, the cliffs and mountains. */
export function vikingGroundY(x: number, z: number): number {
  const ax = Math.abs(x);
  const wob = 3 * Math.sin(x * 0.045 + z * 0.031) + 2 * Math.sin(x * 0.11 - z * 0.07 + 1.3) + Math.sin(z * 0.17 + x * 0.05);
  if (z < SHORE) {
    const bed = z > SHORE - 3 ? -0.15 - (SHORE - z) * 0.85 : -2.7;
    const cliff = ax - 52;
    if (cliff <= 0) return bed;
    return bed + Math.min(70, cliff * 3.4 + Math.max(0, wob) * Math.min(1, cliff / 4) * 2.2);
  }
  let y = z < SHORE + 5 ? -0.15 * ((SHORE + 5 - z) / 5) : 0;
  // the cliffs meet the beach at the two ends of the shore
  if (ax > 52 && z < SHORE + 8) y = Math.max(y, Math.min(60, (ax - 52) * 3.4) * Math.min(1, (SHORE + 8 - z) / 8));
  const edge = Math.max(ax - VIK_HALF - 2, z - VIK_HALF - 2);
  if (edge > 0) y = Math.max(y, Math.min(62, edge * 1.5 + wob * 1.6 + 2) * Math.min(1, edge / 6));
  return y;
}

const KEEP_CLEAR: { x: number; z: number; r: number }[] = [
  { x: SPAWN.x, z: SPAWN.z, r: 10 },
  { x: VIK_MACHINE.x, z: VIK_MACHINE.z, r: 5 },
  { x: SAGA_FIRE.x, z: SAGA_FIRE.z, r: 9 },
  { x: KIDS.x, z: KIDS.z, r: 7 },
  { x: STALL.x, z: STALL.z, r: 6 },
  ...RUNESTONES.map((r) => ({ x: r.x, z: r.z, r: 3.5 })),
];
const inRect = (x: number, z: number, x0: number, x1: number, z0: number, z1: number, m = 0) => x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m;
/** Paths of wooden planks and trodden earth: [x0, x1, z0, z1]. */
export const PATHS: [number, number, number, number][] = [
  [8.5, 11.5, SHORE + 1.5, 6], // from the pier up into the village
  [-17.5, 8.5, 6.3, 8.7], // west, to the longhouse door
  [11.5, 26, 12.8, 15.2], // east, to the smithy
  [5.5, 8.5, 8.7, 34], // south, past the stall to the saga fire
  [-8, 5.5, 31, 34], // to the saga fire
];
const clearOf = (x: number, z: number, extra = 0) =>
  KEEP_CLEAR.every((c) => Math.hypot(x - c.x, z - c.z) > c.r + extra) &&
  !inRect(x, z, LONG.x0, LONG.x1, LONG.z0, LONG.z1, 3.5 + extra) &&
  !inRect(x, z, SMITHY.x0, SMITHY.x1, SMITHY.z0, SMITHY.z1, 3 + extra) &&
  z > SHORE + 12 + extra &&
  PATHS.every(([x0, x1, z0, z1]) => !inRect(x, z, x0, x1, z0, z1, 1.5 + extra));

// ---------------------------------------------------------------- textures and shapes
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
/** Wooden planks (walls, the pier deck). */
function planksTex(base = '#7a5233', rows = 8): THREE.CanvasTexture {
  return canvasTex(128, 128, (g) => {
    g.fillStyle = '#3b2716';
    g.fillRect(0, 0, 128, 128);
    const r = rng(17);
    const h = 128 / rows;
    for (let i = 0; i < rows; i++) {
      const c = new THREE.Color(base).multiplyScalar(0.85 + r() * 0.3);
      g.fillStyle = `#${c.getHexString()}`;
      g.fillRect(0, i * h + 1, 128, h - 2);
      g.fillStyle = 'rgba(40,25,10,0.35)';
      for (let k = 0; k < 3; k++) g.fillRect(r() * 128, i * h + 2 + r() * (h - 6), 10 + r() * 30, 1.5);
    }
  }, [1, 1]);
}
/** Turf on the roofs, dusted with snow. */
function turfTex(): THREE.CanvasTexture {
  return canvasTex(64, 64, (g) => {
    g.fillStyle = '#e8eef6';
    g.fillRect(0, 0, 64, 64);
    const r = rng(23);
    for (let i = 0; i < 70; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(90,110,70,0.55)' : 'rgba(200,215,230,0.8)';
      g.fillRect(r() * 64, r() * 64, 3 + r() * 6, 2 + r() * 3);
    }
  }, [3, 3]);
}
/** A rune stone's face: a red serpent band full of runes (as on the stones of Jelling). */
export function runeTex(): THREE.CanvasTexture {
  return canvasTex(128, 256, (g) => {
    g.fillStyle = '#8f949a';
    g.fillRect(0, 0, 128, 256);
    const r = rng(31);
    for (let i = 0; i < 60; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '70,75,80' : '170,175,180'},0.35)`;
      g.fillRect(r() * 128, r() * 256, 4 + r() * 10, 3 + r() * 6);
    }
    // the serpent band: a red loop
    g.strokeStyle = '#b8322b';
    g.lineWidth = 16;
    g.beginPath();
    g.moveTo(30, 240);
    g.bezierCurveTo(4, 150, 10, 40, 64, 26);
    g.bezierCurveTo(118, 40, 124, 150, 98, 240);
    g.stroke();
    // runes along the band
    g.strokeStyle = '#2b1a14';
    g.lineWidth = 2;
    const rune = (x: number, y: number, k: number) => {
      g.beginPath();
      g.moveTo(x, y - 5);
      g.lineTo(x, y + 5);
      if (k % 3 === 0) {
        g.moveTo(x, y - 5);
        g.lineTo(x + 4, y - 1);
      } else if (k % 3 === 1) {
        g.moveTo(x - 3, y - 3);
        g.lineTo(x + 3, y + 3);
      } else {
        g.moveTo(x, y);
        g.lineTo(x + 4, y + 4);
      }
      g.stroke();
    };
    for (let k = 0; k < 16; k++) {
      const t = k / 15;
      const a = Math.PI * (1 - t);
      rune(64 + Math.cos(a) * 46, 140 - Math.sin(a) * 100 + t * 0, k);
    }
    // a little beast in the middle
    g.strokeStyle = '#2b1a14';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(64, 130, 18, 0, Math.PI * 2);
    g.moveTo(64, 112);
    g.lineTo(80, 96);
    g.stroke();
  });
}
/** A square sail with red and white stripes. */
function sailTex(): THREE.CanvasTexture {
  return canvasTex(64, 64, (g) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? '#f1e6d0' : '#b3261e';
      g.fillRect(i * 8, 0, 8, 64);
    }
  });
}
/** A glowing star for the sky (round core, four soft spikes). */
export function starTex(): THREE.CanvasTexture {
  return canvasTex(64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.15, 'rgba(230,240,255,0.95)');
    gr.addColorStop(0.4, 'rgba(160,200,255,0.25)');
    gr.addColorStop(1, 'rgba(120,160,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = 'rgba(255,255,255,0.8)';
    g.beginPath();
    g.moveTo(32, 0);
    g.lineTo(34, 30);
    g.lineTo(64, 32);
    g.lineTo(34, 34);
    g.lineTo(32, 64);
    g.lineTo(30, 34);
    g.lineTo(0, 32);
    g.lineTo(30, 30);
    g.closePath();
    g.fill();
  });
}

const SHIELD_COLORS: [number, number][] = [[0xf2c94c, 0x2b2b2b], [0xb3261e, 0xf1e6d0], [0x2f5fa8, 0xf2c94c], [0x2b8a3e, 0xf1e6d0], [0xf1e6d0, 0xb3261e]];
/** A round wooden shield, painted in halves, with an iron boss in the middle. Faces +Z (its back to −Z). */
export function shield(seed: number, r = 0.45): THREE.Group {
  const g = new THREE.Group();
  const [a, b] = SHIELD_COLORS[seed % SHIELD_COLORS.length];
  for (let k = 0; k < 2; k++) {
    const half = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.05, 16, 1, false, k * Math.PI, Math.PI), mat(k ? a : b));
    half.rotation.x = Math.PI / 2;
    g.add(half);
  }
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.03, 4, 18), mat(0x5c4630));
  g.add(rim);
  const boss = new THREE.Mesh(new THREE.SphereGeometry(r * 0.25, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x9aa3ad, { metalness: 0.6, roughness: 0.35 }));
  boss.rotation.x = Math.PI / 2;
  boss.position.z = 0.03;
  g.add(boss);
  return g;
}

/** A dragon's head on a curved neck (the prow of a ship), looking forward (−Z). Height ~h. */
export function dragonHead(h: number, color = 0x6b4423): THREE.Group {
  const g = new THREE.Group();
  const wood = mat(color);
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, h * 0.45, -h * 0.18),
    new THREE.Vector3(0, h * 0.85, -h * 0.12),
    new THREE.Vector3(0, h, -h * 0.28),
  ]);
  const neck = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, h * 0.07, 6), wood);
  g.add(neck);
  const head = new THREE.Group();
  head.position.set(0, h, -h * 0.3);
  g.add(head);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(h * 0.18, h * 0.16, h * 0.26), wood);
  head.add(skull);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(h * 0.13, h * 0.1, h * 0.22), wood);
  snout.position.set(0, -h * 0.02, -h * 0.2);
  head.add(snout);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(h * 0.12, h * 0.04, h * 0.2), mat(0x4a2f18));
  jaw.position.set(0, -h * 0.09, -h * 0.17);
  head.add(jaw);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(h * 0.03, 6, 4), mat(0xf2c94c, { emissive: 0x8a6500, emissiveIntensity: 0.6 }));
    eye.position.set(s * h * 0.085, h * 0.04, -h * 0.06);
    head.add(eye);
    const horn = new THREE.Mesh(new THREE.ConeGeometry(h * 0.03, h * 0.16, 5), wood);
    horn.position.set(s * h * 0.06, h * 0.13, h * 0.06);
    horn.rotation.x = 0.7;
    head.add(horn);
  }
  // a little crest of spikes down the back of the neck
  for (let k = 0; k < 4; k++) {
    const sp = new THREE.Mesh(new THREE.ConeGeometry(h * 0.04, h * 0.12, 4), mat(0xb3261e));
    const p = curve.getPoint(0.45 + k * 0.13);
    sp.position.set(0, p.y, p.z + h * 0.07);
    sp.rotation.x = 0.9;
    g.add(sp);
  }
  return g;
}

/**
 * A Viking ship's hull, bow towards −Z: a long tapered shape with the ends rising (sheer), dark planking, a lighter
 * floor inside. len along Z, beam = widest, depth = side height.
 */
export function hull(len: number, beam: number, depth: number, color = 0x5c3a22): THREE.Group {
  const g = new THREE.Group();
  const geo = new THREE.BoxGeometry(beam, depth, len, 2, 2, 18);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    const u = Math.abs(z) / (len / 2);
    const narrow = 1 - Math.pow(u, 2.2) * 0.95;
    pos.setX(i, pos.getX(i) * narrow);
    const y = pos.getY(i);
    // the keel rounds up at the ends, the gunwale rises at bow and stern
    if (y < 0) pos.setY(i, y * (1 - u * 0.6) + u * u * depth * 0.4);
    else pos.setY(i, y + u * u * depth * 0.55);
  }
  geo.computeVertexNormals();
  const h = new THREE.Mesh(geo, mat(color));
  h.castShadow = true;
  g.add(h);
  // the floor and thwarts inside (a lighter wood), just below the gunwale
  const floor = new THREE.Mesh(new THREE.BoxGeometry(beam * 0.78, 0.04, len * 0.72), mat(0x9c7a52));
  floor.position.y = depth / 2 + 0.01;
  g.add(floor);
  // strakes: two thin light lines along each side
  for (const s of [-1, 1])
    for (let k = 0; k < 2; k++) {
      const strake = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, len * 0.8), mat(0x8a6038));
      strake.position.set(s * (beam / 2 + 0.005) * (k ? 0.96 : 0.99), depth * (0.25 - k * 0.3), 0);
      g.add(strake);
    }
  return g;
}

// ---------------------------------------------------------------- the ground, the sky, the water
function groundMesh(): THREE.Mesh {
  const g = new THREE.PlaneGeometry(620, 620, 180, 180);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0, -60);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const colors: number[] = [];
  const c = new THREE.Color();
  const r = rng(43);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = vikingGroundY(x, z);
    pos.setY(i, y);
    const k = 0.94 + r() * 0.08;
    if (z < SHORE - 0.5 && y < -0.3) c.setRGB(0.14 * k, 0.19 * k, 0.24 * k); // the seabed
    else if (z < SHORE + 5 && y < 1) c.setRGB(0.42 * k, 0.44 * k, 0.48 * k); // the pebble beach
    else if (y > 2) {
      // mountains: snow, with grey rock showing on the steep, wobbly bits
      const rock = Math.sin(x * 0.21 + z * 0.13) + Math.sin(x * 0.07 - z * 0.19) > 0.9 || (Math.abs(x) > 52 && z < SHORE && y < 30 && Math.sin(z * 0.3 + x) > 0.2);
      if (rock) c.setRGB(0.36 * k, 0.38 * k, 0.42 * k);
      else c.setRGB(0.9 * k, 0.94 * k, 1.0 * k);
    } else c.setRGB(0.86 * k, 0.9 * k, 0.97 * k); // the snowy village ground
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
  m.receiveShadow = true;
  return m;
}

/** The winter night sky (a dome that follows her, vikingplay): navy above, a teal glow low in the north. */
function skyDome(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(300, 32, 16);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vP;
      void main(){
        float h = clamp(vP.y, -0.2, 1.0);
        vec3 top = vec3(0.04, 0.07, 0.17);
        vec3 horizon = vec3(0.16, 0.26, 0.42);
        // a soft lighter band low in the north (−Z): the long northern twilight
        float north = smoothstep(0.2, 1.0, -vP.z) * (1.0 - smoothstep(0.0, 0.35, h));
        vec3 col = mix(horizon, top, smoothstep(0.0, 0.55, h));
        col += vec3(0.08, 0.16, 0.18) * north;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const s = new THREE.Mesh(geo, m);
  s.renderOrder = -2;
  return s;
}

/** Stars (Points) + the Pole Star (a big twinkling sprite, low in the north), all in one group that follows her. */
function buildStars(): { group: THREE.Group; polar: THREE.Sprite } {
  const group = new THREE.Group();
  const r = rng(77);
  const pts: number[] = [];
  for (let i = 0; i < 900; i++) {
    const az = r() * Math.PI * 2;
    const el = Math.asin(0.06 + r() * 0.94);
    const R = 285;
    pts.push(Math.cos(az) * Math.cos(el) * R, Math.sin(el) * R, Math.sin(az) * Math.cos(el) * R);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const stars = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xdfe8ff, size: 1.8, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.9, depthWrite: false }));
  stars.renderOrder = -1;
  group.add(stars);
  const polar = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex(), color: 0xffffff, fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  const el = (7 * Math.PI) / 180; // low over the far end of the fjord, where the camera behind the boat sees it
  polar.position.set(0, Math.sin(el) * 280, -Math.cos(el) * 280);
  polar.scale.setScalar(22);
  polar.renderOrder = -1;
  group.add(polar);
  return { group, polar };
}

function buildWater(scene: THREE.Scene): THREE.Mesh {
  const tex = canvasTex(64, 64, (g) => {
    g.fillStyle = '#1f4a6b';
    g.fillRect(0, 0, 64, 64);
    const r = rng(13);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(190,220,255,${0.08 + r() * 0.22})`;
      g.fillRect(r() * 64, r() * 64, 8 + r() * 12, 1.5);
    }
  }, [40, 60]);
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 420),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.18, metalness: 0.25, emissive: 0x0b2238, emissiveIntensity: 0.6 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, WATER_Y, SHORE - 210);
  scene.add(water);
  return water;
}

// ---------------------------------------------------------------- the longhouse
interface LonghouseParts {
  fire: THREE.Object3D[];
  roof: THREE.Object3D[];
}
function buildLonghouse(scene: THREE.Scene, obstacles: Obstacle[]): LonghouseParts {
  const L = LONG;
  const wallMat = new THREE.MeshStandardMaterial({ map: planksTex('#7a5233', 6), roughness: 0.95 });
  const g = new THREE.Group();
  scene.add(g);
  const wall = (x0: number, x1: number, z0: number, z1: number, h = L.h) => {
    const w = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, h, z1 - z0), wallMat);
    w.position.set((x0 + x1) / 2, h / 2, (z0 + z1) / 2);
    w.castShadow = w.receiveShadow = true;
    g.add(w);
    obstacles.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1 });
  };
  wall(L.x0, L.x1, L.z0, L.z0 + L.t); // south long wall
  wall(L.x0, L.x1, L.z1 - L.t, L.z1); // north long wall
  wall(L.x0, L.x0 + L.t, L.z0, L.z1); // west gable wall
  wall(L.x1 - L.t, L.x1, L.z0, LONG_DOOR.z0); // east gable wall, south of the door
  wall(L.x1 - L.t, L.x1, LONG_DOOR.z1, L.z1); // north of the door
  // over the door: a lintel and the gable walls' triangles up to the ridge
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(L.t, L.h - 2.3, LONG_DOOR.z1 - LONG_DOOR.z0), wallMat);
  lintel.position.set(L.x1 - L.t / 2, 2.3 + (L.h - 2.3) / 2, (LONG_DOOR.z0 + LONG_DOOR.z1) / 2);
  g.add(lintel);
  const zc = (L.z0 + L.z1) / 2;
  const halfD = (L.z1 - L.z0) / 2 + 0.6;
  const tri = new THREE.Shape();
  tri.moveTo(-halfD + 0.6, 0);
  tri.lineTo(halfD - 0.6, 0);
  tri.lineTo(0, L.ridge - L.h);
  tri.closePath();
  for (const x of [L.x0 + 0.05, L.x1 - 0.05]) {
    const gm = new THREE.Mesh(new THREE.ShapeGeometry(tri), new THREE.MeshStandardMaterial({ map: planksTex('#6b4a2e', 5), side: THREE.DoubleSide, roughness: 0.95 }));
    gm.rotation.y = Math.PI / 2;
    gm.position.set(x, L.h, zc);
    g.add(gm);
  }
  // carved crossed gable boards with little dragon heads at both ends
  for (const x of [L.x0 - 0.1, L.x1 + 0.1]) {
    for (const s of [-1, 1]) {
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.25, 2.2), mat(0x4a2f18));
      board.position.set(x, L.ridge + 0.35, zc + s * 0.55);
      board.rotation.x = s * 0.85;
      g.add(board);
    }
  }
  // the roof: two long slopes of turf with snow, a little overhang (the roof and the gables vanish from inside: the
  // camera stays under the ceiling anyway — vikingplay.cameraBox)
  const roofMat = new THREE.MeshStandardMaterial({ map: turfTex(), roughness: 1 });
  const slope = Math.hypot(halfD, L.ridge - L.h);
  const ang = Math.atan2(L.ridge - L.h, halfD);
  const roof: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(L.x1 - L.x0 + 1.2, 0.35, slope), roofMat);
    r.position.set((L.x0 + L.x1) / 2, (L.h + L.ridge) / 2, zc + s * halfD / 2);
    r.rotation.x = s * ang;
    r.castShadow = true;
    g.add(r);
    roof.push(r);
  }
  // the floor inside: trodden earth
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(L.x1 - L.x0 - 0.2, L.z1 - L.z0 - 0.2), mat(0x5c4a38, { roughness: 1 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set((L.x0 + L.x1) / 2, 0.015, zc);
  floor.receiveShadow = true;
  g.add(floor);
  // roof posts inside: two rows (thin obstacles)
  for (let x = L.x0 + 4; x < L.x1 - 2; x += 5.5)
    for (const z of [L.z0 + 2.2, L.z1 - 2.2]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, L.h + 1.6, 8), mat(0x4a2f18));
      p.position.set(x, (L.h + 1.6) / 2, z);
      g.add(p);
      obstacles.push({ minX: x - 0.2, maxX: x + 0.2, minZ: z - 0.2, maxZ: z + 0.2 });
    }
  // the benches (raised wooden platforms) along both long walls, with furs on them
  for (const [z0, z1] of [[L.z0 + L.t, L.z0 + 1.5], [L.z1 - 1.5, L.z1 - L.t]] as const) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(L.x1 - L.x0 - 6, 0.45, z1 - z0), mat(0x8a6038));
    b.position.set((L.x0 + L.x1) / 2 - 1, 0.225, (z0 + z1) / 2);
    g.add(b);
    obstacles.push({ minX: L.x0 + 2, maxX: L.x1 - 4, minZ: z0, maxZ: z1, height: 0.45 });
    for (let k = 0; k < 5; k++) {
      const fur = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, (z1 - z0) * 0.9), mat([0xd9c7a8, 0x8b5a2b, 0x5c4630, 0xe9ecef][k % 4]));
      fur.position.set(L.x0 + 4 + k * 4.2, 0.49, (z0 + z1) / 2);
      g.add(fur);
    }
  }
  // the long hearth in the middle: a border of stones, the fire (vikingplay flickers it), a pot on a tripod
  const fire: THREE.Object3D[] = [];
  const stoneM = mat(0x6c7178);
  for (let i = 0; i < 14; i++) {
    const t = i / 14;
    const per = 2 * (HEARTH.w + HEARTH.d);
    let d = t * per;
    let x = 0;
    let z = 0;
    if (d < HEARTH.w) {
      x = -HEARTH.w / 2 + d;
      z = -HEARTH.d / 2;
    } else if ((d -= HEARTH.w) < HEARTH.d) {
      x = HEARTH.w / 2;
      z = -HEARTH.d / 2 + d;
    } else if ((d -= HEARTH.d) < HEARTH.w) {
      x = HEARTH.w / 2 - d;
      z = HEARTH.d / 2;
    } else {
      d -= HEARTH.w;
      x = -HEARTH.w / 2;
      z = HEARTH.d / 2 - d;
    }
    const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), stoneM);
    s.position.set(HEARTH.x + x, 0.12, HEARTH.z + z);
    g.add(s);
  }
  const embers = new THREE.Mesh(new THREE.BoxGeometry(HEARTH.w - 0.4, 0.06, HEARTH.d - 0.4), mat(0xff6a1a, { emissive: 0xff4a00, emissiveIntensity: 1.2 }));
  embers.position.set(HEARTH.x, 0.05, HEARTH.z);
  g.add(embers);
  for (let k = 0; k < 6; k++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.8, 6), new THREE.MeshBasicMaterial({ color: k % 2 ? 0xffb02e : 0xff6a1a, transparent: true, opacity: 0.85 }));
    f.position.set(HEARTH.x - 1.4 + k * 0.56, 0.45, HEARTH.z + (k % 2 ? 0.15 : -0.15));
    g.add(f);
    fire.push(f);
  }
  obstacles.push({ minX: HEARTH.x - HEARTH.w / 2 - 0.2, maxX: HEARTH.x + HEARTH.w / 2 + 0.2, minZ: HEARTH.z - HEARTH.d / 2 - 0.2, maxZ: HEARTH.z + HEARTH.d / 2 + 0.2, height: 0.5 });
  const light = new THREE.PointLight(0xff9a40, 9, 16, 1.6);
  light.position.set(HEARTH.x, 1.4, HEARTH.z);
  g.add(light);
  fire.push(light);
  // a cauldron on a tripod at the east end of the fire
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.7, 5), mat(0x2b2b2b));
    leg.position.set(HEARTH.x + 1.3 + Math.cos(a) * 0.35, 0.8, HEARTH.z + Math.sin(a) * 0.35);
    leg.rotation.set(Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2);
    g.add(leg);
  }
  const pot = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.65), mat(0x2b2b2b, { side: THREE.DoubleSide }));
  pot.position.set(HEARTH.x + 1.3, 0.85, HEARTH.z);
  g.add(pot);
  // a loom against the north wall, shields and an axe on the walls, a chest
  const loom = new THREE.Group();
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.2, 0.1), mat(0x6b4a2e));
    post.position.set(s * 0.8, 1.1, 0);
    loom.add(post);
  }
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.4), mat(0x2f5fa8, { side: THREE.DoubleSide }));
  cloth.position.y = 1.4;
  loom.add(cloth);
  loom.position.set(L.x0 + 1.4, 0, L.z0 + 2.2);
  loom.rotation.y = Math.PI / 2;
  g.add(loom);
  for (let k = 0; k < 4; k++) {
    const sh = shield(k + 1, 0.4);
    sh.position.set(L.x0 + 6 + k * 4, 1.9, L.z1 - L.t - 0.05);
    sh.rotation.y = Math.PI;
    g.add(sh);
  }
  const chest = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.55, 0.6), mat(0x7a4f2a));
  chest.position.set(L.x1 - 2.2, 0.28, L.z1 - 1.0);
  g.add(chest);
  obstacles.push({ minX: L.x1 - 2.75, maxX: L.x1 - 1.65, minZ: L.z1 - 1.35, maxZ: L.z1 - L.t, height: 0.55 });
  return { fire, roof };
}

// ---------------------------------------------------------------- the smithy
interface SmithyParts {
  coals: THREE.Mesh;
  iron: THREE.Mesh;
  forgeLight: THREE.PointLight;
}
function buildSmithy(scene: THREE.Scene, obstacles: Obstacle[]): SmithyParts {
  const S = SMITHY;
  const g = new THREE.Group();
  scene.add(g);
  const wood = mat(0x5c3d24);
  // the back wall (east) of planks, a roof on four posts
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.3, S.h, S.z1 - S.z0), new THREE.MeshStandardMaterial({ map: planksTex('#6b4a2e', 6), roughness: 0.95 }));
  back.position.set(S.x1 - 0.15, S.h / 2, (S.z0 + S.z1) / 2);
  back.castShadow = true;
  g.add(back);
  obstacles.push({ minX: S.x1 - 0.3, maxX: S.x1, minZ: S.z0, maxZ: S.z1 });
  for (const [x, z] of [[S.x0, S.z0], [S.x0, S.z1]] as const) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, S.h, 8), wood);
    p.position.set(x + 0.2, S.h / 2, z);
    g.add(p);
    obstacles.push({ minX: x, maxX: x + 0.4, minZ: z - 0.2, maxZ: z + 0.2 });
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(S.x1 - S.x0 + 1.2, 0.3, S.z1 - S.z0 + 1.2), new THREE.MeshStandardMaterial({ map: turfTex(), roughness: 1 }));
  roof.position.set((S.x0 + S.x1) / 2, S.h + 0.35, (S.z0 + S.z1) / 2);
  roof.rotation.z = -0.12;
  roof.castShadow = true;
  g.add(roof);
  // the forge: a stone hearth against the back wall with glowing coals, a hood and the bellows
  const forge = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 1.8), mat(0x6c7178));
  forge.position.set(FORGE.x, 0.45, FORGE.z);
  g.add(forge);
  obstacles.push({ minX: FORGE.x - 0.7, maxX: S.x1, minZ: FORGE.z - 0.9, maxZ: FORGE.z + 0.9 });
  const coals = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.08, 1.3), mat(0xff5a1a, { emissive: 0xff3a00, emissiveIntensity: 1.3 }));
  coals.position.set(FORGE.x, 0.93, FORGE.z);
  g.add(coals);
  const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.9, 1.0, 4), mat(0x55595f));
  hood.position.set(FORGE.x + 0.1, 2.4, FORGE.z);
  hood.rotation.y = Math.PI / 4;
  g.add(hood);
  const bellows = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.25, 0.9), mat(0x7a4f2a));
  bellows.position.set(FORGE.x, 0.6, FORGE.z + 1.4);
  g.add(bellows);
  const forgeLight = new THREE.PointLight(0xff8030, 6, 12, 1.6);
  forgeLight.position.set(FORGE.x - 0.4, 1.5, FORGE.z);
  g.add(forgeLight);
  // the anvil on a tree stump, the piece of iron on it (it glows when it's her turn: vikingplay)
  const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.55, 10), mat(0x6b4a2e));
  stump.position.set(ANVIL.x, 0.275, ANVIL.z);
  g.add(stump);
  const iron = mat(0x3a3d42, { metalness: 0.7, roughness: 0.35 });
  const anvil = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.75), iron);
  anvil.position.set(ANVIL.x, 0.75, ANVIL.z);
  g.add(anvil);
  const horn = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.4, 6), iron);
  horn.rotation.x = -Math.PI / 2;
  horn.position.set(ANVIL.x, 0.78, ANVIL.z - 0.55);
  g.add(horn);
  const waist = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.4), iron);
  waist.position.set(ANVIL.x, 0.58, ANVIL.z);
  g.add(waist);
  obstacles.push({ minX: ANVIL.x - 0.45, maxX: ANVIL.x + 0.45, minZ: ANVIL.z - 0.75, maxZ: ANVIL.z + 0.5, height: 0.9 });
  const piece = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 14), mat(0xff7a2a, { emissive: 0xff4a00, emissiveIntensity: 0.4 }));
  piece.position.set(ANVIL.x, 0.885, ANVIL.z);
  g.add(piece);
  // a water barrel, tongs and hammers on the wall, round helmets on a rack (no horns!), a pile of iron bars
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.32, 0.8, 12), mat(0x7a4f2a));
  barrel.position.set(S.x0 + 1.2, 0.4, S.z1 - 1.0);
  g.add(barrel);
  obstacles.push({ minX: S.x0 + 0.8, maxX: S.x0 + 1.6, minZ: S.z1 - 1.4, maxZ: S.z1 - 0.6, height: 0.8 });
  const waterTop = new THREE.Mesh(new THREE.CircleGeometry(0.3, 12), mat(0x2a4a6a));
  waterTop.rotation.x = -Math.PI / 2;
  waterTop.position.set(S.x0 + 1.2, 0.79, S.z1 - 1.0);
  g.add(waterTop);
  for (let k = 0; k < 3; k++) {
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x9aa3ad, { metalness: 0.6, roughness: 0.35 }));
    helm.position.set(S.x1 - 0.35, 1.9, S.z0 + 1.3 + k * 0.7);
    g.add(helm);
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 4), wood);
    peg.rotation.z = Math.PI / 2;
    peg.position.set(S.x1 - 0.3, 1.88, S.z0 + 1.3 + k * 0.7);
    g.add(peg);
  }
  for (let k = 0; k < 2; k++) {
    const sh = shield(k + 2, 0.42);
    sh.position.set(S.x1 - 0.35, 1.9, S.z1 - 1.6 - k * 1.0);
    sh.rotation.y = -Math.PI / 2;
    g.add(sh);
  }
  return { coals, iron: piece, forgeLight };
}

// ---------------------------------------------------------------- the harbour
interface HarbourParts {
  ships: THREE.Group[];
  boat: THREE.Group;
  oars: THREE.Object3D[];
}
/** A longship: hull, dragon head, curled stern, shields along both sides, mast with a striped sail. Bow −Z. */
function longship(len: number, seed: number, sail: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  const beam = len * 0.2;
  const depth = len * 0.085;
  g.add(hull(len, beam, depth));
  const prow = dragonHead(len * 0.18);
  prow.position.set(0, depth * 0.9, -len / 2 + 0.2);
  g.add(prow);
  const sternCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, len * 0.1, len * 0.05),
    new THREE.Vector3(0, len * 0.16, -len * 0.01),
    new THREE.Vector3(0, len * 0.13, -len * 0.04),
  ]);
  const stern = new THREE.Mesh(new THREE.TubeGeometry(sternCurve, 10, len * 0.012, 6), mat(0x6b4423));
  stern.position.set(0, depth * 0.9, len / 2 - 0.3);
  g.add(stern);
  const n = Math.floor(len / 1.3);
  for (const s of [-1, 1])
    for (let k = 0; k < n; k++) {
      const z = -len * 0.33 + (k / (n - 1)) * len * 0.66;
      const u = Math.abs(z) / (len / 2);
      const sh = shield(seed + k + (s > 0 ? 1 : 0), 0.38);
      sh.position.set(s * ((beam / 2) * (1 - Math.pow(u, 2.2) * 0.95) + 0.04), depth * 0.5 + u * u * depth * 0.55 + 0.05, z);
      sh.rotation.y = s * Math.PI / 2;
      g.add(sh);
    }
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, len * 0.6, 8), mat(0x5c3d24));
  mast.position.set(0, depth / 2 + len * 0.3, 0);
  g.add(mast);
  const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, beam * 1.9, 6), mat(0x5c3d24));
  yard.rotation.z = Math.PI / 2;
  yard.position.set(0, depth / 2 + len * 0.55, 0);
  g.add(yard);
  const sl = new THREE.Mesh(new THREE.PlaneGeometry(beam * 1.8, len * 0.38, 4, 4), new THREE.MeshStandardMaterial({ map: sail, side: THREE.DoubleSide, roughness: 0.9 }));
  const sp = sl.geometry.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sp.count; i++) sp.setZ(i, -Math.cos((sp.getX(i) / (beam * 0.9)) * (Math.PI / 2)) * 0.5 * (0.5 + 0.5 * (sp.getY(i) / (len * 0.19) + 1) * 0.5));
  sl.geometry.computeVertexNormals();
  sl.position.set(0, depth / 2 + len * 0.36, -0.15);
  g.add(sl);
  g.traverse((o) => (o.castShadow = true));
  return g;
}
/** Her little rowing boat: a small hull with a little dragon head, a seat, two oars (vikingplay sweeps them). Bow −Z. */
function rowingBoat(): { g: THREE.Group; oars: THREE.Object3D[] } {
  const g = new THREE.Group();
  g.add(hull(5.2, 1.6, 0.55, 0x6b4423));
  const prow = dragonHead(1.1, 0x7a4f2a);
  prow.position.set(0, 0.3, -2.45);
  g.add(prow);
  const sternCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.5, 0.15), new THREE.Vector3(0, 0.8, -0.05)]);
  const stern = new THREE.Mesh(new THREE.TubeGeometry(sternCurve, 8, 0.07, 6), mat(0x7a4f2a));
  stern.position.set(0, 0.3, 2.4);
  g.add(stern);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.4), mat(0x9c7a52));
  seat.position.set(0, 0.25, 0.2);
  g.add(seat);
  for (let k = 0; k < 2; k++) {
    const sh = shield(k, 0.3);
    sh.position.set(k ? 0.77 : -0.77, 0.32, 1.2);
    sh.rotation.y = (k ? 1 : -1) * Math.PI / 2;
    g.add(sh);
  }
  const oars: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.72, 0.42, 0.0);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 3.0, 6), mat(0xb08a5e));
    shaft.rotation.z = Math.PI / 2;
    shaft.position.x = s * 1.0;
    pivot.add(shaft);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.03, 0.18), mat(0xb08a5e));
    blade.position.x = s * 2.4;
    pivot.add(blade);
    g.add(pivot);
    oars.push(pivot);
  }
  g.traverse((o) => (o.castShadow = true));
  return { g, oars };
}
function buildHarbour(scene: THREE.Scene, obstacles: Obstacle[]): HarbourParts {
  // the pier: plank deck on posts, from the beach out into the fjord
  const deckTex = planksTex('#8a6038', 10);
  deckTex.repeat.set(1, (PIER.z1 - PIER.z0) / 2.5);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(PIER.x1 - PIER.x0, 0.2, PIER.z1 - PIER.z0), new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.95 }));
  deck.position.set((PIER.x0 + PIER.x1) / 2, -0.08, (PIER.z0 + PIER.z1) / 2);
  deck.receiveShadow = true;
  scene.add(deck);
  for (let z = PIER.z0 + 0.3; z < SHORE; z += 2.6)
    for (const x of [PIER.x0 + 0.15, PIER.x1 - 0.15]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 2.6, 6), mat(0x4a2f18));
      post.position.set(x, -1.0, z);
      scene.add(post);
    }
  // torches at the pier end (only light, no flame to touch)
  for (const x of [PIER.x0 + 0.2, PIER.x1 - 0.2]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 5), mat(0x4a2f18));
    pole.position.set(x, 0.8, PIER.z0 + 0.5);
    scene.add(pole);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffb347 }));
    flame.position.set(x, 1.7, PIER.z0 + 0.5);
    flame.name = 'torch';
    scene.add(flame);
  }
  // mooring posts along the beach
  for (const x of [-30, -6, 20, 40]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 1.0, 6), mat(0x4a2f18));
    p.position.set(x, 0.4, SHORE + 1.2);
    scene.add(p);
    obstacles.push({ minX: x - 0.25, maxX: x + 0.25, minZ: SHORE + 0.95, maxZ: SHORE + 1.45 });
  }
  // the water is not for walking: everything north of the shore, except the pier — and the islet, where she lands
  // with her boat (its square is cut out of the water boxes; a ring of stones round its edge keeps her on it)
  const hole = { minX: ISLET.x - ISLET.r, maxX: ISLET.x + ISLET.r, minZ: ISLET.z - ISLET.r, maxZ: ISLET.z + ISLET.r };
  const water = (o: Obstacle) => {
    if (o.maxX <= hole.minX || o.minX >= hole.maxX || o.maxZ <= hole.minZ || o.minZ >= hole.maxZ) {
      obstacles.push(o);
      return;
    }
    if (o.minZ < hole.minZ) obstacles.push({ ...o, maxZ: hole.minZ });
    if (o.maxZ > hole.maxZ) obstacles.push({ ...o, minZ: hole.maxZ });
    const z0 = Math.max(o.minZ, hole.minZ);
    const z1 = Math.min(o.maxZ, hole.maxZ);
    if (o.minX < hole.minX) obstacles.push({ minX: o.minX, maxX: hole.minX, minZ: z0, maxZ: z1 });
    if (o.maxX > hole.maxX) obstacles.push({ minX: hole.maxX, maxX: o.maxX, minZ: z0, maxZ: z1 });
  };
  water({ minX: -400, maxX: PIER.x0, minZ: -600, maxZ: SHORE });
  water({ minX: PIER.x1, maxX: 400, minZ: -600, maxZ: SHORE });
  water({ minX: PIER.x0 - 1, maxX: PIER.x1 + 1, minZ: -600, maxZ: PIER.z0 });
  for (let k = 0; k < 40; k++) {
    const a = (k / 40) * Math.PI * 2;
    const x = ISLET.x + Math.cos(a) * (ISLET_WALK + 0.55);
    const z = ISLET.z + Math.sin(a) * (ISLET_WALK + 0.55);
    obstacles.push({ minX: x - 0.45, maxX: x + 0.45, minZ: z - 0.45, maxZ: z + 0.45 });
  }
  obstacles.push({ minX: ISLET.x - 0.9, maxX: ISLET.x + 0.9, minZ: ISLET.z - 0.9, maxZ: ISLET.z + 0.9 }); // the cairn
  addNoSpawnZone({ minX: -400, maxX: 400, minZ: -600, maxZ: SHORE + 2.5 });
  // the longships, moored east of the pier
  const sail = sailTex();
  const ships = LONGSHIPS.map((s, i) => {
    const sh = longship(s.len, i * 3, sail);
    sh.position.set(s.x, WATER_Y + 0.3, s.z);
    scene.add(sh);
    return sh;
  });
  // her boat
  const { g: boat, oars } = rowingBoat();
  boat.position.set(BOAT_HOME.x, WATER_Y + 0.25, BOAT_HOME.z);
  scene.add(boat);
  return { ships, boat, oars };
}

// ---------------------------------------------------------------- the islet, the icebergs
interface FjordParts {
  ice: THREE.InstancedMesh;
  cairnTop: THREE.Vector3;
  beacon: THREE.Sprite;
}
function buildFjord(scene: THREE.Scene, glow: THREE.Texture): FjordParts {
  // icebergs: jagged white-blue lumps (one InstancedMesh), a little glow so they show in the night
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const p = geo.attributes.position as THREE.BufferAttribute;
  const r = rng(91);
  const v = new THREE.Vector3();
  const seen = new Map<string, number>();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const key = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
    let k = seen.get(key);
    if (k === undefined) {
      k = 0.75 + r() * 0.45;
      seen.set(key, k);
    }
    v.multiplyScalar(k);
    if (v.y > 0.3) v.y *= 1.35; // taller tops
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  const ice = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xe6f5ff, roughness: 0.35, flatShading: true, emissive: 0x4a7aa0, emissiveIntensity: 0.35 }), ICEBERGS.length + 14);
  const q = new THREE.Quaternion();
  let n = 0;
  for (const b of ICEBERGS) {
    q.setFromEuler(new THREE.Euler(0, r() * 6.28, 0));
    ice.setMatrixAt(n++, new THREE.Matrix4().compose(new THREE.Vector3(b.x, WATER_Y - b.r * 0.15, b.z), q, new THREE.Vector3(b.r, b.r * 1.05, b.r)));
  }
  // little floating ice floes near the shore and further out (scenery only)
  for (let k = 0; k < 14; k++) {
    const x = -40 + r() * 80;
    const z = SHORE - 12 - r() * 150;
    if (Math.abs(x - BOAT_HOME.x) < 6 && z > -50) continue;
    if (ICEBERGS.some((b) => Math.hypot(b.x - x, b.z - z) < b.r + 3) || Math.hypot(x - ISLET.x, z - ISLET.z) < ISLET.r + 4) continue;
    q.setFromEuler(new THREE.Euler(0, r() * 6.28, 0));
    const s = 0.5 + r() * 0.6;
    ice.setMatrixAt(n++, new THREE.Matrix4().compose(new THREE.Vector3(x, WATER_Y - s * 0.4, z), q, new THREE.Vector3(s * 1.4, s * 0.5, s)));
  }
  ice.count = n;
  ice.castShadow = true;
  scene.add(ice);
  // the islet: a low rocky hump with snow, and the cairn of stones on top
  const islet = new THREE.Mesh(new THREE.SphereGeometry(ISLET.r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x6c7178, { flatShading: true }));
  islet.scale.y = 0.32;
  islet.position.set(ISLET.x, WATER_Y - 0.2, ISLET.z);
  scene.add(islet);
  const snow = new THREE.Mesh(new THREE.SphereGeometry(ISLET.r * 0.75, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xeef3fa, { flatShading: true }));
  snow.scale.y = 0.32;
  snow.position.set(ISLET.x, WATER_Y + 0.05, ISLET.z);
  scene.add(snow);
  const stoneM = mat(0x8a8f96);
  let y = WATER_Y + ISLET.r * 0.3;
  for (let k = 0; k < 6; k++) {
    const s = 0.75 - k * 0.1;
    const st = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), stoneM);
    st.scale.y = 0.6;
    st.position.set(ISLET.x + (k % 2 ? 0.1 : -0.1), y + s * 0.5, ISLET.z);
    st.rotation.y = k;
    scene.add(st);
    y += s * 0.75;
  }
  const cairnTop = new THREE.Vector3(ISLET.x, y + 0.35, ISLET.z);
  // a soft light over the cairn (where the sunstone is: it shows the way once she's near)
  const beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0x9fe0ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  beacon.position.copy(cairnTop);
  beacon.scale.setScalar(3.5);
  scene.add(beacon);
  return { ice, cairnTop, beacon };
}

// ---------------------------------------------------------------- houses, pines, rune stones
/** A small Viking house of planks with a turf roof (snow on it), a door on its +Z side. */
function house(w: number, d: number, seed: number, wallTex: THREE.Texture, roofMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const r = rng(seed);
  const h = 2.2 + r() * 0.4;
  const walls = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.95 }));
  walls.position.y = h / 2;
  walls.castShadow = walls.receiveShadow = true;
  g.add(walls);
  const rise = 1.6 + r() * 0.5;
  const slope = Math.hypot(d / 2 + 0.4, rise);
  const ang = Math.atan2(rise, d / 2 + 0.4);
  for (const s of [-1, 1]) {
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.3, slope), roofMat);
    roof.position.set(0, h + rise / 2, s * (d / 2 + 0.4) / 2);
    roof.rotation.x = s * ang;
    roof.castShadow = true;
    g.add(roof);
  }
  const tri = new THREE.Shape();
  tri.moveTo(-d / 2, 0);
  tri.lineTo(d / 2, 0);
  tri.lineTo(0, rise);
  tri.closePath();
  for (const s of [-1, 1]) {
    const gm = new THREE.Mesh(new THREE.ShapeGeometry(tri), mat(0x5c3d24, { side: THREE.DoubleSide }));
    gm.rotation.y = Math.PI / 2;
    gm.position.set(s * (w / 2 - 0.01), h, 0);
    g.add(gm);
  }
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.8, 0.06), mat(0x3b2716));
  door.position.set(0, 0.9, d / 2 + 0.03);
  g.add(door);
  // a warm little window
  const win = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.35), new THREE.MeshBasicMaterial({ color: 0xffc068 }));
  win.position.set(w * 0.3, h * 0.62, d / 2 + 0.035);
  g.add(win);
  return g;
}
interface PineSpot {
  x: number;
  z: number;
  y: number;
  s: number;
}
/** Snowy pines: trunks + three stacked cones of dark green with snow caps (InstancedMeshes). */
function buildPines(scene: THREE.Scene, spots: PineSpot[]): void {
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.15, 0.22, 1.2, 6), mat(0x4a2f18), spots.length);
  const green = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1.6, 7), mat(0x1f4a35), spots.length * 3);
  const snow = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 0.7, 7), mat(0xf1f5fb), spots.length * 3);
  const q = new THREE.Quaternion();
  spots.forEach((p, i) => {
    trunk.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y + 0.6 * p.s, p.z), q, new THREE.Vector3(p.s, p.s, p.s)));
    for (let k = 0; k < 3; k++) {
      const rr = (1.5 - k * 0.38) * p.s;
      const yy = p.y + (1.6 + k * 1.05) * p.s;
      green.setMatrixAt(i * 3 + k, new THREE.Matrix4().compose(new THREE.Vector3(p.x, yy, p.z), q, new THREE.Vector3(rr, p.s, rr)));
      snow.setMatrixAt(i * 3 + k, new THREE.Matrix4().compose(new THREE.Vector3(p.x, yy + 0.5 * p.s, p.z), q, new THREE.Vector3(rr * 0.72, p.s, rr * 0.72)));
    }
  });
  green.castShadow = snow.castShadow = true;
  scene.add(trunk, green, snow);
}

export interface VikingWorld extends World {
  /** The sky dome + stars: vikingplay moves them with her. */
  sky: THREE.Group;
  polar: THREE.Sprite;
  water: THREE.Mesh;
  longFire: THREE.Object3D[];
  longRoof: THREE.Object3D[];
  coals: THREE.Mesh;
  iron: THREE.Mesh;
  forgeLight: THREE.PointLight;
  ships: THREE.Group[];
  boat: THREE.Group;
  oars: THREE.Object3D[];
  ice: THREE.InstancedMesh;
  cairnTop: THREE.Vector3;
  beacon: THREE.Sprite;
  glow: THREE.Texture;
}

export function createVikingWorld(scene: THREE.Scene, city: City): VikingWorld {
  scene.background = new THREE.Color(city.sky);
  scene.fog = new THREE.Fog(0x1a2a46, 80, 290);
  const sky = new THREE.Group();
  sky.add(skyDome());
  const stars = buildStars();
  sky.add(stars.group);
  scene.add(sky);
  // a bright winter night: blue moonlight, the snow reflects it
  const hemi = new THREE.HemisphereLight(0xa9c2ff, 0x3a4a66, 1.6);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xcfe0ff, 1.25);
  sun.position.set(-30, 70, 40);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -(VIK_HALF + 14);
  sc.right = VIK_HALF + 14;
  sc.top = VIK_HALF + 14;
  sc.bottom = -(VIK_HALF + 14);
  sc.near = 1;
  sc.far = 260;
  scene.add(sun);

  const ground = groundMesh();
  ground.name = 'ground';
  scene.add(ground);
  const water = buildWater(scene);

  const obstacles: Obstacle[] = [];
  setNoSpawnZones([]);
  setPlayArea(VIK_HALF);
  const e = VIK_HALF;
  obstacles.push({ minX: -e - 20, maxX: -e, minZ: -e - 20, maxZ: e + 20 });
  obstacles.push({ minX: e, maxX: e + 20, minZ: -e - 20, maxZ: e + 20 });
  obstacles.push({ minX: -e - 20, maxX: e + 20, minZ: e, maxZ: e + 20 });
  // the cliffs at the two ends of the beach
  obstacles.push({ minX: -e - 20, maxX: -52, minZ: SHORE - 10, maxZ: SHORE + 4 });
  obstacles.push({ minX: 52, maxX: e + 20, minZ: SHORE - 10, maxZ: SHORE + 4 });
  addNoSpawnZone({ minX: -e - 20, maxX: -50, minZ: SHORE - 10, maxZ: SHORE + 7 });
  addNoSpawnZone({ minX: 50, maxX: e + 20, minZ: SHORE - 10, maxZ: SHORE + 7 });

  // paths of planks / trodden snow
  const pathTex = planksTex('#8a6a4a', 6);
  for (const [x0, x1, z0, z1] of PATHS) {
    const t = pathTex.clone();
    t.needsUpdate = true;
    t.repeat.set((x1 - x0) / 2.5, (z1 - z0) / 2.5);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), new THREE.MeshStandardMaterial({ map: t, roughness: 1, color: 0xcfd6e0 }));
    p.rotation.x = -Math.PI / 2;
    p.position.set((x0 + x1) / 2, 0.012, (z0 + z1) / 2);
    p.receiveShadow = true;
    scene.add(p);
  }

  const lh = buildLonghouse(scene, obstacles);
  addNoSpawnZone({ minX: LONG.x0 - 1, maxX: LONG.x1 + 2, minZ: LONG.z0 - 1, maxZ: LONG.z1 + 1 });
  const smithy = buildSmithy(scene, obstacles);
  addNoSpawnZone({ minX: SMITHY.x0 - 2, maxX: SMITHY.x1 + 1, minZ: SMITHY.z0 - 1, maxZ: SMITHY.z1 + 1 });
  const harbour = buildHarbour(scene, obstacles);
  const glow = starTex();
  const fjord = buildFjord(scene, glow);

  // rune stones
  const rt = runeTex();
  for (const [i, s] of RUNESTONES.entries()) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.2, 0.45, 2, 3, 1), [mat(0x8f949a), mat(0x8f949a), mat(0x8f949a), mat(0x8f949a), new THREE.MeshStandardMaterial({ map: rt, roughness: 0.9 }), new THREE.MeshStandardMaterial({ map: rt, roughness: 0.9 })]);
    const pp = st.geometry.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < pp.count; k++) if (pp.getY(k) > 1) pp.setX(k, pp.getX(k) * 0.7);
    st.geometry.computeVertexNormals();
    st.position.set(s.x, 1.1, s.z);
    st.rotation.y = i * 0.7;
    st.castShadow = true;
    scene.add(st);
    obstacles.push({ minX: s.x - 0.7, maxX: s.x + 0.7, minZ: s.z - 0.7, maxZ: s.z + 0.7 });
  }

  // --- the village: small houses of planks with turf roofs; snowy pines everywhere, woodpiles
  const r = rng(71);
  const placed: { x: number; z: number; w: number; d: number }[] = [];
  const wallTex = planksTex('#7a5233', 6);
  const roofMat = new THREE.MeshStandardMaterial({ map: turfTex(), roughness: 1 });
  for (let i = 0, n = 0; i < 2000 && n < 12; i++) {
    const x = (r() * 2 - 1) * (VIK_HALF - 7);
    const z = SHORE + 8 + r() * (VIK_HALF - SHORE - 15);
    const w = 5 + Math.floor(r() * 3) * 1.2;
    const d = 4 + Math.floor(r() * 2) * 1.0;
    if (!clearOf(x, z, Math.max(w, d) / 2 + 1.5)) continue;
    if (placed.some((p) => Math.abs(p.x - x) < (p.w + w) / 2 + 4 && Math.abs(p.z - z) < (p.d + d) / 2 + 4)) continue;
    const g = house(w, d, i, wallTex, roofMat);
    g.position.set(x, 0, z);
    g.rotation.y = Math.floor(r() * 4) * (Math.PI / 2);
    scene.add(g);
    const sw = Math.round(g.rotation.y / (Math.PI / 2)) % 2 === 0 ? w : d;
    const sd = Math.round(g.rotation.y / (Math.PI / 2)) % 2 === 0 ? d : w;
    obstacles.push({ minX: x - sw / 2, maxX: x + sw / 2, minZ: z - sd / 2, maxZ: z + sd / 2 });
    addNoSpawnZone({ minX: x - sw / 2 - 1, maxX: x + sw / 2 + 1, minZ: z - sd / 2 - 1, maxZ: z + sd / 2 + 1 });
    placed.push({ x, z, w: sw, d: sd });
    // a woodpile with an axe by some of the houses
    if (r() < 0.6) {
      const wx = x + (sw / 2 + 1.2) * (r() < 0.5 ? -1 : 1);
      const pile = new THREE.Group();
      for (let k = 0; k < 6; k++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 1.1, 6), mat(k % 2 ? 0x8a6038 : 0x7a5233));
        log.rotation.x = Math.PI / 2;
        log.position.set((k % 3) * 0.27 - 0.27, 0.13 + Math.floor(k / 3) * 0.24, 0);
        pile.add(log);
      }
      const block = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.28, 0.45, 8), mat(0x8a6038));
      block.position.set(0.9, 0.22, 0);
      pile.add(block);
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.7, 5), mat(0x6b4a2e));
      handle.position.set(0.9, 0.7, 0);
      handle.rotation.z = 0.3;
      pile.add(handle);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.03), mat(0x9aa3ad, { metalness: 0.6 }));
      head.position.set(0.82, 0.48, 0);
      pile.add(head);
      pile.position.set(wx, 0, z);
      scene.add(pile);
      obstacles.push({ minX: wx - 0.5, maxX: wx + 1.2, minZ: z - 0.6, maxZ: z + 0.6, height: 0.6 });
      placed.push({ x: wx, z, w: 2, d: 1.4 });
    }
  }
  const pines: PineSpot[] = [];
  for (let i = 0, n = 0; i < 3000 && n < 34; i++) {
    const x = (r() * 2 - 1) * (VIK_HALF - 3);
    const z = SHORE + 7 + r() * (VIK_HALF - SHORE - 10);
    if (!clearOf(x, z, 2)) continue;
    if (placed.some((p) => Math.abs(p.x - x) < p.w / 2 + 2.5 && Math.abs(p.z - z) < p.d / 2 + 2.5)) continue;
    // keep the middle of the village open
    if (Math.abs(x) < 22 && z < 30) continue;
    placed.push({ x, z, w: 2, d: 2 });
    pines.push({ x, z, y: 0, s: 0.9 + r() * 0.5 });
    obstacles.push({ minX: x - 0.35, maxX: x + 0.35, minZ: z - 0.35, maxZ: z + 0.35 });
    n++;
  }
  // pines on the mountain slopes all round (scenery)
  for (let i = 0; i < 420 && pines.length < 190; i++) {
    const x = (r() * 2 - 1) * 170;
    const z = -230 + r() * 330;
    const y = vikingGroundY(x, z);
    const inVillage = Math.abs(x) < VIK_HALF + 3 && z > SHORE && z < VIK_HALF + 3;
    if (inVillage || y < 1 || y > 40) continue;
    pines.push({ x, z, y: y - 0.3, s: 1 + r() * 0.8 });
  }
  buildPines(scene, pines);

  return {
    ground,
    hemi,
    sun,
    obstacles,
    interactables: [],
    buildings: new Set(),
    clearArea() {},
    update() {},
    heightAt: vikingHeight,
    sky,
    polar: stars.polar,
    water,
    longFire: lh.fire,
    longRoof: lh.roof,
    coals: smithy.coals,
    iron: smithy.iron,
    forgeLight: smithy.forgeLight,
    ships: harbour.ships,
    boat: harbour.boat,
    oars: harbour.oars,
    ice: fjord.ice,
    cairnTop: fjord.cairnTop,
    beacon: fjord.beacon,
    glow,
  };
}
