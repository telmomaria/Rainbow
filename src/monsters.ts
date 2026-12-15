import * as THREE from 'three';
import { raptor } from './dino-models';
import { isFree, randomFreeSpot } from './spawn';
import type { Obstacle } from './world';

const RADIUS = 0.6;
const HIT_DIST = 1.15;
const SEE_DIST = 14;
const WANDER_SPEED = 1.8;
export const CHASE_SPEED = 4.6; // slower than the character (6.5) so she can always run away
const MAX_MONSTERS = 8; // before the difficulty factor (hard doubles it)

const TAUNTS = [
  'Essas moedas são minhas!',
  'Uuuh! Vou apanhar-te!',
  'Não me escapas!',
  'Dá-me uma moeda!',
  'Eh eh eh eh!',
  'Hoje estou mesmo mau!',
];
const HIT_TAUNTS = ['Ah ah! Apanhei-te!', 'Toma lá!', 'Ui, que moedinhas tão boas!'];
/** The pompous legionaries of the Roman Empire (Season 2 level 6). */
const LEGION_TAUNTS = ['Alto aí! Em nome do imperador!', 'Um, dois! Um, dois! Vou apanhar-te!', 'Essas moedas são para o imperador!', 'Ninguém foge à legião!'];
const LEGION_HITS = ['Ah ah! Imposto pago!', 'Apanhei-te! Esquerda, direita!', 'Moedas para o imperador!'];
/** The grumpy guards of the Great Wall (Season 2 level 7, China imperial). */
const GUARD_TAUNTS = ['Alto! Quem vem lá?', 'Ninguém passa sem pagar!', 'Essas moedas pagam portagem!', 'Ai, ai! Vou contar ao imperador!'];
const GUARD_HITS = ['Portagem paga!', 'Ah ah! Apanhei-te!', 'Moedas para a muralha!'];
/** The Forty Thieves of Ali Babá (Season 2 level 8, Bagdade). */
const LADRAO_TAUNTS = ['Somos quarenta ladrões! Bem… mais ou menos.', 'Essas moedas ficavam bem na nossa gruta!', 'Alto! Ninguém foge aos quarenta ladrões!', 'Abre-te, saco! Lá vou eu!'];
/** The clumsy Viking raiders (Season 2 level 9, Vikings). */
const VIKING_TAUNTS = ['Ho ho! Somos vikings saqueadores!', 'Essas moedas iam bem no meu barco!', 'Ninguém foge aos vikings! Ho ho!', 'Dá cá essas moedas brilhantes!'];
const VIKING_HITS = ['Ho ho! Mais uma moeda para o barco!', 'Apanhei-te! Ho ho ho!', 'Moedas para o tesouro viking!'];
/** The clumsy black knights (Season 2 level 10, Idade Média). */
const KNIGHT_TAUNTS = ['Alto aí! Sou o Cavaleiro Negro!', 'Essas moedas são para o meu castelo!', 'Ninguém foge ao Cavaleiro Negro!', 'Ai, esta armadura pesa tanto… mas vou apanhar-te!'];
const KNIGHT_HITS = ['Ah ah! Moedas para o meu castelo!', 'Apanhei-te! Clinc, clanc!', 'Mais uma moeda para o Cavaleiro Negro!'];
const LADRAO_HITS = ['Mais uma moeda para a gruta!', 'Ah ah! Apanhei-te!', 'Já são quarenta e uma moedas!'];

/** How many creatures roam, given the coins the character carries: few at first, more as she gets richer. */
export function monstersFor(coins: number): number {
  return Math.min(MAX_MONSTERS, 1 + Math.floor(coins / 15));
}

type State = 'wander' | 'chase' | 'retreat';

interface Monster {
  group: THREE.Group;
  body: THREE.Mesh;
  state: State;
  stateTime: number;
  wanderTo: THREE.Vector3;
  phase: number;
  /** 0..1 while appearing / disappearing */
  scale: number;
  leaving: boolean;
  /** Velociraptor (Season 2 level 1): its two legs swing as it runs. */
  legs?: THREE.Object3D[];
  jaw?: THREE.Object3D;
  /** Greek soldier (Season 2 level 5): seconds left lying flat after tripping over (0 = on his feet). */
  trip?: number;
  /** Roman legionary (Season 2 level 6): his helmet, which slips over his eyes now and then. Wall guard (level 7): his head, which nods off. */
  helm?: THREE.Object3D;
}

export interface MonsterEvents {
  /** A creature reached the character (position of the creature, for knockback direction). */
  hit: THREE.Vector3 | null;
  /** Something a creature says, if any this frame. */
  say: string | null;
  /** Velociraptors don't talk: they squeal (main.ts plays a short chirpy screech). */
  squeal: boolean;
}

const COLORS = [0x8e44ad, 0x27ae60, 0x2c3e50, 0xc0392b, 0x16a085];

export interface MonsterOpts {
  /** No creatures at all (the Moon has no martians since 2026-12-07 — Telmo). */
  none?: boolean;
  /** Keep feet on uneven ground (Moon hills). */
  heightAt?: (x: number, z: number) => number;
  /** Places they must not enter (deep craters — LUA6). */
  blocked?: (x: number, z: number) => boolean;
  /**
   * 'raptor' = velociraptors (Season 2 level 1, docs/season2.md): small, they squeal instead of talking and run away
   * when she stands still (`herStill`). Same rules otherwise (slower than her, a bump = −3 coins).
   */
  look?: 'blob' | 'raptor' | 'wolf' | 'thief' | 'robber' | 'soldier' | 'legionary' | 'guarda' | 'ladrao' | 'saqueador' | 'cavaleiro';
  /**
   * Places they are afraid of (the lit fire of the cave people, Season 2 level 2): they never step in, and while she
   * stands in one they back off instead of chasing her.
   */
  fear?: (x: number, z: number) => boolean;
}

/** Wolf (Season 2 level 2): grey, bushy tail, pointy ears — friendly cartoon, never scary. Faces −Z. */
function wolf(): { group: THREE.Group; body: THREE.Mesh; legs: THREE.Object3D[]; jaw: THREE.Object3D } {
  const group = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial({ color: [0x868e96, 0x6c757d, 0xadb5bd][Math.floor(Math.random() * 3)], roughness: 0.8, flatShading: true });
  const pale = new THREE.MeshStandardMaterial({ color: 0xe9ecef, roughness: 0.8, flatShading: true });
  const black = new THREE.MeshStandardMaterial({ color: 0x111111 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), fur);
  body.scale.set(0.85, 0.8, 1.6);
  body.position.y = 0.85;
  body.castShadow = true;
  group.add(body);
  const head = new THREE.Group();
  head.position.set(0, 0.3, -0.62);
  body.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), fur);
  skull.scale.set(1, 0.9, 1.05);
  head.add(skull);
  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 8), pale);
  snout.rotation.x = -Math.PI / 2;
  snout.position.set(0, -0.05, -0.32);
  head.add(snout);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), black);
  nose.position.set(0, -0.03, -0.5);
  head.add(nose);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.12, -0.15);
  head.add(jaw);
  const lower = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.26), pale);
  lower.position.set(0, 0, -0.14);
  jaw.add(lower);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 4), fur);
    ear.position.set(s * 0.15, 0.27, 0.02);
    head.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    eye.position.set(s * 0.12, 0.08, -0.22);
    const pup = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 4), black);
    pup.position.set(0, 0, -0.04);
    eye.add(pup);
    head.add(eye);
  }
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.7, 7), fur);
  tail.rotation.x = -Math.PI / 2 - 0.6;
  tail.position.set(0, 0.2, 0.7);
  body.add(tail);
  const legs: THREE.Object3D[] = [];
  for (const [x, z] of [[-0.18, -0.35], [0.18, 0.35], [0.18, -0.35], [-0.18, 0.35]]) {
    const hip = new THREE.Group();
    hip.position.set(x, 0.7, z);
    group.add(hip);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.65, 6), fur);
    leg.position.y = -0.33;
    hip.add(leg);
    legs.push(hip);
  }
  return { group, body, legs, jaw };
}

/**
 * Market thief (Season 2 level 3, Mesopotâmia): a cheeky man in a striped tunic and a head cloth, a sack over his
 * shoulder, a big grin — a children's-book rascal, never scary. Faces −Z. Two legs (they swing like the raptor's).
 */
function thief(robber = false): { group: THREE.Group; body: THREE.Mesh; legs: THREE.Object3D[] } {
  const group = new THREE.Group();
  const m = (c: number) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, flatShading: true });
  // (robber = tomb robber of Ancient Egypt, Season 2 level 4: dark plain tunic and head cloth, a veil over the mouth,
  // a sack with a golden glint — still a cheeky rascal, never scary)
  const tunicC = robber ? [0x5c4a3a, 0x4a4036, 0x6b5a44][Math.floor(Math.random() * 3)] : [0x9c6b30, 0x6b8e3a, 0x7a4f9c][Math.floor(Math.random() * 3)];
  const skin = m([0xc68b5e, 0xa8714a, 0xd9a77c][Math.floor(Math.random() * 3)]);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.36, 0.75, 10), m(tunicC));
  body.position.y = 0.95;
  body.castShadow = true;
  group.add(body);
  for (let i = 0; i < (robber ? 0 : 3); i++) {
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.29 + i * 0.03, 0.3 + i * 0.03, 0.06, 10), m(0xf1e3c2));
    stripe.position.y = -0.25 + i * 0.2;
    body.add(stripe);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), skin);
  head.position.y = 0.62;
  body.add(head);
  const clothC = robber ? 0x2f2a26 : 0xb03a2e;
  const cloth = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), m(clothC));
  cloth.position.y = 0.68;
  body.add(cloth);
  const knot = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.25, 5), m(clothC));
  knot.position.set(0, 0.62, 0.27);
  knot.rotation.x = 1.9;
  body.add(knot);
  const black = m(0x111111);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 4), black);
    eye.position.set(s * 0.09, 0.66, -0.21);
    body.add(eye);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.025, 0.02), black);
    brow.position.set(s * 0.09, 0.73, -0.22);
    brow.rotation.z = s * 0.35; // a sly look
    body.add(brow);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.55, 6), skin);
    arm.position.set(s * 0.33, 0.05, -0.05);
    arm.rotation.z = s * 0.3;
    body.add(arm);
  }
  const grin = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.018, 4, 10, Math.PI), black);
  grin.position.set(0, 0.57, -0.22);
  grin.rotation.z = Math.PI;
  body.add(grin);
  const beard = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.08), black);
  beard.position.set(0, 0.46, -0.17);
  body.add(beard);
  if (robber) {
    const veil = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.17, 0.06), m(clothC));
    veil.position.set(0, 0.52, -0.2);
    body.add(veil);
    const loot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), new THREE.MeshStandardMaterial({ color: 0xf2c94c, metalness: 0.6, roughness: 0.3 }));
    loot.position.set(0.18, 0.42, 0.3);
    body.add(loot);
  }
  const sack = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), m(0xc9a26b));
  sack.scale.set(1, 1.2, 0.9);
  sack.position.set(0.18, 0.2, 0.3);
  body.add(sack);
  const legs: THREE.Object3D[] = [];
  for (const x of [-0.13, 0.13]) {
    const hip = new THREE.Group();
    hip.position.set(x, 0.62, 0);
    group.add(hip);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.6, 6), skin);
    leg.position.y = -0.3;
    hip.add(leg);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.2), m(0x6b4f35));
    foot.position.set(0, -0.6, -0.04);
    hip.add(foot);
    legs.push(hip);
  }
  return { group, body, legs };
}

/**
 * Clumsy Greek soldier (Season 2 level 5, Grécia Antiga): a bronze crested helmet, a bronze breastplate over a red
 * tunic, a red cloak and a big round shield — no spear (tom infantil). He trips over now and then. Faces −Z.
 */
function soldier(): { group: THREE.Group; body: THREE.Mesh; legs: THREE.Object3D[] } {
  const group = new THREE.Group();
  const m = (c: number, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, flatShading: true, ...o });
  const bronze = m(0xc08a3e, { metalness: 0.5, roughness: 0.4 });
  const red = m(0xb03a2e);
  const skin = m([0xd9a77c, 0xc68b5e, 0xe0b48c][Math.floor(Math.random() * 3)]);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.75, 10), bronze);
  body.position.y = 0.95;
  body.castShadow = true;
  group.add(body);
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.25, 10), red);
  skirt.position.y = -0.45;
  body.add(skirt);
  const cloak = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.9, 0.05), red);
  cloak.position.set(0, -0.05, 0.33);
  cloak.rotation.x = -0.12;
  body.add(cloak);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), skin);
  head.position.y = 0.62;
  body.add(head);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.27, 12, 8, 0, Math.PI * 2, 0, Math.PI / 1.7), bronze);
  helmet.position.y = 0.64;
  body.add(helmet);
  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.55), red);
  crest.position.set(0, 0.95, 0.02);
  body.add(crest);
  const black = m(0x111111);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 4), black);
    eye.position.set(s * 0.09, 0.64, -0.21);
    body.add(eye);
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.14), bronze);
    cheek.position.set(s * 0.2, 0.55, -0.12);
    body.add(cheek);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.55, 6), skin);
    arm.position.set(s * 0.35, 0.05, -0.05);
    arm.rotation.z = s * 0.3;
    body.add(arm);
  }
  const grin = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.018, 4, 10, Math.PI), black);
  grin.position.set(0, 0.52, -0.22);
  grin.rotation.z = Math.PI;
  body.add(grin);
  // the round shield on his left arm, bronze rim, a painted owl-eye pattern
  const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 18), m(0x2f5fb3));
  shield.rotation.z = Math.PI / 2;
  shield.position.set(-0.45, 0.0, -0.08);
  body.add(shield);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.04, 5, 18), bronze);
  rim.rotation.y = Math.PI / 2;
  rim.position.set(-0.48, 0.0, -0.08);
  body.add(rim);
  const boss = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), bronze);
  boss.position.set(-0.5, 0.0, -0.08);
  body.add(boss);
  const legs: THREE.Object3D[] = [];
  for (const x of [-0.13, 0.13]) {
    const hip = new THREE.Group();
    hip.position.set(x, 0.62, 0);
    group.add(hip);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.6, 6), skin);
    leg.position.y = -0.3;
    hip.add(leg);
    const greave = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.3, 6), bronze);
    greave.position.y = -0.4;
    hip.add(greave);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.2), m(0x6b4f35));
    foot.position.set(0, -0.6, -0.04);
    hip.add(foot);
    legs.push(hip);
  }
  return { group, body, legs };
}

/**
 * Pompous Roman legionary (Season 2 level 6, Império Romano): a big bronze helmet with a red crest (a bit too big — it
 * slips over his eyes), silver bands of armour over a red tunic, a red cloak and the big curved red shield with golden
 * wings — no sword nor spear (tom infantil). He marches stiffly. Faces −Z.
 */
function legionary(): { group: THREE.Group; body: THREE.Mesh; legs: THREE.Object3D[]; helm: THREE.Object3D } {
  const group = new THREE.Group();
  const m = (c: number, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, flatShading: true, ...o });
  const steel = m(0xc9ced6, { metalness: 0.6, roughness: 0.35 });
  const bronze = m(0xc08a3e, { metalness: 0.5, roughness: 0.4 });
  const red = m(0xb02a2a);
  const skin = m([0xe0b48c, 0xc68b5e, 0xd9a77c][Math.floor(Math.random() * 3)]);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.34, 0.75, 10), red);
  body.position.y = 0.95;
  body.castShadow = true;
  group.add(body);
  for (let k = 0; k < 4; k++) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.31 + k * 0.01, 0.315 + k * 0.01, 0.09, 10), steel);
    band.position.y = 0.28 - k * 0.12;
    body.add(band);
  }
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.42, 0.25, 10), red);
  skirt.position.y = -0.45;
  body.add(skirt);
  const cloak = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.9, 0.05), red);
  cloak.position.set(0, -0.05, 0.34);
  cloak.rotation.x = -0.12;
  body.add(cloak);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), skin);
  head.position.y = 0.62;
  body.add(head);
  const black = m(0x111111);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 4), black);
    eye.position.set(s * 0.09, 0.62, -0.21);
    body.add(eye);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.55, 6), skin);
    arm.position.set(s * 0.36, 0.05, -0.05);
    arm.rotation.z = s * 0.3;
    body.add(arm);
  }
  // a stiff, proud moustache instead of a grin
  const mo = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.05), m(0x3b2a1a));
  mo.position.set(0, 0.52, -0.22);
  body.add(mo);
  // the helmet (its own group: it slips down over the eyes), cheek guards and the red crest across
  const helm = new THREE.Group();
  helm.position.y = 0.66;
  body.add(helm);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.29, 12, 8, 0, Math.PI * 2, 0, Math.PI / 1.8), bronze);
  helm.add(dome);
  const neckG = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.18), bronze);
  neckG.position.set(0, -0.02, 0.28);
  neckG.rotation.x = 0.4;
  helm.add(neckG);
  for (const s of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.14), bronze);
    cheek.position.set(s * 0.23, -0.12, -0.1);
    helm.add(cheek);
  }
  // a fan of red bristles across the helmet (a half disc, side to side)
  const crest = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.07, 14, 1, false, Math.PI / 2, Math.PI), red);
  crest.rotation.x = Math.PI / 2;
  crest.position.y = 0.2;
  helm.add(crest);
  // the big curved shield (scutum) on his left arm: red with golden wings and a boss
  const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.95, 12, 1, true, Math.PI * 0.72, Math.PI * 0.56), m(0xb02a2a, { side: THREE.DoubleSide }));
  shield.position.set(-0.3, 0.0, 0.25); // its curved face in front of his left side (front = −Z)
  body.add(shield);
  const boss = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), bronze);
  boss.position.set(-0.3, 0.0, -0.32);
  body.add(boss);
  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.02), m(0xf2c94c, { metalness: 0.5 }));
    wing.position.set(-0.3 + s * 0.13, 0.14, -0.31);
    wing.rotation.z = s * 0.5;
    body.add(wing);
  }
  const legs: THREE.Object3D[] = [];
  for (const x of [-0.13, 0.13]) {
    const hip = new THREE.Group();
    hip.position.set(x, 0.62, 0);
    group.add(hip);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.6, 6), skin);
    leg.position.y = -0.3;
    hip.add(leg);
    const sandal = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.22), m(0x6b4f35));
    sandal.position.set(0, -0.6, -0.04);
    hip.add(sandal);
    legs.push(hip);
  }
  return { group, body, legs, helm };
}

/**
 * Grumpy guard of the Great Wall (Season 2 level 7, China imperial): a red robe, a dark lamellar vest with golden
 * studs, a round black hat with a red tassel, a long droopy moustache — no weapons (tom infantil). He nods off now and
 * then ("Zzz…"). Faces −Z. `helm` = his head (it drops when he dozes).
 */
function wallGuard(): { group: THREE.Group; body: THREE.Mesh; legs: THREE.Object3D[]; helm: THREE.Object3D } {
  const group = new THREE.Group();
  const m = (c: number, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, flatShading: true, ...o });
  const red = m(0xb02a2a);
  const gold = m(0xe0b33c, { metalness: 0.5, roughness: 0.4 });
  const black = m(0x111111);
  const skin = m([0xf0c8a0, 0xe0b48c, 0xd9a77c][Math.floor(Math.random() * 3)]);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.75, 10), red);
  body.position.y = 0.95;
  body.castShadow = true;
  group.add(body);
  const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.35, 0.5, 10), m(0x3b3024));
  vest.position.y = 0.08;
  body.add(vest);
  const stud = new THREE.SphereGeometry(0.025, 4, 3);
  for (let k = 0; k < 3; k++)
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Mesh(stud, gold);
      const a = -Math.PI / 2 + (i - 2.5) * 0.28;
      s.position.set(Math.cos(a) * 0.345, -0.08 + k * 0.15, Math.sin(a) * 0.345);
      body.add(s);
    }
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.07, 10), gold);
  belt.position.y = -0.18;
  body.add(belt);
  const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.46, 0.35, 10), red);
  robe.position.y = -0.45;
  body.add(robe);
  // the head (its own group: it nods off), grumpy squinting eyes, the long droopy moustache
  const helm = new THREE.Group();
  helm.position.y = 0.48;
  body.add(helm);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), skin);
  head.position.y = 0.14;
  helm.add(head);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.025, 0.02), black);
    eye.position.set(s * 0.09, 0.17, -0.225);
    eye.rotation.z = s * 0.25;
    helm.add(eye);
    const mo = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.008, 0.3, 5), black);
    mo.position.set(s * 0.1, -0.02, -0.21);
    mo.rotation.z = s * 0.35;
    helm.add(mo);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.55, 6), red);
    arm.position.set(s * 0.37, 0.05, -0.05);
    arm.rotation.z = s * 0.3;
    body.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), skin);
    hand.position.set(s * 0.45, -0.22, -0.05);
    body.add(hand);
  }
  // the round black hat with a red tassel on top
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.16, 14), black);
  hat.position.y = 0.36;
  helm.add(hat);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.03, 16), black);
  brim.position.y = 0.29;
  helm.add(brim);
  const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.14, 8), m(0xe03131));
  tassel.position.y = 0.5;
  helm.add(tassel);
  const legs: THREE.Object3D[] = [];
  for (const x of [-0.13, 0.13]) {
    const hip = new THREE.Group();
    hip.position.set(x, 0.62, 0);
    group.add(hip);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.6, 6), m(0x2b2b33));
    leg.position.y = -0.3;
    hip.add(leg);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.1, 0.24), black);
    boot.position.set(0, -0.6, -0.04);
    hip.add(boot);
    legs.push(hip);
  }
  return { group, body, legs, helm };
}

/**
 * One of the Forty Thieves (Season 2 level 8, Bagdade — Ali Babá, Mil e Uma Noites): a big turban with a little jewel,
 * a short waistcoat over a striped shirt, a sash, baggy trousers, curly pointed slippers, a huge moustache and a sack
 * over the shoulder — no weapons (tom infantil). Now and then he stops to count his coins and loses count. Faces −Z.
 * `helm` = his head (it looks down at the coins while he counts).
 */
export function ladrao(): { group: THREE.Group; body: THREE.Mesh; legs: THREE.Object3D[]; helm: THREE.Object3D } {
  const group = new THREE.Group();
  const m = (c: number, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, flatShading: true, ...o });
  const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
  const shirtC = pick([0xf1e3c2, 0xffe8cc, 0xe7f5ff]);
  const vestC = pick([0x2b2b33, 0x5c2a2a, 0x2a3d5c]);
  const turbanC = pick([0xe03131, 0xfab005, 0x7048e8, 0x2b8a3e]);
  const pantsC = pick([0xc2410c, 0x1c7ed6, 0x862e9c, 0x2b8a3e]);
  const skin = m(pick([0xc68b5e, 0xa8714a, 0xd9a77c]));
  const black = m(0x111111);
  const gold = m(0xf2c94c, { metalness: 0.5, roughness: 0.35 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.3, 0.62, 10), m(shirtC));
  body.position.y = 1.0;
  body.castShadow = true;
  group.add(body);
  for (let i = 0; i < 3; i++) {
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.285, 0.04, 10), m(0xc92a2a));
    stripe.position.y = -0.15 + i * 0.17;
    body.add(stripe);
  }
  // the short waistcoat: open at the front (two side panels and the back)
  const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.31, 0.5, 10, 1, true, Math.PI * 0.62, Math.PI * 1.76), m(vestC, { side: THREE.DoubleSide }));
  vest.position.y = 0.04;
  body.add(vest);
  const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.13, 10), m(0xe8590c));
  sash.position.y = -0.27;
  body.add(sash);
  // the head (its own group: he looks down to count), the huge moustache, cheeky eyebrows
  const helm = new THREE.Group();
  helm.position.y = 0.5;
  body.add(helm);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), skin);
  head.position.y = 0.12;
  helm.add(head);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 4), black);
    eye.position.set(s * 0.09, 0.16, -0.21);
    helm.add(eye);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.03, 0.02), black);
    brow.position.set(s * 0.09, 0.24, -0.22);
    brow.rotation.z = s * -0.3;
    helm.add(brow);
    // the moustache: two thick curls
    const mo = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.028, 5, 8, Math.PI * 1.3), black);
    mo.position.set(s * 0.08, 0.04, -0.23);
    mo.rotation.set(0, 0, s > 0 ? Math.PI * 1.1 : -0.25);
    helm.add(mo);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.55, 6), m(shirtC));
    arm.position.set(s * 0.35, 0.02, -0.05);
    arm.rotation.z = s * 0.3;
    body.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), skin);
    hand.position.set(s * 0.43, -0.25, -0.05);
    body.add(hand);
  }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), skin);
  nose.position.set(0, 0.11, -0.25);
  helm.add(nose);
  // the turban: a fat wound roll, a round top and a little jewel at the front
  const roll = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.1, 8, 14), m(turbanC));
  roll.rotation.x = Math.PI / 2;
  roll.position.y = 0.3;
  helm.add(roll);
  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), m(turbanC));
  crown.position.y = 0.32;
  helm.add(crown);
  const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.05), m(0x2bb3a6, { metalness: 0.4, roughness: 0.2 }));
  jewel.position.set(0, 0.32, -0.3);
  helm.add(jewel);
  // the sack of "loot" on his back, a gold coin peeping out
  const sack = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), m(0xc9a26b));
  sack.scale.set(1, 1.2, 0.9);
  sack.position.set(0.12, 0.2, 0.3);
  body.add(sack);
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 10), gold);
  coin.position.set(0.12, 0.47, 0.3);
  coin.rotation.x = 0.6;
  body.add(coin);
  // baggy trousers (wide, gathered at the ankle) and curly pointed slippers
  const legs: THREE.Object3D[] = [];
  for (const x of [-0.14, 0.14]) {
    const hip = new THREE.Group();
    hip.position.set(x, 0.66, 0);
    group.add(hip);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.09, 0.6, 8), m(pantsC));
    leg.position.y = -0.3;
    hip.add(leg);
    const slipper = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.3, 6), m(0xf2c94c));
    slipper.rotation.x = -Math.PI / 2;
    slipper.position.set(0, -0.62, -0.08);
    hip.add(slipper);
    const curl = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.015, 4, 8), m(0xf2c94c));
    curl.position.set(0, -0.58, -0.24);
    curl.rotation.y = Math.PI / 2;
    hip.add(curl);
    legs.push(hip);
  }
  return { group, body, legs, helm };
}

/**
 * A clumsy Viking raider (Season 2 level 9, Vikings): a round iron helmet with a nose guard — NO horns (the horns are a
 * myth) —, a huge bushy beard with two little braids, a fur vest over a wool tunic, a belt with a big buckle, baggy
 * trousers with leg wraps, a round painted shield on his back — no weapons (tom infantil). Now and then he slips on the
 * ice. Faces −Z. `helm` = his head.
 */
export function saqueador(): { group: THREE.Group; body: THREE.Mesh; legs: THREE.Object3D[]; helm: THREE.Object3D } {
  const group = new THREE.Group();
  const m = (c: number, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, flatShading: true, ...o });
  const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
  const tunicC = pick([0x2f5fa8, 0x8a3b2b, 0x3b6b3b, 0x6b4a6b]);
  const beardC = pick([0xc0541a, 0xd9a441, 0x6b3a1a, 0xe0c27a]);
  const furC = pick([0x8b5a2b, 0x5c4630, 0xb8a080]);
  const skin = m(pick([0xf2c8a8, 0xe8b894, 0xf0d0b0]));
  const black = m(0x111111);
  const steel = m(0x9aa3ad, { metalness: 0.6, roughness: 0.35 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.66, 10), m(tunicC));
  body.position.y = 1.0;
  body.castShadow = true;
  group.add(body);
  // a round tummy, the fur vest (open at the front), the belt with its buckle, the tunic's skirt
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), m(tunicC));
  belly.scale.set(1, 0.9, 0.8);
  belly.position.set(0, -0.12, -0.08);
  body.add(belly);
  const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.37, 0.5, 10, 1, true, Math.PI * 0.62, Math.PI * 1.76), m(furC, { side: THREE.DoubleSide }));
  vest.position.y = 0.08;
  body.add(vest);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.08, 10), m(0x3b2716));
  belt.position.y = -0.24;
  body.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 0.03), m(0xd4a83a, { metalness: 0.6 }));
  buckle.position.set(0, -0.24, -0.38);
  body.add(buckle);
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.44, 0.3, 10), m(tunicC));
  skirt.position.y = -0.4;
  body.add(skirt);
  // the round shield on his back (painted in halves, iron boss)
  for (let k = 0; k < 2; k++) {
    const half = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 14, 1, false, k * Math.PI, Math.PI), m(k ? 0xf2c94c : 0xb3261e));
    half.rotation.x = Math.PI / 2;
    half.position.set(0, 0.0, 0.4);
    body.add(half);
  }
  const boss = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), steel);
  boss.position.set(0, 0.0, 0.44);
  body.add(boss);
  // the head: the big beard with two braids, rosy cheeks, the round helmet with a nose guard (no horns!)
  const helm = new THREE.Group();
  helm.position.y = 0.5;
  body.add(helm);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), skin);
  head.position.y = 0.12;
  helm.add(head);
  const beard = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), m(beardC));
  beard.scale.set(1.05, 1.15, 0.8);
  beard.position.set(0, -0.02, -0.12);
  helm.add(beard);
  for (const s of [-1, 1]) {
    const braid = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.02, 0.22, 5), m(beardC));
    braid.position.set(s * 0.08, -0.25, -0.2);
    helm.add(braid);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), black);
    eye.position.set(s * 0.085, 0.17, -0.215);
    helm.add(eye);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.035, 0.02), m(beardC));
    brow.position.set(s * 0.085, 0.235, -0.22);
    brow.rotation.z = s * 0.25;
    helm.add(brow);
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 4), m(0xf08c8c));
    cheek.position.set(s * 0.13, 0.09, -0.19);
    helm.add(cheek);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.55, 6), m(tunicC));
    arm.position.set(s * 0.39, 0.02, -0.05);
    arm.rotation.z = s * 0.3;
    body.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), skin);
    hand.position.set(s * 0.47, -0.25, -0.05);
    body.add(hand);
  }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 4), m(0xf0a0a0));
  nose.position.set(0, 0.12, -0.25);
  helm.add(nose);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), steel);
  cap.position.y = 0.16;
  helm.add(cap);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.265, 0.265, 0.05, 14, 1, true), m(0x6c7178, { metalness: 0.5 }));
  rim.position.y = 0.17;
  helm.add(rim);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.14, 0.03), m(0x6c7178, { metalness: 0.5 }));
  guard.position.set(0, 0.12, -0.265);
  helm.add(guard);
  // baggy trousers with criss-cross leg wraps, leather shoes
  const legs: THREE.Object3D[] = [];
  for (const x of [-0.14, 0.14]) {
    const hip = new THREE.Group();
    hip.position.set(x, 0.66, 0);
    group.add(hip);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.09, 0.6, 8), m(0x6b5a46));
    leg.position.y = -0.3;
    hip.add(leg);
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.085, 0.25, 8), m(0xe9dcc0));
    wrap.position.y = -0.47;
    hip.add(wrap);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 0.26), m(0x3b2716));
    shoe.position.set(0, -0.62, -0.05);
    hip.add(shoe);
    legs.push(hip);
  }
  return { group, body, legs, helm };
}

/**
 * A clumsy black knight (Season 2 level 10, Idade Média): dark steel armour too big for him, a black surcoat with a
 * little silver moon, a round "bucket" great helm with an eye slit and a droopy black plume, big gauntlets, iron boots
 * and a sword held up in his right hand (Telmo 2026-12-15: "os cavaleiros negros não têm espada!?" — he only waves it,
 * the touch is the usual push). Now and then he trips over his own armour and sits down with a clank.
 * Same skeleton as saqueador() (body at y 1.0, hips at 0.66) so the trip animation fits. Faces −Z. `helm` = his head.
 */
export function cavaleiroNegro(): { group: THREE.Group; body: THREE.Mesh; legs: THREE.Object3D[]; helm: THREE.Object3D } {
  const group = new THREE.Group();
  const m = (c: number, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, flatShading: true, ...o });
  const steel = m(0x3d4248, { metalness: 0.7, roughness: 0.35 });
  const dark = m(0x1d1f24);
  const silver = m(0xc9ced6, { metalness: 0.7, roughness: 0.3 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.36, 0.66, 10), steel);
  body.position.y = 1.0;
  body.castShadow = true;
  group.add(body);
  // the black surcoat over the armour, a little silver crescent moon on the chest, a belt
  const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.335, 0.43, 0.78, 10), dark);
  coat.position.y = -0.1;
  body.add(coat);
  const moon = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 5, 10, Math.PI * 1.2), silver);
  moon.position.set(0, 0.12, -0.34);
  moon.rotation.z = 0.9;
  body.add(moon);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.365, 0.365, 0.07, 10), m(0x4a3220));
  belt.position.y = -0.2;
  body.add(belt);
  // round shoulder plates, arms in steel, big gauntlets
  for (const sx of [-1, 1]) {
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), steel);
    pauldron.position.set(sx * 0.36, 0.26, 0);
    body.add(pauldron);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.55, 6), steel);
    arm.position.set(sx * 0.4, 0.0, -0.05);
    arm.rotation.z = sx * 0.28;
    body.add(arm);
    const glove = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.14, 0.15), dark);
    glove.position.set(sx * 0.48, -0.27, -0.05);
    body.add(glove);
  }
  // his sword, in the right glove, blade up and a little forward
  const sword = new THREE.Group();
  sword.position.set(0.48, -0.27, -0.05);
  sword.rotation.x = -0.45;
  body.add(sword);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.8, 0.02), silver);
  blade.position.y = 0.5;
  sword.add(blade);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.043, 0.12, 4), silver);
  tip.scale.z = 0.3;
  tip.position.y = 0.96;
  sword.add(tip);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.05), dark);
  guard.position.y = 0.09;
  sword.add(guard);
  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), silver);
  pommel.position.y = -0.1;
  sword.add(pommel);
  // the great helm: a flat-topped steel bucket with an eye slit, breathing holes and a droopy plume
  const helm = new THREE.Group();
  helm.position.y = 0.5;
  body.add(helm);
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.27, 0.46, 12), steel);
  bucket.position.y = 0.12;
  helm.add(bucket);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.06, 12), steel);
  top.position.y = 0.37;
  helm.add(top);
  const slit = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.035, 0.04), m(0x050505));
  slit.position.set(0, 0.18, -0.255);
  helm.add(slit);
  for (const ex of [-0.07, 0.07]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 4), m(0xffffff, { emissive: 0x666666 }));
    eye.position.set(ex, 0.18, -0.262);
    helm.add(eye);
  }
  const cross = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.3, 0.03), silver);
  cross.position.set(0, 0.06, -0.265);
  helm.add(cross);
  for (let k = 0; k < 4; k++) {
    const hole = new THREE.Mesh(new THREE.SphereGeometry(0.014, 4, 3), m(0x050505));
    hole.position.set(0.06 + (k % 2) * 0.05, 0.0 - Math.floor(k / 2) * 0.05, -0.262);
    helm.add(hole);
  }
  const plume = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), m(0x16161a));
  plume.scale.set(0.7, 0.6, 1.9);
  plume.position.set(0, 0.45, 0.12);
  plume.rotation.x = 0.5;
  helm.add(plume);
  // steel legs with knee cops, big iron boots
  const legs: THREE.Object3D[] = [];
  for (const x of [-0.14, 0.14]) {
    const hip = new THREE.Group();
    hip.position.set(x, 0.66, 0);
    group.add(hip);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.6, 8), steel);
    leg.position.y = -0.3;
    hip.add(leg);
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 4), silver);
    knee.position.set(0, -0.28, -0.08);
    hip.add(knee);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.3), dark);
    boot.position.set(0, -0.62, -0.06);
    hip.add(boot);
    legs.push(hip);
  }
  return { group, body, legs, helm };
}

const RAPTOR_COLORS = [0x74b816, 0xf08c00, 0x1098ad, 0xae3ec9];

export class Monsters {
  private readonly list: Monster[] = [];
  private tauntCooldown = 3;
  /** Settings difficulty: 0.5 = easy (half the creatures), 1 = medium, 2 = hard (double). */
  difficulty = 1;
  /** Jewel shield (jewels.ts): while true the creatures run away from her shine and can't take coins. */
  scared = false;
  /** The same creature may take coins at most twice in a row. */
  private lastHitter: Monster | null = null;
  private streak = 0;
  private readonly none: boolean;
  private readonly heightAt?: (x: number, z: number) => number;
  private readonly blocked?: (x: number, z: number) => boolean;
  private readonly raptors: boolean;
  /** Animals that don't talk (velociraptors, wolves): a sound instead (ev.squeal). */
  private readonly mute: boolean;
  private readonly look: 'blob' | 'raptor' | 'wolf' | 'thief' | 'robber' | 'soldier' | 'legionary' | 'guarda' | 'ladrao' | 'saqueador' | 'cavaleiro';
  private readonly fear?: (x: number, z: number) => boolean;
  /** main.ts, every frame: she is standing still (velociraptors back off then). */
  herStill = false;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly obstacles: Obstacle[],
    opts: MonsterOpts = {},
  ) {
    this.none = !!opts.none;
    this.heightAt = opts.heightAt;
    this.blocked = opts.blocked;
    this.raptors = opts.look === 'raptor';
    this.look = opts.look ?? 'blob';
    this.mute = this.look === 'raptor' || this.look === 'wolf'; // the market thieves talk
    this.fear = opts.fear;
  }

  get count(): number {
    return this.list.filter((m) => !m.leaving).length;
  }

  /** Positions (debug/QA). */
  positions(): { x: number; z: number; state: State }[] {
    return this.list.map((m) => ({ x: +m.group.position.x.toFixed(1), z: +m.group.position.z.toFixed(1), state: m.state }));
  }

  update(dt: number, player: THREE.Vector3, coins: number, frozen: boolean): MonsterEvents {
    const ev: MonsterEvents = { hit: null, say: null, squeal: false };
    this.tauntCooldown -= dt;

    // keep the population in line with the coins
    // difficulty 0 = "Zero": no creatures at all; otherwise at least one
    const want = this.none || this.difficulty === 0 ? 0 : Math.max(1, Math.round(monstersFor(coins) * this.difficulty));
    if (this.count < want) this.spawn(player);
    else if (this.count > want) {
      // the farthest one wanders off
      const far = this.list
        .filter((m) => !m.leaving)
        .sort((a, b) => b.group.position.distanceTo(player) - a.group.position.distanceTo(player))[0];
      if (far) far.leaving = true;
    }

    for (let i = this.list.length - 1; i >= 0; i--) {
      const m = this.list[i];
      const g = m.group;
      m.phase += dt;
      m.stateTime += dt;

      // appear / disappear
      m.scale = THREE.MathUtils.clamp(m.scale + (m.leaving ? -dt : dt) * 2, 0, 1);
      g.scale.setScalar(Math.max(0.01, m.scale));
      if (m.leaving && m.scale <= 0) {
        this.scene.remove(g);
        this.list.splice(i, 1);
        continue;
      }
      if (frozen || m.leaving) continue;

      const dx = player.x - g.position.x;
      const dz = player.z - g.position.z;
      const dist = Math.hypot(dx, dz);

      // jewel shield: anyone who sees her backs off, and keeps backing off while she is near
      const see = SEE_DIST;
      if (this.scared && dist < see && (m.state !== 'retreat' || m.stateTime > 2)) this.setState(m, 'retreat');
      // velociraptors run off when she stops (after a short look, so they don't flicker while she turns)
      if (this.raptors && this.herStill && m.state === 'chase' && m.stateTime > 0.6) this.setState(m, 'retreat');
      // wolves: she is by the fire → they back off
      if (this.fear?.(player.x, player.z) && dist < see && m.state !== 'retreat') this.setState(m, 'retreat');
      if (m.state === 'retreat' && m.stateTime > 3) this.setState(m, 'wander');
      if (m.state === 'wander' && dist < see) {
        this.setState(m, 'chase');
        if (this.tauntCooldown <= 0) {
          const bag = this.look === 'legionary' ? LEGION_TAUNTS : this.look === 'guarda' ? GUARD_TAUNTS : this.look === 'ladrao' ? LADRAO_TAUNTS : this.look === 'saqueador' ? VIKING_TAUNTS : this.look === 'cavaleiro' ? KNIGHT_TAUNTS : TAUNTS;
          if (this.mute) ev.squeal = true;
          else ev.say = bag[Math.floor(Math.random() * bag.length)];
          this.tauntCooldown = this.raptors ? 4 : 7;
        }
      }
      if (m.state === 'chase' && (dist > see * 1.6 || m.stateTime > 12)) this.setState(m, 'wander');

      // the Greek soldiers trip over now and then while chasing: flat on the ground for 1.5 s, then up and wandering
      if (this.look === 'soldier') {
        if (m.trip && m.trip > 0) {
          m.trip -= dt;
          const k = Math.min(1, (1.5 - m.trip) / 0.2);
          m.body.rotation.x = -1.35 * (m.trip > 0.25 ? k : m.trip / 0.25);
          m.body.position.y = 0.95 - 0.6 * (m.trip > 0.25 ? k : m.trip / 0.25);
          if (m.trip <= 0) {
            m.trip = 0;
            m.body.rotation.x = 0;
            this.setState(m, 'wander');
          }
          continue;
        }
        if (m.state === 'chase' && m.stateTime > 1.2 && Math.random() < dt * 0.22) {
          m.trip = 1.5;
          if (!ev.say && this.tauntCooldown <= 2) {
            ev.say = ['Ai! Tropecei!', 'Ups! O meu escudo!', 'Ai, ai! Caí outra vez!'][Math.floor(Math.random() * 3)];
            this.tauntCooldown = 5;
          }
          continue;
        }
      }
      // the Roman legionaries: now and then the big helmet slips over their eyes — they stop, turn round lost, push it up
      if (this.look === 'legionary' && m.helm) {
        if (m.trip && m.trip > 0) {
          m.trip -= dt;
          const k = Math.min(1, (1.6 - m.trip) / 0.2, m.trip / 0.3);
          m.helm.position.y = 0.66 - 0.2 * k;
          g.rotation.y += dt * 2.2 * Math.sin(m.trip * 5);
          if (m.trip <= 0) {
            m.trip = 0;
            m.helm.position.y = 0.66;
            this.setState(m, 'wander');
          }
          continue;
        }
        if (m.state === 'chase' && m.stateTime > 1.2 && Math.random() < dt * 0.22) {
          m.trip = 1.6;
          if (!ev.say && this.tauntCooldown <= 2) {
            ev.say = ['Ai! O capacete tapou-me os olhos!', 'Não vejo nada!', 'Ups! Para onde é que foste?'][Math.floor(Math.random() * 3)];
            this.tauntCooldown = 5;
          }
          continue;
        }
      }
      // the guards of the Great Wall: now and then they nod off standing up ("Zzz…"), the head drops, then they wake
      if (this.look === 'guarda' && m.helm) {
        if (m.trip && m.trip > 0) {
          m.trip -= dt;
          const k = Math.min(1, (2.2 - m.trip) / 0.4, m.trip / 0.3);
          m.helm.rotation.x = 0.55 * k;
          if (m.trip <= 0) {
            m.trip = 0;
            m.helm.rotation.x = 0;
            this.setState(m, 'wander');
          }
          continue;
        }
        if (m.state === 'chase' && m.stateTime > 1.2 && Math.random() < dt * 0.2) {
          m.trip = 2.2;
          if (!ev.say && this.tauntCooldown <= 2) {
            ev.say = ['Ai, que sono… Zzz…', 'Só uma sestazinha… Zzz…', 'Tanto sono! Zzz…'][Math.floor(Math.random() * 3)];
            this.tauntCooldown = 5;
          }
          continue;
        }
      }
      // the Forty Thieves: now and then one stops to count his coins, nodding at each one… and loses count
      if (this.look === 'ladrao' && m.helm) {
        if (m.trip && m.trip > 0) {
          m.trip -= dt;
          const k = Math.min(1, (2.6 - m.trip) / 0.3, m.trip / 0.3);
          m.helm.rotation.x = -0.5 * k + Math.sin(m.trip * 9) * 0.12 * k;
          m.body.position.y = 1.0;
          if (m.legs) m.legs.forEach((l) => (l.rotation.x = 0));
          if (m.trip <= 0) {
            m.trip = 0;
            m.helm.rotation.x = 0;
            this.setState(m, 'wander');
          }
          continue;
        }
        if (m.state === 'chase' && m.stateTime > 1.2 && Math.random() < dt * 0.22) {
          m.trip = 2.6;
          if (!ev.say && this.tauntCooldown <= 2) {
            ev.say = ['Um, dois, três… Ai, perdi a conta!', 'Quantas moedas tenho? Um, dois… Esqueci-me!', 'Espera! Tenho de contar as moedas!'][Math.floor(Math.random() * 3)];
            this.tauntCooldown = 5;
          }
          continue;
        }
      }
      // the Viking raiders: now and then one slips on the ice — legs up, bump on his bottom, then up again
      if ((this.look === 'saqueador' || this.look === 'cavaleiro') && m.helm) {
        if (m.trip && m.trip > 0) {
          m.trip -= dt;
          const k = Math.min(1, (1.8 - m.trip) / 0.15, m.trip / 0.35);
          m.body.rotation.x = 0.9 * k;
          m.body.position.y = 1.0 - 0.5 * k;
          if (m.legs) m.legs.forEach((l) => {
            l.rotation.x = 1.3 * k;
            l.position.y = 0.66 - 0.42 * k;
          });
          if (m.trip <= 0) {
            m.trip = 0;
            m.body.rotation.x = 0;
            if (m.legs) m.legs.forEach((l) => (l.position.y = 0.66));
            this.setState(m, 'wander');
          }
          continue;
        }
        if (m.state === 'chase' && m.stateTime > 1.2 && Math.random() < dt * 0.22) {
          m.trip = 1.8;
          if (!ev.say && this.tauntCooldown <= 2) {
            ev.say = this.look === 'cavaleiro'
              ? ['Ai! Tropecei na armadura!', 'Clinc, clanc! Esta armadura é muito pesada!', 'Ui! Não vejo nada com este elmo!'][Math.floor(Math.random() * 3)]
              : ['Ai! Escorreguei no gelo!', 'Uiii! Que chão tão escorregadio!', 'Ai, o meu rabo! Gelo outra vez!'][Math.floor(Math.random() * 3)];
            this.tauntCooldown = 5;
          }
          continue;
        }
      }
      let vx = 0;
      let vz = 0;
      let speed = 0;
      if (m.state === 'chase') {
        vx = dx / dist;
        vz = dz / dist;
        speed = CHASE_SPEED;
      } else if (m.state === 'retreat') {
        vx = -dx / dist;
        vz = -dz / dist;
        speed = WANDER_SPEED * 1.5;
      } else {
        const wx = m.wanderTo.x - g.position.x;
        const wz = m.wanderTo.z - g.position.z;
        const wd = Math.hypot(wx, wz);
        if (wd < 1 || m.stateTime > 8) {
          m.wanderTo = this.freeSpot(g.position, 15);
          m.stateTime = 0;
        } else {
          vx = wx / wd;
          vz = wz / wd;
          speed = WANDER_SPEED;
        }
      }

      if (speed > 0) {
        const nx = g.position.x + vx * speed * dt;
        const nz = g.position.z + vz * speed * dt;
        if (this.canStand(nx, g.position.z)) g.position.x = nx;
        if (this.canStand(g.position.x, nz)) g.position.z = nz;
        g.rotation.y = Math.atan2(-vx, -vz);
      }
      // bouncy walk (feet follow the ground on the Moon)
      const hop = Math.abs(Math.sin(m.phase * (m.state === 'chase' ? 12 : 6)));
      const ground = this.heightAt?.(g.position.x, g.position.z) ?? 0;
      g.position.y = ground;
      if (m.legs) {
        // velociraptor / wolf: a quick run (two legs, or four in a trot), the jaw snapping while it chases
        const runF = m.state === 'chase' ? 14 : speed > 0 ? 8 : 0;
        const sw = runF ? Math.sin(m.phase * runF) * 0.7 : 0;
        const four = m.legs.length === 4;
        m.legs.forEach((l, k) => (l.rotation.x = (four ? k < 2 : k === 0) ? sw : -sw));
        m.body.position.y = (four ? 0.85 : 0.95) + (runF ? Math.abs(Math.sin(m.phase * runF)) * 0.08 : 0);
        m.body.rotation.x = m.state === 'chase' ? -0.15 : 0;
        if (m.jaw) m.jaw.rotation.x = m.state === 'chase' ? Math.max(0, Math.sin(m.phase * 9)) * 0.45 : 0.05;
      } else {
        m.body.position.y = 0.7 + hop * 0.25;
        m.body.scale.set(1 + (1 - hop) * 0.08, 1 - (1 - hop) * 0.08, 1 + (1 - hop) * 0.08);
      }

      // rooftops / stairs: she is above them — they don't climb (I69)
      // (measured from the ground under her: Moon hills, and her low-gravity hops ~1 m, still count as the ground)
      const feetUp = player.y - (this.heightAt?.(player.x, player.z) ?? 0);
      if (m.state === 'chase' && dist < HIT_DIST && !ev.hit && feetUp < 1.5) {
        this.setState(m, 'retreat');
        if (m === this.lastHitter && this.streak >= 2) continue; // third time in a row: it just backs off
        this.streak = m === this.lastHitter ? this.streak + 1 : 1;
        this.lastHitter = m;
        ev.hit = g.position.clone();
        const hits = this.look === 'legionary' ? LEGION_HITS : this.look === 'guarda' ? GUARD_HITS : this.look === 'ladrao' ? LADRAO_HITS : this.look === 'saqueador' ? VIKING_HITS : this.look === 'cavaleiro' ? KNIGHT_HITS : HIT_TAUNTS;
        if (this.mute) {
          ev.squeal = true;
          ev.say = null;
        } else ev.say = hits[Math.floor(Math.random() * hits.length)];
        this.tauntCooldown = 5;
      }
    }
    return ev;
  }

  private canStand(x: number, z: number): boolean {
    if (!isFree(x, z, RADIUS, this.obstacles)) return false;
    if (this.blocked?.(x, z)) return false;
    if (this.fear?.(x, z)) return false;
    return true;
  }

  private freeSpot(center: THREE.Vector3, range: number): THREE.Vector3 {
    for (let i = 0; i < 12; i++) {
      const p = randomFreeSpot(this.obstacles, { center, range, radius: RADIUS });
      if (!this.blocked?.(p.x, p.z)) return p;
    }
    return center.clone();
  }

  private setState(m: Monster, s: State): void {
    m.state = s;
    m.stateTime = 0;
  }

  private spawn(player: THREE.Vector3): void {
    const near = 25;
    const range = 60;
    let p = randomFreeSpot(this.obstacles, { center: player, range, radius: RADIUS, avoid: player, minDist: near });
    for (let i = 0; i < 10 && this.blocked?.(p.x, p.z); i++) {
      p = randomFreeSpot(this.obstacles, { center: player, range, radius: RADIUS, avoid: player, minDist: Math.max(10, near - 5) });
    }
    if (this.blocked?.(p.x, p.z)) return;
    const built = this.look === 'raptor' ? raptor(RAPTOR_COLORS[Math.floor(Math.random() * RAPTOR_COLORS.length)]) : this.look === 'wolf' ? wolf() : this.look === 'thief' ? thief() : this.look === 'robber' ? thief(true) : this.look === 'soldier' ? soldier() : this.look === 'legionary' ? legionary() : this.look === 'guarda' ? wallGuard() : this.look === 'ladrao' ? ladrao() : this.look === 'saqueador' ? saqueador() : this.look === 'cavaleiro' ? cavaleiroNegro() : null;
    const { group, body } = built ?? buildMonster();
    group.position.copy(p);
    group.position.y = this.heightAt?.(p.x, p.z) ?? 0;
    group.scale.setScalar(0.01);
    this.scene.add(group);
    this.list.push({ group, body, state: 'wander', stateTime: 0, wanderTo: p.clone(), phase: Math.random() * 10, scale: 0, leaving: false, legs: built?.legs, jaw: (built as { jaw?: THREE.Object3D } | null)?.jaw, helm: (built as { helm?: THREE.Object3D } | null)?.helm });
  }
}

function buildMonster(): { group: THREE.Group; body: THREE.Mesh } {
  const group = new THREE.Group();
  const color = COLORS[Math.floor(Math.random() * COLORS.length)];
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(0.6, 20, 16),
    new THREE.MeshStandardMaterial({ color, roughness: 0.6 }),
  );
  body.position.y = 0.7;
  body.castShadow = true;
  group.add(body);

  const white = new THREE.MeshStandardMaterial({ color: 0xffffff });
  const black = new THREE.MeshStandardMaterial({ color: 0x111111 });
  const horn = new THREE.MeshStandardMaterial({ color: 0xffe082 });
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), white);
    eye.position.set(side * 0.22, 0.15, -0.48);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), black);
    pupil.position.set(0, 0, -0.12);
    eye.add(pupil);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.06), black);
    brow.position.set(side * 0.22, 0.36, -0.52);
    brow.rotation.z = side * -0.45;
    const h = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.35, 10), horn);
    h.position.set(side * 0.3, 0.6, -0.05);
    h.rotation.z = side * -0.35;
    body.add(eye, brow, h);
  }
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.03, 6, 12, Math.PI), black);
  mouth.position.set(0, -0.12, -0.55);
  body.add(mouth);
  return { group, body };
}

