import * as THREE from 'three';
import { audioContext, tone } from './audio';
import { feel } from './bus';
import { glints, mat, rng, spinGlints } from './dino-models';
import type { GuideLook } from './dinoguide';
import { EraMachine, type EraMachineOpts } from './eramachine';
import { EraSnack } from './erasnack';
import type { GameCtx } from './gamectx';
import { registerItem } from './items';
import { towerClimb } from './landmarks';
import { CANAL, CART_RING, FIELDS, MARKET, MESO_HALF, MESO_MACHINE, PASTURE, POTTER, SCHOOL, WORKSHOP, ZIG, ZIG_TOP, donkey, type MesoWorld } from './meso';
import type { SwingSeat } from './props';
import { addNoSpawnZone, isFree } from './spawn';
import { buildFolk, type Folk } from './venue';
import type { Interactable, Obstacle } from './world';

/**
 * What she does in Mesopotâmia, about 5000 years ago (Season 2, level 3 — docs/season2.md). Found by walking up / tapping:
 *  - Treasures (2 in plain sight + 1 hard, like the other ages): the wheel on the carpenter's bench (the wheel was
 *    invented here), the Royal Game of Ur on the top of the ziggurat (climb the stairs: tap them / Enter), and the clay
 *    tablet with writing — a market thief ran off with the scribe's tablet: catch him (he runs in zigzags, slower than
 *    her once he tires) and he gives it back.
 *  - Potter: tap his wheel = she shapes a pot (+2 coins each; the shelf empties as people buy them).
 *  - Scribes' school: tap the soft clay on the table = she writes in cuneiform (+2, once).
 *  - Workshop: tap the log = it rolls (how the idea of the wheel came); the donkey cart goes round its ring: a ride = 2.
 *  - Market: dates (1) and bread (2) to eat; a donkey with its load (tap = hee-haw).
 *  - Canal: tap the sluice wheel = the gate rises, the water runs down the canal and the fields turn green (+3, once).
 *  - Shepherd and sheep (tap = baa).
 * The "bichos maus" are market thieves (monsters.ts look 'thief'). Guide: Kiri, a Sumerian girl (asks the questions).
 * Money: the normal coins. Progress: flags `meso:*` (Novo jogo clears them).
 */

export const MESO_ARTEFACTS = ['roda', 'tabua', 'jogo'] as const;
type ArtId = (typeof MESO_ARTEFACTS)[number];
const ART_NAME: Record<ArtId, string> = { roda: 'a roda', tabua: 'a tábua de barro', jogo: 'o jogo real de Ur' };
const ART_ICON: Record<ArtId, string> = { roda: '🛞', tabua: '🧱', jogo: '🎲' };
const ART_FACT: Record<ArtId, string> = {
  roda: 'A roda foi inventada aqui, na Mesopotâmia! Primeiro para fazer potes, depois para as carroças.',
  tabua: 'Foi aqui que se inventou a escrita! Escrevia-se com um pauzinho no barro mole.',
  jogo: 'É um dos jogos de tabuleiro mais antigos do mundo!',
};
const POT_REWARD = 2;
const WRITE_REWARD = 2;
const WATER_REWARD = 3;
const RIDE_COST = 2;
const DATES_COST = 1;
const BREAD_COST = 2;
const SHELF = 6;

export type MachineHooks = Pick<EraMachineOpts, 'energyFull' | 'hasNext' | 'setPlayerVisible' | 'onJump'>;

// ---------------------------------------------------------------- models
/** A solid wooden wheel (the first wheels were planks joined into a disc). */
function wheelModel(): THREE.Group {
  const g = new THREE.Group();
  const wood = mat(0x9c6b3a);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.07, 18), wood);
  disc.rotation.x = Math.PI / 2;
  g.add(disc);
  for (const y of [-0.1, 0.1]) {
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.012, 0.075), mat(0x6b4423));
    seam.position.y = y;
    g.add(seam);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.12, 10), mat(0x6b4423));
  hub.rotation.x = Math.PI / 2;
  g.add(hub);
  g.position.y = 0.3;
  const wrap = new THREE.Group();
  wrap.add(g);
  return wrap;
}
/** A clay tablet with wedge-shaped writing. */
function tabletModel(): THREE.Group {
  const g = new THREE.Group();
  const clay = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 0.26), mat(0xc49a6c));
  clay.position.y = 0.05;
  g.add(clay);
  const r = rng(9);
  const mark = mat(0x7a5634);
  for (let row = 0; row < 4; row++)
    for (let k = 0; k < 5; k++) {
      if (r() < 0.25) continue;
      const w = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.05, 3), mark);
      w.rotation.set(Math.PI / 2, 0, r() > 0.5 ? Math.PI / 2 : 0);
      w.position.set(-0.13 + k * 0.065, 0.085, -0.09 + row * 0.06);
      g.add(w);
    }
  return g;
}
/** The Royal Game of Ur: 20 squares (4 + 2 + 8 per row of three rows, with a gap), rosettes, black and white pieces. */
function urGameModel(): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.06, 0.26), mat(0x5c3d24));
  base.position.y = 0.03;
  g.add(base);
  const cols = [0x2f6fb3, 0xf3ead8, 0xb03a2e];
  for (let row = 0; row < 3; row++)
    for (let c = 0; c < 8; c++) {
      if (row !== 1 && (c === 4 || c === 5)) continue; // the gap
      const sq = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.02, 0.07), mat(cols[(row + c) % 3]));
      sq.position.set(-0.28 + c * 0.08, 0.07, -0.08 + row * 0.08);
      g.add(sq);
      const rosette = (row !== 1 && (c === 0 || c === 6)) || (row === 1 && c === 3);
      if (rosette) {
        const ro = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.012, 8), mat(0xffd43b));
        ro.position.set(sq.position.x, 0.085, sq.position.z);
        g.add(ro);
      }
    }
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 10), mat(i % 2 ? 0xf8f9fa : 0x212529));
    p.position.set(-0.24 + i * 0.16, 0.1, i % 2 ? 0.08 : -0.08);
    g.add(p);
  }
  return g;
}
function potModel(): THREE.Group {
  const g = new THREE.Group();
  const pts = [
    new THREE.Vector2(0.0, 0),
    new THREE.Vector2(0.12, 0.0),
    new THREE.Vector2(0.19, 0.12),
    new THREE.Vector2(0.17, 0.26),
    new THREE.Vector2(0.1, 0.34),
    new THREE.Vector2(0.11, 0.4),
  ];
  const pot = new THREE.Mesh(new THREE.LatheGeometry(pts, 12), mat(0xb5651d, { side: THREE.DoubleSide }));
  g.add(pot);
  return g;
}
function datesModel(): THREE.Group {
  const g = new THREE.Group();
  const m = mat(0x7a3b12, { roughness: 0.4 });
  for (let i = 0; i < 5; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 5), m);
    d.scale.set(1, 1.6, 1);
    d.position.set((i % 3) * 0.06 - 0.06, 0.05 + Math.floor(i / 3) * 0.05, (i % 2) * 0.04);
    g.add(d);
  }
  return g;
}
function breadModel(): THREE.Group {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.05, 14), mat(0xd9a45b));
  b.position.y = 0.03;
  g.add(b);
  return g;
}
registerItem('tamaras', { name: 'tâmaras', icon: '🌴', build: datesModel, edible: true });
registerItem('pao-barro', { name: 'pão', icon: '🫓', build: breadModel, edible: true });
registerItem('art-roda', { name: 'roda', icon: '🛞', build: wheelModel, edible: false });
registerItem('art-tabua', { name: 'tábua de barro', icon: '🧱', build: tabletModel, edible: false });
registerItem('art-jogo', { name: 'jogo real de Ur', icon: '🎲', build: urGameModel, edible: false });

/**
 * A Sumerian (statues of Ur and Mari, ~2500 BC): the men with a wool skirt in tiers and a shawl over the left
 * shoulder, black beards; the women in a long tiered dress with the shawl, long hair with a headband; the scribes and
 * priests shaved. Faces −Z like every person in the game.
 */
export function sumerian(o: { robe: number; skin: number; hair: number; woman?: boolean; beard?: boolean; bald?: boolean; scale?: number }): Folk {
  const f = buildFolk({ shirt: o.woman ? o.robe : o.skin, pants: o.skin, skin: o.skin, hair: o.bald ? o.skin : o.hair, longHair: o.woman, bare: true });
  const robe = mat(o.robe);
  const tierM = mat(new THREE.Color(o.robe).multiplyScalar(0.88).getHex());
  const edge = mat(new THREE.Color(o.robe).multiplyScalar(0.72).getHex());
  const tiers = o.woman ? 4 : 3;
  const top = 1.02;
  const bottom = o.woman ? 0.12 : 0.42;
  const th = (top - bottom) / tiers;
  for (let i = 0; i < tiers; i++) {
    const r0 = 0.36 + i * 0.05;
    const t = new THREE.Mesh(new THREE.CylinderGeometry(r0, r0 + 0.06, th + 0.02, 14), i % 2 ? tierM : robe);
    t.position.y = top - th * (i + 0.5);
    t.castShadow = true;
    f.body.add(t);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r0 + 0.06, 0.025, 4, 16), edge);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = top - th * (i + 1) + 0.01;
    f.body.add(rim);
  }
  // the shawl over the left shoulder, with a coloured border
  const shawl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.8, 0.76), robe);
  shawl.position.set(0.12, 1.3, 0);
  shawl.rotation.z = 0.5;
  f.body.add(shawl);
  const border = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.07, 0.77), mat(0xb03a2e));
  border.position.set(0.3, 0.99, 0);
  border.rotation.z = 0.5;
  f.body.add(border);
  if (o.beard) {
    const beard = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.14), mat(o.hair));
    beard.position.set(0, -0.24, -0.2);
    f.head.add(beard);
    for (let i = 0; i < 3; i++) {
      const curl = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.025, 0.15), mat(new THREE.Color(o.hair).multiplyScalar(1.6).getHex()));
      curl.position.set(0, -0.14 - i * 0.09, -0.2);
      f.head.add(curl);
    }
  }
  if (o.woman) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.03, 5, 18), mat(0xf2c94c));
    band.rotation.x = Math.PI / 2 - 0.25;
    band.position.y = 0.16;
    f.head.add(band);
  }
  if (o.scale) f.group.scale.setScalar(o.scale);
  return f;
}

/** Kiri, the Sumerian girl who guides her (eraguide: follows her, hints, asks the age's questions). Faces +Z. */
export const KIRI: GuideLook = {
  name: 'Kiri',
  city: 'Mesopotâmia',
  intro: ['Olá! Eu sou a Kiri!', 'Esta é a minha cidade, entre dois rios. Anda conhecê-la!'],
  pitch: 1.35,
  build: () => {
    const f = sumerian({ robe: 0xe9d5a8, skin: 0xc68b5e, hair: 0x1a1210, woman: true });
    const root = new THREE.Group();
    f.group.rotation.y = Math.PI; // people face −Z; the guide code wants +Z
    root.add(f.group);
    return { root, head: f.head, legs: [f.legL, f.legR] };
  },
  scale: 0.62,
};

function noise(seconds: number, freq: number, vol = 0.2, q = 0.7): void {
  const ac = audioContext();
  if (!ac) return;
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
  const t = ac.currentTime;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + Math.min(0.05, seconds * 0.2));
  g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  src.connect(f).connect(g).connect(ac.destination);
  src.start(t);
}
const baa = () => {
  tone(420, 0, 0.45, 'sawtooth', 0.04);
  tone(400, 0.05, 0.4, 'triangle', 0.03);
};
const heehaw = () => {
  [[700, 0], [320, 0.35], [700, 0.75], [320, 1.1]].forEach(([f, d]) => tone(f, d, 0.32, 'sawtooth', 0.04));
};
const nope = () => tone(200, 0, 0.2, 'triangle', 0.04);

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

/** Cuneiform on soft clay (canvas): wedge signs appearing one by one (k = how many so far, 0..1). */
const CLAY_W = 512;
const CLAY_H = 360;
function drawClay(g: CanvasRenderingContext2D, k: number): void {
  g.fillStyle = '#c9a073';
  g.fillRect(0, 0, CLAY_W, CLAY_H);
  const r = rng(5);
  for (let i = 0; i < 300; i++) {
    g.fillStyle = `rgba(120,80,40,${0.08 + r() * 0.1})`;
    g.fillRect(r() * CLAY_W, r() * CLAY_H, 2 + r() * 8, 2 + r() * 4);
  }
  const signs = 12;
  const shown = Math.floor(k * signs + 0.001);
  const sr = rng(23);
  for (let s = 0; s < signs; s++) {
    const cx = 70 + (s % 4) * 125;
    const cy = 70 + Math.floor(s / 4) * 110;
    const parts = 2 + Math.floor(sr() * 3);
    const dirs: number[] = [];
    for (let p = 0; p < parts; p++) dirs.push([0, Math.PI / 2, Math.PI / 4][Math.floor(sr() * 3)]);
    if (s >= shown) continue;
    dirs.forEach((a, p) => {
      g.save();
      g.translate(cx + (p % 2) * 28 - 14, cy + Math.floor(p / 2) * 26 - 12);
      g.rotate(a);
      g.fillStyle = '#6b4423';
      g.beginPath();
      g.moveTo(-18, -10);
      g.lineTo(-18, 10);
      g.lineTo(0, 0);
      g.closePath();
      g.fill(); // the wedge head
      g.fillRect(-2, -2.5, 30, 5); // its tail
      g.restore();
    });
  }
}

/** The donkey cart's ride (a SwingSeat: main.ts seats her, follows pose(), lets her off when done()). */
class CartRide implements SwingSeat {
  active = false;
  private lap = 0;
  constructor(private readonly owner: MesoPlay) {}
  take(): number {
    this.active = true;
    this.lap = 0;
    this.owner.rideStart();
    return 0;
  }
  pose(): { pos: THREE.Vector3; heading: number; tilt: number } {
    return this.owner.cartSeat();
  }
  advance(d: number): void {
    this.lap += d;
  }
  done(): boolean {
    return this.lap >= Math.PI * 2;
  }
  leave(): void {
    this.active = false;
    this.owner.rideEnd();
  }
  getOff(): THREE.Vector3 {
    return this.owner.cartOff();
  }
}

type ThiefState = 'idle' | 'flee' | 'caught' | 'gone';

export class MesoPlay {
  readonly things: Interactable[] = [];
  private snack!: EraSnack;
  readonly machine: EraMachine;
  private readonly root = new THREE.Group();
  private readonly puff = puffTexture();
  private readonly particles: { s: THREE.Sprite; v: THREE.Vector3; life: number; max: number; up: boolean }[] = [];
  private t = 0;
  private born = 0;
  private readonly flying: { g: THREE.Object3D; from: THREE.Vector3; t: number; done: () => void }[] = [];
  private readonly treasures: { g: THREE.Group; glint: THREE.Group; id: ArtId; y: number }[] = [];

  // people
  private readonly potter: Folk;
  private readonly scribe: Folk;
  private readonly carpenter: Folk;
  private readonly farmer: Folk;
  private readonly shepherd: Folk;
  private readonly merchants: Folk[] = [];
  private readonly pupils: Folk[] = [];
  // potter
  private readonly wheelDisc: THREE.Mesh;
  private readonly wetPot: THREE.Group;
  private shaping = -1;
  private readonly shelfPots: THREE.Group[] = [];
  private shelfN = 2;
  private buyIn = 40;
  // school
  private readonly clayCanvas: HTMLCanvasElement;
  private readonly clayTex: THREE.CanvasTexture;
  private writing = -1;
  // workshop
  private readonly log: THREE.Mesh;
  private logRoll = -1;
  // cart
  private readonly cart = new THREE.Group();
  private readonly cartDonkey = donkey(false);
  private readonly cartWheels: THREE.Group[] = [];
  private readonly cartBox: Obstacle = { minX: 0, maxX: 0, minZ: 0, maxZ: 0, height: 2.2 };
  private cartAngle = 0;
  private cartShake = 0;
  readonly ride = new CartRide(this);
  // market
  private readonly marketDonkey = donkey(true);
  // canal
  private readonly gate: THREE.Mesh;
  private readonly sluiceWheel: THREE.Group;
  private flowing = -1;
  private growth = 0;
  // sheep
  private readonly sheep: { g: THREE.Group; to: THREE.Vector2; wait: number; legs: THREE.Mesh[] }[] = [];
  // the thief with the scribe's tablet
  private readonly thief: Folk;
  private readonly thiefTablet: THREE.Group;
  private readonly thiefGlint: THREE.Group;
  private thiefState: ThiefState = 'idle';
  private thiefDir = 0;
  private thiefWobble = 0;
  private thiefWobbleT = 0;
  /** Seconds he has been chased (he tires: slower after a while — never reset to zero). */
  private chased = 0;
  private thiefTaunt = 4;
  private thiefGoneT = 0;

  constructor(
    scene: THREE.Scene,
    private readonly world: MesoWorld,
    private readonly ctx: GameCtx,
    hooks: MachineHooks,
  ) {
    scene.add(this.root);
    const obstacles = world.obstacles;
    // a treasure counted as found but missing from her bag (the page closed while it flew to her, or she came back to
    // this age after the machine kept it — Telmo 2026-12-12: "nem estão no terreno nem os tenho") goes back into the bag
    // (after the game has finished starting: giving an item while the level is still being built breaks the start)
    setTimeout(() => {
      for (const a of MESO_ARTEFACTS) {
        if (this.hasArt(a) && ctx.bagCount(`art-${a}`) === 0) {
          ctx.give(`art-${a}`);
          ctx.stowCarried();
        }
      }
    }, 0);
    this.machine = new EraMachine(scene, obstacles, ctx, {
      at: MESO_MACHINE,
      prefix: 'meso',
      arts: MESO_ARTEFACTS.map((id) => ({ id, name: ART_NAME[id] })),
      coinWord: 'moedas',
      ...hooks,
    });
    this.things.push(...this.machine.things);

    // --- potter
    this.potter = sumerian({ robe: 0xd9c49a, skin: 0xa8714a, hair: 0x1a1210, beard: true });
    const pw = this.buildPotter(obstacles);
    this.wheelDisc = pw.disc;
    this.wetPot = pw.wet;
    // --- school
    this.scribe = sumerian({ robe: 0xf3ead8, skin: 0xc68b5e, hair: 0x1a1210, bald: true });
    this.clayCanvas = document.createElement('canvas');
    this.clayCanvas.width = CLAY_W;
    this.clayCanvas.height = CLAY_H;
    this.clayTex = new THREE.CanvasTexture(this.clayCanvas);
    this.clayTex.colorSpace = THREE.SRGBColorSpace;
    drawClay(this.clayCanvas.getContext('2d')!, this.flag('meso:write') ? 1 : 0);
    this.clayTex.needsUpdate = true;
    this.buildSchool(obstacles);
    // --- workshop + cart
    this.carpenter = sumerian({ robe: 0xb08a5a, skin: 0xc68b5e, hair: 0x2b1d14, beard: true });
    this.log = this.buildWorkshop(obstacles);
    this.buildCart(obstacles);
    // --- market
    this.buildMarket(obstacles);
    // --- canal
    this.farmer = sumerian({ robe: 0xcbb68a, skin: 0xa8714a, hair: 0x1a1210, beard: true });
    const cn = this.buildSluice(obstacles);
    this.gate = cn.gate;
    this.sluiceWheel = cn.wheel;
    if (this.flag('meso:water')) {
      this.growth = 1;
      this.flowing = 99;
      this.gate.position.y = 1.35;
      world.canalWater.scale.y = CANAL.z1 - CANAL.z0;
      world.canalWater.position.z = (CANAL.z0 + CANAL.z1) / 2;
      this.growCrops(1);
    }
    // --- shepherd and sheep
    this.shepherd = sumerian({ robe: 0xe2d2b0, skin: 0xc68b5e, hair: 0x3b2a1c, beard: true });
    this.buildSheep(obstacles);
    // --- the ziggurat: climb (tap the stairs / Enter at their foot) and the game of Ur on the top
    this.buildClimb();
    this.placeTreasure('jogo', urGameModel(), 2.6, ZIG_TOP.x - 0.7, ZIG_TOP.z - 1.3, ZIG_TOP.y);
    // --- the thief with the tablet (a treasure: catch him)
    this.thief = sumerian({ robe: 0x9c6b30, skin: 0xa8714a, hair: 0x1a1210, beard: true });
    const cloth = new THREE.Mesh(new THREE.SphereGeometry(0.31, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xb03a2e));
    cloth.position.y = 0.06;
    this.thief.head.add(cloth);
    this.thiefTablet = tabletModel();
    this.thiefTablet.scale.setScalar(2.2);
    this.thiefTablet.position.set(0, 0.62, 0);
    this.thiefTablet.rotation.x = Math.PI / 2;
    this.thief.armR.add(this.thiefTablet);
    this.thiefGlint = glints(0.45, 0.2);
    this.thiefTablet.add(this.thiefGlint);
    this.thief.group.scale.setScalar(0.92);
    this.thief.group.position.set(MARKET.x + 4, 0, MARKET.z - 7);
    this.root.add(this.thief.group);
    if (this.hasArt('tabua')) {
      this.thiefState = 'gone';
      this.thief.group.visible = false;
    }
    this.things.push({
      object: this.thief.group,
      position: this.thief.group.position, // live: follows him
      radius: 1.55,
      interact: () => this.catchThief(),
    });
    // --- the wheel on the carpenter's bench
    this.placeTreasure('roda', wheelModel(), 1.6, WORKSHOP.x + 2.4, WORKSHOP.z + 1.6, 0.95);
    // free food near where she arrives (erasnack.ts): her energy, now that the time machine is hidden away
    this.snack = new EraSnack(scene, obstacles, ctx, {
      kind: 'dates',
      toward: MARKET,
      energyFull: hooks.energyFull,
      tell: (l) => this.tell(l),
      ate: ['Tâmaras e pão! Que bom! Energia cheia!'],
      heightAt: (x, z) => world.heightAt?.(x, z) ?? 0,
    });
    this.things.push(...this.snack.things);
  }

  // ------------------------------------------------------------------ helpers
  private flag(k: string): number {
    return this.ctx.flag(k);
  }
  /** Lines waiting for silence (no question on screen, nobody talking): said in order, never lost. */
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
  hasArt(a: ArtId): boolean {
    return this.flag(`meso:art:${a}`) > 0;
  }
  ready(): boolean {
    return this.machine.ready();
  }
  compassTarget(): THREE.Vector3 | null {
    return this.machine.compassTarget();
  }
  private place(f: Folk, x: number, z: number, rotY: number, obstacles: Obstacle[]): void {
    f.group.position.set(x, 0, z);
    f.group.rotation.y = rotY;
    this.root.add(f.group);
    obstacles.push(box(x, z, 0.8));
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
  private burst(at: THREE.Vector3, n: number, color: number, speed = 2, size = 0.4, up = false): void {
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.puff, color, transparent: true, depthWrite: false }));
      s.position.copy(at);
      s.scale.setScalar(size);
      this.root.add(s);
      const a = Math.random() * Math.PI * 2;
      this.particles.push({ s, v: new THREE.Vector3(Math.cos(a) * speed * Math.random(), speed * (0.5 + Math.random()), Math.sin(a) * speed * Math.random()), life: 0, max: 0.7 + Math.random() * 0.6, up });
    }
  }
  /** An artefact flies into her hands: bag + flag + fanfare + how many are left. */
  private award(a: ArtId, obj: THREE.Object3D, before: string[] = []): void {
    if (this.hasArt(a)) return;
    this.ctx.setFlag(`meso:art:${a}`, 1);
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
        const n = MESO_ARTEFACTS.filter((x) => this.hasArt(x)).length;
        const left = MESO_ARTEFACTS.length - n;
        this.tell([
          ...before,
          `Encontraste um tesouro: ${ART_NAME[a]}!`,
          ART_FACT[a],
          left > 0 ? `Já tens ${n === 1 ? 'um' : 'dois'}. Falta${left > 1 ? 'm' : ''} ${left === 1 ? 'um' : 'dois'}!` : 'Já tens os três tesouros! Vamos à máquina do tempo!',
        ]);
      },
    });
  }
  /** A treasure lying in plain sight with golden sparkles: walking up to it (or tapping it) = it's hers. */
  private placeTreasure(id: ArtId, model: THREE.Object3D, scale: number, x: number, z: number, y = 0): THREE.Group {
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
      radius: 1.7,
      interact: () => {
        if (this.hasArt(id)) return;
        // (the game of Ur is on the top of the ziggurat: only from up there)
        if (y > 2 && this.ctx.player.y < y - 1) return;
        glint.removeFromParent();
        this.award(id, g);
      },
    });
    return g;
  }

  // ------------------------------------------------------------------ potter
  private buildPotter(obstacles: Obstacle[]): { disc: THREE.Mesh; wet: THREE.Group } {
    const P = POTTER;
    // the wheel: a stone disc on a low stand; he sits beside it
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 0.55, 10), mat(0x8a7a66));
    stand.position.set(P.x, 0.27, P.z);
    this.root.add(stand);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.1, 18), mat(0x9c8a74));
    disc.position.set(P.x, 0.6, P.z);
    this.root.add(disc);
    const notch = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 0.06), mat(0x6e5f4e));
    notch.position.y = 0.06;
    disc.add(notch);
    const wet = potModel();
    wet.position.set(P.x, 0.65, P.z);
    wet.scale.setScalar(0.001);
    this.root.add(wet);
    obstacles.push(box(P.x, P.z, 0.65, 0.7));
    this.place(this.potter, P.x - 1.4, P.z - 0.2, MesoPlay.face(P.x - 1.4, P.z - 0.2, P.x, P.z), obstacles);
    // the kiln: a dome of brick with a dark mouth and a wisp of smoke
    const kiln = new THREE.Mesh(new THREE.SphereGeometry(1.3, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xb5865a));
    kiln.position.set(P.x - 3.5, 0, P.z - 3);
    kiln.castShadow = true;
    this.root.add(kiln);
    const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.4, 10, 0, Math.PI), mat(0x2b1d14, { side: THREE.DoubleSide }));
    mouth.position.set(P.x - 3.5, 0.02, P.z - 1.72);
    this.root.add(mouth);
    obstacles.push(box(P.x - 3.5, P.z - 3, 1.3, 1.3));
    // the shelf of finished pots
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 0.6), mat(0x8a6a44));
    shelf.position.set(P.x + 2.8, 0.75, P.z - 2.2);
    this.root.add(shelf);
    for (const sx of [-1.5, 1.5]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.75, 0.5), mat(0x6b4f35));
      leg.position.set(P.x + 2.8 + sx, 0.37, P.z - 2.2);
      this.root.add(leg);
    }
    for (let i = 0; i < SHELF; i++) {
      const p = potModel();
      p.position.set(P.x + 1.55 + i * 0.5, 0.81, P.z - 2.2);
      p.scale.setScalar(0.95);
      p.visible = i < this.shelfN;
      this.root.add(p);
      this.shelfPots.push(p);
    }
    obstacles.push({ minX: P.x + 1.1, maxX: P.x + 4.5, minZ: P.z - 2.6, maxZ: P.z - 1.8, height: 0.9 });
    addNoSpawnZone({ minX: P.x - 6, maxX: P.x + 6, minZ: P.z - 5, maxZ: P.z + 3 });
    this.things.push(
      {
        object: disc,
        position: new THREE.Vector3(P.x, 0, P.z),
        radius: 2.7,
        requiresClick: true,
        interact: () => this.shapePot(),
      },
      {
        object: this.potter.group,
        position: this.potter.group.position.clone(),
        radius: 2.2,
        keepClear: 1.5,
        requiresClick: true,
        interact: () => {
          this.wave(this.potter);
          this.tell(this.flag('meso:pot') ? ['Faz mais um pote!'] : ['Olá! Sou o oleiro.', 'Toca na roda para fazeres um pote de barro!']);
          return false;
        },
      },
    );
    return { disc, wet };
  }
  private shapePot(): boolean {
    if (this.shaping >= 0) return false;
    if (this.shelfN >= SHELF) {
      nope();
      this.tell(['A prateleira está cheia!', 'Espera que alguém compre um pote.']);
      return false;
    }
    this.shaping = 0;
    noise(2.4, 600, 0.06, 1.5); // the wheel hums, wet clay
    if (!this.flag('meso:pot')) this.tell(['A roda gira e o barro sobe!', 'A roda do oleiro foi uma das primeiras rodas!']);
    return false;
  }

  // ------------------------------------------------------------------ school of the scribes
  private buildSchool(obstacles: Obstacle[]): void {
    const S = SCHOOL;
    const wallM = mat(0xd9b98a);
    // a courtyard: walls on three sides (open towards +X), a reed awning
    const W = 10;
    const D = 8;
    const H = 2.6;
    const walls: [number, number, number, number][] = [
      [S.x - W / 2, S.z, 0.4, D],
      [S.x, S.z - D / 2, W, 0.4],
      [S.x, S.z + D / 2, W, 0.4],
    ];
    for (const [x, z, w, d] of walls) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, H, d), wallM);
      m.position.set(x, H / 2, z);
      m.castShadow = m.receiveShadow = true;
      this.root.add(m);
      obstacles.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
    }
    const awning = new THREE.Mesh(new THREE.BoxGeometry(4, 0.1, D), mat(0xc9b26b));
    awning.position.set(S.x - W / 2 + 2, H + 0.05, S.z);
    this.root.add(awning);
    // benches with pupils writing
    const bench = mat(0x9c7b52);
    for (let i = 0; i < 2; i++) {
      const bz = S.z - 2 + i * 4;
      const b = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.45, 0.6), bench);
      b.position.set(S.x - 2.6, 0.22, bz);
      this.root.add(b);
      obstacles.push({ minX: S.x - 3.9, maxX: S.x - 1.3, minZ: bz - 0.4, maxZ: bz + 0.9, height: 0.5 });
      const kid = sumerian({ robe: i ? 0xe9d5a8 : 0xd9c49a, skin: i ? 0xc68b5e : 0xa8714a, hair: 0x1a1210, woman: i === 1, scale: 0.58 });
      kid.group.position.set(S.x - 2.6, -0.18, bz + 0.5);
      kid.group.rotation.y = MesoPlay.face(S.x - 2.6, bz + 0.5, S.x + 2, bz + 0.5);
      kid.legL.rotation.x = kid.legR.rotation.x = -1.3;
      kid.legL.position.z = kid.legR.position.z = -0.3;
      kid.legL.position.y = kid.legR.position.y = 0.62;
      this.root.add(kid.group);
      this.pupils.push(kid);
      const tab = tabletModel();
      tab.scale.setScalar(1.4);
      tab.position.set(S.x - 2.2, 0.45, bz);
      this.root.add(tab);
    }
    // the teacher (a scribe)
    this.place(this.scribe, S.x + 1.5, S.z - 2.6, MesoPlay.face(S.x + 1.5, S.z - 2.6, S.x - 2.6, S.z), obstacles);
    // the table with soft clay for her to write on (at the front, by the open side)
    const table = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.75, 1.0), bench);
    table.position.set(S.x + 3.2, 0.37, S.z + 1.6);
    this.root.add(table);
    obstacles.push(box(table.position.x, table.position.z, 0.7, 0.8));
    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.08, 0.7), [mat(0xc49a6c), mat(0xc49a6c), new THREE.MeshStandardMaterial({ map: this.clayTex, roughness: 0.9 }), mat(0xc49a6c), mat(0xc49a6c), mat(0xc49a6c)]);
    slab.position.set(table.position.x, 0.8, table.position.z);
    slab.rotation.y = Math.PI / 2; // read from the yard side
    this.root.add(slab);
    const stylus = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.4, 5), mat(0xc9b26b));
    stylus.position.set(table.position.x + 0.2, 0.86, table.position.z - 0.45);
    stylus.rotation.z = Math.PI / 2;
    this.root.add(stylus);
    addNoSpawnZone({ minX: S.x - W / 2 - 1, maxX: S.x + W / 2 + 2, minZ: S.z - D / 2 - 1, maxZ: S.z + D / 2 + 1 });
    this.things.push(
      {
        object: slab,
        position: new THREE.Vector3(table.position.x + 1.1, 0, table.position.z),
        radius: 1.9,
        interact: () => this.write(),
      },
      {
        object: this.scribe.group,
        position: this.scribe.group.position.clone(),
        radius: 2.3,
        keepClear: 1.5,
        requiresClick: true,
        interact: () => {
          this.wave(this.scribe);
          if (!this.hasArt('tabua')) this.tell(['Sou o escriba. Ensino a escrever no barro.', 'Um ladrão levou a minha tábua mais bonita! Fugiu para o mercado.', 'Se o apanhares, ela é tua!']);
          else this.tell(['Obrigado por apanhares o ladrão!', 'Escreve tu também no barro, ali na mesa!']);
          return false;
        },
      },
    );
  }
  private write(): void {
    if (this.writing >= 0) return;
    this.writing = 0;
    noise(2.6, 2800, 0.04, 3); // the stylus pressing the clay
    if (!this.flag('meso:write')) {
      this.ctx.setFlag('meso:write', 1);
      this.tell(['Estás a escrever em escrita cuneiforme!', 'Cada sinal é feito de cunhas, com um pauzinho.']);
      setTimeout(() => {
        this.ctx.addCoins(WRITE_REWARD);
        tone(784, 0, 0.1, 'triangle', 0.05);
        tone(988, 0.1, 0.14, 'triangle', 0.05);
        this.tell([`Escreveste o teu nome! Ganhaste ${WRITE_REWARD} moedas.`]);
      }, 2700);
    } else this.tell(['Mais uma tábua escrita!']);
  }

  // ------------------------------------------------------------------ the thief with the scribe's tablet
  private catchThief(): void {
    if (this.thiefState === 'caught' || this.thiefState === 'gone' || this.hasArt('tabua')) return;
    this.thiefState = 'caught';
    this.thiefGoneT = 0;
    this.thiefGlint.removeFromParent();
    this.burst(this.thief.group.position.clone().setY(0.4), 8, 0xe2c79a, 1.5, 0.45);
    this.ctx.stopWalking?.();
    [880, 660, 523].forEach((f, i) => tone(f, i * 0.12, 0.18, 'triangle', 0.05));
    feel('kind');
    this.award('tabua', this.thiefTablet, ['Apanhaste-o!', 'Desculpa! Toma lá a tábua!']);
  }
  private updateThief(dt: number, paused: boolean): void {
    const g = this.thief.group;
    const p = this.ctx.player;
    if (this.thiefState === 'gone') return;
    const walk = (speed: number, fast: boolean) => {
      const sw = Math.sin(this.t * (fast ? 14 : 7)) * (fast ? 0.8 : 0.4);
      this.thief.legL.rotation.x = sw;
      this.thief.legR.rotation.x = -sw;
      this.thief.armL.rotation.x = -sw * 0.6;
      void speed;
    };
    if (this.thiefState === 'caught') {
      // he says sorry, walks off to the edge of town and is gone
      this.thiefGoneT += dt;
      if (this.thiefGoneT < 2) {
        g.rotation.y = MesoPlay.face(g.position.x, g.position.z, p.x, p.z);
        this.thief.head.rotation.x = 0.3; // ashamed
        return;
      }
      this.thief.head.rotation.x = 0;
      const away = Math.atan2(g.position.x - p.x, g.position.z - p.z);
      this.moveThief(away, 2.2, dt);
      walk(2.2, false);
      if (this.thiefGoneT > 9) {
        this.thiefState = 'gone';
        g.visible = false;
      }
      return;
    }
    if (paused) return;
    const d = Math.hypot(p.x - g.position.x, p.z - g.position.z);
    // the tablet over his head, shaking it at her
    this.thief.armR.rotation.x = -2.9 + Math.sin(this.t * 6) * 0.15;
    spinGlints(this.thiefGlint, this.t);
    if (this.thiefState === 'idle') {
      if (d < 11 && p.y < 1) {
        this.thiefState = 'flee';
        this.thiefDir = Math.atan2(g.position.x - p.x, g.position.z - p.z);
        tone(620, 0, 0.12, 'square', 0.03); // "eh!"
        tone(820, 0.12, 0.12, 'square', 0.03);
        this.once('meso:chase', ['Corre! Apanha o ladrão!']);
        return;
      }
      // dancing on the spot, making fun
      g.position.y = Math.abs(Math.sin(this.t * 5)) * 0.12;
      g.rotation.y = MesoPlay.face(g.position.x, g.position.z, p.x, p.z);
      this.thief.legL.rotation.x = this.thief.legR.rotation.x = 0;
      this.thiefTaunt -= dt;
      if (d < 26 && this.thiefTaunt <= 0) {
        this.thiefTaunt = 9;
        tone(700, 0, 0.1, 'square', 0.025);
        tone(900, 0.13, 0.1, 'square', 0.025);
        tone(700, 0.26, 0.1, 'square', 0.025); // "eh eh eh"
      }
      return;
    }
    // flee
    g.position.y = 0;
    if (d > 22) {
      this.thiefState = 'idle';
      this.chased = Math.max(0, this.chased - 4); // a little rest — never back to fresh
      return;
    }
    this.chased += dt;
    const tired = this.chased > 12;
    const speed = tired ? 3.9 : 6.1; // she runs 6.5: fresh, he is hard to catch; tired, easy
    if (tired) this.once('meso:tired', ['O ladrão está cansado! Agora apanhas!']);
    // zigzag: a new wobble every ~1.2 s
    this.thiefWobbleT -= dt;
    if (this.thiefWobbleT <= 0) {
      this.thiefWobbleT = 0.9 + Math.random() * 0.8;
      this.thiefWobble = (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.5);
    }
    // pick the free direction that keeps him far from her, close to where he was going, away from the edges
    let best = this.thiefDir;
    let bestScore = -Infinity;
    const away = Math.atan2(g.position.x - p.x, g.position.z - p.z);
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const nx = g.position.x + Math.sin(a) * 2;
      const nz = g.position.z + Math.cos(a) * 2;
      if (!isFree(nx, nz, 0.45, this.world.obstacles) || !isFree(g.position.x + Math.sin(a) * 0.8, g.position.z + Math.cos(a) * 0.8, 0.45, this.world.obstacles)) continue;
      const edge = MESO_HALF - 5 - Math.max(Math.abs(nx), Math.abs(nz));
      let score = Math.cos(a - (away + this.thiefWobble)) * 2 + Math.cos(a - this.thiefDir) * 1.2;
      if (edge < 6) score -= (6 - edge) * 0.8;
      if (score > bestScore) {
        bestScore = score;
        best = a;
      }
    }
    // turn smoothly
    let da = best - this.thiefDir;
    da = Math.atan2(Math.sin(da), Math.cos(da));
    this.thiefDir += da * Math.min(1, dt * 6);
    this.moveThief(this.thiefDir, speed, dt);
    walk(speed, true);
    if (tired && Math.random() < dt * 1.5) noise(0.25, 900, 0.03); // puffing
  }
  private moveThief(a: number, speed: number, dt: number): void {
    const g = this.thief.group;
    const nx = g.position.x + Math.sin(a) * speed * dt;
    const nz = g.position.z + Math.cos(a) * speed * dt;
    const inside = (x: number, z: number) => Math.max(Math.abs(x), Math.abs(z)) < MESO_HALF - 2;
    if (isFree(nx, g.position.z, 0.45, this.world.obstacles) && inside(nx, g.position.z)) g.position.x = nx;
    if (isFree(g.position.x, nz, 0.45, this.world.obstacles) && inside(g.position.x, nz)) g.position.z = nz;
    g.rotation.y = a + Math.PI; // people face −Z
  }

  // ------------------------------------------------------------------ wheel workshop
  private buildWorkshop(obstacles: Obstacle[]): THREE.Mesh {
    const W = WORKSHOP;
    const wood = mat(0x8a6a44);
    // a shed: four posts, a reed roof
    for (const [dx, dz] of [[-2.5, -2], [2.5, -2], [-2.5, 2], [2.5, 2]]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.8, 6), wood);
      post.position.set(W.x + 1 + dx, 1.4, W.z + 1 + dz);
      this.root.add(post);
      obstacles.push(box(W.x + 1 + dx, W.z + 1 + dz, 0.2));
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(6, 0.18, 5), mat(0xc9b26b));
    roof.position.set(W.x + 1, 2.85, W.z + 1);
    roof.castShadow = true;
    this.root.add(roof);
    // the bench (the wheel lies on it — a treasure)
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 1.0), wood);
    bench.position.set(W.x + 2.4, 0.45, W.z + 1.6);
    this.root.add(bench);
    obstacles.push({ minX: W.x + 1.3, maxX: W.x + 3.5, minZ: W.z + 1.1, maxZ: W.z + 2.1, height: 0.95 });
    // planks and a half-made wheel leaning on a post
    for (let i = 0; i < 3; i++) {
      const pl = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.6, 0.06), mat(0x9c6b3a));
      pl.position.set(W.x - 1.3 + i * 0.3, 0.8, W.z - 0.85);
      pl.rotation.x = -0.2;
      this.root.add(pl);
    }
    this.place(this.carpenter, W.x - 0.2, W.z + 1.8, MesoPlay.face(W.x - 0.2, W.z + 1.8, W.x + 2.4, W.z + 1.6), obstacles);
    // the log that rolls
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 2.2, 10), mat(0x7a5634));
    log.rotation.x = Math.PI / 2;
    log.position.set(W.x - 4, 0.35, W.z - 3.2);
    log.castShadow = true;
    this.root.add(log);
    const rings = new THREE.Mesh(new THREE.CircleGeometry(0.33, 10), mat(0xd9b48a));
    rings.position.y = 1.11;
    rings.rotation.x = -Math.PI / 2;
    log.add(rings);
    addNoSpawnZone({ minX: W.x - 8, maxX: W.x + 5, minZ: W.z - 5, maxZ: W.z + 5 });
    this.things.push(
      {
        object: log,
        position: new THREE.Vector3(W.x - 4, 0, W.z - 3.2),
        radius: 2,
        interact: () => {
          if (this.logRoll >= 0) return;
          this.logRoll = 0;
          noise(1.6, 200, 0.1);
          if (!this.flag('meso:log'))
            this.tell(['Os troncos rolam!', 'Assim nasceu a ideia da roda: uma fatia redonda que gira!']);
          this.ctx.setFlag('meso:log', 1);
        },
      },
      {
        object: this.carpenter.group,
        position: this.carpenter.group.position.clone(),
        radius: 2.2,
        keepClear: 1.5,
        requiresClick: true,
        interact: () => {
          this.wave(this.carpenter);
          this.tell(['Olá! Faço rodas e carroças.', 'Dá uma volta na carroça do burro! Custa duas moedas.']);
          return false;
        },
      },
    );
    return log;
  }

  // ------------------------------------------------------------------ donkey cart
  private buildCart(obstacles: Obstacle[]): void {
    const wood = mat(0x9c6b3a);
    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.15, 1.8), wood);
    bed.position.y = 0.75;
    this.cart.add(bed);
    for (const s of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.4, 1.8), wood);
      side.position.set(s * 0.65, 0.98, 0);
      this.cart.add(side);
      const w = wheelModel();
      w.scale.setScalar(1.75);
      w.rotation.y = Math.PI / 2;
      const hub = new THREE.Group();
      hub.position.set(s * 0.78, 0, -0.1);
      hub.add(w);
      this.cart.add(hub);
      this.cartWheels.push(hub);
    }
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.4, 0.08), wood);
    back.position.set(0, 0.98, -0.9);
    this.cart.add(back);
    for (const s of [-1, 1]) {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 5), wood);
      shaft.rotation.x = Math.PI / 2 - 0.08;
      shaft.position.set(s * 0.35, 0.85, 1.9);
      this.cart.add(shaft);
    }
    this.cartDonkey.root.position.set(0, 0, 2.6);
    this.cart.add(this.cartDonkey.root);
    this.root.add(this.cart);
    obstacles.push(this.cartBox);
    this.placeCart();
    addNoSpawnZone({ minX: CART_RING.x - CART_RING.r - 3, maxX: CART_RING.x + CART_RING.r + 3, minZ: CART_RING.z - CART_RING.r - 3, maxZ: CART_RING.z + CART_RING.r + 3 });
    // the track: a ring of packed earth
    const track = new THREE.Mesh(new THREE.RingGeometry(CART_RING.r - 1.3, CART_RING.r + 1.3, 40), mat(0xb59a72));
    track.rotation.x = -Math.PI / 2;
    track.position.set(CART_RING.x, 0.01, CART_RING.z);
    track.receiveShadow = true;
    this.root.add(track);
    this.things.push({
      object: this.cart,
      position: this.cart.position, // live
      radius: 3.9,
      requiresClick: true,
      seat: this.ride,
      interact: () => {
        if (this.ride.active) return false;
        if (this.ctx.coins() < RIDE_COST) {
          this.cartShake = 1;
          heehaw();
          this.tell(['Uma volta de carroça custa duas moedas.']);
          return false;
        }
        this.ctx.addCoins(-RIDE_COST);
        feel('play');
        return true;
      },
    });
  }
  private placeCart(): void {
    const a = this.cartAngle;
    const p = this.cart.position;
    p.set(CART_RING.x + Math.cos(a) * CART_RING.r, 0, CART_RING.z + Math.sin(a) * CART_RING.r);
    // facing along the ring (anticlockwise): direction (−sin a, cos a); the cart's front is +Z (the donkey)
    this.cart.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a));
    // the box covers the cart and the donkey in front
    const fx = p.x - Math.sin(a) * 1.3;
    const fz = p.z + Math.cos(a) * 1.3;
    const h = 1.9;
    this.cartBox.minX = fx - h;
    this.cartBox.maxX = fx + h;
    this.cartBox.minZ = fz - h;
    this.cartBox.maxZ = fz + h;
  }
  rideStart(): void {
    heehaw();
    this.once('meso:rode', ['Segura-te bem!', 'As primeiras carroças tinham rodas inteiras de madeira.']);
  }
  rideEnd(): void {
    this.tell(['Que passeio tão bom!']);
  }
  cartSeat(): { pos: THREE.Vector3; heading: number; tilt: number } {
    const p = this.cart.position;
    const a = this.cartAngle;
    const bob = Math.abs(Math.sin(this.t * 6)) * 0.04;
    // on the bed, a little behind the middle
    const bx = p.x + Math.sin(a) * 0.2;
    const bz = p.z - Math.cos(a) * 0.2;
    return { pos: new THREE.Vector3(bx, 0.85 + bob, bz), heading: this.cart.rotation.y + Math.PI, tilt: 0 };
  }
  cartOff(): THREE.Vector3 {
    const a = this.cartAngle;
    return new THREE.Vector3(CART_RING.x + Math.cos(a) * (CART_RING.r + 3), 0, CART_RING.z + Math.sin(a) * (CART_RING.r + 3));
  }

  // ------------------------------------------------------------------ market
  private buildMarket(obstacles: Obstacle[]): void {
    const M = MARKET;
    const stalls: { dx: number; dz: number; awning: number; goods: 'dates' | 'bread' | 'jars' | 'cloth' }[] = [
      { dx: -6, dz: -3, awning: 0xb03a2e, goods: 'dates' },
      { dx: -6, dz: 4, awning: 0x2f6fb3, goods: 'bread' },
      { dx: 6, dz: -3, awning: 0xe8a33d, goods: 'jars' },
      { dx: 6, dz: 4, awning: 0x5c940d, goods: 'cloth' },
    ];
    const wood = mat(0x8a6a44);
    for (const st of stalls) {
      const x = M.x + st.dx;
      const z = M.z + st.dz;
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      // a counter, four posts, a striped awning
      const counter = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 1.0), mat(0xc9a271));
      counter.position.y = 0.45;
      g.add(counter);
      for (const [px, pz] of [[-1.2, -0.5], [1.2, -0.5], [-1.2, 1.3], [1.2, 1.3]]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 5), wood);
        post.position.set(px, 1.2, pz);
        g.add(post);
      }
      for (let k = 0; k < 5; k++) {
        const s = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.06, 2.0), mat(k % 2 ? 0xf3ead8 : st.awning));
        s.position.set(-1.04 + k * 0.52, 2.4, 0.4);
        g.add(s);
      }
      // the goods
      if (st.goods === 'dates') {
        for (let k = 0; k < 3; k++) {
          const pile = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), mat(0x7a3b12));
          pile.scale.set(1, 0.6, 1);
          pile.position.set(-0.7 + k * 0.7, 0.95, 0);
          g.add(pile);
        }
      } else if (st.goods === 'bread') {
        for (let k = 0; k < 5; k++) {
          const b = breadModel();
          b.scale.setScalar(1.6);
          b.position.set(-0.8 + k * 0.4, 0.92 + (k % 2) * 0.05, (k % 2) * 0.15);
          g.add(b);
        }
      } else if (st.goods === 'jars') {
        for (let k = 0; k < 4; k++) {
          const j = potModel();
          j.scale.setScalar(1.3);
          j.position.set(-0.8 + k * 0.55, 0.9, 0);
          g.add(j);
        }
      } else {
        const cols = [0xb03a2e, 0x2f6fb3, 0xe8a33d, 0xf3ead8];
        for (let k = 0; k < 4; k++) {
          const c = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.8, 10), mat(cols[k]));
          c.rotation.z = Math.PI / 2;
          c.position.set(0, 0.98 + (k % 2) * 0.12, -0.3 + k * 0.2);
          g.add(c);
        }
      }
      // the stall faces the middle of the square
      g.rotation.y = st.dx < 0 ? -Math.PI / 2 : Math.PI / 2;
      this.root.add(g);
      obstacles.push({ minX: x - 1.1, maxX: x + 1.1, minZ: z - 1.4, maxZ: z + 1.4, height: 1.0 });
      // the seller behind the counter
      const seller = sumerian({ robe: [0xd9c49a, 0xe9d5a8, 0xcbb68a, 0xf3ead8][this.merchants.length], skin: [0xa8714a, 0xc68b5e][this.merchants.length % 2], hair: 0x1a1210, woman: this.merchants.length % 2 === 1, beard: this.merchants.length % 2 === 0 });
      const behind = st.dx < 0 ? -1 : 1;
      seller.group.position.set(x + behind * 1.1, 0, z);
      seller.group.rotation.y = MesoPlay.face(x + behind * 1.1, z, M.x, z);
      this.root.add(seller.group);
      obstacles.push(box(x + behind * 1.1, z, 0.6));
      this.merchants.push(seller);
      if (st.goods === 'dates' || st.goods === 'bread') {
        const kind = st.goods === 'dates' ? 'tamaras' : 'pao-barro';
        const cost = st.goods === 'dates' ? DATES_COST : BREAD_COST;
        const what = st.goods === 'dates' ? 'Tâmaras doces' : 'Pão acabado de cozer';
        this.things.push({
          object: g,
          position: new THREE.Vector3(x - behind * 1.2, 0, z),
          radius: 1.8,
          requiresClick: true,
          interact: () => {
            if (this.ctx.coins() < cost) {
              nope();
              this.shakeHead(seller);
              this.tell([`${what} custa${cost > 1 ? 'm' : ''} ${cost === 1 ? 'uma moeda' : 'duas moedas'}.`]);
              return false;
            }
            this.ctx.addCoins(-cost);
            this.ctx.give(kind);
            feel('shop');
            this.wave(seller);
            [659, 784].forEach((f, i) => tone(f, i * 0.09, 0.12, 'triangle', 0.05));
            this.tell([st.goods === 'dates' ? 'Tâmaras! Toca nelas para comer.' : 'Pão! Toca nele para comer.']);
            return true;
          },
        });
      }
    }
    // a donkey with its load, waiting in the square
    this.marketDonkey.root.position.set(M.x, 0, M.z + 8);
    this.marketDonkey.root.rotation.y = Math.PI / 2;
    this.root.add(this.marketDonkey.root);
    obstacles.push({ minX: M.x - 1.2, maxX: M.x + 1.2, minZ: M.z + 7.4, maxZ: M.z + 8.6, height: 1.6 });
    this.things.push({
      object: this.marketDonkey.root,
      position: new THREE.Vector3(M.x, 0, M.z + 6.6),
      radius: 2,
      interact: () => {
        heehaw();
        this.marketDonkey.head.rotation.x = -0.5;
        setTimeout(() => (this.marketDonkey.head.rotation.x = 0), 1400);
        this.once('meso:donkey', ['Os burros levavam as cargas para o mercado.']);
      },
    });
    addNoSpawnZone({ minX: M.x - 8, maxX: M.x + 8, minZ: M.z - 5, maxZ: M.z + 9 });
  }

  // ------------------------------------------------------------------ canal + fields
  private buildSluice(obstacles: Obstacle[]): { gate: THREE.Mesh; wheel: THREE.Group } {
    const wood = mat(0x7a5634);
    // the frame across the canal and the board that slides up
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.2, 0.25), wood);
      post.position.set(CANAL.x + s * (CANAL.half + 0.15), 1.1, CANAL.gate);
      this.root.add(post);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(CANAL.half * 2 + 0.6, 0.2, 0.25), wood);
    beam.position.set(CANAL.x, 2.2, CANAL.gate);
    this.root.add(beam);
    const gate = new THREE.Mesh(new THREE.BoxGeometry(CANAL.half * 2, 0.9, 0.12), mat(0x9c6b3a));
    gate.position.set(CANAL.x, 0.45, CANAL.gate);
    this.root.add(gate);
    // the wheel on the bank that winds it up
    const wheel = new THREE.Group();
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.05, 6, 16), wood);
    wheel.add(rim);
    for (let k = 0; k < 4; k++) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.05), wood);
      sp.rotation.z = (k * Math.PI) / 4;
      wheel.add(sp);
    }
    wheel.position.set(CANAL.x + CANAL.half + 1.0, 1.1, CANAL.gate);
    wheel.rotation.y = Math.PI / 2;
    this.root.add(wheel);
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.1, 0.2), wood);
    stand.position.set(CANAL.x + CANAL.half + 1.0, 0.55, CANAL.gate);
    this.root.add(stand);
    obstacles.push(box(CANAL.x + CANAL.half + 1.0, CANAL.gate, 0.3, 1.6));
    // the farmer with his hoe, in the east field
    const f = FIELDS[1];
    this.place(this.farmer, f.x0 + 2.5, f.z0 + 3, 0, obstacles);
    const hoe = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 5), wood);
    hoe.position.set(0, -0.6, -0.2);
    hoe.rotation.x = Math.PI / 2.3;
    this.farmer.armR.add(hoe);
    this.things.push(
      {
        object: wheel,
        position: new THREE.Vector3(CANAL.x + CANAL.half + 1.9, 0, CANAL.gate),
        radius: 1.8,
        interact: () => this.openGate(),
      },
      {
        object: this.farmer.group,
        position: this.farmer.group.position.clone(),
        radius: 2.3,
        keepClear: 1.5,
        requiresClick: true,
        interact: () => {
          this.wave(this.farmer);
          this.tell(this.flag('meso:water') ? ['Obrigado! Os campos estão verdes!', 'Sem os rios, aqui era tudo deserto.'] : ['A terra está seca!', 'Roda a roda da comporta, ao pé do rio, para a água vir pelo canal.']);
          return false;
        },
      },
    );
    return { gate, wheel };
  }
  private openGate(): void {
    if (this.flowing >= 0) return;
    this.flowing = 0;
    noise(3, 300, 0.15);
    this.once('meso:gate', ['A comporta abriu!', 'A água do rio corre pelo canal para regar os campos.']);
  }
  private growCrops(k: number): void {
    const c = this.world.crops;
    const pos = c.userData.pos as [number, number][];
    const m = new THREE.Matrix4();
    const s = 0.25 + k * 0.85;
    pos.forEach(([x, z], i) => {
      const wob = 1 + ((i * 37) % 7) * 0.04;
      m.makeScale(1, s * wob, 1).setPosition(x, 0.12 + s * 0.4, z);
      c.setMatrixAt(i, m);
    });
    c.instanceMatrix.needsUpdate = true;
    (c.material as THREE.MeshStandardMaterial).color.setHex(0xc9b26b).lerp(new THREE.Color(0x5c940d), k);
  }

  // ------------------------------------------------------------------ sheep
  private buildSheep(obstacles: Obstacle[]): void {
    this.place(this.shepherd, PASTURE.x + 3, PASTURE.z + 3, MesoPlay.face(PASTURE.x + 3, PASTURE.z + 3, PASTURE.x, PASTURE.z), obstacles);
    const crook = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2, 5), mat(0x8a6a44));
    crook.position.set(0, -0.5, 0);
    this.shepherd.armR.add(crook);
    const wool = mat(0xf1ece2);
    const face = mat(0x3b3631);
    for (let i = 0; i < 7; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.45, 9, 7), wool);
      body.scale.set(0.85, 0.75, 1.2);
      body.position.y = 0.65;
      g.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), face);
      head.scale.set(0.9, 1, 1.3);
      head.position.set(0, 0.8, 0.55);
      g.add(head);
      const legs: THREE.Mesh[] = [];
      for (const [lx, lz] of [[-0.18, 0.3], [0.18, 0.3], [-0.18, -0.3], [0.18, -0.3]]) {
        const l = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 5), face);
        l.geometry.translate(0, -0.2, 0);
        l.position.set(lx, 0.4, lz);
        g.add(l);
        legs.push(l);
      }
      const a = (i / 7) * Math.PI * 2;
      g.position.set(PASTURE.x + Math.cos(a) * 4, 0, PASTURE.z + Math.sin(a) * 4);
      this.root.add(g);
      const sheep = { g, to: new THREE.Vector2(g.position.x, g.position.z), wait: Math.random() * 3, legs };
      this.sheep.push(sheep);
      this.things.push({
        object: g,
        position: g.position,
        radius: 1.4,
        interact: () => {
          baa();
          g.position.y = 0.3;
          setTimeout(() => (g.position.y = 0), 250);
          this.once('meso:sheep', ['Mééé! O pastor guarda as ovelhas.', 'Com a lã faziam a roupa.']);
        },
      });
    }
  }

  // ------------------------------------------------------------------ ziggurat
  private buildClimb(): void {
    // an invisible box over the stairs, so a tap on them climbs (towerClimb: tap / Enter at the foot)
    const len = Math.hypot(ZIG.stairFoot - ZIG_TOP.x, ZIG.top);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(len, 1.2, 3.4), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    hit.position.set((ZIG.stairFoot + ZIG_TOP.x) / 2, ZIG.top / 2, ZIG.z);
    hit.rotation.z = Math.atan2(ZIG.top, ZIG.stairFoot - ZIG_TOP.x);
    this.root.add(hit);
    const foot = new THREE.Vector3(ZIG.stairFoot + 1.2, 0, ZIG.z);
    const top = new THREE.Vector3(ZIG_TOP.x, ZIG_TOP.y, ZIG_TOP.z);
    const steps: THREE.Vector3[] = [];
    for (let i = 1; i < 8; i++) {
      const u = i / 8;
      steps.push(new THREE.Vector3(ZIG.stairFoot + (ZIG_TOP.x - ZIG.stairFoot) * u, ZIG.top * u, ZIG.z));
    }
    this.things.push(
      towerClimb({
        ctx: this.ctx,
        object: hit,
        foot,
        top,
        steps,
        sayTop: ['Estás no cimo do zigurate!', 'Era o templo da cidade.'],
        sayGem: [],
        radius: 3.5,
        walkSpeed: 2.6,
      }),
    );
  }

  // ------------------------------------------------------------------ Kiri's hints (eraguide asks)
  hint(): string | null {
    const where: Record<ArtId, string> = {
      roda: 'Há uma roda a brilhar na oficina do carpinteiro!',
      jogo: 'Lá em cima, no zigurate, há um tesouro a brilhar! Toca nas escadas para subir.',
      tabua: this.thiefState === 'flee' ? 'Corre atrás do ladrão! Quando ele se cansar, apanhas!' : 'Um ladrão fugiu com a tábua do escriba. Está no mercado! Apanha-o!',
    };
    const missing = MESO_ARTEFACTS.filter((a) => !this.hasArt(a));
    if (missing.length && !this.ready() && Math.random() < 0.7) return where[missing[Math.floor(Math.random() * missing.length)]];
    if (this.ready()) return 'Já tens tudo! Vamos à máquina do tempo!';
    const opts: string[] = [];
    if (!this.flag('meso:water')) opts.push('Os campos estão secos. Abre a comporta do canal!');
    if (!this.flag('meso:write')) opts.push('Na escola dos escribas podes escrever no barro!');
    opts.push('O oleiro paga duas moedas por cada pote que fizeres!');
    opts.push('No mercado há tâmaras doces!');
    if (!this.flag('meso:rode')) opts.push('Queres andar na carroça do burro?');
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

    if (this.born > 2.5) this.once('meso:arrived', ['Há cerca de cinco mil anos!', 'Aqui, entre dois rios, nasceram as primeiras cidades.']);
    if (this.born > 4)
      this.once('meso:goal', ['Aqui a máquina do tempo também precisa de cem moedas e de três tesouros:', 'uma roda, uma tábua de barro com escrita e o jogo real de Ur.']);
    if (!this.hasArt('tabua') && this.thiefState !== 'gone' && this.near(this.thief.group.position.x, this.thief.group.position.z, 18))
      this.once('meso:thief', ['Olha! Aquele ladrão fugiu com a tábua de barro do escriba!', 'Apanha-o! Ele corre, mas depois cansa-se.']);
    if (this.near(ZIG.x + ZIG.tiers[0].half + 4, ZIG.z, 14)) this.once('meso:zig', ['Um zigurate! É um templo em degraus.', 'Toca nas escadas para subir.']);
    if (this.near(MARKET.x, MARKET.z, 10)) this.once('meso:market', ['O mercado! Há tâmaras, pão e potes.']);
    if (this.near(SCHOOL.x, SCHOOL.z, 9)) this.once('meso:school', ['A escola dos escribas!', 'Aqui as crianças aprendiam a escrever no barro.']);
    if (this.near(CANAL.x, CANAL.gate, 8) && !this.flag('meso:water')) this.once('meso:canal', ['A comporta do canal está fechada.', 'Roda a roda para a abrir!']);

    // --- potter: the wheel spins while she shapes; the pot rises, then goes to the shelf
    if (this.shaping >= 0) {
      this.shaping += dt;
      const k = Math.min(1, this.shaping / 2.4);
      this.wheelDisc.rotation.y += dt * 14;
      this.wetPot.rotation.y += dt * 14;
      this.wetPot.scale.set(0.6 + k * 0.4, Math.max(0.001, k), 0.6 + k * 0.4);
      this.potter.armL.rotation.x = this.potter.armR.rotation.x = -1.1 + Math.sin(this.t * 10) * 0.08;
      if (this.shaping > 2.6) {
        this.shaping = -1;
        this.wetPot.scale.setScalar(0.001);
        this.burst(new THREE.Vector3(POTTER.x, 1.0, POTTER.z), 6, 0xd9a45b, 1.2, 0.3);
        this.shelfN = Math.min(SHELF, this.shelfN + 1);
        this.ctx.addCoins(POT_REWARD);
        tone(784, 0, 0.1, 'triangle', 0.05);
        tone(988, 0.1, 0.14, 'triangle', 0.05);
        feel('kind');
        this.tell(this.flag('meso:pot') ? [`Mais um pote! Toma ${POT_REWARD} moedas.`] : ['Que pote tão bonito!', `O oleiro dá-te ${POT_REWARD} moedas.`]);
        this.ctx.setFlag('meso:pot', 1);
      }
    } else {
      this.wheelDisc.rotation.y += dt * 1.2;
      this.potter.armL.rotation.x = this.potter.armR.rotation.x = -0.9 + Math.sin(this.t * 2) * 0.1;
    }
    this.buyIn -= dt;
    if (this.buyIn <= 0) {
      this.buyIn = 35;
      if (this.shelfN > 1) this.shelfN--; // somebody bought a pot
    }
    this.shelfPots.forEach((pt, i) => (pt.visible = i < this.shelfN));

    // --- school: the signs appear one by one
    if (this.writing >= 0) {
      this.writing += dt;
      drawClay(this.clayCanvas.getContext('2d')!, Math.min(1, this.writing / 2.5));
      this.clayTex.needsUpdate = true;
      if (this.writing > 2.6) this.writing = -1;
    }
    this.pupils.forEach((k, i) => (k.armR.rotation.x = -1.2 + Math.sin(this.t * 7 + i * 2) * 0.12));
    this.scribe.armR.rotation.x = -0.4 + Math.sin(this.t * 1.5) * 0.3;

    // --- thief
    this.updateThief(dt, paused);

    // --- the log rolls out and back
    if (this.logRoll >= 0) {
      this.logRoll += dt;
      const u = this.logRoll / 3.2;
      const x = Math.sin(Math.min(1, u) * Math.PI) * 3.2;
      this.log.position.x = WORKSHOP.x - 4 + x;
      this.log.rotation.y = 0;
      this.log.rotation.z = -x / 0.35;
      if (u >= 1) {
        this.logRoll = -1;
        this.log.position.x = WORKSHOP.x - 4;
      }
    }
    this.carpenter.armR.rotation.x = -0.9 + Math.max(0, Math.sin(this.t * 5)) * 0.6; // hammering

    // --- cart: waits, or goes its round with her on it
    if (this.ride.active && !paused) {
      const d = (3.0 / CART_RING.r) * dt;
      this.cartAngle += d;
      this.ride.advance(d);
      this.placeCart();
      for (const w of this.cartWheels) w.children[0].rotation.x += (3.0 / 0.52) * dt;
      this.cartDonkey.legs.forEach((l, k) => (l.rotation.x = Math.sin(this.t * 8 + (k % 2) * Math.PI) * 0.4));
    } else {
      this.cartDonkey.legs.forEach((l) => (l.rotation.x = 0));
      this.cartDonkey.head.rotation.x = Math.max(0, Math.sin(this.t * 0.7)) * 0.3; // nibbling
    }
    if (this.cartShake > 0) {
      this.cartShake = Math.max(0, this.cartShake - dt * 1.2);
      this.cartDonkey.head.rotation.y = Math.sin(this.t * 18) * 0.35 * this.cartShake;
    } else this.cartDonkey.head.rotation.y = 0;

    // --- canal: the gate rises, the water runs down, the crops grow
    if (this.flowing >= 0 && this.flowing < 99) {
      this.flowing += dt;
      this.gate.position.y = 0.45 + Math.min(1, this.flowing / 2) * 0.9;
      this.sluiceWheel.rotation.x += dt * (this.flowing < 2 ? 4 : 0);
      const len = Math.min(1, Math.max(0, (this.flowing - 1) / 6)) * (CANAL.z1 - CANAL.z0);
      this.world.canalWater.scale.y = Math.max(0.001, len);
      this.world.canalWater.position.z = CANAL.z1 - len / 2;
      if (this.flowing > 4) {
        this.growth = Math.min(1, this.growth + dt / 12);
        this.growCrops(this.growth);
      }
      if (this.growth >= 1) {
        this.flowing = 99;
        if (!this.flag('meso:water')) {
          this.ctx.setFlag('meso:water', 1);
          this.ctx.addCoins(WATER_REWARD);
          this.wave(this.farmer);
          [523, 659, 784].forEach((f, i) => tone(f, i * 0.1, 0.16, 'triangle', 0.05));
          this.tell(['Os campos ficaram verdes!', `O agricultor agradece e dá-te ${WATER_REWARD} moedas.`]);
        }
      }
    }
    this.farmer.armR.rotation.x = -0.8 + Math.sin(this.t * 3) * 0.4; // hoeing

    // --- sheep graze and wander round the pasture
    for (const s of this.sheep) {
      const g = s.g;
      const dx = s.to.x - g.position.x;
      const dz = s.to.y - g.position.z;
      const dd = Math.hypot(dx, dz);
      if (dd < 0.3) {
        s.wait -= dt;
        s.legs.forEach((l) => (l.rotation.x = 0));
        if (s.wait <= 0) {
          s.wait = 2 + Math.random() * 4;
          const a = Math.random() * Math.PI * 2;
          const r = 2 + Math.random() * 6;
          const nx = PASTURE.x + Math.cos(a) * r;
          const nz = PASTURE.z + Math.sin(a) * r;
          if (isFree(nx, nz, 0.5, this.world.obstacles)) s.to.set(nx, nz);
        }
      } else {
        const v = 0.8 * dt;
        g.position.x += (dx / dd) * v;
        g.position.z += (dz / dd) * v;
        g.rotation.y = Math.atan2(dx, dz);
        s.legs.forEach((l, k) => (l.rotation.x = Math.sin(this.t * 8 + (k % 2) * Math.PI) * 0.4));
      }
    }

    // --- treasures bob and sparkle
    for (const tr of this.treasures) {
      if (this.hasArt(tr.id)) continue;
      tr.g.position.y = tr.y + 0.05 + Math.abs(Math.sin(this.t * 2)) * 0.08;
      tr.g.rotation.y += dt * 0.8;
      spinGlints(tr.glint, this.t);
    }
    // artefacts flying into her hands
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const f = this.flying[i];
      f.t += dt / 1.1;
      const to = p.clone().setY(p.y + 1.3);
      const u = Math.min(1, f.t);
      f.g.position.lerpVectors(f.from, to, u);
      f.g.position.y += Math.sin(u * Math.PI) * 2;
      f.g.rotation.y += dt * 8;
      if (u >= 1) {
        this.flying.splice(i, 1);
        f.done();
      }
    }
    // particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const q = this.particles[i];
      q.life += dt;
      q.v.y -= (q.up ? -0.5 : 4) * dt;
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
    return MESO_ARTEFACTS.map((a) => ({ icon: ART_ICON[a], have: this.hasArt(a) }));
  }

  debug(): Record<string, unknown> {
    const g = this.thief.group.position;
    return {
      snack: this.snack.debug(),
      ...this.machine.debug(),
      thief: { state: this.thiefState, x: +g.x.toFixed(1), z: +g.z.toFixed(1), chased: +this.chased.toFixed(1) },
      water: this.flag('meso:water') > 0,
      growth: +this.growth.toFixed(2),
      shelf: this.shelfN,
      riding: this.ride.active,
    };
  }

  dispose(): void {
    this.machine.dispose();
    this.snack.dispose();
    this.root.removeFromParent();
    this.puff.dispose();
    this.clayTex.dispose();
  }
}

function box(x: number, z: number, h: number, height?: number): Obstacle {
  return { minX: x - h, maxX: x + h, minZ: z - h, maxZ: z + h, ...(height !== undefined ? { height } : {}) };
}
