import * as THREE from 'three';
import type { City } from './cities';
import { mat, rng } from './dino-models';
import { addNoSpawnZone, setNoSpawnZones, setPlayArea } from './spawn';
import { SPAWN, type Obstacle, type World } from './world';

/**
 * Season 2, level 8 — a Idade de Ouro árabe (Bagdade, há cerca de 1200 anos — docs/season2.md): the Casa da Sabedoria
 * (a walled library round a courtyard with a fountain of lions, as in the Alhambra), the observatory with its great
 * quadrant and the astrolabe, the spiral minaret, the spice market (souk) with its stalls, carpets and lanterns, the
 * storyteller's corner, the rocks of the desert with the thieves' cave ("Abre-te, Sésamo!"), the camel ride, the river
 * Tigris on the east and the dunes all round. This file builds the scenery; baghdadplay.ts brings it to life.
 *
 * Layout (she arrives at SPAWN (7, 7) facing +X, the time machine right behind her):
 *   Casa da Sabedoria NW · spiral minaret + mosque N · observatory NE · the camel's loop W · the souk S (street along X)
 *   with the storyteller at its east end and the three hanging carpets at its west end · the cave in the rocks SW ·
 *   the Tigris E.
 */

export const BGD_HALF = 66;
export const BGD_MACHINE = { x: SPAWN.x - 8, z: SPAWN.z } as const;

/** The Casa da Sabedoria: a walled courtyard (outer walls x0..x1, z0..z1, thickness WALL_T), gate in the middle of the south wall. */
export const CASA = { x0: -56, x1: -20, z0: -60, z1: -28, h: 5, t: 1, gate: 4 } as const;
export const CASA_GATE_X = (CASA.x0 + CASA.x1) / 2;
/** The great hall along the north side of the courtyard (closed; a dome on top). */
export const HALL = { x0: -50, x1: -26, z0: CASA.z0 + CASA.t, z1: -52, h: 6.5, domeR: 4.2 } as const;
/** The courtyard fountain of lions (as in the Alhambra). */
export const FOUNTAIN = { x: CASA_GATE_X, z: -42, r: 1.7 } as const;
/** Bookcases against the west wall (x0..x1 deep, along z0..z1), under a little wooden roof. */
export const SHELVES = { x0: CASA.x0 + CASA.t, x1: CASA.x0 + CASA.t + 0.7, z0: -50, z1: -31, h: 2.5, n: 6 } as const;
/** The lectern with the book of numerals (the treasure), in front of the bookcases. */
export const LECTERN = { x: -50.6, z: -43 } as const;
/** The pile of books to put away (on the floor next to the bookcase with the gap). */
export const BOOK_PILE = { x: -52.6, z: -34.2 } as const;
/** The gap on the last bookcase where the books go back. */
export const BOOK_GAP = { x: SHELVES.x1 - 0.32, z: -33.6, y: 1.32 } as const;
export const LIBRARIAN = { x: -51.8, z: -37.4 } as const;
/** The sábio who does sums with her (sand board), on the east side of the courtyard. */
export const COUNTER = { x: -25.5, z: -40 } as const;

/** The observatory: a round paved terrace with a low parapet (open to the south), the great quadrant on a meridian wall. */
export const OBS = { x: 40, z: -40, r: 10 } as const;
export const QUADRANT = { x: 40, z0: -50, z1: -43.4, h: 7 } as const;
export const ASTROLABE = { x: 35.6, z: -36.4 } as const;
export const ASTRONOMER = { x: 37.6, z: -38.2 } as const;
export const ARMILLARY = { x: 46, z: -37 } as const;
export const OBS_HOUSE = { x0: 47, x1: 54, z0: -53, z1: -46 } as const;

/** The spiral minaret (like the Malwiya of the Abbasids) and the mosque beside it. */
export const MINARET = { x: 2, z: -50, r: 4.4, h: 20 } as const;
export const MOSQUE = { x0: 9, x1: 25, z0: -59, z1: -47, h: 5.5 } as const;

/** The souk: a street along X (z0..z1) between two rows of stalls. */
export const SOUK = { x0: -31, x1: 24, z0: 26, z1: 32 } as const;
export const SOUK_Z = (SOUK.z0 + SOUK.z1) / 2;
/** Stall centres on the north row (z = SOUK.z0 − 2.6) and the south row (z = SOUK.z1 + 2.6). Each stall is 5 m wide. */
export const STALLS_N = [-27, -20, -13, -6, 12, 19] as const;
export const STALLS_S = [-27, -20, -13, -6, 1, 8, 15] as const;
export const STALL_W = 5;
export const STALL_D = 3.4;
/** Which stall is which (a north-row x): spices · tea and dates · lanterns · the flying carpets. */
export const SPICE_X = -20;
export const TEA_X = -13;
export const LANTERN_X = -6;
export const CARPET_X = 12;

/** The storyteller's corner at the east end of the souk: he sits facing west; her cushion in front of him. */
export const STORY = { x: 31, z: SOUK_Z } as const;
export const CUSHION = { x: 27.9, z: SOUK_Z } as const;

/** The three hanging carpets at the west end of the souk (they face +X): the thief hides behind HIDE_RIGHT. */
export const HIDES = [{ x: -36, z: 24 }, { x: -36, z: SOUK_Z }, { x: -36, z: 35 }] as const;
export const HIDE_RIGHT = 2;
export const HIDE_W = 2.4;

/** The rocks with the thieves' cave (SW): the chamber inside, the passage and the stone door in the north face. */
export const ROCK = { x0: -62, x1: -42, z0: 48, z1: 66 } as const;
export const CAVE = { x0: -55.5, x1: -47.5, z0: 51.2, z1: 58.5, h: 3.4 } as const;
export const DOOR = { x: -51.5, z: ROCK.z0, w: 2.4, h: 2.6 } as const;
export const LAMP_SPOT = { x: -51.5, z: 56.2 } as const;

/** The camel: it waits at the station, then walks a loop (an ellipse) in the open sand to the west. */
export const CAMEL = { x: -34.5, z: 2, cx: -47, cz: 2, rx: 12.5, rz: 13 } as const;
/** The river Tigris along the east (beyond the play area's east edge EAST). */
export const EAST = 58;
/** Other people: the doctor, the child with the little rug. */
export const DOCTOR = { x: -12, z: 46 } as const;
export const RUG_KID = { x: 16, z: 15 } as const;

/** Flat ground everywhere she walks (the dunes are outside the play area). */
export function baghdadHeight(): number {
  return 0;
}

/** Places the thieves never go: inside the Casa da Sabedoria, the cave, the storyteller's corner, the observatory. */
export function baghdadBlocked(x: number, z: number): boolean {
  if (x > CASA.x0 - 1 && x < CASA.x1 + 1 && z > CASA.z0 - 1 && z < CASA.z1 + 1.5) return true;
  if (x > ROCK.x0 - 1 && x < ROCK.x1 + 1 && z > ROCK.z0 - 2 && z < ROCK.z1) return true;
  if (Math.hypot(x - (STORY.x - 2), z - STORY.z) < 7.5) return true;
  if (Math.hypot(x - OBS.x, z - OBS.z) < OBS.r + 1) return true;
  return false;
}

/** The ground outside the play area: dunes to the west, south and north; the river bed to the east. */
export function baghdadGroundY(x: number, z: number): number {
  if (x > EAST + 3) {
    // the far bank of the Tigris and the palm groves beyond it
    if (x < EAST + 40) return -1.2;
    return Math.min(2, (x - EAST - 40) * 0.12) - 1.2 + 0.3 * Math.sin(z * 0.08);
  }
  if (x > EAST) return -1.2 * ((x - EAST) / 3);
  const edge = Math.max(-x, Math.abs(z)) - BGD_HALF - 4;
  if (edge <= 0) return 0;
  const k = Math.min(1, edge / 60);
  const dune = 3 + 2.2 * Math.sin(x * 0.09 + z * 0.05) + 1.6 * Math.sin(x * 0.17 - z * 0.13 + 1.2) + Math.sin(z * 0.23);
  return Math.max(0, k * (6 + dune * 2.2) * Math.min(1, edge / 10));
}

const KEEP_CLEAR: { x: number; z: number; r: number }[] = [
  { x: SPAWN.x, z: SPAWN.z, r: 10 },
  { x: BGD_MACHINE.x, z: BGD_MACHINE.z, r: 5 },
  { x: STORY.x - 2, z: STORY.z, r: 8 },
  { x: DOCTOR.x, z: DOCTOR.z, r: 5 },
  { x: RUG_KID.x, z: RUG_KID.z, r: 4 },
  { x: MINARET.x, z: MINARET.z, r: MINARET.r + 4 },
];
const inRect = (x: number, z: number, x0: number, x1: number, z0: number, z1: number, m = 0) => x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m;
/** Paths of baked brick: [x0, x1, z0, z1]. */
export const PATHS: [number, number, number, number][] = [
  [5.5, 8.5, -44, SOUK.z0], // north–south, from the minaret to the souk
  [-39.5, 5.5, -26, -23], // west, to the Casa da Sabedoria
  [CASA_GATE_X - 1.5, CASA_GATE_X + 1.5, -28, -23], // to its gate
  [8.5, 41.5, 2, 5], // east
  [38.5, 41.5, -29, 2], // to the observatory
  [-33, 5.5, 2, 5], // west, to the camel
];
const clearOf = (x: number, z: number, extra = 0) =>
  KEEP_CLEAR.every((c) => Math.hypot(x - c.x, z - c.z) > c.r + extra) &&
  !inRect(x, z, CASA.x0, CASA.x1, CASA.z0, CASA.z1, 3 + extra) &&
  Math.hypot(x - OBS.x, z - OBS.z) > OBS.r + 3 + extra &&
  !inRect(x, z, OBS_HOUSE.x0, OBS_HOUSE.x1, OBS_HOUSE.z0, OBS_HOUSE.z1, 2 + extra) &&
  !inRect(x, z, MOSQUE.x0, MOSQUE.x1, MOSQUE.z0, MOSQUE.z1, 2 + extra) &&
  !inRect(x, z, -40, SOUK.x1 + 14, SOUK.z0 - STALL_D - 2, SOUK.z1 + STALL_D + 2, 1 + extra) &&
  !inRect(x, z, ROCK.x0, ROCK.x1, ROCK.z0, ROCK.z1, 3 + extra) &&
  !inRect(x, z, -56, -34, 33, 49, extra) && // the thief's run from the carpets to the cave
  !inRect(x, z, CAMEL.cx - CAMEL.rx - 3, CAMEL.x + 3, CAMEL.cz - CAMEL.rz - 3, CAMEL.cz + CAMEL.rz + 3, extra) &&
  x < EAST - 3 - extra &&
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
/** Blue and turquoise tiles with an eight-pointed star (the geometric patterns of Islamic art). */
export function tileTex(): THREE.CanvasTexture {
  return canvasTex(128, 128, (g) => {
    g.fillStyle = '#f4ecd8';
    g.fillRect(0, 0, 128, 128);
    const star = (cx: number, cy: number, r: number, color: string) => {
      g.fillStyle = color;
      for (const a of [0, Math.PI / 4]) {
        g.save();
        g.translate(cx, cy);
        g.rotate(a);
        g.fillRect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4);
        g.restore();
      }
    };
    for (const [cx, cy] of [[0, 0], [128, 0], [0, 128], [128, 128], [64, 64]]) star(cx, cy, 34, '#1c5fb3');
    for (const [cx, cy] of [[0, 0], [128, 0], [0, 128], [128, 128], [64, 64]]) star(cx, cy, 20, '#2bb3a6');
    for (const [cx, cy] of [[64, 0], [0, 64], [128, 64], [64, 128]]) star(cx, cy, 14, '#f2c94c');
    g.strokeStyle = '#123a6b';
    g.lineWidth = 2;
    g.strokeRect(0, 0, 128, 128);
  }, [1, 1]);
}
/** Baked-brick paving (the paths, the souk street). */
function brickTex(color = '#c9a06b'): THREE.CanvasTexture {
  return canvasTex(128, 128, (g) => {
    g.fillStyle = '#8a6a44';
    g.fillRect(0, 0, 128, 128);
    const r = rng(5);
    for (let row = 0; row < 8; row++)
      for (let k = -1; k < 5; k++) {
        const c = new THREE.Color(color).multiplyScalar(0.88 + r() * 0.2);
        g.fillStyle = `#${c.getHexString()}`;
        g.fillRect(k * 32 + (row % 2) * 16 + 1, row * 16 + 1, 30, 14);
      }
  }, [1, 1]);
}
/** White marble slabs with a thin blue line (the courtyard, the observatory terrace). */
function marbleTex(): THREE.CanvasTexture {
  return canvasTex(128, 128, (g) => {
    g.fillStyle = '#7b8fa8';
    g.fillRect(0, 0, 128, 128);
    const r = rng(9);
    for (let y = 0; y < 2; y++)
      for (let x = 0; x < 2; x++) {
        const s = 232 + Math.floor(r() * 16);
        g.fillStyle = `rgb(${s},${s - 4},${s - 12})`;
        g.fillRect(x * 64 + 1.5, y * 64 + 1.5, 61, 61);
      }
  }, [1, 1]);
}
/** A carpet: deep red field, a golden border, a blue medallion in the middle (canvas; colours vary by seed). */
export function carpetTex(seed: number): THREE.CanvasTexture {
  const pal = [
    ['#a51d2d', '#f2c94c', '#1c3f8a', '#f8f1e0'],
    ['#1c3f8a', '#e8590c', '#a51d2d', '#f8f1e0'],
    ['#2b8a3e', '#f2c94c', '#a51d2d', '#fff3bf'],
    ['#7a2a6b', '#ffd43b', '#2bb3a6', '#f8f1e0'],
    ['#c2410c', '#1c3f8a', '#f2c94c', '#fff'],
  ][seed % 5];
  return canvasTex(128, 192, (g) => {
    const [field, border, med, light] = pal;
    g.fillStyle = border;
    g.fillRect(0, 0, 128, 192);
    g.fillStyle = field;
    g.fillRect(12, 12, 104, 168);
    g.strokeStyle = light;
    g.lineWidth = 3;
    g.strokeRect(17, 17, 94, 158);
    // the medallion: a diamond with a star in it
    g.fillStyle = med;
    g.beginPath();
    g.moveTo(64, 46);
    g.lineTo(100, 96);
    g.lineTo(64, 146);
    g.lineTo(28, 96);
    g.closePath();
    g.fill();
    g.fillStyle = border;
    g.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const rr = i % 2 ? 10 : 22;
      g.lineTo(64 + Math.cos(a) * rr, 96 + Math.sin(a) * rr);
    }
    g.closePath();
    g.fill();
    // little motifs in the corners and along the border
    g.fillStyle = light;
    for (const [x, y] of [[30, 34], [98, 34], [30, 158], [98, 158]]) g.fillRect(x - 5, y - 5, 10, 10);
    g.fillStyle = field;
    for (let y = 4; y < 192; y += 14) {
      g.fillRect(3, y, 6, 6);
      g.fillRect(119, y, 6, 6);
    }
  });
}
/** A pointed (two-centred) arch: width w, total height h; the straight sides go up to h − w·0.6. */
export function archShape(w: number, h: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const spring = h - w * 0.62;
  s.moveTo(-hw, 0);
  s.lineTo(-hw, spring);
  s.quadraticCurveTo(-hw, h - w * 0.15, 0, h);
  s.quadraticCurveTo(hw, h - w * 0.15, hw, spring);
  s.lineTo(hw, 0);
  s.lineTo(-hw, 0);
  return s;
}
/** A dark arched opening (door / window) to stick on a wall. */
export function archHole(w: number, h: number, color = 0x2b1d14): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.ShapeGeometry(archShape(w, h), 8), mat(color, { side: THREE.DoubleSide }));
  return m;
}
/** A dome (a little pointed: the top is pulled up) with a golden finial. */
export function dome(r: number, color: number, finial = 0xf2c94c): THREE.Group {
  const g = new THREE.Group();
  const geo = new THREE.SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / r;
    pos.setY(i, pos.getY(i) * (1 + 0.35 * y * y));
  }
  geo.computeVertexNormals();
  const d = new THREE.Mesh(geo, mat(color, { roughness: 0.45, metalness: 0.15 }));
  d.castShadow = true;
  g.add(d);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(r, r, r * 0.35, 20), mat(0xe8dcc0));
  drum.position.y = -r * 0.17;
  g.add(drum);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, r * 0.5, 6), mat(finial, { metalness: 0.6, roughness: 0.3 }));
  pole.position.y = r * 1.35 + r * 0.2;
  g.add(pole);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(r * 0.08, 10, 8), mat(finial, { metalness: 0.6, roughness: 0.3 }));
  ball.position.y = r * 1.35 + r * 0.25;
  g.add(ball);
  return g;
}
/** A brass lantern with coloured glass (hanging, origin at its hook). */
export function arabLantern(color = 0xffa94d, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const brass = mat(0xc9a13b, { metalness: 0.6, roughness: 0.35 });
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.34, 6), mat(color, { emissive: color, emissiveIntensity: 0.7, transparent: true, opacity: 0.9 }));
  glass.position.y = -0.34;
  g.add(glass);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.2, 6), brass);
  cap.position.y = -0.08;
  g.add(cap);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.08, 0.08, 6), brass);
  base.position.y = -0.55;
  g.add(base);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 6), brass);
  tip.position.y = -0.64;
  tip.rotation.x = Math.PI;
  g.add(tip);
  g.scale.setScalar(scale);
  return g;
}

function groundMesh(): THREE.Mesh {
  const g = new THREE.PlaneGeometry(560, 560, 160, 160);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const colors: number[] = [];
  const c = new THREE.Color();
  const r = rng(43);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = baghdadGroundY(x, z);
    pos.setY(i, y);
    const k = 0.93 + r() * 0.1;
    c.setRGB(0.86 * k, 0.72 * k, 0.5 * k); // sand
    // a little green by the river (palm groves) and on the far bank
    const green = x > EAST - 14 ? Math.min(1, (x - (EAST - 14)) / 10) : 0;
    if (green > 0) c.lerp(new THREE.Color(0.48 * k, 0.58 * k, 0.32 * k), green * (x > EAST + 40 ? 0.8 : x > EAST ? 0 : 0.55));
    if (x > EAST && x < EAST + 40) c.setRGB(0.55, 0.48, 0.36); // the river bed (under the water)
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
  m.receiveShadow = true;
  return m;
}

function baghdadSky(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(340, 32, 16);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vP;
      void main(){
        float h = clamp(vP.y, -0.2, 1.0);
        vec3 horizon = vec3(0.99, 0.9, 0.74);
        vec3 top = vec3(0.32, 0.6, 0.92);
        gl_FragColor = vec4(mix(horizon, top, smoothstep(0.0, 0.45, h)), 1.0);
      }`,
  });
  return new THREE.Mesh(geo, m);
}

// ---------------------------------------------------------------- the Casa da Sabedoria
interface CasaParts {
  /** Books on the shelves (instanced, coloured). */
  books: THREE.InstancedMesh;
  /** The water of the fountain (the ripples move: baghdadplay). */
  water: THREE.Mesh[];
  /** The jets from the lions' mouths. */
  jets: THREE.Object3D[];
}
const WALL_C = 0xe6cfa3;
function buildCasa(scene: THREE.Scene, obstacles: Obstacle[], tiles: THREE.Texture): CasaParts {
  const C = CASA;
  const wallM = mat(WALL_C, { roughness: 0.95 });
  const tileBand = (w: number) => {
    const t = tiles.clone();
    t.needsUpdate = true;
    t.repeat.set(w / 0.8, 1);
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 });
  };
  const wall = (x0: number, x1: number, z0: number, z1: number, h = C.h) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, h, z1 - z0), wallM);
    m.position.set((x0 + x1) / 2, h / 2, (z0 + z1) / 2);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    obstacles.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1 });
    // a band of tiles along the top, inside and out, and little crenellations (merlons) on top
    const long = Math.max(x1 - x0, z1 - z0);
    const along = x1 - x0 > z1 - z0;
    const band = new THREE.Mesh(new THREE.BoxGeometry(along ? long : x1 - x0 + 0.04, 0.5, along ? z1 - z0 + 0.04 : long), tileBand(long));
    band.position.set((x0 + x1) / 2, h - 0.6, (z0 + z1) / 2);
    scene.add(band);
  };
  const t = C.t;
  const gx = CASA_GATE_X;
  wall(C.x0, C.x1, C.z0, C.z0 + t); // north
  wall(C.x0, C.x0 + t, C.z0, C.z1); // west
  wall(C.x1 - t, C.x1, C.z0, C.z1); // east
  wall(C.x0, gx - C.gate / 2, C.z1 - t, C.z1); // south, west of the gate
  wall(gx + C.gate / 2, C.x1, C.z1 - t, C.z1); // south, east of the gate
  // merlons (instanced) along the tops of the walls
  const merlonGeo = new THREE.ConeGeometry(0.32, 0.6, 4);
  const mm: THREE.Matrix4[] = [];
  const addMerlons = (x0: number, z0: number, x1: number, z1: number) => {
    const L = Math.hypot(x1 - x0, z1 - z0);
    for (let s = 0.6; s < L - 0.3; s += 1.2) mm.push(new THREE.Matrix4().makeTranslation(x0 + ((x1 - x0) * s) / L, C.h + 0.3, z0 + ((z1 - z0) * s) / L));
  };
  addMerlons(C.x0, C.z0 + t / 2, C.x1, C.z0 + t / 2);
  addMerlons(C.x0 + t / 2, C.z0, C.x0 + t / 2, C.z1);
  addMerlons(C.x1 - t / 2, C.z0, C.x1 - t / 2, C.z1);
  addMerlons(C.x0, C.z1 - t / 2, gx - C.gate / 2, C.z1 - t / 2);
  addMerlons(gx + C.gate / 2, C.z1 - t / 2, C.x1, C.z1 - t / 2);
  const mer = new THREE.InstancedMesh(merlonGeo, wallM, mm.length);
  mm.forEach((m, i) => mer.setMatrixAt(i, m));
  scene.add(mer);
  // the gate: a tall portal (pishtaq) with a pointed arch framed in blue tiles
  const portal = new THREE.Group();
  portal.position.set(gx, 0, C.z1);
  for (const s of [-1, 1]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.6, 7.6, 1.8), wallM);
    pier.position.set(s * (C.gate / 2 + 0.8), 3.8, -0.4);
    pier.castShadow = true;
    portal.add(pier);
    obstacles.push({ minX: gx + s * (C.gate / 2 + 0.8) - 0.8, maxX: gx + s * (C.gate / 2 + 0.8) + 0.8, minZ: C.z1 - 1.3, maxZ: C.z1 + 0.5 });
  }
  const top = new THREE.Mesh(new THREE.BoxGeometry(C.gate + 3.2, 2.2, 1.8), wallM);
  top.position.set(0, 6.5, -0.4);
  portal.add(top);
  // the tile frame round the opening: two side strips and a band above the arch
  for (const s of [-1, 1]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(1.0, 6.6, 0.1), tileBand(1.2));
    strip.position.set(s * (C.gate / 2 + 0.6), 3.9, 0.52);
    portal.add(strip);
  }
  const over = new THREE.Mesh(new THREE.BoxGeometry(C.gate + 2.2, 1.4, 0.1), tileBand(4));
  over.position.set(0, 6.5, 0.52);
  portal.add(over);
  // the opening stays open: only its outline is drawn (blue jambs and a pointed arch of blue tiles)
  for (const s of [-1, 1]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.25, 3.3, 0.12), mat(0x1c5fb3));
    jamb.position.set(s * (C.gate / 2 + 0.12), 1.65, 0.56);
    portal.add(jamb);
  }
  const arcPts: THREE.Vector3[] = [];
  const sh = archShape(C.gate + 0.25, 5.55).getPoints(24).filter((p) => p.y > 3.2);
  for (const p of sh) arcPts.push(new THREE.Vector3(p.x, p.y, 0.6));
  if (arcPts.length > 1) {
    const curve = new THREE.CatmullRomCurve3(arcPts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.13, 5), mat(0x1c5fb3));
    portal.add(tube);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(C.gate + 2.2, 1.6, 1.9), wallM);
  lintel.position.set(0, 6.3, -0.45);
  portal.add(lintel);
  scene.add(portal);

  // the courtyard: white marble with a blue border, four little water channels to the fountain
  const marble = marbleTex();
  marble.repeat.set((C.x1 - C.x0) / 2, (C.z1 - C.z0) / 2);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(C.x1 - C.x0 - 2 * t, C.z1 - C.z0 - 2 * t), new THREE.MeshStandardMaterial({ map: marble, roughness: 0.5 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set((C.x0 + C.x1) / 2, 0.015, (C.z0 + C.z1) / 2);
  floor.receiveShadow = true;
  scene.add(floor);
  const waterM = new THREE.MeshStandardMaterial({ color: 0x4fb0d8, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.85 });
  const water: THREE.Mesh[] = [];
  for (const [dx, dz, w, d] of [[0, -6.5, 0.45, 9], [0, 6.2, 0.45, 9], [-7.8, 0, 12, 0.45], [7.8, 0, 12, 0.45]] as const) {
    const ch = new THREE.Mesh(new THREE.PlaneGeometry(w, d), waterM);
    ch.rotation.x = -Math.PI / 2;
    ch.position.set(FOUNTAIN.x + dx, 0.03, FOUNTAIN.z + dz);
    scene.add(ch);
    const rim = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.25, d + 0.25), mat(0x9fb3c8));
    rim.rotation.x = -Math.PI / 2;
    rim.position.set(FOUNTAIN.x + dx, 0.022, FOUNTAIN.z + dz);
    scene.add(rim);
  }
  // the fountain of lions: a round basin of white marble on twelve little lions, water spouting from their mouths
  const F = FOUNTAIN;
  const fg = new THREE.Group();
  fg.position.set(F.x, 0, F.z);
  const white = mat(0xf1ede4, { roughness: 0.5 });
  const pool = new THREE.Mesh(new THREE.CylinderGeometry(F.r + 0.9, F.r + 1.0, 0.45, 28), white);
  pool.position.y = 0.22;
  fg.add(pool);
  const poolW = new THREE.Mesh(new THREE.CircleGeometry(F.r + 0.75, 28), waterM);
  poolW.rotation.x = -Math.PI / 2;
  poolW.position.y = 0.41;
  fg.add(poolW);
  water.push(poolW);
  const lionM = mat(0xe9e3d6, { roughness: 0.6 });
  const jets: THREE.Object3D[] = [];
  const jetM = new THREE.MeshStandardMaterial({ color: 0xbfe7ff, transparent: true, opacity: 0.7, roughness: 0.1 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const lion = new THREE.Group();
    lion.position.set(Math.cos(a) * 1.05, 0.4, Math.sin(a) * 1.05);
    lion.rotation.y = -a - Math.PI / 2; // facing outwards (its −Z out)
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.32, 0.55), lionM);
    body.position.y = 0.2;
    lion.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.3, 0.26), lionM);
    head.position.set(0, 0.42, -0.3);
    lion.add(head);
    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.12), mat(0xd9cfbd));
    mane.position.set(0, 0.42, -0.2);
    lion.add(mane);
    fg.add(lion);
    // the water jet: a little arc from the mouth out into the basin
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.78, -0.45), new THREE.Vector3(0, 0.95, -0.75), new THREE.Vector3(0, 0.45, -1.0));
    const jet = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.03, 4), jetM);
    lion.add(jet);
    jets.push(jet);
  }
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 0.5, 0.35, 16), white);
  bowl.position.y = 1.05;
  fg.add(bowl);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.7, 10), white);
  stem.position.y = 0.6;
  fg.add(stem);
  const bowlW = new THREE.Mesh(new THREE.CircleGeometry(1.2, 16), waterM);
  bowlW.rotation.x = -Math.PI / 2;
  bowlW.position.y = 1.23;
  fg.add(bowlW);
  water.push(bowlW);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.6, 6), jetM);
  spout.position.y = 1.5;
  fg.add(spout);
  jets.push(spout);
  scene.add(fg);
  obstacles.push({ minX: F.x - F.r - 1, maxX: F.x + F.r + 1, minZ: F.z - F.r - 1, maxZ: F.z + F.r + 1, height: 1.3 });

  // the great hall on the north side: a closed building with arched windows, a portal and a big green dome
  const H = HALL;
  const hall = new THREE.Mesh(new THREE.BoxGeometry(H.x1 - H.x0, H.h, H.z1 - H.z0), wallM);
  hall.position.set((H.x0 + H.x1) / 2, H.h / 2, (H.z0 + H.z1) / 2);
  hall.castShadow = hall.receiveShadow = true;
  scene.add(hall);
  obstacles.push({ minX: H.x0, maxX: H.x1, minZ: H.z0, maxZ: H.z1 });
  const hb = new THREE.Mesh(new THREE.BoxGeometry(H.x1 - H.x0 + 0.04, 0.6, 0.04), tileBand(H.x1 - H.x0));
  hb.position.set((H.x0 + H.x1) / 2, H.h - 0.7, H.z1 + 0.02);
  scene.add(hb);
  for (let i = 0; i < 7; i++) {
    const x = H.x0 + 2 + (i * (H.x1 - H.x0 - 4)) / 6;
    const big = i === 3;
    const win = archHole(big ? 2.4 : 1.3, big ? 4.2 : 2.6, big ? 0x5c3a1e : 0x2b1d14);
    win.position.set(x, big ? 0 : 1.2, H.z1 + 0.03);
    scene.add(win);
  }
  const d = dome(H.domeR, 0x2f9e8f);
  d.position.set((H.x0 + H.x1) / 2, H.h + H.domeR * 0.35, (H.z0 + H.z1) / 2);
  scene.add(d);
  // the arcade along the east side: pointed arches on slim columns (decoration against the wall)
  for (let i = 0; i < 8; i++) {
    const z = C.z0 + 9 + i * 2.6;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 3, 10), white);
    col.position.set(C.x1 - t - 1.6, 1.5, z);
    scene.add(col);
    obstacles.push({ minX: C.x1 - t - 1.8, maxX: C.x1 - t - 1.4, minZ: z - 0.2, maxZ: z + 0.2 });
  }
  const archRoof = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.5, 2.6 * 7 + 0.6), wallM);
  archRoof.position.set(C.x1 - t - 0.8, 3.25, C.z0 + 9 + 2.6 * 3.5);
  scene.add(archRoof);

  // the bookcases along the west wall (instanced books, coloured spines), a little wooden roof over them
  const S = SHELVES;
  const wood = mat(0x7a4f2a);
  const caseLen = (S.z1 - S.z0) / S.n;
  const bookSpots: THREE.Matrix4[] = [];
  const bookCols: THREE.Color[] = [];
  const r = rng(77);
  const spineCols = [0x9c2f2f, 0x1c3f8a, 0x2b8a3e, 0x7a4f2a, 0xc2410c, 0x5c3d7a, 0x8a6a44];
  for (let k = 0; k < S.n; k++) {
    const z0 = S.z0 + k * caseLen + 0.1;
    const z1 = z0 + caseLen - 0.2;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.1, S.h, z1 - z0), wood);
    back.position.set(S.x0 + 0.05, S.h / 2, (z0 + z1) / 2);
    scene.add(back);
    for (const z of [z0, z1]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(S.x1 - S.x0, S.h, 0.08), wood);
      side.position.set((S.x0 + S.x1) / 2, S.h / 2, z);
      scene.add(side);
    }
    for (let sh = 0; sh < 4; sh++) {
      const y = 0.1 + sh * 0.6;
      const board = new THREE.Mesh(new THREE.BoxGeometry(S.x1 - S.x0, 0.05, z1 - z0), wood);
      board.position.set((S.x0 + S.x1) / 2, y, (z0 + z1) / 2);
      scene.add(board);
      if (sh === 3) continue;
      // books on this shelf (the last bookcase keeps a gap on its middle shelf for the books she puts away)
      for (let z = z0 + 0.1; z < z1 - 0.1; ) {
        const th = 0.06 + r() * 0.05;
        const hh = 0.32 + r() * 0.16;
        const gap = k === S.n - 1 && sh === 2 && Math.abs(z - BOOK_GAP.z) < 0.45;
        if (!gap && r() > 0.05) {
          bookSpots.push(new THREE.Matrix4().compose(new THREE.Vector3(S.x1 - 0.32, y + 0.025 + hh / 2, z + th / 2), new THREE.Quaternion(), new THREE.Vector3(0.42, hh, th)));
          bookCols.push(new THREE.Color(spineCols[Math.floor(r() * spineCols.length)]));
        }
        z += th + 0.005;
      }
    }
    obstacles.push({ minX: S.x0, maxX: S.x1 + 0.1, minZ: z0 - 0.05, maxZ: z1 + 0.05 });
  }
  const books = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.8 }), bookSpots.length);
  bookSpots.forEach((m, i) => {
    books.setMatrixAt(i, m);
    books.setColorAt(i, bookCols[i]);
  });
  scene.add(books);
  const eave = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.12, S.z1 - S.z0 + 0.6), wood);
  eave.position.set(S.x0 + 0.65, S.h + 0.5, (S.z0 + S.z1) / 2);
  eave.rotation.z = -0.15;
  scene.add(eave);
  addNoSpawnZone({ minX: C.x0 - 1, maxX: C.x1 + 1, minZ: C.z0 - 1, maxZ: C.z1 + 2 });
  return { books, water, jets };
}

// ---------------------------------------------------------------- the observatory
function buildObservatory(scene: THREE.Scene, obstacles: Obstacle[]): THREE.Group {
  const O = OBS;
  const marble = marbleTex();
  marble.repeat.set(O.r, O.r);
  const terrace = new THREE.Mesh(new THREE.CircleGeometry(O.r, 40), new THREE.MeshStandardMaterial({ map: marble, roughness: 0.6 }));
  terrace.rotation.x = -Math.PI / 2;
  terrace.position.set(O.x, 0.02, O.z);
  terrace.receiveShadow = true;
  scene.add(terrace);
  // the low parapet round the terrace, open to the south (where the path arrives)
  const stone = mat(0xd8c3a0);
  const segs = 28;
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    if (Math.abs(a - Math.PI / 2) < 0.32) continue; // the opening (+Z)
    const x = O.x + Math.cos(a) * O.r;
    const z = O.z + Math.sin(a) * O.r;
    const b = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.6, 0.45), stone);
    b.position.set(x, 0.3, z);
    b.rotation.y = -a + Math.PI / 2;
    scene.add(b);
    obstacles.push({ minX: x - 0.7, maxX: x + 0.7, minZ: z - 0.7, maxZ: z + 0.7, height: 0.6 });
  }
  // the meridian wall with the great brass quadrant (a quarter circle with marks) on its east face
  const Q = QUADRANT;
  const w = new THREE.Mesh(new THREE.BoxGeometry(1.0, Q.h, Q.z1 - Q.z0), mat(0xe6cfa3));
  w.position.set(Q.x, Q.h / 2, (Q.z0 + Q.z1) / 2);
  w.castShadow = true;
  scene.add(w);
  obstacles.push({ minX: Q.x - 0.5, maxX: Q.x + 0.5, minZ: Q.z0, maxZ: Q.z1 });
  const R = Q.z1 - Q.z0 - 0.4;
  const arc = new THREE.Mesh(new THREE.TorusGeometry(R, 0.09, 6, 30, Math.PI / 2), mat(0xc9a13b, { metalness: 0.6, roughness: 0.3 }));
  arc.position.set(Q.x + 0.52, Q.h - 0.3, Q.z1 - 0.2);
  arc.rotation.y = Math.PI / 2;
  arc.rotation.z = Math.PI;
  scene.add(arc);
  for (let k = 0; k <= 9; k++) {
    const a = (k / 9) * (Math.PI / 2);
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.3, 0.04), mat(0x5c3d14));
    tick.position.set(Q.x + 0.53, Q.h - 0.3 - Math.sin(a) * (R - 0.15), Q.z1 - 0.2 - Math.cos(a) * (R - 0.15));
    tick.rotation.x = -a;
    scene.add(tick);
  }
  for (const k of [0, 1]) {
    const rad = new THREE.Mesh(new THREE.BoxGeometry(0.06, k ? R : 0.06, k ? 0.06 : R), mat(0xc9a13b, { metalness: 0.6, roughness: 0.3 }));
    rad.position.set(Q.x + 0.53, k ? Q.h - 0.3 - R / 2 : Q.h - 0.3, k ? Q.z1 - 0.2 : Q.z1 - 0.2 - R / 2);
    scene.add(rad);
  }
  // the little house of the astronomers with a dome
  const Hh = OBS_HOUSE;
  const house = new THREE.Mesh(new THREE.BoxGeometry(Hh.x1 - Hh.x0, 4, Hh.z1 - Hh.z0), mat(WALL_C));
  house.position.set((Hh.x0 + Hh.x1) / 2, 2, (Hh.z0 + Hh.z1) / 2);
  house.castShadow = true;
  scene.add(house);
  const dm = dome(2.6, 0x1c5fb3);
  dm.position.set((Hh.x0 + Hh.x1) / 2, 4 + 0.9, (Hh.z0 + Hh.z1) / 2);
  scene.add(dm);
  const door = archHole(1.2, 2.2);
  door.position.set(Hh.x0 - 0.02, 0, (Hh.z0 + Hh.z1) / 2);
  door.rotation.y = -Math.PI / 2;
  scene.add(door);
  obstacles.push({ minX: Hh.x0, maxX: Hh.x1, minZ: Hh.z0, maxZ: Hh.z1 });
  // the armillary sphere (brass rings round a little earth) on a pedestal — it turns (baghdadplay)
  const A = ARMILLARY;
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 1.0, 10), stone);
  ped.position.set(A.x, 0.5, A.z);
  scene.add(ped);
  obstacles.push({ minX: A.x - 0.5, maxX: A.x + 0.5, minZ: A.z - 0.5, maxZ: A.z + 0.5, height: 1.0 });
  const sphere = new THREE.Group();
  sphere.position.set(A.x, 1.9, A.z);
  const brass = mat(0xc9a13b, { metalness: 0.6, roughness: 0.3 });
  for (const [rx, ry] of [[0, 0], [Math.PI / 2, 0], [Math.PI / 2, Math.PI / 2], [0.41, 0]] as const) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.035, 6, 32), brass);
    ring.rotation.set(rx, ry, 0);
    sphere.add(ring);
  }
  const earth = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), mat(0x2b8a3e));
  sphere.add(earth);
  const axis = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.9, 5), brass);
  axis.rotation.z = 0.41;
  sphere.add(axis);
  scene.add(sphere);
  addNoSpawnZone({ minX: O.x - O.r - 1, maxX: Hh.x1 + 1, minZ: Hh.z0 - 1, maxZ: O.z + O.r + 1 });
  return sphere;
}

// ---------------------------------------------------------------- the spiral minaret and the mosque
function buildMinaret(scene: THREE.Scene, obstacles: Obstacle[], tiles: THREE.Texture): void {
  const M = MINARET;
  const brick = mat(0xd2a96e, { roughness: 0.95 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(M.r * 2 + 2, 1.2, M.r * 2 + 2), brick);
  base.position.set(M.x, 0.6, M.z);
  base.castShadow = base.receiveShadow = true;
  scene.add(base);
  // the cone, and the ramp that winds round it (a helix of steps) up to the little pavilion on top
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(1.3, M.r, M.h, 24), brick);
  cone.position.set(M.x, 1.2 + M.h / 2, M.z);
  cone.castShadow = true;
  scene.add(cone);
  const steps: THREE.Matrix4[] = [];
  const turns = 5;
  const n = 140;
  for (let i = 0; i < n; i++) {
    const u = i / n;
    const a = u * turns * Math.PI * 2;
    const y = 1.2 + u * M.h;
    const rr = M.r + (1.3 - M.r) * u + 0.45;
    steps.push(new THREE.Matrix4().compose(new THREE.Vector3(M.x + Math.cos(a) * rr, y, M.z + Math.sin(a) * rr), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -a, 0)), new THREE.Vector3(1, 1, 1)));
  }
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.35, 0.9), mat(0xc19459), steps.length);
  steps.forEach((m, i) => im.setMatrixAt(i, m));
  im.castShadow = true;
  scene.add(im);
  const pav = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 1.8, 12), brick);
  pav.position.set(M.x, 1.2 + M.h + 0.9, M.z);
  scene.add(pav);
  const cap = dome(1.2, 0x2f9e8f);
  cap.position.set(M.x, 1.2 + M.h + 2.0, M.z);
  scene.add(cap);
  obstacles.push({ minX: M.x - M.r - 1, maxX: M.x + M.r + 1, minZ: M.z - M.r - 1, maxZ: M.z + M.r + 1 });
  // the mosque: low walls, a row of arches, a big dome
  const Q = MOSQUE;
  const body = new THREE.Mesh(new THREE.BoxGeometry(Q.x1 - Q.x0, Q.h, Q.z1 - Q.z0), mat(WALL_C));
  body.position.set((Q.x0 + Q.x1) / 2, Q.h / 2, (Q.z0 + Q.z1) / 2);
  body.castShadow = body.receiveShadow = true;
  scene.add(body);
  obstacles.push({ minX: Q.x0, maxX: Q.x1, minZ: Q.z0, maxZ: Q.z1 });
  const t = tiles.clone();
  t.needsUpdate = true;
  t.repeat.set((Q.x1 - Q.x0) / 0.8, 1);
  const band = new THREE.Mesh(new THREE.BoxGeometry(Q.x1 - Q.x0 + 0.05, 0.6, Q.z1 - Q.z0 + 0.05), new THREE.MeshStandardMaterial({ map: t }));
  band.position.set((Q.x0 + Q.x1) / 2, Q.h - 0.6, (Q.z0 + Q.z1) / 2);
  scene.add(band);
  for (let i = 0; i < 5; i++) {
    const a = archHole(i === 2 ? 2 : 1.4, i === 2 ? 3.6 : 2.8);
    a.position.set(Q.x0 + 2 + i * ((Q.x1 - Q.x0 - 4) / 4), 0, Q.z1 + 0.02);
    scene.add(a);
  }
  const dm = dome(4.2, 0x2f9e8f);
  dm.position.set((Q.x0 + Q.x1) / 2, Q.h + 1.4, (Q.z0 + Q.z1) / 2);
  scene.add(dm);
  addNoSpawnZone({ minX: M.x - M.r - 2, maxX: Q.x1 + 1, minZ: Q.z0 - 1, maxZ: M.z + M.r + 2 });
}

// ---------------------------------------------------------------- the souk
interface SoukParts {
  /** Hanging lanterns along the street (they sway). */
  lanterns: THREE.Object3D[];
  /** Spice cones (instanced) and where they are (puffs of colour when the seller is tapped). */
  cones: { x: number; z: number; color: number }[];
}
const SPICES = [0xf2a516, 0xc92a2a, 0xe8590c, 0x8a5a2b, 0x5c940d, 0xf4d35e, 0x9c2f2f];
function stall(scene: THREE.Scene, obstacles: Obstacle[], x: number, north: boolean, awning: number): THREE.Group {
  // a stall: a back wall, a counter facing the street, a striped cloth awning over the counter (not over the street)
  const g = new THREE.Group();
  const zc = north ? SOUK.z0 - STALL_D / 2 : SOUK.z1 + STALL_D / 2;
  g.position.set(x, 0, zc);
  g.rotation.y = north ? 0 : Math.PI; // the open side faces the street (+Z for the north row)
  const wall = new THREE.Mesh(new THREE.BoxGeometry(STALL_W, 3, 0.3), mat(WALL_C));
  wall.position.set(0, 1.5, -STALL_D / 2 + 0.15);
  wall.castShadow = true;
  g.add(wall);
  for (const s of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.25, 3, STALL_D - 0.3), mat(WALL_C));
    side.position.set(s * (STALL_W / 2 - 0.12), 1.5, 0.15);
    g.add(side);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6), mat(0x7a4f2a));
    post.position.set(s * (STALL_W / 2 - 0.3), 1.3, STALL_D / 2 - 0.1);
    g.add(post);
  }
  const counter = new THREE.Mesh(new THREE.BoxGeometry(STALL_W - 0.6, 0.85, 0.8), mat(0x8a5a2b));
  counter.position.set(0, 0.42, STALL_D / 2 - 0.5);
  g.add(counter);
  // the awning: stripes of two colours
  const cloth = canvasTex(64, 16, (c) => {
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i % 2 ? '#fff4e0' : `#${new THREE.Color(awning).getHexString()}`;
      c.fillRect(i * 8, 0, 8, 16);
    }
  });
  const aw = new THREE.Mesh(new THREE.PlaneGeometry(STALL_W, STALL_D + 0.4), new THREE.MeshStandardMaterial({ map: cloth, side: THREE.DoubleSide, roughness: 0.9 }));
  aw.rotation.x = -Math.PI / 2 + 0.25;
  aw.position.set(0, 2.85, 0.1);
  g.add(aw);
  scene.add(g);
  const z0 = north ? SOUK.z0 - STALL_D : SOUK.z1;
  // she can't go behind the counter: the stall is a box (with the counter's front face at the street)
  obstacles.push({ minX: x - STALL_W / 2, maxX: x + STALL_W / 2, minZ: north ? z0 : z0 + 0.0, maxZ: north ? SOUK.z0 - 0.1 : z0 + STALL_D });
  return g;
}
function buildSouk(scene: THREE.Scene, obstacles: Obstacle[]): SoukParts {
  const S = SOUK;
  const pave = brickTex('#cfa676');
  pave.repeat.set((S.x1 + 14 - S.x0) / 2, (S.z1 - S.z0) / 2);
  const street = new THREE.Mesh(new THREE.PlaneGeometry(S.x1 + 14 - (S.x0 - 10), S.z1 - S.z0 + 2), new THREE.MeshStandardMaterial({ map: pave, roughness: 1 }));
  street.rotation.x = -Math.PI / 2;
  street.position.set((S.x1 + 14 + S.x0 - 10) / 2, 0.012, SOUK_Z);
  street.receiveShadow = true;
  scene.add(street);
  const awnings = [0xc92a2a, 0x1c7ed6, 0x2b8a3e, 0xe8590c, 0x7a2a6b, 0xf2a516];
  const cones: { x: number; z: number; color: number }[] = [];
  STALLS_N.forEach((x, i) => {
    const g = stall(scene, obstacles, x, true, awnings[i % awnings.length]);
    if (x === -27 || x === SPICE_X) {
      // spice stalls: rows of colourful cones on the counter and in sacks in front
      for (let k = 0; k < 6; k++) cones.push({ x: x - 1.9 + k * 0.76, z: SOUK.z0 - 0.5, color: SPICES[(k + i) % SPICES.length] });
    }
    void g;
  });
  STALLS_S.forEach((x, i) => {
    stall(scene, obstacles, x, false, awnings[(i + 3) % awnings.length]);
    if (x === -27 || x === 1) for (let k = 0; k < 6; k++) cones.push({ x: x - 1.9 + k * 0.76, z: SOUK.z1 + 0.5, color: SPICES[(k + i * 2) % SPICES.length] });
  });
  // the cones (instanced; per-instance colours) on a sack each
  const coneGeo = new THREE.ConeGeometry(0.28, 0.5, 10);
  coneGeo.translate(0, 0.25, 0);
  const coneIM = new THREE.InstancedMesh(coneGeo, new THREE.MeshStandardMaterial({ roughness: 1 }), cones.length);
  const sackIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.33, 0.3, 0.3, 10), mat(0xd9c3a0), cones.length);
  cones.forEach((c, i) => {
    coneIM.setMatrixAt(i, new THREE.Matrix4().makeTranslation(c.x, 1.1, c.z));
    coneIM.setColorAt(i, new THREE.Color(c.color));
    sackIM.setMatrixAt(i, new THREE.Matrix4().makeTranslation(c.x, 1.0, c.z));
  });
  scene.add(coneIM, sackIM);
  // strings of lanterns across the street (high, 3.8 m)
  const lanterns: THREE.Object3D[] = [];
  const cols = [0xffa94d, 0x69db7c, 0x4dabf7, 0xff6b6b, 0xda77f2];
  for (let x = S.x0 + 3; x < S.x1; x += 7.5) {
    const a = new THREE.Vector3(x, 3.9, S.z0 - 0.3);
    const b = new THREE.Vector3(x + 1.5, 3.9, S.z1 + 0.3);
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 8; k++) pts.push(new THREE.Vector3().lerpVectors(a, b, k / 8).setY(3.9 - Math.sin((k / 8) * Math.PI) * 0.5));
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x3b2a1a })));
    for (const u of [0.25, 0.5, 0.75]) {
      const l = arabLantern(cols[Math.floor((x + u * 10) % cols.length)], 0.8);
      l.position.copy(new THREE.Vector3().lerpVectors(a, b, u).setY(3.9 - Math.sin(u * Math.PI) * 0.5));
      scene.add(l);
      lanterns.push(l);
    }
  }
  addNoSpawnZone({ minX: S.x0 - 1, maxX: S.x1 + 1, minZ: S.z0 - STALL_D - 1, maxZ: S.z1 + STALL_D + 1 });
  return { lanterns, cones };
}

// ---------------------------------------------------------------- the rocks and the cave
interface CaveParts {
  door: THREE.Group;
  doorObstacle: Obstacle;
}
/** A lumpy rock block: a subdivided box whose vertices are pushed about (flat-shaded), so it looks hewn by nature. */
function rockBlock(w: number, h: number, d: number, seed: number, color = 0xb08a5e, inner = false): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d, Math.max(2, Math.round(w / 1.5)), Math.max(2, Math.round(h / 1.5)), Math.max(2, Math.round(d / 1.5)));
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const r = rng(seed);
  const seen = new Map<string, [number, number, number]>();
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
    let o = seen.get(key);
    if (!o) {
      const k = inner ? 0.18 : 0.45;
      o = [(r() - 0.5) * k, (r() - 0.5) * k, (r() - 0.5) * k];
      // the bottom stays on the ground
      if (pos.getY(i) < -h / 2 + 0.01) o[1] = 0;
      seen.set(key, o);
    }
    pos.setXYZ(i, pos.getX(i) + o[0], pos.getY(i) + o[1], pos.getZ(i) + o[2]);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 1, flatShading: true }));
  m.castShadow = m.receiveShadow = true;
  return m;
}
function buildCave(scene: THREE.Scene, obstacles: Obstacle[]): CaveParts {
  const R = ROCK;
  const C = CAVE;
  const top = C.h + 2.6;
  const put = (x0: number, x1: number, z0: number, z1: number, h: number, seed: number, solid = true) => {
    const m = rockBlock(x1 - x0, h, z1 - z0, seed);
    m.position.set((x0 + x1) / 2, h / 2, (z0 + z1) / 2);
    scene.add(m);
    if (solid) obstacles.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1 });
  };
  const px0 = DOOR.x - DOOR.w / 2;
  const px1 = DOOR.x + DOOR.w / 2;
  // the rock all round the chamber (west, east, south, and the north face either side of the passage)
  put(R.x0, C.x0, R.z0, R.z1, top - 0.4, 11);
  put(C.x1, R.x1, R.z0, R.z1, top - 0.8, 12);
  put(C.x0, C.x1, C.z1, R.z1, top, 13);
  put(C.x0, px0, R.z0, C.z0, top, 14);
  put(px1, C.x1, R.z0, C.z0, top, 15);
  // the roof over the chamber and over the passage
  const roof = rockBlock(C.x1 - C.x0 + 0.6, top - C.h, C.z1 - R.z0 + 0.6, 16);
  roof.position.set((C.x0 + C.x1) / 2, C.h + (top - C.h) / 2, (R.z0 + C.z1) / 2);
  scene.add(roof);
  // big boulders on top and around the outside (the look of a rocky hill in the desert)
  const r = rng(21);
  for (let i = 0; i < 14; i++) {
    const s = 2.5 + r() * 3.5;
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), new THREE.MeshStandardMaterial({ color: [0xb08a5e, 0xa07a50, 0xc29a6a][i % 3], roughness: 1, flatShading: true }));
    const onTop = i < 6;
    const x = onTop ? C.x0 + r() * (C.x1 - C.x0) : i % 2 ? R.x0 - 1 + r() * 3 : R.x1 - 2 + r() * 3;
    const z = onTop ? C.z0 + r() * (R.z1 - C.z0) : R.z0 + 4 + r() * (R.z1 - R.z0 - 4);
    b.position.set(x, onTop ? top + s * 0.2 : s * 0.5, z);
    b.rotation.set(r() * 3, r() * 3, r() * 3);
    b.castShadow = true;
    scene.add(b);
    if (!onTop) obstacles.push({ minX: x - s * 0.8, maxX: x + s * 0.8, minZ: z - s * 0.8, maxZ: z + s * 0.8 });
  }
  // the chamber's floor: dark sand, and a warm glow inside (the treasures glitter: baghdadplay)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(C.x1 - C.x0, C.z1 - R.z0), mat(0x8a6a44));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set((C.x0 + C.x1) / 2, 0.02, (R.z0 + C.z1) / 2);
  scene.add(floor);
  const glow = new THREE.PointLight(0xffc46b, 6, 9, 1.6);
  glow.position.set(LAMP_SPOT.x, 2.2, LAMP_SPOT.z - 1);
  scene.add(glow);
  // the stone door: a round slab in front of the passage (it rolls aside: baghdadplay)
  const door = new THREE.Group();
  door.position.set(DOOR.x, 0, DOOR.z - 0.35);
  const slab = new THREE.Mesh(new THREE.CylinderGeometry(DOOR.h / 2 + 0.25, DOOR.h / 2 + 0.25, 0.55, 14), new THREE.MeshStandardMaterial({ color: 0x9c7a52, roughness: 1, flatShading: true }));
  slab.rotation.x = Math.PI / 2;
  slab.position.y = DOOR.h / 2 + 0.15;
  slab.castShadow = true;
  door.add(slab);
  // a few carved marks on the door (a star) so it looks like a door, not a rock
  const star = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.06, 4, 8), mat(0x6b5236));
  star.position.set(0, DOOR.h / 2 + 0.15, -0.29);
  door.add(star);
  scene.add(door);
  const doorObstacle: Obstacle = { minX: px0 - 0.3, maxX: px1 + 0.3, minZ: DOOR.z - 0.7, maxZ: DOOR.z + 0.2 };
  obstacles.push(doorObstacle);
  addNoSpawnZone({ minX: R.x0 - 1, maxX: R.x1 + 1, minZ: R.z0 - 3, maxZ: R.z1 + 1 });
  return { door, doorObstacle };
}

// ---------------------------------------------------------------- the river Tigris
function buildRiver(scene: THREE.Scene, obstacles: Obstacle[]): { water: THREE.Mesh; boats: THREE.Group[] } {
  const tex = canvasTex(64, 64, (g) => {
    g.fillStyle = '#3f8fa8';
    g.fillRect(0, 0, 64, 64);
    const r = rng(13);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(220,240,255,${0.12 + r() * 0.3})`;
      g.fillRect(r() * 64, r() * 64, 2, 8 + r() * 10);
    }
  }, [10, 60]);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(40, 560), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.2, metalness: 0.1 }));
  water.rotation.x = -Math.PI / 2;
  water.position.set(EAST + 22, -0.45, 0);
  scene.add(water);
  obstacles.push({ minX: EAST, maxX: EAST + 60, minZ: -400, maxZ: 400 });
  // dhows: wooden boats with a triangular (lateen) sail, sailing up and down
  const boats: THREE.Group[] = [];
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.7, 5), mat(0x7a4f2a));
    hull.position.y = 0.1;
    b.add(hull);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.6, 4), mat(0x7a4f2a));
    bow.rotation.x = -Math.PI / 2;
    bow.position.set(0, 0.1, -3.2);
    b.add(bow);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 5, 6), mat(0x5c3d24));
    mast.position.y = 2.8;
    b.add(mast);
    const sh = new THREE.Shape();
    sh.moveTo(0, 0);
    sh.lineTo(3.2, 0.3);
    sh.lineTo(0.2, 4.4);
    sh.lineTo(0, 0);
    const sail = new THREE.Mesh(new THREE.ShapeGeometry(sh), mat(0xfff4e0, { side: THREE.DoubleSide }));
    sail.rotation.y = Math.PI / 2;
    sail.position.set(0, 0.9, 1.4);
    b.add(sail);
    b.position.set(EAST + 10 + i * 9, -0.3, -80 + i * 70);
    b.userData.speed = 1.2 + i * 0.4;
    scene.add(b);
    boats.push(b);
  }
  return { water, boats };
}

// ---------------------------------------------------------------- houses, palms
/** A house of sun-baked brick: flat roof with a low parapet, an arched door, little windows with wooden lattices. Faces +Z. */
function house(w: number, d: number, wall: number, seed: number): THREE.Group {
  const g = new THREE.Group();
  const r = rng(seed);
  const h = 3 + Math.floor(r() * 2) * 1.6;
  const walls = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(wall, { roughness: 1 }));
  walls.position.y = h / 2;
  walls.castShadow = walls.receiveShadow = true;
  g.add(walls);
  const par = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.4, d + 0.2), mat(new THREE.Color(wall).multiplyScalar(0.92).getHex()));
  par.position.y = h + 0.2;
  g.add(par);
  const door = archHole(1.1, 2.1, [0x2f6fb3, 0x2b8a3e, 0x7a4f2a][Math.floor(r() * 3)]);
  door.position.set(0, 0, d / 2 + 0.02);
  g.add(door);
  for (const s of [-1, 1]) {
    const win = archHole(0.6, 0.9, 0x3a2a1e);
    win.position.set(s * w * 0.3, h - 1.6, d / 2 + 0.02);
    g.add(win);
  }
  if (h > 4 && r() < 0.6) {
    // a wooden lattice balcony (mashrabiya)
    const bal = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 0.6), mat(0x7a4f2a));
    bal.position.set(0, h - 1.3, d / 2 + 0.3);
    g.add(bal);
  }
  if (r() < 0.3) {
    const dm = dome(Math.min(w, d) * 0.3, 0xe6cfa3, 0xc9a13b);
    dm.position.set(0, h + Math.min(w, d) * 0.1, 0);
    g.add(dm);
  }
  return g;
}
interface PalmSpot {
  x: number;
  z: number;
  s: number;
  lean: number;
  a: number;
}
/** Date palms: one InstancedMesh for the trunks (leaning, ringed), one for the fronds (8 per palm), one for the dates. */
function buildPalms(scene: THREE.Scene, spots: PalmSpot[]): void {
  const trunkGeo = new THREE.CylinderGeometry(0.2, 0.3, 1, 7, 5);
  trunkGeo.translate(0, 0.5, 0);
  const frondGeo = new THREE.ConeGeometry(0.35, 3.2, 4);
  frondGeo.translate(0, 1.6, 0);
  frondGeo.scale(1, 1, 0.25);
  const trunks = new THREE.InstancedMesh(trunkGeo, mat(0x8a6a44, { flatShading: true }), spots.length);
  const fronds = new THREE.InstancedMesh(frondGeo, mat(0x4f8a2b, { flatShading: true, side: THREE.DoubleSide }), spots.length * 8);
  const dates = new THREE.InstancedMesh(new THREE.SphereGeometry(0.28, 6, 5), mat(0xc2410c), spots.length);
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  spots.forEach((p, i) => {
    const h = 6.5 * p.s;
    e.set(Math.cos(p.a) * p.lean, 0, Math.sin(p.a) * p.lean);
    q.setFromEuler(e);
    trunks.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(p.x, 0, p.z), q, new THREE.Vector3(p.s, h, p.s)));
    const top = new THREE.Vector3(0, h, 0).applyQuaternion(q).add(new THREE.Vector3(p.x, 0, p.z));
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + p.a;
      const fq = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 1.75 + (k % 2) * 0.25)));
      fronds.setMatrixAt(i * 8 + k, new THREE.Matrix4().compose(top, fq, new THREE.Vector3(p.s, p.s, p.s)));
    }
    dates.setMatrixAt(i, new THREE.Matrix4().compose(top.clone().setY(top.y - 0.45 * p.s), q, new THREE.Vector3(p.s, p.s * 0.8, p.s)));
  });
  trunks.castShadow = fronds.castShadow = true;
  scene.add(trunks, fronds, dates);
}

export interface BaghdadWorld extends World {
  books: THREE.InstancedMesh;
  fountainWater: THREE.Mesh[];
  jets: THREE.Object3D[];
  armillary: THREE.Group;
  lanterns: THREE.Object3D[];
  cones: { x: number; z: number; color: number }[];
  door: THREE.Group;
  doorObstacle: Obstacle;
  river: THREE.Mesh;
  boats: THREE.Group[];
  /** Things too tall to fly over on the carpet (the minaret, the domes): [x0, x1, z0, z1, top]. */
  tall: { minX: number; maxX: number; minZ: number; maxZ: number; height: number }[];
}

export function createBaghdadWorld(scene: THREE.Scene, city: City): BaghdadWorld {
  scene.background = new THREE.Color(city.sky);
  scene.fog = new THREE.Fog(0xf3e3c4, 100, 340);
  scene.add(baghdadSky());
  const hemi = new THREE.HemisphereLight(0xfff6e6, 0x9c7a50, 1.5);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d0, 2.5);
  sun.position.set(40, 80, 30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -(BGD_HALF + 14);
  sc.right = BGD_HALF + 14;
  sc.top = BGD_HALF + 14;
  sc.bottom = -(BGD_HALF + 14);
  sc.near = 1;
  sc.far = 260;
  scene.add(sun);

  const ground = groundMesh();
  ground.name = 'ground';
  scene.add(ground);

  const obstacles: Obstacle[] = [];
  setNoSpawnZones([]);
  setPlayArea(BGD_HALF);
  const e = BGD_HALF;
  obstacles.push({ minX: -e - 20, maxX: -e, minZ: -e - 20, maxZ: e + 20 });
  obstacles.push({ minX: -e - 20, maxX: e + 20, minZ: -e - 20, maxZ: -e });
  obstacles.push({ minX: -e - 20, maxX: e + 20, minZ: e, maxZ: e + 20 });
  addNoSpawnZone({ minX: EAST - 3, maxX: EAST + 80, minZ: -200, maxZ: 200 });

  const tiles = tileTex();
  // paths of baked brick
  for (const [x0, x1, z0, z1] of PATHS) {
    const t = brickTex();
    t.repeat.set((x1 - x0) / 2, (z1 - z0) / 2);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), new THREE.MeshStandardMaterial({ map: t, roughness: 1 }));
    p.rotation.x = -Math.PI / 2;
    p.position.set((x0 + x1) / 2, 0.011, (z0 + z1) / 2);
    p.receiveShadow = true;
    scene.add(p);
  }

  const casa = buildCasa(scene, obstacles, tiles);
  const armillary = buildObservatory(scene, obstacles);
  buildMinaret(scene, obstacles, tiles);
  const souk = buildSouk(scene, obstacles);
  const cave = buildCave(scene, obstacles);
  const river = buildRiver(scene, obstacles);

  // --- the town: houses of baked brick; date palms everywhere, many along the river
  const r = rng(71);
  const placed: { x: number; z: number; w: number; d: number }[] = [];
  const walls = [0xe6cfa3, 0xd9b98a, 0xefdcb8, 0xd2a96e, 0xf1e3c6];
  for (let i = 0, n = 0; i < 2000 && n < 20; i++) {
    const x = (r() * 2 - 1) * (BGD_HALF - 7);
    const z = (r() * 2 - 1) * (BGD_HALF - 7);
    const w = 5 + Math.floor(r() * 3) * 1.2;
    const d = 4 + Math.floor(r() * 2) * 1.2;
    if (!clearOf(x, z, Math.max(w, d) / 2 + 1.5)) continue;
    if (placed.some((p) => Math.abs(p.x - x) < (p.w + w) / 2 + 3.5 && Math.abs(p.z - z) < (p.d + d) / 2 + 3.5)) continue;
    const g = house(w, d, walls[Math.floor(r() * walls.length)], i);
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
  const palms: PalmSpot[] = [];
  const palm = (x: number, z: number, solid: boolean) => {
    palms.push({ x, z, s: 0.85 + r() * 0.35, lean: 0.05 + r() * 0.12, a: r() * 6.28 });
    if (solid) obstacles.push({ minX: x - 0.35, maxX: x + 0.35, minZ: z - 0.35, maxZ: z + 0.35 });
  };
  for (let i = 0, n = 0; i < 2000 && n < 40; i++) {
    const x = (r() * 2 - 1) * (BGD_HALF - 3);
    const z = (r() * 2 - 1) * (BGD_HALF - 3);
    if (!clearOf(x, z, 1.5)) continue;
    if (placed.some((p) => Math.abs(p.x - x) < p.w / 2 + 2.5 && Math.abs(p.z - z) < p.d / 2 + 2.5)) continue;
    placed.push({ x, z, w: 1.5, d: 1.5 });
    palm(x, z, true);
    n++;
  }
  // along the river bank (inside, a row; and the far bank)
  for (let z = -60; z <= 60; z += 6 + r() * 4) {
    const x = EAST - 2 + r() * 1.5;
    if (Math.abs(z - 3.5) < 4) continue;
    palm(x, z, true);
  }
  for (let i = 0; i < 30; i++) palm(EAST + 42 + r() * 30, -120 + r() * 240, false);
  // palms in the dunes and round the storyteller and the souk ends
  for (let i = 0; i < 24; i++) {
    const a = r() * Math.PI * 2;
    const d = BGD_HALF + 10 + r() * 50;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (x > EAST - 5) continue;
    palm(x, z, false);
    palms[palms.length - 1].s *= 1;
  }
  for (const [x, z] of [[STORY.x + 3.2, STORY.z - 3.6], [STORY.x + 3.4, STORY.z + 3.8], [-40, 20], [-41, 38], [27, 20], [27, 39]] as const) palm(x, z, true);
  buildPalms(scene, palms);
  // sand dunes' little scrub bushes (instanced) in the open sand
  const scrub: THREE.Matrix4[] = [];
  for (let i = 0; i < 400 && scrub.length < 70; i++) {
    const x = (r() * 2 - 1) * (BGD_HALF - 2);
    const z = (r() * 2 - 1) * (BGD_HALF - 2);
    if (!clearOf(x, z, 0.5)) continue;
    if (placed.some((p) => Math.abs(p.x - x) < p.w / 2 + 1 && Math.abs(p.z - z) < p.d / 2 + 1)) continue;
    scrub.push(new THREE.Matrix4().compose(new THREE.Vector3(x, 0.15, z), new THREE.Quaternion(), new THREE.Vector3(1 + r(), 0.6 + r() * 0.5, 1 + r())));
  }
  const sm = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.35, 0), mat(0x8a9a4a, { flatShading: true }), scrub.length);
  scrub.forEach((m, i) => sm.setMatrixAt(i, m));
  scene.add(sm);

  const tall = [
    { minX: MINARET.x - MINARET.r - 1, maxX: MINARET.x + MINARET.r + 1, minZ: MINARET.z - MINARET.r - 1, maxZ: MINARET.z + MINARET.r + 1, height: MINARET.h + 5 },
    { minX: MOSQUE.x0 + 2, maxX: MOSQUE.x1 - 2, minZ: MOSQUE.z0 + 1, maxZ: MOSQUE.z1 - 1, height: MOSQUE.h + 1.4 + 4.2 * 1.6 },
    { minX: HALL.x0 + 6, maxX: HALL.x1 - 6, minZ: HALL.z0, maxZ: HALL.z1, height: HALL.h + HALL.domeR * 1.9 },
  ];

  return {
    ground,
    hemi,
    sun,
    obstacles,
    interactables: [],
    buildings: new Set(),
    clearArea() {},
    update() {},
    heightAt: baghdadHeight,
    books: casa.books,
    fountainWater: casa.water,
    jets: casa.jets,
    armillary,
    lanterns: souk.lanterns,
    cones: souk.cones,
    door: cave.door,
    doorObstacle: cave.doorObstacle,
    river: river.water,
    boats: river.boats,
    tall,
  };
}
