import * as THREE from 'three';
import { audioContext, tone } from './audio';
import {
  ANVIL,
  BOARD,
  BOAT_HOME,
  BOAT_OFF,
  BUILDER,
  FATHER,
  FISHER,
  FJORD,
  FORGE,
  GRANNY,
  HEARTH,
  ICEBERGS,
  ISLET,
  ISLET_LAND,
  ISLET_MOOR,
  KIDS,
  LITTLE,
  LONG,
  LONGSHIPS,
  MOTHER,
  PIER,
  RUNESTONES,
  SAGA,
  SAGA_FIRE,
  SHORE,
  SMITH,
  SMITHY,
  STALL,
  STRIKE,
  VIK_HALF,
  VIK_MACHINE,
  WATER_Y,
  shield,
  type VikingWorld,
  PATHS,
} from './vikings';
import { feel } from './bus';
import { glints, mat, spinGlints } from './dino-models';
import type { GuideLook } from './dinoguide';
import { EraMachine, type EraMachineOpts } from './eramachine';
import { EraSnack } from './erasnack';
import type { GameCtx } from './gamectx';
import { registerItem, registerWearable } from './items';
import type { SwingSeat } from './props';
import { addNoSpawnZone } from './spawn';
import { buildFolk, type Folk } from './venue';
import type { Interactable, Obstacle } from './world';

/**
 * What she does in the Viking village, about a thousand years ago (Season 2, level 9 — docs/season2.md). It is a long
 * winter night in the north: the stars, the Pole Star low over the fjord, the aurora boreal (aurora.ts, from main).
 *  - Treasures (3):
 *    · the drinking horn (decorated, full of milk): the fisherwoman on the beach needs three fish for supper. Anywhere
 *      on the shore a fish jumps in front of her now and then (rings on the water first); tap it (or Enter) while it is
 *      in the air = caught (bag). Walking up to the fisherwoman with fish = she takes them (+2 coins each, only the first three). With three,
 *      she sends her to the casa comprida, where the mother of the family gives her the horn.
 *    · the Viking helmet (round, NO horns — the horns are a myth): the smith needs help to hammer the iron. Tap the
 *      anvil / the smith = she stands at the anvil with a hammer. He strikes twice (tim, tim) and then it's her turn —
 *      the iron glows — tap anywhere / Enter / Space = TAM! Five good strikes = the helmet (she wears it, saved).
 *      Too early / too late = "Outra vez!" (nothing lost). Arrows = she lets go.
 *    · the sunstone (the hard one): her little rowing boat with a dragon head waits at the end of the pier; walking to
 *      the pier end (or tapping the boat) = she gets in. Arrows / a tap on the water steer, she rows; "Segue a estrela
 *      mais brilhante!" — the Pole Star, low in the north, over the islet at the end of the fjord. A gentle pull keeps
 *      the bow towards the star when she rows straight on. Bumping into an iceberg = the boat is pushed back (nothing
 *      lost). At the islet the boat ties up: Space / Enter / tapping her = she gets out, walks to the cairn (touch it =
 *      the sunstone flies to her, +3 coins once), walks back to the boat and ROWS home herself — the boat never rows by
 *      itself (Telmo 2026-12-13). Out on the fjord, Space / Enter only says "Rema de volta até ao cais!".
 *  - The longhouse (enter by the door on its east end): the long fire, benches with furs, the family.
 *  - The food stall: bread 1 · smoked fish 1. The saga-teller by his fire (the saga of Leif Erikson), children
 *    playing with wooden swords, the boat-builder, rune stones, the longships.
 * The "bichos maus" are clumsy Viking raiders (monsters.ts look 'saqueador': round helmets without horns, big beards,
 * a shield on the back; they slip on the ice). Guide: Sigrid, a Viking girl. Money: the normal coins. Progress: flags
 * `vik:*` (Novo jogo clears them).
 */

export const VIK_ARTEFACTS = ['corno', 'capacete', 'pedra'] as const;
type ArtId = (typeof VIK_ARTEFACTS)[number];
const ART_NAME: Record<ArtId, string> = { corno: 'o corno para beber', capacete: 'o capacete viking', pedra: 'a pedra-do-sol' };
const SVG = (body: string) => `<svg class="icon-svg" viewBox="0 0 64 64" width="1em" height="1em" style="vertical-align:-0.12em">${body}</svg>`;
/** A curved drinking horn with golden bands and a golden tip, milk at the mouth. */
const HORN_ICON = SVG(
  '<path d="M6 12 Q10 46 56 58 Q24 38 24 8 Z" fill="#f3e6c8" stroke="#8a6514" stroke-width="2.5"/><ellipse cx="15" cy="10" rx="9.5" ry="4" fill="#fff" stroke="#c9a13b" stroke-width="3"/><path d="M9 28 Q16 26 25 24" stroke="#c9a13b" stroke-width="4" fill="none"/><path d="M20 44 Q27 40 33 37" stroke="#c9a13b" stroke-width="4" fill="none"/><circle cx="55" cy="57" r="3.5" fill="#c9a13b"/>',
);
/** A round Viking helmet with a nose guard (no horns). */
const HELMET_ICON = SVG(
  '<path d="M10 40 Q10 8 32 8 Q54 8 54 40 Z" fill="#b8c2cc" stroke="#4a525c" stroke-width="3"/><path d="M32 8 V40 M12 26 Q32 20 52 26" stroke="#5c6670" stroke-width="3" fill="none"/><rect x="7" y="37" width="50" height="7" rx="2" fill="#8a949e" stroke="#4a525c" stroke-width="2"/><rect x="29" y="43" width="6" height="15" rx="2" fill="#8a949e" stroke="#4a525c" stroke-width="2"/><circle cx="32" cy="7" r="3" fill="#8a949e"/>',
);
/** The sunstone: a clear pale-blue crystal with a sparkle. */
const STONE_ICON = SVG(
  '<path d="M32 4 L52 18 L52 46 L32 60 L12 46 L12 18 Z" fill="#c9ecff" fill-opacity="0.9" stroke="#4a8ab0" stroke-width="3"/><path d="M32 4 V60 M12 18 L52 46 M52 18 L12 46" stroke="#fff" stroke-opacity="0.7" stroke-width="2"/><path d="M22 18 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" fill="#fff"/>',
);
const SMOKED_ICON = SVG('<path d="M6 32 Q22 14 44 28 L58 18 L56 32 L58 46 L44 36 Q22 50 6 32 Z" fill="#a0602a" stroke="#5c3a1a" stroke-width="2.5"/><circle cx="16" cy="29" r="2.5" fill="#2b1a0e"/><path d="M24 26 Q28 32 24 38 M32 26 Q36 32 32 38" stroke="#5c3a1a" stroke-width="2" fill="none"/>');
const ART_ICON: Record<ArtId, string> = { corno: HORN_ICON, capacete: HELMET_ICON, pedra: STONE_ICON };
const ART_FACT: Record<ArtId, string> = {
  corno: 'Os vikings bebiam por cornos de animais, enfeitados com metal. Este está cheio de leite!',
  capacete: 'Os capacetes dos vikings eram redondos e não tinham cornos! Os cornos só aparecem nas histórias e nos desenhos.',
  pedra: 'Com a pedra-do-sol, os vikings encontravam o Sol mesmo com o céu cheio de nuvens. Assim sabiam para onde ir no mar!',
};
const FISH_ITEM = 'vik-peixe';
const FOOD_COST = 1;
const FISH_REWARD = 2;
const FISH_NEED = 3;
const ROW_REWARD = 3;
const HITS_NEED = 5;
/** Seconds a jumping fish stays in the air, and between two fish (as at the cave people's river). */
const FISH_AIR = 2.1;
const FISH_EVERY = 12;
/** The smith's song: he strikes on SMITH_BEATS, her strike is on HER_BEAT (the iron glows then). */
const CYCLE = 2.4;
const SMITH_BEATS = [0, 0.8];
const HER_BEAT = 1.6;
/** The boat: top speed (m/s), turning (rad/s), the gentle pull towards the star (rad/s), its radius (m). */
const ROW_SPEED = 5;
const TURN = 1.15;
const ASSIST = 0.22;
const BOAT_R = 1.7;

export type MachineHooks = Pick<EraMachineOpts, 'energyFull' | 'hasNext' | 'setPlayerVisible' | 'onJump'>;

// ---------------------------------------------------------------- models
/** The drinking horn: a curved cone, golden bands and tip, milk at the mouth. */
function hornModel(): THREE.Group {
  const g = new THREE.Group();
  const geo = new THREE.ConeGeometry(0.11, 0.6, 14, 10);
  geo.rotateX(Math.PI); // wide mouth up
  const p = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const t = (0.3 - p.getY(i)) / 0.6;
    p.setX(i, p.getX(i) + t * t * 0.35);
  }
  geo.computeVertexNormals();
  const horn = new THREE.Mesh(geo, mat(0xf3e6c8, { flatShading: false, roughness: 0.5 }));
  g.add(horn);
  const gold = mat(0xe0b04a, { metalness: 0.6, roughness: 0.3 });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 6, 18), gold);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.29;
  g.add(rim);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.014, 6, 16), gold);
  band.rotation.x = Math.PI / 2;
  band.position.set(0.06, 0.05, 0);
  g.add(band);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), gold);
  tip.position.set(0.35, -0.3, 0);
  g.add(tip);
  const milk = new THREE.Mesh(new THREE.CircleGeometry(0.1, 16), mat(0xfdfdf8));
  milk.rotation.x = -Math.PI / 2;
  milk.position.y = 0.28;
  g.add(milk);
  return g;
}
/** The round Viking helmet (no horns): a steel dome, a rim, two crossing bands, a nose guard. Built to sit on her head. */
function helmetModel(): THREE.Group {
  const root = new THREE.Group();
  const g = new THREE.Group();
  g.position.y = -0.31; // (the head's centre, below the crown anchor)
  root.add(g);
  const steel = mat(0xaab4bf, { metalness: 0.65, roughness: 0.3, flatShading: false });
  const dark = mat(0x7d8792, { metalness: 0.6, roughness: 0.35 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.37, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), steel);
  g.add(dome);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.378, 0.378, 0.07, 20, 1, true), dark);
  rim.position.y = 0.02;
  g.add(rim);
  for (const ry of [0, Math.PI / 2]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.373, 0.022, 4, 18, Math.PI), dark);
    band.rotation.y = ry;
    g.add(band);
  }
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), dark);
  knob.position.y = 0.375;
  g.add(knob);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.17, 0.03), dark);
  nose.position.set(0, -0.06, -0.375);
  g.add(nose);
  return root;
}
/** The sunstone: a clear, pale-blue crystal that glows a little. */
function stoneModel(): THREE.Group {
  const g = new THREE.Group();
  const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), new THREE.MeshStandardMaterial({ color: 0xd4f1ff, emissive: 0x6ab8e0, emissiveIntensity: 0.7, transparent: true, opacity: 0.85, roughness: 0.1, metalness: 0.1, flatShading: true }));
  s.scale.set(0.8, 1.3, 0.8);
  g.add(s);
  return g;
}
function fishModel(smoked = false): THREE.Group {
  const g = new THREE.Group();
  const c = smoked ? 0xa0602a : 0x9fb6c8;
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), mat(c, { metalness: smoked ? 0 : 0.3, roughness: 0.5 }));
  body.scale.set(0.6, 0.8, 1.8);
  g.add(body);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.14, 4), mat(c));
  tail.rotation.x = -Math.PI / 2;
  tail.position.z = 0.26;
  tail.scale.x = 0.3;
  g.add(tail);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 4), mat(0x111111));
    eye.position.set(s * 0.06, 0.03, -0.15);
    g.add(eye);
  }
  if (smoked) {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.7, 4), mat(0x6b4a2e));
    stick.rotation.x = Math.PI / 2;
    g.add(stick);
  }
  return g;
}
function breadModel(): THREE.Group {
  const g = new THREE.Group();
  const loaf = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), mat(0xc08a4a));
  loaf.scale.set(1, 0.45, 1);
  g.add(loaf);
  for (let k = 0; k < 3; k++) {
    const cut = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.01, 0.015), mat(0x8a5a2b));
    cut.position.set(0, 0.058, -0.05 + k * 0.05);
    g.add(cut);
  }
  return g;
}
/** Her hammer (a short handle, an iron head), held in her right hand while she strikes. */
function hammerModel(): THREE.Group {
  const g = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.42, 6), mat(0x8a6038));
  handle.rotation.x = Math.PI / 2;
  handle.position.z = -0.18;
  g.add(handle);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.08), mat(0x4a4f56, { metalness: 0.6, roughness: 0.4 }));
  head.position.set(0, 0, -0.38);
  g.add(head);
  return g;
}
registerItem(FISH_ITEM, { name: 'peixe', icon: '🐟', build: () => fishModel(false), edible: false });
registerItem('vik-pao', { name: 'pão', icon: '🍞', build: breadModel, edible: true });
registerItem('vik-peixe-fumado', { name: 'peixe fumado', icon: SMOKED_ICON, build: () => fishModel(true), edible: true });
registerWearable('era-capacete', { name: 'capacete viking', slot: 'head', build: helmetModel });
registerItem('art-corno', { name: 'corno para beber', icon: HORN_ICON, build: hornModel, edible: false });
registerItem('art-capacete', { name: 'capacete viking', icon: HELMET_ICON, build: () => {
  const h = helmetModel();
  h.position.y = 0.3;
  return h;
}, edible: false });
/** 'art-pedra' / 'art-mascara' exist in two ages (Cavernas + Vikings, Egito + Grécia) and the item registry keeps only the
 *  last one: each age registers its own again when it starts (constructor), so the bag shows the right one. */
const registerSharedArt = (): void => registerItem('art-pedra', { name: 'pedra-do-sol', icon: STONE_ICON, build: stoneModel, edible: false });
registerSharedArt();

/**
 * A Viking (picture stones, the finds of Birka and Oseberg): men in a wool tunic to the knee with a belt, trousers, a
 * cloak with a fur collar, often a beard; women in a long dress with an apron dress held by two round brooches and a
 * string of beads between them. Faces −Z.
 */
export function norse(o: { skin: number; hair: number; tunic: number; woman?: boolean; apron?: number; cloak?: number; beard?: number; cap?: number; braids?: boolean; scarf?: number; scale?: number }): Folk {
  const f = buildFolk({ shirt: o.tunic, pants: o.woman ? o.tunic : 0x6b5a46, skin: o.skin, hair: o.hair, longHair: !!o.woman && !o.braids && o.scarf === undefined });
  const cloth = mat(o.tunic);
  if (o.woman) {
    const dress = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.5, 1.15, 14), cloth);
    dress.position.y = 0.6;
    dress.castShadow = true;
    f.body.add(dress);
    if (o.apron !== undefined) {
      const ap = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.47, 0.95, 14), mat(o.apron));
      ap.position.y = 0.95;
      f.body.add(ap);
      const gold = mat(0xd4a83a, { metalness: 0.6, roughness: 0.35 });
      for (const s of [-1, 1]) {
        const brooch = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 6), gold);
        brooch.scale.set(1, 1.3, 0.5);
        brooch.position.set(s * 0.17, 1.42, -0.35);
        f.body.add(brooch);
      }
      const beadCols = [0xc0392b, 0x2f5fa8, 0xf2c94c, 0x2b8a3e, 0xc0392b];
      for (let k = 0; k < 5; k++) {
        const t = (k + 1) / 6;
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 4), mat(beadCols[k]));
        b.position.set(-0.17 + t * 0.34, 1.38 - Math.sin(t * Math.PI) * 0.08, -0.37);
        f.body.add(b);
      }
    }
  } else {
    const tunic = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.46, 0.62, 14), cloth);
    tunic.position.y = 0.88;
    tunic.castShadow = true;
    f.body.add(tunic);
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.375, 0.375, 0.08, 14), mat(0x3b2716));
    belt.position.y = 1.12;
    f.body.add(belt);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.03), mat(0xd4a83a, { metalness: 0.6 }));
    buckle.position.set(0, 1.12, -0.38);
    f.body.add(buckle);
  }
  if (o.cloak !== undefined) {
    const cloak = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.2, 0.07), mat(o.cloak));
    cloak.position.set(0, 1.15, 0.38);
    f.body.add(cloak);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.09, 6, 14), mat(0xe9dcc0));
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.72;
    f.body.add(collar);
  }
  if (o.beard !== undefined) {
    const beard = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), mat(o.beard));
    beard.scale.set(1, 1.3, 0.7);
    beard.position.set(0, -0.24, -0.16);
    f.head.add(beard);
  }
  if (o.cap !== undefined) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.33, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(o.cap));
    cap.position.y = 0.06;
    f.head.add(cap);
  }
  if (o.scarf !== undefined) {
    const scarf = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), mat(o.scarf));
    scarf.position.y = 0.04;
    scarf.rotation.x = 0.3;
    f.head.add(scarf);
  }
  if (o.braids) {
    for (const s of [-1, 1]) {
      const braid = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.035, 0.6, 6), mat(o.hair));
      braid.position.set(s * 0.25, -0.32, 0.04);
      f.head.add(braid);
    }
  }
  if (o.scale) f.group.scale.setScalar(o.scale);
  return f;
}

/** Sigrid, the Viking girl who guides her (eraguide: follows her, hints, asks the age's questions). Faces +Z. */
export const SIGRID: GuideLook = {
  name: 'Sigrid',
  city: 'Vikings',
  intro: ['Olá! Eu sou a Sigrid!', 'Vivo aqui na aldeia, ao pé do fiorde. Anda ver os barcos com cabeça de dragão!'],
  pitch: 1.45,
  build: () => {
    const f = norse({ skin: 0xf2d3b8, hair: 0xd9a441, tunic: 0x4f86c6, woman: true, apron: 0xc0392b, braids: true });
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
/** The smith's light strike (tim) and her big one (TAM). */
const tim = () => {
  tone(1500, 0, 0.18, 'triangle', 0.05);
  tone(2250, 0, 0.1, 'sine', 0.025);
  noise(0.05, 4000, 0.05, 1.5);
};
const tam = () => {
  tone(880, 0, 0.35, 'square', 0.04);
  tone(1320, 0, 0.25, 'triangle', 0.05);
  noise(0.12, 3000, 0.16, 1.2);
};
const splash = (v = 0.1) => noise(0.45, 1100, v, 0.6);
const thud = () => {
  tone(150, 0, 0.3, 'sine', 0.16);
  noise(0.3, 500, 0.14, 0.8);
};

// ---------------------------------------------------------------- seats
/** Her rowing boat (she steers it; Space / Enter / tapping her = out, at the pier or at the islet). */
class BoatSeat implements SwingSeat {
  readonly follow = true;
  active = false;
  constructor(private readonly owner: VikingPlay) {}
  take(): number {
    this.active = true;
    this.owner.boatTake();
    return 0;
  }
  pose(): { pos: THREE.Vector3; heading: number; tilt: number } {
    return this.owner.boatPose();
  }
  steer(dt: number, throttle: number, turn: number): void {
    this.owner.row(dt, throttle, turn);
  }
  land(): boolean {
    return this.owner.boatLand();
  }
  done(): boolean {
    return this.owner.boatDone();
  }
  leave(): void {
    this.active = false;
    this.owner.boatLeave();
  }
  getOff(): THREE.Vector3 {
    return this.owner.boatOff();
  }
}
/** At the anvil with a hammer: a tap anywhere / Enter / Space = strike; the arrows = she lets go. */
class AnvilSpot implements SwingSeat {
  active = false;
  constructor(private readonly owner: VikingPlay) {}
  take(): number {
    this.active = true;
    this.owner.anvilJoin();
    return 0;
  }
  pose(): { pos: THREE.Vector3; heading: number; tilt: number; stand: boolean } {
    return { pos: new THREE.Vector3(STRIKE.x, 0, STRIKE.z), heading: -Math.PI / 2, tilt: 0, stand: true };
  }
  tap(): void {
    this.owner.anvilTap();
  }
  done(): boolean {
    return this.owner.anvilDone();
  }
  leave(): void {
    this.active = false;
    this.owner.anvilLeave();
  }
  getOff(): THREE.Vector3 {
    return new THREE.Vector3(STRIKE.x - 1.3, 0, STRIKE.z + 0.4);
  }
}

type BoatState = 'home' | 'row' | 'done';

export class VikingPlay {
  readonly things: Interactable[] = [];
  private snack!: EraSnack;
  readonly machine: EraMachine;
  private readonly root = new THREE.Group();
  private readonly puff = puffTexture();
  private readonly particles: { s: THREE.Sprite; v: THREE.Vector3; life: number; max: number; g: number }[] = [];
  private t = 0;
  private born = 0;
  private readonly flying: { g: THREE.Object3D; from: THREE.Vector3; t: number; done: () => void }[] = [];
  private readonly told = new Set<string>();

  // the boat
  private readonly boatSeat: BoatSeat;
  private boat: BoatState = 'home';
  /** The boat is tied up at the islet (she is on the islet, or about to get out there). */
  private atIslet = false;
  private homeToldAt = -99;
  private bx: number = BOAT_HOME.x;
  private bz: number = BOAT_HOME.z;
  private bh = 0;
  private bv = 0;
  private recoil = { t: 0, vx: 0, vz: 0 };
  private iceToldAt = -99;
  private edgeToldAt = -99;
  private starToldAt = 0;
  private stroke = 0;
  private readonly stone: THREE.Group;
  private readonly stoneGlint: THREE.Group;
  // the smith
  private readonly anvil: AnvilSpot;
  private readonly smith: Folk;
  private smithT = 0;
  private hits = 0;
  private hitThisCycle = false;
  private missToldAt = -99;
  private herSwing = 0;
  private helmetAt = -1;
  private hammer: THREE.Group | null = null;
  private posedArms: THREE.Object3D[] | null = null;
  private armRest: THREE.Euler[] = [];
  // fishing
  private fish: { t: number; x: number } | null = null;
  private nextFish = 2;
  private fishX = 0;
  private rippled = false;
  private atBank = false;
  private readonly fishSpot = new THREE.Vector3(FISHER.x, 0, SHORE + 0.5);
  private readonly fishMesh: THREE.Group;
  private readonly fisher: Folk;
  // the longhouse
  private readonly mother: Folk;
  private hornAt = -1;
  private readonly granny: Folk;
  // people
  private readonly kids: Folk[] = [];
  private readonly builder: Folk;
  private readonly sagaFire: THREE.Object3D[] = [];
  private readonly sellers: Folk[] = [];

  constructor(
    scene: THREE.Scene,
    private readonly world: VikingWorld,
    private readonly ctx: GameCtx,
    hooks: MachineHooks,
  ) {
    registerSharedArt();
    scene.add(this.root);
    const obstacles = world.obstacles;
    // a treasure counted but missing from her bag goes back into it (after the start)
    setTimeout(() => {
      for (const a of VIK_ARTEFACTS) {
        if (this.hasArt(a) && ctx.bagCount(`art-${a}`) === 0) {
          ctx.give(`art-${a}`);
          ctx.stowCarried();
        }
      }
    }, 0);
    this.machine = new EraMachine(scene, obstacles, ctx, {
      at: VIK_MACHINE,
      prefix: 'vik',
      arts: VIK_ARTEFACTS.map((id) => ({ id, name: ART_NAME[id] })),
      coinWord: 'moedas',
      ...hooks,
    });
    this.things.push(...this.machine.things);

    this.boatSeat = new BoatSeat(this);
    this.anvil = new AnvilSpot(this);
    // --- the boat and the sunstone on the islet
    this.stone = stoneModel();
    this.stone.scale.setScalar(1.6);
    this.stone.position.copy(world.cairnTop);
    this.stoneGlint = glints(0.6, 0.4);
    this.stone.add(this.stoneGlint);
    this.stone.visible = !this.hasArt('pedra');
    world.beacon.visible = !this.hasArt('pedra');
    this.root.add(this.stone);
    this.buildHarbour();
    // --- the smith
    this.smith = norse({ skin: 0xe8b894, hair: 0x8a3b12, tunic: 0x6b5a46, beard: 0x8a3b12 });
    this.buildSmithy(obstacles);
    // --- fishing and the fisherwoman
    this.fisher = norse({ skin: 0xf0c8a8, hair: 0xb5651d, tunic: 0x5c7a5a, woman: true, apron: 0x8a6038, scarf: 0xe9dcc0 });
    this.fishMesh = fishModel(false);
    this.fishMesh.scale.setScalar(2.2);
    this.fishMesh.visible = false;
    this.buildFishing(obstacles);
    // --- the longhouse family
    this.mother = norse({ skin: 0xf2d3b8, hair: 0xc9a050, tunic: 0x2f6f8a, woman: true, apron: 0xb03a2e, scarf: 0xf1e6d0 });
    this.granny = norse({ skin: 0xe8c2a4, hair: 0xdee2e6, tunic: 0x6b4a6b, woman: true, apron: 0x3b5a3b, scarf: 0xdee2e6 });
    this.buildLonghouse(obstacles);
    // --- people round the village
    this.builder = norse({ skin: 0xe0b08a, hair: 0x5c3a1a, tunic: 0x8a5a2b, beard: 0x5c3a1a, cap: 0x2f5fa8 });
    this.buildPeople(obstacles);
    // free food near where she arrives (erasnack.ts): her energy, now that the time machine is hidden away
    this.snack = new EraSnack(scene, obstacles, ctx, {
      kind: 'viking-fire',
      toward: STALL,
      energyFull: hooks.energyFull,
      tell: (l) => this.tell(l),
      ate: ['Peixe fumado e pão! Que bom! Energia cheia!'],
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
  private girl(f: string, m: string): string {
    return this.ctx.isBoy() ? m : f;
  }
  hasArt(a: ArtId): boolean {
    return this.flag(`vik:art:${a}`) > 0;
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
  /** Seated on a bench / log of height `seatY`, legs forward. */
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
  /** A tap target without a body (a stall, a ship): an invisible box. */
  private tapAt(x: number, z: number, y: number, size: [number, number, number], standAt: [number, number], r: number, act: () => boolean | void): Interactable {
    const hit = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    hit.position.set(x, y, z);
    this.root.add(hit);
    return {
      object: hit,
      position: new THREE.Vector3(standAt[0], 0, standAt[1]),
      radius: r,
      requiresClick: true,
      interact: () => act() ?? false,
    };
  }
  /** An artefact flies into her hands: bag + flag + fanfare + how many are left. */
  private award(a: ArtId, obj: THREE.Object3D, before: string[] = []): void {
    if (this.hasArt(a)) return;
    this.ctx.setFlag(`vik:art:${a}`, 1);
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
        if (this.boatSeat.active || this.anvil.active) this.ctx.stowCarried();
        [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.2, 'triangle', 0.06));
        const n = VIK_ARTEFACTS.filter((x) => this.hasArt(x)).length;
        const left = VIK_ARTEFACTS.length - n;
        this.tell([
          ...before,
          `Encontraste um tesouro: ${ART_NAME[a]}!`,
          ART_FACT[a],
          left > 0 ? `Já tens ${n === 1 ? 'um' : 'dois'}. Falta${left > 1 ? 'm' : ''} ${left === 1 ? 'um' : 'dois'}!` : 'Já tens os três tesouros! Vamos à máquina do tempo!',
        ]);
      },
    });
  }

  // ------------------------------------------------------------------ the harbour, the boat
  private buildHarbour(): void {
    // walking to the pier end beside her boat (or tapping the boat) = she gets in
    this.things.push({
      object: this.world.boat,
      position: new THREE.Vector3(BOARD.x, 0, BOARD.z),
      radius: 1.4,
      seat: this.boatSeat,
      interact: () => !this.atIslet,
    });
    // on the islet: back to her boat (walk to the landing spot / tap the boat)
    this.things.push({
      object: this.world.boat,
      position: new THREE.Vector3(ISLET_LAND.x, 0, ISLET_LAND.z),
      radius: 1.5,
      seat: this.boatSeat,
      interact: () => this.atIslet,
    });
    // the cairn: touch it (walk up / tap) = the sunstone flies down to her
    this.things.push({
      object: this.stone,
      position: new THREE.Vector3(ISLET.x, 0, ISLET.z),
      radius: 2.0,
      interact: () => {
        this.takeSunstone();
        return false;
      },
    });
    // the longships: tap = a word about them
    for (const s of LONGSHIPS)
      this.things.push(this.tapAt(s.x, s.z, 1.5, [s.len * 0.25, 3, s.len], [PIER.x1 + 0.3, Math.max(PIER.z0 + 1, s.z)], 2.5, () => {
        this.tell(['Um barco viking, com uma cabeça de dragão à frente!', 'Os escudos redondos ficam pendurados nos lados. Com estes barcos, os vikings iam muito longe.']);
      }));
  }
  boatTake(): void {
    this.boat = 'row';
    if (this.atIslet) {
      // back in the boat at the islet: the bow towards home (south)
      this.atIslet = false;
      this.bx = ISLET_MOOR.x;
      this.bz = ISLET_MOOR.z;
      this.bh = Math.PI;
      this.bv = 0;
      this.recoil.t = 0;
      splash(0.06);
      this.tell(this.hasArt('pedra') ? ['Agora rema de volta até ao cais!'] : ['Ainda não tens a pedra! Vai buscá-la ao monte de pedras.']);
      return;
    }
    this.bx = BOAT_HOME.x;
    this.bz = BOAT_HOME.z;
    this.bh = 0;
    this.bv = 0;
    this.recoil.t = 0;
    this.starToldAt = this.t;
    feel('play');
    splash(0.06);
    if (!this.flag('vik:rowed'))
      this.tell(['Vamos remar!', 'Usa as setas, ou toca na água para onde queres ir.', 'Segue a estrela mais brilhante! É a Estrela Polar, que mostra sempre o norte.']);
    else this.tell(this.hasArt('pedra') ? ['Lá vamos nós!'] : ['Segue a estrela mais brilhante!']);
    this.ctx.setFlag('vik:rowed', 1);
  }
  boatPose(): { pos: THREE.Vector3; heading: number; tilt: number } {
    const bob = Math.sin(this.t * 1.3) * 0.05;
    return { pos: new THREE.Vector3(this.bx, WATER_Y + 0.55 + bob, this.bz), heading: this.bh, tilt: 0 };
  }
  /** Space / Enter / tapping her: at the pier = out; at the islet = out onto it; out on the fjord she must row back. */
  boatLand(): boolean {
    if (this.boat === 'row') {
      if (Math.hypot(this.bx - BOAT_HOME.x, this.bz - BOAT_HOME.z) < 7) this.boat = 'done';
      else if (Math.hypot(this.bx - ISLET.x, this.bz - ISLET.z) < ISLET.r + 5) {
        // tie up at the islet and step out
        this.bx = ISLET_MOOR.x;
        this.bz = ISLET_MOOR.z;
        this.bh = 0;
        this.bv = 0;
        this.atIslet = true;
        this.boat = 'done';
      } else if (this.t - this.homeToldAt > 4) {
        this.homeToldAt = this.t;
        this.tell(['O barco não anda sozinho. Rema de volta até ao cais!']);
      }
    }
    return true;
  }
  /** Where she stands after getting out: on the pier, or on the islet's landing spot. */
  boatOff(): THREE.Vector3 {
    // on the islet a few steps in from the landing spot (not inside its touch circle: she would get straight back in)
    return this.atIslet ? new THREE.Vector3(ISLET.x, 0, ISLET.z + 2.9) : new THREE.Vector3(BOAT_OFF.x, 0, BOAT_OFF.z);
  }
  /** On the islet, at the cairn: the sunstone flies down to her (+3 coins once). */
  private takeSunstone(): void {
    if (this.hasArt('pedra')) return;
    this.stoneGlint.removeFromParent();
    this.world.beacon.visible = false;
    const extra: string[] = ['A pedra-do-sol brilha em cima do monte de pedras!'];
    if (!this.flag('vik:row')) {
      this.ctx.setFlag('vik:row', 1);
      this.ctx.addCoins(ROW_REWARD);
      extra.push(`Remaste até à ilha! Ganhaste ${ROW_REWARD} moedas.`);
    }
    this.award('pedra', this.stone, extra);
    setTimeout(() => this.tell(['Agora volta para o barco e rema até ao cais.']), 300);
  }
  boatDone(): boolean {
    return this.boat === 'done';
  }
  boatLeave(): void {
    this.boat = 'home';
    this.restoreArms();
    this.bv = 0;
    this.recoil.t = 0;
    if (this.atIslet) return; // the boat stays tied up at the islet, waiting for her
    this.bx = BOAT_HOME.x;
    this.bz = BOAT_HOME.z;
    this.bh = 0;
    this.bv = 0;
    this.recoil.t = 0;
    this.restoreArms();
  }
  /** What the boat can't go into at (x, z): the shore, the pier, the longships, the cliffs, the islet. */
  private boatBlocked(x: number, z: number): boolean {
    if (Math.abs(x) > FJORD.x || z < FJORD.zFar || z > SHORE - 2.2) return true;
    if (x > PIER.x0 - 1.3 && x < PIER.x1 + 1.3 && z > PIER.z0 - 1.6) return true;
    for (const s of LONGSHIPS) if (Math.abs(x - s.x) < s.len * 0.1 + 1.3 && Math.abs(z - s.z) < s.len / 2 + 1.2) return true;
    if (Math.hypot(x - ISLET.x, z - ISLET.z) < ISLET.r + 1.6) return true;
    return false;
  }
  private iceAt(x: number, z: number): (typeof ICEBERGS)[number] | null {
    for (const b of ICEBERGS) if (Math.hypot(x - b.x, z - b.z) < b.r + BOAT_R) return b;
    return null;
  }
  /** One frame of rowing (main.ts, through the seat, only when the game isn't paused). */
  row(dt: number, throttle: number, turn: number): void {
    if (this.boat !== 'row') return;
    if (this.recoil.t > 0) {
      // pushed back off an iceberg
      const k = this.recoil.t / 0.7;
      const nx = this.bx + this.recoil.vx * k * dt;
      const nz = this.bz + this.recoil.vz * k * dt;
      if (!this.boatBlocked(nx, nz)) {
        this.bx = nx;
        this.bz = nz;
      }
      this.recoil.t -= dt;
      this.bv = 0;
      return;
    }
    this.bh += turn * TURN * dt;
    // a gentle pull towards the star (or back home with the stone), when she rows straight on and no ice is just ahead
    if (this.boat === 'row' && throttle > 0 && turn === 0) {
      const to = this.hasArt('pedra') ? { x: BOAT_HOME.x, z: BOAT_HOME.z } : ISLET;
      const want = Math.atan2(-(to.x - this.bx), -(to.z - this.bz));
      const diff = Math.atan2(Math.sin(want - this.bh), Math.cos(want - this.bh));
      const ahead = this.iceAt(this.bx - Math.sin(this.bh) * 9, this.bz - Math.cos(this.bh) * 9) || this.iceAt(this.bx - Math.sin(this.bh) * 5, this.bz - Math.cos(this.bh) * 5);
      if (!ahead && Math.abs(diff) < 1.6) this.bh += THREE.MathUtils.clamp(diff, -1, 1) * ASSIST * dt;
    }
    const want = throttle > 0 ? ROW_SPEED * throttle : throttle < 0 ? -1.5 : 0;
    this.bv += (want - this.bv) * Math.min(1, dt * 1.5);
    const nx = this.bx - Math.sin(this.bh) * this.bv * dt;
    const nz = this.bz - Math.cos(this.bh) * this.bv * dt;
    const ice = this.iceAt(nx, nz);
    if (ice) {
      // bump! the boat is pushed back a little (nothing lost)
      const dx = this.bx - ice.x;
      const dz = this.bz - ice.z;
      const d = Math.hypot(dx, dz) || 1;
      this.recoil = { t: 0.7, vx: (dx / d) * 4.5, vz: (dz / d) * 4.5 };
      this.bv = 0;
      thud();
      splash(0.12);
      this.burst(new THREE.Vector3(nx - (dx / d) * 1.2, WATER_Y + 0.3, nz - (dz / d) * 1.2), 10, 0xdff3ff, 1.8, 0.4, 3);
      if (this.t - this.iceToldAt > 8) {
        this.iceToldAt = this.t;
        this.tell(['Bum! Um icebergue! Rema à volta dele.']);
      }
      return;
    }
    if (this.boatBlocked(nx, nz)) {
      this.bv *= 0.3;
      if (Math.abs(this.bv) > 0.3 && this.t - this.edgeToldAt > 3) {
        this.edgeToldAt = this.t;
        thud();
      }
      // slide along whatever stopped her
      if (!this.boatBlocked(nx, this.bz) && !this.iceAt(nx, this.bz)) this.bx = nx;
      else if (!this.boatBlocked(this.bx, nz) && !this.iceAt(this.bx, nz)) this.bz = nz;
      return;
    }
    this.bx = nx;
    this.bz = nz;
  }
  private updateBoat(dt: number, paused: boolean): void {
    const b = this.world.boat;
    b.position.set(this.bx, WATER_Y + 0.25 + Math.sin(this.t * 1.3) * 0.05, this.bz);
    b.rotation.y = this.bh;
    b.rotation.z = Math.sin(this.t * 0.9) * 0.03;
    // the oars: sweeping while she rows, resting otherwise
    const rowing = this.boatSeat.active && !paused && Math.abs(this.bv) > 0.2;
    if (rowing) this.stroke += dt * (1.6 + Math.abs(this.bv) * 0.25);
    const ph = this.stroke * Math.PI * 2;
    this.world.oars.forEach((o, i) => {
      const s = i === 0 ? -1 : 1;
      o.rotation.y = rowing ? s * Math.sin(ph) * 0.45 : 0;
      o.rotation.z = -s * (rowing ? 0.2 + Math.max(0, Math.cos(ph)) * 0.12 : 0.28);
    });
    if (rowing && Math.floor((this.stroke - dt * 2) % 1) !== Math.floor(this.stroke % 1)) noise(0.3, 900, 0.03, 0.6);
    if (this.boatSeat.active) {
      this.poseArms(rowing ? 1.0 + Math.sin(ph) * 0.45 : 1.0, 0);
      // little wake behind a moving boat
      if (!paused && Math.abs(this.bv) > 1.5 && Math.random() < dt * 6) this.burst(new THREE.Vector3(this.bx + Math.sin(this.bh) * 2.6, WATER_Y + 0.1, this.bz + Math.cos(this.bh) * 2.6), 1, 0xdff3ff, 0.5, 0.35, 0.5, 0.6);
      if (!paused && this.boat === 'row') {
        // the islet: the sunstone flies to her
        const dI = Math.hypot(this.bx - ISLET.x, this.bz - ISLET.z);
        if (dI < 45) this.onceNow('islet-see', ['Olha! Uma ilha com um monte de pedras! Rema até lá.']);
        if (dI < ISLET.r + 5 && !this.hasArt('pedra') && this.t - this.homeToldAt > 10) {
          this.homeToldAt = this.t;
          this.tell(['Chegaste à ilha!', 'Carrega no espaço, ou toca em ti, para saíres do barco. Depois vai buscar a pedra.']);
        }
        // a reminder now and then, while the stone is still out there
        if (!this.hasArt('pedra') && this.t - this.starToldAt > 30) {
          this.starToldAt = this.t;
          this.tell(['Segue a estrela mais brilhante!']);
        }
      }
    }
    if (!this.boatSeat.active && this.near(BOARD.x, BOARD.z, 7)) this.onceNow('boat-see', [this.flag('vik:rowed') ? 'O teu barco!' : 'Um barco viking, com uma cabecinha de dragão! Vai até ao fim do cais para entrares.']);
    // the sunstone turns on the cairn, the beacon breathes
    if (this.stone.visible && !this.hasArt('pedra')) {
      this.stone.rotation.y += dt * 0.9;
      this.stone.position.y = this.world.cairnTop.y + Math.abs(Math.sin(this.t * 2)) * 0.12;
      spinGlints(this.stoneGlint, this.t);
      this.world.beacon.scale.setScalar(3.5 + Math.sin(this.t * 2.2) * 0.6);
    }
  }

  // ------------------------------------------------------------------ her arms (after main's player.update)
  private restoreArms(): void {
    this.posedArms?.forEach((a, i) => this.armRest[i] && a.rotation.copy(this.armRest[i]));
    this.posedArms = null;
    this.hammer?.removeFromParent();
    this.hammer = null;
  }
  /** Both arms forward (rowing: `right` = left too), or the right one raised with the hammer (`right` = its angle). */
  private poseArms(left: number, right: number): void {
    const arms = this.ctx.herArms?.() ?? [];
    if (!arms.length) return;
    if (this.posedArms && this.posedArms[0] !== arms[0]) {
      this.posedArms = null;
      this.hammer = null;
    }
    if (!this.posedArms) {
      this.posedArms = arms.slice();
      this.armRest = arms.map((a) => a.rotation.clone());
    }
    arms.forEach((a, i) => a.rotation.set(i === 1 && right ? right : left, 0, i === 0 ? -0.15 : 0.15));
  }

  // ------------------------------------------------------------------ the smithy
  private buildSmithy(obstacles: Obstacle[]): void {
    this.place(this.smith, SMITH.x, SMITH.z, Math.PI / 2, obstacles, 0.45);
    // the smith's apron and his big hammer
    const apron = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.9, 0.05), mat(0x5c4630));
    apron.position.set(0, 0.95, -0.42);
    this.smith.body.add(apron);
    const hm = hammerModel();
    hm.scale.setScalar(1.6);
    hm.position.set(0, -0.7, 0);
    this.smith.armR.add(hm);
    const join = (): boolean => {
      if (this.hasArt('capacete')) {
        this.wave(this.smith);
        this.tell([this.girl('O teu capacete fica-te muito bem! És uma verdadeira viking.', 'O teu capacete fica-te muito bem! És um verdadeiro viking.')]);
        return false;
      }
      return true;
    };
    this.things.push(
      { ...this.tapAt(ANVIL.x, ANVIL.z, 0.8, [1.0, 1.0, 1.4], [STRIKE.x - 0.3, STRIKE.z], 2.2, join), seat: this.anvil },
      { object: this.smith.group, position: new THREE.Vector3(STRIKE.x - 0.3, 0, STRIKE.z), radius: 2.2, requiresClick: true, keepClear: 1.2, seat: this.anvil, interact: join },
      this.tapAt(FORGE.x, FORGE.z, 1.0, [1.4, 1.4, 1.8], [SMITHY.x0 + 1.5, SMITHY.z1 - 2.5], 2.5, () => {
        this.burst(new THREE.Vector3(FORGE.x, 1.2, FORGE.z), 8, 0xffa94d, 1.4, 0.25, -0.5, 0.8);
        noise(0.6, 400, 0.12);
        this.tell(['A forja! O carvão fica tão quente que o ferro fica cor de laranja e mole.']);
      }),
    );
    addNoSpawnZone({ minX: SMITHY.x0 - 2, maxX: SMITHY.x1 + 1, minZ: SMITHY.z0 - 1, maxZ: SMITHY.z1 + 1 });
  }
  anvilJoin(): void {
    this.smithT = 0;
    this.hitThisCycle = false;
    this.wave(this.smith);
    feel('play');
    this.tell(this.flag('vik:smith')
      ? ['Vamos lá! Tim, tim… e tu: TAM!']
      : ['Obrigado! Eu bato duas vezes: tim, tim! E logo a seguir bates tu, com força: TAM!', 'Toca quando o ferro brilhar!']);
    this.ctx.setFlag('vik:smith', 1);
  }
  anvilTap(): void {
    if (this.hasArt('capacete') || this.helmetAt > 0) return;
    this.herSwing = 1;
    const ph = this.smithT % CYCLE;
    const good = ph > HER_BEAT - 0.3 && ph < HER_BEAT + 0.55;
    if (good && !this.hitThisCycle) {
      this.hitThisCycle = true;
      this.hits++;
      tam();
      feel('play');
      this.burst(new THREE.Vector3(ANVIL.x, 0.95, ANVIL.z), 14, 0xffc04d, 2.4, 0.18, 6, 0.4);
      if (this.hits >= HITS_NEED) {
        this.helmetAt = this.t + 1.2;
        this.tell(['Isso! Já está!']);
      } else if (this.hits === 1) this.tell(['Boa! Outra vez!']);
      else if (this.hits === HITS_NEED - 1) this.tell(['Só mais uma!']);
      return;
    }
    // too early, too late, or twice on one beat: nothing lost
    nope();
    if (this.t - this.missToldAt > 6) {
      this.missToldAt = this.t;
      this.tell(['Outra vez! Espera que o ferro brilhe.']);
    }
  }
  anvilDone(): boolean {
    return this.hasArt('capacete') && this.helmetAt < 0 && this.flying.length === 0;
  }
  anvilLeave(): void {
    this.restoreArms();
  }
  private updateSmithy(dt: number, paused: boolean): void {
    const working = !this.hasArt('capacete') && (this.anvil.active || this.near(ANVIL.x, ANVIL.z, 16));
    let down = 0;
    let glow = 0;
    if (working && !paused) {
      const before = this.smithT % CYCLE;
      this.smithT += dt;
      const now = this.smithT % CYCLE;
      const crossed = (b: number) => (before <= now ? before < b && now >= b : before < b || now >= b);
      if (now < before) this.hitThisCycle = false;
      for (const b of SMITH_BEATS) if (crossed(b)) {
        tim();
        this.burst(new THREE.Vector3(ANVIL.x, 0.95, ANVIL.z), 5, 0xffc04d, 1.4, 0.12, 6, 0.3);
      }
      // without her, the smith strikes the third time too (so she hears the song)
      if (!this.anvil.active && crossed(HER_BEAT)) {
        tam();
        this.burst(new THREE.Vector3(ANVIL.x, 0.95, ANVIL.z), 8, 0xffc04d, 1.8, 0.15, 6, 0.35);
      }
    }
    if (working) {
      const ph = this.smithT % CYCLE;
      const beats = this.anvil.active ? SMITH_BEATS : [...SMITH_BEATS, HER_BEAT];
      for (const b of beats) {
        const x = ph - b;
        if (x > -0.14 && x <= 0) down = Math.max(down, (x + 0.14) / 0.14);
        else if (x > 0 && x < 0.35) down = Math.max(down, 1 - x / 0.35);
      }
      // the iron glows when it's her turn
      if (this.anvil.active) glow = Math.max(0, 1 - Math.abs(ph - (HER_BEAT + 0.1)) / 0.45);
    }
    this.smith.armR.rotation.x = 2.7 - down * 1.75;
    const iron = this.world.iron.material as THREE.MeshStandardMaterial;
    iron.emissiveIntensity = 0.4 + glow * 2.2;
    this.world.iron.scale.setScalar(1 + glow * 0.15);
    // her hammer: raised, a quick strike on each tap
    this.herSwing = Math.max(0, this.herSwing - dt / 0.28);
    if (this.anvil.active) {
      this.poseArms(0.5, 2.6 - Math.sin(this.herSwing * Math.PI) * 1.7);
      const arms = this.ctx.herArms?.() ?? [];
      if (arms[1] && (!this.hammer || this.hammer.parent !== arms[1])) {
        this.hammer?.removeFromParent();
        this.hammer = hammerModel();
        this.hammer.position.set(0, -0.55, 0);
        arms[1].add(this.hammer);
      }
    }
    // the forge breathes
    const coals = this.world.coals.material as THREE.MeshStandardMaterial;
    coals.emissiveIntensity = 1.1 + Math.sin(this.t * 3) * 0.2 + Math.random() * 0.1;
    this.world.forgeLight.intensity = 5.5 + Math.sin(this.t * 7) * 0.6 + Math.random() * 0.4;
    if (!this.hasArt('capacete') && this.near(SMITH.x - 1, SMITH.z, 8)) this.once('vik:smithsee', ['Olá! Sou o ferreiro. Queres ajudar-me a malhar o ferro? Toca na bigorna!']);
    // the helmet is made: it appears on the anvil and flies to her, and she puts it on
    if (this.helmetAt > 0 && this.t >= this.helmetAt) {
      this.helmetAt = -1;
      const h = helmetModel();
      h.scale.setScalar(1.3);
      h.position.set(ANVIL.x, 1.35, ANVIL.z);
      this.root.add(h);
      this.burst(h.position.clone(), 12, 0xdee2e6, 1.4, 0.3);
      this.ctx.wear('head', 'era-capacete');
      this.award('capacete', h, ['O ferreiro fez-te um capacete viking!']);
    }
  }

  // ------------------------------------------------------------------ fishing and the fisherwoman
  private buildFishing(obstacles: Obstacle[]): void {
    this.place(this.fisher, FISHER.x, FISHER.z, 0, obstacles, 0.45);
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.3, 0.45, 12, 1, true), mat(0xb08a5e, { side: THREE.DoubleSide }));
    basket.position.set(FISHER.x + 1.1, 0.23, FISHER.z + 0.3);
    this.root.add(basket);
    for (let k = 0; k < 3; k++) {
      const f = fishModel(false);
      f.position.set(FISHER.x + 1.0 + k * 0.1, 0.42, FISHER.z + 0.25 + (k - 1) * 0.12);
      f.rotation.y = k;
      this.root.add(f);
    }
    obstacles.push(box(FISHER.x + 1.1, FISHER.z + 0.3, 0.45));
    // the drying rack with fish hanging, behind her
    const rack = new THREE.Group();
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.2, 5), mat(0x5c3d24));
      post.position.set(s * 1.4, 1.1, 0);
      rack.add(post);
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3, 5), mat(0x5c3d24));
    bar.rotation.z = Math.PI / 2;
    bar.position.y = 2.0;
    rack.add(bar);
    for (let k = 0; k < 7; k++) {
      const f = fishModel(true);
      f.children.slice(-1)[0].visible = false;
      f.position.set(-1.2 + k * 0.4, 1.7, 0);
      f.rotation.x = Math.PI / 2;
      rack.add(f);
    }
    rack.position.set(FISHER.x - 1.5, 0, FISHER.z + 4);
    this.root.add(rack);
    obstacles.push({ minX: FISHER.x - 3.1, maxX: FISHER.x + 0.1, minZ: FISHER.z + 3.8, maxZ: FISHER.z + 4.2 });
    // the fish in the air: tap it (or Enter on the shore) = caught
    this.root.add(this.fishMesh);
    this.things.push({
      object: this.fishMesh,
      position: this.fishSpot,
      radius: 3,
      requiresClick: true,
      interact: () => {
        this.catchFish();
        return false;
      },
    });
    this.things.push(this.personTap(this.fisher, () => this.fisherLines(), 2.6));
    addNoSpawnZone({ minX: FISHER.x - 4, maxX: FISHER.x + 3, minZ: SHORE, maxZ: FISHER.z + 5 });
  }
  private fisherLines(): string[] {
    const n = this.flag('vik:fish');
    if (n >= FISH_NEED) return ['Obrigada pelo peixe! Já tenho que chegue para o jantar.'];
    return [`Preciso de ${FISH_NEED === 3 ? 'três' : FISH_NEED} peixes para o jantar. Já tenho ${['zero', 'um', 'dois'][n] ?? n}.`, 'Quando um peixe saltar da água, toca nele!'];
  }
  private catchFish(): void {
    const at = this.fish ? this.fishMesh.position.clone() : new THREE.Vector3(this.ctx.player.x, WATER_Y, SHORE - 2);
    if (this.fish && this.fish.t > 0.05 && this.fish.t < FISH_AIR - 0.05) {
      this.fish = null;
      this.fishMesh.visible = false;
      this.nextFish = FISH_EVERY;
      this.ctx.give(FISH_ITEM);
      [784, 988, 1175].forEach((f, i) => tone(f, i * 0.08, 0.12, 'triangle', 0.05));
      this.burst(at, 8, 0xd0ebff, 1.6, 0.35);
      splash(0.06);
      this.tell(this.flag('vik:caught') ? ['Mais um peixe!'] : ['Apanhaste um peixe!', 'Leva-o à pescadora.']);
      this.ctx.setFlag('vik:caught', 1);
    } else this.tell(['Quase! Espera que o peixe salte.']);
  }
  private updateFishing(dt: number, paused: boolean): void {
    const p = this.ctx.player;
    // fishing: anywhere on the shore (not on the pier) a fish jumps in front of her now and then
    const bank = p.z < SHORE + 4 && Math.abs(p.x) < 50 && !(p.x > PIER.x0 - 3 && p.x < PIER.x1 + 3) && !this.boatSeat.active;
    if (bank && !this.atBank) {
      this.nextFish = Math.min(this.nextFish, 1.8);
      this.fishX = p.x + (Math.random() - 0.5) * 4;
      this.rippled = false;
    }
    this.atBank = bank;
    if (bank) this.fishSpot.set(p.x, 0, p.z);
    else this.fishSpot.set(9999, 0, 9999); // (away from the shore the fish can't be reached: no "Quase!" by the fisherwoman)
    if (bank && !paused) {
      this.nextFish -= dt;
      if (!this.fish && !this.rippled && this.nextFish < 1) {
        this.rippled = true;
        this.burst(new THREE.Vector3(this.fishX, WATER_Y + 0.05, SHORE - 2.6), 6, 0xd0ebff, 0.8, 0.35);
      }
      if (!this.fish && this.nextFish <= 0) {
        this.fish = { t: 0, x: this.fishX };
        this.fishMesh.visible = true;
        splash(0.06);
      }
    }
    if (this.fish) {
      const f = this.fish;
      if (!paused) f.t += dt;
      const u = f.t / FISH_AIR;
      this.fishMesh.position.set(f.x + u * 1.5, WATER_Y + Math.sin(Math.min(1, u) * Math.PI) * 2.0, SHORE - 2.6);
      this.fishMesh.rotation.set(-1.2 + u * 2.4, Math.PI / 2, 0);
      if (u >= 1) {
        this.burst(this.fishMesh.position.clone().setY(WATER_Y + 0.1), 6, 0xd0ebff, 1.4, 0.3);
        this.fish = null;
        this.fishMesh.visible = false;
        this.nextFish = FISH_EVERY;
        this.fishX = p.x + (Math.random() - 0.5) * 4;
        this.rippled = false;
      }
    }
    // the fisherwoman: first meeting, and taking the fish she brings
    if (this.near(FISHER.x, FISHER.z, 7)) this.once('vik:fishersee', ['Olá! Sou a pescadora. Ajudas-me a apanhar peixe para o jantar?', 'Quando um peixe saltar da água, toca nele!']);
    const have = this.ctx.bagCount(FISH_ITEM);
    if (have > 0 && this.near(FISHER.x, FISHER.z, 2.8) && !paused) {
      this.ctx.useUp(FISH_ITEM, have);
      // she only pays for the first three fish (Telmo 2026-12-13): after that she thanks her, without coins
      const before = this.flag('vik:fish');
      const paid = Math.max(0, Math.min(have, FISH_NEED - before));
      if (paid > 0) this.ctx.addCoins(FISH_REWARD * paid);
      this.wave(this.fisher);
      [659, 784, 988].forEach((f, i) => tone(f, i * 0.09, 0.12, 'triangle', 0.05));
      const n = before + have;
      this.ctx.setFlag('vik:fish', n);
      const sum = FISH_REWARD * paid;
      const coins = `Ela dá-te ${({ 2: 'duas', 4: 'quatro', 6: 'seis' } as Record<number, string>)[sum] ?? sum} moedas.`;
      if (before < FISH_NEED && n >= FISH_NEED) {
        this.ctx.setFlag('vik:horn', 1);
        this.tell(['Três peixes! Muito obrigada!', coins, 'Vai à casa comprida, a casa grande de madeira: a família quer agradecer-te!']);
      } else if (n < FISH_NEED) this.tell([`Obrigada! Já tenho ${n === 1 ? 'um' : 'dois'}. Preciso de três.`, coins]);
      else this.tell(['Mais peixe! Obrigada!', 'Já tenho peixe que chegue para o jantar.']);
    }
  }

  // ------------------------------------------------------------------ the longhouse
  private buildLonghouse(obstacles: Obstacle[]): void {
    // the mother by the fire, stirring the pot
    this.place(this.mother, MOTHER.x, MOTHER.z, VikingPlay.face(MOTHER.x, MOTHER.z, HEARTH.x + 1.3, HEARTH.z), obstacles, 0.45);
    const spoon = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.0, 5), mat(0x8a6038));
    spoon.position.set(0, -0.75, -0.2);
    spoon.rotation.x = 0.5;
    this.mother.armR.add(spoon);
    this.mother.armR.rotation.x = 0.9;
    // the father sits on the bench, mending a net; the grandmother spins wool; the little boy plays with a wooden horse
    const father = norse({ skin: 0xe8b894, hair: 0xc9a050, tunic: 0x7a3b2b, beard: 0xc9a050, cloak: 0x3b5a3b });
    this.sit(father, FATHER.x, FATHER.z, Math.PI, 0.49);
    father.armL.rotation.x = father.armR.rotation.x = 0.8;
    const net = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6, 6, 3), new THREE.MeshBasicMaterial({ color: 0xc9b48a, wireframe: true }));
    net.position.set(FATHER.x, 0.85, FATHER.z - 0.7);
    net.rotation.x = -0.6;
    this.root.add(net);
    this.sit(this.granny, GRANNY.x, GRANNY.z, 0, 0.49);
    const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.5, 4), mat(0x8a6038));
    spindle.position.set(0, -0.75, -0.1);
    this.granny.armR.add(spindle);
    const whorl = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 10), mat(0x6c7178));
    whorl.position.set(0, -0.95, -0.1);
    whorl.name = 'whorl';
    this.granny.armR.add(whorl);
    this.granny.armR.rotation.x = 0.7;
    const little = norse({ skin: 0xf2d3b8, hair: 0xe8c66a, tunic: 0x2f5fa8, scale: 0.55 });
    this.place(little, LITTLE.x, LITTLE.z, Math.PI * 0.8, obstacles, 0.35);
    const horse = new THREE.Group();
    const hb = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.35), mat(0xc08a4a));
    horse.add(hb);
    const hh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 0.12), mat(0xc08a4a));
    hh.position.set(0, 0.12, -0.18);
    horse.add(hh);
    horse.position.set(LITTLE.x + 0.4, 0.18, LITTLE.z - 0.5);
    horse.name = 'horse';
    this.root.add(horse);
    const welcome = () => this.girl('Bem-vinda à nossa casa comprida!', 'Bem-vindo à nossa casa comprida!');
    this.things.push(
      this.personTap(this.mother, () =>
        this.hasArt('corno')
          ? ['Bebe o leite do teu corno! Faz crescer forte.']
          : this.flag('vik:horn')
            ? ['Obrigada por ajudares a pescadora!']
            : [welcome(), 'Estás com frio? Aquece-te ao pé do fogo.', 'A pescadora, na praia, precisa de ajuda para apanhar peixe para o jantar.'], 2.4),
      this.personTap(father, () => ['Os vikings eram agricultores, pescadores e grandes marinheiros!', 'No inverno, a família toda dorme aqui, nestes bancos, em cima das peles.'], 2.4),
      this.personTap(this.granny, () => ['Estou a fiar lã, para fazer roupa bem quentinha.', 'No inverno, aqui no norte, faz muito frio!'], 2.4),
      this.personTap(little, () => ['Este é o meu cavalinho de madeira! Foi o meu pai que o fez.'], 2.0),
    );
  }
  private inLonghouse(): boolean {
    const p = this.ctx.player;
    return p.x > LONG.x0 && p.x < LONG.x1 && p.z > LONG.z0 && p.z < LONG.z1;
  }
  private updateLonghouse(dt: number, paused: boolean): void {
    // the long fire flickers
    this.world.longFire.forEach((f, i) => {
      if (f instanceof THREE.PointLight) f.intensity = 8 + Math.sin(this.t * 6) * 1 + Math.random() * 0.8;
      else f.scale.set(1, 0.8 + Math.abs(Math.sin(this.t * 7 + i * 1.7)) * 0.5, 1);
    });
    const whorl = this.granny.armR.getObjectByName('whorl');
    if (whorl) whorl.rotation.y += dt * 8;
    const horse = this.root.getObjectByName('horse');
    if (horse) horse.position.y = 0.18 + Math.abs(Math.sin(this.t * 3)) * 0.12;
    this.mother.armR.rotation.z = Math.sin(this.t * 2) * 0.25;
    if (!this.inLonghouse()) return;
    this.once('vik:longin', ['A casa comprida! Aqui vive uma família inteira, à volta do fogo.', 'O fumo sai por um buraco no telhado.']);
    // with the three fish given: the family thanks her with the drinking horn
    if (!paused && this.flag('vik:horn') && !this.hasArt('corno') && this.hornAt < 0) {
      this.hornAt = this.t + 1.2;
      this.wave(this.mother);
    }
    if (this.hornAt > 0 && this.t >= this.hornAt && !paused) {
      this.hornAt = -1;
      const h = hornModel();
      h.scale.setScalar(2);
      this.mother.group.updateMatrixWorld(true);
      h.position.copy(this.mother.group.localToWorld(new THREE.Vector3(0, 1.4, -0.6)));
      this.root.add(h);
      this.burst(h.position.clone(), 10, 0xfff3bf, 1.2, 0.3);
      this.award('corno', h, ['Obrigada por ajudares a pescadora!', 'A família da casa comprida dá-te um corno para beber, cheio de leite!']);
    }
  }

  // ------------------------------------------------------------------ people round the village
  private buildPeople(obstacles: Obstacle[]): void {
    // the food stall: bread and smoked fish
    const st = new THREE.Group();
    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.9, 1.0), mat(0x7a5233));
    counter.position.y = 0.45;
    st.add(counter);
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.4, 5), mat(0x5c3d24));
      post.position.set(s * 1.6, 1.2, 0.5);
      st.add(post);
    }
    const awning = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.12, 1.9), mat(0x8a3b2b));
    awning.position.set(0, 2.4, 0.2);
    awning.rotation.x = -0.15;
    st.add(awning);
    for (let k = 0; k < 4; k++) {
      const b = breadModel();
      b.scale.setScalar(1.6);
      b.position.set(-1.3 + k * 0.32, 0.97, -0.15 + (k % 2) * 0.2);
      st.add(b);
      const f = fishModel(true);
      f.scale.setScalar(1.4);
      f.children.slice(-1)[0].visible = false;
      f.position.set(0.5 + k * 0.3, 0.98, -0.1);
      f.rotation.y = Math.PI / 2;
      st.add(f);
    }
    st.position.set(STALL.x, 0, STALL.z);
    this.root.add(st);
    obstacles.push({ minX: STALL.x - 1.7, maxX: STALL.x + 1.7, minZ: STALL.z - 0.5, maxZ: STALL.z + 1.4 });
    const seller = norse({ skin: 0xf0c8a8, hair: 0x8a3b12, tunic: 0x8a6a9c, woman: true, apron: 0x2f6f8a, scarf: 0xe9dcc0 });
    this.place(seller, STALL.x, STALL.z + 1.0, Math.PI, null);
    this.sellers.push(seller);
    for (const kind of ['vik-pao', 'vik-peixe-fumado'] as const) {
      const bread = kind === 'vik-pao';
      const x = STALL.x + (bread ? -0.9 : 0.9);
      this.things.push(this.tapAt(x, STALL.z, 0.9, [1.6, 1.0, 1.0], [x, STALL.z - 1.4], 1.6, () => {
        if (this.ctx.coins() < FOOD_COST) {
          nope();
          this.shakeHead(seller);
          this.tell([bread ? 'O pão custa uma moeda.' : 'O peixe fumado custa uma moeda.']);
          return false;
        }
        this.ctx.addCoins(-FOOD_COST);
        feel('shop');
        this.wave(seller);
        [659, 784].forEach((f, i) => tone(f, i * 0.09, 0.12, 'triangle', 0.05));
        this.ctx.give(kind);
        this.tell([bread ? 'Pão de cevada, quentinho! Toca nele para comeres.' : 'Peixe fumado! Os vikings secavam e fumavam o peixe para o inverno. Toca nele para comeres.']);
        return true;
      }));
    }
    this.things.push(this.personTap(seller, () => ['Pão e peixe fumado! Cada um custa uma moeda.'], 2.8));
    // the saga-teller on a log by his fire, children listening
    const fire = new THREE.Group();
    for (let k = 0; k < 8; k++) {
      const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), mat(0x6c7178));
      s.position.set(Math.cos((k / 8) * Math.PI * 2) * 0.8, 0.12, Math.sin((k / 8) * Math.PI * 2) * 0.8);
      fire.add(s);
    }
    for (let k = 0; k < 4; k++) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.9, 6), new THREE.MeshBasicMaterial({ color: k % 2 ? 0xffb02e : 0xff6a1a, transparent: true, opacity: 0.85 }));
      f.position.set(Math.cos(k * 1.6) * 0.2, 0.45, Math.sin(k * 1.6) * 0.2);
      fire.add(f);
      this.sagaFire.push(f);
    }
    const light = new THREE.PointLight(0xff9a40, 7, 14, 1.6);
    light.position.y = 1.2;
    fire.add(light);
    this.sagaFire.push(light);
    fire.position.set(SAGA_FIRE.x, 0, SAGA_FIRE.z);
    this.root.add(fire);
    obstacles.push(box(SAGA_FIRE.x, SAGA_FIRE.z, 1.0, 0.6));
    const logM = mat(0x6b4a2e);
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 1.6, 8), logM);
    log.rotation.z = Math.PI / 2;
    log.position.set(SAGA.x, 0.25, SAGA.z);
    this.root.add(log);
    const teller = norse({ skin: 0xe8c2a4, hair: 0xdee2e6, tunic: 0x3b4a6b, beard: 0xf1f3f5, cloak: 0x7a3b2b });
    this.sit(teller, SAGA.x, SAGA.z, 0, 0.5);
    teller.armL.rotation.x = 1.0;
    teller.armR.rotation.x = 1.4;
    obstacles.push({ minX: SAGA.x - 0.9, maxX: SAGA.x + 0.9, minZ: SAGA.z - 0.5, maxZ: SAGA.z + 0.5 });
    this.sellers.push(teller);
    const listeners: [number, number, number][] = [[SAGA_FIRE.x - 2.3, SAGA_FIRE.z + 0.6, 0xb03a2e], [SAGA_FIRE.x + 2.3, SAGA_FIRE.z + 0.4, 0x2f6f8a], [SAGA_FIRE.x - 1.6, SAGA_FIRE.z - 1.9, 0x5c7a5a]];
    for (const [x, z, c] of listeners) {
      const kid = norse({ skin: 0xf2d3b8, hair: [0xe8c66a, 0x8a3b12, 0x5c3a1a][Math.floor(Math.abs(x)) % 3], tunic: c, scale: 0.55 });
      this.sit(kid, x, z, VikingPlay.face(x, z, SAGA.x, SAGA.z), 0.05);
      obstacles.push(box(x, z, 0.4));
    }
    const saga = [
      'Vou contar-te uma saga, uma história dos vikings.',
      'Há mil anos, um viking chamado Leif Erikson partiu no seu barco, muito para oeste.',
      'Navegou dias e dias pelo mar, a olhar para o Sol e para as estrelas.',
      'E um dia viu uma terra nova, cheia de árvores e de uvas!',
      'Era a América! Leif chegou lá quase quinhentos anos antes de Colombo.',
      'E esta é a saga de Leif Erikson. Fim!',
    ];
    this.things.push({ ...this.personTap(teller, () => saga, 3.2), position: new THREE.Vector3(SAGA.x + 2.2, 0, SAGA.z - 0.8) });
    addNoSpawnZone({ minX: SAGA_FIRE.x - 4, maxX: SAGA_FIRE.x + 4, minZ: SAGA_FIRE.z - 4, maxZ: SAGA.z + 2 });
    // two children playing at warriors with wooden swords and little shields
    for (const s of [-1, 1]) {
      const kid = norse({ skin: 0xf2d3b8, hair: s < 0 ? 0xd9a441 : 0x5c3a1a, tunic: s < 0 ? 0x2b8a3e : 0xc0392b, woman: s > 0, apron: s > 0 ? 0x2f5fa8 : undefined, braids: s > 0, scale: 0.6 });
      const x = KIDS.x + s * 1.3;
      this.place(kid, x, KIDS.z, s < 0 ? -Math.PI / 2 : Math.PI / 2, obstacles, 0.35);
      const sword = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.8), mat(0xc9a06b));
      sword.position.set(0, -0.68, -0.35);
      kid.armR.add(sword);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.05, 0.05), mat(0x8a6038));
      guard.position.set(0, -0.68, 0.02);
      kid.armR.add(guard);
      const sh = shield(s < 0 ? 0 : 1, 0.32);
      sh.position.set(-0.1, -0.5, -0.15);
      sh.rotation.y = Math.PI;
      kid.armL.add(sh);
      kid.armL.rotation.x = 1.2;
      this.kids.push(kid);
      this.things.push(this.personTap(kid, () => ['Estamos a brincar aos guerreiros!', 'As nossas espadas são de madeira: não magoam ninguém.'], 2.2));
    }
    addNoSpawnZone({ minX: KIDS.x - 3, maxX: KIDS.x + 3, minZ: KIDS.z - 2, maxZ: KIDS.z + 2 });
    // the boat-builder on the beach with a boat's keel and ribs on trestles, chopping with his axe
    const frame = new THREE.Group();
    const keel = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.2, 7), mat(0x8a6038));
    keel.position.y = 0.8;
    frame.add(keel);
    for (let k = 0; k < 7; k++) {
      const z = -2.7 + k * 0.9;
      const u = Math.abs(z) / 3.5;
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.75 * (1 - u * u * 0.7), 0.05, 4, 10, Math.PI), mat(0xa07a4a));
      rib.rotation.z = Math.PI;
      rib.position.set(0, 1.6, z);
      rib.scale.y = 1.1;
      frame.add(rib);
    }
    const prow = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.07, 4, 10, Math.PI / 2), mat(0x8a6038));
    prow.rotation.y = Math.PI / 2;
    prow.position.set(0, 0.85, -3.5 + 0.7);
    frame.add(prow);
    for (const z of [-2.2, 2.2]) {
      const tr = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.7, 0.15), mat(0x5c3d24));
      tr.position.set(0, 0.35, z);
      frame.add(tr);
    }
    frame.position.set(BUILDER.x - 2.6, 0, BUILDER.z - 1.2);
    frame.rotation.y = Math.PI / 2;
    this.root.add(frame);
    obstacles.push({ minX: BUILDER.x - 6.2, maxX: BUILDER.x + 1, minZ: BUILDER.z - 2.1, maxZ: BUILDER.z - 0.3 });
    this.place(this.builder, BUILDER.x, BUILDER.z + 0.2, VikingPlay.face(BUILDER.x, BUILDER.z, BUILDER.x - 2.6, BUILDER.z - 1.2), obstacles, 0.45);
    const axe = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.7, 5), mat(0x8a6038));
    handle.rotation.x = Math.PI / 2;
    handle.position.z = -0.3;
    axe.add(handle);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.14), mat(0x9aa3ad, { metalness: 0.6 }));
    blade.position.set(0, -0.08, -0.62);
    axe.add(blade);
    axe.position.set(0, -0.7, 0);
    this.builder.armR.add(axe);
    this.things.push(this.personTap(this.builder, () => ['Estou a construir um barco! Os barcos vikings eram compridos e rápidos, e iam muito longe.', 'O teu barco está no fim do cais. Queres remar?'], 2.6));
    addNoSpawnZone({ minX: BUILDER.x - 7, maxX: BUILDER.x + 2, minZ: SHORE, maxZ: BUILDER.z + 2 });
    // rune stones: tap = what they are
    for (const s of RUNESTONES)
      this.things.push(this.tapAt(s.x, s.z, 1.1, [1.4, 2.4, 1.4], [s.x, s.z + 1.6], 2.4, () => {
        this.tell(['É uma pedra rúnica!', 'Os vikings escreviam com letras chamadas runas, riscadas na pedra.']);
      }));
  }
  private updatePeople(dt: number): void {
    this.kids.forEach((k, i) => {
      const ph = this.t * 3.2 + i * Math.PI;
      k.armR.rotation.x = 1.5 + Math.sin(ph) * 0.8;
      k.group.position.y = Math.abs(Math.sin(ph)) * 0.08;
    });
    this.builder.armR.rotation.x = 1.6 + Math.max(0, Math.sin(this.t * 3)) * 1.2;
    if (Math.sin(this.t * 3) < -0.95 && this.near(BUILDER.x, BUILDER.z, 20) && Math.random() < dt * 20) noise(0.06, 1800, 0.04, 1.2);
    this.sagaFire.forEach((f, i) => {
      if (f instanceof THREE.PointLight) f.intensity = 6.5 + Math.sin(this.t * 6.5) * 0.8 + Math.random() * 0.6;
      else f.scale.set(1, 0.8 + Math.abs(Math.sin(this.t * 7 + i * 1.3)) * 0.5, 1);
    });
    this.sellers.forEach((s, i) => (s.head.rotation.y = Math.sin(this.t * 0.6 + i) * 0.3));
    if (this.near(SAGA_FIRE.x, SAGA_FIRE.z, 8)) this.once('vik:sagasee', ['Um contador de sagas! As sagas são as histórias dos vikings. Toca nele para ouvires uma.']);
  }

  /** The guide keeps quiet (no questions, no hints) while she rows, strikes at the anvil or gets the horn. */
  busy(): boolean {
    return this.boatSeat.active || this.anvil.active || this.hornAt > 0;
  }
  /** Rowing: main.ts keeps the camera low behind the boat (the Pole Star stays in sight). */
  lowCamera(): boolean {
    return this.boatSeat.active;
  }
  /** Nothing she just watches here (main.ts: no idle pause then) — the boat never rows by itself any more. */
  watching(): boolean {
    return false;
  }
  /** Inside the longhouse the camera stays under its roof (main.ts). */
  cameraBox(): { minX: number; maxX: number; minZ: number; maxZ: number; maxY: number } | null {
    if (!this.inLonghouse()) return null;
    return { minX: LONG.x0 + 0.6, maxX: LONG.x1 - 0.6, minZ: LONG.z0 + 0.6, maxZ: LONG.z1 - 0.6, maxY: LONG.h + 0.6 };
  }

  // ------------------------------------------------------------------ Sigrid's hints (eraguide asks)
  hint(): string | null {
    const where: Record<ArtId, string> = {
      corno: this.flag('vik:horn') ? 'A família da casa comprida quer agradecer-te! Entra lá.' : 'A pescadora, na praia, precisa de três peixes para o jantar! Toca nos peixes quando saltarem da água.',
      capacete: 'O ferreiro precisa de ajuda para malhar o ferro! Toca na bigorna.',
      pedra: 'A pedra-do-sol está numa ilha, ao fundo do fiorde. Rema no teu barco e segue a estrela mais brilhante!',
    };
    const missing = VIK_ARTEFACTS.filter((a) => !this.hasArt(a));
    if (missing.length && !this.ready() && Math.random() < 0.7) return where[missing[Math.floor(Math.random() * missing.length)]];
    if (this.ready()) return 'Já tens tudo! Vamos à máquina do tempo!';
    const opts = ['Há pão e peixe fumado na banca. Cada um custa uma moeda.', 'O contador de sagas conta histórias dos vikings!', 'Olha para o céu! As luzes verdes são a aurora boreal.', 'A estrela mais brilhante, lá em cima a norte, é a Estrela Polar.'];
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

    if (this.born > 2.5) this.once('vik:arrived', ['Há cerca de mil anos!', 'Os vikings viviam aqui no norte, em casas de madeira, e eram grandes marinheiros.', 'No inverno, aqui no norte, a noite é muito comprida!']);
    if (this.born > 4) this.once('vik:goal', ['Aqui a máquina do tempo também precisa de cem moedas e de três tesouros:', 'um corno para beber, um capacete viking e a pedra-do-sol.']);

    // the sky and the stars stay round her; the Pole Star twinkles
    this.world.sky.position.set(p.x, 0, p.z);
    this.world.polar.scale.setScalar(22 + Math.sin(this.t * 3.1) * 1.2 + Math.sin(this.t * 7.3) * 0.6);
    if (!paused) (this.world.water.material as THREE.MeshStandardMaterial).map!.offset.y -= dt * 0.01;
    this.world.ships.forEach((s, i) => {
      s.position.y = WATER_Y + 0.3 + Math.sin(this.t * 0.8 + i * 2) * 0.06;
      s.rotation.z = Math.sin(this.t * 0.6 + i) * 0.02;
    });

    this.updateBoat(dt, paused);
    this.updateSmithy(dt, paused);
    this.updateFishing(dt, paused);
    this.updateLonghouse(dt, paused);
    this.updatePeople(dt);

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
      q.v.y -= q.g * dt;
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
    return VIK_ARTEFACTS.map((a) => ({ icon: ART_ICON[a], have: this.hasArt(a) }));
  }

  debug(): Record<string, unknown> {
    return {
      snack: this.snack.debug(),
      ...this.machine.debug(),
      boat: { state: this.boat, active: this.boatSeat.active, x: +this.bx.toFixed(1), z: +this.bz.toFixed(1), h: +this.bh.toFixed(2), v: +this.bv.toFixed(1), recoil: +Math.max(0, this.recoil.t).toFixed(2) },
      smith: { active: this.anvil.active, hits: this.hits, ph: +(this.smithT % CYCLE).toFixed(2) },
      fish: { given: this.flag('vik:fish'), bag: this.ctx.bagCount(FISH_ITEM), air: this.fish ? +this.fish.t.toFixed(2) : -1, next: +this.nextFish.toFixed(1), bank: this.atBank },
      horn: this.flag('vik:horn'),
      inLonghouse: this.inLonghouse(),
      busy: this.busy(),
      half: VIK_HALF,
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
function box(x: number, z: number, h: number, height?: number): Obstacle {
  return { minX: x - h, maxX: x + h, minZ: z - h, maxZ: z + h, ...(height !== undefined ? { height } : {}) };
}

