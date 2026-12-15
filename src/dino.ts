import * as THREE from 'three';
import type { City } from './cities';
import { brachio, fern, mat, palm, rng, sky } from './dino-models';
import { rockFace } from './rockface';
import { addNoSpawnZone, setNoSpawnZones, setPlayArea } from './spawn';
import { SPAWN, type Obstacle, type World } from './world';

/**
 * Season 2, level 1 — Dinossauros (docs/season2.md): a warm valley more than 66 million years ago. No city grid, no
 * people. This file builds the scenery (ground, sky, lake with two brachiosaurs, palms, ferns, rocks, a smoking
 * volcano far away, the cliff with the waterfall) and animates it; dinoplay.ts adds everything she plays with.
 *
 * Layout (she arrives at SPAWN (7, 7) facing +X, the time machine right behind her):
 *   lake NW (−X −Z) · nest NE (+X −Z) · triceratops meadow E · fossil valley SE (+X +Z) · waterfall SW corner (−X +Z)
 *   · geyser N · sleeping tyrannosaurus W · the volcano far beyond the lake (−Z).
 */

/** She walks inside ±DINO_HALF m (the hills rise beyond). 60 → 90 on 2026-12-15 (Telmo: "os níveis são curtos demais
 *  em área"): the valley is 1.5× wider and every place below is 1.5× further from the middle (sizes unchanged). */
export const DINO_HALF = 90;
/** How much further apart the places are than in the first (60 m) valley. */
const SPREAD = 1.5;
const at = (x: number, z: number) => ({ x: x * SPREAD, z: z * SPREAD });
/** The time machine she came in (right behind her arrival spot). */
export const MACHINE = { x: SPAWN.x - 8, z: SPAWN.z } as const;
export const LAKE = { ...at(-26, -24), r: 11 } as const;
export const NEST = at(27, -30);
/** Triceratops meadow: the ride walks a ring of this radius round its centre. */
export const MEADOW = { ...at(31, 6), r: 8 } as const;
export const FOSSILS = { ...at(30, 36), r: 11 } as const;
/** Waterfall pool (the cliff stands behind it, in the −X +Z corner). */
export const FALLS = { ...at(-40, 40), r: 4.2 } as const;
export const GEYSER = at(2, -40);
/** The fruit bush (fruit for the triceratops): on the far side of the valley from its meadow (Telmo 2026-12-13: "têm que estar em lados opostos"). */
export const FRUIT_BUSH = at(-20, 4);
/** The sleeping tyrannosaurus (west, lying along Z with its head to +Z: seen side-on from the valley) and the tooth by its nose (a treasure). */
export const REX = at(-45, 2);
export const REX_TOOTH = { x: REX.x + 4.5, z: REX.z + 10.5 } as const;
/** Giant footprints: from right in front of her arrival (ahead-left) to the waterfall, ending at the stone slab (an artefact). */
export const TRAIL = [at(14, 13), at(2, 24), at(-10, 26), at(-22, 31), at(-31, 31)] as const;
/** Three eggs that rolled away from the nest. */
export const LOST_EGGS = [at(-24, -50), at(8, -52), at(-14, 50)] as const;

/** Places nothing decorative may cover (ferns, palms, rocks): she plays there. */
const KEEP_CLEAR: { x: number; z: number; r: number }[] = [
  { x: SPAWN.x, z: SPAWN.z, r: 9 },
  { x: MACHINE.x, z: MACHINE.z, r: 5 },
  { x: LAKE.x, z: LAKE.z, r: LAKE.r + 4 },
  { x: NEST.x, z: NEST.z, r: 8 },
  { x: MEADOW.x, z: MEADOW.z, r: MEADOW.r + 4 },
  { x: FOSSILS.x, z: FOSSILS.z, r: FOSSILS.r + 2 },
  { x: FALLS.x, z: FALLS.z, r: 9 },
  { x: GEYSER.x, z: GEYSER.z, r: 6 },
  { x: FRUIT_BUSH.x, z: FRUIT_BUSH.z, r: 4 },
  { x: REX.x, z: REX.z - 2, r: 13 },
  { x: REX_TOOTH.x, z: REX_TOOTH.z, r: 5 },
  ...TRAIL.map((p) => ({ x: p.x, z: p.z, r: 3.5 })),
  ...LOST_EGGS.map((p) => ({ x: p.x, z: p.z, r: 3 })),
];
/** Distance from (x, z) to the footprint trail (the whole path, not only its corners). */
function trailDist(x: number, z: number): number {
  let best = Infinity;
  for (let k = 0; k < TRAIL.length - 1; k++) {
    const a = TRAIL[k];
    const b = TRAIL[k + 1];
    const vx = b.x - a.x;
    const vz = b.z - a.z;
    const u = Math.max(0, Math.min(1, ((x - a.x) * vx + (z - a.z) * vz) / (vx * vx + vz * vz)));
    best = Math.min(best, Math.hypot(x - (a.x + vx * u), z - (a.z + vz * u)));
  }
  return best;
}
// nothing decorative on the footprint trail either (2026-12-08: ferns between its corners hid the prints)
const clearOf = (x: number, z: number, extra = 0) =>
  KEEP_CLEAR.every((c) => Math.hypot(x - c.x, z - c.z) > c.r + extra) && trailDist(x, z) > 3.5 + extra;

/** The cliff (behind the waterfall pool), as an obstacle box. */
const CLIFF = { minX: -DINO_HALF - 10, maxX: -45 * SPREAD, minZ: 30 * SPREAD, maxZ: 52 * SPREAD };

/** A round thing as a few boxes (so she can walk close to the curved edge, not only to a big square). */
export function circleBoxes(x: number, z: number, r: number, height?: number, n = 5): Obstacle[] {
  const out: Obstacle[] = [];
  for (let i = 0; i < n; i++) {
    const z0 = -r + (2 * r * i) / n;
    const z1 = -r + (2 * r * (i + 1)) / n;
    const zm = (z0 + z1) / 2; // slab middle: the box is as wide as the circle there
    const hw = Math.sqrt(Math.max(0, r * r - zm * zm));
    out.push({ minX: x - hw, maxX: x + hw, minZ: z + z0, maxZ: z + z1, ...(height !== undefined ? { height } : {}) });
  }
  return out;
}

function groundMesh(): THREE.Mesh {
  const g = new THREE.PlaneGeometry(520, 520, 130, 130);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const colors: number[] = [];
  const c = new THREE.Color();
  const r = rng(7);
  const sand = new THREE.Color(0.86, 0.76, 0.52);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const edge = Math.max(Math.abs(x), Math.abs(z));
    let y = 0;
    if (edge > DINO_HALF + 4) {
      const k = Math.min(1, (edge - DINO_HALF - 4) / 70);
      const a = Math.atan2(z, x);
      y = k * k * (14 + 6 * Math.sin(a * 5) + 4 * Math.sin(a * 11 + 1));
    }
    const dl = Math.hypot(x - LAKE.x, z - LAKE.z);
    // dips under the water (the water sits at −0.04: the ground must stay below it right to the shore)
    if (dl < LAKE.r + 2.5) y -= 0.8 * (1 - dl / (LAKE.r + 2.5));
    const dp = Math.hypot(x - FALLS.x, z - FALLS.z);
    if (dp < FALLS.r + 1.5) y -= 0.6 * (1 - dp / (FALLS.r + 1.5));
    pos.setY(i, y);
    const g0 = 0.85 + r() * 0.3;
    const df = Math.hypot(x - FOSSILS.x, z - FOSSILS.z);
    if (dl < LAKE.r + 2.2 || dp < FALLS.r + 1.8) c.copy(sand);
    else if (df < FOSSILS.r) c.setRGB(0.8 * g0, 0.68 * g0, 0.48 * g0).lerp(new THREE.Color(0.42, 0.64, 0.26), Math.max(0, (df - FOSSILS.r + 3) / 3));
    else c.setRGB(0.36 * g0, 0.66 * g0, 0.24 * g0).lerp(new THREE.Color(0.55, 0.6, 0.3), Math.min(1, y / 22));
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
  m.receiveShadow = true;
  return m;
}

function smokeTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
}

/** Falling water: a strip of white/blue stripes scrolling down (no texture file). */
function waterfallTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 128;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#8fd3ff';
  g.fillRect(0, 0, 64, 128);
  const r = rng(9);
  for (let i = 0; i < 70; i++) {
    g.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.5})`;
    g.fillRect(r() * 64, r() * 128, 2 + r() * 4, 10 + r() * 30);
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** What dinoplay.ts needs from the scenery (ferns to rustle, the brachiosaurs to feed, the waterfall's mist). */
export interface DinoWorld extends World {
  ferns: THREE.Group[];
  brachios: { root: THREE.Group; head: THREE.Group }[];
}

export function createDinoWorld(scene: THREE.Scene, city: City): DinoWorld {
  scene.background = new THREE.Color(city.sky);
  scene.fog = new THREE.Fog(0xffd2a0, 70, 300);
  scene.add(sky());

  const hemi = new THREE.HemisphereLight(0xfff0d8, 0x5a7a3a, 1.4);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe2b0, 2.4);
  sun.position.set(40, 70, 30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -(DINO_HALF + 15);
  sc.right = DINO_HALF + 15;
  sc.top = DINO_HALF + 15;
  sc.bottom = -(DINO_HALF + 15);
  sc.near = 1;
  sc.far = 220;
  scene.add(sun);

  const ground = groundMesh();
  ground.name = 'ground';
  scene.add(ground);

  const obstacles: Obstacle[] = [];
  setNoSpawnZones([]); // the last city's venues are gone; the lake, the pool, the nest… are added below / in dinoplay.ts
  const e = DINO_HALF;
  setPlayArea(DINO_HALF); // coins / creatures stay inside (spawn.ts inPlayArea keeps ≥3 m from the border)
  obstacles.push({ minX: -e - 20, maxX: -e, minZ: -e - 20, maxZ: e + 20 });
  obstacles.push({ minX: e, maxX: e + 20, minZ: -e - 20, maxZ: e + 20 });
  obstacles.push({ minX: -e - 20, maxX: e + 20, minZ: -e - 20, maxZ: -e });
  obstacles.push({ minX: -e - 20, maxX: e + 20, minZ: e, maxZ: e + 20 });

  // --- the lake (she can't walk in; the brachiosaurs drink on the shore)
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(LAKE.r, 40),
    new THREE.MeshStandardMaterial({ color: 0x3aa6d8, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.92 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(LAKE.x, -0.04, LAKE.z);
  scene.add(water);
  obstacles.push(...circleBoxes(LAKE.x, LAKE.z, LAKE.r - 0.4, 0.3));
  addNoSpawnZone({ minX: LAKE.x - LAKE.r - 1, maxX: LAKE.x + LAKE.r + 1, minZ: LAKE.z - LAKE.r - 1, maxZ: LAKE.z + LAKE.r + 1 });
  const ripples: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const rip = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.0, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }));
    rip.rotation.x = -Math.PI / 2;
    scene.add(rip);
    ripples.push(rip);
  }

  // --- two brachiosaurs drinking (west and north shores), seen side-on from the valley
  const brachios = [Math.PI, -Math.PI / 2 - 0.3].map((a) => {
    const b = brachio();
    b.root.position.set(LAKE.x + Math.cos(a) * (LAKE.r + 4), 0, LAKE.z + Math.sin(a) * (LAKE.r + 4));
    b.root.lookAt(LAKE.x, 0, LAKE.z);
    scene.add(b.root);
    const { x, z } = b.root.position;
    obstacles.push({ minX: x - 3, maxX: x + 3, minZ: z - 3, maxZ: z + 3 });
    return b;
  });
  brachios[1].root.scale.setScalar(0.85);

  // --- the cliff and the waterfall (SW corner) + its pool and a little rainbow in the spray
  // a natural rock face (rockface.ts, as the Cavernas' cliff) instead of stacked boxes — Telmo 2026-12-15: "a cascata
  // parece um edifício, é muito retangular". Its height rolls along the face (lower at the ends, a high shoulder where
  // the water falls), the top is green and slopes back into the hills.
  const fallTop = 14.6;
  const cliffH = (z: number) => {
    const u = (z - CLIFF.minZ) / (CLIFF.maxZ - CLIFF.minZ);
    const shoulder = Math.exp(-Math.pow((z - FALLS.z) / 7, 2)) * 3.5;
    return 10.5 + 2.2 * Math.sin(u * 5.1 + 0.6) + 1.4 * Math.sin(u * 11.7 + 2) + shoulder;
  };
  const cliff = rockFace({
    x: CLIFF.maxX,
    facing: 1,
    z0: CLIFF.minZ - 6,
    z1: CLIFF.maxZ + 6,
    height: cliffH,
    capDepth: 16,
    niches: [],
    seed: 23,
    rock: 0xa07d5c,
    dark: 0x7d5f44,
    top: 0x5e8f3a,
  });
  cliff.mesh.traverse((o) => {
    o.castShadow = true;
    o.receiveShadow = true;
  });
  scene.add(cliff.mesh);
  obstacles.push(...cliff.obstacles);
  // big fallen boulders at its foot (not in front of the pool)
  const cr = rng(21);
  for (let i = 0; i < 7; i++) {
    const z = CLIFF.minZ - 3 + cr() * (CLIFF.maxZ - CLIFF.minZ + 6);
    if (Math.abs(z - FALLS.z) < FALLS.r + 3) continue;
    const sz = 0.9 + cr() * 1.4;
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(sz, 0), mat(cr() < 0.5 ? 0x9a7a5a : 0x86694d));
    const bx = CLIFF.maxX + 0.6 + cr() * 1.6;
    b.position.set(bx, sz * 0.45, z);
    b.rotation.set(cr() * 3, cr() * 3, cr() * 3);
    b.scale.y = 0.75;
    b.castShadow = true;
    scene.add(b);
    obstacles.push({ minX: bx - sz * 0.8, maxX: bx + sz * 0.8, minZ: z - sz * 0.8, maxZ: z + sz * 0.8, height: sz });
  }
  // palms on the top, a little back from the edge
  for (let i = 0; i < 6; i++) {
    const z = CLIFF.minZ + 1 + i * ((CLIFF.maxZ - CLIFF.minZ - 2) / 5) + (cr() - 0.5) * 2;
    const back = 2.5 + cr() * 4;
    const p = palm(5 + cr() * 3, cr);
    p.position.set(CLIFF.maxX - back, cliffH(z) * Math.cos(((back / 16) * Math.PI) / 2) - 0.4, z);
    scene.add(p);
  }
  obstacles.push({ ...CLIFF });
  const fallTex = waterfallTexture();
  const fall = new THREE.Mesh(
    new THREE.PlaneGeometry(4, fallTop),
    new THREE.MeshStandardMaterial({ map: fallTex, transparent: true, opacity: 0.88, roughness: 0.2, emissive: 0x3aa6d8, emissiveIntensity: 0.25 }),
  );
  fall.position.set(CLIFF.maxX + 0.7, fallTop / 2 - 0.3, FALLS.z);
  fall.rotation.y = Math.PI / 2;
  scene.add(fall);
  const pool = new THREE.Mesh(
    new THREE.CircleGeometry(FALLS.r, 32),
    new THREE.MeshStandardMaterial({ color: 0x4dc3f0, roughness: 0.1, transparent: true, opacity: 0.9 }),
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(FALLS.x, -0.04, FALLS.z);
  scene.add(pool);
  obstacles.push(...circleBoxes(FALLS.x, FALLS.z, FALLS.r - 0.6, 0.3, 4));
  addNoSpawnZone({ minX: FALLS.x - FALLS.r - 2, maxX: FALLS.x + FALLS.r + 1, minZ: FALLS.z - FALLS.r - 1, maxZ: FALLS.z + FALLS.r + 1 });
  const smokeTex = smokeTexture();
  const spray: { s: THREE.Sprite; life: number }[] = [];
  for (let i = 0; i < 10; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: 0xffffff, transparent: true, depthWrite: false, opacity: 0 }));
    scene.add(s);
    spray.push({ s, life: i / 10 });
  }
  const rainbow = new THREE.Group();
  [0xff6b6b, 0xffa94d, 0xffe066, 0x69db7c, 0x4dabf7, 0x9775fa].forEach((col, i) => {
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(3.2 - i * 0.18, 0.09, 6, 40, Math.PI),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.45, depthWrite: false }),
    );
    rainbow.add(arc);
  });
  rainbow.position.set(FALLS.x + 1.5, 0.2, FALLS.z);
  rainbow.rotation.y = Math.PI / 2;
  scene.add(rainbow);

  // --- palms and ferns all round (never on the places where she plays)
  const r = rng(42);
  const ferns: THREE.Group[] = [];
  for (let i = 0, n = 0; i < 700 && n < 72; i++) {
    const x = (r() * 2 - 1) * (DINO_HALF + 25);
    const z = (r() * 2 - 1) * (DINO_HALF + 25);
    if (!clearOf(x, z, 2)) continue;
    if (x > CLIFF.minX - 2 && x < CLIFF.maxX + 2 && z > CLIFF.minZ - 2 && z < CLIFF.maxZ + 2) continue;
    const p = palm(6 + r() * 6, r);
    const out = Math.max(Math.abs(x), Math.abs(z)) > DINO_HALF;
    p.position.set(x, 0, z);
    p.rotation.y = r() * Math.PI * 2;
    scene.add(p);
    if (!out) obstacles.push({ minX: x - 0.45, maxX: x + 0.45, minZ: z - 0.45, maxZ: z + 0.45 });
    n++;
  }
  for (let i = 0, n = 0; i < 900 && n < 120; i++) {
    const x = (r() * 2 - 1) * (DINO_HALF - 2);
    const z = (r() * 2 - 1) * (DINO_HALF - 2);
    if (!clearOf(x, z)) continue;
    if (x > CLIFF.minX - 1 && x < CLIFF.maxX + 1 && z > CLIFF.minZ - 1 && z < CLIFF.maxZ + 1) continue;
    const f = fern(0.9 + r() * 1.1, r);
    f.position.set(x, 0, z);
    f.rotation.y = r() * Math.PI * 2;
    scene.add(f);
    ferns.push(f); // no collision: she walks through them and they rustle (dinoplay.ts)
    n++;
  }
  // ferns along the lake shore (not on the brachiosaurs' side)
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.3;
    if (Math.abs(Math.atan2(Math.sin(a - Math.PI), Math.cos(a - Math.PI))) < 0.6) continue;
    if (Math.abs(Math.atan2(Math.sin(a + Math.PI / 2 + 0.3), Math.cos(a + Math.PI / 2 + 0.3))) < 0.5) continue;
    const f = fern(0.8 + r() * 0.6, r);
    f.position.set(LAKE.x + Math.cos(a) * (LAKE.r + 1.7), 0, LAKE.z + Math.sin(a) * (LAKE.r + 1.7));
    scene.add(f);
    ferns.push(f);
  }
  // rocks (the bigger ones block)
  for (let i = 0, n = 0; i < 400 && n < 40; i++) {
    const x = (r() * 2 - 1) * (DINO_HALF - 4);
    const z = (r() * 2 - 1) * (DINO_HALF - 4);
    if (!clearOf(x, z, 1)) continue;
    const s = 0.4 + r() * 1.0;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), mat(0x9a8f80));
    rock.position.set(x, s * 0.35, z);
    rock.rotation.set(r(), r(), r());
    rock.castShadow = true;
    scene.add(rock);
    if (s > 0.8) obstacles.push({ minX: x - s * 0.8, maxX: x + s * 0.8, minZ: z - s * 0.8, maxZ: z + s * 0.8, height: s });
    n++;
  }

  // --- the volcano far beyond the lake (it smokes; it never erupts)
  const volc = new THREE.Group();
  volc.position.set(-40, 0, -230);
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(8, 60, 54, 14, 3), mat(0x7a5a4a));
  cone.position.y = 27;
  volc.add(cone);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 16, 12, 14), mat(0x5e463b));
  cap.position.y = 48;
  volc.add(cap);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(7.5, 16), new THREE.MeshBasicMaterial({ color: 0xff7a2a, fog: false }));
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 54.1;
  volc.add(glow);
  scene.add(volc);
  const puffs: { s: THREE.Sprite; life: number }[] = [];
  for (let i = 0; i < 16; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: 0x9a9090, transparent: true, depthWrite: false, fog: false }));
    volc.add(s);
    puffs.push({ s, life: i / 16 });
  }

  let t = 0;
  const headW = new THREE.Vector3();
  const update = (dt: number): void => {
    t += dt;
    // brachiosaurs: neck down to the water, a sip, back up (each on its own rhythm)
    brachios.forEach((b, i) => {
      const cyc = ((t + i * 4.3) % (9 + i * 2)) / (9 + i * 2);
      const down = cyc < 0.2 ? cyc / 0.2 : cyc < 0.55 ? 1 : cyc < 0.75 ? 1 - (cyc - 0.55) / 0.2 : 0;
      const ease = down * down * (3 - 2 * down);
      b.neck.rotation.x = 0.5 + ease * 1.45;
      b.tail.rotation.y = Math.sin(t * 0.8 + i) * 0.18;
      b.head.getWorldPosition(headW);
      for (let k = 0; k < 3; k++) {
        const rip = ripples[i * 3 + k];
        const ph = (t * 0.6 + k / 3) % 1;
        rip.position.set(headW.x, -0.01, headW.z);
        rip.scale.setScalar(0.5 + ph * 3.5);
        (rip.material as THREE.MeshBasicMaterial).opacity = cyc > 0.15 && cyc < 0.7 ? 0.55 * (1 - ph) : 0;
      }
    });
    // waterfall + spray
    fallTex.offset.y += dt * 1.6;
    for (const p of spray) {
      p.life += dt * 0.5;
      if (p.life > 1) p.life -= 1;
      const l = p.life;
      p.s.position.set(CLIFF.maxX + 1 + l * 2.5, 0.6 + l * 2.2, FALLS.z + Math.sin(l * 9 + p.life) * 1.4);
      p.s.scale.setScalar(1.5 + l * 3);
      p.s.material.opacity = Math.min(1, l * 5) * (1 - l) * 0.55;
    }
    // volcano smoke
    for (const pf of puffs) {
      pf.life += dt * 0.07;
      if (pf.life > 1) pf.life -= 1;
      const l = pf.life;
      pf.s.position.set(Math.sin(l * 9 + pf.life) * 2 + l * 16, 55 + l * 34, Math.cos(l * 7) * 2);
      pf.s.scale.setScalar(7 + l * 26);
      pf.s.material.opacity = Math.min(1, l * 6) * (1 - l) * 0.75;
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
    ferns,
    brachios,
  };
}
