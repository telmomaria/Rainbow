import * as THREE from 'three';
import type { City } from './cities';
import { mat, rng } from './dino-models';
import { rockFace } from './rockface';
import { addNoSpawnZone, setNoSpawnZones, setPlayArea } from './spawn';
import { SPAWN, type Obstacle, type World } from './world';

/**
 * Season 2, level 2 — Homens das cavernas (Paleolítico, docs/season2.md): a cold valley with snow patches and pines,
 * a river along one side, a big rock shelter (the painted cave) and the family's camp in front of a rock cliff with their caves (a fire at each door). Mammoths and
 * reindeer walk slowly beyond the hills. This file builds the scenery and animates it; caveplay.ts adds everything
 * she plays with (fire, painting, fishing, drum, berries, the family…).
 *
 * Layout (she arrives at SPAWN (7, 7) facing +X, the time machine right behind her):
 *   camp E (+X −Z) · cave W/NW (−X −Z, open towards +X) · bear den SW · river along +Z · berry bushes all round.
 */

export const CAVE_HALF = 60;
export const CAVE_MACHINE = { x: SPAWN.x - 8, z: SPAWN.z } as const;
/** The family's camp: the hearth in the middle. */
export const CAMP = { x: 30, z: -10 } as const;
/** The family's homes: caves in a rock cliff behind the camp (front face at x, mouths at `doors` z, open towards −X), a fire at each door. */
export const CLIFF = { x: 46, z0: -28, z1: 8, doors: [-20, -10, 0] } as const;
/** Rock shelter: back wall at x = CAVE.back (painted on its inner face, towards +X), open on the +X side. */
export const CAVE = { back: -44, front: -30, z0: -40, z1: -22, roof: 6.2 } as const;
/** River: a band along +Z (she can't go in; the fishing rocks are on its bank). */
export const RIVER = { z0: 41, z1: 50 } as const;
export const FISHING = { x: 18, z: 38.6 } as const;
/** The grandmother sewing furs (the bone needle treasure lies by her), far from the camp's flint (Telmo 2026-12-12). */
export const SEW = { x: -4, z: 30 } as const;
/** The cave bear asleep at the mouth of its den (SW, facing +X) and the mammoth tusk by its nose (a treasure). */
export const BEAR = { x: -41, z: 24 } as const;
export const TUSK = { x: -33.5, z: 27 } as const;
export const BERRY_BUSHES = [
  { x: -8, z: -24 },
  { x: 8, z: 28 },
  { x: -22, z: 16 },
  { x: 46, z: 22 },
  { x: -48, z: 4 },
  { x: 4, z: -46 },
  { x: 48, z: -40 },
] as const;

const KEEP_CLEAR: { x: number; z: number; r: number }[] = [
  { x: SPAWN.x, z: SPAWN.z, r: 9 },
  { x: CAVE_MACHINE.x, z: CAVE_MACHINE.z, r: 5 },
  { x: CAMP.x, z: CAMP.z, r: 15 },
  ...[-28, -19, -10, -1, 8].map((z) => ({ x: CLIFF.x + 3, z, r: 7 })),
  { x: (CAVE.back + CAVE.front) / 2, z: (CAVE.z0 + CAVE.z1) / 2, r: 16 },
  // the hill of rock round the shelter (rockface.ts)
  { x: CAVE.back - 2, z: (CAVE.z0 + CAVE.z1) / 2 - 13, r: 11 },
  { x: CAVE.back - 2, z: (CAVE.z0 + CAVE.z1) / 2 + 13, r: 11 },
  { x: FISHING.x, z: FISHING.z, r: 6 },
  { x: SEW.x, z: SEW.z, r: 6 },
  { x: 16, z: -21, r: 5 }, // the woodcutter's path to the camp
  { x: BEAR.x - 2, z: BEAR.z, r: 10 },
  { x: TUSK.x, z: TUSK.z, r: 5 },
  ...BERRY_BUSHES.map((b) => ({ x: b.x, z: b.z, r: 3.5 })),
];
const clearOf = (x: number, z: number, extra = 0) => KEEP_CLEAR.every((c) => Math.hypot(x - c.x, z - c.z) > c.r + extra) && (z < RIVER.z0 - 2 || z > RIVER.z1 + 2);

function groundMesh(): THREE.Mesh {
  const g = new THREE.PlaneGeometry(520, 520, 130, 130);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const colors: number[] = [];
  const c = new THREE.Color();
  const r = rng(17);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const edge = Math.max(Math.abs(x), Math.abs(z));
    let y = 0;
    if (edge > CAVE_HALF + 4) {
      const k = Math.min(1, (edge - CAVE_HALF - 4) / 70);
      const a = Math.atan2(z, x);
      y = k * k * (16 + 7 * Math.sin(a * 4) + 4 * Math.sin(a * 9 + 2));
    }
    // the river bed (the water sits at −0.04)
    if (z > RIVER.z0 - 1.5 && z < RIVER.z1 + 1.5 && Math.abs(x) < CAVE_HALF + 40) {
      const m = Math.min(z - (RIVER.z0 - 1.5), RIVER.z1 + 1.5 - z) / 1.5;
      y -= 0.7 * Math.min(1, m);
    }
    pos.setY(i, y);
    const g0 = 0.88 + r() * 0.24;
    // cold grass, whiter as the hills rise, with snow patches
    const snow = Math.sin(x * 0.11 + 1.3) * Math.sin(z * 0.13 + 0.4) > 0.55 || y > 9;
    if (snow) c.setRGB(0.93, 0.95, 0.98);
    else if (z > RIVER.z0 - 2.6 && z < RIVER.z1 + 2.6) c.setRGB(0.62 * g0, 0.6 * g0, 0.55 * g0); // pebbles on the banks
    else c.setRGB(0.48 * g0, 0.6 * g0, 0.42 * g0).lerp(new THREE.Color(0.9, 0.93, 0.97), Math.min(1, y / 16));
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
  m.receiveShadow = true;
  return m;
}

function coldSky(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(340, 32, 16);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vP;
      void main(){
        float h = clamp(vP.y, -0.2, 1.0);
        vec3 horizon = vec3(0.86, 0.9, 0.95);
        vec3 top = vec3(0.55, 0.7, 0.88);
        gl_FragColor = vec4(mix(horizon, top, smoothstep(0.02, 0.7, h)), 1.0);
      }`,
  });
  return new THREE.Mesh(geo, m);
}

/** A snowy pine (three cones, white tips). */
function pine(h: number): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, h * 0.3, 6), mat(0x6b4f35));
  trunk.position.y = h * 0.15;
  g.add(trunk);
  const green = mat(0x2f6b4a);
  const white = mat(0xf1f5f9);
  for (let i = 0; i < 3; i++) {
    const r = h * (0.32 - i * 0.07);
    const ch = h * 0.38;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, ch, 8), green);
    cone.position.y = h * 0.3 + i * h * 0.2 + ch / 2;
    cone.castShadow = true;
    g.add(cone);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.55, ch * 0.4, 8), white);
    cap.position.y = cone.position.y + ch * 0.32;
    g.add(cap);
  }
  return g;
}

/** Woolly mammoth (friendly, far away). Faces +Z. */
export function mammoth(): { root: THREE.Group; trunk: THREE.Group; legs: THREE.Mesh[] } {
  const root = new THREE.Group();
  const fur = mat(0x7a4a2a);
  const dark = mat(0x5c3a22);
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), fur);
  body.scale.set(1.7, 1.6, 2.2);
  body.position.y = 3;
  body.castShadow = true;
  root.add(body);
  const hump = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), dark);
  hump.scale.set(1.2, 1, 1.1);
  hump.position.set(0, 4.2, 0.9);
  root.add(hump);
  const head = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), fur);
  head.position.set(0, 3.8, 2.3);
  root.add(head);
  const legs: THREE.Mesh[] = [];
  for (const [x, z] of [[-0.9, 1.2], [0.9, 1.2], [-0.9, -1.2], [0.9, -1.2]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 2.2, 8), dark);
    leg.position.set(x, 1.1, z);
    root.add(leg);
    legs.push(leg);
  }
  const trunk = new THREE.Group();
  trunk.position.set(0, 3.4, 3.1);
  root.add(trunk);
  for (let i = 0; i < 5; i++) {
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.28 - i * 0.04, 0.3 - i * 0.04, 0.6, 8), dark);
    seg.position.set(0, -0.3 - i * 0.5, 0.1 * i);
    trunk.add(seg);
  }
  const ivory = mat(0xfff8e7);
  for (const s of [-1, 1]) {
    const tusk = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.09, 6, 12, Math.PI * 0.9), ivory);
    tusk.position.set(s * 0.45, 2.8, 3.2);
    tusk.rotation.set(0, Math.PI / 2, Math.PI * 0.55);
    root.add(tusk);
  }
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 4), mat(0x111111));
    eye.position.set(s * 0.6, 4.1, 3.05);
    root.add(eye);
  }
  return { root, trunk, legs };
}

/** Reindeer (small, far away). Faces +Z. */
function reindeer(): { root: THREE.Group; legs: THREE.Mesh[] } {
  const root = new THREE.Group();
  const fur = mat(0x9a7a5a);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 8), fur);
  body.scale.set(0.9, 0.8, 1.6);
  body.position.y = 1.4;
  root.add(body);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 0.9, 6), fur);
  neck.position.set(0, 1.9, 0.8);
  neck.rotation.x = 0.6;
  root.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6), fur);
  head.scale.set(0.8, 0.8, 1.4);
  head.position.set(0, 2.3, 1.15);
  root.add(head);
  const antler = mat(0xe8dcc0);
  for (const s of [-1, 1]) {
    const a = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.8, 5), antler);
    a.position.set(s * 0.25, 2.75, 1.0);
    a.rotation.z = -s * 0.5;
    root.add(a);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.45, 5), antler);
    b.position.set(s * 0.42, 2.95, 1.15);
    b.rotation.x = -0.7;
    root.add(b);
  }
  const legs: THREE.Mesh[] = [];
  for (const [x, z] of [[-0.3, 0.6], [0.3, 0.6], [-0.3, -0.6], [0.3, -0.6]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 1.1, 5), fur);
    leg.position.set(x, 0.55, z);
    root.add(leg);
    legs.push(leg);
  }
  return { root, legs };
}

export interface CaveWorld extends World {
  /** The painted wall: its inner face (x, the z span) — caveplay.ts paints on it. */
  wallX: number;
}

export function createCaveWorld(scene: THREE.Scene, city: City): CaveWorld {
  scene.background = new THREE.Color(city.sky);
  scene.fog = new THREE.Fog(0xdde6ef, 60, 280);
  scene.add(coldSky());
  const hemi = new THREE.HemisphereLight(0xeef4ff, 0x6a7a66, 1.45);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff6e8, 2.0);
  sun.position.set(45, 60, 35);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -(CAVE_HALF + 15);
  sc.right = CAVE_HALF + 15;
  sc.top = CAVE_HALF + 15;
  sc.bottom = -(CAVE_HALF + 15);
  sc.near = 1;
  sc.far = 220;
  scene.add(sun);

  const ground = groundMesh();
  ground.name = 'ground';
  scene.add(ground);

  const obstacles: Obstacle[] = [];
  setNoSpawnZones([]);
  setPlayArea(CAVE_HALF);
  const e = CAVE_HALF;
  obstacles.push({ minX: -e - 20, maxX: -e, minZ: -e - 20, maxZ: e + 20 });
  obstacles.push({ minX: e, maxX: e + 20, minZ: -e - 20, maxZ: e + 20 });
  obstacles.push({ minX: -e - 20, maxX: e + 20, minZ: -e - 20, maxZ: -e });
  obstacles.push({ minX: -e - 20, maxX: e + 20, minZ: e, maxZ: e + 20 });

  // --- the river (flows along X), with little moving ripples
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(CAVE_HALF * 2 + 80, RIVER.z1 - RIVER.z0 + 1.6),
    new THREE.MeshStandardMaterial({ color: 0x5fa8d3, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.92 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, -0.04, (RIVER.z0 + RIVER.z1) / 2);
  scene.add(water);
  obstacles.push({ minX: -e - 20, maxX: e + 20, minZ: RIVER.z0 + 0.4, maxZ: RIVER.z1 - 0.4, height: 0.3 });
  addNoSpawnZone({ minX: -e - 20, maxX: e + 20, minZ: RIVER.z0 - 1, maxZ: RIVER.z1 + 1 });
  const flow: THREE.Mesh[] = [];
  const wr = rng(5);
  for (let i = 0; i < 26; i++) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(2 + wr() * 3, 0.12), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 }));
    f.rotation.x = -Math.PI / 2;
    f.position.set((wr() * 2 - 1) * CAVE_HALF, 0.0, RIVER.z0 + 1 + wr() * (RIVER.z1 - RIVER.z0 - 2));
    scene.add(f);
    flow.push(f);
  }

  // --- the rock shelter: a big hollow dug into a hill of rock, open towards +X (rockface.ts; no boxes — Telmo 2026-12-12)
  const cz = (CAVE.z0 + CAVE.z1) / 2;
  const depth = CAVE.front - CAVE.back;
  const width = CAVE.z1 - CAVE.z0;
  const shelter = rockFace({
    x: CAVE.front,
    facing: 1,
    z0: cz - 21,
    z1: cz + 21,
    height: (z) => 10.5 + Math.sin(z * 0.27) * 1.1 + Math.sin(z * 0.7 + 2) * 0.5,
    capDepth: depth + 10,
    // flat-ish back for the painted wall (≈14 × 4 m), vaulted ceiling, sloping rough sides
    niches: [{ z: cz, hw: 13, h: 9.5, depth: depth + 0.1, flat: 0.64, p: 3 }],
    seed: 3,
  });
  scene.add(shelter.mesh);
  obstacles.push(...shelter.obstacles);
  const rock = mat(0x8d8174);
  const rockDark = mat(0x766b5f);
  const rr = rng(9);
  // a few fallen boulders at the foot of the hill (not in the mouth)
  for (const zEdge of [cz - 15.5, cz + 15.5, cz - 18.5, cz + 18.5]) {
    const sz = 1.3 + rr() * 1.2;
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(sz, 0), rr() > 0.5 ? rock : rockDark);
    b.position.set(CAVE.front + 0.8 + rr() * 1.5, sz * 0.55, zEdge);
    b.rotation.set(rr() * 3, rr() * 3, 0);
    b.castShadow = true;
    scene.add(b);
    obstacles.push({ minX: b.position.x - sz * 0.8, maxX: b.position.x + sz * 0.8, minZ: zEdge - sz * 0.8, maxZ: zEdge + sz * 0.8 });
  }
  // the floor inside is darker, and a warm glow (oil lamps) so the paintings show
  const floor = new THREE.Mesh(new THREE.CircleGeometry(0.5, 24), mat(0x7d705f));
  floor.scale.set(depth * 1.1, width * 1.05, 1);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(CAVE.back + depth / 2, 0.02, cz);
  floor.receiveShadow = true;
  scene.add(floor);
  const glow = new THREE.PointLight(0xffb36b, 18, 16, 1.6);
  glow.position.set(CAVE.back + 4, 3, cz);
  scene.add(glow);
  addNoSpawnZone({ minX: CAVE.front - depth - 12, maxX: CAVE.front + 3, minZ: cz - 22, maxZ: cz + 22 });

  // --- pines, rocks, a mammoth skull or two
  const r = rng(33);
  for (let i = 0, n = 0; i < 500 && n < 55; i++) {
    const x = (r() * 2 - 1) * (CAVE_HALF + 25);
    const z = (r() * 2 - 1) * (CAVE_HALF + 25);
    if (!clearOf(x, z, 2)) continue;
    const p = pine(5 + r() * 6);
    p.position.set(x, 0, z);
    scene.add(p);
    if (Math.max(Math.abs(x), Math.abs(z)) < CAVE_HALF) obstacles.push({ minX: x - 0.4, maxX: x + 0.4, minZ: z - 0.4, maxZ: z + 0.4 });
    n++;
  }
  for (let i = 0, n = 0; i < 200 && n < 18; i++) {
    const x = (r() * 2 - 1) * (CAVE_HALF - 4);
    const z = (r() * 2 - 1) * (CAVE_HALF - 4);
    if (!clearOf(x, z, 1)) continue;
    const s = 0.4 + r() * 1.1;
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), mat(0x9aa0a6));
    b.position.set(x, s * 0.35, z);
    b.rotation.set(r(), r(), r());
    b.castShadow = true;
    scene.add(b);
    if (s > 0.8) obstacles.push({ minX: x - s * 0.8, maxX: x + s * 0.8, minZ: z - s * 0.8, maxZ: z + s * 0.8, height: s });
    n++;
  }

  // --- a herd far away: mammoths beyond the hills behind the cave, reindeer beyond the camp
  const herd: { root: THREE.Group; legs: THREE.Mesh[]; trunk?: THREE.Group; x0: number; z: number; speed: number; span: number; ph: number }[] = [];
  for (let i = 0; i < 4; i++) {
    const m = mammoth();
    m.root.scale.setScalar(i === 3 ? 0.6 : 1); // a baby
    scene.add(m.root);
    herd.push({ ...m, x0: -60 + i * 9, z: -88 - (i % 2) * 6, speed: 0.6, span: 120, ph: i * 7 });
  }
  for (let i = 0; i < 6; i++) {
    const d = reindeer();
    scene.add(d.root);
    herd.push({ ...d, x0: 72 + (i % 2) * 6, z: -40 + i * 7, speed: 0.9, span: 80, ph: i * 5 });
  }

  // --- light snow falling all the time (a few hundred flakes around the camera)
  const N = 500;
  const flakes = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    flakes[i * 3] = (Math.random() * 2 - 1) * 40;
    flakes[i * 3 + 1] = Math.random() * 25;
    flakes[i * 3 + 2] = (Math.random() * 2 - 1) * 40;
  }
  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.BufferAttribute(flakes, 3));
  // round soft flakes (plain points are squares, big ones when they fall right by the camera)
  const dot = document.createElement('canvas');
  dot.width = dot.height = 32;
  const dg = dot.getContext('2d')!;
  const grd = dg.createRadialGradient(16, 16, 0, 16, 16, 16);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  dg.fillStyle = grd;
  dg.fillRect(0, 0, 32, 32);
  const snow = new THREE.Points(
    fg,
    new THREE.PointsMaterial({ color: 0xffffff, size: 0.09, map: new THREE.CanvasTexture(dot), transparent: true, opacity: 0.9, depthWrite: false }),
  );
  snow.frustumCulled = false;
  scene.add(snow);

  let t = 0;
  const update = (dt: number): void => {
    t += dt;
    for (const f of flow) {
      f.position.x += dt * 1.6;
      if (f.position.x > CAVE_HALF + 30) f.position.x = -CAVE_HALF - 30;
    }
    for (const h of herd) {
      // walk slowly along, then back (turning round at each end)
      const u = ((t * h.speed + h.ph) % (h.span * 2)) / h.span;
      const fwd = u < 1;
      const along = fwd ? u : 2 - u;
      if (h.trunk) {
        h.root.position.set(h.x0 + along * h.span - h.span / 2, 0, h.z);
        h.root.rotation.y = fwd ? Math.PI / 2 : -Math.PI / 2;
        h.trunk.rotation.x = Math.sin(t * 1.2 + h.ph) * 0.2;
      } else {
        h.root.position.set(h.x0, 0, h.z + along * h.span * 0.4 - h.span * 0.2);
        h.root.rotation.y = fwd ? 0 : Math.PI;
      }
      h.legs.forEach((l, k) => (l.rotation.x = Math.sin(t * 3 + h.ph + (k % 2) * Math.PI) * 0.3));
    }
    const pa = fg.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < N; i++) {
      let y = pa.getY(i) - dt * 1.4;
      if (y < 0) y += 25;
      pa.setY(i, y);
      pa.setX(i, pa.getX(i) + Math.sin(t + i) * dt * 0.3);
    }
    pa.needsUpdate = true;
  };

  const world: CaveWorld = {
    ground,
    hemi,
    sun,
    obstacles,
    interactables: [],
    buildings: new Set(),
    clearArea() {},
    update,
    wallX: CAVE.back + 0.25,
    // the bank slopes into the river: her feet follow it and sink ~18 cm under the water (Telmo 2026-12-12: "parece que
    // está no ar"); everywhere else the ground is flat (y = 0)
    heightAt(x: number, z: number) {
      if (Math.abs(x) > CAVE_HALF + 40) return 0;
      const bed = (m: number) => Math.max(-0.7 * Math.min(1, m), -0.22);
      if (z > RIVER.z0 - 1.5 && z < RIVER.z0 + 3) return bed((z - (RIVER.z0 - 1.5)) / 1.5);
      if (z < RIVER.z1 + 1.5 && z > RIVER.z1 - 3) return bed((RIVER.z1 + 1.5 - z) / 1.5);
      return 0;
    },
  };
  // the snow follows the camera (main.ts moves the camera; the flakes are positioned around the scene's camera parent)
  snow.onBeforeRender = (_r, _s, cam) => {
    snow.position.set(Math.round(cam.position.x / 10) * 10, 0, Math.round(cam.position.z / 10) * 10);
  };
  return world;
}
