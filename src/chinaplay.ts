import * as THREE from 'three';
import { audioContext, tone } from './audio';
import { feel } from './bus';
import {
  BELL,
  BUILD,
  CHI_MACHINE,
  COMPASS,
  DRY,
  FEST,
  FIREWORKS,
  FOREMAN,
  GAPS,
  GAP_W,
  KITE,
  KITE_STALL,
  PALACE,
  PILE,
  RAMP,
  RICE,
  SILK,
  SILK_ROLL,
  TEA,
  TOWER,
  VAT,
  WALL,
  chinaHeight,
  lantern,
  type ChinaWorld,
  PATHS,
} from './china';
import { glints, mat, rng, spinGlints } from './dino-models';
import type { GuideLook } from './dinoguide';
import { EraMachine, type EraMachineOpts } from './eramachine';
import { EraSnack } from './erasnack';
import type { GameCtx } from './gamectx';
import { registerItem } from './items';
import { addNoSpawnZone } from './spawn';
import { buildFolk, type Folk } from './venue';
import type { Interactable, Obstacle } from './world';

/**
 * What she does in imperial China, about 2000 years ago (Season 2, level 7 — docs/season2.md). Walk up / tap:
 *  - Treasures (2 + 1 hard): the roll of silk on the little table in front of the silk house (in plain sight); the
 *    sheet of paper she makes herself with the paper master (walk into the vat = she dips the mould and lifts the pulp;
 *    walk up to the white wall = the wet sheet goes on it to dry in the sun; when it's dry, tap it / Enter = she peels
 *    it off: the treasure, +2 coins once); the Chinese compass (a lodestone spoon on a bronze plate) on top of the
 *    watchtower — the hard one: the wall's walkway has 5 gaps; up the ramp, she takes a stone from the builders' pile
 *    (walk into it / tap / Enter), carries it to the next gap (walk up to it / tap it) — the stone course drops in and
 *    the way opens a little more. All 5 = +3 coins once, and the way along the wall to the tower is open.
 *    The guards never go up the wall (chinaBlocked) and can't reach her up there; the guide keeps quiet while she builds.
 *  - The New Year square: the dragon dance (8 dancers under a long dragon moving in waves, drums and cymbals);
 *    fireworks (3): the fireworks master lights them (she only gives the signal, standing back) and they burst in the sky.
 *  - The tea merchant: tea 1 · bolinho 2. The kite stall: a kite 2 — while it's in her hand it flies over her.
 *  - The silk house: silkworms eating mulberry leaves (tap = they wriggle and spin), the weaver at her loom, the reeler.
 *  - The palace, the bell (tap = it rings), the rice terraces with farmers in straw hats, the builders on the wall.
 * The "bichos maus" are grumpy wall guards (monsters.ts look 'guarda': they nod off now and then). Guide: Mei, a
 * Chinese girl. Money: the normal coins. Progress: flags `chi:*` (Novo jogo clears them).
 */

export const CHI_ARTEFACTS = ['seda', 'papel', 'bussola'] as const;
type ArtId = (typeof CHI_ARTEFACTS)[number];
const ART_NAME: Record<ArtId, string> = { seda: 'o rolo de seda', papel: 'a folha de papel', bussola: 'a bússola chinesa' };
const SVG = (body: string) => `<svg class="icon-svg" viewBox="0 0 64 64" width="1em" height="1em" style="vertical-align:-0.12em">${body}</svg>`;
/** A roll of red silk with golden ends, its loose end hanging down. */
const SILK_ICON = SVG(
  '<path fill="#e03131" d="M28 40l-3 18 7-5 7 5-3-18z"/><rect x="9" y="18" width="46" height="24" rx="3" fill="#e03131"/><path stroke="#ff8787" stroke-width="2.5" d="M13 25h38M13 31h38M13 37h38"/><ellipse cx="9" cy="30" rx="5" ry="13" fill="#f2c94c" stroke="#a87b0a" stroke-width="2"/><ellipse cx="55" cy="30" rx="5" ry="13" fill="#f2c94c" stroke="#a87b0a" stroke-width="2"/>',
);
/** A sheet of paper with a few brush strokes. */
const PAPER_ICON = SVG(
  '<rect x="13" y="6" width="38" height="52" fill="#fffdf5" stroke="#b5a98f" stroke-width="3"/><g stroke="#222" stroke-width="3.5" stroke-linecap="round" fill="none"><path d="M24 16h12M30 13v14M23 27l14-3"/><path d="M26 36h10M31 33v15M25 44q6 4 12 0"/></g><circle cx="42" cy="50" r="3.5" fill="#e03131"/>',
);
/** The Chinese compass: a square bronze plate, a round middle, the black lodestone spoon. */
const COMPASS_ICON = SVG(
  '<rect x="5" y="5" width="54" height="54" rx="4" fill="#c08a3e" stroke="#7a5420" stroke-width="3"/><circle cx="32" cy="32" r="17" fill="#e8c27a" stroke="#7a5420" stroke-width="2"/><ellipse cx="28" cy="35" rx="9" ry="7" fill="#2b2b33"/><path d="M34 31L51 20" stroke="#2b2b33" stroke-width="4.5" stroke-linecap="round"/>',
);
/** The paper mould: a bamboo frame with the wet white pulp on it (no emoji: 🧻 would be a toilet roll!). */
const MOULD_ICON = SVG(
  '<rect x="8" y="10" width="48" height="44" rx="2" fill="#e9eef0" stroke="#b5a05a" stroke-width="6"/><path stroke="#cfd8dc" stroke-width="2" d="M14 22h36M14 32h36M14 42h36"/><path fill="#9fd3f0" d="M22 56l2 6 2-6zM40 56l2 6 2-6z"/>',
);
const ART_ICON: Record<ArtId, string> = { seda: SILK_ICON, papel: PAPER_ICON, bussola: COMPASS_ICON };
const ART_FACT: Record<ArtId, string> = {
  seda: 'A seda faz-se com o fio do casulo do bicho-da-seda. Os chineses guardaram este segredo durante muitos anos!',
  papel: 'O papel foi inventado aqui, na China, há quase dois mil anos.',
  bussola: 'A bússola chinesa era uma colher de pedra-íman. O cabo apontava sempre para sul!',
};
const WALL_REWARD = 3;
const PAPER_REWARD = 2;
const FIREWORKS_COST = 3;
const TEA_COST = 1;
const CAKE_COST = 2;
const KITE_COST = 2;
/** Seconds the wet sheet takes to dry on the wall. */
const DRY_TIME = 5;
const STONE = 'chi-pedra';
const MOULD = 'chi-molde';

export type MachineHooks = Pick<EraMachineOpts, 'energyFull' | 'hasNext' | 'setPlayerVisible' | 'onJump'>;

// ---------------------------------------------------------------- models
function silkRoll(): THREE.Group {
  const g = new THREE.Group();
  const red = mat(0xe03131, { roughness: 0.35 });
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.6, 16), red);
  roll.rotation.z = Math.PI / 2;
  roll.position.y = 0.12;
  g.add(roll);
  for (const s of [-1, 1]) {
    const end = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.03, 16), mat(0xf2c94c, { metalness: 0.5, roughness: 0.3 }));
    end.rotation.z = Math.PI / 2;
    end.position.set(s * 0.31, 0.12, 0);
    g.add(end);
  }
  const tail = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.3), mat(0xe03131, { side: THREE.DoubleSide, roughness: 0.35 }));
  tail.position.set(0, 0.02, 0.18);
  tail.rotation.x = -1.2;
  g.add(tail);
  return g;
}
function paperSheet(): THREE.Group {
  const g = new THREE.Group();
  const s = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.66), mat(0xfffdf5, { side: THREE.DoubleSide, roughness: 1 }));
  s.position.y = 0.4;
  g.add(s);
  return g;
}
/** The compass: a square bronze plate (the earth) with a round middle (the sky) and the black lodestone spoon. */
function compassModel(): THREE.Group {
  const g = new THREE.Group();
  const bronze = mat(0xc08a3e, { metalness: 0.55, roughness: 0.35 });
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 0.8), bronze);
  plate.position.y = 0.025;
  g.add(plate);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.02, 24), mat(0xe8c27a, { metalness: 0.4, roughness: 0.4 }));
  disc.position.y = 0.06;
  g.add(disc);
  for (let k = 0; k < 24; k++) {
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.012, 0.06), mat(0x5c3d14));
    const a = (k / 24) * Math.PI * 2;
    tick.position.set(Math.cos(a) * 0.34, 0.055, Math.sin(a) * 0.34);
    tick.rotation.y = -a;
    g.add(tick);
  }
  const stone = mat(0x26262e, { metalness: 0.6, roughness: 0.25 });
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), stone);
  bowl.scale.set(1.2, 0.8, 1);
  bowl.position.set(-0.03, 0.15, 0);
  g.add(bowl);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.26, 8), stone);
  handle.rotation.z = Math.PI / 2 - 0.25;
  handle.position.set(0.17, 0.17, 0);
  g.add(handle);
  return g;
}
/** A builder's stone (a big brick), as carried in front of her. */
function stoneModel(): THREE.Group {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.24, 0.26), mat(0x9a958a));
  b.position.y = 0.12;
  g.add(b);
  return g;
}
/** The paper mould: a bamboo frame with the wet white pulp on its screen. */
function mouldModel(): THREE.Group {
  const g = new THREE.Group();
  const bamboo = mat(0xb5a05a);
  for (const [w, d, x, z] of [[0.56, 0.04, 0, -0.3], [0.56, 0.04, 0, 0.3], [0.04, 0.64, -0.28, 0], [0.04, 0.64, 0.28, 0]] as const) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d), bamboo);
    bar.position.set(x, 0.02, z);
    g.add(bar);
  }
  const pulp = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.015, 0.58), mat(0xe9eef0, { roughness: 0.4 }));
  pulp.position.y = 0.03;
  g.add(pulp);
  g.rotation.x = -0.9; // held up in front of her
  const root = new THREE.Group();
  root.add(g);
  return root;
}
function teaCup(): THREE.Group {
  const g = new THREE.Group();
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.08, 12), mat(0xf8f9fa, { roughness: 0.3 }));
  cup.position.y = 0.05;
  g.add(cup);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.071, 0.065, 0.02, 12), mat(0x1c5fb3));
  band.position.y = 0.065;
  g.add(band);
  const tea = new THREE.Mesh(new THREE.CircleGeometry(0.062, 12), mat(0x9c7a2b));
  tea.rotation.x = -Math.PI / 2;
  tea.position.y = 0.085;
  g.add(tea);
  return g;
}
function cakeModel(): THREE.Group {
  const g = new THREE.Group();
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.095, 0.06, 16), mat(0xc98a45));
  c.position.y = 0.03;
  g.add(c);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.008, 4, 16), mat(0xa86a2b));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.062;
  g.add(ring);
  return g;
}
/** A swallow kite: a red and yellow diamond on two bamboo sticks, a tail of little bows. Faces +Z (its front). */
function kiteModel(color = 0xe03131): THREE.Group {
  const g = new THREE.Group();
  const sh = new THREE.Shape();
  sh.moveTo(0, 0.55);
  sh.lineTo(0.42, 0.05);
  sh.lineTo(0, -0.55);
  sh.lineTo(-0.42, 0.05);
  sh.lineTo(0, 0.55);
  const kite = new THREE.Mesh(new THREE.ShapeGeometry(sh), mat(color, { side: THREE.DoubleSide }));
  g.add(kite);
  const inner = new THREE.Mesh(new THREE.ShapeGeometry(sh), mat(0xf2c94c, { side: THREE.DoubleSide }));
  inner.scale.setScalar(0.5);
  inner.position.z = 0.01;
  g.add(inner);
  for (let k = 0; k < 4; k++) {
    const bow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.01), mat(k % 2 ? 0xf2c94c : color));
    bow.position.set(0, -0.7 - k * 0.22, 0);
    g.add(bow);
  }
  return g;
}
/** The kite in her hand (folded, with its reel). */
function kiteBundle(): THREE.Group {
  const g = kiteModel();
  g.scale.setScalar(0.4);
  g.position.y = 0.25;
  const root = new THREE.Group();
  root.add(g);
  return root;
}
registerItem(STONE, { name: 'pedra', icon: '🧱', build: stoneModel, edible: false });
registerItem(MOULD, { name: 'peneira com papel', icon: MOULD_ICON, build: mouldModel, edible: false });
registerItem('cha', { name: 'chá', icon: '🍵', build: teaCup, edible: true });
registerItem('bolinho-china', { name: 'bolinho', icon: '🥮', build: cakeModel, edible: true });
registerItem('pipa', { name: 'pipa', icon: '🪁', build: kiteBundle, edible: false });
registerItem('art-seda', { name: 'rolo de seda', icon: SILK_ICON, build: () => {
  const s = silkRoll();
  s.scale.setScalar(0.8);
  return s;
}, edible: false });
registerItem('art-papel', { name: 'folha de papel', icon: PAPER_ICON, build: () => {
  const s = paperSheet();
  s.scale.setScalar(0.6);
  return s;
}, edible: false });
registerItem('art-bussola', { name: 'bússola chinesa', icon: COMPASS_ICON, build: () => {
  const c = compassModel();
  c.scale.setScalar(0.5);
  return c;
}, edible: false });

/**
 * A Chinese person of the Han time (tomb figurines and paintings): a robe crossed over at the front (left over right)
 * with wide sleeves and a sash; women to the feet, men to the knee over trousers; hair in a topknot or buns; workers
 * and farmers in a straw hat. Faces −Z.
 */
export function chinese(o: { skin: number; hair: number; robe: number; trim?: number; woman?: boolean; hat?: 'straw' | 'cap' | 'buns' | 'topknot'; beard?: number; scale?: number }): Folk {
  const f = buildFolk({ shirt: o.robe, pants: 0x3b3b44, skin: o.skin, hair: o.hair });
  const cloth = mat(o.robe);
  const trim = mat(o.trim ?? 0x2b2b33);
  const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.33, o.woman ? 0.48 : 0.42, o.woman ? 1.2 : 0.72, 14), cloth);
  robe.position.y = o.woman ? 0.72 : 0.95;
  robe.castShadow = true;
  f.body.add(robe);
  const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.13, 14), trim);
  sash.position.y = 1.12;
  f.body.add(sash);
  // the collar crossed over the chest
  for (const [x, rz, l] of [[0.05, -0.6, 0.5], [-0.08, 0.6, 0.32]] as const) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.08, l, 0.04), trim);
    c.position.set(x, 1.42, -0.33);
    c.rotation.z = rz;
    f.body.add(c);
  }
  // wide sleeves
  for (const arm of [f.armL, f.armR]) {
    const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.2, 0.42, 8), cloth);
    sl.position.y = -0.46;
    arm.add(sl);
  }
  if (o.hat === 'straw') {
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.58, 0.3, 16), mat(0xd9b96b));
    hat.position.y = 0.34;
    f.head.add(hat);
  } else if (o.hat === 'cap') {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.22, 12), mat(0x1b1b22));
    cap.position.y = 0.3;
    f.head.add(cap);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.6, 4), mat(0xf2c94c));
    pin.rotation.z = Math.PI / 2;
    pin.position.y = 0.33;
    f.head.add(pin);
  } else if (o.hat === 'buns') {
    for (const s of [-1, 1]) {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), mat(o.hair));
      bun.position.set(s * 0.2, 0.24, 0.05);
      f.head.add(bun);
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 4, 10), trim);
      rib.position.set(s * 0.2, 0.2, 0.05);
      rib.rotation.x = Math.PI / 2;
      f.head.add(rib);
    }
  } else if (o.hat === 'topknot') {
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), mat(o.hair));
    knot.position.set(0, 0.36, 0.04);
    f.head.add(knot);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 4), mat(0xd9b96b));
    pin.rotation.z = Math.PI / 2;
    pin.position.set(0, 0.38, 0.04);
    f.head.add(pin);
  }
  if (o.woman && o.hat !== 'straw' && o.hat !== 'buns') {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), mat(o.hair));
    bun.position.set(0, 0.1, 0.27);
    f.head.add(bun);
  }
  if (o.beard !== undefined) {
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 6), mat(o.beard));
    beard.rotation.x = Math.PI;
    beard.position.set(0, -0.3, -0.2);
    f.head.add(beard);
  }
  if (o.scale) f.group.scale.setScalar(o.scale);
  return f;
}

/** Mei, the Chinese girl who guides her (eraguide: follows her, hints, asks the age's questions). Faces +Z. */
export const MEI: GuideLook = {
  name: 'Mei',
  city: 'China Antiga',
  intro: ['Olá! Eu sou a Mei!', 'Vivo aqui na China. Vem ver a Grande Muralha e a dança do dragão!'],
  pitch: 1.45,
  build: () => {
    const f = chinese({ skin: 0xf0c8a0, hair: 0x111111, robe: 0xf783ac, trim: 0xc92a2a, woman: true, hat: 'buns' });
    const root = new THREE.Group();
    f.group.rotation.y = Math.PI; // people face −Z; the guide code wants +Z
    root.add(f.group);
    return { root, head: f.head, legs: [f.legL, f.legR] };
  },
  scale: 0.62,
};

// ---------------------------------------------------------------- sounds
function noise(seconds: number, freq: number, vol = 0.2, q = 0.7, delay = 0): void {
  const ac = audioContext();
  if (!ac || ac.state !== 'running') return;
  const len = Math.floor(ac.sampleRate * seconds);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buf;
  const f = ac.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ac.createGain();
  const t = ac.currentTime + delay;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + Math.min(0.02, seconds * 0.2));
  g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  src.connect(f).connect(g).connect(ac.destination);
  src.start(t);
}
const nope = () => tone(200, 0, 0.2, 'triangle', 0.04);
const thud = () => {
  tone(70, 0, 0.3, 'sine', 0.14);
  noise(0.25, 300, 0.12, 0.8);
};
/** A big temple drum (boom) and the little cymbals (tsing). */
const drum = (vol: number) => {
  tone(85, 0, 0.35, 'sine', vol);
  noise(0.12, 160, vol * 0.8, 0.8);
};
const cymbal = (vol: number) => noise(0.45, 6500, vol, 0.5);
const gong = () => {
  [110, 165, 222, 330].forEach((f, i) => tone(f, i * 0.01, 3.2 - i * 0.5, 'sine', 0.09 - i * 0.015));
  noise(0.3, 400, 0.05, 0.6);
};
const pop = (delay = 0) => {
  noise(0.35, 900, 0.16, 0.5, delay);
  tone(160, delay, 0.2, 'sine', 0.06);
};

/** The dragon dance: a dragon head + body segments on poles, one dancer under each. */
interface Dancer {
  f: Folk;
  seg: THREE.Object3D;
  pole: THREE.Mesh;
}

export class ChinaPlay {
  readonly things: Interactable[] = [];
  private snack!: EraSnack;
  readonly machine: EraMachine;
  private readonly root = new THREE.Group();
  private readonly puff = puffTexture();
  private readonly particles: { s: THREE.Sprite; v: THREE.Vector3; life: number; max: number; g?: number }[] = [];
  private t = 0;
  private born = 0;
  private readonly flying: { g: THREE.Object3D; from: THREE.Vector3; t: number; done: () => void }[] = [];
  private readonly treasures: { g: THREE.Group; glint: THREE.Group; id: ArtId; y: number }[] = [];
  private readonly told = new Set<string>();

  // the wall
  private filling: { i: number; t: number } | null = null;
  private wasOnWall = false;
  private readonly foreman: Folk;
  private readonly carriers: { f: Folk; u: number; dir: number }[] = [];
  private readonly masons: Folk[] = [];
  // the paper workshop
  private readonly paperMaster: Folk;
  private readonly wetSheet: THREE.Mesh;
  private dryT = -1;
  private paperActAt = -99;
  private sheetReady = false;
  // silk
  private readonly worms: THREE.InstancedMesh;
  private readonly wormSpots: { x: number; y: number; z: number; a: number }[] = [];
  private wiggle = 0;
  private readonly weaver: Folk;
  private readonly shuttle: THREE.Mesh;
  private readonly reel: THREE.Group;
  // the square
  private readonly dancers: Dancer[] = [];
  private readonly dragonHead: THREE.Group;
  private readonly jaw: THREE.Object3D;
  private dragonNod = 0;
  private readonly drummer: Folk;
  private readonly cymbalist: Folk;
  private beat = 0;
  private readonly watchers: Folk[] = [];
  private readonly fireMaster: Folk;
  private rockets: { m: THREE.Group; v: number; t: number; color: number; at: number }[] = [];
  private fireQueue: number[] = [];
  // tea, kites, farmers, bell
  private readonly sellers: Folk[] = [];
  private readonly kiteKid: Folk;
  private readonly kidKite: THREE.Group;
  private readonly kidLine: THREE.Line;
  private readonly herKite: THREE.Group;
  private readonly herLine: THREE.Line;
  private readonly farmers: Folk[] = [];
  private bellSwing = 0;

  constructor(
    scene: THREE.Scene,
    private readonly world: ChinaWorld,
    private readonly ctx: GameCtx,
    hooks: MachineHooks,
  ) {
    scene.add(this.root);
    const obstacles = world.obstacles;
    // a treasure counted as found but missing from her bag goes back into it (see mesoplay.ts; after the start)
    setTimeout(() => {
      for (const a of CHI_ARTEFACTS) {
        if (this.hasArt(a) && ctx.bagCount(`art-${a}`) === 0) {
          ctx.give(`art-${a}`);
          ctx.stowCarried();
        }
      }
    }, 0);
    this.machine = new EraMachine(scene, obstacles, ctx, {
      at: CHI_MACHINE,
      prefix: 'chi',
      arts: CHI_ARTEFACTS.map((id) => ({ id, name: ART_NAME[id] })),
      coinWord: 'moedas',
      ...hooks,
    });
    this.things.push(...this.machine.things);

    // --- the Great Wall: the gaps already filled, the pile of stones, the compass on the tower, builders, foreman
    const filled = this.gapsFilled();
    for (let i = 0; i < GAPS.length; i++) {
      if (i < filled) {
        world.fills[i].visible = true;
        this.unblock(i);
      }
    }
    this.foreman = chinese({ skin: 0xe0b48c, hair: 0x2b2b2b, robe: 0x5c4a7a, trim: 0xf2c94c, hat: 'cap', beard: 0x2b2b2b });
    this.buildWallLife(obstacles);
    // --- the silk house: the silk roll; silkworms, the weaver, the reeler
    this.weaver = chinese({ skin: 0xf0c8a0, hair: 0x111111, robe: 0x4dabf7, trim: 0x1c5fb3, woman: true });
    this.shuttle = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.06), mat(0x8a5a2b));
    this.reel = new THREE.Group();
    this.worms = this.buildSilk(obstacles);
    // --- the paper workshop
    this.paperMaster = chinese({ skin: 0xd9a77c, hair: 0x6b6b6b, robe: 0x8a7a5a, trim: 0x3b2a1a, hat: 'topknot', beard: 0xdee2e6 });
    this.wetSheet = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.9), mat(0xc9d2d6, { roughness: 0.3, transparent: true, opacity: 0.9 }));
    this.buildPaper(obstacles);
    // --- the palace and the bell
    this.buildPalace();
    // --- the rice terraces
    this.buildRice();
    // --- the New Year square: the dragon dance, drums, fireworks, the tea merchant
    this.dragonHead = new THREE.Group();
    this.jaw = new THREE.Group();
    this.drummer = chinese({ skin: 0xe0b48c, hair: 0x111111, robe: 0xc92a2a, trim: 0xf2c94c, hat: 'topknot' });
    this.cymbalist = chinese({ skin: 0xd9a77c, hair: 0x111111, robe: 0xc92a2a, trim: 0xf2c94c, hat: 'topknot' });
    this.fireMaster = chinese({ skin: 0xe0b48c, hair: 0x3b3b3b, robe: 0x2b2b33, trim: 0xc92a2a, hat: 'cap' });
    this.buildSquare(obstacles);
    this.buildTea(obstacles);
    // --- the kite field
    this.kiteKid = chinese({ skin: 0xf0c8a0, hair: 0x111111, robe: 0x51cf66, trim: 0x2b8a3e, hat: 'topknot', scale: 0.6 });
    this.kidKite = kiteModel(0x1c7ed6);
    this.kidLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xffffff }));
    this.herKite = kiteModel(0xe03131);
    this.herKite.scale.setScalar(1.3);
    this.herKite.visible = false;
    this.herLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xffffff }));
    this.herLine.visible = false;
    this.buildKites(obstacles);
    // free food near where she arrives (erasnack.ts): her energy, now that the time machine is hidden away
    this.snack = new EraSnack(scene, obstacles, ctx, {
      kind: 'tea-buns',
      toward: TEA,
      energyFull: hooks.energyFull,
      tell: (l) => this.tell(l),
      ate: ['Pãezinhos ao vapor e chá! Que bom! Energia cheia!'],
      avoid: PATHS,
      heightAt: (x, z) => world.heightAt?.(x, z) ?? 0,
    });
    this.things.push(...this.snack.things);
  }

  // ------------------------------------------------------------------ helpers
  private flag(k: string): number {
    return this.ctx.flag(k);
  }
  private readonly queue: string[][] = [];
  private queuedFor = 0;
  private lastTold = 0;
  private tell(lines: string[]): void {
    this.queue.push(lines);
  }
  private flushTell(paused: boolean): void {
    if (!this.queue.length || paused || document.querySelector('.quiz')) return;
    const now = performance.now();
    if (!this.queuedFor) this.queuedFor = now;
    const busy = typeof speechSynthesis !== 'undefined' && (speechSynthesis.speaking || speechSynthesis.pending);
    if (busy && (now - this.queuedFor < 5000 || now - this.lastTold < 9000)) return;
    this.queuedFor = 0;
    this.lastTold = now;
    this.ctx.say(this.queue.shift()!);
  }
  private near(x: number, z: number, r: number): boolean {
    return Math.hypot(this.ctx.player.x - x, this.ctx.player.z - z) < r;
  }
  private once(key: string, lines: string[]): void {
    if (this.flag(key)) return;
    this.ctx.setFlag(key, 1);
    this.tell(lines);
  }
  private onceNow(key: string, lines: string[]): void {
    if (this.told.has(key)) return;
    this.told.add(key);
    this.tell(lines);
  }
  hasArt(a: ArtId): boolean {
    return this.flag(`chi:art:${a}`) > 0;
  }
  ready(): boolean {
    return this.machine.ready();
  }
  compassTarget(): THREE.Vector3 | null {
    return this.machine.compassTarget();
  }
  private place(f: Folk, x: number, z: number, rotY: number, obstacles: Obstacle[] | null, r = 0.5, y = 0): void {
    f.group.position.set(x, y, z);
    f.group.rotation.y = rotY;
    this.root.add(f.group);
    if (obstacles) obstacles.push(box(x, z, r));
  }
  /** Rotation so a person (who faces −Z) looks towards (x, z). */
  private static face(fromX: number, fromZ: number, x: number, z: number): number {
    return Math.atan2(-(x - fromX), -(z - fromZ));
  }
  private wave(f: Folk): void {
    f.armR.rotation.z = 2.4;
    setTimeout(() => (f.armR.rotation.z = 0), 1500);
  }
  private shakeHead(f: Folk): void {
    const t0 = performance.now();
    const tick = () => {
      const k = (performance.now() - t0) / 900;
      f.head.rotation.y = k < 1 ? Math.sin(k * Math.PI * 4) * 0.4 : 0;
      if (k < 1) requestAnimationFrame(tick);
    };
    tick();
  }
  /** Seated cross-legged on the ground (or on a seat of height `seatY`). */
  private sit(f: Folk, x: number, z: number, rotY: number, seatY = 0): void {
    f.group.position.set(x, seatY - 0.55 * f.group.scale.y, z);
    f.group.rotation.y = rotY;
    f.legL.rotation.x = f.legR.rotation.x = -1.3;
    f.legL.position.z = f.legR.position.z = -0.3;
    f.legL.position.y = f.legR.position.y = 0.62;
    this.root.add(f.group);
  }
  private burst(at: THREE.Vector3, n: number, color: number, speed = 2, size = 0.4, gravity = 4, life = 0.7): void {
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.puff, color, transparent: true, depthWrite: false }));
      s.position.copy(at);
      s.scale.setScalar(size);
      this.root.add(s);
      const a = Math.random() * Math.PI * 2;
      const e = (Math.random() - 0.3) * Math.PI * 0.5;
      const v = speed * (0.6 + Math.random() * 0.4);
      this.particles.push({ s, v: new THREE.Vector3(Math.cos(a) * Math.cos(e) * v, Math.sin(e) * v + speed * 0.4, Math.sin(a) * Math.cos(e) * v), life: 0, max: life + Math.random() * 0.6, g: gravity });
    }
  }
  private personTap(f: Folk, lines: () => string[], r = 2.3): Interactable {
    return {
      object: f.group,
      position: f.group.position.clone().setY(0),
      radius: r,
      keepClear: 1.5,
      requiresClick: true,
      interact: () => {
        this.wave(f);
        this.tell(lines());
        return false;
      },
    };
  }
  /** A tap target without a body (a building, a field): an invisible box. */
  private tapAt(x: number, z: number, y: number, size: [number, number, number], standAt: [number, number], r: number, act: () => void): Interactable {
    const hit = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    hit.position.set(x, y, z);
    this.root.add(hit);
    return {
      object: hit,
      position: new THREE.Vector3(standAt[0], 0, standAt[1]),
      radius: r,
      requiresClick: true,
      interact: () => {
        act();
        return false;
      },
    };
  }
  /** An artefact flies into her hands: bag + flag + fanfare + how many are left. */
  private award(a: ArtId, obj: THREE.Object3D, before: string[] = []): void {
    if (this.hasArt(a)) return;
    this.ctx.setFlag(`chi:art:${a}`, 1);
    const from = new THREE.Vector3();
    obj.getWorldPosition(from);
    this.root.attach(obj);
    this.flying.push({
      g: obj,
      from,
      t: 0,
      done: () => {
        obj.removeFromParent();
        this.ctx.give(`art-${a}`);
        [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.2, 'triangle', 0.06));
        const n = CHI_ARTEFACTS.filter((x) => this.hasArt(x)).length;
        const left = CHI_ARTEFACTS.length - n;
        this.tell([
          ...before,
          `Encontraste um tesouro: ${ART_NAME[a]}!`,
          ART_FACT[a],
          left > 0 ? `Já tens ${n === 1 ? 'um' : 'dois'}. Falta${left > 1 ? 'm' : ''} ${left === 1 ? 'um' : 'dois'}!` : 'Já tens os três tesouros! Vamos à máquina do tempo!',
        ]);
      },
    });
  }
  /** A treasure in plain sight with golden sparkles: walking up to it (or tapping it) = it's hers. */
  private placeTreasure(id: ArtId, model: THREE.Object3D, scale: number, x: number, z: number, y: number, radius: number, line: string): THREE.Group {
    const g = new THREE.Group();
    model.scale.setScalar(scale);
    g.add(model);
    const glint = glints(0.55, 0.5);
    g.add(glint);
    g.position.set(x, y, z);
    this.root.add(g);
    g.visible = !this.hasArt(id);
    this.treasures.push({ g, glint, id, y });
    this.things.push({
      object: g,
      position: new THREE.Vector3(x, 0, z),
      radius,
      interact: () => {
        if (this.hasArt(id)) return;
        // (the compass: only from the tower's top — from below she'd be a long way under it)
        if (Math.abs(this.ctx.player.y - y) > 2.5) return;
        glint.removeFromParent();
        this.award(id, g, [line]);
      },
    });
    return g;
  }

  // ------------------------------------------------------------------ the Great Wall (the hard task)
  private gapsFilled(): number {
    return Math.min(GAPS.length, this.flag('chi:gaps'));
  }
  /** Take a gap's obstacle out of the world (the stone course is in: she can walk over it). */
  private unblock(i: number): void {
    const o = this.world.gapObstacles[i];
    const k = this.world.obstacles.indexOf(o);
    if (k >= 0) this.world.obstacles.splice(k, 1);
  }
  private onWall(): boolean {
    return this.ctx.player.y > WALL.h - 0.6;
  }
  private hasStone(): boolean {
    return this.ctx.carried() === STONE || this.ctx.bagCount(STONE) > 0;
  }
  private buildWallLife(obstacles: Obstacle[]): void {
    // the builders' pile of stones at the west end of the walkway, a basket on a rope over the parapet
    const pile = new THREE.Group();
    const stone = mat(0x9a958a);
    const r = rng(17);
    for (let k = 0; k < 9; k++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.24, 0.26), stone);
      const row = k < 5 ? 0 : k < 8 ? 1 : 2;
      b.position.set((r() - 0.5) * 0.5, 0.12 + row * 0.24, -0.9 + (k % 5) * 0.42 + row * 0.2);
      b.rotation.y = (r() - 0.5) * 0.4;
      pile.add(b);
    }
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.22, 0.35, 10), mat(0xc9a86b));
    basket.position.set(0.1, 0.18, 1.3);
    pile.add(basket);
    pile.position.set(PILE.x, WALL.h, PILE.z);
    this.root.add(pile);
    obstacles.push({ minX: WALL.x0, maxX: PILE.x + 0.5, minZ: WALL.z - WALL.half, maxZ: WALL.z + WALL.half, height: WALL.h + 0.6 });
    this.things.push({
      object: pile,
      position: new THREE.Vector3(PILE.x + 1.4, 0, PILE.z),
      radius: 2.1,
      requiresClick: true,
      interact: () => {
        this.takeStone();
        return false;
      },
    });
    // each gap: a tap target (with a stone: it goes in; without: what to do)
    GAPS.forEach((gx, i) => {
      const hit = new THREE.Mesh(new THREE.BoxGeometry(GAP_W, 1.2, WALL.half * 2 + 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
      hit.position.set(gx, WALL.h - 0.4, WALL.z);
      this.root.add(hit);
      this.things.push({
        object: hit,
        position: new THREE.Vector3(gx - GAP_W / 2 - 0.7, 0, WALL.z),
        radius: 1.6,
        requiresClick: true,
        interact: () => {
          if (i < this.gapsFilled()) return false;
          if (i > this.gapsFilled()) {
            this.tell(['Primeiro tapa o buraco que está mais perto da rampa!']);
            return false;
          }
          if (this.hasStone()) this.fillGap();
          else {
            nope();
            this.tell(['Este buraco precisa de uma pedra.', 'Há um monte de pedras ao fundo da muralha, ao pé da rampa.']);
          }
          return false;
        },
      });
    });
    // the foreman at the foot of the ramp
    this.place(this.foreman, FOREMAN.x, FOREMAN.z, ChinaPlay.face(FOREMAN.x, FOREMAN.z, RAMP.x, RAMP.foot + 1), obstacles, 0.5);
    this.things.push(
      this.personTap(this.foreman, () =>
        this.flag('chi:wall')
          ? ['Obrigado pela ajuda! A muralha está muito mais forte.', 'Os soldados vigiam lá de cima da torre.']
          : ['Sou o mestre de obras desta muralha.', 'Faltam pedras lá em cima! Sobe a rampa, pega numa pedra do monte e leva-a ao buraco.', 'Tapa os buracos todos e chegas à torre!'],
      ),
    );
    // carriers bring stones along the foot of the unfinished wall (a pole on the shoulder, a basket each end)
    for (let k = 0; k < 2; k++) {
      const f = chinese({ skin: [0xd9a77c, 0xc68b5e][k], hair: 0x111111, robe: [0x8a7a5a, 0x6b7a8a][k], trim: 0x3b2a1a, hat: 'straw' });
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.8, 5), mat(0x8a6a44));
      pole.rotation.z = Math.PI / 2;
      pole.position.set(0, 1.8, 0);
      f.body.add(pole);
      for (const s of [-1, 1]) {
        const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.7, 3), mat(0x5c4630));
        rope.position.set(s * 0.85, 1.45, 0);
        f.body.add(rope);
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.3, 8), mat(0xc9a86b));
        b.position.set(s * 0.85, 1.0, 0);
        f.body.add(b);
        const st = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.15, 0.2), stone);
        st.position.set(s * 0.85, 1.2, 0);
        f.body.add(st);
      }
      f.armL.rotation.x = f.armR.rotation.x = 2.6; // hands up on the pole
      f.armL.rotation.z = -0.4;
      f.armR.rotation.z = 0.4;
      this.root.add(f.group);
      this.carriers.push({ f, u: k * 0.5, dir: k ? -1 : 1 });
    }
    // two masons laying stones on the low courses
    for (const x of [-60, -53]) {
      const f = chinese({ skin: 0xd9a77c, hair: 0x111111, robe: 0x7a6a50, trim: 0x3b2a1a, hat: 'straw' });
      this.place(f, x, WALL.z + 0.6, Math.PI, null, 0.5, BUILD.h);
      f.body.rotation.x = -0.35; // bending over the stones
      this.masons.push(f);
    }
    addNoSpawnZone({ minX: BUILD.x0 - 2, maxX: BUILD.x1, minZ: WALL.z - 4, maxZ: WALL.z + 6 });
    // the compass on its pedestal on the tower's top
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 1.0, 10), mat(0xd9d4c7));
    ped.position.set(COMPASS.x, TOWER.top + 0.5, COMPASS.z);
    this.root.add(ped);
    this.world.obstacles.push(box(COMPASS.x, COMPASS.z, 0.5));
    this.placeTreasure('bussola', compassModel(), 1.1, COMPASS.x, COMPASS.z, TOWER.top + 1.0, 1.9, 'Uma bússola, lá no alto da torre!');
  }
  private takeStone(): void {
    if (this.gapsFilled() >= GAPS.length) {
      this.tell(['A muralha já está pronta! Já não faltam pedras.']);
      return;
    }
    if (this.hasStone()) {
      if (this.ctx.carried() !== STONE) {
        // (the stone she put in her bag goes back into her hands)
        this.ctx.give(STONE);
        this.ctx.useUp(STONE);
      }
      return;
    }
    this.ctx.give(STONE);
    thud();
    this.burst(new THREE.Vector3(PILE.x, WALL.h + 0.5, PILE.z), 5, 0xb5ab98, 1.2, 0.35);
    this.once('chi:stone1', ['Uma pedra! Leva-a ao buraco da muralha.']);
  }
  private fillGap(): void {
    const i = this.gapsFilled();
    if (i >= GAPS.length || this.filling) return;
    if (this.ctx.carried() === STONE) this.ctx.setCarried(null);
    else this.ctx.useUp(STONE);
    this.ctx.setFlag('chi:gaps', i + 1);
    this.filling = { i, t: 0 };
    const fill = this.world.fills[i];
    fill.visible = true;
    fill.position.y = 1.6;
  }
  private updateWall(dt: number, paused: boolean): void {
    const p = this.ctx.player;
    const on = this.onWall();
    const filled = this.gapsFilled();
    // first time at the foot of the ramp / on the wall
    if (this.near(RAMP.x, RAMP.foot + 1.5, 6)) this.once('chi:wallintro', ['A Grande Muralha da China!', 'Ainda está a ser construída. Faltam pedras lá em cima: sobe a rampa e ajuda os construtores!']);
    if (on && !this.wasOnWall && filled < GAPS.length) this.onceNow('wallup', ['Pega numa pedra do monte e leva-a ao buraco!']);
    this.wasOnWall = on;
    if (!paused && on) {
      // walking into the pile = a stone (if her hands are free of stones)
      if (Math.hypot(p.x - (PILE.x + 0.9), p.z - PILE.z) < 1.3 && !this.hasStone() && filled < GAPS.length && !this.filling) this.takeStone();
      // walking up to the next gap with a stone = it goes in
      if (filled < GAPS.length && this.hasStone() && !this.filling) {
        const gx = GAPS[filled] - GAP_W / 2;
        if (p.x < gx + 0.1 && Math.hypot(p.x - gx, p.z - WALL.z) < 1.25) this.fillGap();
      }
    }
    // the stone course drops into its gap: a thud, dust, the builders cheer
    if (this.filling && !paused) {
      const f = this.filling;
      f.t += dt;
      const fill = this.world.fills[f.i];
      const k = Math.min(1, f.t / 0.45);
      fill.position.y = 1.6 * (1 - k * k);
      if (k >= 1) {
        fill.position.y = 0;
        this.unblock(f.i);
        thud();
        feel('kind');
        this.burst(new THREE.Vector3(GAPS[f.i], WALL.h + 0.2, WALL.z), 10, 0xc9bfa8, 1.6, 0.45);
        this.wave(this.foreman);
        this.filling = null;
        const n = f.i + 1;
        const left = GAPS.length - n;
        if (left > 0) {
          [523, 659].forEach((fr, j) => tone(fr, j * 0.1, 0.15, 'triangle', 0.05));
          this.tell([n === 1 ? 'Muito bem! O buraco ficou tapado!' : 'Mais um buraco tapado!', left === 1 ? 'Só falta um!' : `Faltam ${['', 'um', 'dois', 'três', 'quatro'][left]}.`]);
        } else if (!this.flag('chi:wall')) {
          this.ctx.setFlag('chi:wall', 1);
          this.ctx.addCoins(WALL_REWARD);
          [523, 659, 784, 1047].forEach((fr, j) => tone(fr, j * 0.1, 0.18, 'triangle', 0.06));
          this.tell(['A muralha está pronta! O caminho para a torre está aberto!', `O mestre de obras dá-te ${['', '', '', 'três'][WALL_REWARD] || WALL_REWARD} moedas.`, 'Lá em cima da torre há uma coisa a brilhar…']);
        }
      }
    }
    // the carriers walk to and fro at the foot of the unfinished wall
    for (const c of this.carriers) {
      if (!paused) c.u += dt * 0.05 * c.dir;
      if (c.u > 1) (c.u = 1), (c.dir = -1);
      if (c.u < 0) (c.u = 0), (c.dir = 1);
      const x = BUILD.x0 + 4 + c.u * (BUILD.x1 - BUILD.x0 - 8);
      c.f.group.position.set(x, 0, WALL.z + 4.2 + (c.dir > 0 ? 0 : 1.6));
      c.f.group.rotation.y = c.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      const sw = Math.sin(this.t * 6 + c.u * 40) * 0.5;
      c.f.legL.rotation.x = sw;
      c.f.legR.rotation.x = -sw;
      c.f.body.position.y = Math.abs(sw) * 0.06;
    }
    this.masons.forEach((m, i) => (m.armR.rotation.x = 1.0 + Math.max(0, Math.sin(this.t * 5 + i * 2)) * 0.6));
    this.foreman.armR.rotation.x = 0.4 + Math.max(0, Math.sin(this.t * 0.8)) * 0.8;
  }

  // ------------------------------------------------------------------ silk
  private buildSilk(obstacles: Obstacle[]): THREE.InstancedMesh {
    const S = SILK;
    // racks of round bamboo trays, mulberry leaves on them and the silkworms eating (instanced), cocoons on one tray
    const rack = new THREE.Group();
    const wood = mat(0x8a6a44);
    const leaf = mat(0x5c9e31);
    const tray = mat(0xc9a86b);
    const rx = S.x0 + 2.4;
    const rz = S.z1 - 1.4;
    for (const [dx, dz] of [[-1.2, -0.6], [1.2, -0.6], [-1.2, 0.6], [1.2, 0.6]]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.0, 5), wood);
      post.position.set(rx + dx, 1.3, rz + dz);
      rack.add(post);
    }
    for (let k = 0; k < 3; k++) {
      const y = 0.75 + k * 0.6;
      const t = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.06, 16), tray);
      t.scale.z = 0.55;
      t.position.set(rx, y, rz);
      rack.add(t);
      const l = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.03, 12), leaf);
      l.scale.z = 0.5;
      l.position.set(rx, y + 0.045, rz);
      rack.add(l);
      if (k === 2) {
        for (let c = 0; c < 10; c++) {
          const coc = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), mat(0xfffbe6));
          coc.scale.set(1, 0.7, 1.5);
          coc.position.set(rx - 0.8 + c * 0.18, y + 0.09, rz + (c % 2 ? 0.15 : -0.15));
          rack.add(coc);
        }
      } else {
        for (let w = 0; w < 16; w++) {
          const a = (w / 16) * Math.PI * 2;
          this.wormSpots.push({ x: rx + Math.cos(a) * (0.35 + (w % 3) * 0.2), y: y + 0.09, z: rz + Math.sin(a) * 0.25, a });
        }
      }
    }
    this.root.add(rack);
    const wormGeo = new THREE.CapsuleGeometry(0.035, 0.12, 3, 6);
    wormGeo.rotateZ(Math.PI / 2);
    const worms = new THREE.InstancedMesh(wormGeo, mat(0xf8f4e8), this.wormSpots.length);
    this.root.add(worms);
    // the loom with its warp and the red cloth growing, the weaver on her bench
    const lx = (S.x0 + S.x1) / 2;
    const lz = S.z0 + 2.6;
    const loom = new THREE.Group();
    for (const s of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.4, 1.4), wood);
      side.position.set(lx + s * 0.75, 0.9, lz);
      loom.add(side);
    }
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.7), mat(0xe03131, { side: THREE.DoubleSide, roughness: 0.4 }));
    cloth.rotation.x = -Math.PI / 2 + 0.3;
    cloth.position.set(lx, 1.0, lz + 0.35);
    loom.add(cloth);
    for (let k = 0; k < 14; k++) {
      const warp = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.8), mat(0xffc9c9));
      warp.position.set(lx - 0.65 + k * 0.1, 1.15, lz - 0.35);
      warp.rotation.x = 0.3;
      loom.add(warp);
    }
    this.root.add(loom);
    this.shuttle.position.set(lx, 1.12, lz - 0.2);
    this.root.add(this.shuttle);
    this.sit(this.weaver, lx, lz + 1.05, 0, 0.6);
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.4), wood);
    bench.position.set(lx, 0.55, lz + 1.15);
    this.root.add(bench);
    // the reeler: cocoons in a pot of warm water, the thread wound on a turning reel
    const px = S.x1 - 2.2;
    const pz = S.z1 - 1.6;
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.28, 0.4, 12), mat(0x5c4630));
    pot.position.set(px, 0.5, pz);
    this.root.add(pot);
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.0, 0.06), wood);
      post.position.set(px + 0.8, 0.8, pz + s * 0.35);
      this.root.add(post);
    }
    for (let k = 0; k < 6; k++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.6, 0.03), wood);
      spoke.rotation.x = (k * Math.PI) / 6;
      this.reel.add(spoke);
    }
    const yarn = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.5, 10, 1, true), mat(0xfff3bf, { side: THREE.DoubleSide }));
    yarn.rotation.z = Math.PI / 2;
    this.reel.add(yarn);
    this.reel.position.set(px + 0.8, 1.25, pz);
    this.reel.rotation.y = Math.PI / 2;
    this.root.add(this.reel);
    const reeler = chinese({ skin: 0xe0b48c, hair: 0x2b2b2b, robe: 0xf2c94c, trim: 0xa86a2b, woman: true });
    this.place(reeler, px - 0.6, pz - 0.2, ChinaPlay.face(px - 0.6, pz - 0.2, px + 0.8, pz), null);
    reeler.armR.rotation.x = 1.0;
    reeler.armL.rotation.x = 0.8;
    // the little table in front with the silk roll (the treasure)
    const table = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.7, 0.7), mat(0x7a1b1b));
    table.position.set(SILK_ROLL.x, 0.35, SILK_ROLL.z);
    this.root.add(table);
    obstacles.push(box(SILK_ROLL.x, SILK_ROLL.z, 0.55));
    for (const dx of [-0.4, 0.4]) {
      const l = lantern(0.45);
      l.position.set(SILK.x0 + 0.5 + (dx > 0 ? SILK.x1 - SILK.x0 - 1 : 0), 3.0, SILK.z1 - 0.3);
      this.root.add(l);
    }
    this.placeTreasure('seda', silkRoll(), 1.4, SILK_ROLL.x, SILK_ROLL.z, 0.7, 2.2, 'Um rolo de seda vermelha, macia e brilhante!');
    // taps: the trays (the worms wriggle and spin), the weaver
    this.things.push(
      this.tapAt(rx, rz, 1.4, [2.6, 2.4, 1.6], [rx, S.z1 + 1.3], 2.6, () => {
        this.wiggle = 3;
        tone(1400, 0, 0.05, 'sine', 0.02);
        tone(1600, 0.08, 0.05, 'sine', 0.02);
        this.tell(this.flag('chi:worms') ? ['Os bichos-da-seda estão sempre a comer!'] : ['Olha os bichos-da-seda! Comem folhas de amoreira.', 'Depois fazem um casulo com um fio muito, muito comprido. É desse fio que se faz a seda!']);
        this.ctx.setFlag('chi:worms', 1);
      }),
      this.personTap(this.weaver, () => ['Sou tecedeira. Teço o fio de seda no tear.', 'Com a seda fazem-se vestidos lindos para o imperador!'], 3.2),
    );
    addNoSpawnZone({ minX: SILK_ROLL.x - 2, maxX: SILK_ROLL.x + 2, minZ: SILK_ROLL.z - 1, maxZ: SILK_ROLL.z + 2 });
    return worms;
  }

  // ------------------------------------------------------------------ the paper workshop
  private buildPaper(obstacles: Obstacle[]): void {
    // the vat of wet pulp (a big wooden tub with milky water), the master with his paddle
    const tub = new THREE.Mesh(new THREE.CylinderGeometry(VAT.r, VAT.r * 0.9, 0.8, 18), mat(0x8a6a44));
    tub.position.set(VAT.x, 0.4, VAT.z);
    this.root.add(tub);
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(VAT.r + 0.01, 0.03, 4, 20), mat(0x3b3b3b));
    hoop.rotation.x = Math.PI / 2;
    hoop.position.set(VAT.x, 0.6, VAT.z);
    this.root.add(hoop);
    const pulp = new THREE.Mesh(new THREE.CircleGeometry(VAT.r - 0.05, 18), mat(0xdfe6e8, { roughness: 0.25 }));
    pulp.rotation.x = -Math.PI / 2;
    pulp.position.set(VAT.x, 0.75, VAT.z);
    this.root.add(pulp);
    obstacles.push(box(VAT.x, VAT.z, VAT.r));
    const mx = VAT.x - VAT.r - 0.9;
    this.place(this.paperMaster, mx, VAT.z + 0.2, ChinaPlay.face(mx, VAT.z + 0.2, VAT.x, VAT.z), obstacles, 0.45);
    const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.1, 0.12), mat(0x8a6a44));
    paddle.position.set(0, -0.75, -0.05);
    this.paperMaster.armR.add(paddle);
    // a mould leaning on the tub
    const spare = mouldModel();
    spare.position.set(VAT.x + VAT.r + 0.1, 0.45, VAT.z + 0.4);
    spare.rotation.z = -0.4;
    this.root.add(spare);
    // the wet sheet on the drying wall (hidden until she puts one up)
    this.wetSheet.position.set((DRY.x0 + DRY.x1) / 2, 1.45, DRY.z + 0.012);
    this.wetSheet.visible = false;
    this.root.add(this.wetSheet);
    const standVat = new THREE.Vector3(VAT.x, 0, VAT.z - VAT.r - 0.75);
    const standWall = new THREE.Vector3((DRY.x0 + DRY.x1) / 2, 0, DRY.z + 1.0);
    this.things.push(
      // 1) into the vat: she dips the mould and lifts the pulp
      { object: tub, position: standVat, radius: 1.5, interact: () => this.dip() },
      // 2) the white wall: the wet sheet goes up to dry; 3) when dry: she peels it off
      {
        object: this.wetSheet,
        position: standWall,
        radius: 1.7,
        interact: () => {
          if (this.ctx.carried() === MOULD || this.ctx.bagCount(MOULD) > 0) this.pasteSheet();
          else if (this.sheetReady) this.peel();
        },
      },
      this.tapAt((DRY.x0 + DRY.x1) / 2, DRY.z + 0.1, 1.3, [DRY.x1 - DRY.x0, 2.2, 0.5], [standWall.x, standWall.z], 2.2, () => {
        if (this.ctx.carried() === MOULD || this.ctx.bagCount(MOULD) > 0) this.pasteSheet();
        else if (this.sheetReady) this.peel();
        else if (this.t - this.paperActAt < 1.5) return;
        else if (this.dryT >= 0 && this.t - this.paperActAt > 1.5) this.tell(['Ainda está a secar… Espera um bocadinho!']);
        else this.tell(['Aqui secam as folhas de papel, ao sol.']);
      }),
      this.personTap(this.paperMaster, () =>
        this.flag('chi:paper')
          ? ['Já sabes fazer papel! Na China escreve-se com pincel e tinta.']
          : ['Sou o mestre do papel. Queres fazer uma folha?', 'Mergulha a peneira na cuba! Depois põe a folha a secar na parede branca.'],
      ),
    );
  }
  private dip(): void {
    if (this.ctx.carried() === MOULD || this.ctx.bagCount(MOULD) > 0) {
      this.tell(['Agora leva a peneira à parede branca!']);
      return;
    }
    if (this.dryT >= 0 || this.sheetReady) {
      this.tell(['A tua folha está na parede branca!']);
      return;
    }
    this.ctx.give(MOULD);
    noise(0.5, 700, 0.1, 0.6);
    tone(500, 0.15, 0.08, 'sine', 0.03);
    this.burst(new THREE.Vector3(VAT.x, 0.9, VAT.z - 0.4), 8, 0xdfe6e8, 1.4, 0.25);
    this.wave(this.paperMaster);
    this.tell(this.flag('chi:dip') ? ['Mais uma folha! Leva-a à parede branca.'] : ['Mergulhaste a peneira na cuba!', 'A pasta de papel ficou na peneira. Agora leva-a à parede branca, para secar ao sol.']);
    this.ctx.setFlag('chi:dip', 1);
  }
  private pasteSheet(): void {
    if (this.dryT >= 0 || this.sheetReady) return;
    if (this.ctx.carried() === MOULD) this.ctx.setCarried(null);
    else this.ctx.useUp(MOULD);
    this.wetSheet.visible = true;
    (this.wetSheet.material as THREE.MeshStandardMaterial).color.setHex(0xc9d2d6);
    this.dryT = 0;
    this.paperActAt = this.t;
    noise(0.3, 1200, 0.06, 0.6);
    this.tell(['A folha está na parede. Agora o sol seca-a…', 'Espera um bocadinho!']);
  }
  private peel(): void {
    if (!this.sheetReady) return;
    this.sheetReady = false;
    this.dryT = -1;
    this.paperActAt = this.t;
    this.wetSheet.visible = false;
    noise(0.25, 3000, 0.05, 0.6);
    if (!this.flag('chi:paper')) {
      this.ctx.setFlag('chi:paper', 1);
      this.ctx.addCoins(PAPER_REWARD);
      feel('kind');
    }
    if (!this.hasArt('papel')) {
      const sheet = paperSheet();
      sheet.position.copy(this.wetSheet.position).setY(1.05);
      this.root.add(sheet);
      this.award('papel', sheet, ['Fizeste uma folha de papel!', `O mestre do papel dá-te ${PAPER_REWARD === 2 ? 'duas' : PAPER_REWARD} moedas.`]);
    } else {
      [659, 784].forEach((f, i) => tone(f, i * 0.09, 0.12, 'triangle', 0.05));
      this.tell(['Mais uma folha de papel, bem branquinha!']);
    }
  }
  private updatePaper(dt: number, paused: boolean): void {
    if (this.near(VAT.x, VAT.z, 7)) this.once('chi:papersee', ['A oficina do papel!', 'Mergulha a peneira na cuba e faz uma folha de papel!']);
    this.paperMaster.armR.rotation.x = 0.9 + Math.sin(this.t * 2.2) * 0.35;
    if (this.dryT >= 0 && !paused) {
      this.dryT += dt;
      const k = Math.min(1, this.dryT / DRY_TIME);
      (this.wetSheet.material as THREE.MeshStandardMaterial).color.setRGB(0.79 + 0.21 * k, 0.82 + 0.17 * k, 0.84 + 0.12 * k);
      if (Math.floor((this.dryT - dt) * 2) !== Math.floor(this.dryT * 2) && k < 1) this.burst(this.wetSheet.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.5, 0, 0.2)), 1, 0xffffff, 0.5, 0.3, -0.5, 1.0);
      if (k >= 1 && !this.sheetReady) {
        this.sheetReady = true;
        [880, 1175].forEach((f, i) => tone(f, i * 0.1, 0.15, 'sine', 0.05));
        this.tell(['Já está seca! Toca na folha para a tirares.']);
      }
    }
  }

  // ------------------------------------------------------------------ palace, bell, rice
  private buildPalace(): void {
    const P = PALACE;
    this.things.push(
      this.tapAt((P.x0 + P.x1) / 2, (P.z0 + P.z1) / 2, 4, [P.x1 - P.x0, 8, P.z1 - P.z0], [(P.x0 + P.x1) / 2, P.z1 + 3.4], 3, () =>
        this.tell(['O palácio do imperador!', 'O imperador da China vivia num palácio enorme, com telhados dourados.']),
      ),
      this.tapAt(BELL.x, BELL.z, 2.6, [2, 2.2, 2], [BELL.x, BELL.z + 2.6], 2.8, () => {
        this.bellSwing = 1;
        gong();
        this.onceNow('bell', ['O sino de bronze! O som ouve-se muito longe.']);
      }),
    );
    // two guards of honour at the palace door (friendly, they don't move)
    for (const s of [-1, 1]) {
      const g = chinese({ skin: 0xe0b48c, hair: 0x111111, robe: 0xc92a2a, trim: 0xf2c94c, hat: 'cap' });
      this.place(g, (P.x0 + P.x1) / 2 + s * 1.6, P.z1 - 1.4, 0, null, 0.4, P.base);
      g.group.rotation.y = Math.PI;
    }
  }
  private buildRice(): void {
    const R = RICE;
    const dz = (R.z1 - R.z0) / R.steps.length;
    const spots: [number, number, number][] = [
      [R.x0 + 5, R.z0 + 1.8, 0],
      [R.x0 + 12, R.z0 + 4, 0],
      [R.x0 + 19, R.z0 + dz + 3, 1],
      [R.x0 + 8, R.z0 + 2 * dz + 4, 2],
    ];
    spots.forEach(([x, z, k], i) => {
      const f = chinese({ skin: [0xd9a77c, 0xc68b5e, 0xe0b48c, 0xd9a77c][i], hair: 0x111111, robe: [0x4a7a9a, 0x8a7a5a, 0x5c7a5a, 0x7a5a5a][i], trim: 0x3b2a1a, woman: i % 2 === 1, hat: 'straw' });
      this.place(f, x, z, i % 2 ? 0 : Math.PI, null, 0.4, R.steps[k] - 0.15);
      f.body.rotation.x = -0.6; // bent over, planting
      this.farmers.push(f);
    });
    this.things.push(this.personTap(this.farmers[0], () => ['Estamos a plantar arroz.', 'O arroz cresce dentro de água! Na China come-se arroz todos os dias.'], 3.4));
  }

  // ------------------------------------------------------------------ the New Year square
  private buildSquare(obstacles: Obstacle[]): void {
    const F = FEST;
    // the dragon: a big head (red and gold, eyes, horns, whiskers, a jaw that snaps) and 7 body segments, each on a pole
    const red = mat(0xe03131, { roughness: 0.5 });
    const gold = mat(0xf2c94c, { metalness: 0.4, roughness: 0.4 });
    const green = mat(0x2b8a3e);
    const H = this.dragonHead;
    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 1.2), red);
    H.add(skull);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.4, 0.6), red);
    snout.position.set(0, 0.05, -0.8);
    H.add(snout);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), gold);
    nose.position.set(0, 0.25, -1.05);
    H.add(nose);
    this.jaw.position.set(0, -0.2, -0.4);
    const jawM = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.14, 0.8), gold);
    jawM.position.set(0, -0.05, -0.35);
    this.jaw.add(jawM);
    const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.5), mat(0xff6b6b));
    tongue.position.set(0, 0.04, -0.45);
    this.jaw.add(tongue);
    H.add(this.jaw);
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), mat(0xffffff));
      eye.position.set(s * 0.32, 0.3, -0.45);
      H.add(eye);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), mat(0x111111));
      pupil.position.set(s * 0.36, 0.32, -0.58);
      H.add(pupil);
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.6, 6), gold);
      horn.position.set(s * 0.25, 0.6, 0.15);
      horn.rotation.x = 0.6;
      H.add(horn);
      const whisker = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.01, 0.9, 4), gold);
      whisker.position.set(s * 0.55, 0.0, -0.9);
      whisker.rotation.z = s * 1.2;
      H.add(whisker);
      const mane = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.5, 5), green);
      mane.position.set(s * 0.45, 0.2, 0.45);
      mane.rotation.z = s * -1.0;
      H.add(mane);
    }
    for (let k = 0; k < 3; k++) {
      const m = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.45, 5), green);
      m.position.set(0, 0.5, 0.2 + k * 0.25);
      m.rotation.x = 0.6;
      H.add(m);
    }
    this.root.add(H);
    const N = 8;
    for (let i = 0; i < N; i++) {
      const f = chinese({ skin: [0xe0b48c, 0xd9a77c, 0xf0c8a0][i % 3], hair: 0x111111, robe: 0xf2c94c, trim: 0xc92a2a });
      f.armL.rotation.x = f.armR.rotation.x = 2.9; // both hands up on the pole
      f.armL.rotation.z = 0.25;
      f.armR.rotation.z = -0.25;
      this.root.add(f.group);
      let seg: THREE.Object3D;
      if (i === 0) seg = H;
      else {
        const g = new THREE.Group();
        const r = i === N - 1 ? 0.4 : 0.5 - i * 0.012;
        const body = new THREE.Mesh(i === N - 1 ? new THREE.ConeGeometry(r, 2.0, 10) : new THREE.CylinderGeometry(r, r, 2.05, 10), red);
        body.rotation.x = i === N - 1 ? -Math.PI / 2 : Math.PI / 2;
        g.add(body);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r + 0.01, 0.05, 4, 12), gold);
        ring.position.z = 0.6;
        g.add(ring);
        const fin = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.4, 4), green);
        fin.position.y = r + 0.1;
        g.add(fin);
        const belly = new THREE.Mesh(new THREE.BoxGeometry(r * 1.2, 0.05, 1.5), gold);
        belly.position.y = -r + 0.04;
        g.add(belly);
        this.root.add(g);
        seg = g;
      }
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 4), mat(0x5c4630));
      this.root.add(pole);
      this.dancers.push({ f, seg, pole });
    }
    // the drummer (a big red drum on a stand) and the cymbal player, on the west of the square
    const dx = F.x - F.r + 1.6;
    const dz = F.z + 3;
    const drumM = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.7, 16), mat(0xc92a2a));
    drumM.rotation.x = Math.PI / 2;
    drumM.position.set(dx, 1.0, dz);
    this.root.add(drumM);
    for (const s of [-1, 1]) {
      const skin = new THREE.Mesh(new THREE.CircleGeometry(0.58, 16), mat(0xf1e3c6, { side: THREE.DoubleSide }));
      skin.position.set(dx, 1.0, dz + s * 0.36);
      this.root.add(skin);
    }
    obstacles.push(box(dx, dz, 0.7));
    this.place(this.drummer, dx + 1.0, dz, ChinaPlay.face(dx + 1.0, dz, dx, dz), obstacles, 0.45);
    for (const arm of [this.drummer.armL, this.drummer.armR]) {
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 4), mat(0x8a5a2b));
      stick.position.y = -0.75;
      arm.add(stick);
    }
    this.place(this.cymbalist, dx, dz - 2.2, ChinaPlay.face(dx, dz - 2.2, F.x, F.z), obstacles, 0.45);
    for (const arm of [this.cymbalist.armL, this.cymbalist.armR]) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.02, 12), gold);
      c.position.y = -0.72;
      c.rotation.z = Math.PI / 2;
      arm.add(c);
    }
    // people watching at the south edge, clapping
    const r = rng(29);
    for (let k = 0; k < 4; k++) {
      const a = Math.PI * 0.3 + k * 0.42;
      const x = F.x + Math.cos(a) * (F.r - 0.8);
      const z = F.z + Math.sin(a) * (F.r - 0.8);
      const f = chinese({ skin: [0xe0b48c, 0xf0c8a0, 0xd9a77c][k % 3], hair: 0x111111, robe: [0x4dabf7, 0xf783ac, 0x51cf66, 0xfab005][k], trim: 0xc92a2a, woman: k % 2 === 1, hat: k % 2 ? undefined : 'topknot', scale: k === 2 ? 0.62 : 1 });
      this.place(f, x, z, ChinaPlay.face(x, z, F.x, F.z), obstacles, 0.4);
      f.group.userData.phase = r() * 6;
      this.watchers.push(f);
    }
    this.things.push({
      object: H,
      position: new THREE.Vector3(F.x, 0, F.z),
      radius: 0,
      requiresClick: true,
      reach: 40,
      interact: () => {
        this.dragonNod = 1.2;
        noise(0.5, 300, 0.1, 0.8);
        this.tell(['O dragão chinês não é mau: dá sorte e afasta o azar!']);
        return false;
      },
    });
    // the fireworks: a rack of rockets behind a little rope, and the fireworks master
    const Fw = FIREWORKS;
    const rack = new THREE.Group();
    rack.position.set(Fw.x, 0, Fw.z);
    const table = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.8, 0.8), mat(0x7a1b1b));
    table.position.y = 0.4;
    rack.add(table);
    for (let k = 0; k < 5; k++) {
      const rk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.45, 6), mat([0xe03131, 0xf2c94c, 0x1c7ed6, 0x2b8a3e, 0xae3ec9][k]));
      rk.position.set(-0.6 + k * 0.3, 1.05, 0);
      rack.add(rk);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.12, 6), mat(0xf2c94c));
      tip.position.set(-0.6 + k * 0.3, 1.33, 0);
      rack.add(tip);
    }
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 5), mat(0x8a6a44));
      post.position.set(s * 1.4, 0.45, -1.3);
      rack.add(post);
    }
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 2.8, 4), mat(0xc92a2a));
    rope.rotation.z = Math.PI / 2;
    rope.position.set(0, 0.85, -1.3);
    rack.add(rope);
    this.root.add(rack);
    obstacles.push({ minX: Fw.x - 1.5, maxX: Fw.x + 1.5, minZ: Fw.z - 1.35, maxZ: Fw.z + 0.5, height: 1.0 });
    this.place(this.fireMaster, Fw.x + 1.6, Fw.z + 0.9, ChinaPlay.face(Fw.x + 1.6, Fw.z + 0.9, Fw.x, Fw.z - 3), obstacles, 0.45);
    const incense = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.9, 4), mat(0x8a5a2b));
    incense.position.y = -0.95;
    this.fireMaster.armR.add(incense);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), mat(0xff922b, { emissive: 0xff6b00 }));
    glow.position.y = -1.4;
    this.fireMaster.armR.add(glow);
    this.things.push({
      object: rack,
      position: new THREE.Vector3(Fw.x, 0, Fw.z - 2.2),
      radius: 2.0,
      requiresClick: true,
      interact: () => {
        if (this.rockets.length || this.fireQueue.length) return false;
        if (this.ctx.coins() < FIREWORKS_COST) {
          nope();
          this.shakeHead(this.fireMaster);
          this.tell(['O fogo de artifício custa três moedas.']);
          return false;
        }
        this.ctx.addCoins(-FIREWORKS_COST);
        feel('play');
        this.fireMaster.armR.rotation.x = 1.4;
        this.fireQueue = [0.8, 1.6, 2.4, 3.2, 4.0];
        this.tell(this.flag('chi:fire') ? ['Lá vão eles!'] : ['O mestre dos fogos acende-os com cuidado. Tu ficas longe e vês!', 'O fogo de artifício foi inventado na China!']);
        this.ctx.setFlag('chi:fire', 1);
        return true;
      },
    });
    addNoSpawnZone({ minX: Fw.x - 3, maxX: Fw.x + 3, minZ: Fw.z - 3, maxZ: Fw.z + 3 });
    addNoSpawnZone({ minX: dx - 2, maxX: dx + 2, minZ: dz - 4, maxZ: dz + 2 });
  }
  private launch(k: number): void {
    const color = [0xff4d4d, 0xffd43b, 0x4dabf7, 0x69db7c, 0xda77f2][k % 5];
    const m = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.4, 6), mat(color));
    m.add(body);
    m.position.set(FIREWORKS.x - 0.6 + (k % 5) * 0.3, 1.2, FIREWORKS.z);
    this.root.add(m);
    this.rockets.push({ m, v: 20, t: 0, color, at: 18 + Math.random() * 6 });
    tone(900, 0, 0.6, 'sine', 0.03);
    noise(0.6, 2500, 0.04, 0.4);
  }
  private updateSquare(dt: number, paused: boolean): void {
    const F = FEST;
    const near = this.near(F.x, F.z, 32);
    if (this.near(F.x, F.z, F.r + 4)) this.once('chi:dragon', ['A dança do dragão! É a festa do Ano Novo chinês.', 'Há lanternas vermelhas, tambores e fogo de artifício!']);
    // the dragon dances round the square in waves
    const R = 7;
    const s = this.t * 1.7;
    this.dancers.forEach((d, i) => {
      const u = (s - i * 1.6) / R;
      const rr = R + Math.sin(u * 3) * 1.2;
      const x = F.x + Math.cos(u) * rr;
      const z = F.z + Math.sin(u) * rr;
      const tx = -Math.sin(u);
      const tz = Math.cos(u);
      const y = 2.75 + Math.sin(this.t * 3.2 - i * 0.55) * 0.45;
      d.seg.position.set(x, y + (i === 0 ? 0.15 : 0), z);
      d.seg.rotation.y = Math.atan2(-tx, -tz); // faces along the way it goes (−Z forward)
      d.f.group.position.set(x, 0, z);
      d.f.group.rotation.y = d.seg.rotation.y;
      const sw = Math.sin(this.t * 7 + i) * 0.55;
      d.f.legL.rotation.x = sw;
      d.f.legR.rotation.x = -sw;
      d.f.body.position.y = Math.abs(sw) * 0.08;
      // the pole from the hands (≈2.3 m) up to the segment
      const top = y - 0.35;
      d.pole.position.set(x, (2.3 + top) / 2, z);
      d.pole.scale.y = Math.max(0.2, top - 2.3);
    });
    if (this.dragonNod > 0) {
      this.dragonNod -= dt;
      this.jaw.rotation.x = Math.max(0, Math.sin(this.dragonNod * 12)) * 0.5;
      this.dragonHead.rotation.x = Math.sin(this.dragonNod * 8) * 0.2;
    } else this.jaw.rotation.x = Math.max(0, Math.sin(this.t * 4)) * 0.25;
    // drums and cymbals (only nearby)
    if (!paused) {
      const before = this.beat;
      this.beat += dt * 2.2;
      if (Math.floor(before) !== Math.floor(this.beat) && near) {
        const b = Math.floor(this.beat) % 4;
        const vol = 0.1 * Math.max(0.15, 1 - Math.hypot(this.ctx.player.x - F.x, this.ctx.player.z - F.z) / 32);
        drum(b === 0 ? vol * 1.3 : vol);
        if (b === 2) cymbal(vol * 0.5);
      }
    }
    const k = this.beat % 1;
    this.drummer.armL.rotation.x = 1.2 + (k < 0.5 ? (0.5 - k) * 1.2 : 0);
    this.drummer.armR.rotation.x = 1.2 + (k >= 0.5 ? (1 - k) * 1.2 : 0);
    const cb = (this.beat % 4) / 4;
    this.cymbalist.armL.rotation.z = -0.6 - (cb > 0.45 && cb < 0.6 ? -0.5 : 0);
    this.cymbalist.armR.rotation.z = 0.6 + (cb > 0.45 && cb < 0.6 ? -0.5 : 0);
    this.cymbalist.armL.rotation.x = this.cymbalist.armR.rotation.x = 1.3;
    this.watchers.forEach((w) => {
      const c = Math.max(0, Math.sin(this.t * 6 + (w.group.userData.phase as number)));
      w.armL.rotation.x = w.armR.rotation.x = 1.2;
      w.armL.rotation.z = -0.3 - c * 0.3;
      w.armR.rotation.z = 0.3 + c * 0.3;
    });
    // lanterns sway
    this.world.lanterns.forEach((l, i) => (l.rotation.z = Math.sin(this.t * 1.3 + i) * 0.08));
    // fireworks
    if (!paused && this.fireQueue.length) {
      for (let i = this.fireQueue.length - 1; i >= 0; i--) {
        this.fireQueue[i] -= dt;
        if (this.fireQueue[i] <= 0) {
          this.fireQueue.splice(i, 1);
          this.launch(4 - this.fireQueue.length);
          if (!this.fireQueue.length) setTimeout(() => (this.fireMaster.armR.rotation.x = 0), 600);
        }
      }
    }
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      if (paused) break;
      r.t += dt;
      r.m.position.y += r.v * dt;
      r.v = Math.max(4, r.v - 6 * dt);
      if (Math.random() < 0.6) this.burst(r.m.position.clone().setY(r.m.position.y - 0.3), 1, 0xffd8a8, 0.3, 0.25, 0, 0.3);
      if (r.m.position.y >= r.at) {
        r.m.removeFromParent();
        this.rockets.splice(i, 1);
        this.burst(r.m.position, 40, r.color, 9, 1.7, 3, 1.2);
        this.burst(r.m.position, 14, 0xffffff, 5, 0.7, 3, 0.8);
        const d = Math.hypot(this.ctx.player.x - FIREWORKS.x, this.ctx.player.z - FIREWORKS.z);
        if (d < 60) pop(d / 340);
      }
    }
  }

  // ------------------------------------------------------------------ tea, kites
  private buildTea(obstacles: Obstacle[]): void {
    const x = TEA.x;
    const z = TEA.z;
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 0.9), mat(0x8a5a2b));
    counter.position.y = 0.45;
    g.add(counter);
    for (const [px, pz] of [[-1.15, -0.4], [1.15, -0.4], [-1.15, -1.5], [1.15, -1.5]]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 5), mat(0xa8322d));
      post.position.set(px, 1.2, pz);
      g.add(post);
    }
    const roof = chineseRoofLite();
    roof.position.set(0, 2.4, -0.9);
    g.add(roof);
    // a teapot, cups, a plate of little cakes
    const pot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), mat(0x1c5fb3));
    pot.position.set(-0.6, 1.05, 0);
    g.add(pot);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.2, 5), mat(0x1c5fb3));
    spout.position.set(-0.42, 1.08, 0);
    spout.rotation.z = -0.9;
    g.add(spout);
    for (let k = 0; k < 3; k++) {
      const c = teaCup();
      c.scale.setScalar(1.3);
      c.position.set(-0.15 + k * 0.2, 0.9, 0.1);
      g.add(c);
    }
    for (let k = 0; k < 4; k++) {
      const c = cakeModel();
      c.scale.setScalar(1.4);
      c.position.set(0.55 + (k % 2) * 0.25, 0.9 + Math.floor(k / 2) * 0.08, -0.05);
      g.add(c);
    }
    const l = lantern(0.5);
    l.position.set(1.15, 2.1, 0);
    g.add(l);
    this.root.add(g);
    obstacles.push({ minX: x - 1.3, maxX: x + 1.3, minZ: z - 2.0, maxZ: z + 0.5, height: 1.0 });
    const seller = chinese({ skin: 0xe0b48c, hair: 0x111111, robe: 0x2b8a3e, trim: 0xf2c94c, woman: true });
    seller.group.position.set(x, 0, z - 1.0);
    seller.group.rotation.y = Math.PI;
    this.root.add(seller.group);
    this.sellers.push(seller);
    // left half of the counter: tea (1); right half: a little cake (2)
    for (const kind of ['cha', 'bolinho-china'] as const) {
      const cost = kind === 'cha' ? TEA_COST : CAKE_COST;
      const hit = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.0, 1.0), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
      hit.position.set(x + (kind === 'cha' ? -0.6 : 0.6), 0.6, z);
      this.root.add(hit);
      this.things.push({
        object: hit,
        position: new THREE.Vector3(x + (kind === 'cha' ? -0.6 : 0.6), 0, z + 1.3),
        radius: 1.5,
        requiresClick: true,
        interact: () => {
          if (this.ctx.coins() < cost) {
            nope();
            this.shakeHead(seller);
            this.tell([kind === 'cha' ? 'O chá custa uma moeda.' : 'O bolinho custa duas moedas.']);
            return false;
          }
          this.ctx.addCoins(-cost);
          feel('shop');
          this.wave(seller);
          [659, 784].forEach((f, i) => tone(f, i * 0.09, 0.12, 'triangle', 0.05));
          this.ctx.give(kind);
          this.tell([kind === 'cha' ? 'Um chá quentinho! Toca nele para beberes.' : 'Um bolinho doce! Toca nele para comeres.']);
          return true;
        },
      });
    }
    this.things.push(this.personTap(seller, () => ['Sou mercadora de chá. Os chineses bebem chá há muitos e muitos anos!', 'O chá custa uma moeda e o bolinho custa duas.'], 2.6));
    addNoSpawnZone({ minX: x - 3, maxX: x + 3, minZ: z - 3, maxZ: z + 3 });
  }
  private buildKites(obstacles: Obstacle[]): void {
    // the child flying a blue kite
    this.place(this.kiteKid, KITE.x, KITE.z, Math.PI * 0.85, obstacles, 0.35);
    this.kiteKid.armR.rotation.x = 1.9;
    this.root.add(this.kidKite, this.kidLine);
    this.things.push(this.personTap(this.kiteKid, () => ['Olha a minha pipa! Voa tão alto!', 'Os papagaios de papel foram inventados na China. Compra uma pipa ali na banca!'], 2.4));
    // the kite stall
    const g = new THREE.Group();
    g.position.set(KITE_STALL.x, 0, KITE_STALL.z);
    const counter = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 0.8), mat(0xa8322d));
    counter.position.y = 0.45;
    g.add(counter);
    for (let k = 0; k < 3; k++) {
      const kt = kiteModel([0xe03131, 0xfab005, 0x1c7ed6][k]);
      kt.scale.setScalar(0.55);
      kt.position.set(-0.5 + k * 0.5, 1.55, -0.3);
      g.add(kt);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.06, 0.06), mat(0x8a6a44));
    bar.position.set(0, 1.95, -0.3);
    g.add(bar);
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.0, 5), mat(0x8a6a44));
      post.position.set(s * 0.85, 1.0, -0.3);
      g.add(post);
    }
    this.root.add(g);
    obstacles.push({ minX: KITE_STALL.x - 0.9, maxX: KITE_STALL.x + 0.9, minZ: KITE_STALL.z - 0.5, maxZ: KITE_STALL.z + 0.45, height: 1.0 });
    const seller = chinese({ skin: 0xd9a77c, hair: 0x6b6b6b, robe: 0xfab005, trim: 0xc92a2a, hat: 'topknot', beard: 0xdee2e6 });
    this.place(seller, KITE_STALL.x + 1.4, KITE_STALL.z - 0.2, ChinaPlay.face(KITE_STALL.x + 1.4, KITE_STALL.z - 0.2, KITE_STALL.x + 1.4, KITE_STALL.z + 3), obstacles, 0.4);
    this.sellers.push(seller);
    this.things.push({
      object: g,
      position: new THREE.Vector3(KITE_STALL.x, 0, KITE_STALL.z + 1.4),
      radius: 1.7,
      requiresClick: true,
      interact: () => {
        if (this.ctx.carried() === 'pipa') return false;
        if (this.ctx.bagCount('pipa') > 0) {
          this.tell(['Já tens uma pipa! Toca nela, à esquerda, para a pegares.']);
          return false;
        }
        if (this.ctx.coins() < KITE_COST) {
          nope();
          this.shakeHead(seller);
          this.tell(['A pipa custa duas moedas.']);
          return false;
        }
        this.ctx.addCoins(-KITE_COST);
        feel('shop');
        this.wave(seller);
        [659, 784, 988].forEach((f, i) => tone(f, i * 0.09, 0.12, 'triangle', 0.05));
        this.ctx.give('pipa');
        this.tell(['Uma pipa vermelha! Enquanto a tiveres na mão, ela voa por cima de ti.']);
        return true;
      },
    });
    addNoSpawnZone({ minX: KITE.x - 4, maxX: KITE_STALL.x + 3, minZ: KITE_STALL.z - 2, maxZ: KITE.z + 3 });
  }
  private updateKites(dt: number): void {
    // the child's kite, high in the wind
    const hx = KITE.x - 0.4;
    const hz = KITE.z - 0.3;
    const kx = KITE.x - 6 + Math.sin(this.t * 0.7) * 1.5;
    const kz = KITE.z - 9 + Math.cos(this.t * 0.5) * 1.0;
    const ky = 12 + Math.sin(this.t * 1.1) * 1.2;
    this.kidKite.position.set(kx, ky, kz);
    this.kidKite.rotation.set(0.3, 0.4, Math.sin(this.t * 1.6) * 0.25);
    setLine(this.kidLine, hx, 1.4, hz, kx, ky - 0.4, kz);
    // hers: while the kite is in her hand it flies behind her
    const flying = this.ctx.carried() === 'pipa';
    this.herKite.visible = this.herLine.visible = flying;
    if (flying) {
      if (!this.herKite.parent) this.root.add(this.herKite, this.herLine);
      const p = this.ctx.player;
      const h = this.ctx.heading();
      const fx = -Math.sin(h);
      const fz = -Math.cos(h);
      const handX = p.x + Math.cos(h) * 0.42 + fx * 0.3;
      const handZ = p.z - Math.sin(h) * 0.42 + fz * 0.3;
      const want = new THREE.Vector3(p.x - fx * 6 + Math.sin(this.t * 0.8) * 1.2, p.y + 9 + Math.sin(this.t * 1.3), p.z - fz * 6);
      this.herKite.position.lerp(want, Math.min(1, dt * 1.5));
      this.herKite.lookAt(handX, p.y + 1, handZ);
      this.herKite.rotateZ(Math.sin(this.t * 2) * 0.2);
      setLine(this.herLine, handX, p.y + 1.0, handZ, this.herKite.position.x, this.herKite.position.y - 0.4, this.herKite.position.z);
      this.onceNow('kitefly', ['A tua pipa está a voar!']);
    } else if (this.herKite.parent) this.herKite.position.set(this.ctx.player.x, this.ctx.player.y + 2, this.ctx.player.z);
  }

  /** The guide keeps quiet (no questions, no hints) while she builds the wall (up there or with a stone). */
  busy(): boolean {
    return (this.gapsFilled() < GAPS.length && (this.onWall() || this.hasStone())) || !!this.filling;
  }
  /** Nothing to sit and watch here (main.ts idle pause). */
  watching(): boolean {
    return false;
  }

  // ------------------------------------------------------------------ Mei's hints (eraguide asks)
  hint(): string | null {
    const where: Record<ArtId, string> = {
      seda: 'Em frente da casa da seda há um rolo de seda vermelha!',
      papel: 'Na oficina do papel podes fazer uma folha de papel. Mergulha a peneira na cuba!',
      bussola: 'A bússola está no alto da torre da muralha. Tapa os buracos da muralha com pedras para lá chegares!',
    };
    const missing = CHI_ARTEFACTS.filter((a) => !this.hasArt(a));
    if (missing.length && !this.ready() && Math.random() < 0.7) return where[missing[Math.floor(Math.random() * missing.length)]];
    if (this.ready()) return 'Já tens tudo! Vamos à máquina do tempo!';
    const opts: string[] = ['Na praça há a dança do dragão! E fogo de artifício, por três moedas.', 'A mercadora de chá tem chá e bolinhos.', 'Queres uma pipa? Há uma banca de pipas ao pé da praça.'];
    if (!this.flag('chi:worms')) opts.push('Na casa da seda há bichos-da-seda a comer folhas!');
    opts.push('O sino de bronze está ao pé do palácio. Toca-lhe!');
    return opts[Math.floor(Math.random() * opts.length)];
  }

  // ------------------------------------------------------------------ frame
  update(dt: number, paused: boolean): void {
    this.t += dt;
    this.born += dt;
    this.flushTell(paused);
    this.machine.update(dt, paused);
    this.snack.update(dt);
    const p = this.ctx.player;

    if (this.born > 2.5) this.once('chi:arrived', ['Há cerca de dois mil anos!', 'Na China imperial construía-se a Grande Muralha, e inventou-se o papel e a bússola.']);
    if (this.born > 4) this.once('chi:goal', ['Aqui a máquina do tempo também precisa de cem moedas e de três tesouros:', 'um rolo de seda, uma folha de papel e uma bússola chinesa.']);
    if (this.near((SILK.x0 + SILK.x1) / 2, SILK.z1 + 2, 8)) this.once('chi:silk', ['A casa da seda!', 'Aqui os bichos-da-seda fazem o fio, e a tecedeira faz o tecido.']);
    if (this.near((PALACE.x0 + PALACE.x1) / 2, PALACE.z1 + 3, 8)) this.once('chi:palace', ['O palácio do imperador da China!']);
    if (p.x > RICE.x0 - 4 && p.z > RICE.z0 - 4 && p.x < RICE.x1 + 2) this.once('chi:rice', ['Campos de arroz! O arroz cresce dentro de água.']);
    if (Math.hypot(p.x - COMPASS.x, p.z - COMPASS.z) < 5 && p.y > TOWER.top - 0.5) this.onceNow('towertop', ['Chegaste ao alto da torre! Que vista!']);

    this.updateWall(dt, paused);
    this.updatePaper(dt, paused);
    this.updateSquare(dt, paused);
    this.updateKites(dt);

    if (!paused) for (const f of this.world.flows) f.tex.offset.x += f.v * dt;
    // silkworms: they nibble (and wriggle when she taps the trays)
    if (this.near((SILK.x0 + SILK.x1) / 2, SILK.z1, 30)) {
      this.wiggle = Math.max(0, this.wiggle - dt);
      const m4 = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const e = new THREE.Euler();
      const one = new THREE.Vector3(1, 1, 1);
      const v = new THREE.Vector3();
      this.wormSpots.forEach((w, i) => {
        const amp = this.wiggle > 0 ? 0.6 : 0.15;
        e.set(0, w.a + Math.sin(this.t * (this.wiggle > 0 ? 9 : 2) + i) * amp, 0);
        q.setFromEuler(e);
        m4.compose(v.set(w.x, w.y + (this.wiggle > 0 ? Math.abs(Math.sin(this.t * 8 + i)) * 0.03 : 0), w.z), q, one);
        this.worms.setMatrixAt(i, m4);
      });
      this.worms.instanceMatrix.needsUpdate = true;
      this.shuttle.position.x = (SILK.x0 + SILK.x1) / 2 + Math.sin(this.t * 1.8) * 0.6;
      this.weaver.armL.rotation.x = 1.1 + Math.sin(this.t * 1.8) * 0.2;
      this.weaver.armR.rotation.x = 1.1 - Math.sin(this.t * 1.8) * 0.2;
      this.reel.rotation.x += dt * 2.5;
    }
    // the farmers plant, the bell swings, the banner flaps, the sellers look round
    this.farmers.forEach((f, i) => (f.armR.rotation.x = 0.6 + Math.max(0, Math.sin(this.t * 1.5 + i * 1.7)) * 0.7));
    if (this.bellSwing > 0) {
      this.bellSwing = Math.max(0, this.bellSwing - dt * 0.4);
      this.world.bell.rotation.x = Math.sin(this.t * 5) * 0.12 * this.bellSwing;
    }
    if (this.world.banner) this.world.banner.rotation.y = Math.sin(this.t * 2.2) * 0.25;
    this.sellers.forEach((s, i) => (s.head.rotation.y = Math.sin(this.t * 0.6 + i) * 0.3));
    this.kiteKid.armR.rotation.x = 1.9 + Math.sin(this.t * 1.1) * 0.15;

    // --- treasures bob and sparkle
    for (const tr of this.treasures) {
      if (this.hasArt(tr.id)) continue;
      tr.g.position.y = tr.y + 0.05 + Math.abs(Math.sin(this.t * 2)) * 0.08;
      tr.g.rotation.y += dt * 0.8;
      spinGlints(tr.glint, this.t);
    }
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const f = this.flying[i];
      f.t += dt / 1.1;
      const to = p.clone().setY(p.y + 1.3);
      const u = Math.min(1, f.t);
      f.g.position.lerpVectors(f.from, to, u);
      f.g.position.y += Math.sin(u * Math.PI) * 1.2;
      f.g.rotation.y += dt * 8;
      if (u >= 1) {
        this.flying.splice(i, 1);
        f.done();
      }
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const q = this.particles[i];
      q.life += dt;
      q.v.y -= (q.g ?? 4) * dt;
      q.v.multiplyScalar(Math.max(0, 1 - dt * 0.8));
      q.s.position.addScaledVector(q.v, dt);
      q.s.material.opacity = Math.max(0, 1 - q.life / q.max);
      if (q.life >= q.max) {
        q.s.removeFromParent();
        q.s.material.dispose();
        this.particles.splice(i, 1);
      }
    }
  }

  /** The age's three treasures for the top-left counter (ui.ts): found or not yet. */
  treasureList(): { icon: string; have: boolean }[] {
    return CHI_ARTEFACTS.map((a) => ({ icon: ART_ICON[a], have: this.hasArt(a) }));
  }

  debug(): Record<string, unknown> {
    return {
      snack: this.snack.debug(),
      ...this.machine.debug(),
      gaps: this.gapsFilled(),
      wallDone: this.flag('chi:wall') > 0,
      stone: this.hasStone(),
      onWall: this.onWall(),
      ground: +chinaHeight(this.ctx.player.x, this.ctx.player.z).toFixed(2),
      paper: { mould: this.ctx.bagCount(MOULD) > 0, dryT: +this.dryT.toFixed(1), ready: this.sheetReady, done: this.flag('chi:paper') > 0 },
      fireworks: this.rockets.length + this.fireQueue.length,
      kite: this.ctx.carried() === 'pipa',
      busy: this.busy(),
    };
  }

  dispose(): void {
    this.machine.dispose();
    this.snack.dispose();
    this.root.removeFromParent();
    this.puff.dispose();
  }
}

/** A little stall roof (dark tiles, the corners turned up). */
function chineseRoofLite(): THREE.Group {
  const g = new THREE.Group();
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, 1.9), mat(0x3d4a5c));
  g.add(roof);
  for (const [x, z] of [[-1.4, -0.95], [1.4, -0.95], [-1.4, 0.95], [1.4, 0.95]]) {
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.35, 5), mat(0x3d4a5c));
    tip.position.set(x, 0.12, z);
    tip.rotation.z = x > 0 ? -0.6 : 0.6;
    g.add(tip);
  }
  return g;
}
function setLine(l: THREE.Line, ax: number, ay: number, az: number, bx: number, by: number, bz: number): void {
  const a = l.geometry.attributes.position as THREE.BufferAttribute;
  a.setXYZ(0, ax, ay, az);
  a.setXYZ(1, bx, by, bz);
  a.needsUpdate = true;
  l.geometry.computeBoundingSphere();
}
function puffTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 1, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
}
function box(x: number, z: number, h: number, height?: number): Obstacle {
  return { minX: x - h, maxX: x + h, minZ: z - h, maxZ: z + h, ...(height !== undefined ? { height } : {}) };
}
