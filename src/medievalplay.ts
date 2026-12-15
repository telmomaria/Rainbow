import * as THREE from 'three';
import { audioContext, tone } from './audio';
import {
  BRIDGE,
  CART,
  CASTLE,
  CASTLE_WELL,
  DESKS,
  FALCONER,
  FOE_HORSE,
  FOE_LANE,
  GATE,
  HER_HORSE,
  HER_LANE,
  HERALD,
  JESTER,
  KIDS,
  LECTERN,
  LETTER_DESK,
  LISTS,
  MED_HALF,
  MED_MACHINE,
  MILL_DOOR,
  PADDOCK,
  PATHS,
  ROYAL_BOX,
  SCRIPTORIUM,
  CHURCH,
  CHURCH_T,
  CANDLES,
  CHOIR,
  ALTAR,
  START_ZONE,
  STALL,
  SWORD_STONE,
  TEMPLARS,
  TROUBADOUR,
  WELL,
  WINDLASS,
  drawLetter,
  type MedievalWorld,
} from './medieval';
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
 * What she does in the Idade Média (Season 2, level 10 — docs/season2.md): a castle with a moat and a drawbridge, a
 * village, the windmill, the monastery's scriptorium, the Templars' round church and the tournament lists.
 *  - Treasures (3):
 *    · the escudo com brasão (the hard one): A JUSTA. Walk into the green start zone (or tap her horse) = she mounts her
 *      white horse with a rainbow caparison, a padded lance in her hand. The herald: "Preparar… Atenção… Já!"; both horses
 *      gallop by themselves along their side of the tilt. When the two horses are close (gap 11 m → 1 m, ~0.85 s) the
 *      centre of the Cavaleiro Azul's shield glows gold and a rising "tlim" sounds: a tap anywhere / Enter / Space then =
 *      her lance comes down and hits the middle: he tips off backwards and sits on the sand, laughs, stands up and bows;
 *      the queen gives her the escudo com brasão (a rainbow on white), which she then carries on her back (+3 once).
 *      A tap a bit early (gap 11–16 m) hits the EDGE of his shield ("Tem de ser mesmo no meio!"); no tap = they pass.
 *      After each pass the horses turn round at the ends and charge again, until she wins or lets go (arrows). She never
 *      falls and never loses anything. Later jousts are just for fun.
 *    · the pergaminho iluminado: on the lectern in the scriptorium (walk up to it).
 *    · the espada: the sword in the stone in the castle courtyard (walk up / tap = she pulls it out).
 *  - Fun (coins, never a condition for a treasure): the illuminated letter with the master monk (+3 once), the
 *    drawbridge windlass (+2 once), wheat sacks from the cart to the windmill (+2 each, the first three), the market
 *    (bread 1 · apples 1), the jester, the troubadour's lute, the falconer, children with wooden swords, the Templars,
 *    the castle guard and cook, chickens, horses in the paddock.
 * The "bichos maus" are clumsy black knights (monsters.ts look 'cavaleiro'). Guide: Leonor, a village girl. Money: the
 * normal coins. Progress: flags `med:*` (Novo jogo clears them).
 */

export const MED_ARTEFACTS = ['escudo', 'pergaminho', 'espada'] as const;
type ArtId = (typeof MED_ARTEFACTS)[number];
const ART_NAME: Record<ArtId, string> = { escudo: 'o escudo com brasão', pergaminho: 'o pergaminho iluminado', espada: 'a espada' };
const SVG = (body: string) => `<svg class="icon-svg" viewBox="0 0 64 64" width="1em" height="1em" style="vertical-align:-0.12em">${body}</svg>`;
/** A heater shield, white, with a rainbow arc. */
const SHIELD_ICON = SVG(
  '<path d="M8 6 H56 V30 Q56 50 32 60 Q8 50 8 30 Z" fill="#fbfbf7" stroke="#6b4a2e" stroke-width="3.5"/>' +
    '<path d="M14 40 A18 18 0 0 1 50 40" stroke="#e03131" stroke-width="3.2" fill="none"/><path d="M17.5 40 A14.5 14.5 0 0 1 46.5 40" stroke="#f08c00" stroke-width="3.2" fill="none"/>' +
    '<path d="M21 40 A11 11 0 0 1 43 40" stroke="#fcc419" stroke-width="3.2" fill="none"/><path d="M24.5 40 A7.5 7.5 0 0 1 39.5 40" stroke="#2f9e44" stroke-width="3.2" fill="none"/><path d="M28 40 A4 4 0 0 1 36 40" stroke="#1c7ed6" stroke-width="3.2" fill="none"/>',
);
/** A rolled parchment with a red wax seal. */
const PARCH_ICON = SVG(
  '<rect x="10" y="14" width="44" height="34" rx="3" fill="#f3e4c0" stroke="#8a6a3a" stroke-width="2.5"/><rect x="6" y="10" width="8" height="42" rx="4" fill="#e6d0a0" stroke="#8a6a3a" stroke-width="2.5"/><rect x="50" y="10" width="8" height="42" rx="4" fill="#e6d0a0" stroke="#8a6a3a" stroke-width="2.5"/>' +
    '<path d="M20 22 H44 M20 28 H44 M20 34 H36" stroke="#7a5a3a" stroke-width="2"/><rect x="19" y="19" width="7" height="8" fill="#e0a82e"/><circle cx="40" cy="44" r="7" fill="#c92a2a" stroke="#8a1a1a" stroke-width="2"/>',
);
/** A knight's sword, point down. */
const SWORD_ICON = SVG(
  '<path d="M29 22 H35 V52 L32 60 L29 52 Z" fill="#dee2e6" stroke="#495057" stroke-width="2.5"/><rect x="18" y="18" width="28" height="5" rx="2" fill="#c9a13b" stroke="#7a5a14" stroke-width="2"/><rect x="29.5" y="6" width="5" height="12" fill="#6b4a2e"/><circle cx="32" cy="5" r="4" fill="#c9a13b" stroke="#7a5a14" stroke-width="2"/>',
);
const SACK_ICON = SVG('<path d="M18 16 Q32 8 46 16 L50 52 Q32 60 14 52 Z" fill="#d9c08a" stroke="#8a6a3a" stroke-width="3"/><path d="M22 16 Q32 22 42 16" stroke="#8a6a3a" stroke-width="3" fill="none"/><path d="M26 34 l6 -8 6 8 -6 8z" fill="#e0b84a"/>');
const ART_ICON: Record<ArtId, string> = { escudo: SHIELD_ICON, pergaminho: PARCH_ICON, espada: SWORD_ICON };
const ART_FACT: Record<ArtId, string> = {
  escudo: 'Cada cavaleiro tinha o seu brasão pintado no escudo. Assim sabia-se quem era, mesmo debaixo do capacete!',
  pergaminho: 'Na Idade Média não havia livros impressos. Os monges copiavam os livros à mão, letra a letra, com ouro e cores!',
  espada: 'Conta a lenda que só quem tinha um coração bom conseguia tirar a espada da pedra!',
};
const SACK_ITEM = 'med-saco';
const FOOD_COST = 1;
const SACK_REWARD = 2;
const SACKS_PAID = 3;
const LETTER_REWARD = 3;
const BRIDGE_REWARD = 2;
const JOUST_REWARD = 3;
/** Pulls to get the sword out of the stone (Telmo 2026-12-15). */
const SWORD_PULLS = 5;

// the joust
/** Horses: top speed, start acceleration, braking at the ends (m/s, m/s²). */
const GALLOP = 6;
const ACC = 4;
const DEC = 5;
/** The glowing window (gap between the horses along X): her tap here = the middle of his shield. */
const WIN_FAR = 12;
const WIN_NEAR = 1;
/** How far the lowered lance reaches from her hand (grip → round tip): the hit happens when his shield is this close. */
const REACH = 2.95;
/** A bit early: the edge of his shield. */
const EDGE_FAR = 17;
const SEAT_Y = 1.62;
/** The two ends of the run. */
const RUN_X0 = HER_HORSE.x;
const RUN_X1 = FOE_HORSE.x;
/** How high the king and queen sit in the royal box (the world's box floor + a bench). */
const ROYAL_SEAT_Y = 2.2;

export type MachineHooks = Pick<EraMachineOpts, 'energyFull' | 'hasNext' | 'setPlayerVisible' | 'onJump'>;

// ---------------------------------------------------------------- textures
function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const RAINBOW = ['#e03131', '#f08c00', '#fcc419', '#2f9e44', '#1c7ed6', '#5f3dc4'];
/** Her coat of arms: a rainbow arc on white. */
let rainbowArms: THREE.CanvasTexture | null = null;
function rainbowArmsTex(): THREE.CanvasTexture {
  if (rainbowArms) return rainbowArms;
  rainbowArms = canvasTex(128, 128, (g) => {
    g.fillStyle = '#fbfbf7';
    g.fillRect(0, 0, 128, 128);
    g.lineWidth = 7;
    RAINBOW.forEach((c, i) => {
      g.strokeStyle = c;
      g.beginPath();
      g.arc(64, 84, 44 - i * 7, Math.PI, 0);
      g.stroke();
    });
  });
  return rainbowArms;
}
/** The Cavaleiro Azul's arms: a golden lion standing up on blue. */
function lionTex(): THREE.CanvasTexture {
  return canvasTex(128, 128, (g) => {
    g.fillStyle = '#1f4fa8';
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#f2c230';
    g.strokeStyle = '#8a6514';
    g.lineWidth = 2;
    const blob = (x: number, y: number, rx: number, ry: number, rot = 0) => {
      g.beginPath();
      g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    };
    blob(64, 74, 17, 26, -0.25); // body
    blob(76, 42, 15, 14); // mane
    blob(80, 42, 9, 8); // face
    blob(84, 66, 5, 14, -0.9); // front paws, raised
    blob(86, 52, 5, 12, -1.2);
    blob(56, 100, 6, 14, 0.3); // back legs
    blob(70, 102, 6, 13, -0.2);
    g.lineWidth = 5;
    g.strokeStyle = '#f2c230';
    g.beginPath();
    g.moveTo(48, 88);
    g.quadraticCurveTo(28, 92, 34, 66);
    g.stroke();
    g.fillStyle = '#c0392b';
    g.beginPath();
    g.arc(87, 46, 2.5, 0, Math.PI * 2);
    g.fill();
  });
}
/** Caparison cloth: horizontal rainbow bands (hers) or blue with a golden border (his). */
function clothTex(rainbow: boolean): THREE.CanvasTexture {
  return canvasTex(64, 64, (g) => {
    if (rainbow) {
      RAINBOW.forEach((c, i) => {
        g.fillStyle = c;
        g.fillRect(0, (i * 64) / RAINBOW.length, 64, 64 / RAINBOW.length + 1);
      });
    } else {
      g.fillStyle = '#1f4fa8';
      g.fillRect(0, 0, 64, 64);
      g.fillStyle = '#f2c230';
      g.fillRect(0, 56, 64, 8);
      for (let k = 0; k < 4; k++) {
        g.beginPath();
        g.arc(8 + k * 16, 28, 3.5, 0, Math.PI * 2);
        g.fill();
      }
    }
  });
}

// ---------------------------------------------------------------- models
/** A heater shield (flat top, pointed bottom), face towards +Z; `w` = width. */
function heaterShield(tex: THREE.Texture | null, w: number, color = 0xfbfbf7): THREE.Group {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(-0.5, 0.5);
  s.lineTo(0.5, 0.5);
  s.lineTo(0.5, 0);
  s.quadraticCurveTo(0.5, -0.45, 0, -0.75);
  s.quadraticCurveTo(-0.5, -0.45, -0.5, 0);
  s.closePath();
  const geo = new THREE.ShapeGeometry(s, 10);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) + 0.5, (pos.getY(i) + 0.75) / 1.25);
  // the painted face on both sides (worn on the back the character's rig can mirror it), the wooden rim between
  const faceM = tex ? new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, side: THREE.DoubleSide }) : mat(color, { side: THREE.DoubleSide });
  for (const z of [0.025, -0.025]) {
    const front = new THREE.Mesh(geo, faceM);
    front.position.z = z;
    g.add(front);
  }
  const rim = new THREE.Mesh(geo.clone(), mat(0x8a6038, { side: THREE.DoubleSide }));
  rim.scale.setScalar(1.08);
  rim.position.set(0, 0.018, 0);
  g.add(rim);
  g.scale.setScalar(w);
  return g;
}
/** A long padded tournament lance along +Z from the grip (a butt behind, a vamplate, a round wooden tip). */
function lanceModel(color: number): THREE.Group {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.06, 3.8, 8), mat(color));
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = 1.1;
  g.add(shaft);
  for (let k = 0; k < 5; k++) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.05 - k * 0.003, 0.05 - k * 0.003, 0.18, 8), mat(0xfbfbf7));
    band.rotation.x = Math.PI / 2;
    band.position.z = 0.3 + k * 0.6;
    g.add(band);
  }
  const vamp = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.3, 10, 1, true), mat(0xb8c2cc, { metalness: 0.6, roughness: 0.35, side: THREE.DoubleSide }));
  vamp.rotation.x = -Math.PI / 2;
  vamp.position.z = 0.2;
  g.add(vamp);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), mat(0xe9dcc0));
  tip.position.z = 3.0;
  g.add(tip);
  return g;
}
interface Horse {
  group: THREE.Group;
  legs: THREE.Object3D[];
  neck: THREE.Object3D;
  tail: THREE.Object3D;
  body: THREE.Object3D;
}
/** A horse (faces −Z; the back is at y ≈ 1.57). `cloth` = a caparison over the body. */
function horseModel(color: number, mane: number, cloth: THREE.Texture | null): Horse {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  const m = mat(color, { flatShading: false, roughness: 0.75 });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 1.2, 6, 12), m);
  torso.rotation.x = Math.PI / 2;
  torso.position.y = 1.15;
  torso.castShadow = true;
  body.add(torso);
  const neck = new THREE.Group();
  neck.position.set(0, 1.35, -0.78);
  body.add(neck);
  const nk = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.95, 0.42), m);
  nk.position.set(0, 0.38, -0.12);
  nk.rotation.x = -0.5;
  nk.castShadow = true;
  neck.add(nk);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 0.66), m);
  head.position.set(0, 0.78, -0.48);
  head.rotation.x = 0.35;
  head.castShadow = true;
  neck.add(head);
  const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.2), mat(color === 0xf4f1ea ? 0xd9cfc4 : 0x3b2a1e));
  muzzle.position.set(0, 0.66, -0.8);
  muzzle.rotation.x = 0.35;
  neck.add(muzzle);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 5), m);
    ear.position.set(s * 0.09, 0.98, -0.26);
    neck.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), mat(0x111111));
    eye.position.set(s * 0.13, 0.86, -0.5);
    neck.add(eye);
  }
  const maneM = mat(mane);
  const mn = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.9, 0.16), maneM);
  mn.position.set(0, 0.48, 0.1);
  mn.rotation.x = -0.5;
  neck.add(mn);
  const tail = new THREE.Group();
  tail.position.set(0, 1.35, 0.95);
  body.add(tail);
  const tl = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.95, 6), maneM);
  tl.rotation.x = -2.6;
  tl.position.set(0, -0.35, 0.2);
  tail.add(tl);
  const legs: THREE.Object3D[] = [];
  const hoof = mat(0x2b2b2b);
  for (const [x, z] of [[-0.22, -0.62], [0.22, -0.62], [-0.22, 0.6], [0.22, 0.6]] as const) {
    const pv = new THREE.Group();
    pv.position.set(x, 1.0, z);
    group.add(pv);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.78, 4, 8), m);
    leg.position.y = -0.47;
    leg.castShadow = true;
    pv.add(leg);
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.1, 8), hoof);
    h.position.y = -0.95;
    pv.add(h);
    legs.push(pv);
  }
  if (cloth) {
    const cm = new THREE.MeshStandardMaterial({ map: cloth, roughness: 0.9, side: THREE.DoubleSide });
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.56, 1.95, 14, 1, true, Math.PI * 0.08, Math.PI * 1.84), cm);
    c.rotation.x = Math.PI / 2;
    c.rotation.y = Math.PI / 2;
    c.position.y = 1.12;
    c.scale.set(1, 1, 1.25);
    body.add(c);
    // the saddle
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.7), mat(0x6b3a1e));
    saddle.position.set(0, 1.6, -0.05);
    body.add(saddle);
    const cantle = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.08), mat(0x6b3a1e));
    cantle.position.set(0, 1.72, 0.28);
    body.add(cantle);
  }
  return { group, legs, neck, tail, body };
}
/** Gallop (or walk, small `amp`) cycle. */
function moveLegs(h: Horse, ph: number, amp: number): void {
  h.legs[0].rotation.x = Math.sin(ph) * amp;
  h.legs[1].rotation.x = Math.sin(ph + 0.6) * amp;
  h.legs[2].rotation.x = Math.sin(ph + Math.PI) * amp;
  h.legs[3].rotation.x = Math.sin(ph + Math.PI + 0.6) * amp;
  h.body.position.y = Math.abs(Math.sin(ph)) * amp * 0.12;
  h.neck.rotation.x = Math.sin(ph) * amp * 0.15;
}
function swordModel(): THREE.Group {
  const g = new THREE.Group();
  const steel = mat(0xdee2e6, { metalness: 0.8, roughness: 0.25 });
  const gold = mat(0xd4a83a, { metalness: 0.6, roughness: 0.35 });
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.85, 0.018), steel);
  blade.position.y = -0.5;
  g.add(blade);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 4), steel);
  tip.rotation.x = Math.PI;
  tip.scale.z = 0.25;
  tip.position.y = -0.98;
  g.add(tip);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.05), gold);
  guard.position.y = -0.06;
  g.add(guard);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.18, 6), mat(0x6b4a2e));
  grip.position.y = 0.04;
  g.add(grip);
  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), gold);
  pommel.position.y = 0.15;
  g.add(pommel);
  return g;
}
function parchmentModel(): THREE.Group {
  const g = new THREE.Group();
  const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.012, 0.22), mat(0xf3e4c0));
  g.add(sheet);
  for (const s of [-1, 1]) {
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.24, 8), mat(0xe6d0a0));
    roll.rotation.x = Math.PI / 2;
    roll.position.set(s * 0.16, 0.02, 0);
    g.add(roll);
  }
  const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.015, 10), mat(0xc92a2a));
  seal.position.set(0.06, 0.012, 0.06);
  g.add(seal);
  return g;
}
function sackModel(): THREE.Group {
  const g = new THREE.Group();
  const s = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), mat(0xd9c08a));
  s.scale.set(1, 1.3, 0.85);
  s.position.y = -0.1;
  g.add(s);
  const tie = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.1, 8), mat(0xb89a5e));
  tie.position.y = 0.17;
  g.add(tie);
  return g;
}
function breadModel(): THREE.Group {
  const g = new THREE.Group();
  const loaf = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), mat(0xb8803e));
  loaf.scale.set(1, 0.55, 1);
  g.add(loaf);
  return g;
}
function appleModel(): THREE.Group {
  const g = new THREE.Group();
  const a = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), mat(0xd6332a, { flatShading: false, roughness: 0.4 }));
  g.add(a);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.05, 4), mat(0x5c3a1a));
  stem.position.y = 0.07;
  g.add(stem);
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.005, 0.02), mat(0x2b8a3e));
  leaf.position.set(0.025, 0.08, 0);
  g.add(leaf);
  return g;
}
registerItem(SACK_ITEM, { name: 'saco de trigo', icon: SACK_ICON, build: sackModel, edible: false });
registerItem('med-pao', { name: 'pão', icon: '🍞', build: breadModel, edible: true });
registerItem('med-maca', { name: 'maçã', icon: '🍎', build: appleModel, edible: true });
registerWearable('era-escudo', {
  name: 'escudo com brasão',
  slot: 'back',
  build: () => {
    // (character.ts places the returned object at the back anchor itself: the offset goes on a child)
    const g = new THREE.Group();
    const s = heaterShield(rainbowArmsTex(), 0.85);
    s.position.set(0, -0.3, 0.34); // below her hair, clear of the dress
    s.rotation.x = 0.1;
    g.add(s);
    return g;
  },
});
registerItem('art-escudo', { name: 'escudo com brasão', icon: SHIELD_ICON, build: () => {
  const s = heaterShield(rainbowArmsTex(), 0.4);
  s.rotation.x = -0.2;
  return s;
}, edible: false });
registerItem('art-pergaminho', { name: 'pergaminho iluminado', icon: PARCH_ICON, build: parchmentModel, edible: false });
registerItem('art-espada', { name: 'espada', icon: SWORD_ICON, build: () => {
  // main.ts puts the held item at her right hand (and overwrites its position): a wrapper, so the GRIP sits in her hand
  // and the blade points forward and up — it looked as if it floated beside her head (Telmo 2026-12-15)
  const g = new THREE.Group();
  const s = swordModel();
  s.rotation.x = 2.21; // blade (−Y in the model) → forward (−Z) and up
  s.position.set(-0.08, -0.16, 0.06);
  s.scale.setScalar(0.85);
  g.add(s);
  return g;
}, edible: false });

/** A medieval person (faces −Z): tunic or long dress, a belt, optional hood/coif/hat. */
function medFolk(o: { skin: number; hair: number; tunic: number; dress?: boolean; legs?: number; belt?: number; coif?: number; hat?: number; scale?: number; beard?: number }): Folk {
  const f = buildFolk({ shirt: o.tunic, pants: o.legs ?? 0x5c4a3a, skin: o.skin, hair: o.hair, longHair: !!o.dress && o.coif === undefined });
  const cloth = mat(o.tunic);
  if (o.dress) {
    const d = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.52, 1.2, 14), cloth);
    d.position.y = 0.6;
    d.castShadow = true;
    f.body.add(d);
  } else {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.47, 0.66, 14), cloth);
    t.position.y = 0.86;
    t.castShadow = true;
    f.body.add(t);
  }
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.375, 0.375, 0.07, 14), mat(o.belt ?? 0x5c3a1a));
  belt.position.y = 1.12;
  f.body.add(belt);
  if (o.coif !== undefined) {
    // a white coif: a cap on the crown, and down the sides and the back of the head — open in front, so the face shows
    // (it was a whole sphere and covered her face — Telmo 2026-12-15)
    const cm = mat(o.coif, { side: THREE.DoubleSide });
    const c = new THREE.Group();
    c.add(new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 6, 0, Math.PI * 2, 0, Math.PI * 0.3), cm));
    const open = Math.PI * 0.85; // the opening round the face (−Z)
    c.add(new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 8, Math.PI * 1.5 + open / 2, Math.PI * 2 - open, Math.PI * 0.3, Math.PI * 0.35), cm));
    c.position.y = 0.02;
    c.rotation.x = 0.15;
    f.head.add(c);
  }
  if (o.hat !== undefined) {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 14), mat(o.hat));
    brim.position.y = 0.2;
    f.head.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.24, 12), mat(o.hat));
    crown.position.y = 0.33;
    f.head.add(crown);
  }
  if (o.beard !== undefined) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), mat(o.beard));
    b.scale.set(1, 1.1, 0.7);
    b.position.set(0, -0.22, -0.16);
    f.head.add(b);
  }
  if (o.scale) f.group.scale.setScalar(o.scale);
  return f;
}
function crown(): THREE.Group {
  const g = new THREE.Group();
  const gold = mat(0xe0b04a, { metalness: 0.6, roughness: 0.3 });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 14, 1, true), gold);
  g.add(band);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    const p = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 4), gold);
    p.position.set(Math.cos(a) * 0.29, 0.11, Math.sin(a) * 0.29);
    g.add(p);
  }
  g.position.y = 0.26;
  return g;
}

/** Leonor, the village girl who guides her (eraguide: follows her, hints, asks the age's questions). Faces +Z. */
export const LEONOR: GuideLook = {
  name: 'Leonor',
  city: 'Idade Média',
  intro: ['Olá! Eu sou a Leonor!', 'Vivo aqui na aldeia, ao pé do castelo. Hoje há torneio de cavaleiros!'],
  pitch: 1.4,
  build: () => {
    const f = medFolk({ skin: 0xf2d3b8, hair: 0x8a5a2b, tunic: 0x3f7a3a, dress: true, belt: 0x6b4a2e, coif: 0xf6f1e4 });
    // a long braid down her back, from under the coif
    const braid = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.04, 0.7, 6), mat(0x8a5a2b));
    braid.position.set(0, -0.38, 0.28);
    braid.rotation.x = 0.15;
    f.head.add(braid);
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
const fanfare = (short = false) => {
  const notes = short ? [523, 784] : [523, 659, 784, 1047, 784, 1047];
  notes.forEach((f, i) => {
    tone(f, i * 0.16, 0.18, 'sawtooth', 0.035);
    tone(f * 2, i * 0.16, 0.12, 'square', 0.01);
  });
};
const bip = (hi = false) => tone(hi ? 1047 : 784, 0, hi ? 0.35 : 0.18, 'square', 0.04);
const tlim = () => [1047, 1319, 1568].forEach((f, i) => tone(f, i * 0.07, 0.14, 'triangle', 0.05));
const crack = () => {
  noise(0.3, 1700, 0.24, 0.8);
  tone(120, 0, 0.35, 'sine', 0.16);
  tone(80, 0.05, 0.3, 'sine', 0.12);
};
const tok = () => {
  tone(620, 0, 0.08, 'square', 0.04);
  noise(0.08, 1500, 0.1, 1.2);
};
const cheer = () => {
  noise(1.8, 1300, 0.08, 0.35);
  noise(1.4, 2600, 0.05, 0.5, 0.2);
};
const ooh = () => {
  tone(260, 0, 0.6, 'sine', 0.05);
  tone(330, 0, 0.6, 'sine', 0.04);
};
const hoof = (vol = 0.06) => noise(0.05, 320, vol, 1.2);
const neigh = () => [720, 900, 800, 640, 520].forEach((f, i) => tone(f, i * 0.08, 0.1, 'sawtooth', 0.018));
const cluck = () => [520, 620].forEach((f, i) => tone(f, i * 0.07, 0.06, 'square', 0.02));
const chains = () => {
  for (let k = 0; k < 10; k++) noise(0.05, 2400, 0.06, 2, k * 0.22);
};
/** The troubadour's lute: a little tune in D dorian, plucked. */
const LUTE = [293.66, 349.23, 392, 440, 392, 349.23, 329.63, 293.66, 329.63, 349.23, 392, 293.66];
const lute = () =>
  LUTE.forEach((f, i) => {
    const d = i * 0.32 + (i === 7 || i === 11 ? 0.15 : 0);
    tone(f, d, 0.4, 'triangle', 0.06);
    tone(f * 2, d, 0.12, 'sine', 0.015);
  });

// ---------------------------------------------------------------- seats
/** On her horse in the lists: a tap anywhere / Enter / Space = lower the lance; the arrows = she gets off. */
class JoustSeat implements SwingSeat {
  readonly follow = true;
  active = false;
  constructor(private readonly owner: MedievalPlay) {}
  take(): number {
    this.active = true;
    this.owner.joustMount();
    return 0;
  }
  pose(): { pos: THREE.Vector3; heading: number; tilt: number } {
    return this.owner.joustPose();
  }
  tap(): void {
    this.owner.joustTap();
  }
  done(): boolean {
    return this.owner.joustDone();
  }
  leave(): void {
    this.active = false;
    this.owner.joustLeave();
  }
  getOff(): THREE.Vector3 {
    return new THREE.Vector3(START_ZONE.x0 - 0.6, 0, START_ZONE.z1 + 2.2);
  }
}

type JoustState = 'idle' | 'intro' | 'count' | 'charge' | 'watch' | 'turn' | 'home' | 'done' | 'reset';
type Lanced = 'none' | 'centre' | 'edge';

interface Chicken {
  g: THREE.Group;
  head: THREE.Object3D;
  wings: THREE.Object3D[];
  hx: number;
  hz: number;
  tx: number;
  tz: number;
  flee: number;
  peck: number;
}

export class MedievalPlay {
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
  private posedArms: THREE.Object3D[] | null = null;
  private armRest: THREE.Euler[] = [];
  private held: THREE.Object3D | null = null;
  private holding = false;

  // the joust
  private readonly joustSeat: JoustSeat;
  private joust: JoustState = 'idle';
  private jT = 0;
  private dir = 1;
  private hx: number = RUN_X0;
  private fx: number = RUN_X1;
  private hv = 0;
  private fv = 0;
  private hHead = -Math.PI / 2;
  private fHead = Math.PI / 2;
  private pass = 0;
  private lanced: Lanced = 'none';
  private lanceAt = -99;
  private met = false;
  private result: Lanced | 'pass' | '' = '';
  private winOpen = false;
  private rock = 0;
  private won = false;
  private earlyToldAt = -99;
  private missToldAt = -99;
  private hoofT = 0;
  private herLower = 0;
  /** Her hand on the lance and the middle of his shield / of hers (world), updated every frame: the lances aim at them. */
  private readonly lanceHand = new THREE.Vector3();
  private readonly foeShieldAt = new THREE.Vector3();
  private readonly herShieldAt = new THREE.Vector3();
  /** QA: distance from her lance's tip to the middle of his shield at the hit (m). */
  private tipGap = -1;
  private readonly herHorse: Horse;
  private readonly foeHorse: Horse;
  private readonly foe: Folk;
  private readonly herLance: THREE.Group;
  private readonly foeLance: THREE.Group;
  private readonly foeShield: THREE.Group;
  private readonly foeGlow: THREE.Sprite;
  private herShield: THREE.Group | null = null;
  /** The Cavaleiro Azul off his horse: seconds since he fell (−1 = riding). */
  private foeFall = -1;
  private readonly fallFrom = new THREE.Vector3();
  private readonly fallTo = new THREE.Vector3();
  private foeWobble = 0;
  private readonly herald: Folk;
  private readonly king: Folk;
  private readonly queen: Folk;
  private queenUp = 0;
  private cheerT = 0;
  // the scriptorium
  private readonly monks: Folk[] = [];
  private readonly master: Folk;
  private letterP = -1;
  private parchGlint: THREE.Group | null = null;
  // the sword
  /** The sword in the stone comes out with 5 pulls (Telmo 2026-12-15): pulls done, and the current heave (s, −1 = none). */
  private swordPulls = 0;
  private swordPull = -1;
  private swordPullAt = -99;
  private swordY0 = 0;
  private swordGlint: THREE.Group | null = null;
  // the drawbridge
  private bridgeLift = 0;
  private bridgePhase: 'down' | 'up' | 'hold' | 'down-go' = 'down';
  private bridgeT = 0;
  private readonly bridgeObs: Obstacle = { minX: BRIDGE.x0, maxX: BRIDGE.x1, minZ: BRIDGE.z0, maxZ: BRIDGE.z1 };
  private bridgeBlocked = false;
  private portUp = 0;
  // the mill
  private sailsFast = 0;
  private readonly miller: Folk;
  private millToldAt = -99;
  // people
  private readonly jester: Folk;
  private readonly balls: THREE.Mesh[] = [];
  private jestHigh = 0;
  private readonly troubadour: Folk;
  private luteT = -1;
  private readonly falconer: Folk;
  private readonly falcon: THREE.Group;
  private falconT = -1;
  private readonly kids: Folk[] = [];
  private kidBow = 0;
  private readonly chickens: Chicken[] = [];
  private readonly paddock: Horse[] = [];
  private neighAt = -99;
  private readonly lastP = new THREE.Vector3();
  private readonly crowdBase = new Map<THREE.Object3D, number>();
  private readonly people: Folk[] = [];

  constructor(
    scene: THREE.Scene,
    private readonly world: MedievalWorld,
    private readonly ctx: GameCtx,
    hooks: MachineHooks,
  ) {
    scene.add(this.root);
    const obstacles = world.obstacles;
    // a treasure counted but missing from her bag goes back into it (after the start)
    setTimeout(() => {
      for (const a of MED_ARTEFACTS) {
        if (this.hasArt(a) && ctx.bagCount(`art-${a}`) === 0) {
          ctx.give(`art-${a}`);
          ctx.stowCarried();
        }
      }
    }, 0);
    this.machine = new EraMachine(scene, obstacles, ctx, {
      at: MED_MACHINE,
      prefix: 'med',
      arts: MED_ARTEFACTS.map((id) => ({ id, name: ART_NAME[id] })),
      coinWord: 'moedas',
      ...hooks,
    });
    this.things.push(...this.machine.things);
    this.joustSeat = new JoustSeat(this);

    // --- the lists: her horse, the Cavaleiro Azul, the herald, the king and queen
    this.herHorse = horseModel(0xf4f1ea, 0xe9dcc0, clothTex(true));
    this.foeHorse = horseModel(0x6b4226, 0x2b1a10, clothTex(false));
    this.foe = medFolk({ skin: 0xe8b894, hair: 0x5c3a1a, tunic: 0x1f4fa8, legs: 0x9aa3ad, belt: 0xd4a83a, scale: 0.72 });
    this.herLance = lanceModel(0xc0392b);
    this.foeLance = lanceModel(0x1f4fa8);
    this.foeShield = heaterShield(lionTex(), 0.62);
    this.foeGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: world.glow, color: 0xffd34d, transparent: true, depthWrite: false, opacity: 0 }));
    this.herald = medFolk({ skin: 0xf0c8a8, hair: 0x8a5a2b, tunic: 0xc0392b, legs: 0xf2c94c, belt: 0xf2c94c, hat: 0x1f4fa8 });
    this.king = medFolk({ skin: 0xe8c2a4, hair: 0x8a6a4a, tunic: 0x7a1f3d, belt: 0xd4a83a, beard: 0x8a6a4a, scale: 0.85 });
    this.queen = medFolk({ skin: 0xf2d3b8, hair: 0xc9a050, tunic: 0x2f5fa8, dress: true, belt: 0xd4a83a, scale: 0.85 });
    this.buildLists();

    // --- the scriptorium
    this.master = medFolk({ skin: 0xe8c2a4, hair: 0xdee2e6, tunic: 0x4a3626, dress: true, belt: 0xe9dcc0 });
    this.buildScriptorium();
    this.buildChurch();
    // --- the castle: the sword in the stone, the drawbridge, the guard, the cook
    this.buildCastle(obstacles);
    // --- the windmill
    this.miller = medFolk({ skin: 0xf0c8a8, hair: 0x5c3a1a, tunic: 0xe9e2d0, legs: 0x8a7a5a, hat: 0xc9b98a });
    this.buildMill(obstacles);
    // --- people round the village
    this.jester = medFolk({ skin: 0xf2d3b8, hair: 0x8a3b12, tunic: 0xc0392b, legs: 0xf2c94c });
    this.troubadour = medFolk({ skin: 0xe8b894, hair: 0x2b1a10, tunic: 0x2b8a3e, legs: 0x7a1f3d, hat: 0x7a1f3d });
    this.falconer = medFolk({ skin: 0xe0b08a, hair: 0x5c3a1a, tunic: 0x6b5a2e, legs: 0x4a3626, beard: 0x5c3a1a });
    this.falcon = falconModel();
    this.buildPeople(obstacles);
    this.buildStall(obstacles);
    // free food near where she arrives (erasnack.ts)
    this.snack = new EraSnack(scene, obstacles, ctx, {
      kind: 'apple-tree',
      toward: STALL,
      energyFull: hooks.energyFull,
      tell: (l) => this.tell(l),
      ate: ['Maçãs e pão! Que bom! Energia cheia!'],
      avoid: PATHS,
      heightAt: (x, z) => world.heightAt?.(x, z) ?? 0,
    });
    this.things.push(...this.snack.things);
    this.lastP.copy(ctx.player);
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
  private speaking(): boolean {
    return typeof speechSynthesis !== 'undefined' && (speechSynthesis.speaking || speechSynthesis.pending);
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
    return this.flag(`med:art:${a}`) > 0;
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
  private bow(f: Folk, seconds = 1.2): void {
    const t0 = performance.now();
    const tick = () => {
      const k = (performance.now() - t0) / (seconds * 1000);
      f.body.rotation.x = k < 1 ? -Math.sin(k * Math.PI) * 0.6 : 0;
      if (k < 1) requestAnimationFrame(tick);
    };
    tick();
  }
  /** Seated on a bench of height `seatY`, legs forward. */
  private sit(f: Folk, x: number, z: number, rotY: number, seatY = 0): void {
    f.group.position.set(x, seatY - 0.55 * f.group.scale.y, z);
    f.group.rotation.y = rotY;
    this.sitLegs(f);
    this.root.add(f.group);
  }
  private sitLegs(f: Folk, on = true): void {
    f.legL.rotation.x = f.legR.rotation.x = on ? -1.3 : 0;
    f.legL.position.z = f.legR.position.z = on ? -0.3 : 0;
    f.legL.position.y = f.legR.position.y = on ? 0.62 : 0.4;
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
  private personTap(f: Folk, lines: () => string[], r = 2.3, act?: () => void): Interactable {
    return {
      object: f.group,
      position: f.group.position.clone().setY(0),
      radius: r,
      keepClear: 1.5,
      requiresClick: true,
      interact: () => {
        this.wave(f);
        act?.();
        this.tell(lines());
        return false;
      },
    };
  }
  /** A tap target without a body (a stall, a cart): an invisible box. */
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
  private restoreArms(): void {
    this.posedArms?.forEach((a, i) => this.armRest[i] && a.rotation.copy(this.armRest[i]));
    this.posedArms = null;
    this.held?.removeFromParent();
    this.held = null;
  }
  /** Her arms (shoulder pivots) at these forward angles. */
  private poseArms(left: number, right: number): void {
    const arms = this.ctx.herArms?.() ?? [];
    if (!arms.length) return;
    if (this.posedArms && this.posedArms[0] !== arms[0]) {
      this.posedArms = null;
      this.held = null;
    }
    if (!this.posedArms) {
      this.posedArms = arms.slice();
      this.armRest = arms.map((a) => a.rotation.clone());
    }
    arms.forEach((a, i) => a.rotation.set(i === 1 ? right : left, 0, i === 0 ? -0.15 : 0.15));
  }
  private setHold(on: boolean): void {
    if (on === this.holding) return;
    this.holding = on;
    this.ctx.hold(on);
  }
  /** An artefact flies into her hands: bag + flag + fanfare + how many are left. */
  private award(a: ArtId, obj: THREE.Object3D, before: string[] = [], after?: () => void): void {
    if (this.hasArt(a)) return;
    this.ctx.setFlag(`med:art:${a}`, 1);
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
        if (this.joustSeat.active) this.ctx.stowCarried();
        [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.2, 'triangle', 0.06));
        after?.();
        const n = MED_ARTEFACTS.filter((x) => this.hasArt(x)).length;
        const left = MED_ARTEFACTS.length - n;
        this.tell([
          ...before,
          `Encontraste um tesouro: ${ART_NAME[a]}!`,
          ART_FACT[a],
          left > 0 ? `Já tens ${n === 1 ? 'um' : 'dois'}. Falta${left > 1 ? 'm' : ''} ${left === 1 ? 'um' : 'dois'}!` : 'Já tens os três tesouros! Vamos à máquina do tempo!',
        ]);
      },
    });
  }

  // ------------------------------------------------------------------ the lists
  private buildLists(): void {
    // her horse waits in the green start zone, facing +X
    this.herHorse.group.position.set(RUN_X0, 0, HER_LANE);
    this.herHorse.group.rotation.y = this.hHead;
    this.root.add(this.herHorse.group);
    this.herLance.visible = false;
    this.root.add(this.herLance);
    // the Cavaleiro Azul on his horse at the far end, facing −X
    this.foeHorse.group.position.set(RUN_X1, 0, FOE_LANE);
    this.foeHorse.group.rotation.y = this.fHead;
    this.root.add(this.foeHorse.group);
    const k = this.foe;
    // his helmet (a great helm with an eye slit) and a blue-and-white plume; a white cross on the surcoat? no: a lion
    const steel = mat(0xb8c2cc, { metalness: 0.65, roughness: 0.3 });
    const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.34, 0.6, 14), steel);
    helm.position.y = 0.02;
    k.head.add(helm);
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.33, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), steel);
    top.position.y = 0.32;
    top.scale.y = 0.45;
    k.head.add(top);
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.05), mat(0x1a1a1a));
    slit.position.set(0, 0.06, -0.32);
    k.head.add(slit);
    const plumeM = [mat(0x1f4fa8), mat(0xfbfbf7)];
    for (let i = 0; i < 4; i++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), plumeM[i % 2]);
      p.position.set(0, 0.48 + i * 0.07, 0.04 + i * 0.09);
      p.scale.set(0.8, 1, 1.4);
      k.head.add(p);
    }
    const lionShield = this.foeShield;
    lionShield.position.set(-0.12, -0.42, -0.12);
    lionShield.rotation.y = -Math.PI / 2;
    k.armL.add(lionShield);
    this.foeGlow.scale.setScalar(0.7);
    this.foeGlow.position.set(0, -0.08, 0.1);
    lionShield.add(this.foeGlow);
    k.armL.rotation.x = 0.5;
    k.armR.rotation.x = 1.2;
    this.mountFoe();
    this.foeHorse.group.add(this.foeLance);
    // the herald on his platform with a long trumpet and a banner
    const tr = new THREE.Group();
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 6), mat(0xe0b04a, { metalness: 0.6, roughness: 0.3 }));
    tube.rotation.x = Math.PI / 2;
    tube.position.z = -0.5;
    tr.add(tube);
    const bell = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.25, 10, 1, true), mat(0xe0b04a, { metalness: 0.6, roughness: 0.3, side: THREE.DoubleSide }));
    bell.rotation.x = Math.PI / 2;
    bell.position.z = -1.1;
    tr.add(bell);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.5), new THREE.MeshStandardMaterial({ map: rainbowArmsTex(), side: THREE.DoubleSide }));
    flag.position.set(0, -0.28, -0.6);
    tr.add(flag);
    tr.position.set(0, -0.6, 0);
    this.herald.armR.add(tr);
    this.herald.armR.rotation.x = 0.4;
    const hy = 0.7; // (on his platform)
    this.place(this.herald, HERALD.x, HERALD.z, MedievalPlay.face(HERALD.x, HERALD.z, HERALD.x, LISTS.z), null, 0.5, hy);
    this.things.push(this.personTap(this.herald, () => ['Sou o arauto! Anuncio os cavaleiros e toco a trombeta no torneio.', 'Queres fazer uma justa com o Cavaleiro Azul? Entra no quadrado verde!'], 2.6));
    // the king and the queen in the royal box, facing the lists
    const rot = MedievalPlay.face(ROYAL_BOX.x, ROYAL_BOX.z, ROYAL_BOX.x, LISTS.z);
    this.king.head.add(crown());
    this.queen.head.add(crown());
    this.sit(this.king, ROYAL_BOX.x - 1.0, ROYAL_BOX.z + 0.55, rot, ROYAL_SEAT_Y);
    this.sit(this.queen, ROYAL_BOX.x + 1.0, ROYAL_BOX.z + 0.55, rot, ROYAL_SEAT_Y);
    this.people.push(this.king, this.queen);

    // walk into the green start zone (or tap her horse) = she mounts
    this.things.push({
      object: this.herHorse.group,
      position: new THREE.Vector3((START_ZONE.x0 + START_ZONE.x1) / 2, 0, (START_ZONE.z0 + START_ZONE.z1) / 2),
      radius: 1.7,
      seat: this.joustSeat,
      interact: () => this.joust === 'idle' || this.joust === 'reset',
    });
    // the Cavaleiro Azul: tap = a word (from outside the fence)
    this.things.push(
      this.tapAt(RUN_X1 + 1, FOE_LANE, 1.8, [2.5, 3.6, 2.5], [RUN_X1 + 1, LISTS.z0 - 1.2], 2.4, () => {
        if (this.joustSeat.active) return;
        this.tell(['Eu sou o Cavaleiro Azul! Queres fazer uma justa comigo?', 'Monta o teu cavalo no quadrado verde, do outro lado!']);
      }),
    );
  }
  /** The Cavaleiro Azul back in his saddle with his lance. */
  private mountFoe(): void {
    const k = this.foe;
    this.foeHorse.group.add(k.group);
    k.group.position.set(0, 1.6 - 0.55 * 0.72, 0.05);
    k.group.rotation.set(0, 0, 0);
    k.body.rotation.set(0, 0, 0);
    this.sitLegs(k);
    k.legL.rotation.z = -0.35;
    k.legR.rotation.z = 0.35;
    this.foeLance.visible = true;
    this.foeFall = -1;
    this.foeWobble = 0;
  }
  joustMount(): void {
    // the horses straight to their places (if they were trotting back)
    this.dir = 1;
    this.hx = RUN_X0;
    this.fx = RUN_X1;
    this.hv = this.fv = 0;
    this.hHead = -Math.PI / 2;
    this.fHead = Math.PI / 2;
    if (this.foeFall >= 0) this.mountFoe();
    this.pass = 0;
    this.lanced = 'none';
    this.result = '';
    this.met = false;
    this.herLower = 0;
    this.herLance.visible = true;
    this.joust = 'intro';
    this.jT = 0;
    feel('play');
    neigh();
    const first = !this.flag('med:joustgo');
    this.ctx.setFlag('med:joustgo', 1);
    this.ctx.say(
      first
        ? ['Bem-vind' + this.girl('a', 'o') + ' à justa!', 'Quando o meio do escudo do Cavaleiro Azul brilhar, toca para baixares a lança.', 'Tem de ser mesmo no meio!']
        : ['Vamos a mais uma justa!'],
    );
    // a plain wooden shield on her left arm while she jousts
    const arms = this.ctx.herArms?.() ?? [];
    if (arms[0]) {
      this.herShield = heaterShield(null, 0.55, 0xe9dcc0);
      this.herShield.position.set(-0.1, -0.42, 0);
      this.herShield.rotation.y = -Math.PI / 2;
      arms[0].add(this.herShield);
    }
  }
  joustPose(): { pos: THREE.Vector3; heading: number; tilt: number } {
    const bob = this.herHorse.body.position.y;
    return { pos: new THREE.Vector3(this.hx, SEAT_Y + bob, HER_LANE), heading: this.hHead, tilt: -Math.sin(this.rock * Math.PI) * 0.18 };
  }
  private gap(): number {
    return (this.fx - this.hx) * this.dir;
  }
  joustTap(): void {
    if (this.joust !== 'charge' || this.met || this.lanced !== 'none') return;
    const g = this.gap();
    if (g > EDGE_FAR) {
      // far too early: the lance dips and comes back up (nothing used)
      this.herLower = 0.5;
      nope();
      if (this.t - this.earlyToldAt > 5) {
        this.earlyToldAt = this.t;
        this.ctx.say(['Ainda não! Espera que o escudo brilhe.']);
      }
      return;
    }
    if (g < WIN_NEAR) return;
    this.lanced = g <= WIN_FAR ? 'centre' : 'edge';
    this.lanceAt = this.t;
  }
  joustDone(): boolean {
    return this.joust === 'done' && this.flying.length === 0;
  }
  joustLeave(): void {
    this.restoreArms();
    this.herShield?.removeFromParent();
    this.herShield = null;
    this.herLance.visible = false;
    this.rock = 0;
    this.foeGlow.material.opacity = 0;
    this.joust = 'reset';
  }
  private startCharge(): void {
    this.joust = 'charge';
    this.jT = 0;
    this.pass++;
    this.lanced = 'none';
    this.met = false;
    this.tipGap = -1;
    this.winOpen = false;
    this.herLower = 0;
    fanfare(true);
  }
  private updateJoust(dt: number, paused: boolean): void {
    const her = this.herHorse;
    const foe = this.foeHorse;
    const seated = this.joustSeat.active;
    if (!paused) this.jT += dt;
    let galloping = false;
    if (!paused) {
      switch (this.joust) {
        case 'intro': {
          // wait for the herald's explanation, then count down
          if (this.jT > 1.5 && (!this.speaking() || this.jT > 9)) {
            this.joust = 'count';
            this.jT = 0;
            this.ctx.say(['Preparar… Atenção… Já!']);
            this.herald.armR.rotation.x = 1.6;
          }
          break;
        }
        case 'count': {
          const beats = [0.2, 1.0, 1.8];
          for (const [i, b] of beats.entries()) if (this.jT - dt < b && this.jT >= b) bip(i === 2);
          if (this.jT >= 2.2) {
            this.herald.armR.rotation.x = 0.4;
            this.startCharge();
          }
          break;
        }
        case 'charge': {
          galloping = true;
          const run = (x: number, v: number, sign: number) => {
            const end = sign > 0 ? RUN_X1 : RUN_X0;
            const left = Math.max(0, (end - x) * sign);
            const nv = Math.min(GALLOP, v + ACC * dt, Math.sqrt(2 * DEC * left));
            return { x: x + sign * Math.min(nv * dt, left), v: nv, left };
          }
          const b = run(this.fx, this.fv, -this.dir);
          this.fx = b.x;
          this.fv = b.v;
          // after the winning hit her horse pulls up, so she can turn round and watch him
          const braking = this.met && this.result === 'centre';
          const a = braking ? { x: this.hx + this.dir * Math.max(0, this.hv - 9 * dt) * dt, v: Math.max(0, this.hv - 9 * dt), left: 1 } : run(this.hx, this.hv, this.dir);
          this.hx = a.x;
          this.hv = a.v;
          if (braking && this.hv <= 0) {
            this.joust = 'watch';
            this.jT = 0;
            break;
          }
          const g = this.gap();
          const open = !this.met && g <= WIN_FAR && g >= WIN_NEAR && this.lanced !== 'edge';
          if (open && !this.winOpen) tlim();
          this.winOpen = open;
          const reached = this.lanced !== 'none' && g >= -0.5 && this.lanceHand.distanceTo(this.foeShieldAt) <= REACH;
          if (!this.met && (reached || g <= 0.4)) this.meet();
          if (a.left < 0.05 && b.left < 0.05) {
            this.joust = 'turn';
            this.jT = 0;
          }
          break;
        }
        case 'watch': {
          // she turns to look at the Cavaleiro Azul sitting on the sand (the camera swings behind her); his horse runs on
          const b = (() => {
            const end = -this.dir > 0 ? RUN_X1 : RUN_X0;
            const left = Math.max(0, (end - this.fx) * -this.dir);
            const nv = Math.min(GALLOP, this.fv, Math.sqrt(2 * DEC * left));
            return { x: this.fx - this.dir * Math.min(nv * dt, left), v: nv };
          })();
          this.fx = b.x;
          this.fv = b.v;
          const fp = this.foe.group.position;
          const want = Math.atan2(-(fp.x - this.hx), -(fp.z - HER_LANE));
          let diff = want - this.hHead;
          diff = Math.atan2(Math.sin(diff), Math.cos(diff));
          this.hHead += diff * Math.min(1, dt * 2.5);
          if (this.foeFall < 0 || this.foeFall > 5.3) {
            this.joust = 'home';
            this.jT = 0;
          }
          break;
        }
        case 'turn': {
          // turn round at the ends, then charge again
          const u = Math.min(1, this.jT / 1.1);
          const from = this.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
          this.hHead = from + Math.PI * u * (this.dir > 0 ? 1 : -1);
          this.fHead = -from + Math.PI * u * (this.dir > 0 ? 1 : -1);
          if (this.jT > 0.1 && this.jT - dt <= 0.1 && seated) {
            if (this.foeFall < 0) this.ctx.say(['Outra vez!']);
          }
          if (this.jT >= 1.6) {
            this.dir = -this.dir;
            this.hHead = this.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
            this.fHead = -this.hHead;
            this.joust = 'count';
            this.jT = 0.9; // (a short count: two beeps)
          }
          break;
        }
        case 'home': {
          // after winning: her horse turns and walks back to the start
          if (this.hx > RUN_X0 + 0.05) {
            this.hHead = turnTo(this.hHead, Math.PI / 2, dt * 3);
            if (Math.abs(Math.atan2(Math.sin(this.hHead - Math.PI / 2), Math.cos(this.hHead - Math.PI / 2))) < 0.2) this.hx = Math.max(RUN_X0, this.hx - dt * 3.5);
            galloping = true;
          } else {
            this.hHead = turnTo(this.hHead, -Math.PI / 2, dt * 3);
            if (this.jT > 1 && Math.abs(Math.atan2(Math.sin(this.hHead + Math.PI / 2), Math.cos(this.hHead + Math.PI / 2))) < 0.1) this.joust = 'done';
          }
          break;
        }
        case 'reset': {
          // she got off: the horses walk back to their places; the Cavaleiro Azul gets back on
          if (this.foeFall >= 0 && !this.near(this.foeHorse.group.position.x, FOE_LANE, 12)) this.mountFoe();
          const back = (x: number, home: number) => (Math.abs(home - x) < 0.05 ? home : x + Math.sign(home - x) * Math.min(Math.abs(home - x), dt * 3));
          this.hx = back(this.hx, RUN_X0);
          this.fx = back(this.fx, RUN_X1);
          const moving = this.hx !== RUN_X0 || this.fx !== RUN_X1;
          this.hHead = turnTo(this.hHead, this.hx !== RUN_X0 ? Math.PI / 2 : -Math.PI / 2, dt * 3);
          this.fHead = turnTo(this.fHead, this.fx !== RUN_X1 ? -Math.PI / 2 : Math.PI / 2, dt * 3);
          if (moving) galloping = true;
          else if (this.foeFall < 0 && Math.abs(Math.atan2(Math.sin(this.hHead + Math.PI / 2), Math.cos(this.hHead + Math.PI / 2))) < 0.05) this.joust = 'idle';
          break;
        }
        case 'done':
          break;
        default:
          break;
      }
    }
    // the horses
    her.group.position.set(this.hx, 0, HER_LANE);
    her.group.rotation.y = this.hHead;
    foe.group.position.set(this.fx, 0, FOE_LANE);
    foe.group.rotation.y = this.fHead;
    const charging = this.joust === 'charge';
    const amp = charging ? Math.min(0.75, 0.12 * this.hv) : galloping ? 0.35 : 0;
    moveLegs(her, this.t * (charging ? 13 : 7), amp);
    moveLegs(foe, this.t * (charging ? 13 : 7) + 1, charging ? Math.min(0.75, 0.12 * this.fv) : amp);
    her.tail.rotation.x = 0.3 + Math.sin(this.t * 2.2) * 0.15 + (charging ? 0.5 : 0);
    foe.tail.rotation.x = 0.3 + Math.sin(this.t * 2.0 + 1) * 0.15 + (charging ? 0.5 : 0);
    if (charging && seated && !paused) {
      this.hoofT -= dt;
      if (this.hoofT <= 0) {
        this.hoofT = 0.19;
        hoof(0.07);
        hoof(0.04);
      }
    }
    // her lance: up while riding, down (couched, across towards him) when she taps
    this.rock = Math.max(0, this.rock - dt * 2.2);
    if (seated) {
      const down = this.lanced !== 'none' && !this.met ? 1 : this.met && this.result !== 'pass' && this.t - this.lanceAt < 1.2 ? 1 : this.herLower;
      this.herLower = Math.max(0, this.herLower - dt * 1.6);
      const p = this.joustPose();
      const h = p.heading;
      const fx = -Math.sin(h);
      const fz = -Math.cos(h);
      const rx = -fz;
      const rz = fx;
      const lerp = THREE.MathUtils.lerp;
      const pitch = lerp(0.75, 0.02, down);
      const aim = lerp(0.05, 0.13, down);
      const hand = new THREE.Vector3(this.hx + rx * 0.3 + fx * 0.1, p.pos.y + 0.12, HER_LANE + rz * 0.3 + fz * 0.1);
      this.lanceHand.copy(hand);
      this.foeShield.getWorldPosition(this.foeShieldAt);
      // up: forward, a little across to her left (where he comes), raised by `pitch`
      const d = new THREE.Vector3(fx - rx * Math.tan(aim), 0, fz - rz * Math.tan(aim)).normalize();
      d.multiplyScalar(Math.cos(pitch)).setY(Math.sin(pitch));
      // down: across the tilt, straight at the middle of his shield (the edge: a bit above it), never backwards
      if (down > 0 && this.foeFall < 0.8) { // (also the first moments of his fall: the lance stays on his shield)
        const aimAt = this.foeShieldAt.clone();
        if (this.lanced === 'edge') aimAt.y += 0.3;
        const at = aimAt.sub(hand);
        const ahead = at.x * fx + at.z * fz;
        if (ahead < 0.6) at.addScaledVector(new THREE.Vector3(fx, 0, fz), 0.6 - ahead);
        d.lerp(at.normalize(), down);
      }
      this.herLance.position.copy(hand);
      this.herLance.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize());
      if (this.met && this.tipGap < 0 && down >= 1) this.tipGap = hand.clone().addScaledVector(d, 3.0).distanceTo(this.foeShieldAt);
      this.poseArms(0.6, lerp(0.9, 1.45, down));
    }
    // his lance (in his horse's frame: he faces −Z; right hand = +X, across to his left = −X)
    if (this.foeFall < 0) {
      const g = this.joust === 'charge' ? this.gap() : 99;
      const down = THREE.MathUtils.clamp((16 - g) / 6, 0, 1) * (this.met ? 0 : 1);
      const pitch = THREE.MathUtils.lerp(0.75, 0.04, down);
      const aim = THREE.MathUtils.lerp(0.05, 0.13, down);
      this.foeLance.position.set(0.3, 1.92 + this.foeHorse.body.position.y, -0.1);
      const d = new THREE.Vector3(-Math.tan(aim), 0, -1).normalize();
      d.multiplyScalar(Math.cos(pitch)).setY(Math.sin(pitch));
      if (down > 0 && this.herShield) {
        this.herShield.getWorldPosition(this.herShieldAt);
        const at = this.foeHorse.group.worldToLocal(this.herShieldAt.clone()).sub(this.foeLance.position);
        if (at.z > -0.6) at.z = -0.6; // (never backwards: he faces −Z in his horse's frame)
        d.lerp(at.normalize(), down);
      }
      this.foeLance.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize());
      this.foe.body.rotation.z = Math.sin(Math.min(1, this.foeWobble) * Math.PI * 3) * 0.25 * this.foeWobble;
      this.foeWobble = Math.max(0, this.foeWobble - dt * 0.9);
    }
    // the glow in the middle of his shield = "now!"
    const glowOn = this.joust === 'charge' && this.winOpen && this.lanced === 'none';
    const gm = this.foeGlow.material;
    gm.opacity += ((glowOn ? 1 : 0) - gm.opacity) * Math.min(1, dt * 14);
    this.foeGlow.scale.setScalar(0.6 + (glowOn ? Math.sin(this.t * 18) * 0.12 : 0));
    this.updateFall(dt, paused);
    // the crowd
    if (this.cheerT > 0) this.cheerT = Math.max(0, this.cheerT - dt);
    const k = Math.min(1, this.cheerT);
    this.world.crowd.forEach((c, i) => {
      if (!this.crowdBase.has(c)) this.crowdBase.set(c, c.position.y);
      c.position.y = this.crowdBase.get(c)! + Math.abs(Math.sin(this.t * 9 + i * 1.7)) * 0.25 * k;
    });
    // the queen stands up to give the shield
    this.queenUp = Math.max(0, this.queenUp - dt);
    const up = this.queenUp > 0;
    this.sitLegs(this.queen, !up);
    this.queen.group.position.y = up ? ROYAL_SEAT_Y - 0.55 : ROYAL_SEAT_Y - 0.55 * this.queen.group.scale.y;
    this.queen.armR.rotation.x = up ? 1.6 : 0;
    if (!this.hasArt('escudo') && this.near((START_ZONE.x0 + START_ZONE.x1) / 2, HER_LANE, 9) && !seated)
      this.once('med:listsee', ['É o torneio! O Cavaleiro Azul quer fazer uma justa.', 'Entra no quadrado verde para montares o cavalo!']);
  }
  /** The two horses meet: what happens depends on where (and if) her lance came down. */
  private meet(): void {
    this.met = true;
    this.winOpen = false;
    const mid = new THREE.Vector3(this.hx, 1.9, (HER_LANE + FOE_LANE) / 2);
    if (this.lanced === 'centre') {
      this.result = 'centre';
      crack();
      ooh();
      this.burst(mid, 16, 0xc9a06b, 3, 0.22, 7, 0.5);
      this.burst(mid, 8, 0xffe066, 2, 0.3, 2, 0.5);
      feel('play');
      // he tips off backwards
      this.foeFall = 0;
      this.foe.group.getWorldPosition(this.fallFrom);
      this.root.attach(this.foe.group);
      this.fallTo.set(this.fx + this.dir * 1.6, 0, FOE_LANE - 1.3);
      this.foeLance.visible = false;
      this.foe.legL.rotation.z = this.foe.legR.rotation.z = 0;
      setTimeout(() => cheer(), 500);
      this.cheerT = 3.5;
      if (!this.won) {
        this.won = true;
      }
    } else if (this.lanced === 'edge') {
      this.result = 'edge';
      tok();
      this.foeWobble = 1;
      this.rock = 1;
      this.ctx.say(['Na ponta do escudo! Tem de ser mesmo no meio!']);
    } else {
      this.result = 'pass';
      tok();
      this.rock = 1;
      if (this.t - this.missToldAt > 9) {
        this.missToldAt = this.t;
        this.ctx.say(['Toca quando o meio do escudo brilhar!']);
      }
    }
  }
  private updateFall(dt: number, paused: boolean): void {
    if (this.foeFall < 0 || paused) return;
    const k = this.foe;
    this.foeFall += dt;
    const f = this.foeFall;
    if (f < 0.9) {
      // off the back of his horse, an arc down onto the sand
      const u = f / 0.9;
      k.group.position.lerpVectors(this.fallFrom, this.fallTo, u);
      k.group.position.y = THREE.MathUtils.lerp(this.fallFrom.y, -0.55 * 0.72 + 0.05, u) + Math.sin(u * Math.PI) * 0.6;
      k.group.rotation.x = Math.sin(u * Math.PI) * 0.9;
      this.sitLegs(k, true);
      k.armL.rotation.z = -1.2 * Math.sin(u * Math.PI);
      k.armR.rotation.z = 1.2 * Math.sin(u * Math.PI);
    } else if (f < 3.0) {
      // sitting on the sand
      if (f - dt < 0.9) {
        tone(110, 0, 0.25, 'sine', 0.14);
        this.burst(k.group.position.clone().setY(0.2), 10, 0xe6d3a3, 1.5, 0.5, 2, 0.8);
        k.group.rotation.x = 0;
        k.armL.rotation.z = k.armR.rotation.z = 0;
      }
      k.group.position.y = -0.55 * 0.72 + 0.05;
      if (f - dt < 1.4 && f >= 1.4) this.tell(['Ha ha ha! Que boa pontaria! Ganhaste a justa!']);
      k.body.rotation.z = Math.sin(f * 12) * 0.05;
    } else if (f < 3.6) {
      // up on his feet, facing her
      this.sitLegs(k, false);
      k.group.position.y = 0;
      k.body.rotation.z = 0;
      k.group.rotation.y = MedievalPlay.face(k.group.position.x, k.group.position.z, this.hx, HER_LANE);
    } else if (f < 5.0) {
      k.body.rotation.x = -Math.sin(((f - 3.6) / 1.4) * Math.PI) * 0.6; // a bow to her
      if (f - dt < 3.6) {
        this.prize();
      }
    } else {
      k.body.rotation.x = 0;
    }
  }
  /** After the winning hit: trumpets, the queen gives her the escudo com brasão (first time), +3 coins. */
  private prize(): void {
    fanfare();
    this.cheerT = 3;
    if (this.hasArt('escudo')) {
      this.tell(['Muito bem! Derrubaste outra vez o Cavaleiro Azul!']);
      return;
    }
    this.queenUp = 4;
    this.wave(this.queen);
    if (!this.flag('med:joust')) {
      this.ctx.setFlag('med:joust', 1);
      this.ctx.addCoins(JOUST_REWARD);
    }
    const s = heaterShield(rainbowArmsTex(), 0.9);
    s.position.set(ROYAL_BOX.x + 1.0, ROYAL_SEAT_Y + 1.2, ROYAL_BOX.z - 0.4);
    this.root.add(s);
    this.burst(s.position.clone(), 12, 0xffe066, 1.4, 0.3);
    this.award('escudo', s, ['Derrubaste o Cavaleiro Azul!', 'A rainha dá-te um escudo com o teu brasão: um arco-íris!'], () => this.ctx.wear('back', 'era-escudo'));
  }

  // ------------------------------------------------------------------ the church (Telmo 2026-12-15: "eu quero" entrar)
  private readonly choir: Folk[] = [];
  private candlesLit = 0;
  private candleAt = -99;
  private chantAt = -99;
  private inChurch(): boolean {
    const p = this.ctx.player;
    return p.x > CHURCH.x0 && p.x < CHURCH.x1 && p.z > CHURCH.z0 && p.z < CHURCH.z1;
  }
  private buildChurch(): void {
    // three monks singing in the choir, in front of the altar, facing each other across the nave
    const cz = (CHURCH.z0 + CHURCH.z1) / 2;
    for (const [i, c] of CHOIR.entries()) {
      const m = medFolk({ skin: [0xf0c8a8, 0xe0b08a, 0xf2d3b8][i], hair: [0x8a6a4a, 0x5c3a1a, 0xdee2e6][i], tunic: 0x2a2420, dress: true, belt: 0xe9dcc0 });
      monkHood(m);
      this.place(m, c.x, c.z, MedievalPlay.face(c.x, c.z, c.x, cz), this.world.obstacles, 0.4);
      // a little open book of chant in their hands
      const book = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.24), mat(0xf3e6c4));
      book.position.set(0, 1.2, -0.32);
      book.rotation.x = -0.6;
      m.group.add(book);
      m.armL.rotation.x = m.armR.rotation.x = 1.0;
      this.choir.push(m);
      this.things.push(this.personTap(m, () => (i === 2 ? ['Cantamos todos os dias, de manhã à noite!'] : ['Isto é canto gregoriano.', 'Cantamos todos juntos, a mesma melodia, devagarinho.']), 1.8));
    }
    // the candle stand: tap / Enter beside it = she lights one more candle
    this.things.push(
      this.tapAt(CANDLES.x, CANDLES.z, 1.1, [1.8, 0.8, 0.6], [CANDLES.x, CANDLES.z - 1.1], 1.4, () => {
        if (this.t - this.candleAt < 0.4) return;
        this.candleAt = this.t;
        const fl = this.world.candleFlames;
        if (this.candlesLit >= fl.length) {
          this.onceNow('med:candles-all', ['As velas já estão todas acesas!']);
          return;
        }
        fl[this.candlesLit++].visible = true;
        tone(880 + this.candlesLit * 40, 0, 0.3, 'sine', 0.04);
        if (this.candlesLit === 1) this.tell(['Acendeste uma vela!']);
        if (this.candlesLit === fl.length) this.tell(['Acendeste as sete velas! Que bonito!']);
      }),
    );
    // the altar: a word about it
    this.things.push(this.tapAt(ALTAR.x, ALTAR.z, 0.8, [1.2, 1.6, 2.6], [ALTAR.x + 1.6, ALTAR.z], 1.6, () => {
      this.tell(['Este é o altar da igreja.', 'Nas igrejas da Idade Média, as janelas coloridas contavam histórias com luz.']);
    }));
  }
  /** Gregorian chant: one slow line, all together (unison), low voices — a short phrase in the D mode. */
  private chant(): void {
    const ac = audioContext();
    if (!ac) return;
    const D = 146.83;
    const steps = [0, 2, 3, 5, 3, 2, 3, 2, 0, -2, 0, 0];
    const lens = [0.9, 0.6, 0.6, 1.2, 0.6, 0.6, 0.9, 0.6, 1.2, 0.6, 0.9, 1.8];
    const ratio = (n: number) => Math.pow(2, n / 12);
    const scale = [0, 2, 3, 5, 7, 9, 10]; // dorian
    let t = 0;
    steps.forEach((st, i) => {
      const deg = ((st % 7) + 7) % 7;
      const oct = Math.floor(st / 7);
      const f = D * ratio(scale[deg] + oct * 12);
      tone(f, t, lens[i] * 1.05, 'triangle', 0.035);
      tone(f / 2, t, lens[i] * 1.05, 'sine', 0.03);
      t += lens[i];
    });
  }
  private updateChurch(_dt: number, paused: boolean): void {
    const inside = this.inChurch();
    for (const r of this.world.churchRoof) r.visible = !inside;
    // the monks sway a little as they sing; the chant only inside (and loud enough just by the door)
    const near = this.near((CHURCH.x0 + CHURCH.x1) / 2, (CHURCH.z0 + CHURCH.z1) / 2, 14);
    this.choir.forEach((m, i) => {
      m.group.rotation.z = near ? Math.sin(this.t * 1.1 + i) * 0.03 : 0;
      m.head.rotation.x = near ? -0.12 + Math.sin(this.t * 0.9 + i * 2) * 0.05 : 0;
    });
    if (!paused && inside && this.t - this.chantAt > 13) {
      this.chantAt = this.t;
      this.chant();
    }
    for (const [i, f] of this.world.candleFlames.entries()) if (f.visible) f.scale.set(1, 0.85 + Math.sin(this.t * 13 + i * 2.1) * 0.15, 1);
    if (inside) this.once('med:church', ['Que igreja tão bonita!', 'As janelas coloridas chamam-se vitrais.', 'Os monges estão a cantar. Chama-se canto gregoriano.']);
  }

  // ------------------------------------------------------------------ the scriptorium
  private inScriptorium(): boolean {
    const p = this.ctx.player;
    return p.x > SCRIPTORIUM.x0 && p.x < SCRIPTORIUM.x1 && p.z > SCRIPTORIUM.z0 && p.z < SCRIPTORIUM.z1;
  }
  private buildScriptorium(): void {
    // four monks copying at their desks (facing −X), a quill in the right hand
    for (const [i, d] of DESKS.entries()) {
      const m = medFolk({ skin: [0xe8c2a4, 0xf0c8a8, 0xd9a07a, 0xf2d3b8][i], hair: [0x5c3a1a, 0x8a6a4a, 0x2b1a10, 0xb5651d][i], tunic: 0x5c4030, dress: true, belt: 0xe9dcc0 });
      monkHood(m);
      this.sit(m, d.x + 0.9, d.z, Math.PI / 2, 0.54);
      this.world.obstacles.push(box(d.x + 0.95, d.z, 0.35));
      const quill = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.35, 5), mat(0xfbfbf7));
      quill.position.set(0, -0.62, -0.1);
      quill.rotation.x = 0.5;
      m.armR.add(quill);
      this.monks.push(m);
      this.things.push(this.personTap(m, () => (i % 2 ? ['Estou a copiar um livro, letra a letra. Demora muitos meses!'] : ['Chiu! Aqui escreve-se com muito cuidado.', 'Uma letra torta e é preciso começar a página outra vez!']), 2.0));
    }
    // the big letter: tap / Enter beside it = she paints it in gold
    this.drawLetter(this.flag('med:letra') ? 1 : 0);
    this.things.push(
      this.tapAt(LETTER_DESK.x, LETTER_DESK.z + 0.2, 1.35, [1.6, 1.6, 0.4], [LETTER_DESK.x, LETTER_DESK.z - 1.25], 1.5, () => {
        if (this.letterP >= 0) return;
        this.letterP = 0;
        this.setHold(true);
        this.drawLetter(0);
        this.tell([this.flag('med:letra') ? 'Mais uma letra dourada!' : 'Pinta a letra com ouro, devagarinho!']);
      }),
    );
    // the master monk by the big letter
    monkHood(this.master);
    const mx = LETTER_DESK.x - 2.3;
    const mz = LETTER_DESK.z - 0.9;
    this.place(this.master, mx, mz, MedievalPlay.face(mx, mz, LETTER_DESK.x, LETTER_DESK.z - 1.3), this.world.obstacles, 0.4);
    this.things.push(this.personTap(this.master, () => ['Sou o mestre dos copistas.', 'Queres pintar uma letra grande com ouro? Toca na letra!'], 1.6));
    // the parchment on the lectern: walk up to it = it is hers
    const parch = this.world.parchment;
    if (this.hasArt('pergaminho')) parch.visible = false;
    else {
      this.parchGlint = glints(0.45, 0.2);
      parch.add(this.parchGlint);
    }
    this.things.push({
      object: parch,
      position: new THREE.Vector3(LECTERN.x + 1.0, 0, LECTERN.z),
      radius: 1.5,
      interact: () => {
        if (this.hasArt('pergaminho')) return false;
        this.parchGlint?.removeFromParent();
        this.parchGlint = null;
        this.wave(this.master);
        this.award('pergaminho', parch, ['O mestre dos copistas dá-te um pergaminho iluminado!']);
        return false;
      },
    });
    addNoSpawnZone({ minX: SCRIPTORIUM.x0, maxX: SCRIPTORIUM.x1 + 1, minZ: SCRIPTORIUM.z0, maxZ: SCRIPTORIUM.z1 });
  }
  /** The big illuminated letter (medieval.ts drawLetter): gold and colours painted in as `p` goes 0 → 1. */
  private drawLetter(p: number): void {
    drawLetter(this.world.letterCanvas.getContext('2d')!, p);
    this.world.letterTex.needsUpdate = true;
  }
  private updateScriptorium(dt: number, paused: boolean): void {
    const inside = this.inScriptorium();
    for (const r of this.world.scriptRoof) r.visible = !inside;
    this.monks.forEach((m, i) => {
      m.armR.rotation.x = 1.0 + Math.sin(this.t * 5 + i * 1.3) * 0.08;
      m.armR.rotation.z = Math.sin(this.t * 2.3 + i) * 0.1;
      m.head.rotation.x = 0.25;
    });
    if (this.parchGlint) spinGlints(this.parchGlint, this.t);
    if (inside) {
      if (!this.hasArt('pergaminho')) this.once('med:scriptsee', ['É o scriptorium! Aqui os monges copiam livros à mão.', 'Olha, no púlpito ao fundo: um pergaminho a brilhar!']);
      else this.onceNow('med:scriptsee2', ['Os monges copiam os livros à mão, letra a letra.']);
    }
    // painting the big letter
    if (this.letterP >= 0 && !paused) {
      this.letterP = Math.min(1, this.letterP + dt / 6);
      this.drawLetter(this.letterP);
      this.poseArms(0.3, 1.2 + Math.sin(this.t * 9) * 0.25);
      if (Math.random() < dt * 4) this.burst(new THREE.Vector3(LETTER_DESK.x, 1.4, LETTER_DESK.z - 0.1), 1, 0xffe066, 0.6, 0.12, 0.5, 0.4);
      if (this.letterP >= 1) {
        this.letterP = -1;
        this.restoreArms();
        this.setHold(false);
        this.bow(this.master);
        [659, 784, 988, 1319].forEach((f, i) => tone(f, i * 0.1, 0.2, 'triangle', 0.05));
        if (!this.flag('med:letra')) {
          this.ctx.setFlag('med:letra', 1);
          this.ctx.addCoins(LETTER_REWARD);
          this.tell(['Que letra tão bonita!', 'Nos livros antigos, a primeira letra de cada página era grande e pintada com ouro. Chama-se letra iluminada!']);
        } else this.tell(['Que letra tão bonita!']);
      }
    }
  }

  // ------------------------------------------------------------------ the castle
  private inCastle(): boolean {
    const p = this.ctx.player;
    return p.x > CASTLE.x0 && p.x < CASTLE.x1 && p.z > CASTLE.z0 && p.z < CASTLE.z1;
  }
  private buildCastle(obstacles: Obstacle[]): void {
    // the sword in the stone
    const sword = this.world.sword;
    this.swordY0 = sword.position.y;
    if (this.hasArt('espada')) sword.visible = false;
    else {
      this.swordGlint = glints(0.5, 0.6);
      sword.add(this.swordGlint);
    }
    this.things.push({
      object: sword,
      position: new THREE.Vector3(SWORD_STONE.x, 0, SWORD_STONE.z + 1.7),
      radius: 1.5,
      interact: () => this.pullSword(),
    });
    // the click twin: tap the sword / Enter beside the stone = one more pull (walking up only gives the first)
    this.things.push({
      object: sword,
      position: new THREE.Vector3(SWORD_STONE.x, 0, SWORD_STONE.z + 1.7),
      radius: 2.2,
      requiresClick: true,
      interact: () => this.pullSword(),
    });
    // the guard at the gate (outside, west of the bridge)
    const guard = medFolk({ skin: 0xe8b894, hair: 0x5c3a1a, tunic: 0xc0392b, legs: 0x9aa3ad, belt: 0x3b2716, hat: 0x9aa3ad });
    this.place(guard, BRIDGE.x0 - 1.6, BRIDGE.z1 + 1.2, 0, obstacles, 0.45);
    this.people.push(guard);
    this.things.push(this.personTap(guard, () => ['Esta é a ponte levadiça do castelo!', 'Quando vinham inimigos, levantava-se a ponte e ninguém conseguia entrar. Experimenta a manivela!'], 2.4));
    // the cook in the courtyard by her cauldron
    const cook = medFolk({ skin: 0xf0c8a8, hair: 0x8a3b12, tunic: 0x8a6a4a, dress: true, coif: 0xfbfbf7, belt: 0xfbfbf7 });
    const cx = CASTLE_WELL.x + 3.2;
    const cz = CASTLE_WELL.z + 2.4;
    const pot = new THREE.Group();
    const cauldron = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.65), mat(0x2b2b2b, { metalness: 0.4, side: THREE.DoubleSide }));
    cauldron.position.y = 0.75;
    pot.add(cauldron);
    const soup = new THREE.Mesh(new THREE.CircleGeometry(0.45, 14), mat(0xc98a3a));
    soup.rotation.x = -Math.PI / 2;
    soup.position.y = 1.0;
    pot.add(soup);
    for (let k = 0; k < 3; k++) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 5), new THREE.MeshBasicMaterial({ color: k % 2 ? 0xffb02e : 0xff6a1a }));
      f.position.set(Math.cos(k * 2.1) * 0.2, 0.25, Math.sin(k * 2.1) * 0.2);
      f.name = 'flame';
      pot.add(f);
    }
    pot.position.set(cx, 0, cz);
    this.root.add(pot);
    obstacles.push(box(cx, cz, 0.7));
    this.place(cook, cx + 1.1, cz, MedievalPlay.face(cx + 1.1, cz, cx, cz), obstacles, 0.4);
    cook.armR.rotation.x = 1.1;
    this.people.push(cook);
    this.things.push(this.personTap(cook, () => ['Estou a fazer sopa para o castelo inteiro!', 'Cheira bem, não cheira?'], 2.4));
    // the windlass: tap / Enter beside it = the bridge goes up, and comes down again by itself
    this.things.push(
      this.tapAt(WINDLASS.x, WINDLASS.z, 0.8, [1.6, 1.6, 1.6], [WINDLASS.x + 1.4, WINDLASS.z + 0.6], 1.8, () => {
        if (this.bridgePhase !== 'down') return;
        if (this.onBridge()) {
          this.tell(['Primeiro sai da ponte! Senão ias lá para cima com ela.']);
          return;
        }
        this.bridgePhase = 'up';
        this.bridgeT = 0;
        chains();
        feel('play');
        if (!this.flag('med:ponte')) {
          this.ctx.setFlag('med:ponte', 1);
          this.ctx.addCoins(BRIDGE_REWARD);
          this.tell(['A ponte levadiça está a subir!', 'Quando a ponte estava levantada, o fosso cheio de água protegia o castelo.']);
        }
      }),
    );
    this.portUp = this.world.portcullis.position.y;
  }
  private onBridge(): boolean {
    const p = this.ctx.player;
    return p.x > BRIDGE.x0 - 0.6 && p.x < BRIDGE.x1 + 0.6 && p.z > BRIDGE.z0 - 1.5 && p.z < BRIDGE.z1 + 0.6;
  }
  /** One pull on the sword in the stone (walk up / tap / Enter): the narrator counts; the fifth pull frees it. */
  private pullSword(): boolean {
    if (this.hasArt('espada') || this.swordPull >= 0 || this.t - this.swordPullAt < 0.6) return false;
    this.swordPullAt = this.t;
    this.swordPulls = Math.min(SWORD_PULLS, this.swordPulls + 1);
    this.swordPull = 0;
    this.setHold(true);
    const n = this.swordPulls;
    noise(0.25, 300, 0.12);
    if (n < SWORD_PULLS) {
      tone(330 + n * 60, 0, 0.25, 'triangle', 0.05);
      const count = ['Um!', 'Dois!', 'Três!', 'Quatro!'][n - 1];
      this.ctx.say(n === 1 ? [count, 'Está muito presa! Puxa outra vez!'] : n === 4 ? [count, 'Só mais uma!'] : [count]);
    } else {
      [392, 494, 587, 784].forEach((f, i) => tone(f, i * 0.2, 0.5, 'triangle', 0.05));
      this.ctx.say(['Cinco!']);
    }
    return false;
  }
  private updateCastle(dt: number, paused: boolean): void {
    if (this.swordGlint) spinGlints(this.swordGlint, this.t);
    if (this.inCastle() && !this.hasArt('espada')) this.once('med:swordsee', ['Olha! Uma espada presa numa pedra!']);
    // pulling the sword out: each pull = a heave of HEAVE s that lifts it a fifth of the way; the fifth pull frees it
    if (this.swordPull >= 0 && !paused) {
      this.swordPull += dt;
      const s = this.world.sword;
      this.poseArms(2.6, 2.6);
      const HEAVE = 0.55;
      const k = Math.min(1, this.swordPull / HEAVE);
      const u = (this.swordPulls - 1 + k * k * (3 - 2 * k)) / SWORD_PULLS;
      s.position.y = this.swordY0 + u * (this.swordPulls >= SWORD_PULLS ? 1.1 : 0.45);
      s.position.x = SWORD_STONE.x + (Math.random() - 0.5) * 0.02 * (1 - k);
      if (Math.random() < dt * 10) this.burst(new THREE.Vector3(SWORD_STONE.x, 1.3, SWORD_STONE.z), 1, 0xffe066, 1, 0.2, 0.5, 0.5);
      if (this.swordPull >= HEAVE && this.swordPulls < SWORD_PULLS) {
        this.swordPull = -1;
        this.restoreArms();
        this.setHold(false);
      } else if (this.swordPull >= HEAVE + 0.9) {
        this.swordPull = -1;
        this.restoreArms();
        this.setHold(false);
        this.swordGlint?.removeFromParent();
        this.swordGlint = null;
        this.burst(new THREE.Vector3(SWORD_STONE.x, 1.8, SWORD_STONE.z), 16, 0xffe066, 2, 0.3);
        this.award('espada', s, ['Tiraste a espada da pedra!']);
      }
    }
    // the drawbridge
    if (!paused) {
      this.bridgeT += dt;
      if (this.bridgePhase === 'up') {
        this.bridgeLift = Math.min(1, this.bridgeLift + dt / 3);
        this.world.crank.rotation.z += dt * 4;
        if (this.bridgeLift >= 1) {
          this.bridgePhase = 'hold';
          this.bridgeT = 0;
        }
      } else if (this.bridgePhase === 'hold') {
        if (this.bridgeT > 4) {
          this.bridgePhase = 'down-go';
          chains();
        }
      } else if (this.bridgePhase === 'down-go') {
        this.bridgeLift = Math.max(0, this.bridgeLift - dt / 3);
        this.world.crank.rotation.z -= dt * 4;
        if (this.bridgeLift <= 0) {
          this.bridgePhase = 'down';
          tone(140, 0, 0.3, 'sine', 0.14);
        }
      }
    }
    this.world.bridge.rotation.x = -1.35 * this.bridgeLift;
    // (the portcullis comes down while the bridge is up)
    this.world.portcullis.position.y = this.portUp * (1 - Math.min(1, this.bridgeLift * 1.5));
    const blocked = this.bridgeLift > 0.05;
    if (blocked !== this.bridgeBlocked) {
      this.bridgeBlocked = blocked;
      const obs = this.world.obstacles;
      if (blocked) obs.push(this.bridgeObs);
      else {
        const i = obs.indexOf(this.bridgeObs);
        if (i >= 0) obs.splice(i, 1);
      }
    }
  }

  // ------------------------------------------------------------------ the mill
  private buildMill(obstacles: Obstacle[]): void {
    this.place(this.miller, MILL_DOOR.x - 2.6, MILL_DOOR.z + 0.8, MedievalPlay.face(MILL_DOOR.x - 2.6, MILL_DOOR.z + 0.8, MILL_DOOR.x, MILL_DOOR.z + 3), obstacles, 0.45);
    this.people.push(this.miller);
    this.things.push(this.personTap(this.miller, () => ['Sou o moleiro! O vento faz girar as velas do moinho, e as pedras lá dentro moem o trigo.', 'Traz-me um saco de trigo da carroça!'], 2.4));
    // the cart: tap = a sack of wheat in her hands
    this.things.push(
      this.tapAt(CART.x + 0.55, CART.z, 1.0, [4.0, 2.0, 2.0], [CART.x + 0.5, CART.z - 2.0], 2.0, () => {
        if (this.ctx.bagCount(SACK_ITEM) > 0) {
          this.tell(['Já tens um saco! Leva-o ao moinho.']);
          return;
        }
        this.ctx.give(SACK_ITEM);
        feel('play');
        tone(330, 0, 0.12, 'triangle', 0.05);
        this.tell([this.flag('med:sack1') ? 'Mais um saco de trigo!' : 'Um saco de trigo! Leva-o ao moleiro, no moinho.']);
        this.ctx.setFlag('med:sack1', 1);
      }),
    );
    // the mill door: walk up with a sack = flour
    this.things.push({
      object: this.miller.group,
      position: new THREE.Vector3(MILL_DOOR.x, 0, MILL_DOOR.z + 0.8),
      radius: 1.6,
      interact: () => {
        if (this.ctx.bagCount(SACK_ITEM) === 0) {
          if (this.t - this.millToldAt > 12) {
            this.millToldAt = this.t;
            this.tell(['Traz-me um saco de trigo da carroça! Eu faço farinha.']);
          }
          return false;
        }
        this.ctx.useUp(SACK_ITEM, 1);
        this.wave(this.miller);
        this.sailsFast = 8;
        this.burst(new THREE.Vector3(MILL_DOOR.x, 1.2, MILL_DOOR.z - 0.3), 18, 0xfbfbf7, 1.4, 0.45, 0.6, 1.2);
        const n = this.flag('med:sacks');
        this.ctx.setFlag('med:sacks', n + 1);
        if (n < SACKS_PAID) {
          this.ctx.addCoins(SACK_REWARD);
          [523, 659, 784].forEach((f, i) => tone(f, i * 0.09, 0.14, 'triangle', 0.05));
          this.tell([n === 0 ? 'Obrigado! Agora o trigo vai ser moído e fica farinha. Com a farinha faz-se pão!' : 'Obrigado! Mais farinha para o pão!']);
        } else this.tell(['Obrigado! Já temos muita farinha.']);
        return false;
      },
    });
  }
  private updateMill(dt: number): void {
    this.sailsFast = Math.max(0, this.sailsFast - dt);
    this.world.sails.rotation.z += dt * (this.sailsFast > 0 ? 2.6 : 0.5);
    if (this.ctx.bagCount(SACK_ITEM) > 0 && this.near(MILL_DOOR.x, MILL_DOOR.z, 14)) this.onceNow('med:millgo', ['O moinho é ali! Leva o saco até à porta.']);
  }

  // ------------------------------------------------------------------ the market
  private buildStall(obstacles: Obstacle[]): void {
    void obstacles; // (the stall itself is the world's: medieval.ts)
    const seller = medFolk({ skin: 0xf2d3b8, hair: 0x8a3b12, tunic: 0x8a6a9c, dress: true, coif: 0xf6f1e4 });
    this.place(seller, STALL.x, STALL.z + 1.15, 0, null);
    this.people.push(seller);
    for (const kind of ['med-pao', 'med-maca'] as const) {
      const bread = kind === 'med-pao';
      const x = STALL.x + (bread ? -0.9 : 0.9);
      this.things.push(this.tapAt(x, STALL.z, 0.9, [1.6, 1.0, 1.0], [x, STALL.z - 1.4], 1.6, () => {
        if (this.ctx.coins() < FOOD_COST) {
          nope();
          this.shakeHead(seller);
          this.tell([bread ? 'O pão custa uma moeda.' : 'Uma maçã custa uma moeda.']);
          return false;
        }
        this.ctx.addCoins(-FOOD_COST);
        feel('shop');
        this.wave(seller);
        [659, 784].forEach((f, i) => tone(f, i * 0.09, 0.12, 'triangle', 0.05));
        this.ctx.give(kind);
        this.tell([bread ? 'Pão acabado de cozer! Toca nele para comeres.' : 'Uma maçã vermelhinha! Toca nela para comeres.']);
        return true;
      }));
    }
    this.things.push(this.personTap(seller, () => ['Pão e maçãs! Cada um custa uma moeda.'], 2.8));
  }

  // ------------------------------------------------------------------ people round the village
  private buildPeople(obstacles: Obstacle[]): void {
    // the jester juggling three balls
    const j = this.jester;
    const hatM = [mat(0xc0392b), mat(0xf2c94c), mat(0x2f5fa8)];
    for (let k = 0; k < 3; k++) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.45, 6), hatM[k]);
      const a = (k - 1) * 0.9;
      horn.position.set(Math.sin(a) * 0.25, 0.4, 0);
      horn.rotation.z = -a * 1.1;
      j.head.add(horn);
      const bell = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), mat(0xe0b04a, { metalness: 0.6 }));
      bell.position.set(Math.sin(a) * 0.48, 0.5 - Math.abs(a) * 0.12, 0);
      j.head.add(bell);
    }
    const half = new THREE.Mesh(new THREE.CylinderGeometry(0.375, 0.475, 0.66, 14, 1, false, 0, Math.PI), mat(0xf2c94c));
    half.position.y = 0.86;
    j.body.add(half);
    this.place(j, JESTER.x, JESTER.z, MedievalPlay.face(JESTER.x, JESTER.z, STALL.x, STALL.z - 3), obstacles, 0.45);
    j.armL.rotation.x = j.armR.rotation.x = 1.2;
    const ballM = [mat(0xc0392b), mat(0x2f5fa8), mat(0x2b8a3e)];
    for (let k = 0; k < 3; k++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), ballM[k]);
      this.root.add(b);
      this.balls.push(b);
    }
    this.things.push(this.personTap(j, () => ['Ha ha! Sou o bobo da corte!', 'Faço malabarismo e conto anedotas para fazer rir o rei e a rainha.'], 2.4, () => {
      this.jestHigh = 4;
      [784, 988, 1175, 988, 1175].forEach((f, i) => tone(f, i * 0.09, 0.08, 'triangle', 0.04));
    }));
    // the troubadour with his lute by the well
    const t = this.troubadour;
    const luteG = new THREE.Group();
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xa0622a));
    bowl.rotation.x = -Math.PI / 2;
    bowl.scale.set(1, 1.3, 0.6);
    luteG.add(bowl);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.26, 14), mat(0xd9a96a));
    face.scale.y = 1.3;
    face.position.z = -0.001;
    face.rotation.y = Math.PI;
    luteG.add(face);
    const neckL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.55, 0.04), mat(0x5c3a1a));
    neckL.position.y = 0.6;
    luteG.add(neckL);
    const pegs = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.18, 0.05), mat(0x5c3a1a));
    pegs.position.set(0, 0.9, 0.06);
    pegs.rotation.x = 0.8;
    luteG.add(pegs);
    luteG.position.set(0.05, 1.15, -0.4);
    luteG.rotation.z = -1.0;
    t.body.add(luteG);
    t.armL.rotation.x = 1.1;
    t.armL.rotation.z = -0.6;
    t.armR.rotation.x = 0.9;
    this.place(t, TROUBADOUR.x, TROUBADOUR.z, MedievalPlay.face(TROUBADOUR.x, TROUBADOUR.z, WELL.x + 2, WELL.z - 4), obstacles, 0.45);
    this.things.push(this.personTap(t, () => ['Esta é uma canção de amigo!', 'Os trovadores andavam de terra em terra a cantar.'], 2.4, () => {
      this.luteT = 0;
      lute();
    }));
    // the falconer with the falcon on his glove
    const fc = this.falconer;
    const glove = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.25, 8), mat(0x8a6038));
    glove.position.y = -0.6;
    fc.armL.add(glove);
    fc.armL.rotation.x = 1.3;
    this.falcon.position.set(0, -0.72, -0.08);
    this.falcon.rotation.x = -1.3;
    fc.armL.add(this.falcon);
    this.place(fc, FALCONER.x, FALCONER.z, MedievalPlay.face(FALCONER.x, FALCONER.z, FALCONER.x + 4, FALCONER.z - 6), obstacles, 0.45);
    this.people.push(fc);
    this.things.push({
      object: fc.group,
      position: new THREE.Vector3(FALCONER.x + 1.4, 0, FALCONER.z - 1.4),
      radius: 2.6,
      keepClear: 1.5,
      interact: () => {
        if (this.falconT >= 0) return false;
        this.falconT = 0;
        this.root.attach(this.falcon);
        this.falcon.rotation.set(0, 0, 0);
        tone(1800, 0, 0.25, 'sine', 0.03);
        tone(2100, 0.2, 0.3, 'sine', 0.03);
        this.tell(this.flag('med:falcon')
          ? ['Lá vai o falcão!']
          : ['Este é o meu falcão! Olha como voa!', 'Os falcoeiros ensinavam os falcões a voltar sempre para a luva.']);
        this.ctx.setFlag('med:falcon', 1);
        return false;
      },
    });
    // three children with wooden swords
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const x = KIDS.x + Math.cos(a) * 1.3;
      const z = KIDS.z + Math.sin(a) * 1.3;
      const kid = medFolk({ skin: [0xf2d3b8, 0xe8b894, 0xd9a07a][i], hair: [0xd9a441, 0x5c3a1a, 0x2b1a10][i], tunic: [0x2b8a3e, 0xc0392b, 0x2f5fa8][i], dress: i === 1, scale: 0.55 });
      this.place(kid, x, z, MedievalPlay.face(x, z, KIDS.x, KIDS.z), obstacles, 0.35);
      const sword = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.8), mat(0xc9a06b));
      sword.position.set(0, -0.68, -0.35);
      kid.armR.add(sword);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.05, 0.05), mat(0x8a6038));
      guard.position.set(0, -0.68, 0.02);
      kid.armR.add(guard);
      this.kids.push(kid);
      this.things.push(this.personTap(kid, () => ['Somos pequenos cavaleiros!', 'As nossas espadas são de madeira: não magoam ninguém.'], 2.2, () => (this.kidBow = 1.4)));
    }
    addNoSpawnZone({ minX: KIDS.x - 3, maxX: KIDS.x + 3, minZ: KIDS.z - 3, maxZ: KIDS.z + 3 });
    // two Templars by the round church
    for (const [i, s] of TEMPLARS.entries()) {
      const tp = medFolk({ skin: [0xe8c2a4, 0xd9a07a][i], hair: [0x5c3a1a, 0x8a6a4a][i], tunic: 0xf4f1ea, legs: 0x9aa3ad, belt: 0x3b2716, beard: [0x5c3a1a, 0x8a6a4a][i] });
      const red = mat(0xc92a2a);
      const v = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.02), red);
      v.position.set(0, 1.3, -0.4);
      tp.body.add(v);
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.02), red);
      hBar.position.set(0, 1.38, -0.4);
      tp.body.add(hBar);
      const cloak = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.5, 0.06), mat(0xfbfbf7));
      cloak.position.set(0, 1.0, 0.38);
      tp.body.add(cloak);
      const cv = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.02), red);
      cv.position.set(0, 1.35, 0.42);
      tp.body.add(cv);
      const ch = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.02), red);
      ch.position.set(0, 1.43, 0.42);
      tp.body.add(ch);
      this.place(tp, s.x, s.z, -Math.PI / 2, null, 0.45);
      this.people.push(tp);
      this.things.push(this.personTap(tp, () => ['Somos os Templários! Protegíamos os peregrinos nos caminhos.', 'Em Portugal, o nosso castelo ficava em Tomar.'], 2.4));
    }
    // chickens round the well
    for (let i = 0; i < 6; i++) {
      const hx = WELL.x + (i % 3) * 3 - 3;
      const hz = WELL.z + 4 + Math.floor(i / 3) * 3;
      const c = chickenModel(i % 2 ? 0xfbfbf7 : 0xb5651d);
      c.g.position.set(hx, 0, hz);
      this.root.add(c.g);
      this.chickens.push({ ...c, hx, hz, tx: hx, tz: hz, flee: 0, peck: Math.random() * 3 });
    }
    // two horses in the paddock
    for (let i = 0; i < 2; i++) {
      const h = horseModel(i ? 0x8a5a3a : 0x9a9a94, i ? 0x2b1a10 : 0xdee2e6, null);
      h.group.position.set(PADDOCK.x0 + 3 + i * 4, 0, PADDOCK.z0 + 3 + i * 2);
      h.group.rotation.y = i ? 2.2 : -0.8;
      this.root.add(h.group);
      this.paddock.push(h);
    }
  }
  private updatePeople(dt: number, paused: boolean): void {
    // the juggler: three balls in a cascade
    this.jestHigh = Math.max(0, this.jestHigh - dt);
    const jg = this.jester.group;
    const hh = this.jestHigh > 0 ? 1.6 : 0.8;
    this.balls.forEach((b, k) => {
      const ph = (this.t * 1.6 + k / 3) % 1;
      const side = Math.floor(this.t * 1.6 + k / 3) % 2 ? 1 : -1;
      const lx = side * (0.35 - ph * 0.7);
      const y = 1.55 + Math.sin(ph * Math.PI) * hh;
      const fwd = -0.6;
      const c = Math.cos(jg.rotation.y);
      const s = Math.sin(jg.rotation.y);
      b.position.set(jg.position.x + lx * c + fwd * s, y, jg.position.z - lx * s + fwd * c);
    });
    this.jester.armL.rotation.x = 1.2 + Math.sin(this.t * 10) * 0.15;
    this.jester.armR.rotation.x = 1.2 + Math.cos(this.t * 10) * 0.15;
    // the troubadour strums while his tune plays
    if (this.luteT >= 0) {
      this.luteT += dt;
      this.troubadour.armR.rotation.x = 0.9 + Math.sin(this.t * 14) * 0.12;
      this.troubadour.head.rotation.z = Math.sin(this.t * 3) * 0.1;
      if (this.luteT > 4.5) this.luteT = -1;
    }
    // the falcon's flight: up, one big circle, back to the glove
    if (this.falconT >= 0 && !paused) {
      this.falconT += dt;
      const f = this.falconT;
      const cx = FALCONER.x;
      const cz = FALCONER.z;
      const R = 9;
      const glove = new THREE.Vector3();
      this.falconer.armL.localToWorld(glove.set(0, -0.72, -0.08));
      const ring = (a: number) => new THREE.Vector3(cx + Math.cos(a) * R, 7 + Math.sin(a * 2) * 1, cz + Math.sin(a) * R);
      const w = this.falcon.getObjectByName('wings');
      if (w) w.rotation.z = Math.sin(this.t * 16) * 0.6;
      if (f < 1.2) {
        this.falcon.position.lerpVectors(glove, ring(0), f / 1.2);
      } else if (f < 6.2) {
        const a = ((f - 1.2) / 5) * Math.PI * 2;
        const p = ring(a);
        const n = ring(a + 0.1);
        this.falcon.position.copy(p);
        this.falcon.rotation.set(0, Math.atan2(-(n.x - p.x), -(n.z - p.z)), 0.35);
        if (Math.random() < dt * 0.4) tone(2000, 0, 0.3, 'sine', 0.02);
      } else if (f < 7.4) {
        this.falcon.position.lerpVectors(ring(0), glove, (f - 6.2) / 1.2);
      } else {
        this.falconT = -1;
        if (w) w.rotation.z = 0;
        this.falconer.armL.attach(this.falcon);
        this.falcon.position.set(0, -0.72, -0.08);
        this.falcon.rotation.set(-1.3, 0, 0);
      }
    }
    // the children with wooden swords: tap-tap, or a bow
    this.kidBow = Math.max(0, this.kidBow - dt);
    this.kids.forEach((k, i) => {
      const ph = this.t * 3.2 + i * 2.1;
      if (this.kidBow > 0) {
        k.body.rotation.x = -Math.sin((1 - this.kidBow / 1.4) * Math.PI) * 0.6;
        k.armR.rotation.x = 0.3;
      } else {
        k.body.rotation.x = 0;
        k.armR.rotation.x = 1.5 + Math.sin(ph) * 0.8;
        k.group.position.y = Math.abs(Math.sin(ph)) * 0.08;
      }
    });
    this.people.forEach((s, i) => (s.head.rotation.y = Math.sin(this.t * 0.6 + i) * 0.3));
    // the chickens: peck about, flap away when she runs past
    const p = this.ctx.player;
    const speed = dt > 0 ? Math.hypot(p.x - this.lastP.x, p.z - this.lastP.z) / dt : 0;
    this.lastP.copy(p);
    if (!paused)
      for (const c of this.chickens) {
        const g = c.g;
        const dx = g.position.x - p.x;
        const dz = g.position.z - p.z;
        const d = Math.hypot(dx, dz);
        if (d < 2.6 && speed > 2 && c.flee <= 0) {
          c.flee = 1.3;
          c.tx = g.position.x + (dx / (d || 1)) * 4;
          c.tz = g.position.z + (dz / (d || 1)) * 4;
          if (Math.hypot(c.tx - c.hx, c.tz - c.hz) > 9) {
            c.tx = c.hx;
            c.tz = c.hz;
          }
          cluck();
        }
        c.flee = Math.max(0, c.flee - dt);
        c.peck -= dt;
        const tx = c.tx - g.position.x;
        const tz = c.tz - g.position.z;
        const td = Math.hypot(tx, tz);
        if (td > 0.15) {
          const v = c.flee > 0 ? 3.2 : 0.7;
          const nx = g.position.x + (tx / td) * v * dt;
          const nz = g.position.z + (tz / td) * v * dt;
          if (this.free(nx, nz)) {
            g.position.x = nx;
            g.position.z = nz;
          } else {
            c.tx = c.hx;
            c.tz = c.hz;
          }
          g.rotation.y = Math.atan2(-tx, -tz);
          c.head.rotation.x = 0;
        } else if (c.peck <= 0) {
          c.peck = 2 + Math.random() * 3;
          const a = Math.random() * Math.PI * 2;
          const r = Math.random() * 3.5;
          c.tx = c.hx + Math.cos(a) * r;
          c.tz = c.hz + Math.sin(a) * r;
        } else c.head.rotation.x = Math.max(0, Math.sin(this.t * 7 + c.hx)) * 0.9;
        const flap = c.flee > 0 ? Math.sin(this.t * 30) * 0.8 : 0;
        c.wings[0].rotation.z = flap;
        c.wings[1].rotation.z = -flap;
        g.position.y = c.flee > 0 ? Math.abs(Math.sin(this.t * 15)) * 0.15 : 0;
      }
    // the paddock horses: graze, swish their tails, one neighs when she comes up
    this.paddock.forEach((h, i) => {
      h.neck.rotation.x = 0.55 + Math.sin(this.t * 0.7 + i * 2) * 0.25;
      h.tail.rotation.x = 0.2 + Math.sin(this.t * 2.6 + i) * 0.2;
      h.tail.rotation.z = Math.sin(this.t * 1.9 + i) * 0.3;
    });
    const pcx = (PADDOCK.x0 + PADDOCK.x1) / 2;
    const pcz = (PADDOCK.z0 + PADDOCK.z1) / 2;
    if (this.near(pcx, pcz, 8) && this.t - this.neighAt > 20) {
      this.neighAt = this.t;
      neigh();
      this.paddock[0].neck.rotation.x = -0.3;
    }
    // her near the Templars' round church, the first time
    if (this.near(TEMPLARS[0].x, (TEMPLARS[0].z + TEMPLARS[1].z) / 2, 7)) this.once('med:templarsee', ['Olha, dois cavaleiros de capa branca com uma cruz vermelha! São os Templários.']);
  }
  /** Is this spot free of obstacles (chickens)? */
  private free(x: number, z: number): boolean {
    if (Math.abs(x) > MED_HALF - 2 || Math.abs(z) > MED_HALF - 2) return false;
    for (const o of this.world.obstacles) if (x > o.minX - 0.2 && x < o.maxX + 0.2 && z > o.minZ - 0.2 && z < o.maxZ + 0.2) return false;
    return true;
  }

  /** The guide keeps quiet (no questions, no hints) while she jousts, paints the letter or pulls out the sword. */
  busy(): boolean {
    return this.joustSeat.active || this.letterP >= 0 || this.swordPull >= 0 || (this.swordPulls > 0 && !this.hasArt('espada') && this.near(SWORD_STONE.x, SWORD_STONE.z, 6));
  }
  /** On her horse between passes she may sit still a while: main.ts holds off the idle pause. */
  watching(): boolean {
    return this.joustSeat.active || this.inChurch(); // (standing still to listen to the monks is the point there)
  }
  /** Inside the scriptorium the camera stays under its ceiling (main.ts). */
  cameraBox(): { minX: number; maxX: number; minZ: number; maxZ: number; maxY: number } | null {
    // in the castle courtyard: the camera stays inside the walls (it got stuck in the gatehouse after the sword —
    // Telmo 2026-12-15)
    const C = CASTLE;
    if (this.inCastle() && this.ctx.player.z < C.z1 - C.t - 0.3) {
      return { minX: C.x0 + C.t + 0.5, maxX: C.x1 - C.t - 0.5, minZ: C.z0 + C.t + 0.5, maxZ: C.z1 - C.t - 0.5, maxY: C.h - 0.5 };
    }
    if (this.inChurch()) {
      const H = CHURCH;
      return { minX: H.x0 + CHURCH_T + 0.4, maxX: H.x1 - CHURCH_T - 0.4, minZ: H.z0 + CHURCH_T + 0.4, maxZ: H.z1 - CHURCH_T - 0.4, maxY: H.h - 0.4 };
    }
    if (!this.inScriptorium()) return null;
    const S = SCRIPTORIUM;
    return { minX: S.x0 + S.t + 0.4, maxX: S.x1 - S.t - 0.4, minZ: S.z0 + S.t + 0.4, maxZ: S.z1 - S.t - 0.4, maxY: S.h - 0.3 };
  }

  // ------------------------------------------------------------------ Leonor's hints (eraguide asks)
  hint(): string | null {
    const where: Record<ArtId, string> = {
      escudo: 'No torneio, o Cavaleiro Azul quer fazer uma justa! Entra no quadrado verde para montares o cavalo.',
      pergaminho: 'No mosteiro, os monges copiam livros à mão. Há um pergaminho a brilhar lá dentro!',
      espada: 'Dentro do castelo há uma espada presa numa pedra! Atravessa a ponte levadiça.',
    };
    const missing = MED_ARTEFACTS.filter((a) => !this.hasArt(a));
    if (missing.length && !this.ready() && Math.random() < 0.7) return where[missing[Math.floor(Math.random() * missing.length)]];
    if (this.ready()) return 'Já tens tudo! Vamos à máquina do tempo!';
    const opts = ['Há pão e maçãs na banca do mercado. Cada um custa uma moeda.', 'O moleiro precisa de sacos de trigo! Estão na carroça.', 'O bobo da corte faz malabarismo. Vai vê-lo!', 'O trovador toca alaúde ao pé do poço.', 'O falcoeiro tem um falcão. Vai ter com ele!'];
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

    if (this.born > 2.5) this.once('med:arrived', ['Há cerca de setecentos anos!', 'Na Idade Média havia castelos de pedra, cavaleiros, reis e rainhas.']);
    if (this.born > 4) this.once('med:goal', ['Aqui a máquina do tempo também precisa de cem moedas e de três tesouros:', 'um escudo com brasão, um pergaminho iluminado e uma espada.']);

    this.world.flags.forEach((f, i) => {
      f.rotation.y = Math.sin(this.t * 2.2 + i * 0.9) * 0.25;
    });
    // (her own scripted moments hold() the game, which main reports as paused: they keep running here)
    const frozen = paused && !this.holding;
    this.updateJoust(dt, frozen);
    this.updateScriptorium(dt, frozen);
    this.updateChurch(dt, frozen);
    this.updateCastle(dt, frozen);
    this.updateMill(dt);
    this.updatePeople(dt, frozen);
    // the cook's fire flickers
    const cookPot = this.root.getObjectsByProperty('name', 'flame');
    cookPot.forEach((f, i) => f.scale.set(1, 0.8 + Math.abs(Math.sin(this.t * 7 + i * 1.7)) * 0.5, 1));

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
    return MED_ARTEFACTS.map((a) => ({ icon: ART_ICON[a], have: this.hasArt(a) }));
  }

  debug(): Record<string, unknown> {
    return {
      snack: this.snack.debug(),
      ...this.machine.debug(),
      joust: {
        state: this.joust,
        seated: this.joustSeat.active,
        pass: this.pass,
        dir: this.dir,
        hx: +this.hx.toFixed(1),
        fx: +this.fx.toFixed(1),
        gap: +this.gap().toFixed(1),
        window: this.winOpen,
        lanced: this.lanced,
        result: this.result,
        foeFall: +this.foeFall.toFixed(2),
        won: this.won,
      },
      letter: { p: +this.letterP.toFixed(2), done: this.flag('med:letra') },
      tipGap: +this.tipGap.toFixed(2),
      sword: +this.swordPull.toFixed(2),
      swordPulls: this.swordPulls,
      holding: this.holding,
      t: +this.t.toFixed(1),
      bridge: { phase: this.bridgePhase, lift: +this.bridgeLift.toFixed(2) },
      sacks: this.flag('med:sacks'),
      sackInBag: this.ctx.bagCount(SACK_ITEM),
      falcon: +this.falconT.toFixed(1),
      inScriptorium: this.inScriptorium(),
      inChurch: this.inChurch(),
      candles: this.candlesLit,
      inCastle: this.inCastle(),
      busy: this.busy(),
      gate: GATE.x1,
    };
  }

  dispose(): void {
    this.restoreArms();
    this.herShield?.removeFromParent();
    this.setHold(false);
    const i = this.world.obstacles.indexOf(this.bridgeObs);
    if (i >= 0) this.world.obstacles.splice(i, 1);
    this.machine.dispose();
    this.snack.dispose();
    this.root.removeFromParent();
    this.puff.dispose();
  }
}

/** Turn an angle towards a target the short way round (exponential ease). */
function turnTo(a: number, to: number, k: number): number {
  const d = Math.atan2(Math.sin(to - a), Math.cos(to - a));
  return a + d * Math.min(1, k);
}
/** A monk's hood (down on the back) and the tonsure (the shaved crown). */
function monkHood(f: Folk): void {
  const hood = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x4a3626));
  hood.position.set(0, -0.32, 0.28);
  hood.rotation.x = 1.9;
  f.head.add(hood);
  const tonsure = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 12), mat(0xe8c2a4));
  tonsure.position.y = 0.31;
  f.head.add(tonsure);
}
function falconModel(): THREE.Group {
  const g = new THREE.Group();
  const brown = mat(0x6b4a2e);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), brown);
  body.scale.set(0.8, 0.8, 1.6);
  g.add(body);
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), mat(0xe9dcc0));
  chest.position.set(0, -0.03, -0.1);
  g.add(chest);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), brown);
  head.position.set(0, 0.06, -0.2);
  g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.06, 5), mat(0xf2c94c));
  beak.rotation.x = -Math.PI / 2;
  beak.position.set(0, 0.04, -0.29);
  g.add(beak);
  const wings = new THREE.Group();
  wings.name = 'wings';
  for (const s of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.02, 0.16), brown);
    w.position.set(s * 0.22, 0.02, 0);
    w.rotation.z = s * 0.1;
    wings.add(w);
  }
  g.add(wings);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.18), brown);
  tail.position.set(0, 0, 0.24);
  g.add(tail);
  g.scale.setScalar(1.4);
  return g;
}
function chickenModel(color: number): { g: THREE.Group; head: THREE.Object3D; wings: THREE.Object3D[] } {
  const g = new THREE.Group();
  const m = mat(color);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), m);
  body.scale.set(0.85, 0.85, 1.15);
  body.position.y = 0.32;
  g.add(body);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.22, 6), m);
  tail.position.set(0, 0.45, 0.2);
  tail.rotation.x = -0.7;
  g.add(tail);
  const head = new THREE.Group();
  head.position.set(0, 0.5, -0.17);
  g.add(head);
  const hd = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), m);
  head.add(hd);
  const comb = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 0.1), mat(0xd6332a));
  comb.position.set(0, 0.09, 0);
  head.add(comb);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.07, 4), mat(0xf2a33a));
  beak.rotation.x = -Math.PI / 2;
  beak.position.set(0, -0.01, -0.1);
  head.add(beak);
  const wings: THREE.Object3D[] = [];
  for (const s of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 0.24), m);
    w.position.set(s * 0.17, 0.34, 0);
    g.add(w);
    wings.push(w);
  }
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 4), mat(0xf2a33a));
    leg.position.set(s * 0.06, 0.09, 0);
    g.add(leg);
  }
  return { g, head, wings };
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
