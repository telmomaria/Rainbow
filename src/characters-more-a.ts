import * as THREE from 'three';
import {
  HIP,
  aim,
  biped,
  buildAlien,
  hairCap,
  handPos,
  putHair,
  registerCharacters,
  rod,
  type Biped,
  type CharacterDef,
  type CharacterModel,
} from './characters';

/**
 * "Mais personagens" (modal on the picker), part A: Zuca + 7 new originals built with the shared chibi biped kit.
 * All designs are original (invented team, no hero symbols/colours of existing IP, no Elsa look).
 * Hats/crowns are tagged `userData.headGear` so shop clothes and the space helmet drop them (stripHeadGear).
 */

/** Front surface (−Z) of the biped torso at height y, x to the side, pushed out by `out`. */
function chestZ(y: number, x = 0, out = 0.006): number {
  const t = Math.min(1, Math.max(0, (y - 0.77) / 0.58));
  const r = 0.25 - t * 0.05;
  return -Math.sqrt(Math.max(0, r * r - x * x)) - out;
}

/** Point on the head surface (radius r) seen from the front, for face details. */
function faceZ(r: number, x: number, y: number, out = 0.004): number {
  return -Math.sqrt(Math.max(0, r * r - x * x - y * y)) - out;
}

function gearGroup(b: Biped): THREE.Group {
  const g = new THREE.Group();
  g.userData.headGear = true;
  b.head.add(g);
  return g;
}

// ---------------------------------------------------------------------------
// João — futebolista (equipa inventada: roxo e amarelo, número 10)
// ---------------------------------------------------------------------------

function buildJoao(): CharacterModel {
  const purple = 0x7b3fe4;
  const gold = 0xffc83d;
  const white = 0xfbfbfb;
  const skin = 0xe8b48a;
  const b = biped({ skin, top: purple, sleeve: purple, shortSleeve: true, legs: skin, shoes: 0x1c1c24, hips: white });
  const { kit, body, armL } = b;
  // shorts + purple side stripes
  kit.put(body, kit.cyl(0.25, 0.27, 0.2, 16), white, [0, 0.69, 0]);
  for (const side of [-1, 1]) kit.put(body, kit.box(0.03, 0.2, 0.08), purple, [side * 0.26, 0.69, 0]);
  // gold collar + gold sleeve hems + chest star badge + gold stripe across the chest
  kit.put(body, kit.torus(0.17, 0.03), gold, [0, 1.34, 0], [Math.PI / 2, 0, 0]);
  for (const arm of b.arms!) kit.put(arm, kit.cyl(0.092, 0.092, 0.035, 12), gold, [0, -0.17, 0]);
  kit.put(body, kit.cyl(0.236, 0.236, 0.06, 18), gold, [0, 1.02, 0]);
  kit.put(body, kit.cone(0.05, 0.03, 5), kit.mat(gold, 0.3, 0.4), [-0.1, 1.2, chestZ(1.2, -0.1, 0.012)], [-Math.PI / 2, 0, 0]);
  // number 10 on the back
  const num = kit.mat(0xffffff, 0.1);
  kit.put(body, kit.box(0.035, 0.2, 0.02), num, [-0.07, 1.17, 0.222]);
  kit.put(body, kit.torus(0.055, 0.017), num, [0.05, 1.17, 0.226], undefined, [0.75, 1.6, 1]);
  // tall purple socks with a gold band + white stripe on the boots
  for (const leg of b.legs) {
    kit.put(leg.pivot, kit.cyl(0.094, 0.094, 0.36, 12), purple, [0, -0.5, 0]);
    kit.put(leg.pivot, kit.cyl(0.097, 0.097, 0.04, 12), gold, [0, -0.34, 0]);
    kit.put(leg.pivot, kit.box(0.176, 0.025, 0.12), 0xffffff, [0, -HIP + 0.075, -0.02]);
  }
  // short dark hair with a little fringe
  const hair = 0x3a2414;
  hairCap(b, hair, 0.3, Math.PI * 0.52);
  // football held at the hip with the left arm
  aim(armL, -0.45, -0.85, -0.2);
  const bp = handPos(armL).add(new THREE.Vector3(0.1, 0.03, -0.05));
  const ball = kit.put(body, kit.sph(0.14, 20, 16), 0xffffff, [bp.x, bp.y, bp.z]);
  const patch = kit.mat(0x1c1c24, 0, 0.6);
  const ico = new THREE.IcosahedronGeometry(1, 0).getAttribute('position');
  const seen: THREE.Vector3[] = [];
  for (let i = 0; i < ico.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(ico, i).normalize();
    if (seen.some((s) => s.distanceTo(v) < 0.01)) continue;
    seen.push(v);
    const p = kit.put(ball, kit.cyl(0.045, 0.045, 0.02, 5), patch, [v.x * 0.132, v.y * 0.132, v.z * 0.132]);
    p.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v);
  }
  return b;
}

// ---------------------------------------------------------------------------
// Bernardo — polícia (farda azul, boné com distintivo, apito)
// ---------------------------------------------------------------------------

function buildBernardo(): CharacterModel {
  const shirt = 0x3f6fb5;
  const navy = 0x1f2f5a;
  const b = biped({ skin: 0xf0c8a0, top: shirt, sleeve: shirt, legs: navy, shoes: 0x15151b, hips: navy });
  const { kit, body, head } = b;
  const goldMat = kit.mat(0xffcf40, 0.25, 0.3, 0.5);
  // belt + buckle
  kit.put(body, kit.torus(0.24, 0.03), 0x15151b, [0, 0.86, 0], [Math.PI / 2, 0, 0]);
  kit.put(body, kit.box(0.08, 0.06, 0.03), goldMat, [0, 0.86, -0.265]);
  // tie + knot, shirt collar points
  kit.put(body, kit.box(0.065, 0.24, 0.02), navy, [0, 1.17, chestZ(1.17)]);
  kit.put(body, kit.box(0.07, 0.05, 0.03), navy, [0, 1.3, chestZ(1.3)]);
  for (const side of [-1, 1]) {
    kit.put(body, kit.box(0.09, 0.05, 0.02), shirt, [side * 0.06, 1.32, chestZ(1.32, side * 0.06, 0.012)], [0, 0, side * 0.5]);
    // epaulettes
    kit.put(body, kit.box(0.12, 0.03, 0.15), navy, [side * 0.2, 1.345, 0]);
    // chest pocket flaps
    kit.put(body, kit.box(0.1, 0.035, 0.02), navy, [side * 0.12, 1.16, chestZ(1.16, side * 0.12, 0.008)]);
  }
  // gold star badge on the left chest
  kit.put(body, kit.cone(0.055, 0.03, 5), goldMat, [-0.12, 1.22, chestZ(1.22, -0.12, 0.014)], [-Math.PI / 2, 0, 0]);
  // whistle on a white cord, hanging on the right chest
  const end = new THREE.Vector3(0.13, 1.06, chestZ(1.06, 0.13, 0.03));
  rod(kit, body, new THREE.Vector3(0.09, 1.33, chestZ(1.33, 0.09, 0.01)), end, 0.008, 0xffffff);
  const silver = kit.mat(0xe6eaf0, 0, 0.25, 0.7);
  kit.put(body, kit.cyl(0.024, 0.024, 0.08, 10), silver, [end.x, end.y - 0.01, end.z - 0.01], [0, 0, Math.PI / 2]);
  kit.put(body, kit.sph(0.035, 10, 8), silver, [end.x + 0.04, end.y - 0.025, end.z - 0.01]);
  // short red / copper hair (shows under the cap) (Telmo 2026-12-08)
  hairCap(b, 0xc4511f, 0.45, Math.PI * 0.52);
  // peaked cap with black band, navy crown and gold badge
  const cap = gearGroup(b);
  kit.put(cap, kit.cyl(0.345, 0.345, 0.07, 22), 0x15151b, [0, 0.2, 0.01]);
  kit.put(cap, kit.cyl(0.39, 0.345, 0.13, 22), navy, [0, 0.3, 0.02]);
  kit.put(cap, kit.cyl(0.39, 0.39, 0.02, 22), navy, [0, 0.37, 0.02]);
  const visor = kit.put(
    cap,
    new THREE.CylinderGeometry(0.3, 0.3, 0.025, 20, 1, false, Math.PI / 2, Math.PI),
    kit.mat(0x111116, 0, 0.3),
    [0, 0.18, -0.1],
    [-0.18, 0, 0],
    [1, 1, 0.9],
  );
  visor.castShadow = true;
  kit.put(cap, kit.cone(0.055, 0.03, 5), goldMat, [0, 0.29, -0.36], [-Math.PI / 2, 0, 0]);
  void head;
  return b;
}

// ---------------------------------------------------------------------------
// Matilde — cozinheira (jaleco branco, chapéu alto, colher de pau)
// ---------------------------------------------------------------------------

function buildMatilde(): CharacterModel {
  const white = 0xfbfbfb;
  const b = biped({ skin: 0xffd6bd, top: white, sleeve: white, legs: 0x4a4a5a, shoes: 0x222228, hips: white });
  const { kit, body, armR } = b;
  // jacket hem past the hips
  kit.put(body, kit.cyl(0.255, 0.29, 0.26, 16), white, [0, 0.73, 0]);
  // double row of black buttons
  const btn = kit.mat(0x222228, 0, 0.4);
  for (const x of [-0.08, 0.08]) {
    for (const y of [1.24, 1.1, 0.96]) kit.put(body, kit.sph(0.022, 8, 6), btn, [x, y, chestZ(y, x, 0.008)]);
  }
  // red neckerchief
  kit.put(body, kit.torus(0.17, 0.035), 0xe23b3b, [0, 1.34, 0], [Math.PI / 2, 0, 0]);
  kit.put(body, kit.cone(0.07, 0.12, 3), 0xe23b3b, [0, 1.27, chestZ(1.27, 0, 0.02)], [Math.PI, 0, 0], [1, 1, 0.35]);
  // striped apron pocket on the jacket hem
  kit.put(body, kit.box(0.14, 0.1, 0.02), 0xdfe7ee, [0.1, 0.8, -0.29]);
  // brown hair with a low bun
  const hair = 0x7a4220;
  hairCap(b, hair, 0.35, Math.PI * 0.56, 1.07);
  putHair(b, kit.sph(0.13), hair, [0, -0.08, 0.33]);
  for (const side of [-1, 1]) putHair(b, kit.sph(0.09), hair, [side * 0.29, -0.06, -0.03], undefined, [0.7, 1.3, 0.9]);
  // tall chef's hat: band + puffy top
  const hat = gearGroup(b);
  const hatMat = kit.mat(0xffffff, 0.05, 0.9);
  kit.put(hat, kit.cyl(0.31, 0.32, 0.2, 22), hatMat, [0, 0.27, 0.03]);
  kit.put(hat, kit.cyl(0.33, 0.31, 0.22, 22), hatMat, [0, 0.46, 0.03]);
  kit.put(hat, kit.sph(0.36, 20, 14), hatMat, [0, 0.6, 0.03], undefined, [1, 0.6, 1]);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    kit.put(hat, kit.sph(0.16, 12, 10), hatMat, [Math.sin(a) * 0.2, 0.68, 0.03 + Math.cos(a) * 0.2]);
  }
  // wooden spoon held up in the right hand
  aim(armR, 0.3, -0.8, -0.5);
  const hand = handPos(armR);
  const tip = hand.clone().add(new THREE.Vector3(0.04, 0.42, -0.1));
  const wood = 0xc48a4a;
  rod(kit, body, hand.clone().add(new THREE.Vector3(0, -0.06, 0.01)), tip, 0.018, wood);
  kit.put(body, kit.sph(0.065, 12, 10), wood, [tip.x, tip.y + 0.04, tip.z], [0.25, 0, 0], [1, 1.35, 0.45]);
  return b;
}

// ---------------------------------------------------------------------------
// Salvador — mecânico (fato-macaco azul, chave inglesa, mancha de óleo)
// ---------------------------------------------------------------------------

function buildSalvador(): CharacterModel {
  const blue = 0x2f5fb3;
  const dark = 0x234a8c;
  const oil = 0x2a2622;
  const b = biped({
    skin: 0xf0c49c,
    top: blue,
    sleeve: blue,
    legs: blue,
    shoes: 0x2a2018,
    hips: blue,
    legR: 0.095,
    boots: { color: 0x3a2a1c, h: 0.16 },
  });
  const { kit, body, head, headR, armR } = b;
  // overall hips, belt, zip, collar, chest pocket with a yellow pencil
  kit.put(body, kit.cyl(0.25, 0.27, 0.2, 16), blue, [0, 0.74, 0]);
  kit.put(body, kit.torus(0.245, 0.028), 0x1c1c24, [0, 0.86, 0], [Math.PI / 2, 0, 0]);
  kit.put(body, kit.box(0.022, 0.5, 0.01), 0x9aa3ae, [0, 1.08, chestZ(1.08, 0, 0.004)]);
  kit.put(body, kit.cyl(0.16, 0.19, 0.06, 14), 0x8a8f98, [0, 1.36, 0]);
  for (const side of [-1, 1]) {
    kit.put(body, kit.box(0.1, 0.06, 0.02), dark, [side * 0.07, 1.31, chestZ(1.31, side * 0.07, 0.012)], [0, 0, side * 0.55]);
  }
  kit.put(body, kit.box(0.13, 0.12, 0.02), dark, [-0.11, 1.13, chestZ(1.13, -0.11, 0.008)]);
  kit.put(body, kit.cyl(0.012, 0.012, 0.12, 6), 0xffd43b, [-0.08, 1.2, chestZ(1.2, -0.08, 0.02)]);
  // rolled sleeve cuffs
  for (const arm of b.arms!) kit.put(arm, kit.torus(0.065, 0.022), dark, [0, -0.44, 0], [Math.PI / 2, 0, 0]);
  // red rag in the back pocket
  kit.put(body, kit.box(0.12, 0.2, 0.03), 0xe03131, [0.13, 0.68, 0.27], [0.15, 0, 0.25]);
  // oil stains: knee + overall
  kit.put(b.legs[0].pivot, kit.sph(0.05, 10, 8), oil, [0.01, -0.33, -0.09], undefined, [1.2, 0.8, 0.35]);
  kit.put(body, kit.sph(0.045, 10, 8), oil, [0.12, 0.98, chestZ(0.98, 0.12, -0.01)], undefined, [1.3, 0.8, 0.35]);
  // oil smudge on the cheek
  const sm = kit.put(head, kit.sph(0.05, 10, 8), kit.mat(oil, 0, 0.9), [0.2, -0.1, faceZ(headR, 0.2, -0.1, -0.012)], undefined, [1.4, 0.7, 0.4]);
  sm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0.2, -0.1, faceZ(headR, 0.2, -0.1)).normalize());
  // dark hair + red cap worn backwards
  const hair = 0x4a2c1a;
  hairCap(b, hair, 0.42, Math.PI * 0.53);
  const cap = gearGroup(b);
  kit.put(cap, kit.cap(0.36, Math.PI * 0.42), 0xd63c3c, [0, 0.04, 0.02], [-0.2, 0, 0]);
  kit.put(
    cap,
    new THREE.CylinderGeometry(0.26, 0.26, 0.025, 16, 1, false, -Math.PI / 2, Math.PI),
    0xd63c3c,
    [0, 0.08, 0.22],
    [0.25, 0, 0],
  );
  kit.put(cap, kit.sph(0.03, 8, 6), 0xd63c3c, [0, 0.4, 0.05]);
  // spanner in the right hand
  aim(armR, 0.25, -0.9, -0.3);
  const hand = handPos(armR);
  const spanner = new THREE.Group();
  spanner.position.copy(hand);
  spanner.rotation.set(-0.5, 0, -0.15);
  body.add(spanner);
  const steel = kit.mat(0xd6dbe2, 0, 0.3, 0.7);
  kit.put(spanner, kit.box(0.05, 0.34, 0.025), steel, [0, 0.12, 0]);
  kit.put(spanner, kit.torus(0.055, 0.022, Math.PI * 1.4), steel, [0, 0.33, 0], [0, 0, -Math.PI * 0.2]);
  kit.put(spanner, kit.torus(0.035, 0.016), steel, [0, -0.06, 0]);
  return b;
}

// ---------------------------------------------------------------------------
// Marta — professora (óculos, livro com uma maçã)
// ---------------------------------------------------------------------------

function buildMarta(): CharacterModel {
  const cardigan = 0x2a9d8f;
  const skirt = 0x6d3b7a;
  const b = biped({ skin: 0xf5cfb0, top: cardigan, sleeve: cardigan, legs: 0xf5cfb0, shoes: 0x7a3e1e, hips: skirt, legR: 0.078 });
  const { kit, body, head, headR, armL } = b;
  // skirt to below the knees
  kit.put(body, kit.cyl(0.24, 0.36, 0.52, 18), skirt, [0, 0.55, 0]);
  // white blouse showing at the front + collar points
  kit.put(body, kit.box(0.13, 0.32, 0.02), 0xffffff, [0, 1.17, chestZ(1.17)]);
  for (const side of [-1, 1]) {
    kit.put(body, kit.box(0.09, 0.05, 0.02), 0xffffff, [side * 0.06, 1.32, chestZ(1.32, side * 0.06, 0.012)], [0, 0, side * 0.5]);
    // cardigan buttons
    kit.put(body, kit.sph(0.018, 8, 6), 0xffd43b, [side * 0.09, 1.05, chestZ(1.05, side * 0.09, 0.006)]);
  }
  // bead necklace
  for (let i = 0; i < 7; i++) {
    const a = ((i - 3) / 3) * 0.9;
    const x = Math.sin(a) * 0.15;
    const y = 1.3 - Math.cos(a) * 0.08;
    kit.put(body, kit.sph(0.02, 8, 6), 0xe8590c, [x, y, chestZ(y, x, 0.016)]);
  }
  // auburn bob with a side parting
  const hair = 0x8a3b24;
  hairCap(b, hair, 0.38, Math.PI * 0.58, 1.08);
  putHair(b, kit.sph(0.36, 20, 14), hair, [0, -0.08, 0.12], undefined, [1.1, 0.82, 0.8]);
  // round glasses: two rims, bridge and arms to the ears
  const frame = kit.mat(0x8b2a4a, 0, 0.4);
  const ez = faceZ(headR, 0.12, 0.01) - 0.03;
  for (const side of [-1, 1]) {
    kit.put(head, kit.torus(0.072, 0.013), frame, [side * 0.12, 0.015, ez], [0, -side * 0.3, 0]);
    rod(kit, head, new THREE.Vector3(side * 0.19, 0.03, ez + 0.03), new THREE.Vector3(side * 0.33, 0.05, -0.02), 0.011, frame);
  }
  rod(kit, head, new THREE.Vector3(-0.05, 0.03, ez - 0.012), new THREE.Vector3(0.05, 0.03, ez - 0.012), 0.011, frame);
  // red book held against the chest with an apple on top
  aim(armL, 0.35, -0.6, -0.7);
  const hp = handPos(armL);
  const book = new THREE.Group();
  book.position.set(hp.x + 0.02, hp.y + 0.13, hp.z + 0.05);
  book.rotation.set(-0.15, 0, 0.12);
  body.add(book);
  kit.put(book, kit.box(0.3, 0.36, 0.07), 0xd6453d, [0, 0, 0]);
  kit.put(book, kit.box(0.29, 0.34, 0.05), 0xfffbea, [0.012, 0, 0]);
  kit.put(book, kit.box(0.16, 0.03, 0.005), 0xffd43b, [0, 0.08, -0.037]);
  kit.put(book, kit.sph(0.07, 14, 10), 0xe03131, [0.03, 0.245, 0]);
  kit.put(book, kit.cyl(0.008, 0.008, 0.05, 5), 0x5a3a1a, [0.03, 0.33, 0]);
  kit.put(book, kit.sph(0.025, 8, 6), 0x40c057, [0.06, 0.33, 0], undefined, [1.4, 0.5, 0.8]);
  return b;
}

// ---------------------------------------------------------------------------
// Vicente — super-herói original (fato verde-água, capa laranja, máscara roxa, raio amarelo)
// ---------------------------------------------------------------------------

function bolt(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  const pts: [number, number][] = [
    [-0.03, 0.16],
    [0.07, 0.16],
    [0.02, 0.035],
    [0.08, 0.035],
    [-0.05, -0.17],
    [-0.01, -0.02],
    [-0.07, -0.02],
  ];
  s.moveTo(pts[0][0], pts[0][1]);
  for (const [x, y] of pts.slice(1)) s.lineTo(x, y);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false });
}

function buildVicente(): CharacterModel {
  const suit = 0x13a89e;
  const purple = 0x5b2a86;
  const orange = 0xff7a1a;
  const b = biped({
    skin: 0xe8b490,
    top: suit,
    sleeve: suit,
    legs: suit,
    shoes: purple,
    hips: purple,
    boots: { color: purple, h: 0.3 },
  });
  const { kit, body, head, headR } = b;
  // belt with a round yellow buckle
  kit.put(body, kit.torus(0.24, 0.032), orange, [0, 0.86, 0], [Math.PI / 2, 0, 0]);
  kit.put(body, kit.cyl(0.055, 0.055, 0.03, 16), kit.mat(0xffe14d, 0.3, 0.4), [0, 0.86, -0.27], [Math.PI / 2, 0, 0]);
  // yellow lightning bolt on the chest (no circle/emblem behind it)
  const z = chestZ(1.12, 0, 0.022);
  kit.put(body, bolt(), kit.mat(0xffe14d, 0.45, 0.4), [0, 1.12, z]);
  // purple gloves with cuffs
  for (const arm of b.arms!) {
    kit.put(arm, kit.cyl(0.08, 0.07, 0.12, 12), purple, [0, -0.44, 0]);
    kit.put(arm, kit.sph(0.088, 14, 10), purple, [0, -0.55, 0]);
  }
  // orange cape from the shoulders down the back + clasps
  const w = Math.PI * 0.9;
  const capeMat = new THREE.MeshStandardMaterial({ color: orange, roughness: 0.7, side: THREE.DoubleSide });
  kit.put(body, new THREE.CylinderGeometry(0.27, 0.52, 1.05, 20, 1, true, -w / 2, w), capeMat, [0, 0.85, 0.04]);
  kit.put(body, kit.torus(0.2, 0.035), orange, [0, 1.35, 0.01], [Math.PI / 2, 0, 0]);
  for (const side of [-1, 1]) kit.put(body, kit.sph(0.04, 10, 8), kit.mat(0xffe14d, 0.3, 0.4), [side * 0.15, 1.33, -0.15]);
  // spiky chestnut hair
  const hair = 0x6a3a1a;
  hairCap(b, hair, 0.4);
  for (const [x, zz, rx, rz] of [
    [0, -0.1, -0.7, 0],
    [-0.14, -0.04, -0.4, 0.5],
    [0.14, -0.04, -0.4, -0.5],
    [0, 0.14, 0.4, 0],
  ] as const) {
    putHair(b, kit.cone(0.1, 0.22, 6), hair, [x, 0.32, zz], [rx, 0, rz]);
  }
  // purple eye mask: rims around the eyes, bridge, pointed outer tips and a band round the back
  const mask = kit.mat(purple, 0, 0.5);
  const ez = faceZ(headR, 0.12, 0.015) - 0.012;
  for (const side of [-1, 1]) {
    kit.put(head, kit.torus(0.07, 0.032), mask, [side * 0.12, 0.015, ez], [0, -side * 0.35, 0], [1.15, 1, 1]);
    kit.put(head, kit.cone(0.04, 0.1, 6), mask, [side * 0.215, 0.04, faceZ(headR, 0.215, 0.04, 0.0)], [0, 0, -side * 1.3]);
  }
  rod(kit, head, new THREE.Vector3(-0.06, 0.02, ez - 0.01), new THREE.Vector3(0.06, 0.02, ez - 0.01), 0.025, mask);
  kit.put(head, kit.torus(headR * 1.1, 0.024, Math.PI), mask, [0, 0.02, 0], [Math.PI / 2, 0, 0]);
  return b;
}

// ---------------------------------------------------------------------------
// Carolina — Rainha do Gelo original (vestido branco e prateado, coroa de cristais, cabelo loiro apanhado em carrapito,
// flocos de neve a cair à volta dela)
// ---------------------------------------------------------------------------

function flakeShape(): THREE.ShapeGeometry {
  const s = new THREE.Shape();
  const n = 6;
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? 0.055 : 0.02;
    if (i === 0) s.moveTo(Math.sin(a) * r, Math.cos(a) * r);
    else s.lineTo(Math.sin(a) * r, Math.cos(a) * r);
  }
  s.closePath();
  return new THREE.ShapeGeometry(s);
}

function buildCarolina(): CharacterModel {
  const white = 0xf7f9ff;
  const b = biped({ skin: 0xf6d2b8, top: white, sleeve: 0xeef1f8, legs: white, shoes: 0xe4e6ee, hips: white });
  const { kit, body, model } = b;
  const silver = kit.mat(0xc4cad6, 0.05, 0.3, 0.6);
  const sparkle = kit.mat(0xffffff, 0.7, 0.3);
  // long bell skirt with silver bands
  kit.put(body, kit.cyl(0.22, 0.5, 0.78, 24), white, [0, 0.41, 0]);
  kit.put(body, kit.cyl(0.5, 0.52, 0.06, 24), silver, [0, 0.05, 0]);
  kit.put(body, kit.cyl(0.395, 0.4, 0.035, 24), silver, [0, 0.33, 0]);
  kit.put(body, kit.torus(0.235, 0.03), silver, [0, 0.84, 0], [Math.PI / 2, 0, 0]);
  // silver bodice lines + sleeve cuffs
  for (const side of [-1, 1]) {
    kit.put(body, kit.box(0.025, 0.36, 0.02), silver, [side * 0.07, 1.06, chestZ(1.06, side * 0.07, 0.005)], [0, 0, side * 0.25]);
  }
  for (const arm of b.arms!) kit.put(arm, kit.cyl(0.07, 0.07, 0.05, 12), silver, [0, -0.46, 0]);
  // snowflake brooch on the chest
  const brooch = kit.put(body, flakeShape(), kit.mat(0xffffff, 0.6, 0.3, 0.2), [0, 1.2, chestZ(1.2, 0, 0.012)], [0, Math.PI, 0], [1.4, 1.4, 1]);
  brooch.castShadow = false;
  // little sparkles scattered on the skirt
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + (i % 2) * 0.3;
    const y = 0.15 + (i % 3) * 0.17;
    const r = 0.5 - (y - 0.02) * 0.36 + 0.005;
    kit.put(body, new THREE.OctahedronGeometry(0.025), sparkle, [Math.sin(a) * r, y, Math.cos(a) * r]);
  }
  // silver necklace
  kit.put(body, kit.torus(0.16, 0.012), silver, [0, 1.31, -0.02], [Math.PI / 2 + 0.35, 0, 0]);
  // honey-blonde hair gathered in a bun (no braid, no cape), two short locks by the face (Telmo 2026-12-08: loira)
  const hair = 0xe3b95c;
  hairCap(b, hair, 0.35, Math.PI * 0.56, 1.08);
  putHair(b, kit.sph(0.16, 16, 12), hair, [0, 0.2, 0.32]);
  putHair(b, kit.torus(0.09, 0.035), hair, [0, 0.2, 0.27], [0.4, 0, 0]);
  for (const side of [-1, 1]) putHair(b, kit.cyl(0.045, 0.035, 0.26, 8), hair, [side * 0.3, -0.12, -0.06], [0, 0, side * 0.12]);
  // crown of ice crystals: silver band + clear crystal spikes, tallest at the front
  const crown = gearGroup(b);
  kit.put(crown, kit.torus(0.27, 0.02), silver, [0, 0.25, 0.02], [Math.PI / 2, 0, 0]);
  const ice = new THREE.MeshStandardMaterial({ color: 0xe8f6ff, emissive: 0xcfeeff, emissiveIntensity: 0.35, roughness: 0.15, metalness: 0.3 });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 10;
    const front = Math.max(0, -Math.cos(a));
    const h = 0.07 + front * front * 0.13;
    kit.put(crown, kit.cone(0.032, h, 5), ice, [Math.sin(a) * 0.27, 0.25 + h / 2, 0.02 + Math.cos(a) * 0.27]);
  }
  kit.put(crown, kit.cone(0.04, 0.24, 6), ice, [0, 0.37, -0.25]);
  kit.put(crown, kit.sph(0.035, 10, 8), kit.mat(0xffffff, 0.8, 0.2, 0.3), [0, 0.28, -0.275]);
  // snowflakes slowly falling around her (animated just before each render, no update hook needed)
  const flakeGeo = flakeShape();
  const flakeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 0.6,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const N = 14;
  for (let i = 0; i < N; i++) {
    const f = new THREE.Mesh(flakeGeo, flakeMat);
    const r = 0.45 + ((i * 37) % 10) / 30;
    const a0 = (i / N) * Math.PI * 2;
    const speed = 0.16 + ((i * 13) % 7) / 60;
    const phase = ((i * 0.37) % 1 + 1) % 1;
    const place = (t: number) => {
      const k = (t * speed + phase) % 1;
      const a = a0 + t * 0.25;
      f.position.set(Math.cos(a) * r, 2.35 - k * 2.2, Math.sin(a) * r);
      f.rotation.set(t * 0.7 + i, t * 1.1 + i, 0);
      const s = k > 0.9 ? (1 - k) * 10 : 1; // melt away near the ground
      f.scale.setScalar(Math.max(0.05, s) * (0.8 + (i % 3) * 0.2));
    };
    place(0);
    f.onBeforeRender = () => {
      place(performance.now() / 1000);
      f.updateMatrixWorld();
    };
    f.castShadow = false;
    f.raycast = () => {};
    model.add(f);
  }
  return b;
}

// ---------------------------------------------------------------------------

export const MORE_A: CharacterDef[] = [
  { id: 'extraterrestre', name: 'Zuca', label: 'Extraterrestre', build: buildAlien },
  { id: 'futebolista', name: 'João', label: 'Futebolista', build: buildJoao, boy: true },
  { id: 'policia', name: 'Bernardo', label: 'Polícia', build: buildBernardo, boy: true },
  { id: 'cozinheira', name: 'Matilde', label: 'Cozinheira', build: buildMatilde },
  { id: 'mecanico', name: 'Salvador', label: 'Mecânico', build: buildSalvador, boy: true },
  { id: 'professora', name: 'Marta', label: 'Professora', build: buildMarta },
  { id: 'super-heroi', name: 'Vicente', label: 'Super-herói', build: buildVicente, boy: true },
  { id: 'rainha-gelo', name: 'Carolina', label: 'Rainha do Gelo', build: buildCarolina },
];

registerCharacters(MORE_A, {
  futebolista: { color: 0x7b3fe4, trunks: true },
  policia: { color: 0x1f2f5a, trunks: true },
  cozinheira: { color: 0xe8453c },
  mecanico: { color: 0x2f5fb3, trunks: true },
  professora: { color: 0x2a9d8f },
  'super-heroi': { color: 0xff7a1a, trunks: true },
  'rainha-gelo': { color: 0xd9d4f0 },
});
