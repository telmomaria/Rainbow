import * as THREE from 'three';
import { audioContext, chirp, tone } from './audio';
import { feel } from './bus';
import { glints, mat, rng, spinGlints } from './dino-models';
import type { GuideLook } from './dinoguide';
import { EraMachine, type EraMachineOpts } from './eramachine';
import { EraSnack } from './erasnack';
import type { GameCtx } from './gamectx';
import { amphora } from './greece';
import { registerItem, registerWearable } from './items';
import type { SwingSeat } from './props';
import {
  ANFORA,
  BOX,
  CGATE,
  CIRCUS,
  COLOS,
  DENARIO,
  FOUNTAIN,
  KIDS,
  MOSAIC,
  POOL,
  QUAY,
  RIVER_X,
  ROM_MACHINE,
  SENATOR,
  STALLS,
  TEMPLE,
  TERMAS,
  TRACK_R,
  TRACK_U,
  U_LINE,
  mosaicTex,
  trackPos,
  type RomeWorld,
  ROADS,
} from './rome';
import { addNoSpawnZone } from './spawn';
import { buildFolk, type Folk } from './venue';
import type { Interactable, Obstacle } from './world';

/**
 * What she does in the Roman Empire, about 2000 years ago (Season 2, level 6 — docs/season2.md). Walk up / tap:
 *  - Treasures (2 in plain sight + 1 hard): the golden denarius on the rim of the Fórum's fountain (where the aqueduct's
 *    water arrives), the little amphora on a crate on the quay of the Tiber, by the merchant's boat, and the laurel
 *    crown — the hard one: win the chariot race in the Circus Maximus. She drives the white biga herself: the horses
 *    run by themselves; ←/→ (or a tap on the ground to one side) = move left / right on the track, ↑ = faster, ↓ =
 *    slower, Space / Enter = get off. Two laps round the spina; the other three bigas start a little ahead: overtake
 *    them without bumping (a bump only slows her down — no coins lost). A gentle help steers her round a biga right in
 *    front if she isn't steering. Winning: the emperor gives a thumbs up and puts the laurel crown on her (worn, saved)
 *    + the treasure + 3 coins once.
 *  - Colosseum: ticket 5 at the booth; tap the entrance / Enter = she sits in the front row and watches the
 *    gladiators: a pretend fight with shields (they bump shields, one falls on his bottom, the other helps him up, they
 *    bow), the public claps, the emperor gives a thumbs up. No weapons, no one gets hurt. One every ~1.5 min.
 *  - Termas: tap the warm pool / Enter beside it = she sits in the water (energy, like the SPA); any key = out.
 *  - The mosaic: help the mosaicist finish the dolphin (+3, once). The senator's message to the baker (+2, once).
 *  - Bread and grapes (1 each); the aguadeiro at the fountain; children with hoops; Augustus' statue; the temple.
 * The "bichos maus" are pompous legionaries (monsters.ts look 'legionary': the helmet slips over their eyes). Guide:
 * Lívia, a Roman girl. Money: the normal coins. Progress: flags `rom:*` (Novo jogo clears them).
 */

export const ROM_ARTEFACTS = ['denario', 'anfora', 'louros'] as const;
type ArtId = (typeof ROM_ARTEFACTS)[number];
const ART_NAME: Record<ArtId, string> = { denario: 'o denário de ouro', anfora: 'a ânfora pequenina', louros: 'a coroa de louros' };
/** A gold coin with an emperor's head (no emoji: 🪙 would look like the game's own coins). */
const DENARIO_ICON =
  '<svg class="icon-svg" viewBox="0 0 64 64" width="1em" height="1em" style="vertical-align:-0.12em"><circle cx="32" cy="32" r="28" fill="#f2c230" stroke="#a87b0a" stroke-width="4"/><circle cx="32" cy="32" r="21" fill="none" stroke="#c9970f" stroke-width="2" stroke-dasharray="3 3"/><path fill="#a87b0a" d="M27 17c7-3 14 1 15 8 0 3-1 4 1 7l3 4-3 1 1 4c0 3-3 4-6 4h-2l-1 6h-9l1-9c-4-3-5-8-4-13 1-6 2-9 4-12z"/><path fill="none" stroke="#3f8f3a" stroke-width="3" d="M25 20c5-4 12-4 16 1"/></svg>';
/** A laurel wreath: two branches of leaves, open at the top, tied with a red ribbon. */
const LAUREL_ICON = (() => {
  let leaves = '';
  for (const side of [-1, 1])
    for (let k = 0; k < 7; k++) {
      const a = (-80 + k * 22) * (Math.PI / 180); // from the bottom up the side
      const x = 32 + side * Math.cos(a) * 21;
      const y = 34 - Math.sin(a) * 21;
      const rot = (side > 0 ? -a : Math.PI + a) * (180 / Math.PI) + side * 30;
      leaves += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="6.5" ry="2.8" transform="rotate(${rot.toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
    }
  return `<svg class="icon-svg" viewBox="0 0 64 64" width="1em" height="1em" style="vertical-align:-0.12em"><g fill="#3f8f3a">${leaves}</g><path fill="#c92a2a" d="M28 54l4-4 4 4-2 7-2-4-2 4z"/></svg>`;
})();
const ART_ICON: Record<ArtId, string> = { denario: DENARIO_ICON, anfora: '🏺', louros: LAUREL_ICON };
const ART_FACT: Record<ArtId, string> = {
  denario: 'O denário era a moeda de Roma. Tinha a cara do imperador.',
  anfora: 'Nas ânforas os romanos guardavam azeite, vinho e trigo, e levavam-nos de barco.',
  louros: 'Os campeões e os imperadores de Roma usavam uma coroa de louros.',
};
const RACE_REWARD = 3;
const MOSAIC_REWARD = 3;
const ERRAND_REWARD = 2;
const TICKET_COST = 5;
const FOOD_COST = 1;
/** The race: two laps; her speeds (cruise, ↑, ↓), the rivals' (slower, but they start a little ahead). */
const LAPS = 2;
const HER_SPEED = 9.6;
const HER_FAST = 11;
const HER_SLOW = 6;
const RIVAL_SPEED = [8.0, 8.3, 8.6];
const RIVAL_AHEAD = [3.5, 7.5, 11.5];
const RIVAL_LANE = [4.4, 6.4, 8.2];
const HER_LANE = 9.4;
const R_MIN = CIRCUS.rIn + 0.4;
const R_MAX = CIRCUS.rOut - 0.5;
/** Chariots closer than this across the track touch; closer than BIGA_LEN along it, one is behind the other. */
const BIGA_W = 1.45;
const BIGA_LEN = 3.7;
/** Inner lanes are shorter in the bends: up to this much faster there. */
const CURVE_GAIN = 0.15;
/** The gladiator show: the blows of the fight (s), the fall, the victory, leaving. */
const GLAD_BLOWS = [10.6, 11.7, 12.8, 13.8, 14.9, 16.0, 17.0, 18.1, 19.2, 20.3, 21.4]; // even = the red one strikes (the last, too)
const GLAD_FALL = 22.4;
const GLAD_WIN = 23.4;
const GLAD_OUT = 31;
/** The gladiator show: its length and the pause between two. */
const SHOW_LEN = 40;
const SHOW_GAP = 60;
const TEAM = [0xc92a2a, 0x1c7ed6, 0x2b8a3e]; // the red, the blue and the green team (she is the white one)
const TEAM_NAME = ['vermelho', 'azul', 'verde'];

export type MachineHooks = Pick<EraMachineOpts, 'energyFull' | 'hasNext' | 'setPlayerVisible' | 'onJump'>;

// ---------------------------------------------------------------- models
/** The golden denarius: a gold coin with the emperor's head, standing on its edge. Faces +Z. */
function denarioModel(): THREE.Group {
  const g = new THREE.Group();
  const gold = mat(0xf2c230, { metalness: 0.6, roughness: 0.3 });
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.025, 20), gold);
  coin.rotation.x = Math.PI / 2;
  coin.position.y = 0.13;
  g.add(coin);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.01, 4, 20), mat(0xd9a520, { metalness: 0.6, roughness: 0.3 }));
  rim.position.set(0, 0.13, 0);
  g.add(rim);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), mat(0xd9a520, { metalness: 0.6, roughness: 0.35 }));
  head.scale.set(0.8, 1, 0.35);
  for (const s of [-1, 1]) {
    const h = head.clone();
    h.position.set(0, 0.14, s * 0.014);
    g.add(h);
  }
  return g;
}
/** The little amphora: terracotta with a black band and a golden lid. */
function smallAmphora(): THREE.Group {
  const g = amphora(0xd2703a);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.03, 5, 16), mat(0x1b1410));
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.42;
  g.add(band);
  const lid = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), mat(0xf2c94c, { metalness: 0.5, roughness: 0.3 }));
  lid.position.y = 0.95;
  g.add(lid);
  return g;
}
/** The laurel crown: dark glossy leaves on a ring, a red ribbon at the back (worn: anchor at the top of the head). */
function laurelModel(): THREE.Group {
  const g = new THREE.Group();
  const twig = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.014, 5, 24), mat(0x5c4630));
  twig.rotation.x = Math.PI / 2;
  g.add(twig);
  const leaf = mat(0x2f7a32, { roughness: 0.5 });
  for (let i = 0; i < 18; i++) {
    const a = Math.PI * 0.62 + (i / 17) * Math.PI * 1.76; // open at the front
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), leaf);
    l.scale.set(0.45, 0.3, 1.7);
    l.position.set(Math.cos(a) * 0.3, 0.03 + (i % 2) * 0.025, Math.sin(a) * 0.3);
    l.rotation.y = -a + (i % 2 ? 0.55 : -0.55);
    g.add(l);
  }
  for (const s of [-1, 1]) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.015), mat(0xc92a2a));
    rib.position.set(s * 0.05, -0.08, 0.3);
    rib.rotation.z = s * 0.25;
    g.add(rib);
  }
  g.position.y = -0.1;
  const root = new THREE.Group();
  root.add(g);
  return root;
}
/** Roman bread (like the loaves found in Pompeii): round, cut into eight. */
function breadModel(): THREE.Group {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), mat(0xc98a45));
  b.scale.set(1, 0.5, 1);
  b.position.y = 0.05;
  g.add(b);
  for (let k = 0; k < 4; k++) {
    const cut = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.012, 0.012), mat(0x8a5a2b));
    cut.position.y = 0.105;
    cut.rotation.y = (k * Math.PI) / 4;
    g.add(cut);
  }
  return g;
}
function grapesModel(): THREE.Group {
  const g = new THREE.Group();
  const m = mat(0x6b2f7a, { roughness: 0.45 });
  const rows = [4, 3, 3, 2, 1];
  rows.forEach((n, row) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + row;
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), m);
      s.position.set(Math.cos(a) * 0.012 * n, 0.2 - row * 0.04, Math.sin(a) * 0.012 * n);
      g.add(s);
    }
  });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.06, 4), mat(0x5c4630));
  stem.position.y = 0.24;
  g.add(stem);
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.005, 0.07), mat(0x5c940d));
  leaf.position.set(0.04, 0.24, 0);
  g.add(leaf);
  return g;
}
/** A wax writing tablet: a wooden frame with dark wax (the senator's message). */
function tabletModel(): THREE.Group {
  const g = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.16), mat(0x8a6a44));
  frame.position.y = 0.02;
  g.add(frame);
  const wax = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.01, 0.12), mat(0x3b2f22));
  wax.position.y = 0.04;
  g.add(wax);
  return g;
}
registerItem('pao-roma', { name: 'pão', icon: '🍞', build: breadModel, edible: true });
registerItem('uvas', { name: 'uvas', icon: '🍇', build: grapesModel, edible: true });
registerItem('recado', { name: 'tabuinha do senador', icon: '📜', build: tabletModel, edible: false });
registerWearable('era-louros', { name: 'coroa de louros', slot: 'head', build: laurelModel });
registerItem('art-denario', { name: 'denário de ouro', icon: DENARIO_ICON, build: denarioModel, edible: false });
registerItem('art-anfora', { name: 'ânfora pequenina', icon: '🏺', build: () => {
  const a = smallAmphora();
  a.scale.setScalar(0.45);
  return a;
}, edible: false });
registerItem('art-louros', { name: 'coroa de louros', icon: LAUREL_ICON, build: laurelModel, edible: false });

/**
 * A Roman (wall paintings and statues, ~100 AD): men in a knee-length tunic with a belt (citizens in a white toga
 * wrapped over the left shoulder, senators with a purple stripe), women in a long stola with a palla over the shoulder
 * and the hair in a bun. Faces −Z.
 */
export function roman(o: { skin: number; hair: number; woman?: boolean; cloth?: number; trim?: number; toga?: number; stripe?: number; beard?: number; laurel?: number; scale?: number }): Folk {
  const cloth = o.cloth ?? 0xf2ead8;
  const f = buildFolk({ shirt: cloth, pants: o.skin, skin: o.skin, hair: o.hair, bare: true });
  const linen = mat(cloth);
  if (o.woman) {
    const stola = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.44, 1.25, 14), linen);
    stola.position.y = 0.76;
    stola.castShadow = true;
    f.body.add(stola);
    const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.445, 0.45, 0.08, 14), mat(o.trim ?? 0x9c2f2f));
    hem.position.y = 0.17;
    f.body.add(hem);
    // the palla: a shawl over the left shoulder, across to the right hip
    const palla = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.22, 0.74), mat(o.trim ?? 0x9c2f2f));
    palla.position.set(0, 1.32, 0);
    palla.rotation.z = -0.65;
    f.body.add(palla);
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), mat(o.hair));
    bun.position.set(0, 0.08, 0.27);
    f.head.add(bun);
  } else {
    const tunic = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.42, 0.55, 14), linen);
    tunic.position.y = 0.82;
    tunic.castShadow = true;
    f.body.add(tunic);
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.345, 0.345, 0.06, 14), mat(0x6b4f35));
    belt.position.y = 1.06;
    f.body.add(belt);
    if (o.toga !== undefined) {
      // the toga: a long wrap to the shins and a broad band over the left shoulder, a fold hanging from the left arm
      const tm = mat(o.toga);
      const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.47, 0.95, 14), tm);
      wrap.position.y = 0.62;
      wrap.castShadow = true;
      f.body.add(wrap);
      const sash = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.26, 0.76), tm);
      sash.position.set(0, 1.3, 0);
      sash.rotation.z = 0.7;
      f.body.add(sash);
      const fold = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 0.34), tm);
      fold.position.set(-0.44, 1.08, 0);
      f.body.add(fold);
      if (o.stripe !== undefined) {
        const st = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.06, 0.78), mat(o.stripe));
        st.position.set(0, 1.4, 0);
        st.rotation.z = 0.7;
        f.body.add(st);
      }
    }
  }
  if (o.beard !== undefined) {
    const beard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.14), mat(o.beard));
    beard.position.set(0, -0.18, -0.2);
    f.head.add(beard);
  }
  if (o.laurel !== undefined) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 5, 18), mat(o.laurel, o.laurel === 0xf2c94c ? { metalness: 0.5, roughness: 0.35 } : {}));
    ring.rotation.x = Math.PI / 2 - 0.15;
    ring.position.y = 0.12;
    f.head.add(ring);
  }
  if (o.scale) f.group.scale.setScalar(o.scale);
  return f;
}

/** Lívia, the Roman girl who guides her (eraguide: follows her, hints, asks the age's questions). Faces +Z. */
export const LIVIA: GuideLook = {
  name: 'Lívia',
  city: 'Roma Antiga',
  intro: ['Olá! Eu sou a Lívia!', 'Vivo aqui em Roma. Vem ver o Coliseu e as corridas de bigas!'],
  pitch: 1.4,
  build: () => {
    const f = roman({ skin: 0xe8bf98, hair: 0x6b3a1e, woman: true, cloth: 0xf6e7c1, trim: 0x2f7a32 });
    const root = new THREE.Group();
    f.group.rotation.y = Math.PI; // people face −Z; the guide code wants +Z
    root.add(f.group);
    return { root, head: f.head, legs: [f.legL, f.legR] };
  },
  scale: 0.62,
};

/** A gladiator for the show: helmet with a crest, a broad belt, a big shield and a short sword. Faces −Z. */
function gladiator(kind: 0 | 1): Folk {
  const f = roman({ skin: kind ? 0xc68b5e : 0xe0b48c, hair: 0x2b1d12, cloth: kind ? 0x1c7ed6 : 0xc92a2a });
  const bronze = mat(0xc08a3e, { metalness: 0.5, roughness: 0.4 });
  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 8, 0, Math.PI * 2, 0, Math.PI / 1.9), bronze);
  helm.position.y = 0.04;
  f.head.add(helm);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.03, 16), bronze);
  brim.position.y = 0.0;
  f.head.add(brim);
  if (kind === 0) {
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.3, 0.6), mat(0xc92a2a));
    crest.position.set(0, 0.42, 0.02);
    f.head.add(crest);
  } else {
    for (const s of [-1, 1]) {
      const plume = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.5, 6), mat(0xf8f9fa));
      plume.position.set(s * 0.22, 0.4, 0);
      plume.rotation.z = s * -0.35;
      f.head.add(plume);
    }
  }
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.16, 14), bronze);
  belt.position.y = 1.05;
  f.body.add(belt);
  // the shield in front of his left side
  const shield = kind === 0 ? new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 1.0, 12, 1, true, Math.PI * 0.75, Math.PI * 0.5), mat(0xc92a2a, { side: THREE.DoubleSide })) : new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.06, 18), mat(0x1c7ed6));
  if (kind === 0) {
    shield.position.set(-0.2, 1.15, 0.2); // the curved oblong shield (its arc lies in front, −Z)
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), mat(0xf2c94c, { metalness: 0.5, roughness: 0.3 }));
    boss.position.set(-0.2, 1.15, -0.44);
    f.body.add(boss);
  } else {
    shield.rotation.x = Math.PI / 2;
    shield.position.set(-0.25, 1.2, -0.42);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.035, 5, 18), bronze);
    rim.position.set(-0.25, 1.2, -0.45);
    f.body.add(rim);
  }
  f.body.add(shield);
  // a short sword (gladius) in his right hand, pointing forward when the arm is forward (Telmo 2026-12-13)
  const sword = new THREE.Group();
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 0.025), mat(0xced4da, { metalness: 0.6, roughness: 0.3 }));
  blade.position.y = -0.38;
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.05), bronze);
  guard.position.y = -0.06;
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.14, 6), mat(0x5c3d24));
  grip.position.y = 0.02;
  sword.add(blade, guard, grip);
  // at the hand (the arm hangs down along −Y): the blade carries on along the arm
  sword.position.set(0, -0.62, 0);
  f.armR.add(sword);
  return f;
}

/** The emperor: a purple toga, a golden laurel. A fist with the thumb up on his right arm (shown when he approves). */
function emperor(): { f: Folk; thumb: THREE.Group } {
  const f = roman({ skin: 0xe0b48c, hair: 0x8a8a8a, cloth: 0xf5f1e6, toga: 0x6a2c70, stripe: 0xf2c94c, laurel: 0xf2c94c });
  const thumb = new THREE.Group();
  thumb.position.set(0, -0.72, 0);
  const fist = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), mat(0xe0b48c));
  thumb.add(fist);
  const t = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.12, 3, 6), mat(0xe0b48c));
  t.position.y = 0.14;
  thumb.add(t);
  thumb.visible = false;
  thumb.scale.setScalar(1.8); // big enough to see from the far side of the arena
  f.armR.add(thumb);
  return { f, thumb };
}

/** A friendly low-poly horse with a harness, facing −Z. */
interface Horse {
  g: THREE.Group;
  body: THREE.Group;
  legs: THREE.Group[];
  head: THREE.Group;
}
function horseModel(coat: number, mane: number, plume: number): Horse {
  const g = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 1.15;
  g.add(body);
  const m = mat(coat);
  const torso = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), m);
  torso.scale.set(0.42, 0.46, 0.95);
  torso.position.y = 0.1;
  torso.castShadow = true;
  body.add(torso);
  const legs: THREE.Group[] = [];
  for (const [x, z] of [[-0.22, -0.6], [0.22, -0.6], [-0.22, 0.6], [0.22, 0.6]] as const) {
    const pivot = new THREE.Group();
    pivot.position.set(x, -0.05, z);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.17, 1.0, 0.17), m);
    leg.position.y = -0.5;
    pivot.add(leg);
    const hoof = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.22), mat(0x2b2b2b));
    hoof.position.y = -1.02;
    pivot.add(hoof);
    body.add(pivot);
    legs.push(pivot);
  }
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.95, 0.38), m);
  neck.position.set(0, 0.62, -0.88);
  neck.rotation.x = -0.55;
  body.add(neck);
  const head = new THREE.Group();
  head.position.set(0, 1.05, -1.15);
  body.add(head);
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.32, 0.66), m);
  skull.position.set(0, 0, -0.18);
  skull.rotation.x = -0.4;
  head.add(skull);
  const dark = mat(0x161616);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 4), dark);
    eye.position.set(s * 0.155, 0.1, -0.08);
    head.add(eye);
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.2, 0.07), m);
    ear.position.set(s * 0.09, 0.26, 0.08);
    ear.rotation.z = s * 0.2;
    head.add(ear);
  }
  const maneM = mat(mane);
  const mn = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.95, 0.14), maneM);
  mn.position.set(0, 0.75, -0.72);
  mn.rotation.x = -0.55;
  body.add(mn);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.75, 0.12), maneM);
  tail.position.set(0, -0.15, 1.0);
  tail.rotation.x = -0.35;
  body.add(tail);
  // the harness: a collar strap and a coloured plume on the head (the team's colour)
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.04, 4, 12), mat(0x5c3d24));
  strap.position.set(0, 0.45, -0.75);
  strap.rotation.x = -0.4;
  body.add(strap);
  const pl = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.3, 6), mat(plume));
  pl.position.set(0, 0.32, 0.02);
  head.add(pl);
  return { g, body, legs, head };
}

/** A biga: a two-wheeled racing chariot pulled by two horses side by side. Faces −Z (the horses in front). */
interface Biga {
  g: THREE.Group;
  wheels: THREE.Group[];
  horses: Horse[];
  driver: Folk | null;
  u: number;
  r: number;
  v: number;
  pref: number;
  laneT: number;
  home: number;
  phase: number;
  /** Rival's base speed, or 0 for hers. */
  top: number;
  /** Rival: seconds left moving into her lane in front of her (a little blocking), and before it may try again. */
  blockT: number;
  blockCd: number;
}
function bigaModel(color: number, coats: [number, number]): Pick<Biga, 'g' | 'wheels' | 'horses'> & { blockT: number; blockCd: number } {
  const g = new THREE.Group();
  const wood = mat(0x8a6a44);
  const paint = mat(color, { side: THREE.DoubleSide });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.85), wood);
  floor.position.set(0, 0.55, 0.05);
  g.add(floor);
  // the curved front (breastwork) in the team's colour, a golden rim
  const front = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.8, 14, 1, true, Math.PI / 2, Math.PI), paint);
  front.position.set(0, 0.95, 0);
  front.castShadow = true;
  g.add(front);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.04, 4, 14, Math.PI), mat(0xf2c94c, { metalness: 0.5, roughness: 0.35 }));
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 1.35;
  g.add(rim);
  const wheels: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const w = new THREE.Group();
    w.position.set(s * 0.68, 0.5, 0.15);
    const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.05, 6, 18), wood);
    tyre.rotation.y = Math.PI / 2;
    w.add(tyre);
    for (let k = 0; k < 4; k++) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.9, 0.04), wood);
      sp.rotation.x = (k * Math.PI) / 4;
      w.add(sp);
    }
    const hub = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 4), mat(0xf2c94c, { metalness: 0.5 }));
    w.add(hub);
    g.add(w);
    wheels.push(w);
  }
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 6), wood);
  axle.rotation.z = Math.PI / 2;
  axle.position.set(0, 0.5, 0.15);
  g.add(axle);
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 2.3), wood);
  pole.position.set(0, 1.0, -1.6);
  pole.rotation.x = -0.12;
  g.add(pole);
  const yoke = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.08), wood);
  yoke.position.set(0, 1.42, -2.7);
  g.add(yoke);
  const horses = coats.map((c, i) => {
    const h = horseModel(c, i ? 0x2b1d14 : 0x5c3d24, color);
    h.g.scale.setScalar(0.85);
    h.g.position.set(i ? 0.42 : -0.42, 0, -2.25);
    g.add(h.g);
    return h;
  });
  return { g, wheels, horses, blockT: 0, blockCd: 0 };
}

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
function applause(sec: number, vol = 0.1): void {
  for (let i = 0; i < sec * 22; i++) noise(0.05, 1400 + Math.random() * 1600, vol * (0.5 + Math.random() * 0.5), 1.2, Math.random() * sec);
}
/** The crowd goes "ooooh". */
function ooh(vol = 0.04): void {
  for (let v = 0; v < 4; v++) tone(200 + v * 45, v * 0.03, 0.9, 'sine', vol);
}
/** A horse neighs (a wobbly falling whistle). */
function neigh(vol = 0.05): void {
  for (let k = 0; k < 7; k++) tone(900 - k * 70 + (k % 2) * 60, k * 0.06, 0.09, 'sawtooth', vol * 0.6);
}
/** Trumpets (a little fanfare). */
function fanfare(vol = 0.05): void {
  [392, 523, 659, 784, 659, 784].forEach((f, i) => tone(f, i * 0.14, i === 5 ? 0.5 : 0.16, 'sawtooth', vol * 0.5));
}

/** Seated / sitting crowds drawn with two instanced meshes (bodies + heads); they bounce when they cheer. */
class Crowd {
  private readonly bodies: THREE.InstancedMesh;
  private readonly heads: THREE.InstancedMesh;
  private readonly m = new THREE.Matrix4();
  private still = false;
  constructor(
    root: THREE.Object3D,
    private readonly spots: { x: number; y: number; z: number }[],
    seed: number,
  ) {
    const r = rng(seed);
    const bodyGeo = new THREE.CylinderGeometry(0.2, 0.27, 0.62, 7);
    bodyGeo.translate(0, 0.31, 0);
    const headGeo = new THREE.SphereGeometry(0.17, 8, 6);
    headGeo.translate(0, 0.8, 0);
    this.bodies = new THREE.InstancedMesh(bodyGeo, new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), spots.length);
    this.heads = new THREE.InstancedMesh(headGeo, new THREE.MeshStandardMaterial({ roughness: 0.8 }), spots.length);
    const cloth = [0xf5f1e6, 0xf5f1e6, 0xe8c9a0, 0xc92a2a, 0x1c7ed6, 0x2b8a3e, 0xd9b96b, 0x9c6b9c, 0xf2ead8];
    const skin = [0xe0b48c, 0xd9a77c, 0xc68b5e, 0xf0c8a0, 0xa8714a];
    const c = new THREE.Color();
    spots.forEach((_, i) => {
      this.bodies.setColorAt(i, c.setHex(cloth[Math.floor(r() * cloth.length)]));
      this.heads.setColorAt(i, c.setHex(skin[Math.floor(r() * skin.length)]));
    });
    this.bodies.castShadow = true;
    root.add(this.bodies, this.heads);
    this.update(0, 0);
  }
  update(t: number, cheer: number): void {
    if (cheer <= 0 && this.still) return;
    this.still = cheer <= 0;
    this.spots.forEach((s, i) => {
      const hop = cheer > 0 ? Math.abs(Math.sin(t * 9 + i * 1.7)) * 0.22 * Math.min(1, cheer) : 0;
      this.m.makeTranslation(s.x, s.y + hop, s.z);
      this.bodies.setMatrixAt(i, this.m);
      this.heads.setMatrixAt(i, this.m);
    });
    this.bodies.instanceMatrix.needsUpdate = true;
    this.heads.instanceMatrix.needsUpdate = true;
  }
}

/** Her white biga (SwingSeat with steer: main.ts sends the arrows / taps here; Space / Enter = get off). */
class BigaSeat implements SwingSeat {
  active = false;
  constructor(private readonly owner: RomePlay) {}
  take(): number {
    this.active = true;
    this.owner.raceJoin();
    return 0;
  }
  pose(): { pos: THREE.Vector3; heading: number; tilt: number; stand: boolean } {
    return { ...this.owner.bigaPose(), tilt: 0, stand: true };
  }
  steer(_dt: number, throttle: number, turn: number): void {
    this.owner.raceInput(throttle, turn);
  }
  done(): boolean {
    return this.owner.raceOver();
  }
  leave(): void {
    this.active = false;
    this.owner.raceLeave();
  }
  getOff(): THREE.Vector3 {
    return new THREE.Vector3((CGATE.x0 + CGATE.x1) / 2, 0, CIRCUS.z - CIRCUS.wall - 1.6);
  }
}
/** Her seat in the Colosseum's front row (south side, facing the arena). */
class ColosSeat implements SwingSeat {
  active = false;
  constructor(private readonly owner: RomePlay) {}
  take(): number {
    this.active = true;
    this.owner.colosSit();
    return 0;
  }
  pose(): { pos: THREE.Vector3; heading: number; tilt: number } {
    return { pos: new THREE.Vector3(COLOS.x, COLOS.podium, COLOS.z + HER_ROW * COLOS.b), heading: 0, tilt: 0 };
  }
  leave(): void {
    this.active = false;
    this.owner.colosStand();
  }
  getOff(): THREE.Vector3 {
    return new THREE.Vector3(COLOS.x, 0, COLOS.z + COLOS.b + 1.6);
  }
}
/** Sitting in the warm water of the baths (any key / tap = out). */
const BATH_SPOTS = [POOL.x0 + 2, (POOL.x0 + POOL.x1) / 2, POOL.x1 - 2];
class BathSeat implements SwingSeat {
  active = false;
  i = 0;
  constructor(private readonly owner: RomePlay) {}
  take(p: THREE.Vector3): number {
    this.active = true;
    let best = 0;
    BATH_SPOTS.forEach((x, k) => {
      if (Math.abs(x - p.x) < Math.abs(BATH_SPOTS[best] - p.x)) best = k;
    });
    this.i = best;
    this.owner.bathIn();
    // the courtyard is walled: a camera of its own, just behind and above her, looking over the warm water
    const x = BATH_SPOTS[best];
    window.dispatchEvent(new CustomEvent('rainbow-aerial', { detail: { x, z: POOL.z0 + 2, h: 3.4, fromX: x + 0.8, fromZ: POOL.z1 + 2.6, lookY: 0.3, turn: true } })); // drag turns the view (Telmo 2026-12-13)
    return best;
  }
  pose(i: number): { pos: THREE.Vector3; heading: number; tilt: number } {
    return { pos: new THREE.Vector3(BATH_SPOTS[i] ?? BATH_SPOTS[1], 0.2, POOL.z1 - 0.75), heading: 0, tilt: 0 };
  }
  leave(): void {
    this.active = false;
    window.dispatchEvent(new CustomEvent('rainbow-aerial', { detail: null }));
  }
  getOff(): THREE.Vector3 {
    return new THREE.Vector3(BATH_SPOTS[this.i] ?? BATH_SPOTS[1], 0, POOL.z1 + 1.1);
  }
}

/** Her front-row seat in the Colosseum, as a fraction of the half-axes (the podium's first step). */
const HER_ROW = COLOS.ra + COLOS.step / 2;
const ARENA_R = { a: COLOS.a * COLOS.ra - 0.8, b: COLOS.b * COLOS.ra - 0.8 };

export class RomePlay {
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
  private readonly told = new Set<string>();

  // people
  private readonly senators: Folk[] = [];
  private readonly sellers: Folk[] = [];
  private readonly mosaicist: Folk;
  private readonly aguadeiro: Folk;
  private readonly merchant: Folk;
  private readonly kids: { f: Folk; hoop: THREE.Object3D; a: number; r: number }[] = [];
  private readonly nutKid: Folk;
  private mosaicT = -1;
  // baths
  private readonly bath = new BathSeat(this);
  private bathTick = 0;
  private readonly steam: THREE.Sprite[] = [];
  private readonly attendant: Folk;
  // Colosseum
  private ticket = false;
  private readonly colSeat = new ColosSeat(this);
  private showT = -1;
  private nextShow = 25;
  private readonly glads: Folk[] = [];
  private readonly colEmp: { f: Folk; thumb: THREE.Group };
  private readonly colCrowd: Crowd;
  private colCheer = 0;
  private readonly booth: Folk;
  private readonly porter: Folk;
  // the Circus
  private readonly seat = new BigaSeat(this);
  private readonly bigas: Biga[] = [];
  private race: 'idle' | 'set' | 'run' | 'end' | 'back' = 'idle';
  private raceT = 0;
  private raceWaited = 0;
  private winner: number | null = null; // −1 = her, 0..2 = a rival
  private inTh = 0;
  private inTurn = 0;
  private stun = 0;
  private bumps = 0;
  private touchT = 0;
  private hoofT = 0;
  private dustT = 0;
  private lap = 0;
  private readonly dolphins: THREE.Group[] = [];
  private readonly circEmp: { f: Folk; thumb: THREE.Group };
  private readonly mappa: THREE.Mesh;
  private mappaFall = -1;
  private readonly circCrowd: Crowd;
  private cheer = 0;
  private empThumb = 0;
  private crownAt = -1;
  private posedArms: THREE.Object3D[] | null = null;
  private armRest: THREE.Euler[] = [];

  constructor(
    scene: THREE.Scene,
    private readonly world: RomeWorld,
    private readonly ctx: GameCtx,
    hooks: MachineHooks,
  ) {
    scene.add(this.root);
    const obstacles = world.obstacles;
    // a treasure counted as found but missing from her bag goes back into it (see mesoplay.ts; after the start)
    setTimeout(() => {
      for (const a of ROM_ARTEFACTS) {
        if (this.hasArt(a) && ctx.bagCount(`art-${a}`) === 0) {
          ctx.give(`art-${a}`);
          ctx.stowCarried();
        }
      }
    }, 0);
    this.machine = new EraMachine(scene, obstacles, ctx, {
      at: ROM_MACHINE,
      prefix: 'rom',
      arts: ROM_ARTEFACTS.map((id) => ({ id, name: ART_NAME[id] })),
      coinWord: 'moedas',
      ...hooks,
    });
    this.things.push(...this.machine.things);

    // --- the Fórum: the denarius on the fountain's rim; senators, the aguadeiro, the statue, the temple
    this.placeTreasure('denario', denarioModel(), 2.4, DENARIO.x, DENARIO.z, 0.62);
    this.aguadeiro = roman({ skin: 0xc68b5e, hair: 0x2b1d12, cloth: 0xc9b48a });
    this.mosaicist = roman({ skin: 0xd9a77c, hair: 0x3b2a1a, beard: 0x3b2a1a, cloth: 0xd9b96b });
    this.merchant = roman({ skin: 0xd9a77c, hair: 0x111111, beard: 0x111111, cloth: 0x1c7ed6 });
    this.nutKid = roman({ skin: 0xe0b48c, hair: 0x8a5a2b, cloth: 0xf5f1e6, scale: 0.6 });
    this.buildForum(obstacles);
    // --- the quay: the little amphora
    this.buildQuay(obstacles);
    // --- the mosaic, the children
    this.buildMosaic(obstacles);
    this.buildKids();
    // --- the baths
    this.attendant = roman({ skin: 0xe0b48c, hair: 0x3b2a1a, cloth: 0xf5f1e6 });
    this.buildTermas(obstacles);
    // --- the Colosseum
    this.booth = roman({ skin: 0xe0b48c, hair: 0x3b2a1a, woman: true, cloth: 0xe8c9a0, trim: 0x9c2f2f });
    this.porter = roman({ skin: 0xc68b5e, hair: 0x111111, cloth: 0x9c2f2f });
    this.colEmp = emperor();
    this.colCrowd = this.buildColosseum(obstacles);
    // --- the Circus Maximus
    this.circEmp = emperor();
    this.mappa = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.02, 0.4), mat(0xffffff, { side: THREE.DoubleSide }));
    this.circCrowd = this.buildCircus();
    if (this.flag('rom:race') && !this.hasArt('louros')) this.crownAt = 3;
    // free food near where she arrives (erasnack.ts): her energy, now that the time machine is hidden away
    this.snack = new EraSnack(scene, obstacles, ctx, {
      kind: 'bread-grapes',
      toward: STALLS,
      energyFull: hooks.energyFull,
      tell: (l) => this.tell(l),
      ate: ['Pão e uvas! Que bom! Energia cheia!'],
      avoid: ROADS,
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
  private onceNow(key: string, lines: string[]): void {
    if (this.told.has(key)) return;
    this.told.add(key);
    this.tell(lines);
  }
  private girl(f: string, m: string): string {
    return this.ctx.isBoy() ? m : f;
  }
  hasArt(a: ArtId): boolean {
    return this.flag(`rom:art:${a}`) > 0;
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
  /** Seated (cross-legged on the ground, or on a seat of height `seatY`). */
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
  /** A tap target without a body (a statue, a temple): an invisible box. */
  private tapAt(x: number, z: number, y: number, size: [number, number, number], standAt: [number, number], r: number, lines: () => string[]): Interactable {
    const hit = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    hit.position.set(x, y, z);
    this.root.add(hit);
    return {
      object: hit,
      position: new THREE.Vector3(standAt[0], 0, standAt[1]),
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
    this.ctx.setFlag(`rom:art:${a}`, 1);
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
        if (a === 'louros') this.ctx.stowCarried(); // she already wears it: not a second one in her hand
        [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.2, 'triangle', 0.06));
        const n = ROM_ARTEFACTS.filter((x) => this.hasArt(x)).length;
        const left = ROM_ARTEFACTS.length - n;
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
  private placeTreasure(id: ArtId, model: THREE.Object3D, scale: number, x: number, z: number, y = 0, radius = 1.7): THREE.Group {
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
        glint.removeFromParent();
        this.award(id, g, id === 'denario' ? ['Uma moeda de ouro, mesmo na beira da fonte!'] : ['Uma ânfora pequenina, no meio das grandes!']);
      },
    });
    return g;
  }

  // ------------------------------------------------------------------ the Fórum
  private buildForum(obstacles: Obstacle[]): void {
    // two senators talking (togas with a purple stripe); one of them sends her with a message to the baker
    const S = SENATOR;
    const s1 = roman({ skin: 0xe0b48c, hair: 0xdee2e6, cloth: 0xf5f1e6, toga: 0xf5f1e6, stripe: 0x6a2c70 });
    const s2 = roman({ skin: 0xc68b5e, hair: 0x3b2a1a, beard: 0x3b2a1a, cloth: 0xf5f1e6, toga: 0xf5f1e6, stripe: 0x6a2c70 });
    this.place(s1, S.x, S.z, RomePlay.face(S.x, S.z, S.x + 1.6, S.z + 2), obstacles, 0.6);
    this.place(s2, S.x + 1.6, S.z + 1.6, RomePlay.face(S.x + 1.6, S.z + 1.6, S.x, S.z), obstacles, 0.6);
    this.senators.push(s1, s2);
    this.things.push(
      this.personTap(s1, () => {
        if (this.flag('rom:recado')) return ['Obrigado pelo recado!', 'No Senado decidimos as coisas de Roma.'];
        if (this.ctx.bagCount('recado') > 0) return ['Leva a tabuinha ao padeiro, à saída do Fórum!'];
        this.ctx.give('recado');
        return ['Olá! Sou senador de Roma.', 'Levas esta tabuinha ao padeiro? Ele está à saída do Fórum.', 'Os romanos escreviam em tabuinhas de cera.'];
      }),
      this.personTap(s2, () => ['Os senadores usam uma toga branca com uma risca cor de púrpura.']),
    );
    addNoSpawnZone({ minX: S.x - 2, maxX: S.x + 3.5, minZ: S.z - 2, maxZ: S.z + 3.5 });

    // the aguadeiro fills an amphora at the fountain
    const F = FOUNTAIN;
    const ax = F.x - F.r - 0.7;
    const az = F.z + 0.6;
    this.place(this.aguadeiro, ax, az, RomePlay.face(ax, az, F.x, F.z), obstacles, 0.5);
    const jar = amphora(0xc2652a);
    jar.scale.setScalar(0.8);
    jar.position.set(-0.35, 1.25, 0.05);
    jar.rotation.z = 0.5;
    this.aguadeiro.body.add(jar);
    this.things.push(this.personTap(this.aguadeiro, () => ['Sou aguadeiro: levo água às casas.', 'A água vem das montanhas pelo aqueduto, sempre a descer!']));

    // the Temple of Saturn and the statue of Augustus (tap = a little about them)
    this.things.push(
      this.tapAt(TEMPLE.x, (TEMPLE.z0 + TEMPLE.z1) / 2, 5, [TEMPLE.half * 2, 10, TEMPLE.z1 - TEMPLE.z0], [TEMPLE.x, TEMPLE.z1 + 1.6], 3, () => ['O templo de Saturno!', 'Os romanos tinham muitos deuses e faziam-lhes templos bonitos.']),
      this.tapAt(-6, -40, 2.4, [1.6, 4.8, 1.6], [-6, -38], 2.6, () => ['Uma estátua do imperador Augusto, o primeiro imperador de Roma.']),
    );

    // the bakery and the grape stall at the south edge of the Fórum
    const goods: { dx: number; kind: 'pao' | 'uvas'; awning: number }[] = [
      { dx: -2.5, kind: 'pao', awning: 0xc92a2a },
      { dx: 2.5, kind: 'uvas', awning: 0x6b2f7a },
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
        const it = st.kind === 'pao' ? breadModel() : grapesModel();
        it.scale.setScalar(2.2);
        it.position.set(-0.55 + k * 0.55, 0.9, 0);
        g.add(it);
      }
      if (st.kind === 'pao') {
        // the baker's round oven behind
        const oven = new THREE.Mesh(new THREE.SphereGeometry(0.75, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xb08a5c));
        oven.position.set(-0.6, 0, -2.2);
        g.add(oven);
        const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.22, 10), mat(0xff922b, { emissive: 0xc2410c }));
        mouth.position.set(-0.6, 0.25, -1.47);
        g.add(mouth);
      }
      this.root.add(g);
      obstacles.push({ minX: x - 0.95, maxX: x + 0.95, minZ: z - 3.0, maxZ: z + 0.5, height: 1.0 });
      const seller = roman({ skin: st.kind === 'pao' ? 0xe0b48c : 0xc68b5e, hair: 0x3b2a1a, woman: st.kind === 'uvas', cloth: st.kind === 'pao' ? 0xf5f1e6 : 0xd9b96b, trim: st.awning });
      seller.group.position.set(x, 0, z - 1.0);
      seller.group.rotation.y = Math.PI; // facing +Z (her side)
      this.root.add(seller.group);
      this.sellers.push(seller);
      this.things.push({
        object: g,
        position: new THREE.Vector3(x, 0, z + 1.2),
        radius: 1.8,
        requiresClick: true,
        interact: () => {
          if (this.ctx.coins() < FOOD_COST) {
            nope();
            this.shakeHead(seller);
            this.tell([st.kind === 'pao' ? 'O pão custa uma moeda.' : 'As uvas custam uma moeda.']);
            return false;
          }
          this.ctx.addCoins(-FOOD_COST);
          feel('shop');
          this.wave(seller);
          [659, 784].forEach((f, i) => tone(f, i * 0.09, 0.12, 'triangle', 0.05));
          this.ctx.give(st.kind === 'pao' ? 'pao-roma' : 'uvas');
          this.tell([st.kind === 'pao' ? 'Pão acabado de fazer! Toca nele para comer.' : 'Uvas doces! Toca nelas para comer.']);
          return true;
        },
      });
      if (st.kind === 'pao') {
        // walking up to the baker with the senator's tablet = the message is delivered
        this.things.push({
          object: seller.group,
          position: new THREE.Vector3(x, 0, z + 1.2),
          radius: 2.2,
          interact: () => {
            if (this.ctx.bagCount('recado') <= 0 || this.flag('rom:recado')) return;
            this.ctx.useUp('recado');
            this.ctx.setFlag('rom:recado', 1);
            this.ctx.addCoins(ERRAND_REWARD);
            feel('kind');
            this.wave(seller);
            [523, 659, 784].forEach((f, i) => tone(f, i * 0.1, 0.15, 'triangle', 0.05));
            this.tell(['O padeiro leu a tabuinha: o senador quer pão para uma festa!', `Ganhaste ${ERRAND_REWARD} moedas.`]);
          },
        });
      }
    }
    addNoSpawnZone({ minX: STALLS.x - 4, maxX: STALLS.x + 4, minZ: STALLS.z - 3.5, maxZ: STALLS.z + 3 });
  }

  // ------------------------------------------------------------------ the quay on the Tiber
  private buildQuay(obstacles: Obstacle[]): void {
    const Q = QUAY;
    // the merchant's boat, moored: a hull, a mast with a furled sail, amphorae on deck
    const boat = new THREE.Group();
    boat.position.set(RIVER_X - 2.6, -0.25, ANFORA.z);
    const hullShape = new THREE.Shape();
    hullShape.moveTo(-1.2, 0.9);
    hullShape.lineTo(1.2, 0.9);
    hullShape.lineTo(0.8, -0.2);
    hullShape.lineTo(-0.8, -0.2);
    hullShape.lineTo(-1.2, 0.9);
    const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(hullShape, { depth: 8, bevelEnabled: false }), mat(0x7a5232));
    hull.position.z = -4;
    boat.add(hull);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.08, 7.8), mat(0xa07a4e));
    deck.position.y = 0.8;
    boat.add(deck);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 6, 6), mat(0x6b4f35));
    mast.position.set(0, 3.8, 0);
    boat.add(mast);
    const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4, 6), mat(0x6b4f35));
    yard.rotation.x = Math.PI / 2;
    yard.position.set(0, 6.2, 0);
    boat.add(yard);
    const sail = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 3.8, 8), mat(0xf1e6cc));
    sail.rotation.x = Math.PI / 2;
    sail.position.set(0, 5.95, 0);
    boat.add(sail);
    for (let i = 0; i < 6; i++) {
      const a = amphora(i % 2 ? 0xc2652a : 0x8a4f2a);
      a.position.set(-0.5 + (i % 2), 0.84, -2.6 + Math.floor(i / 2) * 1.2);
      boat.add(a);
    }
    this.root.add(boat);
    // stacks of big amphorae on the quay, the crate with the little one
    for (let i = 0; i < 8; i++) {
      const a = amphora(i % 3 ? 0xc2652a : 0x8a4f2a);
      a.scale.setScalar(1.25);
      a.position.set(Q.x0 + 1.4 + (i % 2) * 0.7, 0, ANFORA.z + 2.2 + Math.floor(i / 2) * 0.7);
      this.root.add(a);
    }
    obstacles.push({ minX: Q.x0 + 0.9, maxX: Q.x0 + 2.6, minZ: ANFORA.z + 1.8, maxZ: ANFORA.z + 5.1 });
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.9), mat(0x9c7a4e));
    crate.position.set(ANFORA.x, 0.3, ANFORA.z);
    this.root.add(crate);
    obstacles.push(box(ANFORA.x, ANFORA.z, 0.5));
    this.placeTreasure('anfora', smallAmphora(), 0.55, ANFORA.x, ANFORA.z, 0.6, 2.5); // (on a crate: she stops beside it)
    // the merchant, by his goods, looking at the boat
    const mx = Q.x0 + 2.2;
    const mz = ANFORA.z - 3;
    this.place(this.merchant, mx, mz, RomePlay.face(mx, mz, RIVER_X - 3, mz + 3), obstacles, 0.5);
    this.things.push(this.personTap(this.merchant, () => ['Sou mercador! O meu barco traz ânforas de azeite e de vinho.', 'Vêm de muito longe, pelo mar e pelo rio Tibre.']));
  }

  // ------------------------------------------------------------------ the mosaic and the children
  private buildMosaic(obstacles: Obstacle[]): void {
    const M = MOSAIC;
    const mx = M.x + M.s / 2 + 0.8;
    this.sit(this.mosaicist, mx, M.z, RomePlay.face(mx, M.z, M.x, M.z));
    obstacles.push(box(mx, M.z, 0.5));
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.28, 0.35, 10), mat(0xc9b26b));
    basket.position.set(mx + 0.2, 0.17, M.z + 1.0);
    this.root.add(basket);
    const cols = [0x1c7ed6, 0xe9dcc0, 0x4a6a8a, 0x1b1b1b, 0xc92a2a];
    for (let k = 0; k < 10; k++) {
      const tile = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), mat(cols[k % cols.length]));
      tile.position.set(mx + 0.2 + (Math.random() - 0.5) * 0.4, 0.37, M.z + 1.0 + (Math.random() - 0.5) * 0.4);
      this.root.add(tile);
    }
    if (this.flag('rom:mosaic')) this.world.mosaic.map = mosaicTex(true);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(M.s, 0.3, M.s), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    hit.position.set(M.x, 0.15, M.z);
    this.root.add(hit);
    this.things.push(
      {
        object: hit,
        position: new THREE.Vector3(M.x, 0, M.z + M.s / 2 + 0.6),
        radius: 3.0,
        requiresClick: true,
        interact: () => {
          if (this.flag('rom:mosaic')) {
            this.tell(['O golfinho ficou lindo! Obrigado pela ajuda.']);
            return false;
          }
          if (this.mosaicT >= 0) return false;
          this.mosaicT = 0;
          this.tell(['Pões as pedrinhas uma a uma…']);
          return false;
        },
      },
      this.personTap(this.mosaicist, () =>
        this.flag('rom:mosaic') ? ['Um mosaico dura milhares de anos!'] : ['Sou mosaicista. Faço desenhos com pedrinhas coloridas.', 'Ajudas-me a acabar o golfinho? Toca no mosaico!'],
      ),
    );
  }
  private buildKids(): void {
    // two children run in circles with their hoops; one plays with nuts on the ground
    for (let i = 0; i < 2; i++) {
      const f = roman({ skin: [0xe0b48c, 0xc68b5e][i], hair: [0x3b2a1a, 0x111111][i], woman: i === 1, cloth: [0xf5f1e6, 0xe8c9a0][i], trim: 0x2f7a32, scale: 0.6 });
      this.root.add(f.group);
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.03, 5, 20), mat(0x8a6a44));
      this.root.add(hoop);
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 4), mat(0x6b4f35));
      stick.position.y = -0.55;
      f.armR.add(stick);
      this.kids.push({ f, hoop, a: i * Math.PI, r: 3.2 });
    }
    this.sit(this.nutKid, KIDS.x + 0.2, KIDS.z + 0.4, 0);
    this.nutKid.group.scale.setScalar(0.6);
    this.nutKid.group.position.y = -0.33;
    for (let k = 0; k < 5; k++) {
      const nut = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), mat(0x8a5a2b));
      nut.position.set(KIDS.x + 0.2 + (k - 2) * 0.16, 0.06, KIDS.z - 0.3 + (k % 2) * 0.12);
      this.root.add(nut);
    }
    this.things.push(this.personTap(this.nutKid, () => ['Estou a jogar às nozes! Os meninos romanos também gostavam de brincar.', 'Os meus amigos correm com arcos!'], 2.0));
    addNoSpawnZone({ minX: KIDS.x - 5, maxX: KIDS.x + 5, minZ: KIDS.z - 5, maxZ: KIDS.z + 5 });
  }

  // ------------------------------------------------------------------ the baths
  private buildTermas(obstacles: Obstacle[]): void {
    const T = TERMAS;
    const P = POOL;
    this.place(this.attendant, T.x0 + 2.2, T.door - 2.6, RomePlay.face(T.x0 + 2.2, T.door - 2.6, T.x0 + 2.2, T.door), obstacles, 0.5);
    this.things.push(this.personTap(this.attendant, () => [this.girl('Bem-vinda às termas!', 'Bem-vindo às termas!'), 'A água da piscina está quentinha. Toca nela para entrares.']));
    // two Romans relaxing in the water on the far side
    for (const [x, c] of [[P.x0 + 3, 0xd9a77c], [P.x1 - 3.5, 0xc68b5e]] as const) {
      const f = roman({ skin: c, hair: 0x3b2a1a, cloth: c });
      this.sit(f, x, P.z0 + 0.8, Math.PI, 0.2);
      f.armL.rotation.z = -0.6;
      f.armR.rotation.z = 0.6;
    }
    // the water: tap it, or Enter beside it
    const hit = new THREE.Mesh(new THREE.BoxGeometry(P.x1 - P.x0, 0.6, P.z1 - P.z0), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    hit.position.set((P.x0 + P.x1) / 2, 0.3, (P.z0 + P.z1) / 2);
    this.root.add(hit);
    this.things.push({
      object: hit,
      position: new THREE.Vector3((P.x0 + P.x1) / 2, 0, P.z1 + 1.0),
      radius: 3.2,
      requiresClick: true,
      seat: this.bath,
      interact: () => !this.bath.active,
    });
    // the steam over the warm water
    for (let i = 0; i < 10; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.puff, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
      s.position.set(P.x0 + Math.random() * (P.x1 - P.x0), 0.5 + Math.random() * 2, P.z0 + Math.random() * (P.z1 - P.z0));
      s.scale.setScalar(1.2);
      this.root.add(s);
      this.steam.push(s);
    }
  }
  bathIn(): void {
    this.bathTick = 0;
    tone(220, 0, 0.25, 'triangle', 0.05);
    [392, 494, 587].forEach((f, i) => tone(f, 0.15 + i * 0.1, 0.3, 'sine', 0.04));
    noise(0.5, 600, 0.06);
    feel('spa');
    this.onceNow('bath', ['Que água quentinha!', 'Os romanos vinham às termas para tomar banho e conversar com os amigos.']);
  }

  // ------------------------------------------------------------------ the Colosseum
  private buildColosseum(obstacles: Obstacle[]): Crowd {
    const C = COLOS;
    // the ticket booth east of the entrance, with its seller
    const bx = -26.5;
    const bz = -7.5;
    const counter = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.0, 0.9), mat(0xd9c08f));
    counter.position.set(bx, 0.5, bz);
    this.root.add(counter);
    const awn = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.06, 1.6), mat(0x9c2f2f));
    awn.position.set(bx, 2.3, bz - 0.3);
    this.root.add(awn);
    for (const dx of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.3, 5), mat(0x8a6a44));
      post.position.set(bx + dx, 1.15, bz - 0.9);
      this.root.add(post);
    }
    this.place(this.booth, bx, bz - 0.9, Math.PI, null);
    obstacles.push({ minX: bx - 1.1, maxX: bx + 1.1, minZ: bz - 1.3, maxZ: bz + 0.45 });
    this.things.push({
      object: counter,
      position: new THREE.Vector3(bx, 0, bz + 1.4),
      radius: 1.9,
      requiresClick: true,
      interact: () => {
        if (this.ticket) {
          this.tell(['Já tens bilhete! Vai à porta do Coliseu.']);
          return false;
        }
        if (this.ctx.coins() < TICKET_COST) {
          nope();
          this.shakeHead(this.booth);
          this.tell(['O bilhete do Coliseu custa cinco moedas.']);
          return false;
        }
        this.ctx.addCoins(-TICKET_COST);
        this.ticket = true;
        feel('shop');
        this.wave(this.booth);
        [659, 784, 988].forEach((f, i) => tone(f, i * 0.09, 0.12, 'triangle', 0.05));
        this.tell(['Aqui está o teu bilhete!', 'Agora entra pela porta grande do Coliseu.']);
        return true;
      },
    });
    addNoSpawnZone({ minX: bx - 2, maxX: bx + 2, minZ: bz - 2, maxZ: bz + 3 });
    // the porter at the entrance
    const ex = C.x;
    const ez = C.z + C.b;
    this.place(this.porter, ex + 2.4, ez + 1.0, Math.PI, obstacles, 0.5);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(3.4, 4.4, 1.2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    hit.position.set(ex, 2.2, ez + 0.2);
    this.root.add(hit);
    this.things.push({
      object: hit,
      position: new THREE.Vector3(ex, 0, ez + 1.6),
      radius: 2.4,
      requiresClick: true,
      seat: this.colSeat,
      interact: () => {
        if (this.colSeat.active) return false;
        if (!this.ticket) {
          nope();
          this.shakeHead(this.porter);
          this.tell(['Para entrar no Coliseu é preciso bilhete. A bilheteira é ali ao lado.']);
          return false;
        }
        this.ticket = false;
        return true;
      },
    });
    addNoSpawnZone({ minX: ex - 3, maxX: ex + 4, minZ: ez - 1, maxZ: ez + 3 });

    // the emperor in his box on the north podium, facing the arena
    const empZ = C.z - HER_ROW * C.b;
    const throne = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.45, 0.7), mat(0xf2c94c, { metalness: 0.4, roughness: 0.4 }));
    throne.position.set(C.x, C.podium + 0.22, empZ - 0.15);
    this.root.add(throne);
    this.sit(this.colEmp.f, C.x, empZ, Math.PI, C.podium + 0.45);

    // the gladiators (hidden between shows)
    for (const k of [0, 1] as const) {
      const g = gladiator(k);
      g.group.visible = false;
      this.root.add(g.group);
      this.glads.push(g);
    }
    // the audience on the steps (not by her seat nor the emperor)
    const spots: { x: number; y: number; z: number }[] = [];
    const r = rng(83);
    for (let k = 0; k < C.rows; k++) {
      const rr = C.ra + (k + 0.5) * C.step;
      const n = Math.round(40 + k * 4);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + k * 0.13;
        const d = Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2));
        if (Math.abs(d) < 0.32) continue; // her seat and the camera behind her
        if (k < 2 && Math.abs(Math.atan2(Math.sin(a + Math.PI / 2), Math.cos(a + Math.PI / 2))) < 0.2) continue; // the emperor
        if (r() < 0.2) continue;
        spots.push({ x: C.x + Math.cos(a) * rr * C.a, y: C.podium + k * C.rise, z: C.z + Math.sin(a) * rr * C.b });
      }
    }
    return new Crowd(this.root, spots, 83);
  }
  colosSit(): void {
    feel('play');
    const C = COLOS;
    const sz = C.z + HER_ROW * C.b;
    window.dispatchEvent(new CustomEvent('rainbow-aerial', { detail: { x: C.x, z: C.z - 1, h: C.podium + 6.2, fromX: C.x, fromZ: sz + 3.6, lookY: 0.6, turn: true } })); // drag turns the view
    if (this.showT < 0) {
      this.nextShow = Math.min(this.nextShow, this.t + 5);
      this.tell(['O espetáculo vai começar!']);
    }
    this.once('rom:showfirst', ['Os gladiadores vão entrar na arena!', 'Olha os escudos deles!']);
  }
  colosStand(): void {
    window.dispatchEvent(new CustomEvent('rainbow-aerial', { detail: null }));
  }
  /** Watching a show / bathing / racing: no idle pause meanwhile (main.ts). */
  watching(): boolean {
    return this.colSeat.active || this.bath.active || this.seat.active;
  }
  private updateShow(dt: number, paused: boolean): void {
    if (paused) return;
    if (this.showT < 0 && this.t >= this.nextShow) {
      this.showT = 0;
      for (const g of this.glads) g.group.visible = true;
    }
    const near = this.colSeat.active || this.near(COLOS.x, COLOS.z, 28);
    if (this.showT >= 0) {
      const before = this.showT;
      this.showT += dt;
      const t = this.showT;
      const at = (s: number) => before < s && t >= s;
      if (near && at(0.3)) fanfare(0.06);
      if (near && at(4.5)) chirp(['Ave, imperador!'], 0.8);
      // the fight: a clang of sword on shield on every blow; the crowd gasps now and then
      for (const b of GLAD_BLOWS) {
        if (at(b + 0.32)) {
          if (near) {
            tone(1250, 0, 0.12, 'square', 0.035);
            tone(1870, 0.01, 0.09, 'square', 0.025);
            noise(0.12, 3200, 0.1, 1.2);
          }
          this.colCheer = Math.max(this.colCheer, 0.5);
        }
      }
      for (const s of [13.5, 18.5]) if (at(s) && near) ooh();
      if (at(GLAD_FALL + 0.3)) {
        if (near) {
          noise(0.25, 180, 0.2, 0.8);
          ooh(0.05);
        }
        this.colCheer = 1.2;
      }
      if (at(GLAD_WIN + 0.3)) {
        if (near) applause(4.5, 0.1);
        this.colCheer = 4.5;
      }
      this.poseGladiators(t);
      this.colEmp.f.armR.rotation.x = t > GLAD_WIN + 0.8 && t < GLAD_WIN + 5.5 ? 1.9 : 0;
      this.colEmp.thumb.visible = t > GLAD_WIN + 0.8 && t < GLAD_WIN + 5.5;
      if (t > SHOW_LEN) {
        this.showT = -1;
        this.nextShow = this.t + (this.colSeat.active ? 8 : SHOW_GAP);
        for (const g of this.glads) g.group.visible = false;
        this.colEmp.thumb.visible = false;
        this.colEmp.f.armR.rotation.x = 0;
      }
    }
    this.colEmp.thumb.rotation.x = -this.colEmp.f.armR.rotation.x;
    this.colCheer = Math.max(0, this.colCheer - dt);
    this.colCrowd.update(this.t, this.colCheer);
  }
  /** The show: walk in, salute the emperor, circle, fight (sword and shield, turns), one falls, the other raises his sword in victory, out. */
  private poseGladiators(t: number): void {
    const cx = COLOS.x;
    const cz = COLOS.z;
    const lerp = (a: number, b: number, k: number) => a + (b - a) * Math.max(0, Math.min(1, k));
    this.glads.forEach((g, i) => {
      const s = i === 0 ? -1 : 1; // 0 from the west gate, 1 from the east one
      let x = cx;
      let z = cz;
      let rot = 0;
      let walk = 0;
      g.body.rotation.set(0, 0, 0);
      g.group.position.y = 0;
      g.armR.rotation.set(0, 0, 0);
      g.armL.rotation.set(0.9, 0, 0); // holding the shield up
      let down = 0; // 1 = sitting on the sand
      if (t < 4) {
        // walking in from the gates, towards each other
        x = cx + s * lerp(ARENA_R.a, 2.6, t / 4);
        rot = RomePlay.face(x, z, cx, cz);
        walk = 7;
      } else if (t < 7) {
        x = cx + s * 2.6;
        rot = 0; // towards the emperor (north, −Z)
        g.armR.rotation.x = 2.7; // the salute
      } else if (t < 10) {
        // round and round, face to face
        const a = (t - 7) * 1.05 + (i ? 0 : Math.PI);
        x = cx + Math.cos(a) * 2.6;
        z = cz + Math.sin(a) * 2.0;
        rot = RomePlay.face(x, z, cx, cz);
        walk = 6;
      } else if (t < GLAD_FALL) {
        // the fight (Telmo 2026-12-13: "tem-se que ver mais eles a lutar"): face to face, circling slowly round the
        // middle, stepping in and out; they take turns to strike (sword up, then down at the other), the other
        // raises his shield and leans back to block — a clang on every blow
        const a = (t - 10) * 0.32 + (i ? 0 : Math.PI);
        const gap = 1.35 + 0.25 * Math.sin((t - 10) * 2.1);
        x = cx + Math.cos(a) * gap;
        z = cz + Math.sin(a) * gap * 0.8;
        rot = RomePlay.face(x, z, cx, cz);
        walk = 3;
        g.armR.rotation.x = 0.9; // sword forward, ready
        g.armL.rotation.x = 1.15; // shield in front
        const blow = GLAD_BLOWS.findIndex((b) => t >= b && t < b + 0.9);
        if (blow >= 0) {
          const k = (t - GLAD_BLOWS[blow]) / 0.9;
          const attacker = blow % 2; // they take turns
          if (attacker === i) {
            // up over the head, then a quick strike down and forward
            g.armR.rotation.x = k < 0.35 ? lerp(0.9, 2.9, k / 0.35) : lerp(2.9, 1.1, (k - 0.35) / 0.25);
            g.body.rotation.x = k > 0.35 && k < 0.7 ? -0.25 : 0; // leaning into it (negative = forward)
          } else {
            g.armL.rotation.x = k > 0.2 && k < 0.8 ? 1.75 : 1.15; // shield up high
            g.body.rotation.x = k > 0.35 && k < 0.7 ? 0.2 : 0; // pushed back a little
          }
        }
      } else if (t < GLAD_OUT) {
        // the last blow: the blue one falls on his bottom and stays down; only the red one wins — he raises his
        // sword to the sky, to the emperor and then to the public (no bows)
        rot = i === 1 ? Math.PI / 2 : -Math.PI / 2;
        if (i === 1) {
          x = cx + 1.4;
          down = Math.min(1, (t - GLAD_FALL) / 0.3);
          g.body.rotation.x = 0.35 * down; // leaning back
          g.armL.rotation.x = 0.4;
          g.armR.rotation.x = 0.2;
        } else {
          x = cx - 0.2;
          if (t > GLAD_WIN) {
            rot = t < GLAD_WIN + 3 ? 0 : Math.PI; // to the emperor (north), then to the public (south)
            g.armR.rotation.x = 3.0; // the sword up high: victory!
          } else g.armR.rotation.x = 1.0;
        }
      } else if (i === 1 && t < GLAD_OUT + 1.2) {
        // the blue one gets up
        x = cx + 1.4;
        rot = Math.PI / 2;
        down = Math.max(0, 1 - (t - GLAD_OUT) / 1.2);
        g.body.rotation.x = 0.35 * down;
      } else {
        x = cx + s * lerp(1.3, ARENA_R.a + 1, (t - GLAD_OUT - 1.2) / 5.5);
        rot = s < 0 ? Math.PI / 2 : -Math.PI / 2; // walking out to their gates
        walk = 7;
      }
      g.group.position.set(x, -0.5 * down, z);
      g.group.rotation.y = rot;
      const sw = walk ? Math.sin(this.t * walk) * 0.6 : 0;
      g.legL.rotation.x = sw - 1.3 * down;
      g.legR.rotation.x = -sw - 1.3 * down;
      g.legL.position.set(-0.15, 0.4 + 0.22 * down, -0.3 * down);
      g.legR.position.set(0.15, 0.4 + 0.22 * down, -0.3 * down);
    });
  }

  // ------------------------------------------------------------------ the Circus Maximus
  private buildCircus(): Crowd {
    const C = CIRCUS;
    // the emperor on his throne in the box, facing the track; a white cloth (mappa) in his hand to start the race
    const ez = (BOX.z0 + BOX.z1) / 2 + 0.5;
    const throne = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.8), mat(0xf2c94c, { metalness: 0.4, roughness: 0.4 }));
    throne.position.set(BOX.x, BOX.floor + 0.25, ez - 0.2);
    this.root.add(throne);
    this.sit(this.circEmp.f, BOX.x, ez, Math.PI, BOX.floor + 0.5);
    this.mappa.position.set(0, -0.75, 0);
    this.circEmp.f.armR.add(this.mappa);
    this.things.push(
      this.tapAt(BOX.x, (BOX.z0 + BOX.z1) / 2, BOX.floor + 1.5, [3, 3, 3], [(CGATE.x0 + CGATE.x1) / 2, CIRCUS.z - CIRCUS.wall - 1.6], 3.5, () =>
        this.hasArt('louros') ? ['O imperador está contente contigo!'] : ['É o imperador de Roma!', 'Quem ganhar a corrida de bigas recebe dele uma coroa de louros.'],
      ),
    );
    // the dolphins that count her laps, on the spina near the east end
    const dm = mat(0x4a6a8a, { metalness: 0.4, roughness: 0.4 });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.15, 0.15), mat(0xf1ece0));
    frame.position.set(C.x1 - 6, 3.0, C.z);
    this.root.add(frame);
    for (const x of [C.x1 - 8, C.x1 - 4]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.0, 6), mat(0xf1ece0));
      post.position.set(x, 2.0, C.z);
      this.root.add(post);
    }
    for (let k = 0; k < LAPS; k++) {
      const pivot = new THREE.Group();
      pivot.position.set(C.x1 - 7 + k * 2, 3.0, C.z);
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), dm);
      body.scale.set(2.2, 0.8, 0.8);
      body.position.x = 0.4;
      pivot.add(body);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.4, 4), dm);
      tail.rotation.z = Math.PI / 2;
      tail.position.x = -0.35;
      pivot.add(tail);
      pivot.rotation.z = 0.5;
      this.root.add(pivot);
      this.dolphins.push(pivot);
    }
    // the four bigas: hers (white) at the line, the red, the blue and the green ones a little ahead
    const mine = bigaModel(0xf8f9fa, [0xf1f3f5, 0xdee2e6]);
    this.root.add(mine.g);
    this.bigas.push({ ...mine, driver: null, u: U_LINE, r: HER_LANE, v: 0, pref: HER_LANE, laneT: 0, home: 0, phase: 0, top: 0 });
    for (let i = 0; i < 3; i++) {
      const b = bigaModel(TEAM[i], [[0x8b5a2b, 0x6b4226], [0x2b2b2b, 0x3b3b3b], [0xc8a27a, 0x8b5a2b]][i] as [number, number]);
      const d = roman({ skin: [0xe0b48c, 0xc68b5e, 0xd9a77c][i], hair: [0x3b2a1a, 0x111111, 0x8a5a2b][i], cloth: TEAM[i], scale: 0.78 });
      d.group.position.set(0, 0.59, 0.12);
      d.armL.rotation.x = d.armR.rotation.x = 1.0; // the reins
      const helm = new THREE.Mesh(new THREE.SphereGeometry(0.33, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(TEAM[i]));
      helm.position.y = 0.05;
      d.head.add(helm);
      b.g.add(d.group);
      this.root.add(b.g);
      this.bigas.push({ ...b, driver: d, u: U_LINE + RIVAL_AHEAD[i], r: RIVAL_LANE[i], v: 0, pref: RIVAL_LANE[i], laneT: 3 + i * 2, home: RIVAL_AHEAD[i], phase: i, top: RIVAL_SPEED[i] });
    }
    this.placeBigas(0);
    // walking up to her biga (or tapping it) = she gets on
    this.things.push({
      object: mine.g,
      position: new THREE.Vector3(trackPos(U_LINE, HER_LANE).x, 0, trackPos(U_LINE, HER_LANE).z),
      radius: 1.6,
      seat: this.seat,
      interact: () => {
        if (this.race !== 'idle') {
          this.tell(['Espera: as bigas estão a voltar para a partida.']);
          return false;
        }
        return true;
      },
    });
    // the crowd on the stands
    const spots: { x: number; y: number; z: number }[] = [];
    const r = rng(91);
    const zs = C.z + C.wall + 0.2;
    const zn = C.z - C.wall - 0.2;
    for (let k = 0; k < 4; k++)
      for (let x = C.x0 - 3.5; x < C.x1 + 3.5; x += 1.0) if (r() > 0.3) spots.push({ x: x + (r() - 0.5) * 0.3, y: 0.6 * (k + 1), z: zs + k * 1.2 + 0.6 });
    for (let k = 0; k < 3; k++)
      for (let x = C.x0 - 3.5; x < C.x1 + 3.5; x += 1.0) {
        if (x > BOX.x0 - 0.8 && x < CGATE.x1 + 1.5) continue;
        if (r() > 0.35) spots.push({ x: x + (r() - 0.5) * 0.3, y: 0.6 * (k + 1), z: zn - k * 1.2 - 0.6 });
      }
    return new Crowd(this.root, spots, 91);
  }
  /** Put every biga where its u / r say, wheels and horses moving with its speed. */
  private placeBigas(dt: number): void {
    for (const b of this.bigas) {
      const p = trackPos(b.u, b.r);
      b.g.position.set(p.x, 0, p.z);
      // turn smoothly (the bends)
      let d = p.heading - b.g.rotation.y;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      b.g.rotation.y += dt > 0 ? d * Math.min(1, dt * 10) : d;
      for (const w of b.wheels) w.rotation.x -= (b.v * dt) / 0.5;
      b.phase += dt * (b.v > 0.3 ? 4 + b.v * 1.1 : 0);
      const amp = b.v > 0.3 ? Math.min(0.75, 0.2 + b.v * 0.06) : 0;
      const off = [0, Math.PI, Math.PI * 0.5, Math.PI * 1.5];
      b.horses.forEach((h, k) => {
        h.legs.forEach((l, j) => (l.rotation.x = Math.sin(b.phase + off[j] + k * 0.4) * amp));
        h.body.position.y = 1.15 + (amp ? Math.abs(Math.sin(b.phase + k)) * 0.08 : 0);
        h.head.rotation.x = amp ? Math.sin(b.phase * 2 + k) * 0.12 : Math.sin(this.t * 0.7 + k * 2) * 0.08;
      });
    }
  }
  private get her(): Biga {
    return this.bigas[0];
  }
  bigaPose(): { pos: THREE.Vector3; heading: number } {
    const b = this.her;
    const h = b.g.rotation.y;
    // standing on the floor of the car, a little behind its middle
    return { pos: new THREE.Vector3(b.g.position.x + Math.sin(h) * 0.12, 0.6, b.g.position.z + Math.cos(h) * 0.12), heading: h };
  }
  raceJoin(): void {
    this.ctx.stopWalking?.();
    this.race = 'set';
    this.raceT = -1;
    this.raceWaited = 0;
    this.winner = null;
    this.lap = 0;
    this.stun = 0;
    this.bumps = 0;
    this.dolphins.forEach((d) => (d.rotation.z = 0.5));
    neigh();
    this.onceNow('race', [
      'A corrida de bigas! Duas voltas à volta do muro do meio.',
      'Os cavalos correm sozinhos. Com as setas, ou tocando no chão, vais para a esquerda e para a direita.',
      'Passa as outras bigas sem bater! A seta para cima faz os cavalos correr mais.',
    ]);
  }
  raceInput(throttle: number, turn: number): void {
    this.inTh = throttle;
    this.inTurn = turn;
  }
  raceOver(): boolean {
    return this.race === 'end' && this.raceT > 3.5;
  }
  raceLeave(): void {
    this.restoreArms();
    if (this.race === 'set' || this.race === 'run') this.tell(['Saíste da biga. A corrida acabou.']);
    this.race = 'back';
    this.raceT = 0;
    this.inTh = this.inTurn = 0;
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
  private updateRace(dt: number, paused: boolean): void {
    if (paused) return;
    const her = this.her;
    const rivals = this.bigas.slice(1);
    const finishU = U_LINE + LAPS * TRACK_U;
    if (this.seat.active) {
      this.poseArms(1.1); // holding the reins
      if (this.race === 'set' || this.race === 'run' || this.race === 'end') this.ctx.cameraBehind?.();
    }
    if (this.race === 'set') {
      if (this.raceT < 0) {
        this.raceWaited += dt;
        if (this.silent() || this.raceWaited > 9) this.raceT = 0;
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
          chirp(['Já!'], 0.9);
          this.race = 'run';
          this.raceT = 0;
          this.mappaFall = 0;
          this.cheer = 2;
          neigh(0.04);
        }
      }
      // the emperor holds up the white cloth
      this.circEmp.f.armR.rotation.x = this.raceT >= 0 ? 2.8 : 0;
      this.mappa.visible = true;
    } else if (this.race === 'run') {
      this.raceT += dt;
      this.circEmp.f.armR.rotation.x = Math.max(0, this.circEmp.f.armR.rotation.x - dt * 3);
      // --- her biga
      this.stun = Math.max(0, this.stun - dt);
      const target = this.stun > 0 ? 2.5 : this.inTh > 0 ? HER_FAST : this.inTh < 0 ? HER_SLOW : HER_SPEED;
      her.v += THREE.MathUtils.clamp(target - her.v, -8 * dt, 4 * dt);
      let dr = -this.inTurn * 3.2 * dt;
      if (!this.inTurn && this.stun <= 0) {
        // gentle help: a biga right in front → drift round it, to the side with room
        const ahead = rivals.filter((b) => b.u - her.u > 0 && b.u - her.u < 6 && Math.abs(b.r - her.r) < BIGA_W + 0.15).sort((a, b) => a.u - b.u)[0];
        if (ahead) {
          const opts = [ahead.r - BIGA_W - 0.3, ahead.r + BIGA_W + 0.3].filter((r) => r >= R_MIN && r <= R_MAX && rivals.every((o) => o === ahead || Math.abs(o.u - her.u) > 6 || Math.abs(o.r - r) > BIGA_W));
          if (opts.length) {
            const goal = opts.sort((a, b) => Math.abs(a - her.r) - Math.abs(b - her.r))[0];
            dr = THREE.MathUtils.clamp(goal - her.r, -1.1 * dt, 1.1 * dt);
          }
        }
      }
      her.r = THREE.MathUtils.clamp(her.r + dr, R_MIN, R_MAX);
      her.u += her.v * dt * this.curveGain(her);
      // --- the rivals
      for (const b of rivals) {
        b.laneT -= dt;
        // now and then the biga just ahead of her moves over into her lane: she has to steer round it
        b.blockCd -= dt;
        const lead = b.u - her.u;
        if (b.blockT <= 0 && b.blockCd <= 0 && lead > BIGA_LEN + 0.5 && lead < 11 && rivals.every((o) => o.blockT <= 0) && Math.random() < dt * 0.6) b.blockT = 2.6;
        if (b.blockT > 0) {
          b.blockT -= dt;
          b.pref = her.r;
          if (b.blockT <= 0 || lead < BIGA_LEN) {
            b.blockT = 0;
            b.blockCd = 5 + Math.random() * 3;
            b.laneT = Math.min(b.laneT, 1.5);
          }
        }
        const blocker = this.bigas.filter((o) => o !== b && o.u - b.u > 0 && o.u - b.u < 7 && Math.abs(o.r - b.r) < BIGA_W + 0.2).sort((a, c) => a.u - c.u)[0];
        if (b.blockT <= 0 && (b.laneT <= 0 || (blocker && Math.abs(b.pref - b.r) < 0.2 && Math.random() < dt * 2))) {
          b.laneT = 4 + Math.random() * 5;
          const lanes = [4.4, 5.8, 7.2, 8.6, 9.6].filter((r) => !blocker || Math.abs(r - blocker.r) > BIGA_W + 0.2);
          b.pref = lanes[Math.floor(Math.random() * lanes.length)] ?? b.pref;
        }
        const lat = b.blockT > 0 ? 1.0 : 1.2;
        const want = THREE.MathUtils.clamp(b.pref - b.r, -lat * dt, lat * dt);
        const nr = b.r + want;
        // never squeeze into a biga alongside (her included)
        if (this.bigas.every((o) => o === b || Math.abs(o.u - b.u) > BIGA_LEN + 0.2 || Math.abs(o.r - nr) > BIGA_W + 0.05)) b.r = nr;
        let top = b.top + Math.sin(this.t * 0.6 + b.phase * 0.1 + b.home) * 0.2;
        if (blocker && blocker.u - b.u < BIGA_LEN + 0.6) top = Math.min(top, blocker.v); // stuck behind: they wait
        b.v += THREE.MathUtils.clamp(top - b.v, -8 * dt, 3.5 * dt);
        b.u += b.v * dt * this.curveGain(b);
      }
      // --- contacts with her (a bump only slows her down)
      this.touchT = Math.max(0, this.touchT - dt);
      for (const b of rivals) {
        const du = b.u - her.u;
        const dr2 = b.r - her.r;
        if (Math.abs(dr2) >= BIGA_W || Math.abs(du) >= BIGA_LEN) continue;
        if (du > 2.3) {
          // she ran into the back of it
          her.u = b.u - BIGA_LEN;
          if (this.stun <= 0) {
            this.stun = 0.7;
            this.bumps++;
            her.v = Math.min(her.v, 2.5);
            noise(0.3, 160, 0.25, 0.8);
            tone(90, 0, 0.25, 'triangle', 0.08);
            neigh(0.04);
            this.burst(new THREE.Vector3(her.g.position.x, 0.8, her.g.position.z), 6, 0xc9a46b, 1.6, 0.5);
            if (b.driver) this.shakeHead(b.driver);
            if (this.bumps === 1 || Math.random() < 0.35) chirp([['Ei! Cuidado!', 'Ui! Devagar!', 'Olha a minha biga!'][Math.floor(Math.random() * 3)]], 0.85);
          }
        } else {
          // side by side: pushed apart (she moves; if the wall is in the way, the other biga does)
          const sg = dr2 >= 0 ? 1 : -1;
          const mine = b.r - sg * BIGA_W;
          if (mine >= R_MIN && mine <= R_MAX) her.r = mine;
          else b.r = THREE.MathUtils.clamp(her.r + sg * BIGA_W, R_MIN, R_MAX);
          if (this.touchT <= 0) {
            this.touchT = 0.8;
            her.v *= 0.95;
            tone(240, 0, 0.08, 'square', 0.04);
          }
        }
      }
      // --- laps, the finish
      const lap = Math.floor((her.u - U_LINE) / TRACK_U);
      if (lap > this.lap) {
        this.lap = lap;
        if (this.dolphins[lap - 1]) this.dolphins[lap - 1].rotation.z = -0.9;
        tone(1320, 0, 0.3, 'sine', 0.05);
        if (lap < LAPS) chirp(['Última volta!'], 0.9);
      }
      if (her.u >= finishU && this.winner === null) this.winner = -1;
      rivals.forEach((b, i) => {
        if (b.u >= finishU && this.winner === null) this.winner = i;
      });
      if (this.winner !== null || this.raceT > 120) {
        this.race = 'end';
        this.raceT = 0;
        if (this.winner === -1) this.raceWon();
        else if (this.winner !== null) {
          nope();
          this.tell([`A biga ${TEAM_NAME[this.winner]} chegou primeiro!`, 'Tenta outra vez: passa as outras bigas sem lhes bater.']);
        }
      }
      // galloping hooves and dust
      this.hoofT -= dt;
      if (this.hoofT <= 0 && this.seat.active) {
        this.hoofT = 0.11;
        noise(0.05, 260 + Math.random() * 80, 0.05 * Math.min(1, her.v / 8), 1.2);
      }
      this.dustT -= dt;
      if (this.dustT <= 0) {
        this.dustT = 0.15;
        for (const b of this.bigas) if (b.v > 3) this.burst(new THREE.Vector3(b.g.position.x, 0.25, b.g.position.z), 1, 0xd9bf8c, 0.8, 0.7);
      }
    } else if (this.race === 'end') {
      this.raceT += dt;
      for (const b of this.bigas) {
        b.v = Math.max(0, b.v - dt * 4);
        b.u += b.v * dt;
      }
    } else if (this.race === 'back') {
      // she is off: a puff of dust and the bigas are back at the start, ready for another race
      this.raceT += dt;
      for (const b of this.bigas) b.v = Math.max(0, b.v - dt * 6);
      if (this.raceT > 0.6) {
        this.race = 'idle';
        this.bigas.forEach((b, i) => {
          this.burst(new THREE.Vector3(b.g.position.x, 0.5, b.g.position.z), 6, 0xd9bf8c, 1.4, 0.8);
          b.u = U_LINE + b.home;
          b.r = b.pref = i === 0 ? HER_LANE : RIVAL_LANE[i - 1];
          b.v = 0;
          const p = trackPos(b.u, b.r);
          b.g.position.set(p.x, 0, p.z);
          b.g.rotation.y = p.heading;
          this.burst(new THREE.Vector3(p.x, 0.5, p.z), 6, 0xd9bf8c, 1.4, 0.8);
        });
        this.dolphins.forEach((d) => (d.rotation.z = 0.5));
      }
    }
    this.placeBigas(dt);
    // the white cloth falls to the sand
    if (this.mappaFall >= 0) {
      this.mappaFall += dt;
      if (this.mappa.parent !== this.root) this.root.attach(this.mappa);
      this.mappa.position.y = Math.max(0.05, this.mappa.position.y - dt * 2.2);
      this.mappa.rotation.z += dt * 3;
      if (this.mappaFall > 3) {
        this.mappaFall = -1;
        this.circEmp.f.armR.add(this.mappa);
        this.mappa.position.set(0, -0.75, 0);
        this.mappa.rotation.set(0, 0, 0);
        this.mappa.visible = this.race === 'set';
      }
    } else if (this.race !== 'set') this.mappa.visible = false;
    // the emperor's thumbs up after she wins
    if (this.empThumb > 0) {
      this.empThumb -= dt;
      this.circEmp.f.armR.rotation.x = 1.9;
      this.circEmp.thumb.visible = true;
      if (this.empThumb <= 0) {
        this.circEmp.f.armR.rotation.x = 0;
        this.circEmp.thumb.visible = false;
      }
    }
    this.circEmp.thumb.rotation.x = -this.circEmp.f.armR.rotation.x;
    // the crowd
    this.cheer = Math.max(0, this.cheer - dt);
    this.circCrowd.update(this.t, this.race === 'run' ? 0.6 : this.cheer);
    // the crown ceremony
    if (this.crownAt > 0 && this.t >= this.crownAt && this.silent() && !this.seat.active) {
      this.crownAt = -1;
      const crown = laurelModel();
      crown.scale.setScalar(2.2);
      this.circEmp.f.head.getWorldPosition(crown.position);
      crown.position.y += 0.6;
      this.root.add(crown);
      this.burst(crown.position.clone(), 12, 0xb2f2bb, 1.5, 0.35);
      this.ctx.wear('head', 'era-louros');
      this.award('louros', crown, ['O imperador dá-te a coroa de louros!', this.girl('És a campeã do Circo Máximo!', 'És o campeão do Circo Máximo!')]);
    }
  }
  /** Progress per metre run: the inner lanes are shorter in the bends. */
  private curveGain(b: Biga): number {
    if (!trackPos(b.u, b.r).curve) return 1;
    return 1 + (CURVE_GAIN * (TRACK_R - b.r)) / (TRACK_R - CIRCUS.rIn);
  }
  private raceWon(): void {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.1, 0.18, 'triangle', 0.06));
    fanfare(0.06);
    applause(3, 0.1);
    this.cheer = 4;
    this.empThumb = 4;
    feel('play');
    const lines = [this.girl('Chegaste primeira! Ganhaste a corrida!', 'Chegaste primeiro! Ganhaste a corrida!'), 'O imperador faz o polegar para cima!'];
    if (!this.flag('rom:race')) {
      this.ctx.setFlag('rom:race', 1);
      this.ctx.addCoins(RACE_REWARD);
      this.tell([...lines, `Ganhaste ${RACE_REWARD} moedas.`]);
      if (!this.hasArt('louros')) this.crownAt = this.t + 4.5;
    } else this.tell(lines);
  }

  /** The guide keeps quiet (no questions, no hints) during the race and the show. */
  busy(): boolean {
    return this.seat.active || this.race === 'run' || this.colSeat.active || (this.showT >= 0 && this.near(COLOS.x, COLOS.z, 24));
  }

  // ------------------------------------------------------------------ Lívia's hints (eraguide asks)
  hint(): string | null {
    const where: Record<ArtId, string> = {
      denario: 'Há uma coisa a brilhar na beira da fonte do Fórum, onde chega a água do aqueduto!',
      anfora: 'No cais do rio Tibre, ao pé do barco do mercador, há uma ânfora pequenina!',
      louros: 'Para ganhares a coroa de louros, ganha a corrida de bigas no Circo Máximo!',
    };
    const missing = ROM_ARTEFACTS.filter((a) => !this.hasArt(a));
    if (missing.length && !this.ready() && Math.random() < 0.7) return where[missing[Math.floor(Math.random() * missing.length)]];
    if (this.ready()) return 'Já tens tudo! Vamos à máquina do tempo!';
    const opts: string[] = ['No Coliseu há espetáculos de gladiadores. O bilhete custa cinco moedas.', 'As termas têm água quentinha. Descansa lá um bocadinho!'];
    if (!this.flag('rom:mosaic')) opts.push('O mosaicista precisa de ajuda com o golfinho!');
    if (!this.flag('rom:recado')) opts.push('O senador do Fórum tem um recado para levar ao padeiro.');
    opts.push('Há pão e uvas à saída do Fórum!');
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

    if (this.born > 2.5) this.once('rom:arrived', ['Há cerca de dois mil anos!', 'Roma era a capital de um império enorme, com estradas, aquedutos e termas.']);
    if (this.born > 4) this.once('rom:goal', ['Aqui a máquina do tempo também precisa de cem moedas e de três tesouros:', 'um denário de ouro, uma ânfora pequenina e uma coroa de louros.']);
    if (this.near(FOUNTAIN.x, FOUNTAIN.z, 9)) this.once('rom:aqua', ['Olha a água a chegar pelo aqueduto!', 'Vem das montanhas, sempre a descer, até à fonte do Fórum.']);
    else if (this.near(2, -24, 12)) this.once('rom:forum', ['O Fórum Romano! Era a praça principal de Roma.']);
    if (this.near(COLOS.x, COLOS.z + COLOS.b + 2, 9)) this.once('rom:colos', ['O Coliseu!', 'Aqui há espetáculos de gladiadores. O bilhete custa cinco moedas.']);
    if (this.near((CGATE.x0 + CGATE.x1) / 2, CIRCUS.z - CIRCUS.wall, 9))
      this.once('rom:circus', ['O Circo Máximo! Aqui corriam as bigas, carros puxados por dois cavalos.', 'Sobe para a biga branca e ganha a corrida! O imperador dá uma coroa de louros a quem ganhar.']);
    if (this.near(TERMAS.x0, TERMAS.door, 7)) this.once('rom:termas', ['As termas! Os romanos vinham aqui tomar banho.', 'Toca na água quentinha para entrares.']);
    if (p.x < QUAY.x1 + 1 && p.z > QUAY.z0 - 3 && p.z < QUAY.z1 + 3) this.once('rom:quay', ['O cais do rio Tibre. Os barcos traziam ânforas com azeite e vinho.']);
    if (this.near(MOSAIC.x, MOSAIC.z, 6)) this.once('rom:mosaicsee', ['Um mosaico! É um desenho feito com pedrinhas coloridas.', 'Falta o meio. Toca nele para ajudares!']);

    this.updateRace(dt, paused);
    this.updateShow(dt, paused);

    // the water flows (aqueduct channel, waterfall, the Tiber, the bath)
    if (!paused) for (const f of this.world.flows) f.tex.offset.y += f.v * dt;
    // the baths: steam rises; energy while she sits in the water
    this.steam.forEach((s, i) => {
      s.position.y += dt * 0.4;
      const k = (s.position.y - 0.5) / 2.5;
      s.material.opacity = 0.28 * Math.sin(Math.min(1, Math.max(0, k)) * Math.PI);
      if (s.position.y > 3) {
        s.position.y = 0.5;
        s.position.x = POOL.x0 + ((i * 3.7 + this.t) % 1) * (POOL.x1 - POOL.x0);
      }
    });
    if (this.bath.active && !paused) {
      this.bathTick += dt;
      if (this.bathTick >= 10) {
        this.bathTick = 0;
        feel('spaTick');
      }
    }
    // the mosaic gets finished, tile by tile
    if (this.mosaicT >= 0) {
      const before = this.mosaicT;
      this.mosaicT += dt;
      if (Math.floor(before * 5) !== Math.floor(this.mosaicT * 5)) {
        this.burst(new THREE.Vector3(MOSAIC.x + (Math.random() - 0.5) * 1.6, 0.4, MOSAIC.z + (Math.random() - 0.5) * 1.6), 3, [0x1c7ed6, 0x4a6a8a, 0xdfe7ef][Math.floor(Math.random() * 3)], 1.2, 0.25);
        tone(1200 + Math.random() * 600, 0, 0.05, 'square', 0.02);
      }
      this.mosaicist.armR.rotation.x = 1.2 + Math.sin(this.t * 9) * 0.3;
      if (this.mosaicT > 2.4) {
        this.mosaicT = -1;
        this.world.mosaic.map = mosaicTex(true);
        this.world.mosaic.needsUpdate = true;
        if (!this.flag('rom:mosaic')) {
          this.ctx.setFlag('rom:mosaic', 1);
          this.ctx.addCoins(MOSAIC_REWARD);
          feel('kind');
          [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.1, 0.15, 'triangle', 0.05));
          this.tell(['O golfinho está pronto!', `O mosaicista dá-te ${MOSAIC_REWARD} moedas.`]);
        }
      }
    } else this.mosaicist.armR.rotation.x = 1.0 + Math.max(0, Math.sin(this.t * 2)) * 0.25;
    // people: the senators talk with their hands, sellers look around, the aguadeiro bends to the water
    this.senators.forEach((s, i) => (s.armR.rotation.x = 0.6 + Math.max(0, Math.sin(this.t * 1.4 + i * 2)) * 0.6));
    this.sellers.forEach((s, i) => (s.head.rotation.y = Math.sin(this.t * 0.6 + i) * 0.3));
    this.aguadeiro.body.rotation.x = -0.15 - Math.max(0, Math.sin(this.t * 0.5)) * 0.25;
    this.merchant.head.rotation.y = Math.sin(this.t * 0.4) * 0.4;
    this.nutKid.armR.rotation.x = 0.8 + Math.max(0, Math.sin(this.t * 3)) * 0.5;
    // the children run in circles rolling their hoops
    for (const k of this.kids) {
      if (!paused) k.a += dt * 0.75;
      const x = KIDS.x + Math.cos(k.a) * k.r;
      const z = KIDS.z + Math.sin(k.a) * k.r;
      k.f.group.position.set(x, 0, z);
      // running anticlockwise round the centre: the direction of motion is the tangent
      k.f.group.rotation.y = Math.atan2(Math.sin(k.a), -Math.cos(k.a));
      const sw = Math.sin(this.t * 9 + k.a) * 0.7;
      k.f.legL.rotation.x = sw;
      k.f.legR.rotation.x = -sw;
      k.f.armR.rotation.x = 0.9; // the stick forward, on the hoop
      k.f.armL.rotation.x = -sw * 0.6;
      const fx = -Math.sin(k.f.group.rotation.y);
      const fz = -Math.cos(k.f.group.rotation.y);
      k.hoop.position.set(x + fx * 0.75 - fz * 0.1, 0.4, z + fz * 0.75 + fx * 0.1);
      k.hoop.rotation.set(0, k.f.group.rotation.y + Math.PI / 2, 0);
    }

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
    return ROM_ARTEFACTS.map((a) => ({ icon: ART_ICON[a], have: this.hasArt(a) }));
  }

  debug(): Record<string, unknown> {
    const her = this.her;
    return {
      snack: this.snack.debug(),
      ...this.machine.debug(),
      race: {
        state: this.race,
        t: +this.raceT.toFixed(2),
        run: +(her.u - U_LINE).toFixed(1),
        lap: this.lap,
        r: +her.r.toFixed(2),
        v: +her.v.toFixed(2),
        rivals: this.bigas.slice(1).map((b) => +(b.u - U_LINE).toFixed(1)),
        lanes: this.bigas.slice(1).map((b) => +b.r.toFixed(2)),
        winner: this.winner,
        bumps: this.bumps,
        seat: this.seat.active,
      },
      show: { t: +this.showT.toFixed(1), next: +(this.nextShow - this.t).toFixed(0), watching: this.colSeat.active, ticket: this.ticket },
      bath: this.bath.active,
      mosaic: this.flag('rom:mosaic') > 0,
      recado: this.flag('rom:recado') > 0,
      raceWon: this.flag('rom:race') > 0,
    };
  }

  dispose(): void {
    this.restoreArms();
    if (this.colSeat.active || this.bath.active) window.dispatchEvent(new CustomEvent('rainbow-aerial', { detail: null }));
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
