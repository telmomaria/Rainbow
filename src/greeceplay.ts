import * as THREE from 'three';
import { audioContext, chirp, tone } from './audio';
import { feel } from './bus';
import { glints, mat, rng, spinGlints } from './dino-models';
import type { GuideLook } from './dinoguide';
import { EraMachine, type EraMachineOpts } from './eramachine';
import { EraSnack } from './erasnack';
import type { GameCtx } from './gamectx';
import {
  ACRO,
  ATHENA,
  BATHS,
  BATH_C,
  BATH_TUBS,
  COURT_HALF,
  COURT_HOUSES,
  HOUSE_H,
  DISCUS,
  LOUTERION,
  GRE_MACHINE,
  JUMP,
  LYRE,
  PARTH,
  PARTH_FLOOR,
  POTTER,
  RAMP,
  SKENE,
  SOCRATES,
  STAD,
  STAGE,
  STALLS,
  THEATRE,
  amphora,
  type GreeceWorld,
} from './greece';
import { registerItem, registerWearable } from './items';
import type { SwingSeat } from './props';
import { addNoSpawnZone } from './spawn';
import { buildFolk, type Folk } from './venue';
import type { Interactable, Obstacle } from './world';

/**
 * What she does in Ancient Greece, about 2500 years ago (Season 2, level 5 — docs/season2.md). Walk up / tap:
 *  - Treasures (2 in plain sight + 1 hard): the lyre at the feet of Athena's statue in the Parthenon (it plays by
 *    itself — the music grows louder as she comes closer, so she finds it by ear), the theatre mask on the edge of the
 *    stage, and the olive crown — the hard one: win the three Olympic events (race, long jump, discus; +3 each once);
 *    then the judges crown her (she wears it).
 *  - Race: step onto the start line → the judge counts "Preparar… Atenção… Partida!" → run to the finish before the
 *    athletes (arrows during the countdown = false start).
 *  - Long jump: step onto the start of the run-up → she runs by herself; tap / Enter / Space close to the white board =
 *    a long jump (past the board = "nulo"). Beat the red mark.
 *  - Discus: step into the circle → she spins; tap / Enter / Space when she faces the field (between the flags; a soft
 *    bell rings as she passes the middle). Beat the red mark.
 *  - Theatre: ticket 2 at the booth; sit in the front row (tap the seats / Enter) and watch "A lebre e a tartaruga"
 *    (Aesop) with masked actors, laughs and applause, every ~2 min. The masks basket backstage (tap) = she hands the
 *    actors their masks (+2, once).
 *  - Agora: Socrates (tap = "Só sei que nada sei!"), olives and figs (1 each), the potter's wheel (a black-figure vase,
 *    +1 the first time).
 * The "bichos maus" are clumsy Greek soldiers (monsters.ts look 'soldier'; they trip over). Guide: Dafne, a Greek girl.
 * Money: the normal coins. Progress: flags `gre:*` (Novo jogo clears them).
 */

export const GRE_ARTEFACTS = ['lira', 'mascara', 'coroa'] as const;
type ArtId = (typeof GRE_ARTEFACTS)[number];
const ART_NAME: Record<ArtId, string> = { lira: 'a lira', mascara: 'a máscara de teatro', coroa: 'a coroa de oliveira' };
/** No emoji for a lyre: a small inline drawing (black sound box, golden arms, strings). */
const LYRE_ICON =
  '<svg class="icon-svg" viewBox="0 0 64 64" width="1em" height="1em" style="vertical-align:-0.12em"><path fill="none" stroke="#d4a017" stroke-width="6" stroke-linecap="round" d="M19 46C9 34 10 17 16 7M45 46C55 34 54 17 48 7"/><path stroke="#d4a017" stroke-width="5" stroke-linecap="round" d="M13 15H51"/><path stroke="#111" stroke-width="2" d="M26 15V47M32 15V47M38 15V47"/><ellipse cx="32" cy="50" rx="17" ry="10" fill="#111"/><ellipse cx="32" cy="48" rx="8" ry="3.5" fill="#d4a017"/></svg>';
const ART_ICON: Record<ArtId, string> = { lira: LYRE_ICON, mascara: '🎭', coroa: '🌿' };
const ART_FACT: Record<ArtId, string> = {
  lira: 'A lira era o instrumento do deus Apolo. Tocava-se com os dedos, nas cordas.',
  mascara: 'No teatro grego os atores usavam máscaras: umas a rir e outras tristes.',
  coroa: 'Nos Jogos Olímpicos antigos, os campeões ganhavam uma coroa de oliveira.',
};
const EVENT_REWARD = 3;
const MASKS_REWARD = 2;
const POT_REWARD = 1;
const TICKET_COST = 2;
const OLIVES_COST = 1;
const FIGS_COST = 1;
/** Race: the athletes' top speed (she runs 6.5 m/s); jump: run-up speed and the mark; discus: spin and the mark. */
const ATHLETE_SPEED = 5.6;
const JUMP_RUN = 4.5;
const JUMP_MARK = 3.6;
const SPIN = (Math.PI * 2) / 2.4;
const DISC_MARK = 15;
const DISC_SECTOR = 0.6;
/** The play: its length and the pause between two performances. */
const PLAY_LEN = 46;
const PLAY_GAP = 75;

export type MachineHooks = Pick<EraMachineOpts, 'energyFull' | 'hasNext' | 'setPlayerVisible' | 'onJump'>;

// ---------------------------------------------------------------- models
/** A lyre: a tortoise-shell sound box, two curved horns, a crossbar and strings. Stands upright, faces +Z. */
function lyreModel(): THREE.Group {
  const g = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), mat(0x5c3d24));
  shell.scale.set(1, 0.75, 0.45);
  shell.position.y = 0.12;
  g.add(shell);
  const top = new THREE.Mesh(new THREE.CircleGeometry(0.12, 12), mat(0xd9b46b));
  top.position.set(0, 0.12, 0.075);
  g.add(top);
  const gold = mat(0xf2c94c, { metalness: 0.5, roughness: 0.3 });
  for (const s of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.018, 5, 12, Math.PI * 0.55), gold);
    horn.position.set(s * 0.32, 0.18, 0);
    horn.rotation.z = s > 0 ? Math.PI * 0.45 : Math.PI * 0.0;
    g.add(horn);
  }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.38, 6), gold);
  bar.rotation.z = Math.PI / 2;
  bar.position.y = 0.46;
  g.add(bar);
  for (let k = 0; k < 5; k++) {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.34, 3), mat(0xf8f9fa));
    st.position.set(-0.08 + k * 0.04, 0.3, 0.06);
    g.add(st);
  }
  return g;
}
/** A theatre mask (the laughing one): pale with a golden rim and a big open smile. Faces +Z. */
function theatreMaskModel(color = 0xf3ead8, sad = false): THREE.Group {
  const g = new THREE.Group();
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(color));
  face.rotation.x = Math.PI / 2;
  face.scale.set(1, 0.6, 1.25);
  face.position.y = 0.2;
  g.add(face);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.012, 5, 18), mat(0xf2c94c, { metalness: 0.5, roughness: 0.35 }));
  rim.scale.set(1, 1.25, 1);
  rim.position.y = 0.2;
  g.add(rim);
  const dark = mat(0x2b2b2b);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 4, 8, Math.PI), dark);
    eye.position.set(s * 0.06, 0.25, 0.075);
    eye.rotation.z = sad ? Math.PI : 0;
    g.add(eye);
  }
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 4, 10, Math.PI), dark);
  mouth.position.set(0, sad ? 0.1 : 0.15, 0.08);
  mouth.rotation.z = sad ? 0 : Math.PI;
  g.add(mouth);
  return g;
}
/** The olive crown: a ring of small silvery leaves (worn on the head: anchor at the top of the head). */
function crownModel(): THREE.Group {
  const g = new THREE.Group();
  const twig = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.015, 5, 24), mat(0x6b5a46));
  twig.rotation.x = Math.PI / 2;
  g.add(twig);
  const leaf = mat(0x8fae5a);
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 4), leaf);
    l.scale.set(0.5, 0.35, 1.5);
    l.position.set(Math.cos(a) * 0.3, 0.02 + (i % 2) * 0.02, Math.sin(a) * 0.3);
    l.rotation.y = -a + (i % 2 ? 0.5 : -0.5);
    g.add(l);
  }
  g.position.y = -0.1;
  const root = new THREE.Group();
  root.add(g);
  return root;
}
function olivesModel(): THREE.Group {
  const g = new THREE.Group();
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.06, 10), mat(0xc2652a));
  bowl.position.y = 0.03;
  g.add(bowl);
  for (let i = 0; i < 7; i++) {
    const o = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), mat(i % 2 ? 0x3b4a1e : 0x55602a));
    o.scale.set(1, 1, 1.3);
    o.position.set(Math.cos(i) * 0.06, 0.07, Math.sin(i) * 0.06);
    g.add(o);
  }
  return g;
}
function figsModel(): THREE.Group {
  const g = new THREE.Group();
  const m = mat(0x6b2f5c, { roughness: 0.5 });
  for (let i = 0; i < 3; i++) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), m);
    f.scale.set(1, 1.2, 1);
    f.position.set((i - 1) * 0.07, 0.05, 0);
    g.add(f);
  }
  return g;
}
/** A black-figure vase: orange clay with black bands and running figures (canvas). */
let vaseTex: THREE.CanvasTexture | null = null;
function vaseTexture(): THREE.CanvasTexture {
  if (vaseTex) return vaseTex;
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 128;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#d27a3a';
  g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#1b1410';
  g.fillRect(0, 0, 256, 16);
  g.fillRect(0, 112, 256, 16);
  // running athletes, in black
  for (let k = 0; k < 4; k++) {
    const x = 30 + k * 62;
    g.beginPath();
    g.arc(x, 40, 8, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 7;
    g.strokeStyle = '#1b1410';
    g.beginPath();
    g.moveTo(x, 48);
    g.lineTo(x - 4, 78);
    g.moveTo(x - 4, 78);
    g.lineTo(x - 18, 100);
    g.moveTo(x - 4, 78);
    g.lineTo(x + 14, 98);
    g.moveTo(x - 2, 56);
    g.lineTo(x + 16, 50);
    g.moveTo(x - 2, 56);
    g.lineTo(x - 18, 66);
    g.stroke();
  }
  vaseTex = new THREE.CanvasTexture(cv);
  vaseTex.colorSpace = THREE.SRGBColorSpace;
  return vaseTex;
}
function vaseModel(): THREE.Mesh {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    pts.push(new THREE.Vector2(0.05 + 0.18 * Math.sin(Math.PI * Math.min(1, t * 1.1)) + (t > 0.85 ? 0.05 : 0), t * 0.55));
  }
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 16), new THREE.MeshStandardMaterial({ map: vaseTexture(), roughness: 0.7 }));
  m.castShadow = true;
  return m;
}
registerItem('azeitonas', { name: 'azeitonas', icon: '🫒', build: olivesModel, edible: true });
registerItem('figos-gregos', { name: 'figos', icon: '🟣', build: figsModel, edible: true });
registerWearable('era-coroa', { name: 'coroa de oliveira', slot: 'head', build: crownModel });
registerItem('art-lira', { name: 'lira', icon: LYRE_ICON, build: lyreModel, edible: false });
/** 'art-pedra' / 'art-mascara' exist in two ages (Cavernas + Vikings, Egito + Grécia) and the item registry keeps only the
 *  last one: each age registers its own again when it starts (constructor), so the bag shows the right one. */
const registerSharedArt = (): void => registerItem('art-mascara', { name: 'máscara de teatro', icon: '🎭', build: () => theatreMaskModel(), edible: false });
registerSharedArt();
registerItem('art-coroa', { name: 'coroa de oliveira', icon: '🌿', build: crownModel, edible: false });

/**
 * An Ancient Greek (vase paintings, ~450 BC): a white or coloured chiton with a border, the men knee-length (often a
 * cloak over one shoulder, a beard), the women to the ankles. Faces −Z.
 */
export function greek(o: { skin: number; hair: number; woman?: boolean; cloth?: number; trim?: number; beard?: number; short?: boolean; band?: number; scale?: number }): Folk {
  const cloth = o.cloth ?? 0xf5f1e6;
  const f = buildFolk({ shirt: cloth, pants: o.skin, skin: o.skin, hair: o.hair, longHair: o.woman, bare: true });
  const linen = mat(cloth);
  const long = o.woman && !o.short;
  const skirt = new THREE.Mesh(long ? new THREE.CylinderGeometry(0.3, 0.42, 1.25, 14) : new THREE.CylinderGeometry(0.33, 0.42, 0.55, 14), linen);
  skirt.position.y = long ? 0.76 : 0.82;
  skirt.castShadow = true;
  f.body.add(skirt);
  const hem = new THREE.Mesh(long ? new THREE.CylinderGeometry(0.425, 0.43, 0.08, 14) : new THREE.CylinderGeometry(0.425, 0.43, 0.07, 14), mat(o.trim ?? 0x2f5fb3));
  hem.position.y = long ? 0.17 : 0.57;
  f.body.add(hem);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.345, 0.345, 0.05, 14), mat(0xc9a46b));
  belt.position.y = 1.08;
  f.body.add(belt);
  if (!o.woman) {
    // a cloak (himation) over the left shoulder
    const drape = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.9, 0.62), mat(o.trim !== undefined ? new THREE.Color(cloth).multiplyScalar(0.9).getHex() : 0xc9b48a));
    drape.position.set(-0.28, 1.25, 0);
    drape.rotation.z = 0.25;
    f.body.add(drape);
  }
  if (o.beard !== undefined) {
    const beard = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.16), mat(o.beard));
    beard.position.set(0, -0.17, -0.2);
    f.head.add(beard);
  }
  if (o.band !== undefined) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 5, 18), mat(o.band));
    band.rotation.x = Math.PI / 2 - 0.15;
    band.position.y = 0.12;
    f.head.add(band);
  }
  if (o.scale) f.group.scale.setScalar(o.scale);
  return f;
}

/** Dafne, the Greek girl who guides her (eraguide: follows her, hints, asks the age's questions). Faces +Z. */
export const DAFNE: GuideLook = {
  name: 'Dafne',
  city: 'Grécia',
  intro: ['Olá! Eu sou a Dafne!', 'Vivo aqui em Atenas. Vem ver os Jogos Olímpicos!'],
  pitch: 1.4,
  build: () => {
    const f = greek({ skin: 0xe0b48c, hair: 0x5c3d24, woman: true, trim: 0x2f5fb3, band: 0x2f5fb3 });
    const root = new THREE.Group();
    f.group.rotation.y = Math.PI; // people face −Z; the guide code wants +Z
    root.add(f.group);
    return { root, head: f.head, legs: [f.legL, f.legR] };
  },
  scale: 0.62,
};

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
const beep = (f: number) => tone(f, 0, 0.18, 'square', 0.05);
/** The crowd claps: many short noisy claps over `sec` seconds. */
function applause(sec: number, vol = 0.1): void {
  for (let i = 0; i < sec * 22; i++) noise(0.05, 1400 + Math.random() * 1600, vol * (0.5 + Math.random() * 0.5), 1.2, Math.random() * sec);
}
/** The audience laughs: a few voices going "ha-ha-ha" down the scale. */
function laugh(vol = 0.05): void {
  for (let v = 0; v < 4; v++) {
    const f0 = 260 + v * 70 + Math.random() * 40;
    for (let k = 0; k < 4; k++) tone(f0 * (1 - k * 0.06), v * 0.07 + k * 0.17, 0.12, 'triangle', vol);
  }
}
/** A plucked string of the lyre. */
function pluck(f: number, vol: number, at = 0): void {
  if (vol < 0.004) return;
  tone(f, at, 1.3, 'triangle', vol);
  tone(f * 2, at, 0.35, 'sine', vol * 0.35);
}
/** The lyre's song (Hz, beats). */
const LYRE_SONG: [number, number][] = [
  [659, 1], [587, 1], [523, 1], [587, 1], [659, 2], [659, 2],
  [587, 1], [523, 1], [494, 1], [523, 1], [440, 3], [0, 1],
  [523, 1], [587, 1], [659, 1], [784, 1], [659, 2], [587, 2],
  [523, 1], [494, 1], [440, 1], [494, 1], [440, 3], [0, 3],
];
const LYRE_BEAT = 0.34;

/** A standing spot for an Olympic event (SwingSeat: main.ts holds her there; taps / Enter / Space = tap()). */
type EventKind = 'race' | 'jump' | 'disc';
class EventSpot implements SwingSeat {
  active = false;
  constructor(
    private readonly owner: GreecePlay,
    private readonly kind: EventKind,
  ) {}
  take(): number {
    this.active = true;
    this.owner.evJoin(this.kind);
    return 0;
  }
  pose(): { pos: THREE.Vector3; heading: number; tilt: number; stand: boolean } {
    return { ...this.owner.evPose(this.kind), tilt: 0, stand: true };
  }
  tap(): void {
    this.owner.evTap(this.kind);
  }
  done(): boolean {
    return this.owner.evDone(this.kind);
  }
  leave(): void {
    this.active = false;
    this.owner.evLeave(this.kind);
  }
  getOff(): THREE.Vector3 {
    return this.owner.evOff(this.kind);
  }
}
/** Her seat in the theatre's front row. */
class TheatreSeat implements SwingSeat {
  active = false;
  i = 0;
  constructor(private readonly owner: GreecePlay) {}
  take(p: THREE.Vector3): number {
    this.active = true;
    this.i = this.owner.nearestSeat(p);
    this.owner.sitDown();
    return this.i;
  }
  pose(i: number): { pos: THREE.Vector3; heading: number; tilt: number } {
    return this.owner.seatPose(i);
  }
  leave(): void {
    this.active = false;
    this.owner.standUp();
  }
  getOff(): THREE.Vector3 {
    const s = this.owner.seatPose(this.i).pos;
    return new THREE.Vector3(THEATRE.x + (s.x - THEATRE.x) * 0.74, 0, THEATRE.z + (s.z - THEATRE.z) * 0.74);
  }
}

/** The tubs kept for her in the bathhouse (indices into BATH_TUBS); the others have bathers in them. */
const HER_TUBS = [0, 2, 4, 6];
const BATHER_TUBS = [1, 3, 5];
const tubAt = (i: number, r: number = BATH_C.r) => {
  const a = BATH_TUBS[i] ?? BATH_TUBS[0];
  return new THREE.Vector3(BATH_C.x + Math.cos(a) * r, 0, BATH_C.z + Math.sin(a) * r);
};
/** Sitting in a warm hip-bath (any key / tap = out); the attendant pours warm water over her. */
class TubSeat implements SwingSeat {
  active = false;
  i = HER_TUBS[0];
  constructor(private readonly owner: GreecePlay) {}
  take(p: THREE.Vector3): number {
    this.active = true;
    let best = HER_TUBS[0];
    for (const k of HER_TUBS) if (tubAt(k).distanceTo(p.clone().setY(0)) < tubAt(best).distanceTo(p.clone().setY(0))) best = k;
    this.i = best;
    this.owner.bathIn(best);
    // a camera of its own, from the middle of the round room: her face, the attendant behind her; drag turns the view
    const at = tubAt(best);
    const a = BATH_TUBS[best];
    window.dispatchEvent(new CustomEvent('rainbow-aerial', { detail: { x: at.x, z: at.z, h: 2.5, fromX: BATH_C.x - Math.cos(a) * 0.6, fromZ: BATH_C.z - Math.sin(a) * 0.6, lookY: 0.7, turn: true } }));
    return best;
  }
  pose(i: number): { pos: THREE.Vector3; heading: number; tilt: number } {
    const at = tubAt(i, BATH_C.r + 0.22); // against the high back, so her legs stay inside the tub
    return { pos: at.setY(0.12), heading: Math.atan2(-(BATH_C.x - at.x), -(BATH_C.z - at.z)), tilt: 0 };
  }
  leave(): void {
    this.active = false;
    this.owner.bathOut();
    window.dispatchEvent(new CustomEvent('rainbow-aerial', { detail: null }));
  }
  getOff(): THREE.Vector3 {
    return tubAt(this.i, BATH_C.r - 1.3);
  }
}

/** The theatre's front-row seats kept for her (angle on the half ring). */
const HER_SEATS = [Math.PI / 2, Math.PI / 2 - 0.2, Math.PI / 2 + 0.2];
const SEAT_R = THEATRE.r0 + THEATRE.rowW / 2;
const STAGE_Y = STAGE.h;
const STAGE_Z = (STAGE.z0 + STAGE.z1) / 2;
const RACE_LANES = [STAD.z - 2.4, STAD.z + 2.0, STAD.z + 3.3];
const MASKS_AT = { x: THEATRE.x + 1.5, z: SKENE.z0 - 1.4 } as const;

export class GreecePlay {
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

  // the lyre's music
  private lyreNote = 0;
  private lyreNext = 0;
  private lyreVol = 0;
  // agora
  private readonly socrates: Folk;
  private readonly students: Folk[] = [];
  private readonly sellers: Folk[] = [];
  private readonly potter: Folk;
  private readonly potVase: THREE.Mesh;
  private potting = -1;
  private readonly shelf: THREE.Mesh[] = [];
  private shelfN = 0;
  // theatre
  private ticket = false;
  private readonly seat = new TheatreSeat(this);
  private playT = -1;
  private nextPlay = 20;
  private readonly actors: { f: Folk; mask: THREE.Object3D }[] = [];
  private readonly audience: Folk[] = [];
  private clap = 0;
  private readonly booth: Folk;
  // the games
  private readonly raceSpot = new EventSpot(this, 'race');
  private readonly jumpSpot = new EventSpot(this, 'jump');
  private readonly discSpot = new EventSpot(this, 'disc');
  private readonly athletes: { f: Folk; x: number; v: number; lane: number }[] = [];
  private race: 'idle' | 'set' | 'run' | 'end' | 'back' = 'idle';
  private raceT = 0;
  private raceWaited = 0;
  private raceWinner: 'her' | 'them' | null = null;
  private readonly judge: Folk;
  private readonly fans: Folk[] = [];
  private cheer = 0;
  private jump: 'idle' | 'ready' | 'run' | 'fly' | 'land' | 'done' = 'idle';
  private jumpT = 0;
  private jumpX = 0;
  private jumpFrom = 0;
  private jumpTo = 0;
  private jumpNulo = false;
  private readonly jumpPeg: THREE.Group;
  private disc: 'idle' | 'ready' | 'spin' | 'thrown' | 'done' = 'idle';
  private discT = 0;
  private discAng = -Math.PI / 2;
  private readonly discMesh: THREE.Mesh;
  private discFrom = new THREE.Vector3();
  private discTo = new THREE.Vector3();
  private discIn = false;
  private discDist = 0;
  private readonly discPeg: THREE.Group;
  private readonly told = new Set<string>();
  private crownAt = -1;
  private posedArms: THREE.Object3D[] | null = null;
  private armRest: THREE.Euler[] = [];
  private evArms = 0;
  /** Seconds left to keep the camera behind her (just sat down in the theatre / took an event spot). */
  private camSnap = 0;
  // the courtyard houses (Telmo 2026-12-13)
  private weaver!: Folk;
  private weaverGirl!: Folk;
  private grandpa!: Folk;
  private readonly kbKids: Folk[] = [];
  private readonly bones: { m: THREE.Mesh; x: number; z: number }[] = [];
  private bonesT = -1;
  private bucket!: THREE.Group;
  private wellT = -1;
  private altarFlame: THREE.Object3D | null = null;
  private flareT = -1;
  // the bathhouse (Telmo 2026-12-13)
  private readonly tub = new TubSeat(this);
  private bathTick = 0;
  private pourT = 0;
  private attendant!: Folk;
  private attA = 0;
  private attR = 0;
  private readonly attHome = { a: 0, r: 0 };
  private readonly bathers: Folk[] = [];
  private readonly steam: THREE.Sprite[] = [];

  constructor(
    scene: THREE.Scene,
    world: GreeceWorld,
    private readonly ctx: GameCtx,
    hooks: MachineHooks,
  ) {
    registerSharedArt();
    scene.add(this.root);
    const obstacles = world.obstacles;
    // a treasure counted as found but missing from her bag goes back into it (see mesoplay.ts; after the start)
    setTimeout(() => {
      for (const a of GRE_ARTEFACTS) {
        if (this.hasArt(a) && ctx.bagCount(`art-${a}`) === 0) {
          ctx.give(`art-${a}`);
          ctx.stowCarried();
        }
      }
    }, 0);
    this.machine = new EraMachine(scene, obstacles, ctx, {
      at: GRE_MACHINE,
      prefix: 'gre',
      arts: GRE_ARTEFACTS.map((id) => ({ id, name: ART_NAME[id] })),
      coinWord: 'moedas',
      ...hooks,
    });
    this.things.push(...this.machine.things);

    // --- the Parthenon: the lyre at Athena's feet, on a low marble block
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.4, 0.6), mat(0xe2d9c6));
    block.position.set(LYRE.x, PARTH_FLOOR + 0.2, LYRE.z);
    this.root.add(block);
    obstacles.push(box(LYRE.x, LYRE.z, 0.42));
    this.placeTreasure('lira', lyreModel(), 2.0, LYRE.x, LYRE.z, PARTH_FLOOR + 0.4, -Math.PI / 2);
    this.things.push(this.tapAt(ATHENA.x + 1.3, ATHENA.z, 3, () => ['A deusa Atena, toda de ouro!', 'Atenas tem o nome dela. Era a deusa da sabedoria.']));

    // --- agora
    this.socrates = greek({ skin: 0xd9a77c, hair: 0xdee2e6, beard: 0xdee2e6, cloth: 0xe9e2d0, trim: 0x8a6a44 });
    this.potter = greek({ skin: 0xc68b5e, hair: 0x2b1d12, beard: 0x2b1d12, cloth: 0xc9b48a, trim: 0x8a4f2a, short: true });
    this.potVase = vaseModel();
    this.buildAgora(obstacles);
    // --- theatre
    this.booth = greek({ skin: 0xe0b48c, hair: 0x3b2a1a, woman: true, trim: 0xb03a2e });
    this.buildTheatre(obstacles);
    // --- the games
    this.judge = greek({ skin: 0xd9a77c, hair: 0x6b6b6b, beard: 0x6b6b6b, cloth: 0x7a4f9c, trim: 0xf2c94c });
    this.jumpPeg = peg(0x1c7ed6);
    this.discPeg = peg(0x1c7ed6);
    this.discMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 16), mat(0xc08a3e, { metalness: 0.5, roughness: 0.4 }));
    this.buildGames(obstacles);
    // --- the courtyard houses and the bathhouse
    this.altarFlame = scene.getObjectByName('altarFlame') ?? null;
    this.buildHouses(obstacles);
    this.buildBathhouse();
    if (this.allEvents() && !this.hasArt('coroa')) this.crownAt = 3;
    // free food near where she arrives (erasnack.ts): her energy, now that the time machine is hidden away
    this.snack = new EraSnack(scene, obstacles, ctx, {
      kind: 'olives',
      toward: STALLS,
      energyFull: hooks.energyFull,
      tell: (l) => this.tell(l),
      ate: ['Azeitonas, figos e pão! Que bom! Energia cheia!'],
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
  /** Nothing waiting to be said and nobody talking. */
  private silent(): boolean {
    return !this.queue.length && !(typeof speechSynthesis !== 'undefined' && (speechSynthesis.speaking || speechSynthesis.pending));
  }
  private near(x: number, z: number, r: number): boolean {
    return Math.hypot(this.ctx.player.x - x, this.ctx.player.z - z) < r;
  }
  private once(key: string, lines: string[]): void {
    if (this.flag(key)) return;
    this.ctx.setFlag(key, 1);
    this.tell(lines);
  }
  /** Once per visit (not saved): explanations before a game. */
  private onceNow(key: string, lines: string[]): boolean {
    if (this.told.has(key)) return false;
    this.told.add(key);
    this.tell(lines);
    return true;
  }
  private girl(f: string, m: string): string {
    return this.ctx.isBoy() ? m : f;
  }
  hasArt(a: ArtId): boolean {
    return this.flag(`gre:art:${a}`) > 0;
  }
  ready(): boolean {
    return this.machine.ready();
  }
  compassTarget(): THREE.Vector3 | null {
    return this.machine.compassTarget();
  }
  private place(f: Folk, x: number, z: number, rotY: number, obstacles: Obstacle[] | null, r = 0.6, y = 0): void {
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
  /** Seated on the ground (cross-legged) or on a bench of height `seatY`. */
  private sit(f: Folk, x: number, z: number, rotY: number, seatY = 0): void {
    f.group.position.set(x, seatY - 0.55, z);
    f.group.rotation.y = rotY;
    f.legL.rotation.x = f.legR.rotation.x = -1.3;
    f.legL.position.z = f.legR.position.z = -0.3;
    f.legL.position.y = f.legR.position.y = 0.62;
    this.root.add(f.group);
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
  /** A tap target without a body (a statue, a sign): an invisible box. */
  private tapAt(x: number, z: number, r: number, lines: () => string[]): Interactable {
    const hit = new THREE.Mesh(new THREE.BoxGeometry(1.6, 3, 1.6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    hit.position.set(x, PARTH_FLOOR + 1.5, z);
    this.root.add(hit);
    return {
      object: hit,
      position: new THREE.Vector3(x + 1, 0, z),
      radius: r,
      requiresClick: true,
      interact: () => {
        this.tell(lines());
        return false;
      },
    };
  }
  /** An artefact flies into her hands: bag + flag + fanfare + how many are left. */
  private award(a: ArtId, obj: THREE.Object3D, before: string[] = []): void {
    if (this.hasArt(a)) return;
    this.ctx.setFlag(`gre:art:${a}`, 1);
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
        if (a === 'coroa') this.ctx.stowCarried(); // she already wears it: not a second one in her hand
        [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.2, 'triangle', 0.06));
        const n = GRE_ARTEFACTS.filter((x) => this.hasArt(x)).length;
        const left = GRE_ARTEFACTS.length - n;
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
  private placeTreasure(id: ArtId, model: THREE.Object3D, scale: number, x: number, z: number, y = 0, rotY = 0): THREE.Group {
    const g = new THREE.Group();
    model.scale.setScalar(scale);
    model.rotation.y = rotY;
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
        if (id === 'lira') {
          // she plays a little tune on it
          [523, 659, 784, 1047, 784, 659, 784].forEach((f, i) => pluck(f, 0.07, i * 0.16));
          this.award(id, g, ['A lira! Ouve como soa bonita!']);
        } else this.award(id, g);
      },
    });
    return g;
  }

  // ------------------------------------------------------------------ the courtyard houses
  private buildHouses(obstacles: Obstacle[]): void {
    const c = COURT_HALF;
    // house 0: a woman weaving at her loom under the porch, her little daughter by the well; the well's bucket
    const h0 = COURT_HOUSES[0];
    const lx = h0.x - 1.2;
    const lz = h0.z - c + 0.4;
    const wood = mat(0x6b4a2b);
    for (const sx of [-0.75, 0.75]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.0, 0.1), wood);
      post.position.set(lx + sx, 1.0, lz);
      this.root.add(post);
    }
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.7, 6), wood);
    beam.rotation.z = Math.PI / 2;
    beam.position.set(lx, 1.95, lz);
    this.root.add(beam);
    const woven = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.6), mat(0x2f5fb3, { side: THREE.DoubleSide }));
    woven.position.set(lx, 1.6, lz + 0.03);
    this.root.add(woven);
    const warp = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.0), mat(0xf3eadb, { side: THREE.DoubleSide }));
    warp.position.set(lx, 0.8, lz + 0.03);
    this.root.add(warp);
    for (let k = 0; k < 8; k++) {
      const w = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), mat(0x9a5a34));
      w.position.set(lx - 0.6 + k * 0.17, 0.28, lz + 0.05);
      this.root.add(w);
    }
    obstacles.push({ minX: lx - 0.85, maxX: lx + 0.85, minZ: lz - 0.15, maxZ: lz + 0.2, height: 2.0 });
    this.weaver = greek({ skin: 0xe0b48c, hair: 0x3b2a1a, woman: true, cloth: 0xe8c9c9, trim: 0x8a4f2a });
    this.place(this.weaver, lx, lz + 0.75, 0, obstacles, 0.4);
    this.things.push(this.personTap(this.weaver, () => ['Estou a tecer pano para uma túnica nova.', 'As casas gregas tinham um pátio no meio. Os quartos ficavam à volta.']));
    this.weaverGirl = greek({ skin: 0xe0b48c, hair: 0x5c3d24, woman: true, cloth: 0xf5f1e6, trim: 0x2f5fb3, scale: 0.6 });
    this.sit(this.weaverGirl, h0.x - 1.8, h0.z + 1.6, GreecePlay.face(h0.x - 1.8, h0.z + 1.6, h0.x + 1.4, h0.z + 0.9));
    obstacles.push(box(h0.x - 1.8, h0.z + 1.6, 0.4));
    this.things.push(this.personTap(this.weaverGirl, () => ['Olá! Vens brincar comigo?', 'A água da nossa casa vem do poço!']));
    // the well's bucket, hanging from the bar (tap the well = it goes down and comes up full)
    const wx = h0.x + 1.4;
    const wz = h0.z + 0.9;
    this.bucket = new THREE.Group();
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.45, 4), mat(0xc9b48a));
    rope.position.y = 0.22;
    this.bucket.add(rope);
    const pail = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.24, 10), mat(0x8a6a44));
    this.bucket.add(pail);
    this.bucket.position.set(wx, 1.15, wz);
    this.root.add(this.bucket);
    const wellHit = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 1.8, 10), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    wellHit.position.set(wx, 0.9, wz);
    this.root.add(wellHit);
    this.things.push({
      object: wellHit,
      position: new THREE.Vector3(wx, 0, wz),
      radius: 1.9,
      requiresClick: true,
      interact: () => {
        if (this.wellT < 0) {
          this.wellT = 0;
          this.onceNow('well', ['Um poço!', 'A água para beber e para cozinhar vinha do poço, no pátio da casa.']);
        }
        return false;
      },
    });

    // house 1: grandfather on the bench under the porch, two children playing knucklebones, the family altar
    const h1 = COURT_HOUSES[1];
    this.grandpa = greek({ skin: 0xd9a77c, hair: 0xdee2e6, beard: 0xdee2e6, cloth: 0xc9d6e8, trim: 0x8a6a44 });
    this.sit(this.grandpa, h1.x + 1.1, h1.z - c + 0.55, Math.PI, 0.42);
    obstacles.push({ minX: h1.x + 0.3, maxX: h1.x + 1.9, minZ: h1.z - c + 0.2, maxZ: h1.z - c + 1.0, height: 1.4 });
    this.things.push(this.personTap(this.grandpa, () => ['Olá! Eu sou o avô desta casa.', 'Aqui vivem os avós, os pais e os netos, todos juntos.']));
    const kx = h1.x + 0.9;
    const kz = h1.z + 1.0;
    for (const s of [-1, 1]) {
      const kid = greek({ skin: s < 0 ? 0xe0b48c : 0xc68b5e, hair: s < 0 ? 0x8a5a2b : 0x111111, woman: s > 0, cloth: s < 0 ? 0xf5f1e6 : 0xe8d27a, trim: 0x2f5fb3, short: true, scale: 0.6 });
      const x = kx + s * 0.75;
      this.sit(kid, x, kz, GreecePlay.face(x, kz, kx, kz));
      this.kbKids.push(kid);
    }
    obstacles.push({ minX: kx - 1.1, maxX: kx + 1.1, minZ: kz - 0.4, maxZ: kz + 0.4, height: 1.0 });
    for (let k = 0; k < 5; k++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.1), mat(0xf3ead8));
      const x = kx + (k - 2) * 0.09;
      const z = kz + ((k * 37) % 5) * 0.03 - 0.06;
      m.position.set(x, 0.05, z);
      this.root.add(m);
      this.bones.push({ m, x, z });
    }
    const kidsHit = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.0, 1.0), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    kidsHit.position.set(kx, 0.5, kz);
    this.root.add(kidsHit);
    this.things.push({
      object: kidsHit,
      position: new THREE.Vector3(kx, 0, kz + 0.9),
      radius: 2.0,
      keepClear: 1.2,
      requiresClick: true,
      interact: () => {
        if (this.bonesT < 0) {
          this.bonesT = 0;
          const first = !this.told.has('bones');
          this.told.add('bones');
          this.tell(first ? ['Estamos a jogar aos ossinhos!', 'Atira-se um ao ar e apanham-se os outros. É como o jogo das pedrinhas!'] : ['Apanhei três!']);
        }
        return false;
      },
    });
    // the family altar: tap = the little flame flares up
    const ax = h1.x - 1.3;
    const az = h1.z + 1.0;
    const altarHit = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.3, 0.9), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    altarHit.position.set(ax, 0.65, az);
    this.root.add(altarHit);
    this.things.push({
      object: altarHit,
      position: new THREE.Vector3(ax, 0, az + 1.0),
      radius: 1.8,
      requiresClick: true,
      interact: () => {
        this.flareT = 0;
        noise(0.4, 900, 0.05);
        this.tell(['É o altar da família.', 'Aqui as famílias gregas faziam oferendas aos seus deuses.']);
        return false;
      },
    });
  }

  // ------------------------------------------------------------------ the bathhouse
  private buildBathhouse(): void {
    // three bathers in their tubs, facing the middle, arms resting on the rim
    BATHER_TUBS.forEach((k, n) => {
      const at = tubAt(k);
      const f = greek({ skin: [0xd9a77c, 0xe0b48c, 0xc68b5e][n], hair: [0x3b2a1a, 0x8a5a2b, 0xdee2e6][n], beard: n === 2 ? 0xdee2e6 : undefined, woman: n === 1, cloth: [0xf5f1e6, 0xe8c9c9, 0xc9d6e8][n], trim: 0x2f5fb3 });
      this.sit(f, at.x, at.z, GreecePlay.face(at.x, at.z, BATH_C.x, BATH_C.z), 0.15);
      f.armL.rotation.z = -0.7;
      f.armR.rotation.z = 0.7;
      this.bathers.push(f);
      this.things.push(this.personTap(f, () => [['Que água boa!', 'Olá! A água está quentinha!', 'Ahhh… que bom!'][n]], 2.0));
    });
    // the bath attendant, with a jug of warm water; she waits by the basin at the door
    this.attendant = greek({ skin: 0xc68b5e, hair: 0x2b1d12, woman: true, cloth: 0xe9e2d0, trim: 0xb03a2e });
    const jug = amphora(0xc2652a);
    jug.scale.setScalar(0.55);
    jug.position.set(0, -0.72, 0);
    this.attendant.armR.add(jug);
    const home = new THREE.Vector3(LOUTERION.x - 1.0, 0, LOUTERION.z);
    this.attHome.a = Math.atan2(home.z - BATH_C.z, home.x - BATH_C.x);
    this.attHome.r = Math.hypot(home.x - BATH_C.x, home.z - BATH_C.z);
    this.attA = this.attHome.a;
    this.attR = this.attHome.r;
    this.place(this.attendant, home.x, home.z, GreecePlay.face(home.x, home.z, BATHS.x1, BATHS.door), null);
    this.things.push(this.personTap(this.attendant, () => [this.girl('Bem-vinda à casa dos banhos!', 'Bem-vindo à casa dos banhos!'), 'Senta-te numa banheira livre. Eu deito-te água morna por cima.']));
    // the basin by the door: tap = she washes her hands and face
    const L = LOUTERION;
    const bHit = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 1.3, 10), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    bHit.position.set(L.x, 0.65, L.z);
    this.root.add(bHit);
    this.things.push({
      object: bHit,
      position: new THREE.Vector3(L.x, 0, L.z + 1.0),
      radius: 1.7,
      requiresClick: true,
      interact: () => {
        this.burst(new THREE.Vector3(L.x, 1.15, L.z), 8, 0xd0ebff, 1.4, 0.3);
        noise(0.5, 2200, 0.05);
        this.tell(['Primeiro lava-se a cara e as mãos!']);
        return false;
      },
    });
    // her tubs: tap one, or Enter beside it
    for (const k of HER_TUBS) {
      const at = tubAt(k);
      const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 1.1, 10), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
      hit.position.set(at.x, 0.55, at.z);
      this.root.add(hit);
      this.things.push({
        object: hit,
        position: tubAt(k, BATH_C.r - 1.2),
        radius: 1.5,
        requiresClick: true,
        seat: this.tub,
        interact: () => !this.tub.active,
      });
    }
    // steam over the warm water
    for (let i = 0; i < BATH_TUBS.length; i++) {
      const at = tubAt(i);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.puff, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
      s.position.set(at.x, 0.5 + Math.random() * 1.5, at.z);
      s.scale.setScalar(0.8);
      this.root.add(s);
      this.steam.push(s);
    }
  }
  bathIn(i: number): void {
    this.bathTick = 0;
    this.pourT = 3;
    tone(220, 0, 0.25, 'triangle', 0.05);
    [392, 494, 587].forEach((f, k) => tone(f, 0.15 + k * 0.1, 0.3, 'sine', 0.04));
    noise(0.5, 600, 0.06);
    feel('spa');
    void i;
    this.onceNow('bath', ['Que água quentinha!', 'Os gregos tomavam banho sentados em banheiras de barro.', 'A ajudante deita-te água morna por cima!']);
  }
  bathOut(): void {
    this.attendant.armR.rotation.x = 0;
  }
  /** The attendant walks round the ring (outside the tubs) to her tub and pours warm water over her now and then. */
  private updateBaths(dt: number, paused: boolean): void {
    this.steam.forEach((s, i) => {
      s.position.y += dt * 0.35;
      const k = (s.position.y - 0.5) / 2;
      s.material.opacity = 0.25 * Math.sin(Math.min(1, Math.max(0, k)) * Math.PI);
      if (s.position.y > 2.5) s.position.y = 0.5 + (i % 3) * 0.1;
    });
    this.bathers.forEach((b, i) => (b.head.rotation.y = Math.sin(this.t * 0.4 + i * 2) * 0.35));
    if (paused) return;
    const RING = BATH_C.r + 1.15;
    const want = this.tub.active ? { a: BATH_TUBS[this.tub.i], r: RING } : this.attHome;
    const a = this.attendant;
    let moving = false;
    const da = Math.atan2(Math.sin(want.a - this.attA), Math.cos(want.a - this.attA));
    if (Math.abs(da) > 0.02) {
      // first out to (or in to) the ring, then round it
      if (Math.abs(this.attR - RING) > 0.03) this.attR += Math.sign(RING - this.attR) * Math.min(Math.abs(RING - this.attR), 1.3 * dt);
      else this.attA += Math.sign(da) * Math.min(Math.abs(da), (1.3 / RING) * dt);
      moving = true;
    } else if (Math.abs(this.attR - want.r) > 0.03) {
      this.attR += Math.sign(want.r - this.attR) * Math.min(Math.abs(want.r - this.attR), 1.3 * dt);
      moving = true;
    }
    const prev = a.group.position.clone();
    a.group.position.set(BATH_C.x + Math.cos(this.attA) * this.attR, 0, BATH_C.z + Math.sin(this.attA) * this.attR);
    if (moving) {
      const d = a.group.position.clone().sub(prev);
      if (d.lengthSq() > 1e-6) a.group.rotation.y = Math.atan2(-d.x, -d.z);
      a.legL.rotation.x = Math.sin(this.t * 8) * 0.5;
      a.legR.rotation.x = -Math.sin(this.t * 8) * 0.5;
      a.armR.rotation.x = 0;
    } else {
      a.legL.rotation.x = a.legR.rotation.x = 0;
      if (this.tub.active) {
        a.group.rotation.y = GreecePlay.face(a.group.position.x, a.group.position.z, BATH_C.x, BATH_C.z);
        // pour: the jug goes up over her head, water splashes down
        this.pourT -= dt;
        if (this.pourT <= 0) {
          this.pourT = 7;
          const at = tubAt(this.tub.i);
          this.burst(at.clone().setY(1.5), 14, 0xd0ebff, 1.2, 0.3);
          noise(1.2, 1800, 0.06);
          noise(0.8, 700, 0.04, 0.7, 0.3);
        }
        const k = this.pourT > 5.8 ? 1 : this.pourT > 5.2 ? (this.pourT - 5.2) / 0.6 : 0;
        a.armR.rotation.x = 0.4 + k * 1.9;
      } else a.group.rotation.y = GreecePlay.face(a.group.position.x, a.group.position.z, BATHS.x1, BATHS.door);
    }
    if (this.tub.active) {
      this.bathTick += dt;
      if (this.bathTick >= 10) {
        this.bathTick = 0;
        feel('spaTick');
      }
    }
  }
  private updateHouses(dt: number, paused: boolean): void {
    const p = this.ctx.player;
    for (const h of COURT_HOUSES) {
      if (Math.abs(p.x - h.x) < COURT_HALF && Math.abs(p.z - h.z) < COURT_HALF) this.once('gre:casa', ['Uma casa grega!', 'Os quartos ficavam à volta de um pátio aberto, no meio da casa.']);
    }
    if (p.x > BATHS.x0 && p.x < BATHS.x1 && p.z > BATHS.z0 && p.z < BATHS.z1) this.once('gre:banhos', ['A casa dos banhos!', 'Os gregos vinham aqui lavar-se.', 'Toca numa banheira livre para tomares banho.']);
    if (paused) return;
    // the weaver's hands go to and fro; the knucklebones children rock
    this.weaver.armL.rotation.x = 1.3 + Math.sin(this.t * 2.2) * 0.25;
    this.weaver.armR.rotation.x = 1.3 - Math.sin(this.t * 2.2) * 0.25;
    this.kbKids.forEach((k, i) => (k.head.rotation.x = 0.25 + Math.sin(this.t * 1.5 + i) * 0.08));
    // the well's bucket goes down and comes back up full
    if (this.wellT >= 0) {
      this.wellT += dt;
      const u = this.wellT / 2.6;
      this.bucket.position.y = 1.15 - Math.sin(Math.min(1, u) * Math.PI) * 0.85;
      if (this.wellT - dt < 1.3 && this.wellT >= 1.3) noise(0.5, 900, 0.06);
      if (u >= 1) {
        this.wellT = -1;
        this.bucket.position.y = 1.15;
        this.burst(this.bucket.position.clone(), 5, 0xd0ebff, 0.8, 0.2);
      }
    }
    // knucklebones: up in the air, a clack as they land
    if (this.bonesT >= 0) {
      this.bonesT += dt;
      const u = this.bonesT / 1.1;
      this.bones.forEach((b, i) => {
        const h = Math.sin(Math.min(1, u) * Math.PI) * (0.5 + (i % 3) * 0.15);
        b.m.position.set(b.x + Math.sin(i * 2.3) * 0.12 * u, 0.05 + h, b.z + Math.cos(i * 1.7) * 0.1 * u);
        b.m.rotation.x += dt * (6 + i);
      });
      this.kbKids[0].armR.rotation.x = u < 1 ? 1.2 : 0;
      if (u >= 1) {
        this.bonesT = -1;
        this.bones.forEach((b) => b.m.rotation.set(0, 0, 0));
        [0, 0.06, 0.13].forEach((d) => tone(1400, d, 0.05, 'square', 0.03));
      }
    }
    // the altar's flame
    if (this.altarFlame) {
      const f = this.flareT >= 0 ? 1 + Math.max(0, 1 - this.flareT / 1.5) * 1.5 : 1;
      if (this.flareT >= 0) {
        this.flareT += dt;
        if (this.flareT > 1.5) this.flareT = -1;
      }
      this.altarFlame.scale.set(f, f * (1 + Math.sin(this.t * 11) * 0.12), f);
    }
  }

  // ------------------------------------------------------------------ agora
  private buildAgora(obstacles: Obstacle[]): void {
    // Socrates talking to three young people sitting on the ground
    const S = SOCRATES;
    this.place(this.socrates, S.x, S.z, GreecePlay.face(S.x, S.z, S.x, S.z + 5), obstacles, 0.6);
    const colors = [0xe9e2d0, 0xc9d6e8, 0xe8c9c9];
    for (let i = 0; i < 3; i++) {
      const a = -0.7 + i * 0.7;
      const x = S.x + Math.sin(a) * 2.2;
      const z = S.z + Math.cos(a) * 2.2;
      const st = greek({ skin: [0xe0b48c, 0xd9a77c, 0xc68b5e][i], hair: [0x3b2a1a, 0x8a5a2b, 0x111111][i], cloth: colors[i], trim: 0x8a6a44, woman: i === 1, short: true });
      this.sit(st, x, z, GreecePlay.face(x, z, S.x, S.z));
      obstacles.push(box(x, z, 0.5));
      this.students.push(st);
    }
    let sTalk = 0;
    this.things.push(
      this.personTap(this.socrates, () => {
        sTalk++;
        return sTalk % 2
          ? ['Olá! Eu sou o Sócrates, um filósofo.', 'Um filósofo gosta muito de pensar e de fazer perguntas.', 'Eu digo sempre: só sei que nada sei!', 'Quer dizer: há sempre coisas novas para aprender.']
          : ['Sabes porque faço tantas perguntas?', 'Porque perguntando é que se aprende!'];
      }),
    );
    addNoSpawnZone({ minX: S.x - 3.5, maxX: S.x + 3.5, minZ: S.z - 2, maxZ: S.z + 3.5 });

    // two market stalls: olives and figs
    const goods: { dx: number; kind: 'olives' | 'figs'; awning: number }[] = [
      { dx: -2, kind: 'olives', awning: 0x2f5fb3 },
      { dx: 2, kind: 'figs', awning: 0xb03a2e },
    ];
    const wood = mat(0x8a6a44);
    for (const st of goods) {
      const x = STALLS.x + st.dx;
      const z = STALLS.z;
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      const counter = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.9, 0.9), mat(0xd9c08f));
      counter.position.y = 0.45;
      g.add(counter);
      for (const [px, pz] of [[-0.85, -0.4], [0.85, -0.4], [-0.85, -1.4], [0.85, -1.4]]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.3, 5), wood);
        post.position.set(px, 1.15, pz);
        g.add(post);
      }
      const roof = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.06, 1.6), mat(st.awning));
      roof.position.set(0, 2.3, -0.8);
      g.add(roof);
      for (let k = 0; k < 3; k++) {
        const it = st.kind === 'olives' ? olivesModel() : figsModel();
        it.scale.setScalar(2.2);
        it.position.set(-0.55 + k * 0.55, 0.9, 0);
        g.add(it);
      }
      const amph = amphora(st.kind === 'olives' ? 0x8a4f2a : 0xc2652a);
      amph.position.set(1.15, 0, 0.1);
      g.add(amph);
      this.root.add(g);
      obstacles.push({ minX: x - 0.95, maxX: x + 0.95, minZ: z - 1.5, maxZ: z + 0.5, height: 1.0 });
      const seller = greek({ skin: [0xd9a77c, 0xe0b48c][this.sellers.length], hair: 0x3b2a1a, woman: st.kind === 'figs', trim: st.awning });
      seller.group.position.set(x, 0, z - 1.0);
      seller.group.rotation.y = Math.PI; // facing +Z (her side)
      this.root.add(seller.group);
      this.sellers.push(seller);
      const cost = st.kind === 'olives' ? OLIVES_COST : FIGS_COST;
      this.things.push({
        object: g,
        position: new THREE.Vector3(x, 0, z + 1.2),
        radius: 1.8,
        requiresClick: true,
        interact: () => {
          if (this.ctx.coins() < cost) {
            nope();
            this.shakeHead(seller);
            this.tell([st.kind === 'olives' ? 'As azeitonas custam uma moeda.' : 'Os figos custam uma moeda.']);
            return false;
          }
          this.ctx.addCoins(-cost);
          feel('shop');
          this.wave(seller);
          [659, 784].forEach((f, i) => tone(f, i * 0.09, 0.12, 'triangle', 0.05));
          this.ctx.give(st.kind === 'olives' ? 'azeitonas' : 'figos-gregos');
          this.tell([st.kind === 'olives' ? 'Azeitonas das oliveiras de Atenas! Toca nelas para comer.' : 'Figos doces! Toca neles para comer.']);
          return true;
        },
      });
    }
    addNoSpawnZone({ minX: STALLS.x - 4, maxX: STALLS.x + 4, minZ: STALLS.z - 3, maxZ: STALLS.z + 3 });

    // the potter: a wheel, a stool, a shelf of black-figure vases
    const P = POTTER;
    this.sit(this.potter, P.x - 1.0, P.z, GreecePlay.face(P.x - 1.0, P.z, P.x + 1, P.z), 0.45);
    const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.45, 8), wood);
    stool.position.set(P.x - 1.0, 0.22, P.z);
    this.root.add(stool);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.08, 16), mat(0x6b4f35));
    wheel.position.set(P.x, 0.6, P.z);
    this.root.add(wheel);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.6, 6), wood);
    leg.position.set(P.x, 0.3, P.z);
    this.root.add(leg);
    this.potVase.position.set(P.x, 0.64, P.z);
    this.potVase.scale.set(1, 0.01, 1);
    this.potVase.visible = false;
    this.root.add(this.potVase);
    obstacles.push(box(P.x - 0.4, P.z, 0.9));
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 3), wood);
    shelf.position.set(P.x - 0.5, 1.0, P.z - 2.6);
    shelf.rotation.y = Math.PI / 2;
    this.root.add(shelf);
    for (let k = 0; k < 5; k++) {
      const v = vaseModel();
      v.scale.setScalar(0.6);
      v.position.set(P.x - 1.6 + k * 0.55, 1.03, P.z - 2.6);
      v.visible = k < 2;
      this.root.add(v);
      this.shelf.push(v);
    }
    this.shelfN = 2;
    obstacles.push({ minX: P.x - 2, maxX: P.x + 1, minZ: P.z - 2.9, maxZ: P.z - 2.3 });
    const shelfLegs = new THREE.Mesh(new THREE.BoxGeometry(3, 1.0, 0.4), mat(0x8a6a44));
    shelfLegs.position.set(P.x - 0.5, 0.5, P.z - 2.6);
    this.root.add(shelfLegs);
    this.things.push(
      {
        object: wheel,
        position: new THREE.Vector3(P.x + 0.9, 0, P.z),
        radius: 1.8,
        requiresClick: true,
        interact: () => {
          this.makeVase();
          return false;
        },
      },
      this.personTap(this.potter, () => ['Sou oleiro. Faço vasos de barro na roda.', 'Depois pinto-os com figuras pretas. Toca na roda!']),
    );
    addNoSpawnZone({ minX: P.x - 3, maxX: P.x + 2.5, minZ: P.z - 3.5, maxZ: P.z + 2 });
  }
  private makeVase(): void {
    if (this.potting >= 0) return;
    this.potting = 0;
    this.potVase.visible = true;
    noise(2.4, 300, 0.04, 2); // the wheel turning
    if (!this.flag('gre:pot')) {
      this.ctx.setFlag('gre:pot', 1);
      this.tell(['Estás a fazer um vaso!', 'Os gregos pintavam atletas e histórias nos vasos.']);
      setTimeout(() => {
        this.ctx.addCoins(POT_REWARD);
        tone(784, 0, 0.1, 'triangle', 0.05);
        this.tell([`Que vaso tão bonito! O oleiro dá-te ${POT_REWARD} moeda.`]);
      }, 2700);
    }
  }

  // ------------------------------------------------------------------ theatre
  private buildTheatre(obstacles: Obstacle[]): void {
    const T = THEATRE;
    // the ticket booth, east of the stage building, with its seller
    const bx = T.x + 12;
    const bz = 19;
    const counter = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.0, 1.8), mat(0xd9c08f));
    counter.position.set(bx, 0.5, bz);
    this.root.add(counter);
    const awn = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 2.2), mat(0xb03a2e));
    awn.position.set(bx - 0.3, 2.3, bz);
    this.root.add(awn);
    for (const dz of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.3, 5), mat(0x8a6a44));
      post.position.set(bx - 0.9, 1.15, bz + dz);
      this.root.add(post);
    }
    for (let k = 0; k < 2; k++) {
      const m = theatreMaskModel(k ? 0x9cc3e6 : 0xf3ead8, k === 1);
      m.scale.setScalar(1.6);
      m.rotation.y = Math.PI / 2;
      m.position.set(bx + 0.47, 1.0, bz - 0.4 + k * 0.8);
      this.root.add(m);
    }
    this.place(this.booth, bx - 0.9, bz, GreecePlay.face(bx - 0.9, bz, bx + 4, bz), null);
    obstacles.push({ minX: bx - 1.3, maxX: bx + 0.45, minZ: bz - 1.1, maxZ: bz + 1.1 });
    this.things.push({
      object: counter,
      position: new THREE.Vector3(bx + 1.4, 0, bz),
      radius: 1.9,
      requiresClick: true,
      interact: () => {
        if (this.ticket) {
          this.tell(['Já tens bilhete! Senta-te na primeira fila.']);
          return false;
        }
        if (this.ctx.coins() < TICKET_COST) {
          nope();
          this.shakeHead(this.booth);
          this.tell(['O bilhete do teatro custa duas moedas.']);
          return false;
        }
        this.ctx.addCoins(-TICKET_COST);
        this.ticket = true;
        feel('shop');
        this.wave(this.booth);
        [659, 784, 988].forEach((f, i) => tone(f, i * 0.09, 0.12, 'triangle', 0.05));
        this.tell(['Aqui está o teu bilhete!', 'Agora senta-te na primeira fila, à frente do palco.']);
        return true;
      },
    });
    addNoSpawnZone({ minX: bx - 2, maxX: bx + 3, minZ: bz - 2, maxZ: bz + 2 });

    // her seats: tap the seats (or Enter in front of them)
    const hit = new THREE.Mesh(new THREE.BoxGeometry(20, 2.8, 9), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    hit.position.set(T.x, 1.4, T.z + T.r0 + 4.5);
    this.root.add(hit);
    this.things.push({
      object: hit,
      position: new THREE.Vector3(T.x, 0, T.z + T.r0 - 1.0),
      radius: 2.6,
      requiresClick: true,
      seat: this.seat,
      interact: () => {
        if (this.seat.active) return false;
        if (!this.ticket) {
          nope();
          this.tell(['Primeiro compra o bilhete, na bilheteira ao lado do palco.']);
          return false;
        }
        this.ticket = false;
        return true;
      },
    });

    // the audience on the stone seats (not on her seats)
    const r = rng(61);
    for (let i = 0; i < 16; i++) {
      const row = Math.floor(r() * 5);
      let a = 0.12 * Math.PI + r() * 0.76 * Math.PI;
      if (row === 0 && Math.abs(a - Math.PI / 2) < 0.42) a += a < Math.PI / 2 ? -0.45 : 0.45;
      const rr = T.r0 + (row + 0.5) * T.rowW;
      const x = T.x + Math.cos(a) * rr;
      const z = T.z + Math.sin(a) * rr;
      const f = greek({ skin: [0xe0b48c, 0xd9a77c, 0xc68b5e, 0xf0c8a0][i % 4], hair: [0x3b2a1a, 0x111111, 0x8a5a2b, 0xdee2e6][i % 4], woman: i % 2 === 0, cloth: [0xf5f1e6, 0xc9d6e8, 0xe8c9c9, 0xd8e8c9][i % 4], trim: [0x2f5fb3, 0xb03a2e, 0x2b8a3e][i % 3], beard: i % 4 === 1 ? 0x111111 : undefined });
      this.sit(f, x, z, GreecePlay.face(x, z, T.x, STAGE_Z), (row + 1) * T.rowH);
      this.audience.push(f);
    }

    // the actors: the hare, the tortoise and the chorus, with masks
    const hare = greek({ skin: 0xd9a77c, hair: 0x3b2a1a, cloth: 0xb08a5c, trim: 0x6b4f35, short: true });
    const tort = greek({ skin: 0xc68b5e, hair: 0x111111, cloth: 0x5c940d, trim: 0x2b5a1e, short: true });
    const chorus = greek({ skin: 0xe0b48c, hair: 0x6b6b6b, cloth: 0xf5f1e6, trim: 0xb03a2e });
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x3d6b1e));
    shell.rotation.x = -Math.PI / 2;
    shell.position.set(0, 1.25, 0.25);
    tort.body.add(shell);
    const masks = [this.actorMask(0xc9a46b, true), this.actorMask(0x8fbf3a, false), this.actorMask(0xf3ead8, false)];
    [hare, tort, chorus].forEach((f, i) => {
      f.head.add(masks[i]);
      this.root.add(f.group);
      this.actors.push({ f, mask: masks[i] });
    });
    this.placeActorsBackstage();
    // the masks basket behind the stage building
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.35, 0.5, 12), mat(0xc9b26b));
    basket.position.set(MASKS_AT.x, 0.25, MASKS_AT.z);
    this.root.add(basket);
    for (let k = 0; k < 3; k++) {
      const m = theatreMaskModel([0xf3ead8, 0x9cc3e6, 0xf2c94c][k], k === 1);
      m.scale.setScalar(1.3);
      m.rotation.x = -0.9;
      m.position.set(MASKS_AT.x - 0.18 + k * 0.18, 0.45, MASKS_AT.z + (k - 1) * 0.1);
      this.root.add(m);
    }
    obstacles.push(box(MASKS_AT.x, MASKS_AT.z, 0.5));
    this.things.push({
      object: basket,
      position: new THREE.Vector3(MASKS_AT.x, 0, MASKS_AT.z - 1.2),
      radius: 2,
      requiresClick: true,
      interact: () => {
        if (this.flag('gre:masks')) {
          this.tell(['Os atores já têm as máscaras. Obrigado!']);
          return false;
        }
        this.ctx.setFlag('gre:masks', 1);
        this.ctx.addCoins(MASKS_REWARD);
        feel('kind');
        for (const a of this.actors) this.wave(a.f);
        [523, 659, 784].forEach((f, i) => tone(f, i * 0.1, 0.15, 'triangle', 0.05));
        this.tell(['Deste as máscaras aos atores!', 'Sem máscaras não há teatro grego.', `Os atores dão-te ${MASKS_REWARD} moedas.`]);
        return false;
      },
    });
    // the mask treasure on the front edge of the stage
    this.placeTreasure('mascara', theatreMaskModel(), 2.4, T.x + 3, STAGE.z1 - 0.2, STAGE_Y);
  }
  private actorMask(color: number, ears: boolean): THREE.Group {
    const m = theatreMaskModel(color);
    m.scale.setScalar(1.9);
    m.rotation.y = Math.PI; // the folk face −Z
    m.position.set(0, -0.4, -0.26);
    if (ears) {
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.35, 6), mat(color));
        ear.position.set(s * 0.08, 0.5, 0);
        ear.rotation.z = s * -0.2;
        m.add(ear);
      }
    }
    return m;
  }
  /** Between plays the actors wait behind the stage building, by the masks basket. */
  private placeActorsBackstage(): void {
    this.actors.forEach((a, i) => {
      const x = MASKS_AT.x - 2.5 + i * 1.3;
      a.f.group.position.set(x, 0, MASKS_AT.z - 1.6);
      a.f.group.rotation.set(0, Math.PI, 0);
      a.f.body.rotation.set(0, 0, 0);
      a.mask.visible = this.flag('gre:masks') > 0;
    });
  }
  nearestSeat(p: THREE.Vector3): number {
    let best = 0;
    let bd = Infinity;
    HER_SEATS.forEach((a, i) => {
      const d = Math.hypot(THEATRE.x + Math.cos(a) * SEAT_R - p.x, THEATRE.z + Math.sin(a) * SEAT_R - p.z);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return best;
  }
  seatPose(i: number): { pos: THREE.Vector3; heading: number; tilt: number } {
    const a = HER_SEATS[i] ?? Math.PI / 2;
    const x = THEATRE.x + Math.cos(a) * SEAT_R;
    const z = THEATRE.z + Math.sin(a) * SEAT_R;
    return { pos: new THREE.Vector3(x, THEATRE.rowH, z), heading: Math.atan2(-(THEATRE.x - x), -(STAGE_Z - z)), tilt: 0 };
  }
  sitDown(): void {
    feel('play');
    this.camSnap = 0.4; // look at the stage over her shoulder
    if (this.playT < 0) {
      this.nextPlay = Math.min(this.nextPlay, this.t + 5);
      this.tell(['A peça vai começar!', 'Chama-se: a lebre e a tartaruga.']);
    }
  }
  standUp(): void {
    /* the ticket was used: another show needs another ticket */
  }
  /** She is watching the play (no idle pause meanwhile; main.ts). */
  watching(): boolean {
    return this.seat.active || this.tub.active;
  }

  // ------------------------------------------------------------------ the games
  private buildGames(obstacles: Obstacle[]): void {
    const S = STAD;
    // three athletes at the start, stretching
    for (let i = 0; i < 3; i++) {
      const f = greek({ skin: [0xc68b5e, 0xe0b48c, 0xa8714a][i], hair: [0x111111, 0x8a5a2b, 0x3b2a1a][i], cloth: [0xf5f1e6, 0xe8c9c9, 0xc9d6e8][i], trim: 0xb03a2e, short: true, band: [0xb03a2e, 0x2f5fb3, 0x2b8a3e][i] });
      this.root.add(f.group);
      this.athletes.push({ f, x: S.start - 0.4, v: 0, lane: RACE_LANES[i] });
    }
    this.athletesHome();
    // the judge by the start, in a purple robe
    this.place(this.judge, S.start + 1.5, S.z - S.half + 0.6, GreecePlay.face(S.start + 1.5, S.z - S.half + 0.6, S.start + 1.5, S.z), null);
    this.things.push(
      this.personTap(this.judge, () =>
        this.allEvents()
          ? ['Ganhaste as três provas! És campeã de verdade!'.replace('campeã', this.girl('campeã', 'campeão'))]
          : ['Sou o juiz dos Jogos.', 'Ganha a corrida, o salto e o disco e dou-te a coroa de oliveira!'],
      ),
    );
    // fans on the stands
    const r = rng(73);
    for (let i = 0; i < 14; i++) {
      const s = i % 2 ? 1 : -1;
      const x = S.x0 + 4 + r() * (S.x1 - S.x0 - 8);
      const z = S.z + s * (S.half + S.bank - 0.6);
      const f = greek({ skin: [0xe0b48c, 0xd9a77c, 0xc68b5e, 0xf0c8a0][i % 4], hair: [0x3b2a1a, 0x111111, 0x8a5a2b][i % 3], woman: i % 3 === 0, cloth: [0xf5f1e6, 0xc9d6e8, 0xe8c9c9][i % 3], trim: 0x2f5fb3 });
      this.place(f, x, z, GreecePlay.face(x, z, x, S.z), null, 0, 1.35); // on the top step of the stone stands
      this.fans.push(f);
    }
    // the race: the green start zone in her lane (stand there = she goes to the line)
    this.things.push({
      object: this.marker(S.start - 1.25, S.z),
      position: new THREE.Vector3(S.start - 1.25, 0, S.z),
      radius: 1.4,
      seat: this.raceSpot,
      interact: () => {
        if (this.race !== 'idle') {
          this.tell(['Espera: os atletas estão a voltar para a partida.']);
          return false;
        }
        return true;
      },
    });
    // the long jump: the start of the run-up; the red mark to beat
    const J = JUMP;
    const mark = peg(0xe03131);
    mark.position.set(J.board + JUMP_MARK, 0, J.z + J.half + 0.4);
    this.root.add(mark);
    const markLine = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, J.half * 2 + 0.6), mat(0xe03131));
    markLine.position.set(J.board + JUMP_MARK, 0.05, J.z);
    this.root.add(markLine);
    this.jumpPeg.visible = false;
    this.root.add(this.jumpPeg);
    const jumpJudge = greek({ skin: 0xd9a77c, hair: 0x111111, beard: 0x111111, cloth: 0x7a4f9c, trim: 0xf2c94c });
    this.place(jumpJudge, J.board + 1.5, J.z - J.half - 1.6, GreecePlay.face(J.board + 1.5, J.z - J.half - 1.6, J.board + 1.5, J.z), obstacles, 0.5);
    // stepping onto the green start zone starts it (Telmo 2026-12-13: "indo para a posição correta, zona a verde")
    this.things.push({
      object: this.marker(J.x0 - 1.4, J.z),
      position: new THREE.Vector3(J.x0 - 1.4, 0, J.z),
      radius: 1.6,
      seat: this.jumpSpot,
      interact: () => this.jump === 'idle',
    });
    // the discus: the circle, the flags along the sector, the red mark
    const D = DISCUS;
    for (const s of [-1, 1])
      for (let k = 1; k <= 6; k++) {
        const d = 3 + k * 3.6;
        const x = D.x - Math.sin(s * DISC_SECTOR) * d;
        const z = D.z - Math.cos(s * DISC_SECTOR) * d;
        const f = flagPost(k % 2 ? 0x2f5fb3 : 0xf5f1e6);
        f.position.set(x, 0, z);
        this.root.add(f);
      }
    for (let k = -3; k <= 3; k++) {
      const a = (k / 3) * DISC_SECTOR * 0.95;
      const st = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 4), mat(0xe03131));
      st.scale.y = 0.5;
      st.position.set(D.x - Math.sin(a) * DISC_MARK, 0.06, D.z - Math.cos(a) * DISC_MARK);
      this.root.add(st);
    }
    const dmark = peg(0xe03131);
    dmark.position.set(D.x, 0, D.z - DISC_MARK);
    this.root.add(dmark);
    this.discPeg.visible = false;
    this.root.add(this.discPeg);
    this.discMesh.visible = false;
    this.root.add(this.discMesh);
    // a ribbon on a pole at the front of the circle: the field is that way
    const pole = flagPost(0xf2c94c, 2.2);
    pole.position.set(D.x + 1.8, 0, D.z - 1.6);
    this.root.add(pole);
    obstacles.push(box(D.x + 1.8, D.z - 1.6, 0.15));
    const discJudge = greek({ skin: 0xe0b48c, hair: 0x6b6b6b, beard: 0x6b6b6b, cloth: 0x7a4f9c, trim: 0xf2c94c });
    this.place(discJudge, D.x + 5, D.z - 8, GreecePlay.face(D.x + 5, D.z - 8, D.x, D.z - 8), obstacles, 0.5);
    this.things.push({
      object: this.marker(D.x, D.z),
      position: new THREE.Vector3(D.x, 0, D.z),
      radius: 1.0,
      seat: this.discSpot,
      interact: () => this.disc === 'idle',
    });
  }
  /** An invisible box to tap on (where an event starts: walking onto it also starts it). */
  private marker(x: number, z: number): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.3, 1.2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    m.position.set(x, 0.15, z);
    this.root.add(m);
    return m;
  }
  private athletesHome(): void {
    for (const a of this.athletes) {
      a.x = STAD.start - 0.4;
      a.v = 0;
      a.f.group.position.set(a.x, 0, a.lane);
      a.f.group.rotation.y = -Math.PI / 2; // facing +X, down the track
    }
  }
  private allEvents(): boolean {
    return (['race', 'jump', 'disc'] as const).every((k) => this.flag(`gre:ev:${k}`) > 0);
  }
  /** An event won: +3 the first time; the third one brings the crown. */
  private won(kind: EventKind, lines: string[]): void {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.1, 0.18, 'triangle', 0.06));
    applause(2.5, 0.08);
    this.cheer = 3;
    feel('play');
    if (!this.flag(`gre:ev:${kind}`)) {
      this.ctx.setFlag(`gre:ev:${kind}`, 1);
      this.ctx.addCoins(EVENT_REWARD);
      const n = (['race', 'jump', 'disc'] as const).filter((k) => this.flag(`gre:ev:${k}`) > 0).length;
      this.tell([...lines, `Ganhaste ${EVENT_REWARD} moedas.`, n < 3 ? `Já ganhaste ${n === 1 ? 'uma prova' : 'duas provas'}. Falta${n === 1 ? 'm duas' : ' uma'}!` : 'Ganhaste as três provas!']);
      if (n >= 3 && !this.hasArt('coroa')) this.crownAt = this.t + 4;
    } else this.tell(lines);
  }

  evJoin(kind: EventKind): void {
    this.ctx.stopWalking?.();
    this.camSnap = 0.4;
    if (kind === 'race') {
      this.race = 'set';
      this.raceT = -1;
      this.raceWaited = 0;
      this.onceNow('race', ['A corrida! Quando o juiz disser partida, corre até à meta!', 'Não te mexas antes da partida!']);
    } else if (kind === 'jump') {
      this.jump = 'ready';
      this.jumpT = 0;
      this.jumpX = JUMP.x0;
      this.jumpPeg.visible = false;
      this.onceNow('jump', ['O salto em comprimento! Vais correr sozinha.'.replace('sozinha', this.girl('sozinha', 'sozinho')), 'Quando chegares à tábua branca, toca no ecrã para saltar!', 'Tens de passar a marca vermelha.']);
    } else {
      this.disc = 'ready';
      this.discT = 0;
      this.discAng = -Math.PI / 2;
      this.discPeg.visible = false;
      this.onceNow('disc', ['O lançamento do disco! Vais rodar no círculo.', 'Quando estiveres virada para as bandeirinhas, toca no ecrã!'.replace('virada', this.girl('virada', 'virado')), 'Ouve o sininho: toca quando estás virada para o campo.'.replace('virada', this.girl('virada', 'virado'))]);
    }
  }
  evPose(kind: EventKind): { pos: THREE.Vector3; heading: number } {
    if (kind === 'race') return { pos: new THREE.Vector3(STAD.start - 0.4, 0, STAD.z), heading: -Math.PI / 2 };
    if (kind === 'jump') {
      let y = 0;
      if (this.jump === 'fly') {
        const k = Math.min(1, this.jumpT / 0.75);
        y = Math.sin(k * Math.PI) * 1.0;
      }
      return { pos: new THREE.Vector3(this.jumpX, y, JUMP.z), heading: -Math.PI / 2 };
    }
    return { pos: new THREE.Vector3(DISCUS.x, 0, DISCUS.z), heading: this.disc === 'spin' || this.disc === 'thrown' ? this.discAng : -Math.PI / 2 };
  }
  evTap(kind: EventKind): void {
    if (kind === 'jump' && this.jump === 'run') {
      const d = JUMP.board - this.jumpX;
      if (d < -0.3) return; // already past the board: a "nulo" is coming
      this.ctx.walkAnim(0);
      // forgiving (Telmo 2026-12-13: "não consigo saltar em comprimento"): anywhere within ~3 m of the board beats the
      // red mark (~0.7 s at the run-up speed); further back = a short jump
      const fromBoard = Math.max(0.6, 5.4 - 0.6 * Math.max(0, d));
      this.jumpFrom = this.jumpX;
      this.jumpTo = Math.max(this.jumpX + 1.5, JUMP.board + fromBoard);
      this.jump = 'fly';
      this.jumpT = 0;
      tone(523, 0, 0.12, 'triangle', 0.05);
      return;
    }
    if (kind === 'disc' && this.disc === 'spin') {
      const e = Math.atan2(Math.sin(this.discAng), Math.cos(this.discAng)); // 0 = facing the field (−Z)
      this.discIn = Math.abs(e) < DISC_SECTOR;
      this.discDist = 6 + 16 * Math.max(0, 1 - Math.abs(e) / 1.0);
      this.discFrom.set(DISCUS.x - Math.sin(this.discAng) * 0.5, 1.2, DISCUS.z - Math.cos(this.discAng) * 0.5);
      this.discTo.set(DISCUS.x - Math.sin(this.discAng) * this.discDist, 0.05, DISCUS.z - Math.cos(this.discAng) * this.discDist);
      this.disc = 'thrown';
      this.discT = 0;
      this.discMesh.visible = true;
      noise(0.4, 900, 0.08, 1);
      return;
    }
  }
  evDone(kind: EventKind): boolean {
    if (kind === 'race') return this.race === 'run';
    if (kind === 'jump') return this.jump === 'done';
    return this.disc === 'done';
  }
  evLeave(kind: EventKind): void {
    this.restoreArms();
    if (kind === 'race') {
      if (this.race === 'set') {
        // she moved before "Partida!"
        this.race = 'idle';
        nope();
        this.tell(['Partida falsa! Espera que o juiz diga partida.']);
      }
    } else if (kind === 'jump') {
      this.ctx.walkAnim(0);
      this.jump = 'idle';
    } else this.disc = 'idle';
  }
  evOff(kind: EventKind): THREE.Vector3 {
    if (kind === 'race') return new THREE.Vector3(STAD.start - 0.4, 0, STAD.z);
    if (kind === 'jump') return new THREE.Vector3(Math.max(this.jumpX, JUMP.x0 - 1.7), 0, JUMP.z);
    return new THREE.Vector3(DISCUS.x, 0, DISCUS.z + 1.9);
  }
  /** The guide keeps quiet (no questions, no hints) during the games and the play. */
  busy(): boolean {
    return this.tub.active || this.raceSpot.active || this.race === 'run' || this.jumpSpot.active || this.discSpot.active || this.seat.active || this.playT >= 0 && this.near(THEATRE.x, THEATRE.z, 18);
  }
  /** Inside the Parthenon the camera stays under its roof (main.ts clamps it, like the Egyptian pyramid). */
  cameraBox(): { minX: number; maxX: number; minZ: number; maxZ: number; maxY: number } | null {
    const p = this.ctx.player;
    // in a courtyard house: the camera stays in the open courtyard, under the eaves (not up over the roofs)
    for (const h of COURT_HOUSES) {
      const c = COURT_HALF;
      if (Math.abs(p.x - h.x) < c && p.z > h.z - c && p.z < h.z + c) return { minX: h.x - c + 0.3, maxX: h.x + c - 0.3, minZ: h.z - c + 0.3, maxZ: h.z + c - 0.3, maxY: HOUSE_H - 0.3 };
    }
    if (p.x < PARTH.x0 + 0.3 || p.x > PARTH.x1 - 0.3 || p.z < PARTH.z0 + 0.3 || p.z > PARTH.z1 - 0.3) return null;
    return { minX: PARTH.x0 + 0.4, maxX: PARTH.x1 + 4, minZ: PARTH.z0 + 1.2, maxZ: PARTH.z1 - 1.2, maxY: PARTH_FLOOR + PARTH.colH - 0.3 };
  }
  private poseArms(rotX: number, spread = 0): void {
    const arms = this.ctx.herArms?.() ?? [];
    if (!arms.length) return;
    if (this.posedArms && this.posedArms[0] !== arms[0]) this.posedArms = null;
    if (!this.posedArms) {
      this.posedArms = arms.slice();
      this.armRest = arms.map((a) => a.rotation.clone());
    }
    arms.forEach((a, i) => a.rotation.set(rotX, 0, (i === 0 ? -1 : 1) * spread));
  }
  private restoreArms(): void {
    this.posedArms?.forEach((a, i) => this.armRest[i] && a.rotation.copy(this.armRest[i]));
    this.posedArms = null;
  }

  private updateGames(dt: number, paused: boolean): void {
    if (paused) return;
    const p = this.ctx.player;
    // --- race
    if (this.race === 'set') {
      if (this.raceT < 0) {
        this.raceWaited += dt;
        if (this.silent() || this.raceWaited > 7) this.raceT = 0;
      } else {
        const before = this.raceT;
        this.raceT += dt;
        const at = (s: number) => before < s && this.raceT >= s;
        if (at(0.6)) {
          beep(600);
          chirp(['Preparar!'], 0.9);
        }
        if (at(2.0)) {
          beep(600);
          chirp(['Atenção!'], 0.9);
        }
        if (at(3.4)) {
          beep(1000);
          tone(1500, 0.05, 0.3, 'square', 0.04);
          chirp(['Partida!'], 0.9);
          this.race = 'run';
          this.raceT = 0;
          this.raceWinner = null;
          this.cheer = 2;
        }
      }
      this.judge.armR.rotation.x = this.race === 'set' && this.raceT >= 0 ? 2.6 : 0;
    } else if (this.race === 'run') {
      this.raceT += dt;
      this.judge.armR.rotation.x = 0;
      for (const a of this.athletes) {
        a.v = Math.min(ATHLETE_SPEED * (0.97 + (a.lane % 1) * 0.02), a.v + dt * 9);
        a.x += a.v * dt;
        if (a.x >= STAD.finish && !this.raceWinner) this.raceWinner = 'them';
      }
      const onTrack = Math.abs(p.z - STAD.z) < STAD.half + 0.5;
      if (p.x >= STAD.finish && onTrack && !this.raceWinner) this.raceWinner = 'her';
      if (this.raceWinner) {
        this.race = 'end';
        this.raceT = 0;
        if (this.raceWinner === 'her') this.won('race', [`Chegaste primeiro! Ganhaste a corrida!`]);
        else {
          nope();
          this.tell(['Os atletas chegaram primeiro!', 'Tenta outra vez: corre assim que o juiz disser partida.']);
        }
      } else if (this.raceT > 20 || Math.abs(p.z - STAD.z) > 16) {
        this.race = 'end';
        this.raceT = 0;
      }
    } else if (this.race === 'end') {
      this.raceT += dt;
      for (const a of this.athletes) {
        a.v = Math.max(0, a.v - dt * 6);
        a.x = Math.min(STAD.x1 - 2, a.x + a.v * dt);
      }
      if (this.raceT > 3) this.race = 'back';
    } else if (this.race === 'back') {
      let home = true;
      for (const a of this.athletes) {
        if (a.x > STAD.start - 0.4) {
          a.x = Math.max(STAD.start - 0.4, a.x - 3 * dt);
          home = false;
        }
      }
      if (home) {
        this.race = 'idle';
        this.athletesHome();
      }
    }
    this.athletes.forEach((a, i) => {
      const g = a.f.group;
      g.position.set(a.x, 0, a.lane);
      const back = this.race === 'back' && a.x > STAD.start - 0.4;
      g.rotation.y = back ? Math.PI / 2 : -Math.PI / 2;
      const moving = a.v > 0.2 || back;
      const f = moving ? (back ? 7 : 13) : 0;
      const sw = moving ? Math.sin(this.t * f + i) * (back ? 0.5 : 0.9) : 0;
      a.f.legL.rotation.x = sw;
      a.f.legR.rotation.x = -sw;
      a.f.armL.rotation.x = -sw * 0.8;
      a.f.armR.rotation.x = sw * 0.8;
      a.f.body.rotation.x = moving && !back ? -0.2 : 0; // leaning forward (negative = forward)
      if (!moving && this.race === 'idle') {
        // stretching while they wait: arms up and down
        const k = Math.max(0, Math.sin(this.t * 1.2 + i * 2));
        a.f.armL.rotation.x = a.f.armR.rotation.x = k * 2.8;
      }
    });

    // --- long jump
    if (this.jump === 'ready') {
      this.jumpT += dt;
      if ((this.silent() && this.jumpT > 1.2) || this.jumpT > 8) {
        this.jump = 'run';
        this.jumpT = 0;
        this.ctx.walkAnim(JUMP_RUN);
      }
    } else if (this.jump === 'run') {
      const prevD = JUMP.board - this.jumpX;
      this.jumpX += JUMP_RUN * dt;
      // the moment to jump: a rising "tlim!" as she gets near the board (sound only, no UI)
      if (prevD > 2.6 && JUMP.board - this.jumpX <= 2.6) [784, 1047, 1319].forEach((f, i) => tone(f, i * 0.06, 0.12, 'triangle', 0.06));
      this.ctx.walkAnim(JUMP_RUN);
      if (this.jumpX > JUMP.board + 0.3) {
        // past the board without jumping: "nulo" — she runs into the sand and stops
        this.ctx.walkAnim(0);
        this.jumpNulo = true;
        this.jumpFrom = this.jumpX;
        this.jumpTo = JUMP.board + 1.2;
        this.jump = 'land';
        this.jumpT = 0;
        nope();
        this.tell(['Nulo! Passaste a tábua branca.', 'Salta mesmo antes da tábua!']);
      }
    } else if (this.jump === 'fly') {
      this.jumpT += dt;
      const k = Math.min(1, this.jumpT / 0.75);
      this.jumpX = this.jumpFrom + (this.jumpTo - this.jumpFrom) * k;
      this.poseArms(2.4);
      if (k >= 1) {
        this.jump = 'land';
        this.jumpT = 0;
        this.jumpNulo = false;
        this.burst(new THREE.Vector3(this.jumpX, 0.2, JUMP.z), 10, 0xead9a8, 2, 0.5);
        noise(0.3, 400, 0.12);
        this.jumpPeg.position.set(this.jumpX, 0, JUMP.z - JUMP.half - 0.4);
        this.jumpPeg.visible = true;
        const dist = this.jumpX - JUMP.board;
        if (dist >= JUMP_MARK) this.won('jump', ['Que salto enorme! Passaste a marca vermelha!']);
        else {
          nope();
          this.tell(['Quase! Não chegaste à marca vermelha.', 'Salta mais perto da tábua branca.']);
        }
      }
    } else if (this.jump === 'land') {
      this.jumpT += dt;
      if (this.jumpNulo) this.jumpX = Math.min(this.jumpTo, this.jumpX + JUMP_RUN * dt * Math.max(0, 1 - this.jumpT));
      this.restoreArms();
      if (this.jumpT > 1.4) this.jump = 'done';
    }

    // --- discus
    if (this.disc === 'ready') {
      this.discT += dt;
      if ((this.silent() && this.discT > 1.0) || this.discT > 9) {
        this.disc = 'spin';
        this.discT = 0;
      }
    } else if (this.disc === 'spin') {
      const before = this.discAng;
      this.discAng += SPIN * dt;
      // a soft bell each time she passes facing the field
      const turns = (a: number) => Math.floor((a + Math.PI) / (Math.PI * 2));
      if (turns(this.discAng) !== turns(before)) tone(1320, 0, 0.25, 'sine', 0.05);
      this.poseArms(1.5, 0.5);
    } else if (this.disc === 'thrown') {
      this.discT += dt;
      const k = Math.min(1, this.discT / 1.2);
      this.discMesh.position.lerpVectors(this.discFrom, this.discTo, k);
      this.discMesh.position.y += Math.sin(k * Math.PI) * (2 + this.discDist * 0.15);
      this.discMesh.rotation.y += dt * 20;
      this.restoreArms();
      if (k >= 1 && this.discT < 1.3) {
        this.burst(this.discTo.clone().setY(0.2), 8, 0xd9bf8c, 1.6, 0.45);
        noise(0.25, 220, 0.12);
        this.discPeg.position.set(this.discTo.x + 0.6, 0, this.discTo.z);
        this.discPeg.visible = true;
        this.discT = 1.31;
        if (this.discIn && this.discDist >= DISC_MARK) this.won('disc', ['Que lançamento! O disco passou a marca vermelha!']);
        else if (!this.discIn) {
          nope();
          this.tell(['Fora! O disco tem de cair entre as bandeirinhas.', 'Larga-o quando estiveres virada para o campo.'.replace('virada', this.girl('virada', 'virado'))]);
        } else {
          nope();
          this.tell(['Quase! O disco não chegou à marca vermelha.', 'Larga-o mesmo quando estiveres virada para o campo.'.replace('virada', this.girl('virada', 'virado'))]);
        }
      }
      if (this.discT > 2.6) {
        this.disc = 'done';
        this.discMesh.visible = false;
      }
    }
    if (this.evArms > 0) this.evArms -= dt;

    // fans: they jump and cheer when someone wins, wave during the race
    this.cheer = Math.max(0, this.cheer - dt);
    this.fans.forEach((f, i) => {
      const on = this.cheer > 0 || this.race === 'run';
      f.armL.rotation.x = f.armR.rotation.x = on ? 2.6 + Math.sin(this.t * 10 + i) * 0.3 : 0;
      f.group.position.y = 1.0 + (this.cheer > 0 ? Math.abs(Math.sin(this.t * 8 + i)) * 0.25 : 0);
    });

    // the crown ceremony
    if (this.crownAt > 0 && this.t >= this.crownAt && this.silent()) {
      this.crownAt = -1;
      const crown = crownModel();
      crown.scale.setScalar(2.2);
      crown.position.set(p.x, p.y + 2.6, p.z);
      this.root.add(crown);
      this.burst(crown.position.clone(), 12, 0xb2f2bb, 1.5, 0.35);
      this.ctx.wear('head', 'era-coroa');
      this.award('coroa', crown, ['Os juízes dão-te a coroa de oliveira!', this.girl('És uma campeã olímpica!', 'És um campeão olímpico!')]);
    }
  }

  // ------------------------------------------------------------------ the play: "A lebre e a tartaruga" (Aesop)
  private updatePlay(dt: number, paused: boolean): void {
    if (paused) return;
    if (this.playT < 0) {
      if (this.t >= this.nextPlay) {
        this.playT = 0;
        for (const a of this.actors) a.mask.visible = true;
      }
    }
    const near = this.seat.active || this.near(THEATRE.x, THEATRE.z + 4, 24);
    const sayAt = (s: number, line: string, pitch: number) => {
      if (this.playT - dt < s && this.playT >= s && near) chirp([line], pitch);
    };
    if (this.playT >= 0) {
      this.playT += dt;
      const t = this.playT;
      sayAt(2.2, 'Era uma vez uma lebre muito vaidosa e uma tartaruga!', 0.9);
      sayAt(7, 'Eu sou a mais rápida de todas! Quem quer correr comigo?', 1.5);
      sayAt(12, 'Eu corro contigo!', 0.75);
      sayAt(18.5, 'Estou tão à frente… vou dormir um bocadinho!', 1.5);
      sayAt(23, 'Devagar, devagarinho… sempre em frente!', 0.75);
      sayAt(30.2, 'Oh não! Adormeci!', 1.5);
      sayAt(34, 'Ganhou a tartaruga! Quem não desiste chega lá!', 0.9);
      const at = (s: number) => t - dt < s && t >= s;
      if (near && (at(14.5) || at(21.5) || at(31.5))) {
        laugh();
        this.clap = 1.5;
      }
      if (near && at(38)) {
        applause(4, 0.1);
        this.clap = 4;
      }
      if (at(38) && this.seat.active) this.once('gre:play', ['Esta história é do Esopo, um contador de histórias da Grécia Antiga.']);
      this.poseActors(t);
      if (t > PLAY_LEN) {
        this.playT = -1;
        this.nextPlay = this.t + (this.seat.active ? 8 : PLAY_GAP); // she is still sitting there: another one soon
        this.placeActorsBackstage();
      }
    }
    // the audience claps and bounces with laughter
    this.clap = Math.max(0, this.clap - dt);
    this.audience.forEach((f, i) => {
      f.armL.rotation.x = f.armR.rotation.x = this.clap > 0 ? 1.1 + Math.sin(this.t * 22 + i) * 0.3 : 0.4;
      f.armL.rotation.z = this.clap > 0 ? -0.3 - Math.abs(Math.sin(this.t * 22 + i)) * 0.15 : 0;
      f.armR.rotation.z = this.clap > 0 ? 0.3 + Math.abs(Math.sin(this.t * 22 + i)) * 0.15 : 0;
    });
  }
  /** Where the three actors are at time t of the play (stage coordinates: x across, facing the audience). */
  private poseActors(t: number): void {
    const X = THEATRE.x;
    const front = STAGE_Z + 0.4;
    const lerp = (a: number, b: number, k: number) => a + (b - a) * Math.max(0, Math.min(1, k));
    const set = (i: number, x: number, rotY: number, walking: number, extra?: (f: Folk) => void) => {
      const f = this.actors[i].f;
      f.group.position.set(X + x, STAGE_Y, front);
      f.group.rotation.set(0, rotY, 0);
      f.body.rotation.set(0, 0, 0);
      const sw = walking ? Math.sin(this.t * walking) * 0.6 : 0;
      f.legL.rotation.x = sw;
      f.legR.rotation.x = -sw;
      f.armL.rotation.x = f.armR.rotation.x = 0;
      extra?.(f);
    };
    const AUD = Math.PI; // facing +Z (the audience)
    const RIGHT = -Math.PI / 2; // facing +X
    const bow = (f: Folk) => (f.body.rotation.x = t > 38 && t < 42 ? -0.6 * Math.abs(Math.sin((t - 38) * 1.6)) : 0);
    // the hare
    if (t < 2) set(0, lerp(0, -3, t / 2), -Math.PI / 2 + Math.PI, 6);
    else if (t < 15) set(0, -3, AUD, 0, (f) => (f.armR.rotation.x = t > 7 && t < 11 ? 2.4 : 0));
    else if (t < 16) set(0, lerp(-3, -6, t - 15), RIGHT, 8);
    else if (t < 18) set(0, lerp(-6, 1, (t - 16) / 2), RIGHT, 16);
    else if (t < 30)
      set(0, 1, AUD, 0, (f) => {
        // asleep on the stage
        f.body.rotation.z = 1.35;
        f.group.position.y = STAGE_Y + 0.25;
      });
    else if (t < 31) set(0, 1, AUD, 0, (f) => (f.group.position.y = STAGE_Y + Math.sin((t - 30) * Math.PI) * 0.5));
    else if (t < 33.4) set(0, lerp(1, 6.2, (t - 31) / 2.4), RIGHT, 16);
    else if (t < 42) set(0, 6.2, AUD, 0, bow);
    else set(0, lerp(6.2, 0, (t - 42) / 3.5), Math.PI / 2, 6);
    // the tortoise
    if (t < 2) set(1, lerp(0, 3, t / 2), RIGHT, 5);
    else if (t < 15) set(1, 3, AUD, 0);
    else if (t < 16) set(1, lerp(3, -6, t - 15), Math.PI / 2, 8);
    else if (t < 32.8) set(1, lerp(-6, 6.6, (t - 16) / 16.8), RIGHT, 3);
    else if (t < 42) set(1, 6.6, AUD, 0, (f) => {
      bow(f);
      if (t > 33 && t < 37) f.armL.rotation.x = f.armR.rotation.x = 2.8; // hooray
    });
    else set(1, lerp(6.6, 0, (t - 42) / 3.5), Math.PI / 2, 5);
    // the chorus (the storyteller)
    if (t < 2) set(2, lerp(0, -7, t / 2), Math.PI / 2, 6);
    else if (t < 42) set(2, -7, AUD, 0, (f) => {
      bow(f);
      if ((t > 2 && t < 6) || (t > 34 && t < 38)) f.armR.rotation.x = 1.3 + Math.sin(this.t * 4) * 0.3;
    });
    else set(2, lerp(-7, 0, (t - 42) / 3.5), RIGHT, 6);
    // back through the middle door: hidden behind the skene at the very end
    if (t > 45.5) this.actors.forEach((a) => (a.f.group.position.z = SKENE.z0 - 1));
  }

  // ------------------------------------------------------------------ the lyre's music: louder as she comes closer
  private updateLyre(paused: boolean): void {
    if (this.hasArt('lira') || paused || document.querySelector('.quiz')) {
      this.lyreVol = 0;
      return;
    }
    const p = this.ctx.player;
    const d = Math.hypot(p.x - LYRE.x, p.z - LYRE.z, (p.y - PARTH_FLOOR) * 0.5);
    const k = Math.max(0, Math.min(1, (45 - d) / (45 - 3)));
    this.lyreVol = k * k;
    if (this.t < this.lyreNext) return;
    const [f, beats] = LYRE_SONG[this.lyreNote % LYRE_SONG.length];
    this.lyreNote++;
    this.lyreNext = this.t + beats * LYRE_BEAT;
    if (f > 0) pluck(f, 0.075 * this.lyreVol);
  }

  // ------------------------------------------------------------------ Dafne's hints (eraguide asks)
  hint(): string | null {
    const events = (['race', 'jump', 'disc'] as const).filter((k) => !this.flag(`gre:ev:${k}`));
    const evName = { race: 'a corrida, no estádio', jump: 'o salto em comprimento', disc: 'o lançamento do disco' };
    const where: Record<ArtId, string> = {
      lira: 'Ouves a música? Segue-a e encontras a lira!',
      mascara: 'Há um tesouro a brilhar no palco do teatro!',
      coroa: events.length ? `Para ganhares a coroa de oliveira, ganha as três provas dos Jogos. Falta ${evName[events[0]]}!` : 'Já ganhaste as três provas!',
    };
    const missing = GRE_ARTEFACTS.filter((a) => !this.hasArt(a));
    if (missing.length && !this.ready() && Math.random() < 0.7) return where[missing[Math.floor(Math.random() * missing.length)]];
    if (this.ready()) return 'Já tens tudo! Vamos à máquina do tempo!';
    const opts: string[] = ['O Sócrates está na ágora. Gosta muito de fazer perguntas!', 'No teatro há uma peça com máscaras. O bilhete custa duas moedas.'];
    if (!this.flag('gre:pot')) opts.push('O oleiro ensina-te a fazer um vaso!');
    if (!this.flag('gre:masks')) opts.push('Os atores perderam as máscaras! Estão atrás do palco do teatro.');
    opts.push('Na ágora há azeitonas e figos!');
    opts.push('Na casa dos banhos há banheiras de água quentinha. Descansa lá um bocadinho!');
    opts.push('Atrás da stoa, na ágora, há casas gregas com um pátio no meio.');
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

    if (this.born > 2.5) this.once('gre:arrived', ['Há cerca de dois mil e quinhentos anos!', 'Na Grécia Antiga nasceram os Jogos Olímpicos e o teatro.']);
    if (this.born > 4) this.once('gre:goal', ['Aqui a máquina do tempo também precisa de cem moedas e de três tesouros:', 'uma lira, uma máscara de teatro e uma coroa de oliveira.']);
    if (this.near(RAMP.foot + 2, RAMP.z, 9)) this.once('gre:acro', ['A Acrópole de Atenas!', 'Lá em cima está o Partenon, o templo da deusa Atena. Sobe pela rampa!']);
    if (p.x > PARTH.x0 && p.x < PARTH.x1 && p.z > PARTH.z0 && p.z < PARTH.z1) this.once('gre:parthenon', ['O Partenon!', 'Olha a estátua enorme da deusa Atena, toda de ouro.']);
    if (this.near(THEATRE.x, THEATRE.z, 16)) this.once('gre:theatre', ['Um teatro grego, ao ar livre!', 'Os atores usavam máscaras. O bilhete custa duas moedas.']);
    if (this.near(STAD.start + 4, STAD.z, 12))
      this.once('gre:stadium', ['O estádio! Aqui corriam os atletas dos Jogos Olímpicos.', 'Ganha as três provas, corrida, salto e disco, e recebes uma coroa de oliveira!', 'Para a corrida, vai para a linha de partida.']);
    if (this.near(JUMP.x0, JUMP.z, 8)) this.once('gre:jumpsee', ['O salto em comprimento! Vai para o início da pista.']);
    if (this.near(DISCUS.x, DISCUS.z, 8)) this.once('gre:discsee', ['O lançamento do disco! Entra no círculo.']);
    if (this.near(SOCRATES.x, SOCRATES.z, 7)) this.once('gre:socrates', ['Aquele senhor de barba branca é o Sócrates, um filósofo famoso.']);
    if (this.near(STALLS.x, STALLS.z, 8)) this.once('gre:agora', ['A ágora era a praça de Atenas. Aqui conversava-se e comprava-se.']);
    void ACRO;

    if (this.camSnap > 0) {
      this.camSnap -= dt;
      this.ctx.cameraBehind?.();
    }
    this.updateLyre(paused);
    this.updateGames(dt, paused);
    this.updatePlay(dt, paused);
    this.updateHouses(dt, paused);
    this.updateBaths(dt, paused);

    // the potter's vase grows on the wheel, then goes to the shelf
    if (this.potting >= 0) {
      this.potting += dt;
      const k = Math.min(1, this.potting / 2.4);
      this.potVase.scale.set(1, Math.max(0.01, k), 1);
      this.potVase.rotation.y += dt * 12;
      if (this.potting > 2.8) {
        this.potting = -1;
        this.potVase.visible = false;
        this.shelfN = this.shelfN >= this.shelf.length ? 1 : this.shelfN + 1;
        this.shelf.forEach((v, i) => (v.visible = i < this.shelfN));
      }
    }
    this.potter.armL.rotation.x = this.potter.armR.rotation.x = 1.1 + (this.potting >= 0 ? Math.sin(this.t * 10) * 0.1 : 0);
    // Socrates talks with his hands; the students nod
    this.socrates.armR.rotation.x = 0.8 + Math.sin(this.t * 1.7) * 0.35;
    this.socrates.armR.rotation.z = Math.sin(this.t * 0.9) * 0.2;
    this.students.forEach((s, i) => (s.head.rotation.x = Math.max(0, Math.sin(this.t * 1.3 + i * 2)) * 0.2));
    this.sellers.forEach((s, i) => (s.head.rotation.y = Math.sin(this.t * 0.6 + i) * 0.3));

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
    return GRE_ARTEFACTS.map((a) => ({ icon: ART_ICON[a], have: this.hasArt(a) }));
  }

  debug(): Record<string, unknown> {
    return {
      snack: this.snack.debug(),
      ...this.machine.debug(),
      race: { state: this.race, t: +this.raceT.toFixed(2), athlete: +(this.athletes[0]?.x ?? 0).toFixed(1), winner: this.raceWinner },
      jump: { state: this.jump, x: +this.jumpX.toFixed(2), board: JUMP.board },
      disc: { state: this.disc, ang: +Math.atan2(Math.sin(this.discAng), Math.cos(this.discAng)).toFixed(2), dist: +this.discDist.toFixed(1) },
      events: (['race', 'jump', 'disc'] as const).map((k) => this.flag(`gre:ev:${k}`) > 0),
      play: { t: +this.playT.toFixed(1), next: +(this.nextPlay - this.t).toFixed(0), watching: this.seat.active, ticket: this.ticket },
      lyreVol: +this.lyreVol.toFixed(2),
      masks: this.flag('gre:masks') > 0,
      bath: { in: this.tub.active, tub: this.tub.i, att: [+this.attendant.group.position.x.toFixed(1), +this.attendant.group.position.z.toFixed(1)] },
    };
  }

  dispose(): void {
    this.restoreArms();
    this.machine.dispose();
    this.snack.dispose();
    this.root.removeFromParent();
    this.puff.dispose();
  }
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
/** A wooden peg with a ribbon (marks on the jump pit and the discus field). */
function peg(color: number): THREE.Group {
  const g = new THREE.Group();
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.9, 6), mat(0x8a6a44));
  stick.position.y = 0.45;
  g.add(stick);
  const rib = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.02), mat(color));
  rib.position.set(0.16, 0.8, 0);
  g.add(rib);
  return g;
}
/** A little flag on a stick. */
function flagPost(color: number, h = 1.1): THREE.Group {
  const g = new THREE.Group();
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, h, 5), mat(0x8a6a44));
  stick.position.y = h / 2;
  g.add(stick);
  const fl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.02), mat(color));
  fl.position.set(0.17, h - 0.13, 0);
  g.add(fl);
  return g;
}
function box(x: number, z: number, h: number, height?: number): Obstacle {
  return { minX: x - h, maxX: x + h, minZ: z - h, maxZ: z + h, ...(height !== undefined ? { height } : {}) };
}
