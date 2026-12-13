import * as THREE from 'three';
import type { City } from './cities';
import { mat, rng } from './dino-models';
import { addNoSpawnZone, setNoSpawnZones, setPlayArea } from './spawn';
import { SPAWN, type Obstacle, type World } from './world';

/**
 * Season 2, level 7 — China imperial (há cerca de dois mil anos, docs/season2.md): the Great Wall being built at the
 * foot of the mountains (a walkway on top, gaps still to fill, a watchtower at the end where the compass is kept),
 * the emperor's palace, the paper workshop, the silk house with its mulberry trees, terraced rice fields with water and
 * the square of the New Year festival (the dragon dance, fireworks, lanterns, the tea merchant, a kite).
 * This file builds the scenery; chinaplay.ts brings it to life.
 * (Not the Season 1 Pequim: that is today's city with the finished wall; this is the wall going up, in its own world.)
 *
 * Layout (she arrives at SPAWN (7, 7) facing +X, the time machine right behind her):
 *   the Great Wall all along the north (ramp up at its west end, the watchtower at its east end) with the mountains
 *   behind · palace NW · bell pavilion N · silk house NE · paper workshop SW · festival square S · rice terraces SE ·
 *   the kite field SW of the square.
 */

export const CHI_HALF = 66;
export const CHI_MACHINE = { x: SPAWN.x - 8, z: SPAWN.z } as const;

/**
 * The Great Wall: the walkway on top runs along X from x0 to x1 at height h, between two parapets (inner half-width
 * `half`, edge thickness `edge`). At `stair` it starts climbing to the watchtower's top (TOWER.top).
 */
export const WALL = { z: -50, x0: -46, x1: 34, h: 3.2, half: 1.6, edge: 0.55, stair: 24 } as const;
/** The watchtower at the east end of the walkway: footprint and the height of its open top (the compass is up there). */
export const TOWER = { x0: 34, x1: 42, z0: -54, z1: -46, top: 5.8 } as const;
export const COMPASS = { x: (TOWER.x0 + TOWER.x1) / 2, z: WALL.z } as const;
/** The ramp up onto the wall from the south (x ± half; from the wall's south parapet down to the foot). */
export const RAMP = { x: -38, half: 1.5, top: WALL.z + WALL.half, foot: -36 } as const;
/** The builders' pile of stones on the walkway, at its west end (she picks a stone here). */
export const PILE = { x: -45.2, z: WALL.z } as const;
/** The gaps in the walkway (centres along X, each GAP_W long): one stone fills one. */
export const GAPS = [-30, -20, -10, 0, 10] as const;
export const GAP_W = 2;
/** How deep each gap is cut into the wall (m). */
export const GAP_D = 1.7;
/** The unfinished end of the wall (west of the walkway): low courses, scaffolding, builders. */
export const BUILD = { x0: -66, x1: WALL.x0, h: 1.4 } as const;
/** The foreman stands at the foot of the ramp. */
export const FOREMAN = { x: -33.6, z: -37.6 } as const;
/** The emperor's palace: a terrace (x0..x1, z0..z1, height `base`) with the great hall; the stairs on the south. */
export const PALACE = { x0: -51, x1: -33, z0: -24, z1: -12, base: 1.2 } as const;
export const BELL = { x: -16, z: -26 } as const;
/** The silk house: an open pavilion (x0..x1, z0..z1) facing south; the silk roll on a little table in front. */
export const SILK = { x0: 32, x1: 44, z0: -26, z1: -19 } as const;
export const SILK_ROLL = { x: 38, z: -16.6 } as const;
/** The paper workshop: the vat, the drying wall (sheets dry on its south face, along X), the master. */
export const PAPER = { x: -34, z: 22 } as const;
export const VAT = { x: PAPER.x, z: PAPER.z, r: 1.05 } as const;
export const DRY = { x0: -29.6, x1: -25.2, z: 19.4, h: 2.4 } as const;
/** The New Year square: a round paved place where the dragon dances; the fireworks rack and its master on the east. */
export const FEST = { x: 6, z: 42, r: 12 } as const;
export const FIREWORKS = { x: 20.5, z: 47 } as const;
export const TEA = { x: -9, z: 30 } as const;
export const KITE = { x: -24, z: 50 } as const;
export const KITE_STALL = { x: -17, z: 44.5 } as const;
/** The rice terraces: three steps of flooded fields along +Z (each z-band, top height). */
export const RICE = { x0: 34, x1: 62, z0: 32, z1: 62, steps: [0.25, 0.55, 0.85] } as const;

/** Height of the ground she walks on: the ramp, the wall's walkway (and its climb), the watchtower's top. */
export function chinaHeight(x: number, z: number): number {
  const W = WALL;
  const T = TOWER;
  if (x >= T.x0 && x <= T.x1 && z >= T.z0 && z <= T.z1) return T.top;
  if (x >= W.x0 && x < T.x0 && Math.abs(z - W.z) <= W.half + 0.02) {
    if (x <= W.stair) return W.h;
    return W.h + ((T.top - W.h) * (x - W.stair)) / (T.x0 - W.stair);
  }
  if (Math.abs(x - RAMP.x) <= RAMP.half + 0.02 && z > RAMP.top && z <= RAMP.foot) return (W.h * (RAMP.foot - z)) / (RAMP.foot - RAMP.top);
  return 0;
}

/** The guards never go up the wall (nor near its foot, nor on the ramp): it's her quiet place to build. */
export function chinaBlocked(x: number, z: number): boolean {
  if (z < WALL.z + WALL.half + 4.5) return true;
  if (Math.abs(x - RAMP.x) < RAMP.half + 4 && z < RAMP.foot + 3) return true;
  return false;
}

/** The ground outside the play area: the mountains behind the wall (north) and hills all round. */
export function chinaGroundY(x: number, z: number): number {
  let y = 0;
  if (z < -57) {
    const k = -57 - z;
    const ridge = 1 + 0.35 * Math.sin(x * 0.07 + 1.3) + 0.2 * Math.sin(x * 0.19);
    y = Math.max(y, Math.min(70, Math.pow(k, 1.22) * 0.85 * ridge));
  }
  const edge = Math.max(Math.abs(x), z);
  if (edge > CHI_HALF + 6) {
    const k = Math.min(1, (edge - CHI_HALF - 6) / 70);
    const a = Math.atan2(z, x);
    y = Math.max(y, k * k * (16 + 7 * Math.sin(a * 6) + 4 * Math.sin(a * 13 + 1)));
  }
  return y;
}

const KEEP_CLEAR: { x: number; z: number; r: number }[] = [
  { x: SPAWN.x, z: SPAWN.z, r: 10 },
  { x: CHI_MACHINE.x, z: CHI_MACHINE.z, r: 5 },
  { x: FOREMAN.x, z: FOREMAN.z, r: 5 },
  { x: BELL.x, z: BELL.z, r: 6 },
  { x: TEA.x, z: TEA.z, r: 6 },
  { x: KITE.x, z: KITE.z, r: 9 },
  { x: KITE_STALL.x, z: KITE_STALL.z, r: 4 },
  { x: FIREWORKS.x, z: FIREWORKS.z, r: 5 },
];
const inRect = (x: number, z: number, x0: number, x1: number, z0: number, z1: number, m = 0) => x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m;
/** Paths of beaten earth: [x0, x1, z0, z1]. */
export const PATHS: [number, number, number, number][] = [
  [5.5, 8.5, -34, 4], // north, towards the wall
  [-39.5, 8.5, -36, -33], // west, to the foot of the ramp
  [8.5, 40, 2, 5], // east
  [36.5, 39.5, -15, 2], // to the silk house
  [-31, 5.5, 2, 5], // west
  [-43.5, -40.5, -10.5, 2], // to the palace stairs
  [-35.5, -32.5, 5, 18.5], // to the paper workshop
  [5.5, 8.5, 10, 30], // south, to the festival square
  [18, 34, 40.5, 43.5], // to the rice terraces
];
const clearOf = (x: number, z: number, extra = 0) =>
  KEEP_CLEAR.every((c) => Math.hypot(x - c.x, z - c.z) > c.r + extra) &&
  z > WALL.z + WALL.half + 6 + extra &&
  !inRect(x, z, RAMP.x - RAMP.half, RAMP.x + RAMP.half, RAMP.top, RAMP.foot, 3 + extra) &&
  !inRect(x, z, PALACE.x0, PALACE.x1, PALACE.z0, PALACE.z1 + 3, 2 + extra) &&
  !inRect(x, z, SILK.x0, SILK.x1, SILK.z0, SILK.z1 + 4, 2 + extra) &&
  !inRect(x, z, PAPER.x - 5, DRY.x1 + 1, DRY.z - 3, PAPER.z + 8, 2 + extra) &&
  Math.hypot(x - FEST.x, z - FEST.z) > FEST.r + 2 + extra &&
  !inRect(x, z, RICE.x0, RICE.x1, RICE.z0, RICE.z1, 2 + extra) &&
  PATHS.every(([x0, x1, z0, z1]) => !inRect(x, z, x0, x1, z0, z1, 1.5 + extra));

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
/** Grey stone bricks of the wall (courses with mortar). One tile ≈ 1 × 1 m. */
function brickTex(): THREE.CanvasTexture {
  return canvasTex(128, 128, (g) => {
    g.fillStyle = '#8d8a80';
    g.fillRect(0, 0, 128, 128);
    const r = rng(3);
    for (let row = 0; row < 8; row++)
      for (let k = -1; k < 4; k++) {
        const s = 150 + Math.floor(r() * 40);
        g.fillStyle = `rgb(${s},${s - 4},${s - 14})`;
        g.fillRect(k * 32 + (row % 2) * 16 + 1, row * 16 + 1, 30, 14);
      }
  }, [1, 1]);
}
/** Paving of the walkway and the square: big grey slabs. */
function slabTex(color = '#a39d8f'): THREE.CanvasTexture {
  return canvasTex(128, 128, (g) => {
    g.fillStyle = '#6f6a60';
    g.fillRect(0, 0, 128, 128);
    const r = rng(7);
    g.fillStyle = color;
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) {
        const c = new THREE.Color(color).multiplyScalar(0.9 + r() * 0.2);
        g.fillStyle = `#${c.getHexString()}`;
        g.fillRect(x * 32 + 1, y * 32 + 1, 30, 30);
      }
  }, [1, 1]);
}
/** Rice field water: green-blue with the reflection of the sky and little ripples (offset animated → it shimmers). */
export function paddyTex(): THREE.CanvasTexture {
  return canvasTex(64, 64, (g) => {
    g.fillStyle = '#6fa8a0';
    g.fillRect(0, 0, 64, 64);
    const r = rng(11);
    for (let i = 0; i < 30; i++) {
      g.fillStyle = `rgba(230,245,255,${0.15 + r() * 0.35})`;
      g.fillRect(r() * 64, r() * 64, 6 + r() * 10, 1.5);
    }
  }, [6, 6]);
}

/**
 * A Chinese roof: a hipped roof whose slopes curve inwards (concave) and whose four corners turn up — one bent grid
 * (w × d, rise h), plus a ridge. Its eaves sit at y = 0.
 */
export function chineseRoof(w: number, d: number, h: number, color: number, ridge = 0x6b2f1a): THREE.Group {
  const g = new THREE.Group();
  const geo = new THREE.PlaneGeometry(w, d, 14, 14);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const u = Math.abs((2 * pos.getX(i)) / w);
    const v = Math.abs((2 * pos.getZ(i)) / d);
    const m = Math.max(u, v);
    const corner = Math.pow(u * v, 3) * h * 0.35;
    pos.setY(i, h * Math.pow(1 - m, 1.6) + corner);
  }
  geo.computeVertexNormals();
  const roof = new THREE.Mesh(geo, mat(color, { side: THREE.DoubleSide, roughness: 0.6 }));
  roof.castShadow = true;
  g.add(roof);
  const top = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.3, w - d) + 0.3, 0.22, 0.22), mat(ridge));
  top.position.y = h + 0.05;
  g.add(top);
  for (const s of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 6), mat(ridge));
    fin.position.set((s * (Math.max(0.3, w - d) + 0.3)) / 2, h + 0.25, 0);
    fin.rotation.z = -s * 0.5;
    g.add(fin);
  }
  return g;
}

/** A red lantern (paper, round, a golden cap and tassel). Light emissive glow. */
export function lantern(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), mat(0xe03131, { emissive: 0x8a1010, emissiveIntensity: 0.6, roughness: 0.6 }));
  body.scale.y = 0.85;
  g.add(body);
  for (const y of [0.24, -0.24]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 10), mat(0xf2c94c, { metalness: 0.4 }));
    cap.position.y = y;
    g.add(cap);
  }
  const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 6), mat(0xf2c94c));
  tassel.position.y = -0.4;
  tassel.rotation.x = Math.PI;
  g.add(tassel);
  g.scale.setScalar(scale);
  return g;
}

function groundMesh(): THREE.Mesh {
  const g = new THREE.PlaneGeometry(520, 520, 150, 150);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const colors: number[] = [];
  const c = new THREE.Color();
  const r = rng(41);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = chinaGroundY(x, z);
    pos.setY(i, y);
    const g0 = 0.9 + r() * 0.18;
    c.setRGB(0.45 * g0, 0.62 * g0, 0.33 * g0); // green fields
    if (y > 4) c.lerp(new THREE.Color(0.3, 0.46, 0.27), Math.min(1, y / 20)); // wooded slopes
    if (y > 26) c.lerp(new THREE.Color(0.55, 0.55, 0.5), Math.min(1, (y - 26) / 16)); // bare rock
    if (y > 48) c.lerp(new THREE.Color(0.95, 0.96, 0.98), Math.min(1, (y - 48) / 10)); // a little snow
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
  m.receiveShadow = true;
  return m;
}

function chinaSky(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(340, 32, 16);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vP;
      void main(){
        float h = clamp(vP.y, -0.2, 1.0);
        vec3 horizon = vec3(0.93, 0.94, 0.92);
        vec3 top = vec3(0.3, 0.55, 0.88);
        gl_FragColor = vec4(mix(horizon, top, smoothstep(0.0, 0.5, h)), 1.0);
      }`,
  });
  return new THREE.Mesh(geo, m);
}

// ---------------------------------------------------------------- the Great Wall
interface WallParts {
  /** The surfaces she walks on up there (a tap on them = walk there: main.ts raycasts world.walkable). */
  walk: THREE.Object3D[];
  /** One per gap: the stone course that fills it (hidden until she puts the stone in), and its obstacle. */
  fills: THREE.Group[];
  gapObstacles: Obstacle[];
}
function buildWall(scene: THREE.Scene, obstacles: Obstacle[]): WallParts {
  const W = WALL;
  const T = TOWER;
  const bt = brickTex();
  const bricks = (w: number, h: number) => {
    const t = bt.clone();
    t.needsUpdate = true;
    t.repeat.set(Math.max(1, w / 1.2), Math.max(1, h / 1.2));
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 });
  };
  const outer = W.half + W.edge; // half-width of the wall body
  const slab = slabTex();
  const walk: THREE.Object3D[] = [];
  const body = (x0: number, x1: number, top: number, z0 = W.z - outer, z1 = W.z + outer) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, top, z1 - z0), bricks(x1 - x0, top));
    m.position.set((x0 + x1) / 2, top / 2, (z0 + z1) / 2);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  const deck = (x0: number, x1: number, y: number) => {
    const t = slab.clone();
    t.needsUpdate = true;
    t.repeat.set((x1 - x0) / 2, (W.half * 2) / 2);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, W.half * 2), new THREE.MeshStandardMaterial({ map: t, roughness: 1 }));
    m.rotation.x = -Math.PI / 2;
    m.position.set((x0 + x1) / 2, y + 0.01, W.z);
    m.receiveShadow = true;
    scene.add(m);
    walk.push(m);
  };
  /** Parapets on a stretch: crenellated on the north (outer) side, plain on the south. */
  const merlonGeo = new THREE.BoxGeometry(0.7, 0.55, W.edge);
  const merlonMat = bricks(0.7, 0.55);
  const merlons: THREE.Matrix4[] = [];
  const parapet = (x0: number, x1: number, y0: number, y1: number) => {
    const len = x1 - x0;
    const slope = Math.atan2(y1 - y0, len);
    for (const [side, ph] of [[-1, 0.55], [1, 0.95]] as const) {
      // the south parapet is open where the ramp arrives (Telmo 2026-12-13: "está barrado, indevidamente, embora passe")
      const ra = RAMP.x - RAMP.half;
      const rb = RAMP.x + RAMP.half;
      const pieces: [number, number][] = side > 0 && x0 < rb && x1 > ra ? [[x0, ra], [rb, x1]] : [[x0, x1]];
      for (const [p0, p1] of pieces) {
        if (p1 - p0 < 0.05) continue;
        const pl = p1 - p0;
        const p = new THREE.Mesh(new THREE.BoxGeometry(pl / Math.cos(slope) + 0.02, ph, W.edge), bricks(pl, ph));
        const pm = (p0 + p1) / 2;
        p.position.set(pm, y0 + ((y1 - y0) * (pm - x0)) / len + ph / 2, W.z + side * (W.half + W.edge / 2));
        p.rotation.z = slope;
        p.castShadow = true;
        scene.add(p);
      }
    }
    for (let x = x0 + 0.5; x < x1 - 0.3; x += 1.4) {
      const y = y0 + ((y1 - y0) * (x - x0)) / len;
      merlons.push(new THREE.Matrix4().makeTranslation(x, y + 0.55 + 0.27, W.z - W.half - W.edge / 2));
    }
  };

  // the walkway's stretches between the gaps, each gap a notch 1 m deep across the whole wall
  const fills: THREE.Group[] = [];
  const gapObstacles: Obstacle[] = [];
  let x: number = W.x0;
  const cuts = [...GAPS.map((g) => [g - GAP_W / 2, g + GAP_W / 2] as const), [W.stair, W.stair] as const];
  for (const [a, b] of cuts) {
    body(x, a, W.h);
    deck(x, a, W.h);
    parapet(x, a, W.h, W.h);
    if (b > a) {
      body(a, b, W.h - GAP_D);
      // a few loose stones at the bottom of the notch
      const fill = new THREE.Group();
      const course = new THREE.Mesh(new THREE.BoxGeometry(b - a, GAP_D, outer * 2), bricks(b - a, GAP_D));
      course.position.set((a + b) / 2, W.h - GAP_D / 2, W.z);
      course.castShadow = true;
      fill.add(course);
      const top = new THREE.Mesh(new THREE.PlaneGeometry(b - a, W.half * 2), new THREE.MeshStandardMaterial({ map: slab, roughness: 1 }));
      top.rotation.x = -Math.PI / 2;
      top.position.set((a + b) / 2, W.h + 0.012, W.z);
      fill.add(top);
      walk.push(top);
      for (const [side, ph] of [[-1, 0.55], [1, 0.95]] as const) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(b - a + 0.02, ph, W.edge), bricks(b - a, ph));
        p.position.set((a + b) / 2, W.h + ph / 2, W.z + side * (W.half + W.edge / 2));
        fill.add(p);
      }
      const m = new THREE.Mesh(merlonGeo, merlonMat);
      m.position.set((a + b) / 2, W.h + 0.82, W.z - W.half - W.edge / 2);
      fill.add(m);
      fill.visible = false;
      scene.add(fill);
      fills.push(fill);
      const o: Obstacle = { minX: a, maxX: b, minZ: W.z - W.half, maxZ: W.z + W.half, height: W.h };
      obstacles.push(o);
      gapObstacles.push(o);
    }
    x = b;
  }
  // the climb to the watchtower: steps
  const nSteps = 12;
  const run = (T.x0 - W.stair) / nSteps;
  for (let i = 0; i < nSteps; i++) {
    const x0 = W.stair + i * run;
    const top = W.h + ((T.top - W.h) * (i + 0.5)) / nSteps;
    body(x0, x0 + run + 0.01, top);
    const st = new THREE.Mesh(new THREE.BoxGeometry(run, 0.05, W.half * 2), mat(0xa39d8f));
    st.position.set(x0 + run / 2, top + 0.025, W.z);
    scene.add(st);
    walk.push(st);
  }
  parapet(W.stair, T.x0, W.h, T.top);

  // the watchtower: a brick block with an open top (crenellations all round), arched windows, a red banner
  const tw = T.x1 - T.x0;
  const td = T.z1 - T.z0;
  const tower = new THREE.Mesh(new THREE.BoxGeometry(tw, T.top, td), bricks(tw, T.top));
  tower.position.set((T.x0 + T.x1) / 2, T.top / 2, (T.z0 + T.z1) / 2);
  tower.castShadow = tower.receiveShadow = true;
  scene.add(tower);
  const ttop = slab.clone();
  ttop.needsUpdate = true;
  ttop.repeat.set(4, 4);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(tw, td), new THREE.MeshStandardMaterial({ map: ttop, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set((T.x0 + T.x1) / 2, T.top + 0.01, (T.z0 + T.z1) / 2);
  scene.add(floor);
  walk.push(floor);
  const dark = mat(0x2b2622);
  for (const [px, pz, ry] of [[(T.x0 + T.x1) / 2, T.z1 + 0.02, 0], [(T.x0 + T.x1) / 2, T.z0 - 0.02, 0], [T.x1 + 0.02, (T.z0 + T.z1) / 2, Math.PI / 2]] as const) {
    for (const off of [-2, 0, 2]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.1), dark);
      win.position.set(px + (ry ? 0 : off), 3.2, pz + (ry ? off : 0));
      win.rotation.y = ry + (pz < T.z0 ? Math.PI : 0);
      scene.add(win);
    }
  }
  // the parapet round the top, open on the west where the walkway arrives
  const tp = (x0: number, x1: number, z0: number, z1: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.9, z1 - z0), bricks(Math.max(x1 - x0, z1 - z0), 0.9));
    m.position.set((x0 + x1) / 2, T.top + 0.45, (z0 + z1) / 2);
    m.castShadow = true;
    scene.add(m);
  };
  const e = W.edge;
  tp(T.x0, T.x1, T.z0, T.z0 + e);
  tp(T.x0, T.x1, T.z1 - e, T.z1);
  tp(T.x1 - e, T.x1, T.z0, T.z1);
  tp(T.x0, T.x0 + e, T.z0, W.z - W.half);
  tp(T.x0, T.x0 + e, W.z + W.half, T.z1);
  for (let k = 0; k < 6; k++) {
    for (const [mx, mz, ry] of [[T.x0 + 0.7 + k * 1.32, T.z0 + e / 2, 0], [T.x0 + 0.7 + k * 1.32, T.z1 - e / 2, 0], [T.x1 - e / 2, T.z0 + 0.7 + k * 1.32, Math.PI / 2]]) {
      merlons.push(new THREE.Matrix4().compose(new THREE.Vector3(mx, T.top + 1.17, mz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1)));
    }
  }
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4, 6), mat(0x5c4630));
  pole.position.set(T.x1 - 1, T.top + 2, T.z0 + 1);
  scene.add(pole);
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.9), mat(0xd62828, { side: THREE.DoubleSide }));
  banner.position.set(T.x1 - 1.72, T.top + 3.5, T.z0 + 1);
  banner.name = 'banner';
  scene.add(banner);

  // the finished wall going on east of the tower (no way up: it's the next garrison's) and up the mountain
  body(T.x1, CHI_HALF + 8, W.h);
  deck(T.x1, CHI_HALF + 8, W.h);
  walk.pop(); // (not that one: no way up there)
  parapet(T.x1, CHI_HALF + 8, W.h, W.h);
  obstacles.push({ minX: T.x1, maxX: CHI_HALF + 30, minZ: W.z - outer, maxZ: W.z + outer, height: W.h + 0.9 });

  // the unfinished end (west): low courses of stone, scaffolding, stones lying about
  const B = BUILD;
  const low = new THREE.Mesh(new THREE.BoxGeometry(B.x1 - B.x0, B.h, outer * 2), bricks(B.x1 - B.x0, B.h));
  low.position.set((B.x0 + B.x1) / 2, B.h / 2, W.z);
  low.castShadow = true;
  scene.add(low);
  // stepped courses near the finished part (the wall "grows" towards the walkway)
  for (let k = 0; k < 4; k++) {
    const x0 = B.x1 - 4 - k * 3;
    const hh = W.h - (k + 1) * 0.45;
    const st = new THREE.Mesh(new THREE.BoxGeometry(3, hh, outer * 2), bricks(3, hh));
    st.position.set(x0 + 1.5, hh / 2, W.z);
    st.castShadow = true;
    scene.add(st);
  }
  const wood = mat(0x8a6a44);
  for (let xx = B.x0 + 2; xx < B.x1 - 2; xx += 3) {
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 4.2, 5), wood);
      p.position.set(xx, 2.1, W.z + s * (outer + 0.5));
      scene.add(p);
    }
  }
  for (const y of [1.6, 3.0]) {
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, B.x1 - B.x0 - 3, 5), wood);
      rail.rotation.z = Math.PI / 2;
      rail.position.set((B.x0 + B.x1) / 2, y, W.z + s * (outer + 0.5));
      scene.add(rail);
    }
  }
  obstacles.push({ minX: -CHI_HALF - 30, maxX: W.x0, minZ: W.z - outer - 0.7, maxZ: W.z + outer + 0.7, height: B.h + 0.4 });

  // the walkway's edges (she can neither fall off nor walk into the wall from below), the end at the west and the ramp
  const zN = W.z - W.half;
  const zS = W.z + W.half;
  obstacles.push(
    { minX: W.x0 - 0.6, maxX: T.x0, minZ: zN - e, maxZ: zN, height: W.h + 0.6 },
    { minX: W.x0 - 0.6, maxX: RAMP.x - RAMP.half, minZ: zS, maxZ: zS + e, height: W.h + 0.9 },
    { minX: RAMP.x + RAMP.half, maxX: T.x0, minZ: zS, maxZ: zS + e, height: W.h + 0.9 },
    // the tower's top edges (open on the west where the walkway arrives)
    { minX: T.x0, maxX: T.x1, minZ: T.z0, maxZ: T.z0 + e, height: T.top + 0.9 },
    { minX: T.x0, maxX: T.x1, minZ: T.z1 - e, maxZ: T.z1, height: T.top + 0.9 },
    { minX: T.x1 - e, maxX: T.x1, minZ: T.z0, maxZ: T.z1, height: T.top + 0.9 },
    { minX: T.x0, maxX: T.x0 + e, minZ: T.z0, maxZ: zN, height: T.top + 0.9 },
    { minX: T.x0, maxX: T.x0 + e, minZ: zS, maxZ: T.z1, height: T.top + 0.9 },
    // the ramp's side walls
    { minX: RAMP.x - RAMP.half - e, maxX: RAMP.x - RAMP.half, minZ: zS, maxZ: RAMP.foot, height: W.h },
    { minX: RAMP.x + RAMP.half, maxX: RAMP.x + RAMP.half + e, minZ: zS, maxZ: RAMP.foot, height: W.h },
  );
  // the ramp: a sloping bank of stones with a low parapet each side
  const R = RAMP;
  const len = R.foot - R.top;
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(len, 0);
  shape.lineTo(0, W.h);
  shape.lineTo(0, 0);
  const rg = new THREE.ExtrudeGeometry(shape, { depth: R.half * 2 + e * 2, bevelEnabled: false });
  const ramp = new THREE.Mesh(rg, bricks(len, W.h));
  ramp.rotation.y = -Math.PI / 2; // the shape's x → +Z
  ramp.position.set(R.x + R.half + e, 0, R.top); // (extruded towards −X)
  ramp.castShadow = ramp.receiveShadow = true;
  scene.add(ramp);
  const slope = Math.atan2(W.h, len);
  const rdeck = new THREE.Mesh(new THREE.PlaneGeometry(R.half * 2, len / Math.cos(slope)), new THREE.MeshStandardMaterial({ color: 0xb5ab98, roughness: 1 }));
  rdeck.rotation.x = -Math.PI / 2 + slope;
  rdeck.position.set(R.x, W.h / 2 + 0.03, (R.top + R.foot) / 2);
  rdeck.receiveShadow = true;
  scene.add(rdeck);
  walk.push(rdeck);
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(e, 0.6, len / Math.cos(slope)), bricks(len, 0.6));
    p.rotation.x = slope;
    p.position.set(R.x + s * (R.half + e / 2), W.h / 2 + 0.3, (R.top + R.foot) / 2);
    scene.add(p);
  }

  const mer = new THREE.InstancedMesh(merlonGeo, merlonMat, merlons.length);
  merlons.forEach((m4, i) => mer.setMatrixAt(i, m4));
  mer.castShadow = true;
  scene.add(mer);

  addNoSpawnZone({ minX: -CHI_HALF - 10, maxX: CHI_HALF + 10, minZ: -CHI_HALF - 30, maxZ: zS + 3 });
  addNoSpawnZone({ minX: R.x - R.half - 3, maxX: R.x + R.half + 3, minZ: R.top, maxZ: R.foot + 2 });
  return { fills, gapObstacles, walk };
}

/** The wall snaking on up the mountain behind (far off, not reachable), with watchtowers on the crests. */
function buildMountainWall(scene: THREE.Scene): void {
  const pts: [number, number][] = [[CHI_HALF + 8, WALL.z], [84, -58], [100, -74], [112, -96], [130, -112], [150, -126]];
  const west: [number, number][] = [[-96, -84], [-112, -100], [-128, -110], [-150, -122]];
  const seg = new THREE.BoxGeometry(1, 1, 1);
  const m4: THREE.Matrix4[] = [];
  const towers: THREE.Vector3[] = [];
  const lay = (line: [number, number][]) => {
    for (let i = 0; i < line.length - 1; i++) {
      const [ax, az] = line[i];
      const [bx, bz] = line[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      const n = Math.ceil(L / 2);
      const yaw = Math.atan2(-(bz - az), bx - ax);
      for (let k = 0; k < n; k++) {
        const x = ax + ((bx - ax) * (k + 0.5)) / n;
        const z = az + ((bz - az) * (k + 0.5)) / n;
        const y = chinaGroundY(x, z);
        m4.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y + 1.2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), new THREE.Vector3(L / n + 0.4, 4.2, 4)));
      }
      if (i > 0) towers.push(new THREE.Vector3(ax, chinaGroundY(ax, az), az));
    }
  };
  lay(pts);
  lay(west);
  const im = new THREE.InstancedMesh(seg, mat(0x9a958a), m4.length);
  m4.forEach((m, i) => im.setMatrixAt(i, m));
  im.castShadow = true;
  scene.add(im);
  for (const t of towers) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(6, 7, 6), mat(0x8d887c));
    b.position.set(t.x, t.y + 2.5, t.z);
    scene.add(b);
  }
}

// ---------------------------------------------------------------- the palace
function buildPalace(scene: THREE.Scene, obstacles: Obstacle[]): void {
  const P = PALACE;
  const cx = (P.x0 + P.x1) / 2;
  const w = P.x1 - P.x0;
  const d = P.z1 - P.z0;
  // the white marble terrace with a balustrade, stairs in the middle of the south side
  const terrace = new THREE.Mesh(new THREE.BoxGeometry(w, P.base, d), mat(0xece8de));
  terrace.position.set(cx, P.base / 2, (P.z0 + P.z1) / 2);
  terrace.castShadow = terrace.receiveShadow = true;
  scene.add(terrace);
  for (let k = 0; k < 4; k++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(5, (P.base * (k + 1)) / 4, 0.5), mat(0xe2ded2));
    st.position.set(cx, (P.base * (k + 1)) / 8, P.z1 + 1.75 - k * 0.5);
    scene.add(st);
  }
  // the great hall: red columns, red walls with golden lattice windows, a golden roof with two tiers
  const hw = w - 4;
  const hd = d - 4;
  const hallH = 4.6;
  const walls = new THREE.Mesh(new THREE.BoxGeometry(hw - 1.4, hallH, hd - 1.4), mat(0xb0262b));
  walls.position.set(cx, P.base + hallH / 2, (P.z0 + P.z1) / 2);
  walls.castShadow = true;
  scene.add(walls);
  const red = mat(0xc92a2a);
  for (let i = 0; i < 8; i++) {
    const x = P.x0 + 2 + (i * hw) / 7;
    for (const z of [P.z0 + 2, P.z1 - 2]) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, hallH, 10), red);
      c.position.set(x, P.base + hallH / 2, z);
      scene.add(c);
    }
  }
  const lattice = mat(0xf2c94c, { metalness: 0.3, roughness: 0.5 });
  for (let i = 0; i < 5; i++) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.6, 0.06), lattice);
    win.position.set(P.x0 + 3.6 + i * 2.7, P.base + 1.8, P.z1 - 2.68);
    scene.add(win);
  }
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.8, 3.2, 0.08), mat(0x7a1b1b));
  door.position.set(cx, P.base + 1.6, P.z1 - 2.66);
  scene.add(door);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(hw + 0.6, 0.6, hd + 0.6), mat(0x2f6fb3)); // painted blue-green beams
  beam.position.set(cx, P.base + hallH + 0.3, (P.z0 + P.z1) / 2);
  scene.add(beam);
  const roof1 = chineseRoof(hw + 3, hd + 3, 1.2, 0xf0b429);
  roof1.position.set(cx, P.base + hallH + 0.55, (P.z0 + P.z1) / 2);
  scene.add(roof1);
  const upper = new THREE.Mesh(new THREE.BoxGeometry(hw - 4, 1.4, hd - 3), mat(0xb0262b));
  upper.position.set(cx, P.base + hallH + 2.2, (P.z0 + P.z1) / 2);
  scene.add(upper);
  const roof2 = chineseRoof(hw - 1, hd - 0.5, 2.0, 0xf0b429);
  roof2.position.set(cx, P.base + hallH + 2.85, (P.z0 + P.z1) / 2);
  scene.add(roof2);
  // two guardian lions at the foot of the stairs
  for (const s of [-1, 1]) {
    const lion = new THREE.Group();
    const bronze = mat(0x6b5a3a, { metalness: 0.5, roughness: 0.45 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.8, 1.1), mat(0xd9d4c7));
    base.position.y = 0.4;
    lion.add(base);
    const bodyM = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), bronze);
    bodyM.scale.set(0.9, 1.1, 1.1);
    bodyM.position.set(0, 1.25, 0.05);
    lion.add(bodyM);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), bronze);
    head.position.set(0, 1.85, -0.15);
    lion.add(head);
    const mane = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.12, 6, 12), bronze);
    mane.position.set(0, 1.85, -0.05);
    lion.add(mane);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), bronze);
    ball.position.set(0.18 * s, 0.95, -0.45);
    lion.add(ball);
    lion.position.set(cx + s * 4, 0, P.z1 + 2.6);
    lion.rotation.y = Math.PI;
    scene.add(lion);
    obstacles.push({ minX: cx + s * 4 - 0.6, maxX: cx + s * 4 + 0.6, minZ: P.z1 + 2, maxZ: P.z1 + 3.2 });
  }
  obstacles.push({ minX: P.x0, maxX: P.x1, minZ: P.z0, maxZ: P.z1 + 2 });
  addNoSpawnZone({ minX: P.x0 - 1, maxX: P.x1 + 1, minZ: P.z0 - 1, maxZ: P.z1 + 4 });
}

// ---------------------------------------------------------------- the bell pavilion
function buildBellPavilion(scene: THREE.Scene, obstacles: Obstacle[]): THREE.Group {
  const B = BELL;
  const red = mat(0xc92a2a);
  for (const [dx, dz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 3.6, 8), red);
    c.position.set(B.x + dx, 1.8, B.z + dz);
    scene.add(c);
    obstacles.push({ minX: B.x + dx - 0.25, maxX: B.x + dx + 0.25, minZ: B.z + dz - 0.25, maxZ: B.z + dz + 0.25 });
  }
  const roof = chineseRoof(4.8, 4.8, 1.3, 0x2f5f3a);
  roof.position.set(B.x, 3.6, B.z);
  scene.add(roof);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.2, 0.2), mat(0x7a1b1b));
  beam.position.set(B.x, 3.4, B.z);
  scene.add(beam);
  // the big bronze bell (it swings when rung: chinaplay.ts)
  const bell = new THREE.Group();
  bell.position.set(B.x, 3.3, B.z);
  const bronze = mat(0x8a6d3b, { metalness: 0.6, roughness: 0.35 });
  const prof = [new THREE.Vector2(0.01, 0), new THREE.Vector2(0.45, -0.05), new THREE.Vector2(0.55, -0.6), new THREE.Vector2(0.62, -1.5), new THREE.Vector2(0.7, -1.62), new THREE.Vector2(0.01, -1.62)];
  const shell = new THREE.Mesh(new THREE.LatheGeometry(prof, 18), bronze);
  shell.castShadow = true;
  bell.add(shell);
  for (const y of [-0.5, -1.1]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.6 + (y < -1 ? 0.04 : -0.04), 0.03, 4, 18), bronze);
    band.rotation.x = Math.PI / 2;
    band.position.y = y;
    bell.add(band);
  }
  scene.add(bell);
  obstacles.push({ minX: B.x - 0.8, maxX: B.x + 0.8, minZ: B.z - 0.8, maxZ: B.z + 0.8, height: 1.7 });
  addNoSpawnZone({ minX: B.x - 3, maxX: B.x + 3, minZ: B.z - 3, maxZ: B.z + 3 });
  return bell;
}

// ---------------------------------------------------------------- the silk house
function buildSilkHouse(scene: THREE.Scene, obstacles: Obstacle[]): void {
  const S = SILK;
  const cx = (S.x0 + S.x1) / 2;
  const cz = (S.z0 + S.z1) / 2;
  const w = S.x1 - S.x0;
  const d = S.z1 - S.z0;
  const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d), mat(0xb8a48a));
  floor.position.set(cx, 0.15, cz);
  floor.receiveShadow = true;
  scene.add(floor);
  const back = new THREE.Mesh(new THREE.BoxGeometry(w, 3.4, 0.3), mat(0xefe6d6));
  back.position.set(cx, 1.85, S.z0 + 0.15);
  back.castShadow = true;
  scene.add(back);
  for (const x of [S.x0 + 0.15, S.x1 - 0.15]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3.4, d), mat(0xefe6d6));
    side.position.set(x, 1.85, cz);
    scene.add(side);
  }
  const red = mat(0xa8322d);
  for (let i = 0; i < 4; i++) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 3.4, 8), red);
    c.position.set(S.x0 + 0.5 + (i * (w - 1)) / 3, 1.85, S.z1 - 0.3);
    scene.add(c);
  }
  const roof = chineseRoof(w + 2.4, d + 2.4, 1.6, 0x3d4a5c, 0x2b3340);
  roof.position.set(cx, 3.55, cz);
  scene.add(roof);
  // a low wooden railing at the front with an opening in the middle (she looks in; the silk is out in front)
  obstacles.push({ minX: S.x0, maxX: S.x1, minZ: S.z0, maxZ: S.z1, height: 2.8 });
  addNoSpawnZone({ minX: S.x0 - 1, maxX: S.x1 + 1, minZ: S.z0 - 1, maxZ: S.z1 + 4 });
}

// ---------------------------------------------------------------- the paper workshop
function buildPaperYard(scene: THREE.Scene, obstacles: Obstacle[]): void {
  // the drying wall: white plaster on a brick plinth, a little tiled roof on top; sheets dry on its south face
  const D = DRY;
  const len = D.x1 - D.x0;
  const wall = new THREE.Mesh(new THREE.BoxGeometry(len, D.h, 0.35), mat(0xd9c7a3));
  wall.position.set((D.x0 + D.x1) / 2, D.h / 2, D.z - 0.175);
  wall.castShadow = true;
  scene.add(wall);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(len + 0.1, 0.4, 0.45), mat(0x8d8a80));
  plinth.position.set((D.x0 + D.x1) / 2, 0.2, D.z - 0.175);
  scene.add(plinth);
  const cap = chineseRoof(len + 0.8, 1.1, 0.35, 0x3d4a5c, 0x2b3340);
  cap.position.set((D.x0 + D.x1) / 2, D.h, D.z - 0.175);
  scene.add(cap);
  // three sheets already drying
  const sheet = mat(0xfffdf5, { roughness: 1, emissive: 0x302e28 });
  for (const dx of [0.6, 3.6]) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.9), sheet);
    s.position.set(D.x0 + dx, 1.45, D.z + 0.01);
    scene.add(s);
  }
  obstacles.push({ minX: D.x0, maxX: D.x1, minZ: D.z - 0.4, maxZ: D.z + 0.05 });
  // the shed behind: bamboo bundles, the stone mortar where the bark is pounded
  const shed = new THREE.Mesh(new THREE.BoxGeometry(6, 2.6, 3.2), mat(0xd9c7a3));
  shed.position.set(PAPER.x, 1.3, PAPER.z + 5.6);
  shed.castShadow = true;
  scene.add(shed);
  const roof = chineseRoof(7.2, 4.4, 1.1, 0x3d4a5c, 0x2b3340);
  roof.position.set(PAPER.x, 2.6, PAPER.z + 5.6);
  scene.add(roof);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.9, 0.05), mat(0x5c4630));
  door.position.set(PAPER.x, 0.95, PAPER.z + 3.98);
  scene.add(door);
  obstacles.push({ minX: PAPER.x - 3, maxX: PAPER.x + 3, minZ: PAPER.z + 4, maxZ: PAPER.z + 7.2 });
  const bamboo = mat(0x9bbf5a);
  for (let i = 0; i < 9; i++) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 5), bamboo);
    b.rotation.z = Math.PI / 2;
    b.position.set(PAPER.x - 3.4, 0.15 + Math.floor(i / 3) * 0.1, PAPER.z + 2.4 + (i % 3) * 0.11);
    scene.add(b);
  }
  obstacles.push({ minX: PAPER.x - 4.7, maxX: PAPER.x - 2.1, minZ: PAPER.z + 2.1, maxZ: PAPER.z + 2.9, height: 0.6 });
  addNoSpawnZone({ minX: PAPER.x - 5, maxX: D.x1 + 2, minZ: D.z - 2, maxZ: PAPER.z + 8 });
}

// ---------------------------------------------------------------- the rice terraces
function buildRice(scene: THREE.Scene, obstacles: Obstacle[]): THREE.Texture {
  const R = RICE;
  const bands = R.steps.length;
  const dz = (R.z1 - R.z0) / bands;
  const water = paddyTex();
  const earth = mat(0x8a6f4a);
  const tufts: THREE.Matrix4[] = [];
  const r = rng(61);
  R.steps.forEach((h, k) => {
    const z0 = R.z0 + k * dz;
    const z1 = z0 + dz;
    const dyke = new THREE.Mesh(new THREE.BoxGeometry(R.x1 - R.x0, h, dz), earth);
    dyke.position.set((R.x0 + R.x1) / 2, h / 2, (z0 + z1) / 2);
    dyke.receiveShadow = true;
    scene.add(dyke);
    // the field: two paddies per step, each with a raised earth rim
    for (let p = 0; p < 2; p++) {
      const x0 = R.x0 + 0.6 + p * ((R.x1 - R.x0) / 2);
      const x1 = x0 + (R.x1 - R.x0) / 2 - 1.2;
      const wm = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, dz - 1.2), new THREE.MeshStandardMaterial({ map: water, color: 0xbfe0d8, roughness: 0.15, metalness: 0.1 }));
      wm.rotation.x = -Math.PI / 2;
      wm.position.set((x0 + x1) / 2, h + 0.02, (z0 + z1) / 2);
      scene.add(wm);
      for (let i = 0; i < 70; i++) {
        const tx = x0 + 0.5 + ((i % 10) / 9) * (x1 - x0 - 1);
        const tz = z0 + 1.1 + (Math.floor(i / 10) / 6) * (dz - 2.2);
        if (r() < 0.12) continue;
        tufts.push(new THREE.Matrix4().compose(new THREE.Vector3(tx + (r() - 0.5) * 0.3, h + 0.02, tz + (r() - 0.5) * 0.3), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r() * 3, 0)), new THREE.Vector3(1, 0.8 + r() * 0.5, 1)));
      }
    }
  });
  const tuftGeo = new THREE.ConeGeometry(0.16, 0.55, 5);
  tuftGeo.translate(0, 0.27, 0);
  const tm = new THREE.InstancedMesh(tuftGeo, mat(0x74b816), tufts.length);
  tufts.forEach((m, i) => tm.setMatrixAt(i, m));
  scene.add(tm);
  obstacles.push({ minX: R.x0, maxX: R.x1, minZ: R.z0, maxZ: R.z1, height: 1.0 });
  addNoSpawnZone({ minX: R.x0 - 1, maxX: R.x1 + 1, minZ: R.z0 - 1, maxZ: R.z1 + 1 });
  return water;
}

// ---------------------------------------------------------------- the festival square
function buildSquare(scene: THREE.Scene, obstacles: Obstacle[]): THREE.Object3D[] {
  const F = FEST;
  const t = slabTex('#b5523b');
  t.repeat.set(F.r / 2, F.r / 2);
  const pave = new THREE.Mesh(new THREE.CircleGeometry(F.r, 40), new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 }));
  pave.rotation.x = -Math.PI / 2;
  pave.position.set(F.x, 0.015, F.z);
  pave.receiveShadow = true;
  scene.add(pave);
  // lantern posts round the square, strings of lanterns between them (the lanterns sway: chinaplay.ts)
  const swing: THREE.Object3D[] = [];
  const n = 10;
  const posts: THREE.Vector3[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.3;
    const x = F.x + Math.cos(a) * (F.r + 0.6);
    const z = F.z + Math.sin(a) * (F.r + 0.6);
    // leave the way in from the north path open
    if (Math.abs(x - 7) < 2.5 && z < F.z) continue;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 4.2, 6), mat(0xa8322d));
    post.position.set(x, 2.1, z);
    scene.add(post);
    obstacles.push({ minX: x - 0.2, maxX: x + 0.2, minZ: z - 0.2, maxZ: z + 0.2 });
    posts.push(new THREE.Vector3(x, 4.1, z));
    const top = lantern(1.1);
    top.position.set(x, 3.7, z);
    scene.add(top);
    swing.push(top);
  }
  for (let i = 0; i < posts.length; i++) {
    const a = posts[i];
    const b = posts[(i + 1) % posts.length];
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 8; k++) {
      const u = k / 8;
      pts.push(new THREE.Vector3().lerpVectors(a, b, u).setY(a.y - Math.sin(u * Math.PI) * 0.8));
    }
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x3b2a1a })));
    for (const u of [0.3, 0.7]) {
      const l = lantern(0.6);
      l.position.copy(new THREE.Vector3().lerpVectors(a, b, u).setY(a.y - Math.sin(u * Math.PI) * 0.8 - 0.35));
      scene.add(l);
      swing.push(l);
    }
  }
  return swing;
}

// ---------------------------------------------------------------- houses, trees
/** A Chinese house: grey brick walls, a dark tiled curved roof, a red door with two lanterns. Faces +Z. */
function house(w: number, d: number, wall: number): THREE.Group {
  const g = new THREE.Group();
  const h = 2.8;
  const walls = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(wall));
  walls.position.y = h / 2;
  walls.castShadow = walls.receiveShadow = true;
  g.add(walls);
  const roof = chineseRoof(w + 1.4, d + 1.4, 1.2, 0x3d4a5c, 0x2b3340);
  roof.position.y = h;
  g.add(roof);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.9, 0.05), mat(0xa8322d));
  door.position.set(0, 0.95, d / 2 + 0.02);
  g.add(door);
  const dark = mat(0x3a2a1e);
  for (const s of [-1, 1]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.6, 0.05), dark);
    win.position.set(s * w * 0.3, 1.7, d / 2 + 0.02);
    g.add(win);
    const l = lantern(0.5);
    l.position.set(s * 0.8, 2.3, d / 2 + 0.25);
    g.add(l);
  }
  return g;
}
function pine(seed: number, s = 1): THREE.Group {
  const g = new THREE.Group();
  const r = rng(seed);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.25, 3.2, 6), mat(0x6b4f35));
  trunk.position.y = 1.6;
  trunk.rotation.z = (r() - 0.5) * 0.2;
  g.add(trunk);
  const leaf = mat(0x2f5a2e);
  for (let k = 0; k < 3; k++) {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.2 - k * 0.3, 1.5 - k * 0.3, 0.45, 8), leaf);
    pad.position.set((r() - 0.5) * 0.8, 2.6 + k * 0.8, (r() - 0.5) * 0.8);
    pad.castShadow = true;
    g.add(pad);
  }
  g.scale.setScalar(s);
  return g;
}
/** Mulberry tree (the silkworms eat its leaves): a round, bright green crown. */
export function mulberry(seed: number): THREE.Group {
  const g = new THREE.Group();
  const r = rng(seed);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.8, 6), mat(0x7a5a3e));
  trunk.position.y = 0.9;
  g.add(trunk);
  const leaf = mat(0x5c9e31);
  for (let k = 0; k < 3; k++) {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9 + r() * 0.3, 0), leaf);
    b.position.set((r() - 0.5) * 1, 2.1 + r() * 0.5, (r() - 0.5) * 1);
    b.castShadow = true;
    g.add(b);
  }
  return g;
}
/** Plum tree in blossom (New Year). */
function plum(seed: number): THREE.Group {
  const g = new THREE.Group();
  const r = rng(seed);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.18, 1.8, 5), mat(0x4a3324));
  trunk.position.y = 0.9;
  trunk.rotation.z = (r() - 0.5) * 0.4;
  g.add(trunk);
  const pink = mat(0xf7a8c4);
  for (let k = 0; k < 4; k++) {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6 + r() * 0.25, 0), pink);
    b.position.set((r() - 0.5) * 1.4, 2.0 + r() * 0.6, (r() - 0.5) * 1.4);
    g.add(b);
  }
  return g;
}
function bambooClump(seed: number): THREE.Group {
  const g = new THREE.Group();
  const r = rng(seed);
  const m = mat(0x7fb342);
  for (let i = 0; i < 7; i++) {
    const h = 3.5 + r() * 2;
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, h, 5), m);
    c.position.set((r() - 0.5) * 0.9, h / 2, (r() - 0.5) * 0.9);
    c.rotation.z = (r() - 0.5) * 0.15;
    g.add(c);
    const leaves = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.4, 5), mat(0x5c940d));
    leaves.position.set(c.position.x, h - 0.3, c.position.z);
    g.add(leaves);
  }
  return g;
}

export interface ChinaWorld extends World {
  /** The stone course of each gap in the wall (hidden until she fills it) and the obstacle that stops her there. */
  fills: THREE.Group[];
  gapObstacles: Obstacle[];
  /** Textures to animate (the paddies shimmer). */
  flows: { tex: THREE.Texture; v: number }[];
  /** Lanterns that sway in the breeze. */
  lanterns: THREE.Object3D[];
  bell: THREE.Group;
  banner: THREE.Object3D | null;
}

export function createChinaWorld(scene: THREE.Scene, city: City): ChinaWorld {
  scene.background = new THREE.Color(city.sky);
  scene.fog = new THREE.Fog(0xe8ece8, 90, 330);
  scene.add(chinaSky());
  const hemi = new THREE.HemisphereLight(0xf4f8ff, 0x5f7350, 1.5);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff3dc, 2.4);
  sun.position.set(40, 80, 30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -(CHI_HALF + 14);
  sc.right = CHI_HALF + 14;
  sc.top = CHI_HALF + 14;
  sc.bottom = -(CHI_HALF + 14);
  sc.near = 1;
  sc.far = 260;
  scene.add(sun);

  const ground = groundMesh();
  ground.name = 'ground';
  scene.add(ground);

  const obstacles: Obstacle[] = [];
  setNoSpawnZones([]);
  setPlayArea(CHI_HALF);
  const e = CHI_HALF;
  obstacles.push({ minX: -e - 20, maxX: -e, minZ: -e - 20, maxZ: e + 20 });
  obstacles.push({ minX: e, maxX: e + 20, minZ: -e - 20, maxZ: e + 20 });
  obstacles.push({ minX: -e - 20, maxX: e + 20, minZ: -e - 20, maxZ: WALL.z - WALL.half - WALL.edge - 1.5 }); // behind the wall
  obstacles.push({ minX: -e - 20, maxX: e + 20, minZ: e, maxZ: e + 20 });

  // paths of beaten earth
  const dirt = mat(0xc2a878, { roughness: 1 });
  for (const [x0, x1, z0, z1] of PATHS) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), dirt);
    p.rotation.x = -Math.PI / 2;
    p.position.set((x0 + x1) / 2, 0.012, (z0 + z1) / 2);
    p.receiveShadow = true;
    scene.add(p);
  }

  const wall = buildWall(scene, obstacles);
  buildMountainWall(scene);
  buildPalace(scene, obstacles);
  const bell = buildBellPavilion(scene, obstacles);
  buildSilkHouse(scene, obstacles);
  buildPaperYard(scene, obstacles);
  const paddy = buildRice(scene, obstacles);
  const lanterns = buildSquare(scene, obstacles);

  // --- the village: houses; pines, plum trees in blossom, mulberries by the silk house, bamboo by the paper workshop
  const r = rng(67);
  const placed: { x: number; z: number; w: number; d: number }[] = [];
  const walls = [0x9a9a94, 0xb8b2a6, 0xd9cdb4, 0xa8a196];
  for (let i = 0, n = 0; i < 1500 && n < 18; i++) {
    const x = (r() * 2 - 1) * (CHI_HALF - 7);
    const z = (r() * 2 - 1) * (CHI_HALF - 7);
    const w = 5 + Math.floor(r() * 3) * 1.2;
    const d = 4 + Math.floor(r() * 2) * 1.2;
    if (!clearOf(x, z, Math.max(w, d) / 2 + 1.5)) continue;
    if (placed.some((p) => Math.abs(p.x - x) < (p.w + w) / 2 + 3.5 && Math.abs(p.z - z) < (p.d + d) / 2 + 3.5)) continue;
    const g = house(w, d, walls[Math.floor(r() * walls.length)]);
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
  const tree = (t: THREE.Group, x: number, z: number, solid = true) => {
    t.position.set(x, chinaGroundY(x, z), z);
    scene.add(t);
    if (solid) obstacles.push({ minX: x - 0.4, maxX: x + 0.4, minZ: z - 0.4, maxZ: z + 0.4 });
  };
  for (let i = 0, n = 0; i < 1500 && n < 44; i++) {
    const x = (r() * 2 - 1) * (CHI_HALF + 34);
    const z = -40 + r() * (CHI_HALF + 74);
    const inside = Math.max(Math.abs(x), Math.abs(z)) < CHI_HALF;
    if (inside) {
      if (!clearOf(x, z, 1.5)) continue;
      if (placed.some((p) => Math.abs(p.x - x) < p.w / 2 + 2.5 && Math.abs(p.z - z) < p.d / 2 + 2.5)) continue;
      placed.push({ x, z, w: 1.5, d: 1.5 });
    }
    tree(n % 4 === 3 ? plum(i + 3) : pine(i + 5, 0.9 + r() * 0.4), x, z, inside);
    n++;
  }
  // pines up the mountain behind the wall
  for (let i = 0; i < 40; i++) {
    const x = (r() * 2 - 1) * 120;
    const z = -62 - r() * 60;
    tree(pine(i + 91, 1.2 + r() * 0.6), x, z, false);
  }
  for (const [x, z] of [[31, -14], [46, -14], [30, -29], [47, -29], [50, -21], [28, -21]] as const) tree(mulberry(Math.round(x * 7 + z)), x, z);
  for (const [x, z] of [[-40.5, 15], [-40.5, 21], [-23, 14]] as const) tree(bambooClump(Math.round(x * 3 - z)), x, z);
  for (const [x, z] of [[-6, 22], [18, 34], [-6, 54], [20, 55]] as const) tree(plum(Math.round(x * 5 + z)), x, z);

  return {
    ground,
    hemi,
    sun,
    obstacles,
    interactables: [],
    buildings: new Set(),
    clearArea() {},
    update() {},
    heightAt: chinaHeight,
    walkable: wall.walk,
    fills: wall.fills,
    gapObstacles: wall.gapObstacles,
    flows: [{ tex: paddy, v: 0.02 }],
    lanterns,
    bell,
    banner: scene.getObjectByName('banner') ?? null,
  };
}
