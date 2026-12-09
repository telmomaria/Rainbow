import * as THREE from 'three';
import type { City } from './cities';
import { mat, rng } from './dino-models';
import { addNoSpawnZone, setNoSpawnZones, setPlayArea } from './spawn';
import { SPAWN, type Obstacle, type World } from './world';

/**
 * Season 2, level 3 — Mesopotâmia (há cerca de 5000 anos, docs/season2.md): a town of mud bricks between two rivers,
 * date palms, the Euphrates along one side with reed boats, a canal with a sluice gate and the fields, the stepped
 * ziggurat. This file builds the scenery (and the ziggurat, the canal and the crops, which mesoplay.ts brings to life).
 *
 * Layout (she arrives at SPAWN (7, 7) facing +X, the time machine right behind her):
 *   ziggurat NW (−X −Z, stairs on its +X side) · market NE · potter N · scribes' school W · canal + fields SW (+Z) ·
 *   wheel workshop + cart ring E/SE · river along +Z · sheep in the north.
 */

export const MESO_HALF = 60;
export const MESO_MACHINE = { x: SPAWN.x - 8, z: SPAWN.z } as const;
/** The ziggurat: three stepped tiers (half sizes) and a shrine; a straight stair up its +X face. */
export const ZIG = { x: -36, z: -32, tiers: [{ h: 3.5, half: 12 }, { h: 3, half: 8.5 }, { h: 2.6, half: 5 }], stairFoot: -19.4, top: 9.1 } as const;
/** Where she stands at the top of the stairs (the front of the top tier). */
export const ZIG_TOP = { x: -31.6, y: 9.1, z: -32 } as const;
export const MARKET = { x: 26, z: -16 } as const;
export const POTTER = { x: 6, z: -24 } as const;
export const SCHOOL = { x: -27, z: 4 } as const;
/** The wheel workshop (the carpenter's shed and his bench) and the ring the donkey cart goes round. */
export const WORKSHOP = { x: 30, z: 26 } as const;
export const CART_RING = { x: 40, z: 6, r: 7.5 } as const;
/** River Euphrates: a band along +Z. */
export const RIVER = { z0: 42, z1: 51 } as const;
/** The canal: from the river towards −Z, between the fields; the sluice gate near the river. */
export const CANAL = { x: -12, half: 0.9, z0: 22, z1: 42, gate: 37 } as const;
export const FIELDS = [
  { x0: -30, x1: -14.5, z0: 23, z1: 37 },
  { x0: -9.5, x1: 1, z0: 24, z1: 36 },
] as const;
export const PASTURE = { x: -2, z: -46 } as const;

const KEEP_CLEAR: { x: number; z: number; r: number }[] = [
  { x: SPAWN.x, z: SPAWN.z, r: 10 },
  { x: MESO_MACHINE.x, z: MESO_MACHINE.z, r: 5 },
  { x: MARKET.x, z: MARKET.z, r: 13 },
  { x: POTTER.x, z: POTTER.z, r: 8 },
  { x: SCHOOL.x, z: SCHOOL.z, r: 10 },
  { x: WORKSHOP.x, z: WORKSHOP.z, r: 9 },
  { x: CART_RING.x, z: CART_RING.z, r: CART_RING.r + 4 },
  { x: PASTURE.x, z: PASTURE.z, r: 10 },
];
const inZig = (x: number, z: number, m: number) => Math.abs(x - ZIG.x) < ZIG.tiers[0].half + m && Math.abs(z - ZIG.z) < ZIG.tiers[0].half + m;
const inStairs = (x: number, z: number, m: number) => x > ZIG.x + ZIG.tiers[0].half - m && x < ZIG.stairFoot + 4 + m && Math.abs(z - ZIG.z) < 2.5 + m;
const inFields = (x: number, z: number, m: number) =>
  FIELDS.some((f) => x > f.x0 - m && x < f.x1 + m && z > f.z0 - m && z < f.z1 + m) || (Math.abs(x - CANAL.x) < CANAL.half + m + 1 && z > CANAL.z0 - m);
const clearOf = (x: number, z: number, extra = 0) =>
  KEEP_CLEAR.every((c) => Math.hypot(x - c.x, z - c.z) > c.r + extra) &&
  !inZig(x, z, 3 + extra) &&
  !inStairs(x, z, 3 + extra) &&
  !inFields(x, z, 1 + extra) &&
  z < RIVER.z0 - 3;

function groundMesh(): THREE.Mesh {
  const g = new THREE.PlaneGeometry(520, 520, 130, 130);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const colors: number[] = [];
  const c = new THREE.Color();
  const r = rng(21);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const edge = Math.max(Math.abs(x), Math.abs(z));
    let y = 0;
    if (edge > MESO_HALF + 4) {
      // low dunes far away (the desert beyond the green river land)
      const k = Math.min(1, (edge - MESO_HALF - 4) / 80);
      const a = Math.atan2(z, x);
      y = k * k * (7 + 3 * Math.sin(a * 5) + 2 * Math.sin(a * 11 + 1));
    }
    if (z > RIVER.z0 - 1.5 && z < RIVER.z1 + 1.5 && Math.abs(x) < MESO_HALF + 60) {
      const m = Math.min(z - (RIVER.z0 - 1.5), RIVER.z1 + 1.5 - z) / 1.5;
      y -= 0.7 * Math.min(1, m);
    }
    pos.setY(i, y);
    const g0 = 0.9 + r() * 0.2;
    // sandy earth, greener near the river, golden dunes far away
    const green = Math.max(0, 1 - Math.abs(z - (RIVER.z0 - 4)) / 14);
    c.setRGB(0.86 * g0, 0.74 * g0, 0.52 * g0).lerp(new THREE.Color(0.52 * g0, 0.66 * g0, 0.36 * g0), green * 0.8);
    if (z > RIVER.z0 - 2.4 && z < RIVER.z1 + 2.4) c.setRGB(0.62 * g0, 0.55 * g0, 0.42 * g0); // mud banks
    if (y > 1) c.lerp(new THREE.Color(0.95, 0.82, 0.58), Math.min(1, y / 6));
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
  m.receiveShadow = true;
  return m;
}

function warmSky(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(340, 32, 16);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vP;
      void main(){
        float h = clamp(vP.y, -0.2, 1.0);
        vec3 horizon = vec3(0.98, 0.9, 0.76);
        vec3 top = vec3(0.42, 0.66, 0.92);
        gl_FragColor = vec4(mix(horizon, top, smoothstep(0.0, 0.6, h)), 1.0);
      }`,
  });
  return new THREE.Mesh(geo, m);
}

/** A date palm (curved trunk, a crown of leaves, bunches of dates). */
export function datePalm(h: number, seed: number): THREE.Group {
  const g = new THREE.Group();
  const r = rng(seed);
  const bark = mat(0x8a6a44);
  const lean = (r() - 0.5) * 0.25;
  const segs = 6;
  let top = new THREE.Vector3();
  for (let i = 0; i < segs; i++) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.2 - i * 0.012, 0.24 - i * 0.012, h / segs + 0.05, 7), bark);
    const y = (i + 0.5) * (h / segs);
    s.position.set(Math.sin((i / segs) * 1.2) * lean * h * 0.4, y, 0);
    s.rotation.z = -lean * 0.6;
    s.castShadow = true;
    g.add(s);
    top = new THREE.Vector3(s.position.x, (i + 1) * (h / segs), 0);
  }
  const leaf = mat(0x4f8f3a);
  const leafDark = mat(0x3d7230);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + r() * 0.3;
    const l = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.6, 4), i % 2 ? leaf : leafDark);
    l.scale.set(1, 1, 0.25);
    l.position.set(top.x + Math.cos(a) * 1.1, top.y - 0.15, Math.sin(a) * 1.1);
    l.rotation.set(0, -a, 0);
    l.rotateZ(-Math.PI / 2 + 0.45);
    l.castShadow = true;
    g.add(l);
  }
  const dates = mat(0xb5651d, { roughness: 0.5 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.28, 7, 5), dates);
    b.scale.set(1, 1.3, 1);
    b.position.set(top.x + Math.cos(a) * 0.35, top.y - 0.45, Math.sin(a) * 0.35);
    g.add(b);
  }
  return g;
}

/** A mud-brick house: flat roof with a low parapet, a dark door, small high windows, sometimes a ladder to the roof. */
function house(w: number, d: number, h: number, seed: number): THREE.Group {
  const g = new THREE.Group();
  const r = rng(seed);
  const tones = [0xd9b98a, 0xcfae7c, 0xe2c79a, 0xc9a271];
  const wall = mat(tones[Math.floor(r() * tones.length)]);
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wall);
  body.position.y = h / 2;
  body.castShadow = body.receiveShadow = true;
  g.add(body);
  // parapet
  const par = mat(new THREE.Color(wall.color).multiplyScalar(0.92).getHex());
  for (const [px, pz, pw, pd] of [[0, d / 2, w, 0.25], [0, -d / 2, w, 0.25], [w / 2, 0, 0.25, d], [-w / 2, 0, 0.25, d]] as const) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.45, pd), par);
    p.position.set(px, h + 0.22, pz);
    g.add(p);
  }
  // brick courses: thin darker lines
  const line = mat(new THREE.Color(wall.color).multiplyScalar(0.8).getHex());
  for (let k = 1; k < h / 0.8; k++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 0.04, d + 0.02), line);
    b.position.y = k * 0.8;
    g.add(b);
  }
  const door = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.9), mat(0x3b2a1c));
  door.position.set(0, 0.95, d / 2 + 0.01);
  g.add(door);
  for (const sx of [-1, 1]) {
    if (w < 4) break;
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.35), mat(0x3b2a1c));
    win.position.set(sx * (w / 2 - 0.9), h - 0.8, d / 2 + 0.01);
    g.add(win);
  }
  if (r() > 0.5) {
    const lad = new THREE.Group();
    const wood = mat(0x8a6a44);
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, h + 0.8, 5), wood);
      rail.position.set(s * 0.25, (h + 0.8) / 2, 0);
      lad.add(rail);
    }
    for (let k = 0; k < 6; k++) {
      const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 5), wood);
      rung.rotation.z = Math.PI / 2;
      rung.position.y = 0.4 + k * ((h - 0.2) / 6);
      lad.add(rung);
    }
    lad.position.set(w / 2 - 0.6, 0, d / 2 + 0.25);
    lad.rotation.x = -0.12;
    g.add(lad);
  }
  // things on the roof: jars, a mat of drying dates
  if (r() > 0.4) {
    const jar = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), mat(0xb5651d));
    jar.scale.set(1, 1.3, 1);
    jar.position.set(-w / 4, h + 0.35, -d / 4);
    g.add(jar);
  }
  return g;
}

/** A reed boat (a long curved bundle of reeds, both ends raised). */
function reedBoat(): THREE.Group {
  const g = new THREE.Group();
  const reed = mat(0xc9b26b);
  const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 3.2, 4, 8), reed);
  hull.rotation.z = Math.PI / 2;
  hull.scale.set(1, 1, 0.8);
  hull.position.y = 0.25;
  g.add(hull);
  for (const s of [-1, 1]) {
    const end = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.2, 6), reed);
    end.position.set(s * 2.1, 0.75, 0);
    end.rotation.z = -s * 0.7;
    g.add(end);
  }
  // ropes binding the bundle
  for (let k = -3; k <= 3; k++) {
    const rope = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.03, 4, 10), mat(0x7a5a34));
    rope.rotation.y = Math.PI / 2;
    rope.position.set(k * 0.5, 0.25, 0);
    g.add(rope);
  }
  return g;
}

/** A donkey (faces +Z). Used far away (a caravan) and in mesoplay.ts (the cart, the market). */
export function donkey(load = false): { root: THREE.Group; legs: THREE.Mesh[]; head: THREE.Group } {
  const root = new THREE.Group();
  const fur = mat(0x8d8478);
  const pale = mat(0xd8d2c8);
  const dark = mat(0x3b3631);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), fur);
  body.scale.set(0.85, 0.8, 1.5);
  body.position.y = 1.05;
  body.castShadow = true;
  root.add(body);
  const head = new THREE.Group();
  head.position.set(0, 1.45, 0.75);
  root.add(head);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.24, 0.6, 6), fur);
  neck.rotation.x = 0.7;
  neck.position.set(0, -0.1, -0.05);
  head.add(neck);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), fur);
  skull.scale.set(0.85, 0.85, 1.6);
  skull.position.set(0, 0.12, 0.25);
  head.add(skull);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), pale);
  muzzle.position.set(0, 0.04, 0.52);
  head.add(muzzle);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.42, 5), fur);
    ear.position.set(s * 0.12, 0.46, 0.1);
    ear.rotation.z = -s * 0.25;
    head.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), dark);
    eye.position.set(s * 0.16, 0.2, 0.36);
    head.add(eye);
  }
  const mane = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.55), dark);
  mane.position.set(0, 0.25, -0.05);
  mane.rotation.x = 0.7;
  head.add(mane);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.6, 5), dark);
  tail.position.set(0, 0.85, -0.78);
  tail.rotation.x = 0.3;
  root.add(tail);
  const legs: THREE.Mesh[] = [];
  for (const [x, z] of [[-0.25, 0.5], [0.25, 0.5], [-0.25, -0.5], [0.25, -0.5]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.85, 6), fur);
    leg.geometry.translate(0, -0.42, 0);
    leg.position.set(x, 0.85, z);
    root.add(leg);
    legs.push(leg);
  }
  if (load) {
    for (const s of [-1, 1]) {
      const bag = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.5, 0.7), mat(0xa8763e));
      bag.position.set(s * 0.52, 1.0, 0);
      root.add(bag);
    }
    const blanket = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 0.8), mat(0xb03a2e));
    blanket.position.set(0, 1.45, 0);
    root.add(blanket);
  }
  return { root, legs, head };
}

export interface MesoWorld extends World {
  /** The water in the canal below the gate (mesoplay.ts fills it when the gate opens). */
  canalWater: THREE.Mesh;
  /** The crops in the fields (mesoplay.ts makes them grow when the water comes). */
  crops: THREE.InstancedMesh;
}

export function createMesoWorld(scene: THREE.Scene, city: City): MesoWorld {
  scene.background = new THREE.Color(city.sky);
  scene.fog = new THREE.Fog(0xf3e2c4, 70, 300);
  scene.add(warmSky());
  const hemi = new THREE.HemisphereLight(0xfff4e0, 0x8a7350, 1.5);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d0, 2.3);
  sun.position.set(40, 70, 30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -(MESO_HALF + 15);
  sc.right = MESO_HALF + 15;
  sc.top = MESO_HALF + 15;
  sc.bottom = -(MESO_HALF + 15);
  sc.near = 1;
  sc.far = 220;
  scene.add(sun);

  const ground = groundMesh();
  ground.name = 'ground';
  scene.add(ground);

  const obstacles: Obstacle[] = [];
  setNoSpawnZones([]);
  setPlayArea(MESO_HALF);
  const e = MESO_HALF;
  obstacles.push({ minX: -e - 20, maxX: -e, minZ: -e - 20, maxZ: e + 20 });
  obstacles.push({ minX: e, maxX: e + 20, minZ: -e - 20, maxZ: e + 20 });
  obstacles.push({ minX: -e - 20, maxX: e + 20, minZ: -e - 20, maxZ: -e });
  obstacles.push({ minX: -e - 20, maxX: e + 20, minZ: e, maxZ: e + 20 });

  // --- the river Euphrates, with ripples and two reed boats drifting
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(MESO_HALF * 2 + 120, RIVER.z1 - RIVER.z0 + 1.6),
    new THREE.MeshStandardMaterial({ color: 0x4f9fb8, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.92 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, -0.04, (RIVER.z0 + RIVER.z1) / 2);
  scene.add(water);
  obstacles.push({ minX: -e - 20, maxX: e + 20, minZ: RIVER.z0 + 0.4, maxZ: RIVER.z1 - 0.4, height: 0.3 });
  addNoSpawnZone({ minX: -e - 20, maxX: e + 20, minZ: RIVER.z0 - 1.5, maxZ: RIVER.z1 + 1 });
  const flow: THREE.Mesh[] = [];
  const wr = rng(5);
  for (let i = 0; i < 26; i++) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(2 + wr() * 3, 0.12), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 }));
    f.rotation.x = -Math.PI / 2;
    f.position.set((wr() * 2 - 1) * MESO_HALF, 0.0, RIVER.z0 + 1 + wr() * (RIVER.z1 - RIVER.z0 - 2));
    scene.add(f);
    flow.push(f);
  }
  const boats: { g: THREE.Group; x: number; z: number; v: number }[] = [];
  for (let i = 0; i < 2; i++) {
    const g = reedBoat();
    scene.add(g);
    boats.push({ g, x: -40 + i * 55, z: RIVER.z0 + 2.5 + i * 3.5, v: 1.1 + i * 0.4 });
  }
  // reeds on the bank
  const reedM = mat(0x7d9a46);
  for (let i = 0; i < 70; i++) {
    const x = (wr() * 2 - 1) * (MESO_HALF + 20);
    if (Math.abs(x - CANAL.x) < 3) continue;
    const z = RIVER.z0 - 0.8 + wr() * 1.2;
    const rd = new THREE.Mesh(new THREE.ConeGeometry(0.08, 1.2 + wr() * 0.8, 4), reedM);
    rd.position.set(x, 0.5, z);
    rd.rotation.z = (wr() - 0.5) * 0.4;
    scene.add(rd);
  }

  // --- the canal (dry bed; mesoplay.ts fills it) and its sluice gate frame
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(CANAL.half * 2, CANAL.z1 - CANAL.z0), mat(0x8a6f4c));
  bed.rotation.x = -Math.PI / 2;
  bed.position.set(CANAL.x, 0.015, (CANAL.z0 + CANAL.z1) / 2);
  bed.receiveShadow = true;
  scene.add(bed);
  const bank = mat(0xb08a5a);
  for (const s of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, CANAL.z1 - CANAL.z0), bank);
    b.position.set(CANAL.x + s * (CANAL.half + 0.2), 0.15, (CANAL.z0 + CANAL.z1) / 2);
    scene.add(b);
  }
  obstacles.push({ minX: CANAL.x - CANAL.half - 0.4, maxX: CANAL.x + CANAL.half + 0.4, minZ: CANAL.z0, maxZ: CANAL.z1, height: 0.3 });
  const canalWater = new THREE.Mesh(
    new THREE.PlaneGeometry(CANAL.half * 2, 1),
    new THREE.MeshStandardMaterial({ color: 0x4f9fb8, roughness: 0.15, transparent: true, opacity: 0.9 }),
  );
  canalWater.rotation.x = -Math.PI / 2;
  canalWater.position.set(CANAL.x, 0.05, CANAL.z1);
  canalWater.scale.y = 0.001;
  scene.add(canalWater);
  // water above the gate (always there, from the river to the gate)
  const upper = new THREE.Mesh(new THREE.PlaneGeometry(CANAL.half * 2, CANAL.z1 - CANAL.gate), canalWater.material);
  upper.rotation.x = -Math.PI / 2;
  upper.position.set(CANAL.x, 0.05, (CANAL.gate + CANAL.z1) / 2);
  scene.add(upper);

  // --- the fields: dark furrows, and the crops (tiny and yellow until the water comes)
  const furrowM = mat(0x8a6a44);
  const furrowL = mat(0x9c7b52);
  let nCrops = 0;
  const cropPos: [number, number][] = [];
  for (const f of FIELDS) {
    const plot = new THREE.Mesh(new THREE.PlaneGeometry(f.x1 - f.x0, f.z1 - f.z0), furrowM);
    plot.rotation.x = -Math.PI / 2;
    plot.position.set((f.x0 + f.x1) / 2, 0.012, (f.z0 + f.z1) / 2);
    plot.receiveShadow = true;
    scene.add(plot);
    for (let z = f.z0 + 0.7; z < f.z1 - 0.3; z += 1.4) {
      const row = new THREE.Mesh(new THREE.BoxGeometry(f.x1 - f.x0 - 0.4, 0.12, 0.5), furrowL);
      row.position.set((f.x0 + f.x1) / 2, 0.06, z);
      scene.add(row);
      for (let x = f.x0 + 0.6; x < f.x1 - 0.4; x += 0.9) {
        cropPos.push([x, z]);
        nCrops++;
      }
    }
    addNoSpawnZone({ minX: f.x0, maxX: f.x1, minZ: f.z0, maxZ: f.z1 });
  }
  const crops = new THREE.InstancedMesh(new THREE.ConeGeometry(0.16, 0.9, 5), mat(0x7fb63a), nCrops);
  const mtx = new THREE.Matrix4();
  cropPos.forEach(([x, z], i) => {
    mtx.makeScale(1, 0.25, 1).setPosition(x, 0.12, z);
    crops.setMatrixAt(i, mtx);
  });
  crops.userData.pos = cropPos;
  crops.castShadow = true;
  scene.add(crops);

  // --- the ziggurat: three stepped tiers of mud brick, a shrine on top, a straight stair up the +X face
  const brick = mat(0xc9a271);
  const brickDark = mat(0xb58e5f);
  const zr = rng(14);
  let y0 = 0;
  ZIG.tiers.forEach((tr, i) => {
    const t = new THREE.Mesh(new THREE.BoxGeometry(tr.half * 2, tr.h, tr.half * 2), i % 2 ? brickDark : brick);
    t.position.set(ZIG.x, y0 + tr.h / 2, ZIG.z);
    t.castShadow = t.receiveShadow = true;
    scene.add(t);
    // buttresses: vertical ribs on each face, the look of real ziggurat walls
    for (let k = -3; k <= 3; k++) {
      if (k === 0) continue;
      for (const [fx, fz, rot] of [[1, 0, 0], [-1, 0, 0], [0, 1, 1], [0, -1, 1]] as const) {
        if (fx === 1 && Math.abs(k) <= 1) continue; // the stairs
        const rib = new THREE.Mesh(new THREE.BoxGeometry(rot ? 0.6 : 0.3, tr.h, rot ? 0.3 : 0.6), brickDark);
        const off = (k / 3.5) * tr.half;
        rib.position.set(ZIG.x + fx * (tr.half + 0.1) + (rot ? off : 0), y0 + tr.h / 2, ZIG.z + fz * (tr.half + 0.1) + (rot ? 0 : off));
        scene.add(rib);
      }
    }
    y0 += tr.h;
  });
  // the shrine on top: white walls, a blue band (glazed bricks), a dark door towards the stairs
  const shrine = new THREE.Mesh(new THREE.BoxGeometry(5, 2.6, 5), mat(0xf3ead8));
  shrine.position.set(ZIG.x, ZIG.top + 1.3, ZIG.z);
  shrine.castShadow = true;
  scene.add(shrine);
  const band = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.45, 5.1), mat(0x2f6fb3));
  band.position.set(ZIG.x, ZIG.top + 2.35, ZIG.z);
  scene.add(band);
  const sdoor = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.8), mat(0x3b2a1c));
  sdoor.rotation.y = Math.PI / 2;
  sdoor.position.set(ZIG.x + 2.51, ZIG.top + 0.9, ZIG.z);
  scene.add(sdoor);
  // the stairs: a straight flight from the ground to the top tier
  const x0 = ZIG.stairFoot;
  const x1 = ZIG_TOP.x;
  const N = 22;
  const stairs: THREE.Vector3[] = [];
  for (let i = 0; i < N; i++) {
    const u = (i + 1) / N;
    const sx = x0 + (x1 - x0) * (i + 0.5) / N;
    const top = u * ZIG.top;
    const step = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(x1 - x0) / N + 0.02, top, 3.2), i % 2 ? brick : brickDark);
    step.position.set(sx, top / 2, ZIG.z);
    step.receiveShadow = true;
    scene.add(step);
    if (i % 4 === 3) stairs.push(new THREE.Vector3(sx, top, ZIG.z));
  }
  for (const s of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(x1 - x0, ZIG.top), 0.5, 0.35), brickDark);
    wall.position.set((x0 + x1) / 2, ZIG.top / 2 + 0.35, ZIG.z + s * 1.75);
    wall.rotation.z = Math.atan2(ZIG.top, x0 - x1);
    scene.add(wall);
  }
  const zh = ZIG.tiers[0].half;
  obstacles.push({ minX: ZIG.x - zh, maxX: ZIG.x + zh, minZ: ZIG.z - zh, maxZ: ZIG.z + zh });
  obstacles.push({ minX: ZIG.x + zh - 0.1, maxX: x0 + 0.2, minZ: ZIG.z - 1.95, maxZ: ZIG.z + 1.95 });
  addNoSpawnZone({ minX: ZIG.x - zh - 2, maxX: x0 + 3, minZ: ZIG.z - zh - 2, maxZ: ZIG.z + zh + 2 });
  void zr;

  // --- the town: mud-brick houses along lanes, date palms
  const r = rng(41);
  const placed: { x: number; z: number; w: number; d: number }[] = [];
  for (let i = 0, n = 0; i < 900 && n < 24; i++) {
    const x = (r() * 2 - 1) * (MESO_HALF - 8);
    const z = -MESO_HALF + 8 + r() * (RIVER.z0 - 14 + MESO_HALF - 8);
    const w = 4 + Math.floor(r() * 3) * 1.2;
    const d = 4 + Math.floor(r() * 2) * 1.2;
    if (!clearOf(x, z, Math.max(w, d) / 2 + 1.5)) continue;
    if (placed.some((p) => Math.abs(p.x - x) < (p.w + w) / 2 + 3 && Math.abs(p.z - z) < (p.d + d) / 2 + 3)) continue;
    const h = 2.8 + r() * 1.6;
    const g = house(w, d, h, i + 3);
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
  for (let i = 0, n = 0; i < 900 && n < 34; i++) {
    // more palms near the river and the canal (the green land)
    const nearRiver = r() < 0.55;
    const x = (r() * 2 - 1) * (MESO_HALF + (nearRiver ? 30 : 25));
    const z = nearRiver ? RIVER.z0 - 6 - r() * 10 : (r() * 2 - 1) * (MESO_HALF + 25);
    if (Math.max(Math.abs(x), Math.abs(z)) < MESO_HALF) {
      if (!clearOf(x, z, 1.2)) continue;
      if (placed.some((p) => Math.abs(p.x - x) < p.w / 2 + 2 && Math.abs(p.z - z) < p.d / 2 + 2)) continue;
      obstacles.push({ minX: x - 0.35, maxX: x + 0.35, minZ: z - 0.35, maxZ: z + 0.35 });
    }
    const p = datePalm(6 + r() * 4, i + 11);
    p.position.set(x, 0, z);
    scene.add(p);
    n++;
  }

  // --- far away: a caravan of donkeys along the dunes
  const caravan: { root: THREE.Group; legs: THREE.Mesh[]; ph: number }[] = [];
  for (let i = 0; i < 5; i++) {
    const d = donkey(true);
    scene.add(d.root);
    caravan.push({ ...d, ph: i * 3.2 });
  }

  let t = 0;
  const update = (dt: number): void => {
    t += dt;
    for (const f of flow) {
      f.position.x += dt * 1.4;
      if (f.position.x > MESO_HALF + 50) f.position.x = -MESO_HALF - 50;
    }
    for (const b of boats) {
      b.x += b.v * dt;
      if (b.x > MESO_HALF + 60) b.x = -MESO_HALF - 60;
      b.g.position.set(b.x, Math.sin(t * 1.5 + b.z) * 0.05, b.z);
      b.g.rotation.x = Math.sin(t * 1.2 + b.x) * 0.03;
    }
    for (const c of caravan) {
      const u = ((t * 1.1 + c.ph) % 240) - 120;
      c.root.position.set(u, 0, -MESO_HALF - 22);
      c.root.rotation.y = Math.PI / 2;
      c.legs.forEach((l, k) => (l.rotation.x = Math.sin(t * 5 + c.ph + (k % 2) * Math.PI) * 0.35));
    }
  };

  return {
    ground,
    hemi,
    sun,
    obstacles,
    interactables: [],
    buildings: new Set(),
    clearArea() {},
    update,
    canalWater,
    crops,
  };
}
