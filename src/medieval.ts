import * as THREE from 'three';
import type { City } from './cities';
import { mat, rng } from './dino-models';
import { Painter, profileGeo } from './landmarks-kit';
import { addNoSpawnZone, setNoSpawnZones, setPlayArea } from './spawn';
import { SPAWN, type Obstacle, type World } from './world';

/**
 * Season 2, level 10 — a Idade Média: cavaleiros e castelos (c. 500–1500 — docs/season2.md). A sunny late-summer day.
 * A stone castle with a moat and a drawbridge, a village of half-timbered houses, a windmill with a wheat field, a
 * monastery with its scriptorium (monks copying books by hand), the round church of the Templars (inspired by the
 * Charola of the Convento de Cristo in Tomar), the tournament lists with stands, striped tents and a tilt barrier,
 * a forest all round. This file builds the scenery; medievalplay.ts brings it to life.
 *
 * Layout (she arrives at SPAWN (7, 7) facing +X, the tournament lists straight ahead):
 *   the castle N (moat + drawbridge on its south side) · the lists E · the monastery W · the Templars' round church SW ·
 *   the windmill and the wheat field SE · the village and the market round the spawn · forest beyond.
 *
 * CONTRACT (medievalplay.ts and main.ts rely on these names — change them together).
 */

export const MED_HALF = 70;
export const MED_MACHINE = { x: SPAWN.x - 8, z: SPAWN.z } as const;

// ---------------------------------------------------------------- the castle (north)
/** The curtain wall (outer faces): x0..x1, z0..z1, height h, thickness t. The gate is in the middle of the south wall. */
export const CASTLE = { x0: -20, x1: 20, z0: -64, z1: -32, h: 7, t: 1.6 } as const;
/** Round corner towers (radius r, height h) at the four corners of the curtain wall. */
export const TOWER = { r: 3.2, h: 10 } as const;
/** The moat ring: water between the castle's outer face and `w` metres beyond it (the moat is an obstacle). */
export const MOAT = { w: 5, y: -0.9 } as const;
/** The gate through the south wall (x0..x1) — the drawbridge spans the moat in front of it, z from CASTLE.z1 to z1. */
export const GATE = { x0: -2.2, x1: 2.2 } as const;
/** Height of the gate opening (high enough for the chase camera to follow her through). */
export const GATE_H = 5.6;
export const BRIDGE = { x0: -2.2, x1: 2.2, z0: CASTLE.z1, z1: CASTLE.z1 + MOAT.w } as const;
/** The windlass (manivela) on the village side of the moat, east of the bridge: tap = the bridge goes up and down. */
export const WINDLASS = { x: 4.6, z: BRIDGE.z1 + 1.6 } as const;
/** The keep (torre de menagem) at the back of the courtyard: footprint centre and size (scenery, not climbed). */
export const KEEP = { x: 0, z: -54, w: 9, d: 7, h: 17 } as const;
/** The sword in the stone, in the middle of the courtyard (a treasure). */
export const SWORD_STONE = { x: 0, z: -43 } as const;
/** The great hall's well in the courtyard and the castle's cook (scenery/people). */
export const CASTLE_WELL = { x: -11, z: -40 } as const;

// ---------------------------------------------------------------- the tournament lists (east)
/** The field (fenced, opening at the west end, beside her start zone). The tilt barrier runs along X at z = LISTS.z. */
export const LISTS = { x0: 22, x1: 62, z0: -9, z1: 7, z: -1, tilt0: 28, tilt1: 56 } as const;
/** Her lane (south of the tilt, riding +X) and the opponent's (north of the tilt, riding −X). */
export const HER_LANE = LISTS.z + 1.15;
export const FOE_LANE = LISTS.z - 1.15;
/** The green start zone at the west end of her lane: walk in = she mounts her horse (white with a rainbow caparison). */
export const START_ZONE = { x0: 23.5, x1: 27, z0: HER_LANE - 1.6, z1: HER_LANE + 1.6 } as const;
/** Where her horse waits (facing +X) and where the opponent's waits at the far end (facing −X). */
export const HER_HORSE = { x: 25.5, z: HER_LANE } as const;
export const FOE_HORSE = { x: 58.5, z: FOE_LANE } as const;
/** The stands on the south side, outside the fence (people sitting, flags); the royal box in the middle. */
export const STANDS = { x0: 30, x1: 54, z0: 9, z1: 15, rows: 4 } as const;
export const ROYAL_BOX = { x: 42, z: 12 } as const;
/** The herald on a little platform by the tilt's middle, north side, outside the fence. */
export const HERALD = { x: 42, z: LISTS.z0 - 2.2 } as const;
/** Striped tents (pavilions) at both ends, outside the fence. */
export const TENTS: { x: number; z: number; c: number }[] = [
  { x: 18, z: -6, c: 0xc0392b }, { x: 17, z: 12, c: 0x2f5fa8 }, { x: 66, z: -6, c: 0x2b8a3e }, { x: 66, z: 4, c: 0xf2c94c },
];

// ---------------------------------------------------------------- the monastery (west)
/** The monastery: church (east–west), cloister south of it. The scriptorium is an enclosed hall entered from the east. */
export const CHURCH = { x0: -64, x1: -42, z0: -22, z1: -12, h: 8 } as const;
/** The church is enterable (Telmo 2026-12-15: "pode-se entrar na igreja? eu quero"): walls of thickness CHURCH_T, the door
 *  in the middle of the east front (z0..z1, 3 m high), the altar at the west end, the candle stand, the singing monks. */
export const CHURCH_T = 0.5;
export const CHURCH_DOOR = { z0: (CHURCH.z0 + CHURCH.z1) / 2 - 1.1, z1: (CHURCH.z0 + CHURCH.z1) / 2 + 1.1 } as const;
export const ALTAR = { x: CHURCH.x0 + 2.2, z: (CHURCH.z0 + CHURCH.z1) / 2 } as const;
export const CANDLES = { x: CHURCH.x1 - 2.4, z: CHURCH.z1 - 1.1 } as const; // (inside, by the door, north side)
export const CHOIR: { x: number; z: number }[] = [
  { x: CHURCH.x0 + 4.2, z: (CHURCH.z0 + CHURCH.z1) / 2 - 2.0 },
  { x: CHURCH.x0 + 4.2, z: (CHURCH.z0 + CHURCH.z1) / 2 + 2.0 },
  { x: CHURCH.x0 + 5.6, z: (CHURCH.z0 + CHURCH.z1) / 2 + 2.0 },
];
export const BELL_TOWER = { x: -39.5, z: -24.5, w: 4, h: 15 } as const;
/** The scriptorium (walls x0..x1, z0..z1, wall thickness t, ceiling height h); its door in the middle of the east wall. */
export const SCRIPTORIUM = { x0: -62, x1: -46, z0: -6, z1: 6, h: 4, t: 0.4 } as const;
export const SCRIPT_DOOR = { z0: -1.2, z1: 1.2 } as const;
/** Desks with monks copying (facing −X, a window over each); the lectern with the illuminated parchment (a treasure). */
export const DESKS: { x: number; z: number }[] = [
  { x: -57, z: -3.5 }, { x: -57, z: 3.5 }, { x: -52, z: -3.5 }, { x: -52, z: 3.5 },
];
export const LECTERN = { x: -59.5, z: 0 } as const;
/** The desk with the big blank letter she colours in gold (the illuminated letter: +3 once), the master monk beside it. */
export const LETTER_DESK = { x: -49, z: 3.8 } as const;
/** The cloister garden south of the church (scenery: arcades round a lawn with a fountain). */
export const CLOISTER = { x0: -64, x1: -44, z0: 9, z1: 25 } as const;

// ---------------------------------------------------------------- the Templars (south-west)
/** The round church (16 sides, white with red crosses, a dome) — its door faces east; two Templars beside it. */
export const ROUND_CHURCH = { x: -34, z: 44, r: 7.5, h: 9 } as const;
export const TEMPLARS: { x: number; z: number }[] = [{ x: -25.6, z: 41.8 }, { x: -25.6, z: 46.2 }];

// ---------------------------------------------------------------- the village, the mill
/** The windmill (stone tower, a conical roof, four sails facing south) and its door (south side). */
export const MILL = { x: 44, z: 48, r: 3.2, h: 9 } as const;
export const MILL_DOOR = { x: MILL.x, z: MILL.z + MILL.r + 0.8 } as const;
/** The cart with wheat sacks at the edge of the field (tap = a sack in her hands → walk to the mill door = flour). */
export const CART = { x: 26, z: 40 } as const;
export const WHEAT = { x0: 24, x1: 40, z0: 52, z1: 66 } as const;
/** The market stall (bread 1 · apples 1), facing −Z; the jester juggles beside it. */
export const STALL = { x: 18, z: 26 } as const;
export const JESTER = { x: 23, z: 23 } as const;
/** The village well, the troubadour with his lute by it, the falconer, children with wooden swords. */
export const WELL = { x: -6, z: 18 } as const;
export const TROUBADOUR = { x: -3, z: 21.5 } as const;
export const FALCONER = { x: -16, z: 30 } as const;
export const KIDS = { x: 4, z: 36 } as const;
/** A paddock with two horses (scenery), north of the stall, beside the lists' stands. */
export const PADDOCK = { x0: 27, x1: 37, z0: 18, z1: 26 } as const;

/** Roads of beaten earth/cobbles [x0, x1, z0, z1] (nothing is built on them). */
export const PATHS: [number, number, number, number][] = [
  [-2.2, 2.2, BRIDGE.z1, 8], // from the drawbridge south into the village
  [-40, 22, 5.2, 8.8], // west–east through the village: monastery door … lists' opening
  [5.2, 8.8, 8.8, 40], // south from the spawn to the kids and the mill road
  [8.8, 44, 36.5, 40], // east to the cart and the mill
  [-26, -2.2, 34, 37.5], // west to the round church
  [-26.5, -23, 37.5, 45], // … up to its door (east side)
  [-40.5, -37, -18.6, 5.2], // north to the church door (east gable)
  [-46, -40.5, -1.6, 1.6], // west to the scriptorium door
];

/** Flat ground everywhere she walks (the moat's water is below, walled off). */
export function medievalHeight(_x = 0, _z = 0): number {
  return 0;
}

/** The moat's outer bounds (the water ring and the castle inside). */
export const MOAT_OUT = { x0: CASTLE.x0 - MOAT.w, x1: CASTLE.x1 + MOAT.w, z0: CASTLE.z0 - MOAT.w, z1: CASTLE.z1 + MOAT.w } as const;

/** Places the black knights (and the guide) never go: inside the castle, the lists' field, the scriptorium, the round church, on the bridge. */
export function medievalBlocked(x: number, z: number): boolean {
  if (x > MOAT_OUT.x0 - 1 && x < MOAT_OUT.x1 + 1 && z > MOAT_OUT.z0 - 1 && z < MOAT_OUT.z1 + 1.5) return true;
  if (x > LISTS.x0 - 1 && x < LISTS.x1 + 1 && z > LISTS.z0 - 1 && z < LISTS.z1 + 1) return true;
  if (x > SCRIPTORIUM.x0 - 1 && x < SCRIPTORIUM.x1 + 1.5 && z > SCRIPTORIUM.z0 - 1 && z < SCRIPTORIUM.z1 + 1) return true;
  if (x > CHURCH.x0 - 1 && x < CHURCH.x1 + 1.5 && z > CHURCH.z0 - 1 && z < CHURCH.z1 + 1) return true;
  if (Math.hypot(x - ROUND_CHURCH.x, z - ROUND_CHURCH.z) < ROUND_CHURCH.r + 1.5) return true;
  return false;
}

export interface MedievalWorld extends World {
  /** The drawbridge: a pivot at the castle end (rotation.x lifts it; 0 = down, ~−1.35 = up) + its two chains. */
  bridge: THREE.Group;
  chains: THREE.Object3D[];
  /** The portcullis in the gate (position.y lifts it; 0 = down). Starts up. */
  portcullis: THREE.Object3D;
  /** The windlass's wheel/crank (rotation.z turns it). */
  crank: THREE.Object3D;
  /** The windmill's sails (rotation.z turns them; the axis faces south, +Z). */
  sails: THREE.Object3D;
  /** The stone with the sword in it: the sword alone (medievalplay pulls it out and flies it to her). */
  sword: THREE.Group;
  /** The illuminated parchment on the lectern (a treasure). */
  parchment: THREE.Group;
  /** The big letter on the letter desk: a canvas texture medievalplay paints in gold stroke by stroke. */
  letterCanvas: HTMLCanvasElement;
  letterTex: THREE.CanvasTexture;
  /** Pennants/flags on the castle towers and the lists (medievalplay waves them). */
  flags: THREE.Object3D[];
  /** The scriptorium's roof (hidden while she is inside, like the Vikings' longhouse). */
  scriptRoof: THREE.Object3D[];
  /** The church's roof and ceiling (hidden while she is inside). */
  churchRoof: THREE.Object3D[];
  /** The candle stand's flames (hidden until she lights them, one per tap). */
  candleFlames: THREE.Mesh[];
  /** Spectators in the stands (instanced or groups) — medievalplay makes them cheer (jump a little). */
  crowd: THREE.Object3D[];
  /** A soft glow sprite texture (treasures, the shield's centre). */
  glow: THREE.Texture;
  /** The obstacle over the moat where the bridge lies — NOT in `obstacles`: medievalplay pushes it while the bridge is up. */
  bridgeBlock: Obstacle;
  /** The bridge deck (a tap on it = walk there). */
  walkable: THREE.Object3D[];
}

// ================================================================ the builder

const STONE = 0x9c978c;
const STONE_D = 0x857f74;
const STONE_L = 0xb3ad9f;
const TIMBER = 0x4a3220;
const WOOD = 0x8a6038;
const WOOD_D = 0x6b4a2e;
const PLASTER = 0xf1ead8;
/** Roofs (Telmo 2026-12-15: nada de telhas cor de laranja): colmo nas casas, tabuinhas de madeira, lousa nos edifícios de pedra. */
const SHINGLE = 0x6f5a46;
const SLATE = 0x59626d;
const THATCH = 0xc9a24f;
const GOLD = 0xe0b13a;
const IRON = 0x3a3d42;
const DARK = 0x2a2420;

const inRect = (x: number, z: number, x0: number, x1: number, z0: number, z1: number, m = 0) => x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m;
const KEEP_CLEAR: { x: number; z: number; r: number }[] = [
  { x: SPAWN.x, z: SPAWN.z, r: 10 },
  { x: MED_MACHINE.x, z: MED_MACHINE.z, r: 5 },
  { x: STALL.x, z: STALL.z, r: 5 },
  { x: JESTER.x, z: JESTER.z, r: 4 },
  { x: WELL.x, z: WELL.z, r: 4 },
  { x: TROUBADOUR.x, z: TROUBADOUR.z, r: 3.5 },
  { x: FALCONER.x, z: FALCONER.z, r: 5 },
  { x: KIDS.x, z: KIDS.z, r: 6 },
  { x: CART.x, z: CART.z, r: 4 },
  { x: MILL.x, z: MILL.z, r: 8 },
  { x: MILL_DOOR.x, z: MILL_DOOR.z, r: 3 },
  { x: WINDLASS.x, z: WINDLASS.z, r: 3 },
  { x: ROUND_CHURCH.x, z: ROUND_CHURCH.z, r: ROUND_CHURCH.r + 5 },
  { x: HER_HORSE.x - 3, z: HER_HORSE.z + 6, r: 5 }, // the approach to the lists' opening
];
/** Free of everything built (for houses / trees), with an extra margin. */
function clearOf(x: number, z: number, extra = 0): boolean {
  if (!KEEP_CLEAR.every((c) => Math.hypot(x - c.x, z - c.z) > c.r + extra)) return false;
  if (inRect(x, z, MOAT_OUT.x0, MOAT_OUT.x1, MOAT_OUT.z0, MOAT_OUT.z1, 3 + extra)) return false;
  if (inRect(x, z, 14, 70, LISTS.z0 - 4, STANDS.z1 + 2, extra)) return false; // lists, stands, tents
  if (inRect(x, z, -68, -34, CHURCH.z0 - 5, CLOISTER.z1 + 3, extra)) return false; // the monastery
  if (inRect(x, z, PADDOCK.x0, PADDOCK.x1, PADDOCK.z0, PADDOCK.z1, 2 + extra)) return false;
  if (inRect(x, z, WHEAT.x0, WHEAT.x1, WHEAT.z0, WHEAT.z1, 2 + extra)) return false;
  if (PATHS.some(([x0, x1, z0, z1]) => inRect(x, z, x0, x1, z0, z1, 1.5 + extra))) return false;
  return true;
}

/** The ground (seen) out in the hills beyond the play area. */
function hillY(x: number, z: number): number {
  const edge = Math.max(Math.abs(x), Math.abs(z));
  if (edge <= MED_HALF + 4) return 0;
  const k = Math.min(1, (edge - MED_HALF - 4) / 70);
  const a = Math.atan2(z, x);
  return k * k * (22 + 8 * Math.sin(a * 4 + 0.6) + 5 * Math.sin(a * 9 + 2));
}

function groundMesh(): THREE.Mesh {
  const g = new THREE.PlaneGeometry(540, 540, 135, 135);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const colors: number[] = [];
  const c = new THREE.Color();
  const r = rng(53);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = hillY(x, z);
    pos.setY(i, y);
    const g0 = 0.88 + r() * 0.16;
    c.setRGB(0.42 * g0, 0.62 * g0, 0.26 * g0); // late-summer grass
    if (y > 3) c.lerp(new THREE.Color(0.24, 0.42, 0.2), Math.min(1, y / 16)); // the forest on the hills
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
  // the moat is a hole in the ground: no grass over the water ring (the castle's courtyard keeps it)
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMedW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMedW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    const f = (n: number) => n.toFixed(2);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMedW;')
      .replace(
        'void main() {',
        `void main() {
  if (vMedW.x > ${f(MOAT_OUT.x0)} && vMedW.x < ${f(MOAT_OUT.x1)} && vMedW.z > ${f(MOAT_OUT.z0)} && vMedW.z < ${f(MOAT_OUT.z1)} &&
      !(vMedW.x > ${f(CASTLE.x0)} && vMedW.x < ${f(CASTLE.x1)} && vMedW.z > ${f(CASTLE.z0)} && vMedW.z < ${f(CASTLE.z1)})) discard;`,
      );
  };
  const mesh = new THREE.Mesh(g, m);
  mesh.receiveShadow = true;
  return mesh;
}

function medSky(): THREE.Mesh {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vP;
      void main(){
        float h = clamp(vP.y, -0.2, 1.0);
        vec3 horizon = vec3(0.86, 0.93, 1.0);
        vec3 top = vec3(0.22, 0.52, 0.93);
        gl_FragColor = vec4(mix(horizon, top, smoothstep(0.0, 0.55, h)), 1.0);
      }`,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(340, 32, 16), m);
}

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
const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
/** Stripes (vertical bands) of two colours — awnings, tents, canopies. */
function stripes(a: number, b: number, n: number): THREE.CanvasTexture {
  return canvasTex(128, 32, (g) => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = hex(i % 2 ? b : a);
      g.fillRect((i * 128) / n, 0, 128 / n + 1, 32);
    }
  });
}
/** Beaten earth with pebbles (paths) / sand (the lists). */
function earthTex(base: string, dot: string, seed: number): THREE.CanvasTexture {
  return canvasTex(
    128,
    128,
    (g) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 128, 128);
      const r = rng(seed);
      for (let i = 0; i < 260; i++) {
        g.fillStyle = r() < 0.5 ? dot : 'rgba(255,255,255,0.18)';
        const s = 1 + r() * 3;
        g.fillRect(r() * 128, r() * 128, s, s);
      }
    },
    [1, 1],
  );
}

export function glowTex(): THREE.CanvasTexture {
  return canvasTex(64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 1, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.35, 'rgba(255,240,190,0.55)');
    gr.addColorStop(1, 'rgba(255,230,160,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
  });
}

/**
 * The illuminated letter on the letter desk (512×512): at progress 0 only the thin grey outlines of a decorated border
 * and a big capital "A"; as progress grows to 1 the blue panel behind the letter, the gold letter (from the bottom up)
 * and the red/green vine dots of the border are painted in. medievalplay calls it and sets letterTex.needsUpdate.
 */
export function drawLetter(g: CanvasRenderingContext2D, progress: number): void {
  const p = Math.max(0, Math.min(1, progress));
  const W = 512;
  const seg = (a: number, b: number) => Math.max(0, Math.min(1, (p - a) / (b - a)));
  g.save();
  g.clearRect(0, 0, W, W);
  g.fillStyle = '#f3e6c4';
  g.fillRect(0, 0, W, W);
  // parchment stains
  const r = rng(7);
  for (let i = 0; i < 40; i++) {
    g.fillStyle = 'rgba(180,140,80,0.06)';
    g.beginPath();
    g.arc(r() * W, r() * W, 10 + r() * 40, 0, Math.PI * 2);
    g.fill();
  }
  // the panel behind the letter (blue, red frame), revealed from the top down
  const P0 = 96;
  const P1 = 416;
  const kp = seg(0.0, 0.35);
  if (kp > 0) {
    g.save();
    g.beginPath();
    g.rect(0, P0, W, (P1 - P0) * kp);
    g.clip();
    g.fillStyle = '#2f5fb3';
    g.fillRect(P0, P0, P1 - P0, P1 - P0);
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 26; i++) g.fillRect(P0 + 12 + r() * (P1 - P0 - 24), P0 + 12 + r() * (P1 - P0 - 24), 3, 3);
    g.lineWidth = 14;
    g.strokeStyle = '#b8372b';
    g.strokeRect(P0 + 7, P0 + 7, P1 - P0 - 14, P1 - P0 - 14);
    g.restore();
  }
  // the gold letter, from the bottom up
  g.font = 'bold 300px Georgia, "Times New Roman", serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const kl = seg(0.3, 0.8);
  if (kl > 0) {
    g.save();
    g.beginPath();
    g.rect(0, P1 - (P1 - P0) * kl, W, (P1 - P0) * kl + 2);
    g.clip();
    const gr = g.createLinearGradient(0, P0, 0, P1);
    gr.addColorStop(0, '#fff1a8');
    gr.addColorStop(0.5, '#e0b13a');
    gr.addColorStop(1, '#b8861e');
    g.fillStyle = gr;
    g.fillText('A', W / 2, W / 2 + 18);
    g.restore();
  }
  // the border vine: dots and leaves round the page
  const kv = seg(0.75, 1);
  const dots = 36;
  for (let i = 0; i < dots; i++) {
    const t = i / dots;
    const side = Math.floor(t * 4);
    const u = (t * 4) % 1;
    const m = 40;
    const L = W - 2 * m;
    const x = side === 0 ? m + u * L : side === 1 ? W - m : side === 2 ? W - m - u * L : m;
    const y = side === 0 ? m : side === 1 ? m + u * L : side === 2 ? W - m : W - m - u * L;
    g.beginPath();
    g.arc(x, y, 9, 0, Math.PI * 2);
    if (i / dots < kv) {
      g.fillStyle = i % 3 === 0 ? '#b8372b' : i % 3 === 1 ? '#2b8a3e' : '#e0b13a';
      g.fill();
    }
    g.lineWidth = 2;
    g.strokeStyle = '#8a8378';
    g.stroke();
  }
  // outlines on top (grey while unfinished, dark brown when done)
  g.lineWidth = 3;
  g.strokeStyle = p >= 1 ? '#4a3220' : '#8a8378';
  g.strokeRect(24, 24, W - 48, W - 48);
  g.strokeRect(58, 58, W - 116, W - 116);
  g.strokeRect(P0, P0, P1 - P0, P1 - P0);
  g.lineWidth = 4;
  g.strokeText('A', W / 2, W / 2 + 18);
  g.restore();
}

/** A sheet of illuminated parchment (the treasure on the lectern): a red-and-gold initial, lines of writing, a gold border. */
function parchmentTex(): THREE.CanvasTexture {
  return canvasTex(256, 320, (g) => {
    g.fillStyle = '#f3e6c4';
    g.fillRect(0, 0, 256, 320);
    g.lineWidth = 8;
    g.strokeStyle = '#e0b13a';
    g.strokeRect(10, 10, 236, 300);
    g.lineWidth = 3;
    g.strokeStyle = '#2f5fb3';
    g.strokeRect(22, 22, 212, 276);
    g.fillStyle = '#b8372b';
    g.fillRect(34, 36, 72, 72);
    g.fillStyle = '#e0b13a';
    g.font = 'bold 64px Georgia, serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('R', 70, 75);
    g.fillStyle = '#3a3028';
    for (let i = 0; i < 12; i++) {
      const y = 46 + i * 20;
      const x0 = i < 4 ? 116 : 36;
      g.fillRect(x0, y, 220 - x0 - (i % 3) * 14, 4);
    }
    for (const [x, y, c] of [[40, 290, '#2b8a3e'], [216, 290, '#b8372b'], [128, 292, '#2f5fb3']] as const) {
      g.fillStyle = c;
      g.beginPath();
      g.arc(x, y, 7, 0, Math.PI * 2);
      g.fill();
    }
  });
}

/** A triangular pennant (pivot at the pole, flying +X). Shared geometry. */
let pennantGeo: THREE.BufferGeometry | null = null;
function pennant(color: number, s = 1): THREE.Mesh {
  if (!pennantGeo) {
    pennantGeo = new THREE.BufferGeometry();
    pennantGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.35, 0, 0, -0.35, 0, 1.6, 0, 0], 3));
    pennantGeo.computeVertexNormals();
  }
  const m = new THREE.Mesh(pennantGeo, new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.8 }));
  m.scale.setScalar(s);
  return m;
}

/** Rotation of a local (lx, lz) offset by `ry` about Y. */
function rot(x: number, z: number, lx: number, lz: number, ry: number): [number, number] {
  const c = Math.cos(ry);
  const s = Math.sin(ry);
  return [x + lx * c + lz * s, z - lx * s + lz * c];
}

/** A half-timbered house (white plaster, dark beams, tile or thatch gable roof); front (door) faces local +Z. */
function house(P: Painter, x: number, z: number, w: number, d: number, ry: number, seed: number): void {
  const r = rng(seed);
  const two = r() < 0.55;
  const h = two ? 4.8 : 3.0;
  const put = (lx: number, ly: number, lz: number, sx: number, sy: number, sz: number, c: number, rz = 0) => {
    const [px, pz] = rot(x, z, lx, lz, ry);
    P.add(new THREE.BoxGeometry(sx, sy, sz), c, px, ly, pz, ry, 0, rz);
  };
  put(0, h / 2, 0, w, h, d, PLASTER);
  // corner posts and beams
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(sx * (w / 2 - 0.05), h / 2, sz * (d / 2 - 0.05), 0.24, h, 0.24, TIMBER);
  const bands = two ? [0.12, h / 2, h - 0.1] : [0.12, h - 0.1];
  for (const y of bands) {
    for (const sz of [-1, 1]) put(0, y, sz * (d / 2 + 0.03), w, 0.2, 0.1, TIMBER);
    for (const sx of [-1, 1]) put(sx * (w / 2 + 0.03), y, 0, 0.1, 0.2, d, TIMBER);
  }
  // braces and studs on the long faces
  const storey = two ? h / 2 : h;
  for (const sz of [-1, 1]) {
    for (const k of [-1, 1]) {
      const bl = Math.hypot(w * 0.22, storey - 0.2);
      put(k * w * 0.32, storey / 2, sz * (d / 2 + 0.04), 0.16, bl, 0.08, TIMBER, k * Math.atan2(w * 0.22, storey - 0.2));
      if (two) put(k * w * 0.32, storey * 1.5, sz * (d / 2 + 0.04), 0.16, bl, 0.08, TIMBER, -k * Math.atan2(w * 0.22, storey - 0.2));
    }
    put(0, h / 2, sz * (d / 2 + 0.04), 0.14, h, 0.08, TIMBER);
  }
  // door and windows (front +Z), shutters
  put(w * 0.18, 0.95, d / 2 + 0.06, 0.95, 1.9, 0.08, WOOD_D);
  for (const lx of [-w * 0.28, w * 0.18 + (two ? 0 : 99)]) {
    if (lx > w) continue;
    put(lx, two ? 1.4 : 1.5, d / 2 + 0.06, 0.7, 0.7, 0.06, 0x3a4a5a);
  }
  if (two) for (const lx of [-w * 0.25, w * 0.25]) {
    put(lx, h * 0.73, d / 2 + 0.06, 0.65, 0.7, 0.06, 0x3a4a5a);
    put(lx - 0.45, h * 0.73, d / 2 + 0.08, 0.18, 0.72, 0.05, 0x2b6b45);
    put(lx + 0.45, h * 0.73, d / 2 + 0.08, 0.18, 0.72, 0.05, 0x2b6b45);
  }
  for (const sx of [-1, 1]) put(sx * (w / 2 + 0.06), h * 0.62, 0, 0.06, 0.65, 0.6, 0x3a4a5a);
  // roof: gable, ridge along local X
  const thatch = r() < 0.7;
  const rh = 1.9 + d * 0.15;
  const [rx, rz] = rot(x, z, 0, 0, ry);
  P.gable(thatch ? THATCH : SHINGLE, w + 0.7, d + 0.9, rh, rx, h, rz, ry);
  // the gable ends (plaster triangles with a beam)
  for (const sx of [-1, 1]) {
    const [gx, gz] = rot(x, z, sx * (w / 2 - 0.01), 0, ry);
    P.add(profileGeo([[-d / 2, 0], [d / 2, 0], [0, rh - 0.1]], 0.04), PLASTER, gx, h, gz, ry);
    put(sx * (w / 2 + 0.04), h + rh * 0.35, 0, 0.08, 0.16, d * 0.6, TIMBER);
  }
  if (!thatch && r() < 0.6) put(w * 0.3, h + rh * 0.7, -d * 0.15, 0.6, 1.6, 0.6, 0x8a5a44);
}

/** A deciduous tree (instanced): trunk + round canopy. */
interface TreeSpot { x: number; z: number; y: number; s: number }
function buildTrees(scene: THREE.Scene, spots: TreeSpot[]): void {
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.32, 2.6, 6);
  trunkGeo.translate(0, 1.3, 0);
  const crownGeo = new THREE.IcosahedronGeometry(1.9, 1);
  crownGeo.translate(0, 3.8, 0);
  const trunks = new THREE.InstancedMesh(trunkGeo, mat(0x6b4a2e), spots.length);
  const crowns = new THREE.InstancedMesh(crownGeo, mat(0xffffff), spots.length);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const c = new THREE.Color();
  const greens = [0x4f8a3a, 0x3f7a35, 0x5c9a42, 0x6a9a3a, 0x477f3d];
  spots.forEach((t, i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (i * 2.4) % (Math.PI * 2));
    m4.compose(new THREE.Vector3(t.x, t.y, t.z), q, new THREE.Vector3(t.s, t.s, t.s));
    trunks.setMatrixAt(i, m4);
    m4.compose(new THREE.Vector3(t.x, t.y, t.z), q, new THREE.Vector3(t.s * (1 + (i % 3) * 0.1), t.s * (0.95 + (i % 4) * 0.08), t.s));
    crowns.setMatrixAt(i, m4);
    crowns.setColorAt(i, c.setHex(greens[i % greens.length]));
  });
  for (const m of [trunks, crowns]) {
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
  }
}

// ---------------------------------------------------------------- the castle
function buildCastle(scene: THREE.Scene, obstacles: Obstacle[], flags: THREE.Object3D[]) {
  const P = new Painter();
  const { x0, x1, z0, z1, h, t } = CASTLE;
  const base = -1.8; // the walls go down into the moat
  const wall = (ax: number, bx: number, az: number, bz: number, top: number = h) => P.box(STONE, bx - ax, top - base, bz - az, (ax + bx) / 2, (base + top) / 2, (az + bz) / 2);
  const merlons = (ax: number, bx: number, az: number, bz: number, top: number = h) => {
    const alongX = bx - ax > bz - az;
    const L = alongX ? bx - ax : bz - az;
    const n = Math.floor(L / 1.5);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const mx = alongX ? ax + u * L : (ax + bx) / 2;
      const mz = alongX ? (az + bz) / 2 : az + u * L;
      P.box(STONE_L, alongX ? 0.8 : bx - ax, 0.9, alongX ? bz - az : 0.8, mx, top + 0.45, mz);
    }
  };
  // north, west, east walls
  wall(x0, x1, z0, z0 + t);
  merlons(x0 + 3, x1 - 3, z0, z0 + t);
  wall(x0, x0 + t, z0, z1);
  merlons(x0, x0 + t, z0 + 3, z1 - 3);
  wall(x1 - t, x1, z0, z1);
  merlons(x1 - t, x1, z0 + 3, z1 - 3);
  obstacles.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z0 + t });
  obstacles.push({ minX: x0, maxX: x0 + t, minZ: z0, maxZ: z1 });
  obstacles.push({ minX: x1 - t, maxX: x1, minZ: z0, maxZ: z1 });
  // south wall with the gatehouse (two square towers flanking the gate, 9.5 m)
  const GH = 10;
  const gz0 = z1 - 3.5;
  wall(x0, -5, z1 - t, z1);
  merlons(x0 + 3, -5, z1 - t, z1);
  wall(5, x1, z1 - t, z1);
  merlons(5, x1 - 3, z1 - t, z1);
  obstacles.push({ minX: x0, maxX: -5, minZ: z1 - t, maxZ: z1 });
  obstacles.push({ minX: 5, maxX: x1, minZ: z1 - t, maxZ: z1 });
  for (const s of [-1, 1]) {
    const ax = s < 0 ? -5 : GATE.x1;
    const bx = s < 0 ? GATE.x0 : 5;
    wall(ax, bx, gz0, z1, GH);
    merlons(ax, bx, z1 - 0.5, z1, GH);
    merlons(ax, bx, gz0, gz0 + 0.5, GH);
    obstacles.push({ minX: ax, maxX: bx, minZ: gz0, maxZ: z1 });
    // arrow slits
    P.box(DARK, 0.25, 1.4, 0.06, (ax + bx) / 2, 5.5, z1 + 0.02);
  }
  // over the gate: the lintel block with a round arch (dark) on its face
  P.box(STONE, GATE.x1 - GATE.x0, GH - GATE_H, z1 - gz0, 0, (GATE_H + GH) / 2, (gz0 + z1) / 2);
  merlons(GATE.x0, GATE.x1, z1 - 0.5, z1, GH);
  P.add(new THREE.CylinderGeometry(2.2, 2.2, 0.08, 16, 1, false, 0, Math.PI), STONE_D, 0, GATE_H, z1 + 0.03, 0, Math.PI / 2, -Math.PI / 2);
  P.box(STONE_D, 5, 0.35, 0.2, 0, GATE_H - 0.15, z1 + 0.1);
  // round corner towers with conical roofs
  const roofs = [0x2f5fa8, 0xb8372b, 0xb8372b, 0x2f5fa8];
  [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].forEach(([cx, cz], i) => {
    P.cyl(STONE, TOWER.r, TOWER.r + 0.2, TOWER.h - base, cx, (base + TOWER.h) / 2, cz, 16);
    P.cyl(STONE_L, TOWER.r + 0.35, TOWER.r + 0.35, 0.5, cx, TOWER.h + 0.25, cz, 16);
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      P.box(STONE_L, 0.8, 0.8, 0.5, cx + Math.cos(a) * (TOWER.r + 0.1), TOWER.h + 0.9, cz + Math.sin(a) * (TOWER.r + 0.1), -a + Math.PI / 2);
    }
    P.cone(roofs[i], TOWER.r + 0.6, 5, cx, TOWER.h + 3.6, cz, 16);
    for (const a of [0.6, 2.6, 4.4]) P.box(DARK, 0.2, 1.1, 0.2, cx + Math.cos(a) * (TOWER.r + 0.12), 5, cz + Math.sin(a) * (TOWER.r + 0.12), -a);
    P.cyl(WOOD_D, 0.05, 0.05, 2, cx, TOWER.h + 7, cz, 5);
    const f = pennant(i % 2 ? 0xf2c94c : 0xb8372b, 1.2);
    f.position.set(cx, TOWER.h + 7.6, cz);
    scene.add(f);
    flags.push(f);
    obstacles.push({ minX: cx - TOWER.r, maxX: cx + TOWER.r, minZ: cz - TOWER.r, maxZ: cz + TOWER.r });
  });
  // banners on the inner faces of the east and west walls
  for (const s of [-1, 1]) {
    for (const bz of [-58, -48, -38]) {
      const fx = s < 0 ? x0 + t + 0.04 : x1 - t - 0.04;
      const c = (bz / 10) % 2 === 0 ? 0xb8372b : 0x2f5fa8;
      P.box(c, 0.06, 3.0, 1.3, fx, 4.6, bz);
      P.box(GOLD, 0.08, 0.25, 1.3, fx, 6.0, bz);
      P.box(GOLD, 0.08, 1.6, 0.22, fx, 4.6, bz);
    }
  }
  // the keep (torre de menagem)
  const k = KEEP;
  P.box(STONE_D, k.w, k.h, k.d, k.x, k.h / 2, k.z);
  merlons(k.x - k.w / 2, k.x + k.w / 2, k.z + k.d / 2 - 0.5, k.z + k.d / 2, k.h);
  merlons(k.x - k.w / 2, k.x + k.w / 2, k.z - k.d / 2, k.z - k.d / 2 + 0.5, k.h);
  merlons(k.x - k.w / 2, k.x - k.w / 2 + 0.5, k.z - k.d / 2 + 1, k.z + k.d / 2 - 1, k.h);
  merlons(k.x + k.w / 2 - 0.5, k.x + k.w / 2, k.z - k.d / 2 + 1, k.z + k.d / 2 - 1, k.h);
  P.box(WOOD_D, 1.8, 2.8, 0.1, k.x, 1.4, k.z + k.d / 2 + 0.04);
  P.add(new THREE.CylinderGeometry(0.9, 0.9, 0.1, 12, 1, false, 0, Math.PI), WOOD_D, k.x, 2.8, k.z + k.d / 2 + 0.04, 0, Math.PI / 2, -Math.PI / 2);
  for (const wy of [6.5, 10.5, 14]) {
    for (const wx of [-2.4, 2.4]) P.box(DARK, 0.6, 1.2, 0.06, k.x + wx, wy, k.z + k.d / 2 + 0.03);
    for (const s of [-1, 1]) P.box(DARK, 0.06, 1.2, 0.6, k.x + s * (k.w / 2 + 0.03), wy, k.z);
  }
  P.cyl(WOOD_D, 0.07, 0.07, 4, k.x, k.h + 2, k.z, 6);
  obstacles.push({ minX: k.x - k.w / 2, maxX: k.x + k.w / 2, minZ: k.z - k.d / 2, maxZ: k.z + k.d / 2 });
  const kf = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.5), new THREE.MeshStandardMaterial({ map: bannerTex(), side: THREE.DoubleSide, roughness: 0.8 }));
  kf.geometry.translate(1.2, 0, 0);
  kf.position.set(k.x, k.h + 3.2, k.z);
  scene.add(kf);
  flags.push(kf);

  // the courtyard: cobbles from the gate to the keep (around the stone's grassy patch)
  // the sword in the stone
  const st = SWORD_STONE;
  P.cyl(0x5f9a3e, 2.6, 2.8, 0.12, st.x, 0.06, st.z, 18);
  P.add(new THREE.IcosahedronGeometry(1.2, 1), 0x8f8a80, st.x, 0.55, st.z, 0.4, 0, 0, 1.35, 0.75, 1.1);
  P.add(new THREE.IcosahedronGeometry(0.6, 0), 0x7d786f, st.x + 0.9, 0.3, st.z + 0.5, 1, 0, 0, 1, 0.7, 1);
  P.add(new THREE.IcosahedronGeometry(0.5, 0), 0x9c978c, st.x - 1.0, 0.25, st.z - 0.4, 2, 0, 0, 1, 0.7, 1);
  obstacles.push({ minX: st.x - 1.3, maxX: st.x + 1.3, minZ: st.z - 1.1, maxZ: st.z + 1.1, height: 1.2 });
  // the courtyard well
  const w = CASTLE_WELL;
  P.cyl(STONE_L, 0.95, 1.0, 0.85, w.x, 0.42, w.z, 14);
  P.cyl(0x24343a, 0.75, 0.75, 0.05, w.x, 0.8, w.z, 14);
  for (const s of [-1, 1]) P.box(WOOD_D, 0.15, 2.2, 0.15, w.x + s * 0.9, 1.1, w.z);
  P.gable(SHINGLE, 2.4, 1.6, 0.7, w.x, 2.2, w.z);
  P.cyl(WOOD, 0.06, 0.06, 1.9, w.x, 1.8, w.z, 6, 0, 0, Math.PI / 2);
  P.cyl(WOOD, 0.2, 0.17, 0.3, w.x, 1.3, w.z, 8);
  obstacles.push({ minX: w.x - 1.1, maxX: w.x + 1.1, minZ: w.z - 1.1, maxZ: w.z + 1.1 });
  // barrels and a hay cart
  for (const [bx, bz] of [[14.5, -36], [15.6, -36.4], [15, -37.5], [-15.5, -59], [-14.4, -59.4], [13, -60]] as const) {
    P.cyl(WOOD, 0.42, 0.38, 1.0, bx, 0.5, bz, 10);
    P.cyl(IRON, 0.44, 0.44, 0.08, bx, 0.2, bz, 10);
    P.cyl(IRON, 0.44, 0.44, 0.08, bx, 0.8, bz, 10);
  }
  obstacles.push({ minX: 14, maxX: 16.1, minZ: -38, maxZ: -35.5 }, { minX: -16, maxX: -13.9, minZ: -59.9, maxZ: -58.5 }, { minX: 12.5, maxX: 13.5, minZ: -60.5, maxZ: -59.5 });
  hayCart(P, 11, -48, 0.3);
  obstacles.push({ minX: 9.6, maxX: 12.4, minZ: -49.5, maxZ: -46.5 });

  // the moat: banks (stone kerb outside) and the water ring
  const mo = MOAT_OUT;
  for (const [ax, bx, az, bz] of [
    [mo.x0 - 0.5, mo.x1 + 0.5, mo.z0 - 0.5, mo.z0],
    [mo.x0 - 0.5, BRIDGE.x0, mo.z1, mo.z1 + 0.5],
    [BRIDGE.x1, mo.x1 + 0.5, mo.z1, mo.z1 + 0.5],
    [mo.x0 - 0.5, mo.x0, mo.z0, mo.z1],
    [mo.x1, mo.x1 + 0.5, mo.z0, mo.z1],
  ] as const) {
    P.box(STONE_D, bx - ax, 2.2, bz - az, (ax + bx) / 2, -0.9, (az + bz) / 2);
    P.box(STONE_L, bx - ax, 0.12, bz - az, (ax + bx) / 2, 0.26, (az + bz) / 2);
  }
  // the bridge's two abutments at the village side
  for (const s of [-1, 1]) P.box(STONE_L, 0.5, 0.5, 0.8, s * (BRIDGE.x1 + 0.25), 0.25, BRIDGE.z1 + 0.2);
  obstacles.push(
    { minX: mo.x0 - 0.5, maxX: mo.x1 + 0.5, minZ: mo.z0 - 0.5, maxZ: z0 },
    { minX: mo.x0 - 0.5, maxX: x0, minZ: z0, maxZ: mo.z1 + 0.5 },
    { minX: x1, maxX: mo.x1 + 0.5, minZ: z0, maxZ: mo.z1 + 0.5 },
    { minX: x0, maxX: BRIDGE.x0, minZ: z1, maxZ: mo.z1 + 0.5 },
    { minX: BRIDGE.x1, maxX: x1, minZ: z1, maxZ: mo.z1 + 0.5 },
  );
  const water = new THREE.Mesh(new THREE.PlaneGeometry(mo.x1 - mo.x0, mo.z1 - mo.z0), mat(0x3d7f8c, { roughness: 0.15, metalness: 0.1, flatShading: false }));
  water.rotation.x = -Math.PI / 2;
  water.position.set((mo.x0 + mo.x1) / 2, MOAT.y, (mo.z0 + mo.z1) / 2);
  water.receiveShadow = true;
  scene.add(water);
  // lily pads
  for (const [lx, lz] of [[-23, -45], [-22.5, -46.2], [23, -40], [10, -67], [-12, -66.5], [-15, -29]] as const) P.cyl(0x4f8a3a, 0.4, 0.4, 0.03, lx, MOAT.y + 0.02, lz, 8);

  // the windlass (village side of the moat): two posts, the drum, the big wheel facing south
  const wl = WINDLASS;
  P.box(WOOD_D, 0.2, 2.0, 0.2, wl.x, 1.0, wl.z - 0.75);
  P.box(WOOD_D, 0.2, 2.0, 0.2, wl.x, 1.0, wl.z + 0.15);
  P.box(WOOD_D, 1.4, 0.15, 1.3, wl.x, 0.08, wl.z - 0.3);
  P.cyl(WOOD, 0.22, 0.22, 0.6, wl.x, 1.4, wl.z - 0.35, 10, 0, Math.PI / 2);
  // the rope from the drum up to the gatehouse
  const ropeFrom = new THREE.Vector3(wl.x, 1.55, wl.z - 0.4);
  const ropeTo = new THREE.Vector3(GATE.x1 + 1.2, 7.2, z1 + 0.05);
  const rl = ropeFrom.distanceTo(ropeTo);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, rl, 5), mat(0xc9b48a));
  rope.position.copy(ropeFrom).add(ropeTo).multiplyScalar(0.5);
  rope.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), ropeTo.clone().sub(ropeFrom).normalize());
  scene.add(rope);
  obstacles.push({ minX: wl.x - 0.7, maxX: wl.x + 0.7, minZ: wl.z - 1.0, maxZ: wl.z + 0.4 });
  const crank = new THREE.Group();
  crank.position.set(wl.x, 1.4, wl.z + 0.35);
  const wheelM = mat(WOOD);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.07, 6, 20), wheelM);
  crank.add(rim);
  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.7, 0.06), wheelM);
    sp.rotation.z = (i / 6) * Math.PI;
    crank.add(sp);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.25, 8), mat(IRON));
  hub.rotation.x = Math.PI / 2;
  crank.add(hub);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.35, 6), mat(WOOD_D));
  knob.rotation.x = Math.PI / 2;
  knob.position.set(0, 0.85, 0.18);
  crank.add(knob);
  crank.traverse((o) => (o.castShadow = true));
  scene.add(crank);

  const mesh = P.mesh();
  scene.add(mesh);

  // the courtyard cobbles (gate → stone, stone → keep)
  const cob = new THREE.MeshStandardMaterial({ map: earthTex('#a39c8c', 'rgba(80,70,60,0.35)', 5), roughness: 1 });
  for (const [ax, bx, az, bz] of [[-2, 2, -40.3, z1 - 0.1], [-2, 2, k.z + k.d / 2, -45.7]] as const) {
    const tex = (cob.map as THREE.Texture).clone();
    tex.needsUpdate = true;
    tex.repeat.set((bx - ax) / 3, (bz - az) / 3);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(bx - ax, bz - az), new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }));
    p.rotation.x = -Math.PI / 2;
    p.position.set((ax + bx) / 2, 0.014, (az + bz) / 2);
    p.receiveShadow = true;
    scene.add(p);
  }
  addNoSpawnZone({ minX: mo.x0 - 1, maxX: mo.x1 + 1, minZ: mo.z0 - 1, maxZ: z0 + t + 1 });
  addNoSpawnZone({ minX: mo.x0 - 1, maxX: x0 + t + 1, minZ: z0, maxZ: mo.z1 + 1 });
  addNoSpawnZone({ minX: x1 - t - 1, maxX: mo.x1 + 1, minZ: z0, maxZ: mo.z1 + 1 });
  addNoSpawnZone({ minX: x0, maxX: x1, minZ: gz0 - 1, maxZ: mo.z1 + 1 });
  addNoSpawnZone({ minX: k.x - k.w / 2 - 1, maxX: k.x + k.w / 2 + 1, minZ: k.z - k.d / 2 - 1, maxZ: k.z + k.d / 2 + 1 });
  addNoSpawnZone({ minX: st.x - 2.8, maxX: st.x + 2.8, minZ: st.z - 2.8, maxZ: st.z + 2.8 });

  // --- the drawbridge (pivot at the castle end; down = rotation.x 0), its chains, the portcullis (up)
  const bridge = new THREE.Group();
  bridge.position.set(0, 0, BRIDGE.z0);
  const BP = new Painter();
  const bl = BRIDGE.z1 - BRIDGE.z0;
  BP.box(WOOD, BRIDGE.x1 - BRIDGE.x0, 0.25, bl, 0, -0.1, bl / 2);
  for (let i = 0; i < 9; i++) BP.box(WOOD_D, BRIDGE.x1 - BRIDGE.x0, 0.03, 0.06, 0, 0.03, 0.3 + i * (bl - 0.6) / 8);
  for (const s of [-1, 1]) {
    BP.box(WOOD_D, 0.18, 0.3, bl, s * (BRIDGE.x1 - 0.1), 0.05, bl / 2);
    BP.box(IRON, 0.3, 0.12, 0.3, s * 2.0, 0.12, bl - 0.25);
  }
  const deck = BP.mesh();
  bridge.add(deck);
  scene.add(bridge);
  const chainM = mat(IRON, { metalness: 0.5, roughness: 0.5 });
  const chains = [-1, 1].map(() => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 5), chainM);
    c.castShadow = true;
    scene.add(c);
    return c;
  });
  const portcullis = new THREE.Group();
  portcullis.position.set(0, GATE_H - 0.5, z1 - 0.35);
  const pm = mat(IRON, { metalness: 0.4 });
  for (let i = 0; i < 7; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.1, GATE_H, 0.1), pm);
    b.position.set(GATE.x0 + 0.3 + (i * (GATE.x1 - GATE.x0 - 0.6)) / 6, GATE_H / 2, 0);
    portcullis.add(b);
  }
  for (let j = 0; j < 6; j++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(GATE.x1 - GATE.x0 - 0.2, 0.1, 0.1), pm);
    b.position.set(0, 0.5 + j * 0.95, 0);
    portcullis.add(b);
  }
  scene.add(portcullis);

  return { bridge, chains, portcullis, crank, deck };
}

/** A flag for the keep: the castle's coat of arms (golden castle on red, blue border). */
function bannerTex(): THREE.CanvasTexture {
  return canvasTex(128, 80, (g) => {
    g.fillStyle = '#2f5fa8';
    g.fillRect(0, 0, 128, 80);
    g.fillStyle = '#b8372b';
    g.fillRect(8, 8, 112, 64);
    g.fillStyle = '#e0b13a';
    g.fillRect(44, 34, 40, 28);
    for (const x of [40, 58, 76]) g.fillRect(x, 22, 12, 14);
    g.fillStyle = '#3a2a1a';
    g.fillRect(58, 46, 12, 16);
  });
}

function hayCart(P: Painter, x: number, z: number, ry: number): void {
  const put = (lx: number, ly: number, lz: number, sx: number, sy: number, sz: number, c: number) => {
    const [px, pz] = rot(x, z, lx, lz, ry);
    P.add(new THREE.BoxGeometry(sx, sy, sz), c, px, ly, pz, ry);
  };
  put(0, 0.75, 0, 2.6, 0.12, 1.4, WOOD);
  for (const s of [-1, 1]) put(0, 1.0, s * 0.68, 2.6, 0.45, 0.06, WOOD_D);
  put(0.1, 1.25, 0, 2.3, 0.7, 1.2, THATCH);
  for (const s of [-1, 1]) {
    const [wx, wz] = rot(x, z, -0.3, s * 0.78, ry);
    P.add(new THREE.CylinderGeometry(0.55, 0.55, 0.1, 12), WOOD_D, wx, 0.55, wz, ry, Math.PI / 2, 0);
  }
  const [hx, hz] = rot(x, z, 2.0, 0, ry);
  P.add(new THREE.BoxGeometry(1.6, 0.08, 0.08), WOOD_D, hx, 0.6, hz, ry, 0, -0.25);
}

// ---------------------------------------------------------------- the lists
function buildLists(scene: THREE.Scene, obstacles: Obstacle[], flags: THREE.Object3D[], crowd: THREE.Object3D[]): void {
  const L = LISTS;
  const P = new Painter();
  // the sand
  const sandTex = earthTex('#e2c995', 'rgba(150,110,60,0.3)', 11);
  sandTex.repeat.set((L.x1 - L.x0) / 4, (L.z1 - L.z0) / 4);
  const sand = new THREE.Mesh(new THREE.PlaneGeometry(L.x1 - L.x0, L.z1 - L.z0), new THREE.MeshStandardMaterial({ map: sandTex, roughness: 1 }));
  sand.rotation.x = -Math.PI / 2;
  sand.position.set((L.x0 + L.x1) / 2, 0.01, (L.z0 + L.z1) / 2);
  sand.receiveShadow = true;
  scene.add(sand);
  // the green start zone (her side, west end)
  const sz = START_ZONE;
  const zone = new THREE.Mesh(new THREE.PlaneGeometry(sz.x1 - sz.x0, sz.z1 - sz.z0), new THREE.MeshStandardMaterial({ color: 0x3fbf4f, roughness: 0.9, transparent: true, opacity: 0.85 }));
  zone.rotation.x = -Math.PI / 2;
  zone.position.set((sz.x0 + sz.x1) / 2, 0.02, (sz.z0 + sz.z1) / 2);
  scene.add(zone);
  // the fence: posts + two rails all round; opening at the west end, her side (south of the tilt)
  const open0 = L.z + 0.6;
  const open1 = L.z1;
  const fence = (ax: number, bx: number, az: number, bz: number) => {
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 0.1) return;
    const ry = Math.atan2(-(bz - az), bx - ax);
    const n = Math.max(1, Math.round(len / 2.5));
    for (let i = 0; i <= n; i++) P.box(WOOD_D, 0.16, 1.2, 0.16, ax + ((bx - ax) * i) / n, 0.6, az + ((bz - az) * i) / n);
    for (const y of [0.55, 1.0]) P.box(WOOD, len, 0.1, 0.08, (ax + bx) / 2, y, (az + bz) / 2, ry);
    obstacles.push({ minX: Math.min(ax, bx) - 0.15, maxX: Math.max(ax, bx) + 0.15, minZ: Math.min(az, bz) - 0.15, maxZ: Math.max(az, bz) + 0.15, height: 1.2 });
  };
  fence(L.x0, L.x1, L.z0, L.z0);
  fence(L.x0, L.x1, L.z1, L.z1);
  fence(L.x1, L.x1, L.z0, L.z1);
  fence(L.x0, L.x0, L.z0, open0);
  fence(L.x0, L.x0, open1 - 0.01, L.z1);
  // the tilt barrier: red and white planks on posts
  const tiltTex = canvasTex(256, 32, (g) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? '#f5efe0' : '#b8372b';
      g.fillRect(i * 32, 0, 32, 32);
    }
  });
  tiltTex.wrapS = THREE.RepeatWrapping;
  tiltTex.repeat.set((L.tilt1 - L.tilt0) / 8, 1);
  const tilt = new THREE.Mesh(new THREE.BoxGeometry(L.tilt1 - L.tilt0, 0.55, 0.12), new THREE.MeshStandardMaterial({ map: tiltTex, roughness: 0.8 }));
  tilt.position.set((L.tilt0 + L.tilt1) / 2, 1.05, L.z);
  tilt.castShadow = true;
  scene.add(tilt);
  for (let x = L.tilt0; x <= L.tilt1 + 0.01; x += 3.5) P.box(WOOD_D, 0.18, 1.35, 0.18, x, 0.67, L.z);
  P.box(WOOD, L.tilt1 - L.tilt0, 0.1, 0.16, (L.tilt0 + L.tilt1) / 2, 1.38, L.z);
  obstacles.push({ minX: L.tilt0 - 0.2, maxX: L.tilt1 + 0.2, minZ: L.z - 0.2, maxZ: L.z + 0.2, height: 1.4 });
  addNoSpawnZone({ minX: L.x0 - 1, maxX: L.x1 + 1, minZ: L.z0 - 1, maxZ: L.z1 + 1 });
  // pennants on poles along the fence
  const pc = [0xb8372b, 0x2f5fa8, 0xf2c94c, 0x2b8a3e];
  let pi = 0;
  for (const [fx, fz] of [[L.x0, L.z0], [L.x1, L.z0], [L.x1, L.z1], [L.x0 + 0.01, L.z1], [L.tilt0, L.z0], [L.tilt1, L.z0], [(L.tilt0 + L.tilt1) / 2, L.z0]] as const) {
    P.cyl(WOOD_D, 0.06, 0.07, 4.5, fx, 2.25, fz, 6);
    const f = pennant(pc[pi++ % pc.length], 1);
    f.position.set(fx, 4.2, fz);
    scene.add(f);
    flags.push(f);
  }
  // the herald's platform
  const H = HERALD;
  P.box(WOOD, 2.2, 0.7, 1.8, H.x, 0.35, H.z);
  P.box(WOOD_D, 0.8, 0.35, 0.6, H.x, 0.17, H.z + 1.2);
  obstacles.push({ minX: H.x - 1.1, maxX: H.x + 1.1, minZ: H.z - 0.9, maxZ: H.z + 0.9, height: 0.7 });

  // the stands (south, outside the fence): tiers rising towards +Z, a striped canopy; the royal box in the middle
  const S = STANDS;
  const tierD = (S.z1 - S.z0 - 0.6) / S.rows;
  const rb0 = ROYAL_BOX.x - 3;
  const rb1 = ROYAL_BOX.x + 3;
  for (const [ax, bx] of [[S.x0, rb0], [rb1, S.x1]] as const) {
    for (let i = 0; i < S.rows; i++) {
      const top = 0.5 + i * 0.55;
      P.box(i % 2 ? WOOD : 0x9a7048, bx - ax, top, tierD, (ax + bx) / 2, top / 2, S.z0 + 0.3 + (i + 0.5) * tierD);
    }
    P.box(WOOD_D, bx - ax, 4.4, 0.2, (ax + bx) / 2, 2.2, S.z1 - 0.1);
  }
  for (let x = S.x0; x <= S.x1 + 0.01; x += 4) P.cyl(WOOD_D, 0.1, 0.1, 5.4, x, 2.7, S.z0 + 0.25, 6);
  for (let x = S.x0; x <= S.x1 + 0.01; x += 4) P.cyl(WOOD_D, 0.1, 0.1, 5.4, x, 2.7, S.z1 - 0.1, 6);
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(S.x1 - S.x0 + 0.6, 0.08, S.z1 - S.z0 + 0.4), new THREE.MeshStandardMaterial({ map: (() => { const t = stripes(0xb8372b, 0xf5efe0, 24); t.wrapS = THREE.RepeatWrapping; return t; })(), roughness: 0.9 }));
  canopy.position.set((S.x0 + S.x1) / 2, 5.45, (S.z0 + S.z1) / 2);
  canopy.rotation.x = -0.08;
  canopy.castShadow = true;
  scene.add(canopy);
  // valance (scalloped edge) — a row of small cones
  for (let x = S.x0; x < S.x1; x += 1) P.add(new THREE.ConeGeometry(0.35, 0.5, 3), ((x | 0) % 2 ? 0xf5efe0 : 0xb8372b), x + 0.5, 5.05, S.z0 + 0.05, 0, Math.PI, 0);
  // the royal box: a raised platform with a rail, a blue canopy with gold, two thrones
  P.box(0x7a5233, rb1 - rb0, 1.6, S.z1 - S.z0 - 0.3, ROYAL_BOX.x, 0.8, (S.z0 + S.z1) / 2 + 0.15);
  P.box(0x2f5fa8, rb1 - rb0, 1.0, 0.1, ROYAL_BOX.x, 2.1, S.z0 + 0.3);
  P.box(GOLD, rb1 - rb0, 0.12, 0.14, ROYAL_BOX.x, 2.6, S.z0 + 0.3);
  P.box(0x2f5fa8, rb1 - rb0 + 0.4, 0.2, S.z1 - S.z0, ROYAL_BOX.x, 5.9, (S.z0 + S.z1) / 2);
  P.add(new THREE.ConeGeometry(1.4, 1.2, 4), 0x2f5fa8, ROYAL_BOX.x, 6.6, (S.z0 + S.z1) / 2, Math.PI / 4);
  P.ball(GOLD, 0.2, ROYAL_BOX.x, 7.3, (S.z0 + S.z1) / 2);
  P.box(0xb8372b, rb1 - rb0 - 0.4, 2.6, 0.08, ROYAL_BOX.x, 2.9, S.z1 - 0.25);
  for (const s of [-1, 1]) {
    const tx = ROYAL_BOX.x + s * 1.0;
    P.box(GOLD, 0.9, 0.5, 0.8, tx, 1.85, ROYAL_BOX.z + 0.6);
    P.box(0xb8372b, 0.75, 0.1, 0.7, tx, 2.15, ROYAL_BOX.z + 0.6);
    P.box(GOLD, 0.9, 1.4, 0.12, tx, 2.6, ROYAL_BOX.z + 1.0);
    P.ball(GOLD, 0.12, tx - 0.38, 3.35, ROYAL_BOX.z + 1.0);
    P.ball(GOLD, 0.12, tx + 0.38, 3.35, ROYAL_BOX.z + 1.0);
  }
  const rf = pennant(0xf2c94c, 1);
  rf.position.set(ROYAL_BOX.x, 7.3, (S.z0 + S.z1) / 2);
  scene.add(rf);
  flags.push(rf);
  obstacles.push({ minX: S.x0 - 0.2, maxX: S.x1 + 0.2, minZ: S.z0, maxZ: S.z1 + 0.2 });
  addNoSpawnZone({ minX: S.x0 - 1, maxX: S.x1 + 1, minZ: S.z0 - 1, maxZ: S.z1 + 1 });

  // the spectators: body + head + arms (shared geometries, a few materials), sitting on the tiers, facing the field (−Z)
  const bodyGeo = new THREE.CylinderGeometry(0.22, 0.3, 0.75, 8);
  bodyGeo.translate(0, 0.38, 0);
  const headGeo = new THREE.SphereGeometry(0.19, 10, 8);
  const hatGeo = new THREE.ConeGeometry(0.2, 0.45, 8);
  const armGeo = new THREE.CapsuleGeometry(0.06, 0.38, 2, 6);
  armGeo.translate(0, -0.2, 0);
  const tunics = [0xb8372b, 0x2f5fa8, 0x2b8a3e, 0xf2c94c, 0x8e44ad, 0xe67e22, 0x16a085, 0xd35400].map((c) => mat(c));
  const skins = [0xf2d3b8, 0xe0b08a, 0xc68a5a, 0x8d5a3a].map((c) => mat(c));
  const hairs = [0x3a2a1a, 0x8a5a2b, 0xd9b45a, 0x1a1a1a].map((c) => mat(c));
  const r = rng(29);
  for (const [ax, bx] of [[S.x0, rb0], [rb1, S.x1]] as const) {
    for (let i = 0; i < S.rows; i++) {
      const top = 0.5 + i * 0.55;
      const zc = S.z0 + 0.3 + (i + 0.5) * tierD;
      for (let x = ax + 0.8; x < bx - 0.5; x += 2.1 + r() * 0.6) {
        if (r() < 0.25) continue;
        const g = new THREE.Group();
        const tun = tunics[Math.floor(r() * tunics.length)];
        const b = new THREE.Mesh(bodyGeo, tun);
        g.add(b);
        const sk = skins[Math.floor(r() * skins.length)];
        const h = new THREE.Mesh(headGeo, sk);
        h.position.y = 0.95;
        g.add(h);
        const hr = new THREE.Mesh(headGeo, hairs[Math.floor(r() * hairs.length)]);
        hr.scale.set(1.05, 0.6, 1.05);
        hr.position.set(0, 1.04, 0.03);
        g.add(hr);
        if (r() < 0.25) {
          const hat = new THREE.Mesh(hatGeo, tunics[Math.floor(r() * tunics.length)]);
          hat.position.y = 1.25;
          g.add(hat);
        }
        for (const s of [-1, 1]) {
          const a = new THREE.Mesh(armGeo, tun);
          a.position.set(s * 0.27, 0.68, 0);
          a.rotation.x = 0.5;
          a.name = s < 0 ? 'armL' : 'armR';
          g.add(a);
        }
        g.position.set(x, top, zc);
        g.userData.baseY = top;
        scene.add(g); // (no shadows: ~130 meshes would double their draw calls)
        crowd.push(g);
      }
    }
  }

  // striped pavilions (tents) at both ends
  for (const t of TENTS) {
    const tex = stripes(t.c, 0xf5efe0, 12);
    const wallM = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 });
    const tent = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.3, 2.4, 12, 1, true), wallM);
    tent.position.set(t.x, 1.2, t.z);
    tent.castShadow = true;
    scene.add(tent);
    P.cone(t.c, 2.7, 2.2, t.x, 3.5, t.z, 12);
    P.box(DARK, 1.0, 1.8, 0.1, t.x + (t.x < L.x0 ? 2.2 : -2.2), 0.9, t.z, Math.PI / 2);
    P.cyl(WOOD_D, 0.04, 0.04, 1.4, t.x, 5.2, t.z, 5);
    const f = pennant(t.c, 0.8);
    f.position.set(t.x, 5.7, t.z);
    scene.add(f);
    flags.push(f);
    obstacles.push({ minX: t.x - 2.3, maxX: t.x + 2.3, minZ: t.z - 2.3, maxZ: t.z + 2.3 });
    addNoSpawnZone({ minX: t.x - 3, maxX: t.x + 3, minZ: t.z - 3, maxZ: t.z + 3 });
  }
  scene.add(P.mesh());
}

// ---------------------------------------------------------------- the monastery
function buildMonastery(scene: THREE.Scene, obstacles: Obstacle[]) {
  const P = new Painter();
  const C = CHURCH;
  const cz = (C.z0 + C.z1) / 2;
  const cd = C.z1 - C.z0;
  const T = CHURCH_T;
  const D = CHURCH_DOOR;
  // the walls, with the door in the east front (the church is entered — Telmo 2026-12-15)
  for (const [ax, bx, az, bz] of [
    [C.x0, C.x1, C.z0, C.z0 + T],
    [C.x0, C.x1, C.z1 - T, C.z1],
    [C.x0, C.x0 + T, C.z0, C.z1],
    [C.x1 - T, C.x1, C.z0, D.z0],
    [C.x1 - T, C.x1, D.z1, C.z1],
  ] as const) {
    P.box(STONE_L, bx - ax, C.h, bz - az, (ax + bx) / 2, C.h / 2, (az + bz) / 2);
    obstacles.push({ minX: ax, maxX: bx, minZ: az, maxZ: bz });
  }
  P.box(STONE_L, T, C.h - 3.2, D.z1 - D.z0, C.x1 - T / 2, 3.2 + (C.h - 3.2) / 2, cz);
  for (const s of [-1, 1]) P.add(profileGeo([[-cd / 2, 0], [cd / 2, 0], [0, 3.5]], 0.3), STONE_L, s < 0 ? C.x0 + 0.15 : C.x1 - 0.15, C.h, cz);
  // the doorway: an arch, and the two wooden door leaves open against the front
  P.add(new THREE.CylinderGeometry(1.1, 1.1, T + 0.1, 14, 1, false, 0, Math.PI), DARK, C.x1 - T / 2, 3.2, cz, 0, 0, Math.PI / 2);
  for (const s of [-1, 1]) P.box(WOOD_D, 1.05, 3.1, 0.1, C.x1 + 0.55, 1.55, s < 0 ? D.z0 - 0.08 : D.z1 + 0.08);
  // buttresses outside the long walls
  for (let x = C.x0 + 2.5; x < C.x1 - 1; x += 4) {
    for (const s of [-1, 1]) P.box(STONE, 0.7, C.h * 0.8, 0.9, x, C.h * 0.4, s < 0 ? C.z0 - 0.4 : C.z1 + 0.4);
  }
  obstacles.push({ minX: C.x0, maxX: C.x1, minZ: C.z0 - 0.9, maxZ: C.z0 });
  obstacles.push({ minX: C.x0, maxX: C.x1, minZ: C.z1, maxZ: C.z1 + 0.9 });
  // stained-glass windows in the long walls (seen inside and out, glowing a little)
  const vit = new THREE.MeshStandardMaterial({ map: stainedTex(), emissive: 0xffffff, emissiveMap: stainedTex(), emissiveIntensity: 0.55, roughness: 0.6 });
  const vitGeo = new THREE.BoxGeometry(1.0, 3.0, T + 0.1);
  for (let x = C.x0 + 4.5; x < C.x1 - 1.5; x += 4) {
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(vitGeo, vit);
      w.position.set(x, 4.4, s < 0 ? C.z0 + T / 2 : C.z1 - T / 2);
      scene.add(w);
    }
  }
  // the rose window over the door, outside and inside
  for (const rx of [C.x1 + 0.06, C.x1 - T - 0.06]) {
    const k = rx > C.x1 ? 1 : -1;
    P.add(new THREE.CylinderGeometry(1.7, 1.7, 0.1, 20), STONE, rx, 6.0, cz, 0, 0, Math.PI / 2);
    const rose = [0xb8372b, 0x2f5fb3, 0xe0b13a, 0x2b8a3e];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      P.add(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 10), rose[i % 4], rx + k * 0.06, 6.0 + Math.sin(a) * 1.05, cz + Math.cos(a) * 1.05, 0, 0, Math.PI / 2);
    }
    P.add(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 12), GOLD, rx + k * 0.07, 6.0, cz, 0, 0, Math.PI / 2);
  }
  // a big stone cross on the top of each gable, so it reads as a church from afar (Telmo 2026-12-15: "não há uma igreja?")
  for (const gx of [C.x0 + 0.15, C.x1 - 0.15]) {
    P.box(STONE_L, 0.3, 2.0, 0.3, gx, C.h + 3.5 + 1.0, cz);
    P.box(STONE_L, 0.3, 0.3, 1.3, gx, C.h + 3.5 + 1.45, cz);
  }
  // --- inside: a floor of stone tiles, two rows of columns, benches, the altar, the candle stand
  const churchFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(C.x1 - C.x0 - 2 * T, cd - 2 * T),
    new THREE.MeshStandardMaterial({ map: canvasTex(64, 64, (g) => {
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
        g.fillStyle = (i + j) % 2 ? '#d8d0bf' : '#a9a08f';
        g.fillRect(i * 32, j * 32, 32, 32);
      }
    }, [(C.x1 - C.x0) / 2, cd / 2]), roughness: 0.85 }),
  );
  churchFloor.rotation.x = -Math.PI / 2;
  churchFloor.position.set((C.x0 + C.x1) / 2, 0.02, cz);
  churchFloor.receiveShadow = true;
  scene.add(churchFloor);
  for (let x = C.x0 + 6.5; x < C.x1 - 2; x += 4) {
    for (const s of [-1, 1]) {
      const z = cz + s * 2.6;
      P.cyl(STONE_L, 0.3, 0.34, C.h - 0.6, x, (C.h - 0.6) / 2, z, 10);
      P.box(STONE, 0.8, 0.3, 0.8, x, C.h - 0.45, z);
      P.box(STONE, 0.8, 0.2, 0.8, x, 0.1, z);
      obstacles.push({ minX: x - 0.4, maxX: x + 0.4, minZ: z - 0.4, maxZ: z + 0.4 });
    }
  }
  // benches in the nave, a middle aisle between them
  for (let x = C.x0 + 8; x < C.x1 - 3; x += 2.2) {
    for (const s of [-1, 1]) {
      const z = cz + s * 1.35;
      P.box(WOOD, 0.45, 0.08, 1.5, x, 0.48, z);
      P.box(WOOD, 0.08, 0.5, 1.5, x + 0.2, 0.75, z);
      for (const e of [-1, 1]) P.box(WOOD_D, 0.4, 0.45, 0.08, x, 0.22, z + e * 0.68);
      obstacles.push({ minX: x - 0.25, maxX: x + 0.25, minZ: z - 0.75, maxZ: z + 0.75, height: 1.0 });
    }
  }
  // the altar at the west end: a stone table with a white cloth, two candlesticks, a big golden cross on the wall
  const A = ALTAR;
  P.box(STONE_L, 3.6, 0.15, 3.0, A.x + 0.2, 0.08, A.z);
  P.box(STONE_L, 1.0, 1.0, 2.4, A.x, 0.58, A.z);
  P.box(0xfbfbf7, 1.1, 0.04, 2.5, A.x, 1.1, A.z);
  P.box(0xb8372b, 0.02, 0.35, 2.5, A.x + 0.56, 0.93, A.z);
  for (const s of [-1, 1]) {
    P.cyl(GOLD, 0.05, 0.1, 0.5, A.x, 1.37, A.z + s * 0.9, 8);
    P.cyl(0xfbf6e4, 0.035, 0.035, 0.28, A.x, 1.76, A.z + s * 0.9, 8);
    P.ball(0xffc94d, 0.05, A.x, 1.95, A.z + s * 0.9, 1.6);
  }
  P.box(GOLD, 0.12, 2.6, 0.3, C.x0 + T + 0.08, 4.0, A.z);
  P.box(GOLD, 0.12, 0.3, 1.6, C.x0 + T + 0.08, 4.6, A.z);
  obstacles.push({ minX: A.x - 0.55, maxX: A.x + 0.55, minZ: A.z - 1.25, maxZ: A.z + 1.25, height: 1.2 });
  // the candle stand (iron rack with seven candles; she lights them)
  const K0 = CANDLES;
  P.box(IRON, 1.6, 0.06, 0.45, K0.x, 1.0, K0.z);
  P.box(IRON, 0.08, 1.0, 0.08, K0.x - 0.7, 0.5, K0.z);
  P.box(IRON, 0.08, 1.0, 0.08, K0.x + 0.7, 0.5, K0.z);
  const flameM = new THREE.MeshStandardMaterial({ color: 0xffc94d, emissive: 0xffa31a, emissiveIntensity: 1.6 });
  const flameGeo = new THREE.ConeGeometry(0.045, 0.14, 8);
  const candleFlames: THREE.Mesh[] = [];
  for (let i = 0; i < 7; i++) {
    const x = K0.x - 0.66 + i * 0.22;
    const h = 0.16 + (i % 3) * 0.05;
    P.cyl(0xfbf6e4, 0.035, 0.035, h, x, 1.03 + h / 2, K0.z, 8);
    const f = new THREE.Mesh(flameGeo, flameM);
    f.position.set(x, 1.03 + h + 0.08, K0.z);
    f.visible = false;
    scene.add(f);
    candleFlames.push(f);
  }
  obstacles.push({ minX: K0.x - 0.85, maxX: K0.x + 0.85, minZ: K0.z - 0.3, maxZ: K0.z + 0.3, height: 1.1 });
  addNoSpawnZone({ minX: C.x0 - 1, maxX: C.x1 + 1, minZ: C.z0 - 2, maxZ: C.z1 + 2 });
  // the roof: a wooden ceiling + the slate gable roof (hidden together while she's inside)
  const churchRoofP = new Painter();
  churchRoofP.box(WOOD_D, C.x1 - C.x0, 0.15, cd, (C.x0 + C.x1) / 2, C.h + 0.07, cz);
  churchRoofP.gable(SLATE, C.x1 - C.x0 + 0.6, cd + 1.2, 3.6, (C.x0 + C.x1) / 2, C.h, cz);
  const churchRoof = churchRoofP.mesh();
  scene.add(churchRoof);
  // the bell tower
  const B = BELL_TOWER;
  P.box(STONE, B.w, B.h, B.w, B.x, B.h / 2, B.z);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    P.box(DARK, dz ? 1.4 : 0.06, 2.0, dz ? 0.06 : 1.4, B.x + dx * (B.w / 2 + 0.02), B.h - 2, B.z + dz * (B.w / 2 + 0.02));
  }
  P.cone(GOLD, 0.6, 0.9, B.x, B.h - 2.2, B.z, 10);
  P.frustum(SLATE, B.w / 2 + 0.3, 0.05, B.h, B.h + 4, B.x, B.z);
  P.add(new THREE.BoxGeometry(0.22, 2.2, 0.22), GOLD, B.x, B.h + 5.0, B.z);
  P.add(new THREE.BoxGeometry(1.3, 0.22, 0.22), GOLD, B.x, B.h + 5.45, B.z);
  P.add(new THREE.BoxGeometry(0.22, 0.22, 1.3), GOLD, B.x, B.h + 5.45, B.z);
  obstacles.push({ minX: B.x - B.w / 2, maxX: B.x + B.w / 2, minZ: B.z - B.w / 2, maxZ: B.z + B.w / 2 });
  addNoSpawnZone({ minX: B.x - B.w / 2 - 1, maxX: B.x + B.w / 2 + 1, minZ: B.z - B.w / 2 - 1, maxZ: B.z + B.w / 2 + 1 });

  // the cloister: an outer wall (opening east), an arcade with a lean-to roof all round, a lawn and a fountain
  const K = CLOISTER;
  const kx = (K.x0 + K.x1) / 2;
  const kz = (K.z0 + K.z1) / 2;
  const kw = 0.5;
  const openZ0 = kz - 2;
  const openZ1 = kz + 2;
  for (const [ax, bx, az, bz] of [
    [K.x0, K.x1, K.z0, K.z0 + kw],
    [K.x0, K.x1, K.z1 - kw, K.z1],
    [K.x0, K.x0 + kw, K.z0, K.z1],
    [K.x1 - kw, K.x1, K.z0, openZ0],
    [K.x1 - kw, K.x1, openZ1, K.z1],
  ] as const) {
    P.box(STONE_L, bx - ax, 3.2, bz - az, (ax + bx) / 2, 1.6, (az + bz) / 2);
    obstacles.push({ minX: ax, maxX: bx, minZ: az, maxZ: bz });
  }
  P.box(STONE_L, kw, 0.8, openZ1 - openZ0, K.x1 - kw / 2, 2.8, kz);
  const g = 3; // gallery depth
  // lean-to roofs (inner ring)
  P.box(SLATE, K.x1 - K.x0, 0.15, g + 0.4, kx, 3.4, K.z0 + g / 2, 0, -0.18);
  P.box(SLATE, K.x1 - K.x0, 0.15, g + 0.4, kx, 3.4, K.z1 - g / 2, 0, 0.18);
  P.box(SLATE, g + 0.4, 0.15, K.z1 - K.z0 - 2 * g, K.x0 + g / 2, 3.4, kz, 0, 0, 0.18);
  P.box(SLATE, g + 0.4, 0.15, K.z1 - K.z0 - 2 * g, K.x1 - g / 2, 3.4, kz, 0, 0, -0.18);
  // columns round the lawn
  const ix0 = K.x0 + g;
  const ix1 = K.x1 - g;
  const iz0 = K.z0 + g;
  const iz1 = K.z1 - g;
  const cols: [number, number][] = [];
  for (let x = ix0; x <= ix1 + 0.01; x += (ix1 - ix0) / 6) cols.push([x, iz0], [x, iz1]);
  for (let z = iz0 + (iz1 - iz0) / 4; z < iz1 - 0.1; z += (iz1 - iz0) / 4) cols.push([ix0, z], [ix1, z]);
  for (const [x, z] of cols) {
    P.cyl(STONE_L, 0.17, 0.2, 2.6, x, 1.3, z, 8);
    P.box(STONE, 0.5, 0.2, 0.5, x, 2.7, z);
    obstacles.push({ minX: x - 0.25, maxX: x + 0.25, minZ: z - 0.25, maxZ: z + 0.25 });
  }
  for (const [ax, bx, az, bz] of [[ix0, ix1, iz0, iz0], [ix0, ix1, iz1, iz1], [ix0, ix0, iz0, iz1], [ix1, ix1, iz0, iz1]] as const)
    P.box(STONE_L, Math.max(0.3, bx - ax), 0.5, Math.max(0.3, bz - az), (ax + bx) / 2, 3.0, (az + bz) / 2);
  P.box(0x5c9a42, ix1 - ix0, 0.05, iz1 - iz0, kx, 0.03, kz);
  P.cyl(STONE_L, 1.3, 1.4, 0.6, kx, 0.3, kz, 14);
  P.cyl(0x4a90b8, 1.1, 1.1, 0.05, kx, 0.58, kz, 14);
  P.cyl(STONE_L, 0.15, 0.2, 1.2, kx, 1.0, kz, 8);
  P.cyl(STONE_L, 0.5, 0.2, 0.25, kx, 1.65, kz, 10);
  obstacles.push({ minX: kx - 1.4, maxX: kx + 1.4, minZ: kz - 1.4, maxZ: kz + 1.4, height: 0.6 });
  for (const [fx, fz] of [[ix0 + 1.5, iz0 + 1.5], [ix1 - 1.5, iz1 - 1.5], [ix0 + 1.5, iz1 - 1.5], [ix1 - 1.5, iz0 + 1.5]] as const) {
    P.ball(0x3f7a35, 0.7, fx, 0.6, fz, 0.8);
    for (let i = 0; i < 4; i++) P.ball(i % 2 ? 0xe056a0 : 0xf2c94c, 0.12, fx + Math.cos(i * 1.6) * 0.5, 1.0, fz + Math.sin(i * 1.6) * 0.5);
  }
  addNoSpawnZone({ minX: K.x0 - 1, maxX: K.x1 + 1, minZ: K.z0 - 1, maxZ: K.z1 + 1 });

  // ----- the scriptorium (an enclosed hall, door in the east wall)
  const S = SCRIPTORIUM;
  const sx = (S.x0 + S.x1) / 2;
  const szc = (S.z0 + S.z1) / 2;
  const t = S.t;
  const wallH = S.h;
  for (const [ax, bx, az, bz] of [
    [S.x0, S.x1, S.z0, S.z0 + t],
    [S.x0, S.x1, S.z1 - t, S.z1],
    [S.x0, S.x0 + t, S.z0, S.z1],
    [S.x1 - t, S.x1, S.z0, SCRIPT_DOOR.z0],
    [S.x1 - t, S.x1, SCRIPT_DOOR.z1, S.z1],
  ] as const) {
    P.box(STONE_L, bx - ax, wallH, bz - az, (ax + bx) / 2, wallH / 2, (az + bz) / 2);
    obstacles.push({ minX: ax, maxX: bx, minZ: az, maxZ: bz });
  }
  P.box(STONE_L, t, wallH - 2.6, SCRIPT_DOOR.z1 - SCRIPT_DOOR.z0, S.x1 - t / 2, 2.6 + (wallH - 2.6) / 2, szc);
  P.box(WOOD_D, 0.1, 2.6, 0.3, S.x1 + 0.02, 1.3, SCRIPT_DOOR.z0 - 0.15);
  P.box(WOOD_D, 0.1, 2.6, 0.3, S.x1 + 0.02, 1.3, SCRIPT_DOOR.z1 + 0.15);
  P.box(WOOD_D, 0.1, 0.3, SCRIPT_DOOR.z1 - SCRIPT_DOOR.z0 + 0.6, S.x1 + 0.02, 2.65, szc);
  // tall arched windows (glowing glass) on the long walls, inside and out
  const glass = 0xcfe6ff;
  for (let x = S.x0 + 2.5; x < S.x1 - 1.5; x += 4) {
    for (const s of [-1, 1]) {
      const wz = s < 0 ? S.z0 : S.z1;
      const mz = s < 0 ? wz + t / 2 : wz - t / 2;
      P.box(glass, 1.0, 2.0, t + 0.08, x, 2.1, mz);
      P.add(new THREE.CylinderGeometry(0.5, 0.5, t + 0.08, 12), glass, x, 3.1, mz, 0, Math.PI / 2, 0);
    }
  }
  // a window in the west wall, over the lectern
  P.box(glass, t + 0.08, 1.8, 1.2, S.x0 + t / 2, 2.3, szc);
  // the wooden floor
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(S.x1 - S.x0 - 2 * t, S.z1 - S.z0 - 2 * t), new THREE.MeshStandardMaterial({ map: planksTex(), roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(sx, 0.02, szc);
  floor.receiveShadow = true;
  scene.add(floor);
  // shelves with books (along the west end of the long walls)
  const bookC = [0xb8372b, 0x2f5fa8, 0x2b8a3e, 0x8a5a2b, 0x6b2f6b, 0xc9a24f];
  for (const s of [-1, 1]) {
    const shz = s < 0 ? S.z0 + t + 0.3 : S.z1 - t - 0.3;
    for (const shx of [S.x0 + 1.6, S.x1 - 2.2]) {
      P.box(WOOD_D, 2.2, 2.6, 0.55, shx, 1.3, shz);
      for (let row = 0; row < 3; row++) {
        for (let b = 0; b < 9; b++) {
          const bh = 0.38 + ((b * 7 + row * 3) % 4) * 0.04;
          P.box(bookC[(b + row * 2) % bookC.length], 0.18, bh, 0.36, shx - 0.9 + b * 0.22, 0.45 + row * 0.8 + bh / 2 - 0.15, shz - s * 0.12);
        }
      }
      obstacles.push({ minX: shx - 1.1, maxX: shx + 1.1, minZ: shz - 0.3, maxZ: shz + 0.3 });
    }
  }
  // the desks (slanted tops, stools on their east side; the monks sit there facing −X)
  for (const d of DESKS) {
    P.box(WOOD, 0.1, 0.85, 1.0, d.x - 0.35, 0.42, d.z);
    P.box(WOOD, 0.1, 0.85, 1.0, d.x + 0.35, 0.42, d.z);
    P.box(WOOD, 0.85, 0.07, 1.1, d.x, 0.95, d.z, 0, 0, -0.32);
    P.box(0xf3e6c4, 0.6, 0.02, 0.8, d.x + 0.02, 1.0, d.z, 0, 0, -0.32);
    P.cyl(DARK, 0.06, 0.07, 0.12, d.x - 0.3, 1.15, d.z + 0.45, 8);
    P.box(0xf5f5f0, 0.02, 0.25, 0.02, d.x - 0.3, 1.3, d.z + 0.45, 0, 0, 0.3);
    P.cyl(WOOD_D, 0.25, 0.25, 0.08, d.x + 0.9, 0.5, d.z, 10);
    P.cyl(WOOD_D, 0.05, 0.05, 0.5, d.x + 0.9, 0.25, d.z, 6);
    obstacles.push({ minX: d.x - 0.45, maxX: d.x + 0.45, minZ: d.z - 0.55, maxZ: d.z + 0.55, height: 1.1 });
  }
  // the lectern (faces east, towards the room)
  const LC = LECTERN;
  P.cyl(WOOD_D, 0.4, 0.5, 0.12, LC.x, 0.06, LC.z, 10);
  P.cyl(WOOD, 0.09, 0.12, 1.05, LC.x, 0.6, LC.z, 8);
  P.box(WOOD, 0.75, 0.07, 0.9, LC.x, 1.18, LC.z, 0, 0, 0.45);
  obstacles.push({ minX: LC.x - 0.5, maxX: LC.x + 0.5, minZ: LC.z - 0.5, maxZ: LC.z + 0.5, height: 1.2 });
  // the letter desk: an easel board facing −Z (towards the middle of the room)
  const LD = LETTER_DESK;
  P.box(WOOD_D, 0.1, 1.9, 0.1, LD.x - 0.7, 0.95, LD.z + 0.55);
  P.box(WOOD_D, 0.1, 1.9, 0.1, LD.x + 0.7, 0.95, LD.z + 0.55);
  P.box(WOOD_D, 0.1, 1.6, 0.1, LD.x, 0.8, LD.z + 0.7, 0, 0.4);
  P.box(WOOD, 1.5, 0.08, 0.2, LD.x, 0.55, LD.z + 0.05);
  P.box(WOOD, 1.5, 1.5, 0.06, LD.x, 1.35, LD.z + 0.22, 0, 0.2);
  // paint pots on a stool beside it
  P.cyl(WOOD_D, 0.3, 0.3, 0.07, LD.x + 1.2, 0.55, LD.z - 0.1, 10);
  P.cyl(WOOD_D, 0.05, 0.05, 0.55, LD.x + 1.2, 0.27, LD.z - 0.1, 6);
  for (const [i, c] of [GOLD, 0x2f5fb3, 0xb8372b].entries()) P.cyl(c, 0.07, 0.07, 0.1, LD.x + 1.05 + i * 0.15, 0.64, LD.z - 0.1, 8);
  obstacles.push({ minX: LD.x - 0.85, maxX: LD.x + 1.5, minZ: LD.z - 0.4, maxZ: LD.z + 0.9, height: 1.9 });
  addNoSpawnZone({ minX: S.x0 - 1, maxX: S.x1 + 1, minZ: S.z0 - 1, maxZ: S.z1 + 1 });

  scene.add(P.mesh());

  // the letter canvas on the board
  const letterCanvas = document.createElement('canvas');
  letterCanvas.width = letterCanvas.height = 512;
  drawLetter(letterCanvas.getContext('2d')!, 0);
  const letterTex = new THREE.CanvasTexture(letterCanvas);
  letterTex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 1.36), new THREE.MeshStandardMaterial({ map: letterTex, roughness: 0.9 }));
  board.position.set(LD.x, 1.35, LD.z + 0.18);
  board.rotation.set(0.2, Math.PI, 0);
  scene.add(board);
  // the parchment on the lectern
  const parchment = new THREE.Group();
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.69), new THREE.MeshStandardMaterial({ map: parchmentTex(), roughness: 0.9, side: THREE.DoubleSide }));
  sheet.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
  parchment.add(sheet);
  for (const s of [-1, 1]) {
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.6, 8), mat(0xe9dcb6));
    roll.position.set(0, 0.03, s * 0.35);
    roll.rotation.z = Math.PI / 2;
    roll.rotation.y = Math.PI / 2;
    parchment.add(roll);
  }
  parchment.position.set(LC.x, 1.24, LC.z);
  parchment.rotation.z = 0.45;
  scene.add(parchment);

  // the roof: a ceiling slab + a gable roof (hidden together while she's inside)
  const roofP = new Painter();
  roofP.box(WOOD_D, S.x1 - S.x0, 0.15, S.z1 - S.z0, sx, wallH + 0.07, szc);
  roofP.gable(SLATE, S.x1 - S.x0 + 0.6, S.z1 - S.z0 + 0.9, 2.6, sx, wallH + 0.1, szc);
  for (const s of [-1, 1]) roofP.add(profileGeo([[-(S.z1 - S.z0) / 2, 0], [(S.z1 - S.z0) / 2, 0], [0, 2.5]], 0.3), STONE_L, s < 0 ? S.x0 + 0.15 : S.x1 - 0.15, wallH + 0.1, szc);
  const roof = roofP.mesh();
  scene.add(roof);
  return { scriptRoof: [roof], parchment, letterCanvas, letterTex, churchRoof: [churchRoof], candleFlames };
}

/** A stained-glass window: a lead grid of coloured pieces with a round top (Idade Média church). */
function stainedTex(): THREE.CanvasTexture {
  return canvasTex(64, 192, (g) => {
    const cols = ['#c0392b', '#2f5fb3', '#e0b13a', '#2b8a3e', '#7b3fa0', '#d9822b'];
    g.fillStyle = '#2a2420';
    g.fillRect(0, 0, 64, 192);
    let k = 0;
    for (let y = 4; y < 188; y += 23) for (let x = 4; x < 60; x += 19) {
      g.fillStyle = cols[(k++ * 7 + Math.floor(y / 23)) % cols.length];
      g.fillRect(x, y, 16, 20);
    }
    g.fillStyle = '#f2c94c';
    g.beginPath();
    g.arc(32, 40, 12, 0, Math.PI * 2);
    g.fill();
  });
}
function planksTex(): THREE.CanvasTexture {
  return canvasTex(
    128,
    128,
    (g) => {
      g.fillStyle = '#8a6038';
      g.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 8; i++) {
        g.fillStyle = i % 2 ? '#93693f' : '#7d5532';
        g.fillRect(0, i * 16, 128, 15);
        g.fillStyle = 'rgba(40,25,10,0.5)';
        g.fillRect(((i * 37) % 128), i * 16, 2, 15);
      }
    },
    [4, 3],
  );
}

// ---------------------------------------------------------------- the Templars' round church
function buildRoundChurch(scene: THREE.Scene, obstacles: Obstacle[]): void {
  const P = new Painter();
  const R = ROUND_CHURCH;
  const WALL = 0xeadcc0;
  P.cyl(WALL, R.r, R.r + 0.2, R.h, R.x, R.h / 2, R.z, 16);
  // buttresses
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + Math.PI / 16;
    P.box(0xd8c8a8, 0.7, R.h * 0.85, 1.0, R.x + Math.cos(a) * (R.r + 0.3), R.h * 0.42, R.z + Math.sin(a) * (R.r + 0.3), -a);
    // little windows between them
    const b = a + Math.PI / 16;
    if (i % 2 === 0) P.box(0x3a4a5a, 0.06, 1.6, 0.6, R.x + Math.cos(b) * (R.r + 0.02), 5.2, R.z + Math.sin(b) * (R.r + 0.02), -b);
  }
  P.cyl(0xd8c8a8, R.r + 0.5, R.r + 0.5, 0.4, R.x, R.h + 0.2, R.z, 16);
  // the upper drum and the roof
  P.cyl(WALL, R.r * 0.62, R.r * 0.62, 3, R.x, R.h + 1.9, R.z, 16);
  P.cone(SLATE, R.r + 0.6, 2.2, R.x, R.h + 1.4, R.z, 16);
  P.cone(SLATE, R.r * 0.62 + 0.4, 3.2, R.x, R.h + 5.0, R.z, 16);
  P.ball(GOLD, 0.3, R.x, R.h + 6.8, R.z);
  // the door (east) with its arch
  const dx = R.x + R.r + 0.05;
  P.box(STONE_D, 0.3, 3.6, 2.6, dx, 1.8, R.z);
  P.box(WOOD_D, 0.34, 2.8, 1.8, dx + 0.02, 1.4, R.z);
  P.add(new THREE.CylinderGeometry(0.9, 0.9, 0.34, 14, 1, false, 0, Math.PI), WOOD_D, dx + 0.02, 2.8, R.z, 0, 0, Math.PI / 2);
  P.add(new THREE.CylinderGeometry(1.3, 1.3, 0.3, 14, 1, false, 0, Math.PI), STONE_D, dx, 3.6, R.z, 0, 0, Math.PI / 2);
  scene.add(P.mesh());
  // red crosses pattée: one big over the door, smaller ones round the drum
  const crossTex = canvasTex(128, 128, (g) => {
    g.fillStyle = '#c0281e';
    g.beginPath();
    // four flared arms
    for (let k = 0; k < 4; k++) {
      g.save();
      g.translate(64, 64);
      g.rotate((k * Math.PI) / 2);
      g.moveTo(-10, -8);
      g.lineTo(-26, -58);
      g.lineTo(26, -58);
      g.lineTo(10, -8);
      g.restore();
    }
    g.fill();
    g.fillRect(52, 52, 24, 24);
  });
  const crossM = new THREE.MeshStandardMaterial({ map: crossTex, transparent: true, alphaTest: 0.5, roughness: 0.8 });
  const big = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), crossM);
  big.position.set(dx + 0.2, 6.4, R.z);
  big.rotation.y = Math.PI / 2;
  scene.add(big);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const c = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), crossM);
    const rr = R.r * 0.62 + 0.02;
    c.position.set(R.x + Math.cos(a) * rr, R.h + 1.9, R.z + Math.sin(a) * rr);
    c.rotation.y = Math.PI / 2 - a;
    scene.add(c);
  }
  obstacles.push({ minX: R.x - R.r - 0.6, maxX: R.x + R.r + 0.4, minZ: R.z - R.r - 0.6, maxZ: R.z + R.r + 0.6 });
  addNoSpawnZone({ minX: R.x - R.r - 2, maxX: R.x + R.r + 2, minZ: R.z - R.r - 2, maxZ: R.z + R.r + 2 });
}

// ---------------------------------------------------------------- the village things, the mill
function buildVillage(scene: THREE.Scene, obstacles: Obstacle[]) {
  const P = new Painter();
  // the well
  const w = WELL;
  P.cyl(STONE_L, 1.0, 1.05, 0.9, w.x, 0.45, w.z, 14);
  P.cyl(0x24343a, 0.8, 0.8, 0.05, w.x, 0.86, w.z, 14);
  for (const s of [-1, 1]) P.box(WOOD_D, 0.15, 2.3, 0.15, w.x + s * 0.95, 1.15, w.z);
  P.gable(THATCH, 2.6, 1.8, 0.8, w.x, 2.3, w.z);
  P.cyl(WOOD, 0.06, 0.06, 2.0, w.x, 1.9, w.z, 6, 0, 0, Math.PI / 2);
  P.cyl(WOOD, 0.22, 0.18, 0.32, w.x + 0.6, 1.05, w.z + 0.75, 8);
  obstacles.push({ minX: w.x - 1.15, maxX: w.x + 1.15, minZ: w.z - 1.15, maxZ: w.z + 1.15 });
  addNoSpawnZone({ minX: w.x - 2, maxX: w.x + 2, minZ: w.z - 2, maxZ: w.z + 2 });

  // the market stall (faces −Z): counter, posts, a striped awning, bread and apples
  const s = STALL;
  P.box(WOOD, 3.2, 1.0, 1.0, s.x, 0.5, s.z);
  for (const sx of [-1.5, 1.5]) for (const sz of [-0.45, 0.6]) P.box(WOOD_D, 0.12, 2.6, 0.12, s.x + sx, 1.3, s.z + sz);
  for (let i = 0; i < 6; i++) P.blob(0xc08a4a, 0.16, s.x - 1.2 + i * 0.18, 1.12, s.z - 0.15 + (i % 2) * 0.2, 1.4, 0.7, 0.9);
  P.cyl(0x8a6038, 0.35, 0.28, 0.25, s.x + 0.8, 1.12, s.z, 10);
  for (let i = 0; i < 7; i++) P.ball(i % 3 ? 0xc0392b : 0x8fbf3f, 0.09, s.x + 0.65 + (i % 3) * 0.14, 1.3 + Math.floor(i / 3) * 0.08, s.z - 0.12 + (i % 2) * 0.2);
  obstacles.push({ minX: s.x - 1.7, maxX: s.x + 1.7, minZ: s.z - 0.6, maxZ: s.z + 0.75 });
  addNoSpawnZone({ minX: s.x - 2.5, maxX: s.x + 2.5, minZ: s.z - 2, maxZ: s.z + 2 });
  const aw = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.06, 1.8), new THREE.MeshStandardMaterial({ map: stripes(0x2b8a3e, 0xf5efe0, 10), roughness: 0.9 }));
  aw.position.set(s.x, 2.6, s.z - 0.1);
  aw.rotation.x = 0.22;
  aw.castShadow = true;
  scene.add(aw);

  // the paddock fence (closed; the horses inside are medievalplay's)
  const Pd = PADDOCK;
  const rails = (ax: number, bx: number, az: number, bz: number) => {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.round(len / 2.5);
    for (let i = 0; i <= n; i++) P.box(WOOD_D, 0.14, 1.2, 0.14, ax + ((bx - ax) * i) / n, 0.6, az + ((bz - az) * i) / n);
    for (const y of [0.5, 1.0]) P.box(WOOD, Math.max(0.08, bx - ax), 0.09, Math.max(0.08, bz - az), (ax + bx) / 2, y, (az + bz) / 2);
    obstacles.push({ minX: Math.min(ax, bx) - 0.12, maxX: Math.max(ax, bx) + 0.12, minZ: Math.min(az, bz) - 0.12, maxZ: Math.max(az, bz) + 0.12, height: 1.2 });
  };
  rails(Pd.x0, Pd.x1, Pd.z0, Pd.z0);
  rails(Pd.x0, Pd.x1, Pd.z1, Pd.z1);
  rails(Pd.x0, Pd.x0, Pd.z0, Pd.z1);
  rails(Pd.x1, Pd.x1, Pd.z0, Pd.z1);
  P.box(WOOD, 1.6, 0.4, 0.5, Pd.x1 - 1.4, 0.4, Pd.z1 - 0.8); // the water trough
  P.box(0x4a90b8, 1.4, 0.05, 0.35, Pd.x1 - 1.4, 0.58, Pd.z1 - 0.8);
  addNoSpawnZone({ minX: Pd.x0 - 1, maxX: Pd.x1 + 1, minZ: Pd.z0 - 1, maxZ: Pd.z1 + 1 });

  // the cart with wheat sacks
  const c = CART;
  hayCart(P, c.x, c.z, 0);
  for (let i = 0; i < 4; i++) P.blob(0xd9c49a, 0.3, c.x - 0.8 + i * 0.5, 1.45, c.z + (i % 2 ? 0.2 : -0.2), 1, 1.3, 1);
  obstacles.push({ minX: c.x - 1.4, maxX: c.x + 2.5, minZ: c.z - 0.95, maxZ: c.z + 0.95 });

  // the windmill: a stone tower, a thatched cone, four lattice sails facing +Z (south)
  const M = MILL;
  P.cyl(0xe6dcc6, M.r - 0.5, M.r, M.h, M.x, M.h / 2, M.z, 14);
  P.cone(THATCH, M.r + 0.3, 3.6, M.x, M.h + 1.8, M.z, 14);
  P.box(WOOD_D, 1.3, 2.2, 0.15, M.x, 1.1, M.z + M.r - 0.02, 0, -0.06);
  for (const wy of [4.2, 6.8]) P.box(0x3a4a5a, 0.6, 0.8, 0.1, M.x + 0.8, wy, M.z + M.r - 0.35 - (wy - 4) * 0.06);
  P.cyl(WOOD_D, 0.18, 0.18, 1.2, M.x, M.h - 1, M.z + M.r - 0.1, 8, 0, Math.PI / 2);
  obstacles.push({ minX: M.x - M.r, maxX: M.x + M.r, minZ: M.z - M.r, maxZ: M.z + M.r });
  addNoSpawnZone({ minX: M.x - M.r - 1.5, maxX: M.x + M.r + 1.5, minZ: M.z - M.r - 1.5, maxZ: M.z + M.r + 2.5 });
  // sacks of flour by the door
  for (const [i, dx] of [-1.4, 1.5].entries()) P.blob(0xf1ead8, 0.35, M.x + dx, 0.4, M.z + M.r + 0.3 - i * 0.2, 1, 1.25, 1);
  scene.add(P.mesh());

  const sails = new THREE.Group();
  sails.position.set(M.x, M.h - 1, M.z + M.r + 0.55);
  const SP = new Painter();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const L = 5.2;
    SP.add(new THREE.BoxGeometry(0.16, L, 0.12), WOOD_D, -sa * L / 2, ca * L / 2, 0, 0, 0, a);
    // the lattice frame + cloth on one side of the arm
    const ox = ca * 0.55;
    const oy = sa * 0.55;
    SP.add(new THREE.BoxGeometry(0.9, L * 0.72, 0.04), 0xf1ead8, -sa * L * 0.6 + ox, ca * L * 0.6 + oy, 0.05, 0, 0, a);
    for (let k = 0; k < 5; k++) {
      const u = 0.28 + k * 0.17;
      SP.add(new THREE.BoxGeometry(1.0, 0.06, 0.08), WOOD, -sa * L * u + ox, ca * L * u + oy, 0.08, 0, 0, a);
    }
  }
  SP.add(new THREE.CylinderGeometry(0.3, 0.3, 0.3, 10), IRON, 0, 0, 0.1, 0, Math.PI / 2, 0);
  sails.add(SP.mesh());
  scene.add(sails);

  // the wheat field: golden tufts (instanced)
  const W = WHEAT;
  const tuft = new THREE.ConeGeometry(0.22, 1.0, 5);
  tuft.translate(0, 0.5, 0);
  const n = Math.floor(((W.x1 - W.x0) * (W.z1 - W.z0)) / 0.55);
  const wheat = new THREE.InstancedMesh(tuft, mat(0xe0b84a), n);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const r = rng(91);
  for (let i = 0; i < n; i++) {
    q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.25, r() * 6, (r() - 0.5) * 0.25));
    const sc = 0.8 + r() * 0.4;
    m4.compose(new THREE.Vector3(W.x0 + r() * (W.x1 - W.x0), 0, W.z0 + r() * (W.z1 - W.z0)), q, new THREE.Vector3(sc, sc, sc));
    wheat.setMatrixAt(i, m4);
  }
  wheat.receiveShadow = true;
  scene.add(wheat);
  const soil = new THREE.Mesh(new THREE.PlaneGeometry(W.x1 - W.x0, W.z1 - W.z0), mat(0xb89a5a, { flatShading: false }));
  soil.rotation.x = -Math.PI / 2;
  soil.position.set((W.x0 + W.x1) / 2, 0.012, (W.z0 + W.z1) / 2);
  soil.receiveShadow = true;
  scene.add(soil);
  addNoSpawnZone({ minX: W.x0 - 0.5, maxX: W.x1 + 0.5, minZ: W.z0 - 0.5, maxZ: W.z1 + 0.5 });
  return { sails };
}

export function createMedievalWorld(scene: THREE.Scene, city: City): MedievalWorld {
  scene.background = new THREE.Color(city.sky);
  scene.fog = new THREE.Fog(0xe2ecf5, 90, 330);
  scene.add(medSky());
  const hemi = new THREE.HemisphereLight(0xf2f7ff, 0x6a7a4a, 1.5);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff3dc, 2.3);
  sun.position.set(35, 75, 40);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -(MED_HALF + 14);
  sc.right = MED_HALF + 14;
  sc.top = MED_HALF + 14;
  sc.bottom = -(MED_HALF + 14);
  sc.near = 1;
  sc.far = 240;
  scene.add(sun);

  const ground = groundMesh();
  ground.name = 'ground';
  scene.add(ground);

  const obstacles: Obstacle[] = [];
  setNoSpawnZones([]);
  setPlayArea(MED_HALF);
  const e = MED_HALF;
  obstacles.push({ minX: -e - 20, maxX: -e, minZ: -e - 20, maxZ: e + 20 });
  obstacles.push({ minX: e, maxX: e + 20, minZ: -e - 20, maxZ: e + 20 });
  obstacles.push({ minX: -e - 20, maxX: e + 20, minZ: -e - 20, maxZ: -e });
  obstacles.push({ minX: -e - 20, maxX: e + 20, minZ: e, maxZ: e + 20 });

  // the roads (beaten earth)
  const pathBase = earthTex('#b49a72', 'rgba(90,70,45,0.35)', 3);
  const pathMat = new THREE.MeshStandardMaterial({ map: pathBase, roughness: 1 });
  for (const [x0, x1, z0, z1] of PATHS) {
    const t = pathBase.clone();
    t.needsUpdate = true;
    t.repeat.set((x1 - x0) / 3, (z1 - z0) / 3);
    const m = pathMat.clone();
    m.map = t;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), m);
    p.rotation.x = -Math.PI / 2;
    p.position.set((x0 + x1) / 2, 0.011, (z0 + z1) / 2);
    p.receiveShadow = true;
    scene.add(p);
  }

  const flags: THREE.Object3D[] = [];
  const crowd: THREE.Object3D[] = [];
  const castle = buildCastle(scene, obstacles, flags);
  buildLists(scene, obstacles, flags, crowd);
  const mon = buildMonastery(scene, obstacles);
  buildRoundChurch(scene, obstacles);
  const village = buildVillage(scene, obstacles);

  // the sword (stuck in the stone, hilt up): its group origin is at the stone's top
  const sword = new THREE.Group();
  const steel = mat(0xd6dce2, { metalness: 0.7, roughness: 0.3, flatShading: false });
  const gold = mat(GOLD, { metalness: 0.6, roughness: 0.35 });
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.5, 0.035), steel);
  blade.position.y = 0.2; // (−0.55 … 0.95: the lower half is inside the rock)
  sword.add(blade);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 4), steel);
  tip.rotation.x = Math.PI;
  tip.position.y = -0.64;
  sword.add(tip);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 0.1), gold);
  guard.position.y = 0.97;
  sword.add(guard);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.34, 8), mat(0x6b3a1e));
  grip.position.y = 1.18;
  sword.add(grip);
  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), gold);
  pommel.position.y = 1.39;
  sword.add(pommel);
  sword.traverse((o) => (o.castShadow = true));
  sword.position.set(SWORD_STONE.x, 0.95, SWORD_STONE.z);
  sword.rotation.y = 0.3;
  scene.add(sword);

  // --- the village: half-timbered houses placed round the open places
  const r = rng(61);
  const placed: { x: number; z: number; w: number; d: number }[] = [];
  const HP = new Painter();
  for (let i = 0, n = 0; i < 3000 && n < 13; i++) {
    const x = (r() * 2 - 1) * (MED_HALF - 7);
    const z = (r() * 2 - 1) * (MED_HALF - 7);
    const w = 5 + Math.floor(r() * 3) * 1.2;
    const d = 4 + Math.floor(r() * 2) * 1.0;
    if (!clearOf(x, z, Math.max(w, d) / 2 + 1.5)) continue;
    if (placed.some((p) => Math.abs(p.x - x) < (p.w + w) / 2 + 3.5 && Math.abs(p.z - z) < (p.d + d) / 2 + 3.5)) continue;
    // face the nearest road
    let ry = 0;
    let best = Infinity;
    for (const [x0, x1, z0, z1] of PATHS) {
      const cx = Math.max(x0, Math.min(x1, x));
      const cz = Math.max(z0, Math.min(z1, z));
      const dd = Math.hypot(cx - x, cz - z);
      if (dd < best) {
        best = dd;
        ry = Math.abs(cx - x) > Math.abs(cz - z) ? (cx > x ? Math.PI / 2 : -Math.PI / 2) : cz > z ? 0 : Math.PI;
      }
    }
    house(HP, x, z, w, d, ry, i + 3);
    const swap = Math.abs(Math.sin(ry)) > 0.5;
    const sw = swap ? d : w;
    const sd = swap ? w : d;
    obstacles.push({ minX: x - sw / 2 - 0.1, maxX: x + sw / 2 + 0.1, minZ: z - sd / 2 - 0.1, maxZ: z + sd / 2 + 0.1 });
    addNoSpawnZone({ minX: x - sw / 2 - 1, maxX: x + sw / 2 + 1, minZ: z - sd / 2 - 1, maxZ: z + sd / 2 + 1 });
    placed.push({ x, z, w: sw, d: sd });
    n++;
  }
  scene.add(HP.mesh());

  // trees: some in the play area (away from everything), the forest on the hills all round
  const trees: TreeSpot[] = [];
  for (let i = 0; i < 4000 && trees.length < 42; i++) {
    const x = (r() * 2 - 1) * (MED_HALF - 3);
    const z = (r() * 2 - 1) * (MED_HALF - 3);
    if (!clearOf(x, z, 2)) continue;
    if (Math.abs(x - SPAWN.x) < 22 && Math.abs(z - SPAWN.z) < 18) continue; // the village middle stays open
    if (placed.some((p) => Math.abs(p.x - x) < p.w / 2 + 2.5 && Math.abs(p.z - z) < p.d / 2 + 2.5)) continue;
    placed.push({ x, z, w: 2, d: 2 });
    trees.push({ x, z, y: 0, s: 0.9 + r() * 0.5 });
    obstacles.push({ minX: x - 0.4, maxX: x + 0.4, minZ: z - 0.4, maxZ: z + 0.4 });
  }
  for (let i = 0; i < 900 && trees.length < 230; i++) {
    const x = (r() * 2 - 1) * 175;
    const z = (r() * 2 - 1) * 175;
    if (Math.max(Math.abs(x), Math.abs(z)) < MED_HALF + 3) continue;
    const y = hillY(x, z);
    if (y > 30) continue;
    trees.push({ x, z, y: y - 0.2, s: 1.1 + r() * 0.9 });
  }
  buildTrees(scene, trees);

  const glow = glowTex();
  const bridgeBlock: Obstacle = { minX: BRIDGE.x0, maxX: BRIDGE.x1, minZ: BRIDGE.z0, maxZ: BRIDGE.z1 };
  // the chains follow the bridge (from the gatehouse down to the bridge's far corners)
  const anchor = [new THREE.Vector3(-2.0, 7.4, CASTLE.z1 + 0.05), new THREE.Vector3(2.0, 7.4, CASTLE.z1 + 0.05)];
  const corner = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const fitChains = () => {
    castle.bridge.updateMatrixWorld();
    castle.chains.forEach((c, i) => {
      corner.set(i ? 2.0 : -2.0, 0.15, BRIDGE.z1 - BRIDGE.z0 - 0.25);
      castle.bridge.localToWorld(corner);
      const a = anchor[i];
      c.position.copy(a).add(corner).multiplyScalar(0.5);
      c.scale.set(1, a.distanceTo(corner), 1);
      c.quaternion.setFromUnitVectors(up, corner.clone().sub(a).normalize());
    });
  };
  fitChains();

  return {
    ground,
    hemi,
    sun,
    obstacles,
    interactables: [],
    buildings: new Set(),
    clearArea() {},
    update() {
      fitChains();
    },
    heightAt: medievalHeight,
    walkable: [castle.deck],
    bridge: castle.bridge,
    chains: castle.chains,
    portcullis: castle.portcullis,
    crank: castle.crank,
    sails: village.sails,
    sword,
    parchment: mon.parchment,
    letterCanvas: mon.letterCanvas,
    letterTex: mon.letterTex,
    flags,
    scriptRoof: mon.scriptRoof,
    churchRoof: mon.churchRoof,
    candleFlames: mon.candleFlames,
    crowd,
    glow,
    bridgeBlock,
  };
}
