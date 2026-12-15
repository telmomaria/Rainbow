import * as THREE from 'three';
import { audioContext, tone } from './audio';
import { feel } from './bus';
import { glints, mat, rng, spinGlints } from './dino-models';
import type { GuideLook } from './dinoguide';
import { BLOCK, BOAT_LOOP, BUILD, CATGIRL, CATS, CHAMBER, CORRIDOR, DOCK, EGY_MACHINE, FISHER, MARKET, PYR, ROPE_END, SCRIBE, SPHINX, SPHINX_SCARAB, drawGlyph, sailBoat, type EgyptWorld } from './egypt';
import { EraMachine, type EraMachineOpts } from './eramachine';
import { EraSnack } from './erasnack';
import type { GameCtx } from './gamectx';
import { registerItem, registerWearable } from './items';
import type { SwingSeat } from './props';
import { addNoSpawnZone } from './spawn';
import { buildFolk, type Folk } from './venue';
import type { Interactable, Obstacle } from './world';

/**
 * What she does in Ancient Egypt, about 4500 years ago (Season 2, level 4 — docs/season2.md). Walk up / tap:
 *  - Treasures (2 in plain sight + 1 hard): the scarab between the Sphinx's paws, the papyrus on the scribe's mat, and
 *    the golden mask in the burial chamber of the Great Pyramid — its doorway is shut by a huge stone block: she helps
 *    the workers pull the rope, in time with the drum (tap the rope / Enter on the loud beat; too early or late and the
 *    block slides back a little). Five good pulls = the doorway opens (+3).
 *  - Scribe: tap the papyrus on his table = she writes her name in hieroglyphs inside a cartouche (+2, once).
 *  - The girl who lost her three cats: find each cat (walk up to it) and it runs home (+2 each).
 *  - Dock: a sailing boat goes round on the Nile (2 coins): crocodiles and hippos far off.
 *  - Market: bread (1) and figs (2) to eat; an amulet with the eye of Horus (3, she wears it).
 *  - The pyramid being built: workers drag a block up the ramp on a wooden sledge (scenery, tap = a fact).
 * The "bichos maus" are tomb robbers (monsters.ts look 'robber'). Guide: Nefer, an Egyptian girl (asks the questions).
 * Money: the normal coins. Progress: flags `egy:*` (Novo jogo clears them).
 */

export const EGY_ARTEFACTS = ['escaravelho', 'papiro', 'mascara'] as const;
type ArtId = (typeof EGY_ARTEFACTS)[number];
const ART_NAME: Record<ArtId, string> = { escaravelho: 'o escaravelho', papiro: 'o papiro', mascara: 'a máscara dourada' };
/** The golden mask's icon: a single black mask (Telmo 2026-12-12; 🎭 is theatre — it belongs to Greece). */
const MASK_ICON = '<svg class="icon-svg" viewBox="0 0 64 64" width="1em" height="1em" style="vertical-align:-0.12em"><path fill="#111" fill-rule="evenodd" d="M32 4C20 4 13 11 12 20L6 54c8 3 16 4 18 4h16c2 0 10-1 18-4L52 20C51 11 44 4 32 4ZM32 16c-6 0-10 4-10 11v8c0 7 4 12 10 12s10-5 10-12v-8c0-7-4-11-10-11Zm-3 31h6v11h-6z"/><path fill="#111" d="M23 27c0-6 4-10 9-10s9 4 9 10v8c0 6-4 11-9 11s-9-5-9-11z"/><path fill="#fff" d="M25 29h5v2h-5zm9 0h5v2h-5z"/></svg>';
const ART_ICON: Record<ArtId, string> = { escaravelho: '🪲', papiro: '📜', mascara: MASK_ICON };
const ART_FACT: Record<ArtId, string> = {
  escaravelho: 'O escaravelho era um amuleto da sorte no Egito.',
  papiro: 'O papiro era o papel dos egípcios. Fazia-se com uma planta do rio Nilo.',
  mascara: 'Os faraós eram enterrados com máscaras de ouro e muitos tesouros.',
};
const PULL_REWARD = 3;
const PULLS = 5;
const WRITE_REWARD = 2;
const CAT_REWARD = 2;
const BOAT_COST = 2;
const BREAD_COST = 1;
const FIGS_COST = 2;
const AMULET_COST = 3;
/** The pulling song: three soft drum beats and a loud one; the loud one is the moment to pull. */
const CYCLE = 3.2;
const BEATS = [0, 0.8, 1.6];
const BIG = 2.4;

export type MachineHooks = Pick<EraMachineOpts, 'energyFull' | 'hasNext' | 'setPlayerVisible' | 'onJump'>;

// ---------------------------------------------------------------- models
/** A scarab of blue stone with a golden rim (an amulet). */
function scarabModel(): THREE.Group {
  const g = new THREE.Group();
  const blue = mat(0x2f5fb3, { roughness: 0.3 });
  const gold = mat(0xf2c94c, { metalness: 0.6, roughness: 0.3 });
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), blue);
  shell.scale.set(0.8, 0.5, 1.1);
  shell.position.y = 0.05;
  g.add(shell);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.01, 5, 18), gold);
  rim.rotation.x = Math.PI / 2;
  rim.scale.set(0.95, 1.3, 1);
  rim.position.y = 0.04;
  g.add(rim);
  const line = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.01, 0.2), gold);
  line.position.y = 0.1;
  g.add(line);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), blue);
  head.scale.set(1.2, 0.6, 0.8);
  head.position.set(0, 0.04, 0.12);
  g.add(head);
  for (const s of [-1, 1])
    for (let k = -1; k <= 1; k++) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.08, 4), gold);
      leg.rotation.z = s * 1.2;
      leg.position.set(s * 0.09, 0.02, k * 0.05);
      g.add(leg);
    }
  return g;
}
/** A papyrus scroll: a roll and an open sheet with a few signs. */
function papyrusModel(): THREE.Group {
  const g = new THREE.Group();
  const paper = mat(0xe9d6a8);
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.26, 10), paper);
  roll.rotation.z = Math.PI / 2;
  roll.position.set(0, 0.035, -0.09);
  g.add(roll);
  const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.006, 0.18), paper);
  sheet.position.set(0, 0.005, 0.02);
  g.add(sheet);
  const ink = [0x2b2b2b, 0xb03a2e, 0x2f6fb3];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.004, 0.03), mat(ink[i % 3]));
    m.position.set(-0.08 + (i % 3) * 0.08, 0.01, -0.02 + Math.floor(i / 3) * 0.07);
    g.add(m);
  }
  return g;
}
/** A golden funeral mask with the blue-striped royal headcloth. Faces +Z. */
function maskModel(): THREE.Group {
  const g = new THREE.Group();
  const gold = mat(0xf2c94c, { metalness: 0.55, roughness: 0.28 });
  const blue = mat(0x1f4fa0, { roughness: 0.35 });
  // the headcloth: a wide band of gold and blue stripes falling to the shoulders
  const cloth = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 0.34, 4, 1, true), gold);
  cloth.rotation.y = Math.PI / 4;
  cloth.scale.set(1, 1, 0.6);
  cloth.position.set(0, 0.2, -0.03);
  g.add(cloth);
  for (let k = 0; k < 6; k++) {
    for (const s of [-1, 1]) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.03, 0.14), blue);
      stripe.position.set(s * (0.11 + k * 0.012), 0.33 - k * 0.05, -0.02);
      stripe.rotation.z = s * 0.25;
      g.add(stripe);
    }
  }
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), gold);
  face.scale.set(0.9, 1.15, 0.7);
  face.position.set(0, 0.22, 0.05);
  g.add(face);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), mat(0xf8f9fa));
    eye.scale.set(1.6, 0.8, 0.6);
    eye.position.set(s * 0.04, 0.25, 0.12);
    g.add(eye);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 4), mat(0x111111));
    pupil.position.set(s * 0.04, 0.25, 0.133);
    g.add(pupil);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.01, 0.01), blue);
    brow.position.set(s * 0.042, 0.28, 0.125);
    g.add(brow);
  }
  const beard = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.1, 6), blue);
  beard.position.set(0, 0.08, 0.08);
  g.add(beard);
  // the broad collar
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.04, 16, 1, false, -Math.PI / 2, Math.PI), blue);
  collar.position.set(0, 0.04, 0);
  g.add(collar);
  return g;
}
function breadModel(): THREE.Group {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.18, 10), mat(0xd9a45b));
  b.position.y = 0.09;
  g.add(b);
  return g;
}
function figsModel(): THREE.Group {
  const g = new THREE.Group();
  const m = mat(0x6b2f5c, { roughness: 0.5 });
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), m);
    f.scale.set(1, 1.2, 1);
    f.position.set((i % 2) * 0.08 - 0.04, 0.05 + Math.floor(i / 2) * 0.05, (i % 3) * 0.03);
    g.add(f);
  }
  return g;
}
/** An amulet with the eye of Horus on a cord (worn round her neck). */
function amuletModel(): THREE.Group {
  const g = new THREE.Group();
  const cord = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.01, 6, 24), mat(0x6b4f35));
  cord.rotation.x = Math.PI / 2;
  cord.position.y = -0.06;
  g.add(cord);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.015, 14), mat(0xf2c94c, { metalness: 0.5, roughness: 0.3 }));
  plate.rotation.x = Math.PI / 2;
  plate.position.set(0, -0.15, -0.2);
  g.add(plate);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), mat(0x2f5fb3));
  eye.scale.set(1.5, 0.7, 0.4);
  eye.position.set(0, -0.15, -0.21);
  g.add(eye);
  return g;
}
registerItem('pao-egito', { name: 'pão', icon: '🍞', build: breadModel, edible: true });
registerItem('figos', { name: 'figos', icon: '🟣', build: figsModel, edible: true });
registerWearable('era-amuleto', { name: 'amuleto do olho de Hórus', slot: 'neck', build: amuletModel });
registerItem('art-escaravelho', { name: 'escaravelho', icon: '🪲', build: scarabModel, edible: false });
registerItem('art-papiro', { name: 'papiro', icon: '📜', build: papyrusModel, edible: false });
/** 'art-pedra' / 'art-mascara' exist in two ages (Cavernas + Vikings, Egito + Grécia) and the item registry keeps only the
 *  last one: each age registers its own again when it starts (constructor), so the bag shows the right one. */
const registerSharedArt = (): void => registerItem('art-mascara', { name: 'máscara dourada', icon: MASK_ICON, build: maskModel, edible: false });
registerSharedArt();

/** A cat of Egypt (sandy, with dark stripes), sitting. Faces +Z. */
function catModel(color = 0xc9a46b): { root: THREE.Group; tail: THREE.Mesh } {
  const root = new THREE.Group();
  const fur = mat(color);
  const dark = mat(0x5c4630);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.17, 9, 7), fur);
  body.scale.set(0.8, 1.15, 1);
  body.position.y = 0.2;
  root.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 9, 7), fur);
  head.position.set(0, 0.42, 0.06);
  root.add(head);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.09, 4), fur);
    ear.position.set(s * 0.06, 0.52, 0.05);
    root.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 4), mat(0x2b8a3e));
    eye.position.set(s * 0.04, 0.44, 0.16);
    root.add(eye);
  }
  for (let k = 0; k < 3; k++) {
    const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.012, 4, 12, Math.PI), dark);
    stripe.rotation.y = Math.PI / 2;
    stripe.position.set(0, 0.16 + k * 0.08, -0.02);
    root.add(stripe);
  }
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.32, 5), fur);
  tail.geometry.translate(0, 0.16, 0);
  tail.position.set(0, 0.06, -0.16);
  tail.rotation.x = -1.2;
  root.add(tail);
  return { root, tail };
}

/**
 * An Ancient Egyptian (tomb paintings, ~2500 BC): the men in a white linen kilt with a belt, bare chest, short black
 * wig; the women in a long white sheath dress; both with a broad collar of coloured beads. Faces −Z.
 */
export function egyptian(o: { skin: number; hair: number; woman?: boolean; bald?: boolean; cloth?: number; collar?: boolean; scale?: number }): Folk {
  const cloth = o.cloth ?? 0xf5efe0;
  const f = buildFolk({ shirt: o.woman ? cloth : o.skin, pants: o.skin, skin: o.skin, hair: o.bald ? o.skin : o.hair, longHair: o.woman, bare: true });
  const linen = mat(cloth);
  if (o.woman) {
    const dress = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 1.25, 14), linen);
    dress.position.y = 0.76;
    dress.castShadow = true;
    f.body.add(dress);
  } else {
    const kilt = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.42, 0.48, 14), linen);
    kilt.position.y = 0.78;
    kilt.castShadow = true;
    f.body.add(kilt);
    const fold = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.4, 0.04), mat(new THREE.Color(cloth).multiplyScalar(0.9).getHex()));
    fold.position.set(0.05, 0.76, -0.4);
    fold.rotation.z = 0.25;
    f.body.add(fold);
  }
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(o.woman ? 0.31 : 0.34, o.woman ? 0.31 : 0.34, 0.06, 14), mat(o.woman ? 0xc9a46b : 0xe8a33d));
  belt.position.y = 1.02;
  f.body.add(belt);
  if (o.collar !== false) {
    // the broad collar: rings of blue, gold and red beads
    [[0.33, 0x2f6fb3], [0.27, 0xf2c94c], [0.21, 0xb03a2e]].forEach(([r, c]) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 5, 18), mat(c));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 1.5;
      f.body.add(ring);
    });
  }
  if (o.scale) f.group.scale.setScalar(o.scale);
  return f;
}

/** Nefer, the Egyptian girl who guides her (eraguide: follows her, hints, asks the age's questions). Faces +Z. */
export const NEFER: GuideLook = {
  name: 'Nefer',
  city: 'Egito',
  intro: ['Olá! Eu sou a Nefer!', 'Vivo aqui, ao pé do rio Nilo. Anda ver as pirâmides!'],
  pitch: 1.4,
  build: () => {
    const f = egyptian({ skin: 0xb07a52, hair: 0x111111, woman: true });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.025, 5, 18), mat(0xf2c94c));
    band.rotation.x = Math.PI / 2 - 0.2;
    band.position.y = 0.16;
    f.head.add(band);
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
// (Telmo 2026-12-12: "não se ouve o tambor": the old 70–95 Hz thumps were below what tablet/laptop speakers play)
const drumSoft = () => {
  tone(160, 0, 0.22, 'sine', 0.22);
  tone(320, 0, 0.07, 'triangle', 0.07);
  noise(0.1, 900, 0.16, 1.2);
};
const drumBig = () => {
  tone(120, 0, 0.5, 'sine', 0.34);
  tone(240, 0, 0.22, 'triangle', 0.16);
  noise(0.28, 650, 0.32, 0.9);
  noise(0.07, 2600, 0.12, 1.5);
};
const meow = () => {
  tone(700, 0, 0.12, 'triangle', 0.04);
  tone(900, 0.1, 0.18, 'triangle', 0.035);
  tone(600, 0.26, 0.15, 'triangle', 0.03);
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

/** Her name in hieroglyphs on papyrus: a cartouche (the oval kings' names were written in) filled sign by sign. */
const PAP_W = 512;
const PAP_H = 256;
function drawPapyrus(g: CanvasRenderingContext2D, k: number): void {
  g.fillStyle = '#ead9ad';
  g.fillRect(0, 0, PAP_W, PAP_H);
  const r = rng(8);
  // the papyrus fibres: a grid of faint strips
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(150,120,70,${0.06 + r() * 0.06})`;
    g.fillRect(0, r() * PAP_H, PAP_W, 2 + r() * 3);
    g.fillRect(r() * PAP_W, 0, 2 + r() * 3, PAP_H);
  }
  if (k <= 0) return;
  // the cartouche
  g.strokeStyle = '#2b2b2b';
  g.lineWidth = 5;
  g.beginPath();
  g.ellipse(PAP_W / 2, PAP_H / 2, 200, 70, 0, 0, Math.PI * 2);
  g.stroke();
  g.fillRect(PAP_W / 2 + 196, PAP_H / 2 - 40, 6, 80);
  const signs = [1, 4, 3, 2, 0, 5];
  const shown = Math.floor(k * signs.length + 0.001);
  for (let s = 0; s < shown; s++) drawGlyph(g, PAP_W / 2 - 150 + s * 60, PAP_H / 2, signs[s], 1.4);
}

/** The sailing boat's round on the Nile (a SwingSeat: main.ts seats her, follows pose(), lets her off when done()). */
class BoatRide implements SwingSeat {
  active = false;
  private lap = 0;
  constructor(private readonly owner: EgyptPlay) {}
  take(): number {
    this.active = true;
    this.lap = 0;
    this.owner.rideStart();
    return 0;
  }
  pose(): { pos: THREE.Vector3; heading: number; tilt: number } {
    return this.owner.boatSeat();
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
    return new THREE.Vector3(DOCK.x, 0.3, DOCK.z1 - 1.2);
  }
}

/** Where she holds the rope: beside it (never through her), behind the last worker, facing the pyramid. */
const GRAB = { x: ROPE_END.x - 0.2, z: PYR.z - 0.6 } as const;
class RopeSpot implements SwingSeat {
  active = false;
  constructor(private readonly owner: EgyptPlay) {}
  take(): number {
    this.active = true;
    this.owner.ropeJoin();
    return 0;
  }
  pose(): { pos: THREE.Vector3; heading: number; tilt: number; stand: boolean } {
    return { pos: new THREE.Vector3(GRAB.x + this.owner.ropeLean() * 0.25, 0, GRAB.z), heading: Math.PI / 2, tilt: 0, stand: true };
  }
  tap(): void {
    this.owner.pullTap();
  }
  done(): boolean {
    return !this.owner.ropeOpen();
  }
  leave(): void {
    this.active = false;
    this.owner.ropeLeave();
  }
  getOff(): THREE.Vector3 {
    return new THREE.Vector3(GRAB.x + 1.9, 0, GRAB.z - 0.9);
  }
}

export class EgyptPlay {
  readonly things: Interactable[] = [];
  private snack!: EraSnack;
  readonly machine: EraMachine;
  private readonly root = new THREE.Group();
  private readonly puff = puffTexture();
  private readonly particles: { s: THREE.Sprite; v: THREE.Vector3; life: number; max: number }[] = [];
  private t = 0;
  private born = 0;
  private readonly flying: { g: THREE.Object3D; from: THREE.Vector3; t: number; done: () => void }[] = [];
  private readonly treasures: { g: THREE.Group; glint: THREE.Group; id: ArtId; y: number }[] = [];

  // people
  private readonly scribe: Folk;
  private readonly overseer: Folk;
  private readonly crew: Folk[] = [];
  private readonly siteCrew: Folk[] = [];
  private readonly sellers: Folk[] = [];
  private readonly catGirl: Folk;
  private readonly fisher: Folk;
  private readonly priest: Folk;
  // the block in the doorway and the pull
  private readonly block = new THREE.Group();
  private readonly blockBox: Obstacle = { minX: 0, maxX: 0, minZ: 0, maxZ: 0 };
  private readonly rope: THREE.Mesh;
  private pulling = false;
  private pullT = 0;
  private pulls = 0;
  private hitThisCycle = false;
  private missToldAt = -99;
  private ropeToldAt = -99;
  private blockX: number = BLOCK.x;
  private blockZ: number = BLOCK.z;
  private aside = -1;
  private lean = 0;
  private armsUp = 0;
  private inside = false;
  // scribe
  private readonly papCanvas: HTMLCanvasElement;
  private readonly papTex: THREE.CanvasTexture;
  private writing = -1;
  // cats
  private readonly cats: { root: THREE.Group; tail: THREE.Mesh; i: number; run: number; from: THREE.Vector3 }[] = [];
  // the boat
  private readonly boat = sailBoat();
  private boatAngle = Math.PI;
  readonly ride = new BoatRide(this);
  private readonly ropeSpot = new RopeSpot(this);
  private posedArms: THREE.Object3D[] | null = null;
  private armRest: THREE.Euler[] = [];
  // the sledge on the ramp
  private readonly sledge = new THREE.Group();
  private readonly sledgeBlock: THREE.Mesh;
  private siteT = 0;

  constructor(
    scene: THREE.Scene,
    world: EgyptWorld,
    private readonly ctx: GameCtx,
    hooks: MachineHooks,
  ) {
    registerSharedArt();
    scene.add(this.root);
    const obstacles = world.obstacles;
    // a treasure counted as found but missing from her bag goes back into it (see mesoplay.ts; after the start)
    setTimeout(() => {
      for (const a of EGY_ARTEFACTS) {
        if (this.hasArt(a) && ctx.bagCount(`art-${a}`) === 0) {
          ctx.give(`art-${a}`);
          ctx.stowCarried();
        }
      }
    }, 0);
    this.machine = new EraMachine(scene, obstacles, ctx, {
      at: EGY_MACHINE,
      prefix: 'egy',
      arts: EGY_ARTEFACTS.map((id) => ({ id, name: ART_NAME[id] })),
      coinWord: 'moedas',
      ...hooks,
    });
    this.things.push(...this.machine.things);

    // --- the block in the pyramid's doorway, the rope, the workers and the overseer with his drum
    this.overseer = egyptian({ skin: 0x9c6a44, hair: 0x111111, cloth: 0xf5efe0 });
    this.rope = this.buildPull(obstacles);
    // --- the scribe and the papyrus
    this.scribe = egyptian({ skin: 0xb07a52, hair: 0x111111, bald: true });
    this.papCanvas = document.createElement('canvas');
    this.papCanvas.width = PAP_W;
    this.papCanvas.height = PAP_H;
    this.papTex = new THREE.CanvasTexture(this.papCanvas);
    this.papTex.colorSpace = THREE.SRGBColorSpace;
    drawPapyrus(this.papCanvas.getContext('2d')!, this.flag('egy:write') ? 1 : 0);
    this.papTex.needsUpdate = true;
    this.buildScribe(obstacles);
    // --- market
    this.buildMarket(obstacles);
    // --- the girl and her cats
    this.catGirl = egyptian({ skin: 0xc68b5e, hair: 0x111111, woman: true, scale: 0.6 });
    this.buildCats(obstacles);
    // --- the dock and the boat
    this.buildBoat(obstacles);
    // --- the fisherman and the priest
    this.fisher = egyptian({ skin: 0x9c6a44, hair: 0x111111, collar: false });
    this.priest = egyptian({ skin: 0xb07a52, hair: 0x111111, bald: true, cloth: 0xffffff });
    this.buildFisherPriest(obstacles);
    // --- the pyramid being built: a sledge with a block and its crew going up the ramp
    this.sledgeBlock = this.buildSite();
    // --- the Sphinx (tap = a fact) and the scarab between its paws
    this.buildSphinxTap();
    this.placeTreasure('escaravelho', scarabModel(), 3.6, SPHINX_SCARAB.x, SPHINX_SCARAB.z, SPHINX_SCARAB.y);
    // --- the burial chamber: the sarcophagus and the golden mask on a stand
    this.buildChamber(obstacles);
    this.placeTreasure('mascara', maskModel(), 2.4, CHAMBER.x1 - 3.2, PYR.z, 0.95);
    // free food near where she arrives (erasnack.ts): her energy, now that the time machine is hidden away
    this.snack = new EraSnack(scene, obstacles, ctx, {
      kind: 'fish-fire',
      toward: MARKET,
      energyFull: hooks.energyFull,
      tell: (l) => this.tell(l),
      ate: ['Peixe do Nilo assado e figos! Que bom! Energia cheia!'],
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
    return this.flag(`egy:art:${a}`) > 0;
  }
  ready(): boolean {
    return this.machine.ready();
  }
  compassTarget(): THREE.Vector3 | null {
    return this.machine.compassTarget();
  }
  private place(f: Folk, x: number, z: number, rotY: number, obstacles: Obstacle[], r = 0.8): void {
    f.group.position.set(x, 0, z);
    f.group.rotation.y = rotY;
    this.root.add(f.group);
    obstacles.push(box(x, z, r));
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
  private sit(f: Folk, x: number, z: number, rotY: number, obstacles: Obstacle[]): void {
    f.group.position.set(x, -0.55, z);
    f.group.rotation.y = rotY;
    f.legL.rotation.x = f.legR.rotation.x = -1.3;
    f.legL.position.z = f.legR.position.z = -0.3;
    f.legL.position.y = f.legR.position.y = 0.62;
    this.root.add(f.group);
    obstacles.push(box(x, z, 0.8));
  }
  private burst(at: THREE.Vector3, n: number, color: number, speed = 2, size = 0.4): void {
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.puff, color, transparent: true, depthWrite: false }));
      s.position.copy(at);
      s.scale.setScalar(size);
      this.root.add(s);
      const a = Math.random() * Math.PI * 2;
      this.particles.push({ s, v: new THREE.Vector3(Math.cos(a) * speed * Math.random(), speed * (0.5 + Math.random()), Math.sin(a) * speed * Math.random()), life: 0, max: 0.7 + Math.random() * 0.6 });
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
  /** An artefact flies into her hands: bag + flag + fanfare + how many are left. */
  private award(a: ArtId, obj: THREE.Object3D, before: string[] = []): void {
    if (this.hasArt(a)) return;
    this.ctx.setFlag(`egy:art:${a}`, 1);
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
        const n = EGY_ARTEFACTS.filter((x) => this.hasArt(x)).length;
        const left = EGY_ARTEFACTS.length - n;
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
        glint.removeFromParent();
        this.award(id, g);
      },
    });
    return g;
  }

  // ------------------------------------------------------------------ the block and the pull (the hard treasure)
  private buildPull(obstacles: Obstacle[]): THREE.Mesh {
    // the block: a huge pale stone on a wooden sledge
    const stone = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.6, 2.0), mat(0xe2cf9f));
    stone.position.y = 1.45;
    stone.castShadow = true;
    this.block.add(stone);
    for (const s of [-1, 1]) {
      const runner = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.15, 0.2), mat(0x8a6a44));
      runner.position.set(0, 0.08, s * 0.75);
      this.block.add(runner);
    }
    this.root.add(this.block);
    obstacles.push(this.blockBox);
    if (this.flag('egy:block')) {
      this.blockX = BLOCK.outX;
      this.blockZ = BLOCK.asideZ;
      this.pulls = PULLS;
    }
    this.placeBlock();
    // the rope from the block to where she grabs it
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 6), mat(0xc9a26b));
    rope.rotation.z = Math.PI / 2;
    this.root.add(rope);
    // the crew: four on the rope, facing the pyramid, leaning back
    for (let i = 0; i < 4; i++) {
      const w = egyptian({ skin: [0x9c6a44, 0xb07a52, 0x8a5a3a, 0xa8714a][i], hair: 0x111111, collar: false });
      const x = -13.2 + i * 1.8;
      const z = PYR.z + (i % 2 ? 0.55 : -0.55);
      this.place(w, x, z, EgyptPlay.face(x, z, PYR.x, z), obstacles, 0.45);
      w.armL.rotation.x = w.armR.rotation.x = 1.3; // holding the rope in front (positive = forward)
      w.armL.rotation.z = (i % 2 ? -1 : 1) * 0.25; // hands towards the rope at their side
      w.armR.rotation.z = (i % 2 ? -1 : 1) * 0.25;
      this.crew.push(w);
    }
    // the overseer with his drum, to one side
    const ox = -10.5;
    const oz = PYR.z - 4.2;
    this.place(this.overseer, ox, oz, EgyptPlay.face(ox, oz, ox, PYR.z), obstacles);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.3, 0.6, 14), mat(0x8a5a34));
    drum.position.set(ox, 0.3, oz + 0.8);
    this.root.add(drum);
    const skin = new THREE.Mesh(new THREE.CircleGeometry(0.35, 14), mat(0xe9d3b0));
    skin.rotation.x = -Math.PI / 2;
    skin.position.set(ox, 0.61, oz + 0.8);
    this.root.add(skin);
    obstacles.push(box(ox, oz + 0.8, 0.4, 0.7));
    addNoSpawnZone({ minX: BLOCK.x - 2, maxX: ROPE_END.x + 2, minZ: PYR.z - 7, maxZ: PYR.z + 3 });
    this.things.push(
      {
        // walking up to the end of the rope (or tapping it) = she takes it, beside the workers (Telmo 2026-12-12)
        object: rope,
        position: new THREE.Vector3(GRAB.x, 0, GRAB.z),
        radius: 1.4,
        seat: this.ropeSpot,
        interact: () => !this.flag('egy:block'),
      },
      this.personTap(this.overseer, () =>
        this.flag('egy:block')
          ? ['Obrigado pela ajuda!', 'Sem ti o bloco ainda lá estava!']
          : ['O bloco tapa a porta da pirâmide.', 'Pega na corda e puxa quando o tambor bater com força!'],
      ),
    );
    return rope;
  }
  private placeBlock(): void {
    this.block.position.set(this.blockX, 0, this.blockZ);
    this.blockBox.minX = this.blockX - 0.95;
    this.blockBox.maxX = this.blockX + 0.95;
    this.blockBox.minZ = this.blockZ - 1.05;
    this.blockBox.maxZ = this.blockZ + 1.05;
  }
  /**
   * Inside the pyramid: the box the camera must stay in (the chamber, or the corridor — which may reach out of the
   * doorway behind her), so it looks from under the ceiling instead of over a roofless box. Null outside.
   */
  cameraBox(): { minX: number; maxX: number; minZ: number; maxZ: number; maxY: number } | null {
    const p = this.ctx.player;
    if (!this.inside) return null;
    const m = 0.3;
    // the doorway (no ceiling yet: the face slopes over it): the normal camera, outside
    const inX = CORRIDOR.x0 - CORRIDOR.h * (PYR.half / PYR.h);
    if (p.x > inX - 0.6) return null;
    if (p.x < CHAMBER.x1)
      return { minX: CHAMBER.x0 + m, maxX: CHAMBER.x1 - m, minZ: CHAMBER.z0 + m, maxZ: CHAMBER.z1 - m, maxY: CHAMBER.h - 0.35 };
    return { minX: CHAMBER.x0 + m, maxX: inX - 0.2, minZ: PYR.z - CORRIDOR.half + 0.25, maxZ: PYR.z + CORRIDOR.half - 0.25, maxY: CORRIDOR.h - 0.3 };
  }
  /** She took the rope (RopeSpot.take). */
  ropeJoin(): void {
    this.pulling = true;
    this.hitThisCycle = false;
    this.ctx.stopWalking?.();
    // taking the rope right on the BUM (a click on the rope as the crew heave — Telmo 2026-12-13) already counts
    if (this.inPullWindow()) this.pullTap();
    if (this.t - this.ropeToldAt > 40) {
      this.ropeToldAt = this.t;
      this.tell(['Vamos puxar todos juntos!', 'Ouve o tambor: bum, bum, bum… BUM!', 'No BUM forte, toca no ecrã para puxar!']);
    }
  }
  ropeLeave(): void {
    this.pulling = false;
    this.restoreArms();
  }
  ropeLean(): number {
    return this.lean;
  }
  /** False once the block is out: she lets go by herself. */
  ropeOpen(): boolean {
    return !this.flag('egy:block');
  }
  /** Her guide keeps quiet (no questions, no hints) while she is at the rope (Telmo 2026-12-12). */
  busy(): boolean {
    return !this.flag('egy:block') && (this.pulling || this.near(GRAB.x - 2, PYR.z, 7));
  }
  private restoreArms(): void {
    this.posedArms?.forEach((a, i) => this.armRest[i] && a.rotation.copy(this.armRest[i]));
    this.posedArms = null;
  }
  /** Her arms forward on the rope while she holds it (after main's player.update). */
  private poseArms(): void {
    const arms = this.ctx.herArms?.() ?? [];
    if (!arms.length) return;
    if (this.posedArms && this.posedArms[0] !== arms[0]) this.posedArms = null;
    if (!this.posedArms) {
      this.posedArms = arms.slice();
      this.armRest = arms.map((a) => a.rotation.clone());
    }
    arms.forEach((a, i) => a.rotation.set(1.25 - this.lean * 0.25, 0, i === 0 ? -0.35 : 0.1)); // left hand reaches to the rope
  }
  /** The loud beat's window: from a little before the BUM until just before the next soft beat (forgiving: children
   *  react to the crew heaving, and small speakers lag — Telmo 2026-12-13: "clico na 4.ª batida e a pedra não mexe"). */
  private inPullWindow(): boolean {
    const ph = this.pullT % CYCLE;
    return ph > BIG - 0.35 && ph < BIG + 0.75;
  }
  pullTap(): void {
    if (this.flag('egy:block')) return;
    const good = this.inPullWindow();
    if (good && this.hitThisCycle) return; // a second tap on the same BUM: no harm done
    if (good) {
      this.hitThisCycle = true;
      this.pulls++;
      this.lean = 1;
      noise(0.7, 260, 0.12); // the stone scraping
      [392, 523].forEach((f, i) => tone(f, i * 0.08, 0.12, 'square', 0.03)); // "hô-hô!"
      feel('play');
      if (this.pulls >= PULLS) this.blockOut();
      else if (this.pulls === 1) this.tell(['Isso! O bloco mexeu-se!']);
      else if (this.pulls === PULLS - 1) this.tell(['Só mais uma vez!']);
      return;
    }
    // too early or too late: the block slides back a little
    nope();
    if (this.pulls > 0) this.pulls--;
    if (this.t - this.missToldAt > 7) {
      this.missToldAt = this.t;
      this.tell([this.pulls > 0 ? 'Ai! O bloco escorregou para trás.' : 'Ainda não!', 'Espera pelo BUM forte do tambor.']);
    }
  }
  private blockOut(): void {
    this.aside = 0;
    this.ctx.setFlag('egy:block', 1);
    this.ctx.addCoins(PULL_REWARD);
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.1, 0.18, 'triangle', 0.05));
    this.tell(['Conseguimos!', 'A porta da pirâmide está aberta!', `Os trabalhadores dão-te ${PULL_REWARD} moedas.`, 'Entra no corredor!']);
  }

  // ------------------------------------------------------------------ the chamber
  private buildChamber(obstacles: Obstacle[]): void {
    const cz = PYR.z;
    const sx = CHAMBER.x0 + 2.2;
    // the stone coffin (sarcophagus) with a painted lid
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.0, 1.2), mat(0x9c8a74));
    base.position.set(sx, 0.5, cz);
    base.castShadow = true;
    this.root.add(base);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 1.2), mat(0x2f6fb3));
    lid.position.set(sx, 1.09, cz);
    this.root.add(lid);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.05, 0.3), mat(0xf2c94c));
    stripe.position.set(sx, 1.19, cz);
    this.root.add(stripe);
    obstacles.push({ minX: sx - 1.4, maxX: sx + 1.4, minZ: cz - 0.7, maxZ: cz + 0.7 });
    // the stand the mask rests on, and jars and a little gilded chest around the walls
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 0.9, 10), mat(0xcbb184));
    stand.position.set(CHAMBER.x1 - 3.2, 0.45, cz);
    this.root.add(stand);
    obstacles.push(box(CHAMBER.x1 - 3.2, cz, 0.45, 0.9));
    for (const [x, z] of [[CHAMBER.x0 + 0.6, CHAMBER.z0 + 0.7], [CHAMBER.x0 + 1.4, CHAMBER.z0 + 0.6], [CHAMBER.x0 + 0.6, CHAMBER.z1 - 0.7]] as const) {
      const jar = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), mat(0xb5651d));
      jar.scale.set(1, 1.5, 1);
      jar.position.set(x, 0.42, z);
      this.root.add(jar);
    }
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.6), mat(0xf2c94c, { metalness: 0.5, roughness: 0.35 }));
    chest.position.set(CHAMBER.x0 + 2.2, 0.3, CHAMBER.z1 - 0.6);
    this.root.add(chest);
  }

  // ------------------------------------------------------------------ scribe
  private buildScribe(obstacles: Obstacle[]): void {
    const S = SCRIBE;
    const wood = mat(0x8a6a44);
    // a linen awning on four posts
    for (const [dx, dz] of [[-3, -2.5], [3, -2.5], [-3, 2.5], [3, 2.5]]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.6, 6), wood);
      post.position.set(S.x + dx, 1.3, S.z + dz);
      this.root.add(post);
      obstacles.push(box(S.x + dx, S.z + dz, 0.15));
    }
    const awning = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.06, 5.4), mat(0xf5efe0));
    awning.position.set(S.x, 2.62, S.z);
    awning.castShadow = true;
    this.root.add(awning);
    // a reed mat; the scribe sits cross-legged by his low table
    const mat0 = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.03, 3), mat(0xc9b26b));
    mat0.position.set(S.x, 0.015, S.z);
    this.root.add(mat0);
    this.sit(this.scribe, S.x - 1.6, S.z, EgyptPlay.face(S.x - 1.6, S.z, S.x + 2, S.z), obstacles);
    const table = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.55, 1.4), wood);
    table.position.set(S.x + 0.3, 0.27, S.z);
    this.root.add(table);
    obstacles.push(box(S.x + 0.3, S.z, 0.6, 0.6));
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.65), new THREE.MeshStandardMaterial({ map: this.papTex, roughness: 0.95 }));
    sheet.rotation.x = -Math.PI / 2;
    sheet.rotation.z = Math.PI / 2; // read from the +X side (where she stands)
    sheet.position.set(S.x + 0.3, 0.56, S.z);
    this.root.add(sheet);
    // the ink palette and a reed pen
    const palette = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.35), mat(0xd9c08f));
    palette.position.set(S.x - 0.05, 0.57, S.z + 0.55);
    this.root.add(palette);
    for (const [c, dz] of [[0x111111, -0.08], [0xb03a2e, 0.08]] as const) {
      const ink = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.01, 8), mat(c));
      ink.position.set(S.x - 0.05, 0.59, S.z + 0.55 + dz);
      this.root.add(ink);
    }
    addNoSpawnZone({ minX: S.x - 4, maxX: S.x + 4, minZ: S.z - 3.5, maxZ: S.z + 3.5 });
    this.things.push(
      {
        object: sheet,
        position: new THREE.Vector3(S.x + 1.6, 0, S.z),
        radius: 1.8,
        interact: () => this.write(),
      },
      this.personTap(this.scribe, () => ['Sou o escriba. Escrevo com tinta, num papel chamado papiro.', 'Escreve tu também o teu nome, aqui na mesa!']),
    );
    // the papyrus treasure lies on the mat beside the table
    this.placeTreasure('papiro', papyrusModel(), 2.8, S.x + 1.4, S.z - 1.5, 0.05);
  }
  private write(): void {
    if (this.writing >= 0) return;
    this.writing = 0;
    noise(2.6, 3200, 0.03, 3); // the reed pen on the papyrus
    if (!this.flag('egy:write')) {
      this.ctx.setFlag('egy:write', 1);
      this.tell(['Estás a escrever em hieróglifos!', 'O nome dos reis escrevia-se dentro de um oval, assim.']);
      setTimeout(() => {
        this.ctx.addCoins(WRITE_REWARD);
        tone(784, 0, 0.1, 'triangle', 0.05);
        tone(988, 0.1, 0.14, 'triangle', 0.05);
        this.tell([`Escreveste o teu nome! Ganhaste ${WRITE_REWARD} moedas.`]);
      }, 2700);
    } else this.tell(['Mais um nome em hieróglifos!']);
  }

  // ------------------------------------------------------------------ market
  private buildMarket(obstacles: Obstacle[]): void {
    const M = MARKET;
    const stalls: { dx: number; dz: number; awning: number; goods: 'bread' | 'figs' | 'amulet' | 'jars' }[] = [
      { dx: -6, dz: -3.5, awning: 0x2f6fb3, goods: 'bread' },
      { dx: -6, dz: 3.5, awning: 0xb03a2e, goods: 'figs' },
      { dx: 6, dz: -3.5, awning: 0xe8a33d, goods: 'amulet' },
      { dx: 6, dz: 3.5, awning: 0x2b8a3e, goods: 'jars' },
    ];
    const wood = mat(0x8a6a44);
    for (const st of stalls) {
      const x = M.x + st.dx;
      const z = M.z + st.dz;
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      const counter = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 1.0), mat(0xd9c08f));
      counter.position.y = 0.45;
      g.add(counter);
      for (const [px, pz] of [[-1.2, -0.5], [1.2, -0.5], [-1.2, 1.3], [1.2, 1.3]]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 5), wood);
        post.position.set(px, 1.2, pz);
        g.add(post);
      }
      const roof = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.06, 2.0), mat(st.awning));
      roof.position.set(0, 2.4, 0.4);
      g.add(roof);
      if (st.goods === 'bread') {
        for (let k = 0; k < 5; k++) {
          const b = breadModel();
          b.scale.setScalar(1.5);
          b.position.set(-0.8 + k * 0.4, 0.9, (k % 2) * 0.15);
          g.add(b);
        }
      } else if (st.goods === 'figs') {
        for (let k = 0; k < 3; k++) {
          const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.2, 0.18, 10), mat(0xc9b26b));
          basket.position.set(-0.7 + k * 0.7, 0.99, 0);
          g.add(basket);
          const f = figsModel();
          f.scale.setScalar(1.6);
          f.position.set(-0.7 + k * 0.7, 1.05, 0);
          g.add(f);
        }
      } else if (st.goods === 'amulet') {
        for (let k = 0; k < 4; k++) {
          const a = scarabModel();
          a.scale.setScalar(1.4);
          a.position.set(-0.8 + k * 0.5, 0.92, 0);
          g.add(a);
        }
      } else {
        for (let k = 0; k < 4; k++) {
          const j = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), mat(0xb5651d));
          j.scale.set(1, 1.5, 1);
          j.position.set(-0.8 + k * 0.55, 1.2, 0);
          g.add(j);
        }
      }
      g.rotation.y = st.dx < 0 ? -Math.PI / 2 : Math.PI / 2;
      this.root.add(g);
      obstacles.push({ minX: x - 1.1, maxX: x + 1.1, minZ: z - 1.4, maxZ: z + 1.4, height: 1.0 });
      const n = this.sellers.length;
      const seller = egyptian({ skin: [0xb07a52, 0xc68b5e, 0x9c6a44, 0xa8714a][n], hair: 0x111111, woman: n % 2 === 1 });
      const behind = st.dx < 0 ? -1 : 1;
      seller.group.position.set(x + behind * 1.1, 0, z);
      seller.group.rotation.y = EgyptPlay.face(x + behind * 1.1, z, M.x, z);
      this.root.add(seller.group);
      obstacles.push(box(x + behind * 1.1, z, 0.6));
      this.sellers.push(seller);
      if (st.goods === 'jars') continue;
      const cost = st.goods === 'bread' ? BREAD_COST : st.goods === 'figs' ? FIGS_COST : AMULET_COST;
      this.things.push({
        object: g,
        position: new THREE.Vector3(x - behind * 1.2, 0, z),
        radius: 1.8,
        requiresClick: true,
        interact: () => {
          if (st.goods === 'amulet' && this.ctx.worn().neck === 'era-amuleto') {
            this.tell(['Já tens o amuleto do olho de Hórus!']);
            return false;
          }
          if (this.ctx.coins() < cost) {
            nope();
            this.shakeHead(seller);
            const what = st.goods === 'bread' ? 'O pão custa uma moeda.' : st.goods === 'figs' ? 'Os figos custam duas moedas.' : 'O amuleto custa três moedas.';
            this.tell([what]);
            return false;
          }
          this.ctx.addCoins(-cost);
          feel('shop');
          this.wave(seller);
          [659, 784].forEach((f, i) => tone(f, i * 0.09, 0.12, 'triangle', 0.05));
          if (st.goods === 'amulet') {
            this.ctx.wear('neck', 'era-amuleto');
            this.tell(['Um amuleto com o olho de Hórus!', 'Os egípcios achavam que dava sorte e protegia.']);
          } else {
            this.ctx.give(st.goods === 'bread' ? 'pao-egito' : 'figos');
            this.tell([st.goods === 'bread' ? 'Pão! Toca nele para comer.' : 'Figos doces! Toca neles para comer.']);
          }
          return true;
        },
      });
    }
    addNoSpawnZone({ minX: M.x - 8, maxX: M.x + 8, minZ: M.z - 6, maxZ: M.z + 6 });
  }

  // ------------------------------------------------------------------ the girl and her lost cats
  private buildCats(obstacles: Obstacle[]): void {
    const G = CATGIRL;
    this.place(this.catGirl, G.x, G.z, EgyptPlay.face(G.x, G.z, G.x, G.z - 5), obstacles, 0.5);
    this.things.push(
      this.personTap(this.catGirl, () => {
        const found = CATS.filter((_, i) => this.flag(`egy:cat:${i}`)).length;
        if (found >= CATS.length) return ['Os meus gatos estão todos em casa! Obrigada!'];
        return [`Perdi os meus gatos! Já encontraste ${found === 0 ? 'nenhum' : found === 1 ? 'um' : 'dois'}.`, 'Procura-os pela cidade!'];
      }, 2),
    );
    CATS.forEach((c, i) => {
      const cat = catModel([0xc9a46b, 0x9c8a74, 0xd9b48a][i]);
      const home = this.catHome(i);
      const found = this.flag(`egy:cat:${i}`) > 0;
      cat.root.position.copy(found ? home : new THREE.Vector3(c.x, 0, c.z));
      cat.root.rotation.y = found ? Math.atan2(G.x - home.x, G.z - home.z) : i;
      this.root.add(cat.root);
      const entry = { root: cat.root, tail: cat.tail, i, run: -1, from: new THREE.Vector3() };
      this.cats.push(entry);
      this.things.push({
        object: cat.root,
        position: new THREE.Vector3(c.x, 0, c.z),
        radius: 1.8,
        interact: () => this.findCat(entry),
      });
    });
    addNoSpawnZone({ minX: G.x - 3, maxX: G.x + 3, minZ: G.z - 3, maxZ: G.z + 3 });
  }
  private catHome(i: number): THREE.Vector3 {
    const a = -Math.PI / 2 + (i - 1) * 0.9;
    return new THREE.Vector3(CATGIRL.x + Math.cos(a) * 1.1, 0, CATGIRL.z + Math.sin(a) * 1.1);
  }
  private findCat(c: { root: THREE.Group; i: number; run: number; from: THREE.Vector3 }): void {
    if (this.flag(`egy:cat:${c.i}`) || c.run >= 0) return;
    this.ctx.setFlag(`egy:cat:${c.i}`, 1);
    c.run = 0;
    c.from.copy(c.root.position);
    meow();
    this.ctx.addCoins(CAT_REWARD);
    feel('kind');
    const found = CATS.filter((_, i) => this.flag(`egy:cat:${i}`)).length;
    this.tell(
      found >= CATS.length
        ? ['Miau! Encontraste o último gato!', `A menina agradece: ganhaste ${CAT_REWARD} moedas.`, 'No Egito os gatos eram muito queridos.']
        : [`Miau! Encontraste um gato! Ele vai para casa.`, `Ganhaste ${CAT_REWARD} moedas.`],
    );
  }

  // ------------------------------------------------------------------ the boat on the Nile
  private buildBoat(obstacles: Obstacle[]): void {
    this.root.add(this.boat.root);
    this.placeBoat();
    void obstacles;
    this.things.push({
      object: this.boat.root,
      position: new THREE.Vector3(DOCK.x, 0, DOCK.z1 - 0.8),
      radius: 2.6,
      requiresClick: true,
      seat: this.ride,
      interact: () => {
        if (this.ride.active) return false;
        if (this.ctx.coins() < BOAT_COST) {
          nope();
          this.tell(['Um passeio de barco no Nilo custa duas moedas.']);
          return false;
        }
        this.ctx.addCoins(-BOAT_COST);
        feel('play');
        return true;
      },
    });
  }
  private placeBoat(): void {
    const a = this.boatAngle;
    const B = BOAT_LOOP;
    this.boat.root.position.set(B.x + Math.cos(a) * B.rx, Math.sin(this.t * 1.3) * 0.05, B.z + Math.sin(a) * B.rz);
    // along the ellipse, going round with growing angle
    const dx = -Math.sin(a) * B.rx;
    const dz = Math.cos(a) * B.rz;
    this.boat.root.rotation.y = Math.atan2(dx, dz);
  }
  rideStart(): void {
    tone(523, 0, 0.12, 'triangle', 0.04);
    this.once('egy:boat', ['Vamos navegar no rio Nilo!', 'Olha os crocodilos e os hipopótamos, lá ao longe!']);
  }
  rideEnd(): void {
    this.tell(['Que passeio tão bonito no Nilo!']);
  }
  boatSeat(): { pos: THREE.Vector3; heading: number; tilt: number } {
    const p = this.boat.root.position;
    return { pos: new THREE.Vector3(p.x, 0.62 + p.y, p.z), heading: this.boat.root.rotation.y + Math.PI, tilt: 0 };
  }

  // ------------------------------------------------------------------ fisherman, priest
  private buildFisherPriest(obstacles: Obstacle[]): void {
    this.place(this.fisher, FISHER.x, FISHER.z, EgyptPlay.face(FISHER.x, FISHER.z, FISHER.x, FISHER.z + 5), obstacles);
    const net = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xc9b26b, { wireframe: true }));
    net.position.set(0.2, -0.75, -0.4);
    this.fisher.armR.add(net);
    const px = SPHINX.x - 6;
    const pz = SPHINX.z + 8;
    this.place(this.priest, px, pz, EgyptPlay.face(px, pz, SPHINX.x, SPHINX.z), obstacles);
    this.things.push(
      this.personTap(this.fisher, () => ['Bom dia! Pesco aqui no Nilo.', 'O rio dá-nos peixe, água e terra boa para os campos.']),
      this.personTap(this.priest, () => ['Sou sacerdote. Os egípcios adoravam o Sol, a que chamavam Rá.', 'A Esfinge guarda as pirâmides.']),
    );
  }

  // ------------------------------------------------------------------ the pyramid being built
  private buildSite(): THREE.Mesh {
    const wood = mat(0x8a6a44);
    for (const s of [-1, 1]) {
      const runner = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 0.16), wood);
      runner.position.set(0, 0.06, s * 0.5);
      this.sledge.add(runner);
    }
    const blk = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, 1.2), mat(0xd2b98a));
    blk.position.y = 0.57;
    blk.castShadow = true;
    this.sledge.add(blk);
    this.root.add(this.sledge);
    for (let i = 0; i < 4; i++) {
      const w = egyptian({ skin: [0x8a5a3a, 0xa8714a, 0x9c6a44, 0xb07a52][i], hair: 0x111111, collar: false });
      w.armL.rotation.x = w.armR.rotation.x = 1.2;
      this.root.add(w.group);
      this.siteCrew.push(w);
    }
    this.things.push({
      object: this.sledge,
      position: new THREE.Vector3(BUILD.ramp0 + 3, 0, BUILD.z),
      radius: 4,
      requiresClick: true,
      interact: () => {
        this.tell(['Os trabalhadores puxam os blocos num trenó de madeira.', 'Sobem pela rampa, bloco a bloco. Assim se fazia uma pirâmide!']);
        return false;
      },
    });
    return blk;
  }
  /** Height of the ramp's top at x (0 at its foot). */
  private rampY(x: number): number {
    const k = (BUILD.ramp0 - x) / (BUILD.ramp0 - BUILD.ramp1);
    return Math.max(0, Math.min(1, k)) * BUILD.rampTop;
  }
  private updateSite(dt: number): void {
    this.siteT = (this.siteT + dt) % 36;
    const T = this.siteT;
    const x0 = BUILD.ramp0 + 3;
    const x1 = BUILD.ramp1 + 1;
    // up with the block (24 s), a rest at the top (3 s), down with the empty sledge (9 s)
    let u: number;
    let up = true;
    if (T < 24) u = T / 24;
    else if (T < 27) u = 1;
    else {
      u = 1 - (T - 27) / 9;
      up = false;
    }
    const sx = x0 + (x1 - x0) * u;
    this.sledge.position.set(sx, this.rampY(sx) + 0.2, BUILD.z);
    this.sledge.rotation.z = sx < BUILD.ramp0 && sx > BUILD.ramp1 ? -Math.atan2(BUILD.rampTop, BUILD.ramp0 - BUILD.ramp1) : 0;
    this.sledgeBlock.visible = T < 25.5;
    const moving = T < 24 || T > 27;
    this.siteCrew.forEach((w, i) => {
      // they walk ahead of the sledge, up the ramp (pulling ropes), then back down beside it
      const wx = sx - (up ? 2.2 + i * 0.9 : -1.4 - i * 0.7);
      const wz = BUILD.z + (i % 2 ? 0.6 : -0.6);
      w.group.position.set(wx, this.rampY(wx), wz);
      w.group.rotation.y = up ? Math.PI / 2 : -Math.PI / 2; // face −X going up, +X coming down
      const sw = moving ? Math.sin(this.t * (up ? 5 : 8) + i) * 0.5 : 0;
      w.legL.rotation.x = sw;
      w.legR.rotation.x = -sw;
      w.body.rotation.x = up && moving ? -0.25 : 0; // leaning forward into the rope (negative = forward)
    });
  }

  // ------------------------------------------------------------------ the Sphinx
  private buildSphinxTap(): void {
    const hit = new THREE.Mesh(new THREE.BoxGeometry(7, 7.6, 12.5), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    hit.position.set(SPHINX.x, 3.8, SPHINX.z - 4.8); // the body and head only: not over the paws (the scarab is there)
    this.root.add(hit);
    this.things.push({
      object: hit,
      position: new THREE.Vector3(SPHINX.x + 4.2, 0, SPHINX.z + 3),
      radius: 3,
      requiresClick: true,
      interact: () => {
        this.tell(['A Grande Esfinge tem corpo de leão e cabeça de faraó.', 'É uma das estátuas mais antigas e maiores do mundo!']);
        return false;
      },
    });
  }

  // ------------------------------------------------------------------ Nefer's hints (eraguide asks)
  hint(): string | null {
    const where: Record<ArtId, string> = {
      escaravelho: 'Há um tesouro a brilhar entre as patas da Esfinge!',
      papiro: 'O escriba tem um tesouro ao pé da mesa dele!',
      mascara: this.flag('egy:block')
        ? 'A porta da pirâmide está aberta! O tesouro está lá dentro, na câmara.'
        : 'A porta da pirâmide está tapada. Ajuda os trabalhadores a puxar a corda, no BUM forte do tambor!',
    };
    const missing = EGY_ARTEFACTS.filter((a) => !this.hasArt(a));
    if (missing.length && !this.ready() && Math.random() < 0.7) return where[missing[Math.floor(Math.random() * missing.length)]];
    if (this.ready()) return 'Já tens tudo! Vamos à máquina do tempo!';
    const opts: string[] = [];
    if (CATS.some((_, i) => !this.flag(`egy:cat:${i}`))) opts.push('Uma menina perdeu os gatos dela. Ajudas a procurá-los?');
    if (!this.flag('egy:write')) opts.push('O escriba ensina-te a escrever o teu nome em hieróglifos!');
    if (!this.flag('egy:boat')) opts.push('Queres andar de barco no rio Nilo? O barco está no cais.');
    opts.push('No mercado há pão, figos e amuletos!');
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

    if (this.born > 2.5) this.once('egy:arrived', ['Há cerca de quatro mil e quinhentos anos!', 'Aqui, junto ao rio Nilo, os egípcios construíram as pirâmides.']);
    if (this.born > 4)
      this.once('egy:goal', ['Aqui a máquina do tempo também precisa de cem moedas e de três tesouros:', 'um escaravelho, um papiro e uma máscara dourada.']);
    if (this.near(ROPE_END.x - 4, PYR.z, 13))
      this.once('egy:pyramid', ['A Grande Pirâmide de Gizé! Foi feita para o faraó Quéops.', 'A porta está tapada por um bloco enorme.', 'Ajuda os trabalhadores: pega na corda!']);
    if (this.near(SPHINX.x, SPHINX.z + 6, 12)) this.once('egy:sphinx', ['A Grande Esfinge!', 'Olha! Entre as patas há uma coisa a brilhar.']);
    if (this.near(SCRIBE.x, SCRIBE.z, 8)) this.once('egy:scribe', ['O escriba sabe ler e escrever.', 'Toca no papiro da mesa para escreveres o teu nome.']);
    if (this.near(MARKET.x, MARKET.z, 10)) this.once('egy:market', ['O mercado! Há pão, figos e amuletos.']);
    if (this.near(CATGIRL.x, CATGIRL.z, 8)) this.once('egy:catgirl', ['Esta menina está triste: perdeu os três gatos dela.', 'Ajuda-a a encontrá-los!']);
    if (this.near(DOCK.x, DOCK.z0, 7)) this.once('egy:dock', ['O cais do Nilo! Um passeio de barco custa duas moedas.']);
    if (this.near(BUILD.ramp0 + 3, BUILD.z, 12)) this.once('egy:site', ['Aqui está a ser construída outra pirâmide!']);

    // --- inside the pyramid: the pyramid stays whole (Telmo 2026-12-12: "está destapado"); the camera goes in with
    // her, under the ceiling (main.ts clamps it to cameraBox())
    this.inside = p.x < CORRIDOR.x0 - 0.2 && p.x > CHAMBER.x0 - 1 && p.z > CHAMBER.z0 - 1 && p.z < CHAMBER.z1 + 1;
    if (p.x < CHAMBER.x1 + 0.5 && this.inside) this.once('egy:chamber', ['A câmara do faraó!', 'Olha o teto cheio de estrelas!']);

    // --- the pull: the drum's song; the block follows the good pulls
    const crewSway = Math.sin(this.t * 1.5) * 0.05;
    if (!this.flag('egy:block') && (this.pulling || this.near(GRAB.x - 3, PYR.z, 16))) {
      if (!paused) {
        const before = this.pullT % CYCLE;
        this.pullT += dt;
        const now = this.pullT % CYCLE;
        const crossed = (b: number) => (before <= now ? before < b && now >= b : before < b || now >= b);
        if (now < before) this.hitThisCycle = false; // a new round of the song
        for (const b of BEATS) if (crossed(b)) drumSoft();
        if (crossed(BIG)) {
          drumBig();
          this.armsUp = 1;
          this.lean = Math.max(this.lean, 0.6); // the crew heave on every BUM (the block only moves when she pulls too)
        }
      }
    }
    this.armsUp = Math.max(0, this.armsUp - dt * 2.5);
    // beating the drum in front of him (positive = forward; the arms were behind his back — Telmo 2026-12-12)
    this.overseer.armL.rotation.x = this.overseer.armR.rotation.x = 0.7 + this.armsUp * 1.5;
    if (this.ropeSpot.active) this.poseArms();
    this.lean = Math.max(0, this.lean - dt * 1.6);
    this.crew.forEach((w, i) => {
      w.body.rotation.x = 0.15 + this.lean * 0.35 + crewSway * (i % 2 ? 1 : -1); // leaning back on the rope (positive = back)
    });
    if (this.aside >= 0) {
      // the block is out: they slide it to one side, the doorway is free
      this.aside += dt;
      const k = Math.min(1, this.aside / 2.4);
      this.blockX += (BLOCK.outX - this.blockX) * Math.min(1, dt * 3);
      this.blockZ = BLOCK.z + (BLOCK.asideZ - BLOCK.z) * Math.max(0, (k - 0.3) / 0.7);
      if (k >= 1) this.aside = -1;
    } else if (!this.flag('egy:block')) {
      const want = BLOCK.x + (this.pulls / PULLS) * (BLOCK.outX - BLOCK.x);
      this.blockX += (want - this.blockX) * Math.min(1, dt * 3);
    }
    this.placeBlock();
    // the rope: from the block's front to where she grabs it (slack on the ground once the block is aside)
    const rx0 = this.blockX + 0.95;
    const rx1 = ROPE_END.x + 0.6; // a little past her hands
    this.rope.scale.y = Math.max(0.1, rx1 - rx0);
    this.rope.position.set((rx0 + rx1) / 2, this.flag('egy:block') ? 0.05 : 0.95, this.flag('egy:block') ? PYR.z + 1 : PYR.z);

    // --- scribe: the signs appear one by one
    if (this.writing >= 0) {
      this.writing += dt;
      drawPapyrus(this.papCanvas.getContext('2d')!, Math.min(1, this.writing / 2.5));
      this.papTex.needsUpdate = true;
      if (this.writing > 2.6) this.writing = -1;
    }
    this.scribe.armR.rotation.x = 1.0 + Math.sin(this.t * 6) * 0.12;

    // --- cats: the found one runs home and sits by the girl; the others wave their tails
    for (const c of this.cats) {
      if (c.run >= 0) {
        c.run += dt;
        const home = this.catHome(c.i);
        const k = Math.min(1, c.run / 2.2);
        if (k < 0.5) {
          // a hop of joy, then off it goes
          c.root.position.y = Math.abs(Math.sin(c.run * 9)) * 0.3;
        } else if (c.run < 2.3) {
          // vanishes running round a corner…
          c.root.position.x += (home.x - c.from.x) * dt * 0.15;
          c.root.position.z += (home.z - c.from.z) * dt * 0.15;
          c.root.rotation.y = Math.atan2(home.x - c.from.x, home.z - c.from.z);
        }
        if (c.run >= 2.3 && c.run < 99) {
          // …and turns up at home
          this.burst(c.root.position.clone().setY(0.3), 5, 0xf3ead8, 1, 0.3);
          c.root.position.copy(home);
          c.root.rotation.y = Math.atan2(CATGIRL.x - home.x, CATGIRL.z - home.z);
          this.burst(home.clone().setY(0.3), 5, 0xf3ead8, 1, 0.3);
          c.run = 99;
          this.wave(this.catGirl);
        }
      }
      c.tail.rotation.z = Math.sin(this.t * 3 + c.i) * 0.4;
    }

    // --- the boat: moored, or going round with her on it
    if (this.ride.active && !paused) {
      const d = (2.4 / 11.4) * dt;
      this.boatAngle += d;
      this.ride.advance(d);
    } else if (!this.ride.active) this.boatAngle = Math.PI;
    this.placeBoat();
    this.boat.sail.scale.x = 1 + Math.sin(this.t * 1.7) * 0.04;

    // --- the people
    this.fisher.armR.rotation.x = 1.4 - Math.max(0, Math.sin(this.t * 0.9)) * 1.2; // casting the net
    this.sellers.forEach((s, i) => (s.head.rotation.y = Math.sin(this.t * 0.6 + i) * 0.3));
    this.updateSite(dt);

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
      f.g.position.y += Math.sin(u * Math.PI) * (this.inside ? 0.6 : 2);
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
      q.v.y -= 4 * dt;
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
    return EGY_ARTEFACTS.map((a) => ({ icon: ART_ICON[a], have: this.hasArt(a) }));
  }

  debug(): Record<string, unknown> {
    return {
      snack: this.snack.debug(),
      ...this.machine.debug(),
      pull: { on: this.pulling, n: this.pulls, phase: +(this.pullT % CYCLE).toFixed(2), open: this.flag('egy:block') > 0, blockX: +this.blockX.toFixed(2) },
      inside: this.inside,
      cats: CATS.map((_, i) => this.flag(`egy:cat:${i}`) > 0),
      riding: this.ride.active,
      boat: +this.boatAngle.toFixed(2),
    };
  }

  dispose(): void {
    this.machine.dispose();
    this.snack.dispose();
    this.root.removeFromParent();
    this.puff.dispose();
    this.papTex.dispose();
  }
}

function box(x: number, z: number, h: number, height?: number): Obstacle {
  return { minX: x - h, maxX: x + h, minZ: z - h, maxZ: z + h, ...(height !== undefined ? { height } : {}) };
}
