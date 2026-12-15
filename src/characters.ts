import * as THREE from 'three';

/**
 * The 12 original playable characters, built only from Three.js primitives.
 * All designs and names are original (no Disney / "KPop Demon Hunters" / other IP).
 */

export interface CharacterModel {
  /** Whole model. Origin at the feet (y = 0), facing -Z, total height ≈ 2.0–2.4 m (unicorn may be ≈ 1.8 m tall, ≈ 2 m long along Z). */
  model: THREE.Group;
  /** The part that bobs up/down while walking (usually everything above the legs). Must be a child of model. */
  body: THREE.Object3D;
  /** Legs that swing with rotation.x around their top (hip pivot). phase 0 and 1 swing in opposition. */
  legs: { pivot: THREE.Object3D; phase: 0 | 1 }[];
  /** Human-shaped characters: shoulder-pivot arms (swimming strokes). */
  arms?: THREE.Object3D[];
  /** Swimsuit version: stays upright in the water with a float ring (unicorn). */
  floatUpright?: boolean;
}

export interface CharacterDef {
  id: string;
  name: string;
  label: string;
  build(): CharacterModel;
  /** A boy: the narrator says "simpático", "magoado"… (main.ts isBoy). */
  boy?: boolean;
}

type V3 = [number, number, number];

/** Per-character material + geometry cache, plus a helper to place shadow-casting meshes. */
class Kit {
  private readonly mats = new Map<string, THREE.MeshStandardMaterial>();
  private readonly geos = new Map<string, THREE.BufferGeometry>();

  mat(color: number, glow = 0, rough = 0.75, metal = 0): THREE.MeshStandardMaterial {
    const key = `${color}|${glow}|${rough}|${metal}`;
    let m = this.mats.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({
        color,
        roughness: rough,
        metalness: metal,
        emissive: glow > 0 ? color : 0x000000,
        emissiveIntensity: glow,
      });
      this.mats.set(key, m);
    }
    return m;
  }

  private geo<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
    let g = this.geos.get(key);
    if (!g) {
      g = make();
      this.geos.set(key, g);
    }
    return g as T;
  }

  sph(r: number, w = 18, h = 14): THREE.SphereGeometry {
    return this.geo(`s${r}|${w}|${h}`, () => new THREE.SphereGeometry(r, w, h));
  }
  cyl(rt: number, rb: number, h: number, seg = 14): THREE.CylinderGeometry {
    return this.geo(`c${rt}|${rb}|${h}|${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
  }
  cone(r: number, h: number, seg = 12): THREE.ConeGeometry {
    return this.geo(`k${r}|${h}|${seg}`, () => new THREE.ConeGeometry(r, h, seg));
  }
  box(x: number, y: number, z: number): THREE.BoxGeometry {
    return this.geo(`b${x}|${y}|${z}`, () => new THREE.BoxGeometry(x, y, z));
  }
  torus(r: number, t: number, arc = Math.PI * 2): THREE.TorusGeometry {
    return this.geo(`t${r}|${t}|${arc}`, () => new THREE.TorusGeometry(r, t, 8, 24, arc));
  }
  /** Sphere cap (top part), for hair. */
  cap(r: number, theta: number): THREE.SphereGeometry {
    return this.geo(`h${r}|${theta}`, () => new THREE.SphereGeometry(r, 20, 12, 0, Math.PI * 2, 0, theta));
  }

  put(
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material | number,
    pos: V3 = [0, 0, 0],
    rot?: V3,
    scale?: V3,
  ): THREE.Mesh {
    const m = new THREE.Mesh(geo, typeof mat === 'number' ? this.mat(mat) : mat);
    m.position.set(pos[0], pos[1], pos[2]);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    if (scale) m.scale.set(scale[0], scale[1], scale[2]);
    m.castShadow = true;
    parent.add(m);
    return m;
  }
}

// ---------------------------------------------------------------------------
// Shared chibi biped
// ---------------------------------------------------------------------------

const HIP = 0.74;
const SHOULDER_Y = 1.28;
const NECK_Y = 1.36;

interface BipedOpts {
  skin: number;
  top: number;
  legs: number;
  shoes: number;
  hips?: number;
  /** Arm colour (full sleeve). Defaults to skin. */
  sleeve?: number;
  /** Only a short sleeve at the shoulder, the rest of the arm is skin. */
  shortSleeve?: boolean;
  headR?: number;
  eye?: number;
  eyeSize?: number;
  legR?: number;
  boots?: { color: number; h: number };
  /** Arm spread (radians outwards). */
  armSpread?: number;
}

interface Biped extends CharacterModel {
  kit: Kit;
  skin: number;
  head: THREE.Group;
  headR: number;
  armL: THREE.Group;
  armR: THREE.Group;
}

/** Hand position inside an arm group. */
const HAND: V3 = [0, -0.55, 0];

function biped(o: BipedOpts): Biped {
  const kit = new Kit();
  const model = new THREE.Group();
  const body = new THREE.Group();
  model.add(body);

  const legR = o.legR ?? 0.085;
  const legs: CharacterModel['legs'] = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Object3D();
    pivot.position.set(side * 0.12, HIP, 0);
    model.add(pivot);
    kit.put(pivot, kit.cyl(legR, legR, 0.66), o.legs, [0, -0.33, 0]);
    if (o.boots) {
      const r = legR + 0.018;
      const boot = kit.put(pivot, kit.cyl(r, r, o.boots.h), o.boots.color, [0, -HIP + 0.06 + o.boots.h / 2, 0]);
      boot.userData.isShoe = true;
    }
    const shoe = kit.put(pivot, kit.box(0.17, 0.11, 0.27), o.shoes, [0, -HIP + 0.055, -0.04]);
    shoe.userData.isShoe = true;
    legs.push({ pivot, phase: side < 0 ? 0 : 1 });
  }

  // hips + torso
  kit.put(body, kit.cyl(0.24, 0.23, 0.18), o.hips ?? o.legs, [0, 0.78, 0]);
  kit.put(body, kit.cyl(0.2, 0.25, 0.58), o.top, [0, 1.06, 0]);

  // arms (pivot at the shoulder)
  const spread = o.armSpread ?? 0.18;
  const arms: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.26, SHOULDER_Y, 0);
    arm.rotation.z = side * spread;
    body.add(arm);
    const armColor = o.shortSleeve ? o.skin : o.sleeve ?? o.skin;
    kit.put(arm, kit.cyl(0.065, 0.06, 0.5), armColor, [0, -0.25, 0]);
    if (o.shortSleeve && o.sleeve !== undefined) {
      kit.put(arm, kit.cyl(0.09, 0.085, 0.2), o.sleeve, [0, -0.07, 0]);
    }
    kit.put(arm, kit.sph(0.08), o.skin, HAND);
    arms.push(arm);
  }

  // head
  const headR = o.headR ?? 0.34;
  const head = new THREE.Group();
  head.position.set(0, NECK_Y + headR - 0.03, 0);
  body.add(head);
  kit.put(head, kit.sph(headR, 24, 18), o.skin);

  // face (on -Z)
  const k = headR / 0.34;
  const es = (o.eyeSize ?? 1) * 0.055 * k;
  const ex = 0.12 * k;
  const ez = -Math.sqrt(headR * headR - ex * ex) + 0.03;
  const eyeMat = kit.mat(o.eye ?? 0x2b1d3d, 0, 0.3);
  const shine = kit.mat(0xffffff, 0.6, 0.3);
  const cheek = kit.mat(0xff8fa8, 0, 0.9);
  for (const side of [-1, 1]) {
    kit.put(head, kit.sph(es, 12, 10), eyeMat, [side * ex, 0.01, ez], undefined, [1, 1.3, 0.7]);
    kit.put(head, kit.sph(es * 0.35, 8, 6), shine, [side * ex + es * 0.35, 0.01 + es * 0.5, ez - es * 0.5]);
    kit.put(head, kit.sph(0.05 * k, 10, 8), cheek, [side * 0.2 * k, -0.08 * k, ez + 0.05], undefined, [1, 0.6, 0.5]);
  }
  kit.put(
    head,
    kit.torus(0.045 * k, 0.013 * k, Math.PI),
    kit.mat(0xb03a5a, 0, 0.6),
    [0, -0.1 * k, -Math.sqrt(headR * headR - (0.12 * k) ** 2) + 0.004],
    [0, 0, Math.PI],
  );

  return { model, body, legs, kit, head, headR, skin: o.skin, armL: arms[0], armR: arms[1], arms };
}

/** Point an arm (shoulder pivot) along a direction given in body space. */
function aim(arm: THREE.Object3D, x: number, y: number, z: number): void {
  arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(x, y, z).normalize());
}

/** Hand position of an arm, in its parent's (body) space. */
function handPos(arm: THREE.Object3D): THREE.Vector3 {
  arm.updateMatrix();
  return new THREE.Vector3(...HAND).applyMatrix4(arm.matrix);
}

/** Thin cylinder between two points (parent space). */
function rod(
  kit: Kit,
  parent: THREE.Object3D,
  a: THREE.Vector3,
  b: THREE.Vector3,
  r: number,
  mat: THREE.Material | number,
): THREE.Mesh {
  const d = b.clone().sub(a);
  const m = kit.put(parent, kit.cyl(r, r, d.length(), 6), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}

/** Tag a mesh as stock hair so salon cut/dye can hide it (`WearableDef.replacesHair`). */
function asHair(m: THREE.Mesh): THREE.Mesh {
  m.userData.isHair = true;
  return m;
}

/** Hair piece on the head (same args as kit.put, always tagged isHair). */
function putHair(
  b: Biped,
  geo: THREE.BufferGeometry,
  color: number,
  pos?: V3,
  rot?: V3,
  scale?: V3,
): THREE.Mesh {
  return asHair(b.kit.put(b.head, geo, color, pos, rot, scale));
}

/** Hair cap over the head, tilted back so the face stays clear. */
function hairCap(b: Biped, color: number, tilt = 0.35, theta = Math.PI * 0.56, grow = 1.07): THREE.Mesh {
  return putHair(b, b.kit.cap(b.headR * grow, theta), color, [0, 0.01, 0.0], [tilt, 0, 0]);
}

/** Long hair falling down the back. */
function hairBack(b: Biped, color: number, len = 0.6, width = 0.32): THREE.Mesh {
  return putHair(b, b.kit.cyl(width, width * 0.85, len, 16), color, [0, -len / 2 + 0.08, 0.12], undefined, [1, 1, 0.7]);
}

// ---------------------------------------------------------------------------
// 1. Princesa
// ---------------------------------------------------------------------------

function buildPrincesa(): CharacterModel {
  const dress = 0xb68cf0;
  const pink = 0xff7fbf;
  const b = biped({ skin: 0xffd9bf, top: dress, legs: 0xffd9bf, shoes: 0xff7fbf, hips: dress });
  const { kit, body, head } = b;
  // long skirt (bell shape) + pink sash
  kit.put(body, kit.cyl(0.22, 0.44, 0.72, 20), dress, [0, 0.44, 0]);
  kit.put(body, kit.cyl(0.43, 0.46, 0.06, 20), pink, [0, 0.1, 0]);
  kit.put(body, kit.torus(0.235, 0.04), pink, [0, 0.84, 0], [Math.PI / 2, 0, 0]);
  kit.put(body, kit.sph(0.06), pink, [0, 0.86, -0.25]);
  // puffy sleeves
  for (const side of [-1, 1]) kit.put(body, kit.sph(0.12), 0xd9bfff, [side * 0.27, 1.28, 0]);
  // hair: dark curly with side curls
  const hair = 0x5a2e1a;
  hairCap(b, hair);
  hairBack(b, hair, 0.75, 0.3);
  for (const side of [-1, 1]) putHair(b, kit.sph(0.11), hair, [side * 0.3, -0.2, 0.04]);
  // tiara: gold band + three points + pink gem
  const gold = kit.mat(0xffd34d, 0.15, 0.3, 0.6);
  kit.put(head, kit.torus(0.24, 0.025), gold, [0, 0.27, 0.03], [Math.PI / 2 + 0.3, 0, 0]);
  for (const [x, h] of [[-0.1, 0.09], [0, 0.14], [0.1, 0.09]] as const) {
    kit.put(head, kit.cone(0.035, h, 6), gold, [x, 0.27 + h / 2 + 0.01, -0.21 + Math.abs(x) * 0.3]);
  }
  kit.put(head, kit.sph(0.045), kit.mat(0xff3d9a, 0.4, 0.2), [0, 0.3, -0.24]);
  return b;
}

// ---------------------------------------------------------------------------
// 2. Unicórnio
// ---------------------------------------------------------------------------

const RAINBOW = [0xff5a5a, 0xffa53d, 0xffe14d, 0x6bd96b, 0x4db8ff, 0xa77bff];

function buildUnicornio(): CharacterModel {
  const kit = new Kit();
  const model = new THREE.Group();
  const body = new THREE.Group();
  model.add(body);
  const white = 0xfdf8ff;
  const hoof = 0xc8a8ff;

  const legs: CharacterModel['legs'] = [];
  const LEG_TOP = 0.72;
  for (const [x, z, phase] of [
    [-0.17, -0.38, 0], // front-left
    [0.17, -0.38, 1], // front-right
    [-0.17, 0.38, 1], // back-left
    [0.17, 0.38, 0], // back-right
  ] as const) {
    const pivot = new THREE.Object3D();
    pivot.position.set(x, LEG_TOP, z);
    model.add(pivot);
    kit.put(pivot, kit.cyl(0.085, 0.075, 0.64), white, [0, -0.32, 0]);
    kit.put(pivot, kit.cyl(0.095, 0.1, 0.12), hoof, [0, -LEG_TOP + 0.06, 0]);
    legs.push({ pivot, phase });
  }

  // barrel body
  kit.put(body, kit.sph(0.4, 24, 18), white, [0, 0.95, 0], undefined, [0.95, 0.85, 1.35]);
  // neck + head
  kit.put(body, kit.cyl(0.15, 0.2, 0.55), white, [0, 1.3, -0.45], [-0.55, 0, 0]);
  const head = new THREE.Group();
  head.position.set(0, 1.55, -0.68);
  body.add(head);
  kit.put(head, kit.sph(0.28, 22, 16), white, [0, 0, 0], undefined, [0.95, 1, 1.05]);
  kit.put(head, kit.sph(0.19, 18, 14), 0xffe4f0, [0, -0.1, -0.22], undefined, [1, 0.85, 1]);
  // nostrils
  for (const side of [-1, 1]) kit.put(head, kit.sph(0.025, 8, 6), 0xd98aa8, [side * 0.07, -0.08, -0.39]);
  // eyes on the front
  const eyeMat = kit.mat(0x2b1d3d, 0, 0.3);
  const shine = kit.mat(0xffffff, 0.6, 0.3);
  for (const side of [-1, 1]) {
    kit.put(head, kit.sph(0.055, 12, 10), eyeMat, [side * 0.13, 0.07, -0.22], undefined, [1, 1.3, 0.7]);
    kit.put(head, kit.sph(0.02, 8, 6), shine, [side * 0.13 + 0.02, 0.1, -0.26]);
    kit.put(head, kit.sph(0.045, 10, 8), 0xff9fc0, [side * 0.2, -0.04, -0.17], undefined, [1, 0.6, 0.5]);
    // ears
    kit.put(head, kit.cone(0.06, 0.16, 8), white, [side * 0.14, 0.27, 0.04], [0, 0, -side * 0.3]);
  }
  // golden spiral-ish horn
  const gold = kit.mat(0xffd34d, 0.2, 0.3, 0.5);
  kit.put(head, kit.cone(0.06, 0.38, 10), gold, [0, 0.36, -0.1], [-0.45, 0, 0]);
  kit.put(head, kit.torus(0.05, 0.015), gold, [0, 0.24, -0.05], [Math.PI / 2 - 0.45, 0, 0]);

  // rainbow mane down the neck
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    kit.put(
      body,
      kit.sph(0.12 - t * 0.02, 12, 10),
      RAINBOW[i],
      [0, 1.82 - t * 0.55, -0.62 + t * 0.42],
    );
  }
  // rainbow tail
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    kit.put(body, kit.sph(0.11 - t * 0.03, 12, 10), RAINBOW[i], [0, 1.1 - t * 0.5, 0.6 + Math.sin(t * 2.2) * 0.22]);
  }
  // expose the head so accessories (hats, face paint, necklaces) sit on it
  return Object.assign({ model, body, legs }, { head, headR: 0.28 });
}

// ---------------------------------------------------------------------------
// 3–5. Trio de cantoras K-pop caçadoras de monstros
// ---------------------------------------------------------------------------

interface IdolStyle {
  hair: number;
  neon: number;
  skin: number;
}

/** Shared stage outfit: white cropped jacket with neon trim, neon skirt and tall boots. */
function idolBase(s: IdolStyle): Biped {
  const jacket = 0xf7f4ff;
  const b = biped({
    skin: s.skin,
    top: jacket,
    sleeve: jacket,
    legs: s.skin,
    shoes: 0x2a2440,
    hips: s.neon,
    boots: { color: 0x2a2440, h: 0.36 },
  });
  const { kit, body } = b;
  // pleated stage skirt
  kit.put(body, kit.cyl(0.25, 0.36, 0.26, 16), s.neon, [0, 0.66, 0]);
  // neon trim (belt + collar) and a gold star badge
  const glow = kit.mat(s.neon, 0.5, 0.4);
  kit.put(body, kit.torus(0.235, 0.025), glow, [0, 0.85, 0], [Math.PI / 2, 0, 0]);
  kit.put(body, kit.torus(0.19, 0.03), glow, [0, 1.33, 0], [Math.PI / 2, 0, 0]);
  kit.put(body, kit.cone(0.05, 0.08, 5), kit.mat(0xffd34d, 0.3, 0.3, 0.5), [0.1, 1.15, -0.235], [Math.PI / 2, 0, 0]);
  return b;
}

/** Bia: pink twin buns, glowing headset microphone. */
function buildBia(): CharacterModel {
  const s = { hair: 0xff6fb8, neon: 0xff3d9a, skin: 0xffe0c7 };
  const b = idolBase(s);
  const { kit, head } = b;
  hairCap(b, s.hair, 0.3);
  hairBack(b, s.hair, 0.35, 0.3);
  for (const side of [-1, 1]) {
    putHair(b, kit.sph(0.13), s.hair, [side * 0.24, 0.27, 0.06]);
    kit.put(head, kit.torus(0.08, 0.02), kit.mat(0xffffff, 0.3), [side * 0.22, 0.2, 0.06], [Math.PI / 2, 0, 0]);
  }
  // headset: band over the head, arm to the mouth, glowing mic tip
  const dark = kit.mat(0x2a2440, 0, 0.4);
  kit.put(head, kit.sph(0.07, 10, 8), dark, [0.35, -0.02, 0], undefined, [0.6, 1, 1]);
  const tip = new THREE.Vector3(0.1, -0.15, -0.36);
  rod(kit, head, new THREE.Vector3(0.36, -0.04, -0.03), tip, 0.014, dark);
  kit.put(head, kit.sph(0.04, 10, 8), kit.mat(s.neon, 0.9), [tip.x, tip.y, tip.z]);
  return b;
}

/** Valentina: aqua high ponytail, glowing ribbon wand. */
function buildNina(): CharacterModel {
  const s = { hair: 0x2ad4d4, neon: 0x16b8ff, skin: 0xf1c7a3 };
  const b = idolBase(s);
  const { kit, body, head, armR } = b;
  hairCap(b, s.hair, 0.3);
  // fringe
  putHair(b, kit.sph(0.12), s.hair, [-0.12, 0.22, -0.24], undefined, [1.2, 0.6, 0.8]);
  // high ponytail
  kit.put(head, kit.torus(0.06, 0.025), kit.mat(0xffffff, 0.3), [0, 0.3, 0.22], [0.5, 0, 0]);
  putHair(b, kit.sph(0.13), s.hair, [0, 0.25, 0.36], undefined, [0.9, 1, 1]);
  putHair(b, kit.cone(0.13, 0.65, 12), s.hair, [0, -0.1, 0.42], [Math.PI - 0.15, 0, 0]);
  // glowing ribbon wand in the right hand
  aim(armR, 0.35, -0.75, -0.55);
  const hand = handPos(armR);
  const top = hand.clone().add(new THREE.Vector3(0.05, 0.3, -0.12));
  rod(kit, body, hand.clone().add(new THREE.Vector3(0, -0.04, 0)), top, 0.018, 0xe8e8ff);
  const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.1, 0.018, 64, 6, 2, 3), kit.mat(s.neon, 1.0, 0.3));
  knot.position.copy(top).add(new THREE.Vector3(0, 0.08, 0));
  knot.castShadow = true;
  body.add(knot);
  return b;
}

/** Inês: violet bob with fringe, star clip, handheld microphone. */
function buildInes(): CharacterModel {
  const s = { hair: 0x8a4dff, neon: 0xb14dff, skin: 0xc98e64 };
  const b = idolBase(s);
  const { kit, body, head, armR } = b;
  // bob: cap + rounded volume at the back and sides (face stays clear)
  hairCap(b, s.hair, 0.4, Math.PI * 0.58, 1.08);
  putHair(b, kit.sph(0.36, 20, 14), s.hair, [0, -0.06, 0.12], undefined, [1.08, 0.8, 0.8]);
  // straight fringe
  putHair(b, kit.cyl(0.3, 0.3, 0.1, 20), s.hair, [0, 0.2, -0.06], [0.35, 0, 0], [1, 1, 0.95]);
  // star clip
  kit.put(head, kit.cone(0.07, 0.06, 5), kit.mat(0xffd34d, 0.4, 0.3, 0.5), [-0.24, 0.2, -0.24], [Math.PI / 2, 0, 0.3]);
  // microphone held up in front of the chin
  aim(armR, -0.25, -0.35, -0.7);
  const hand = handPos(armR);
  const micTop = hand.clone().add(new THREE.Vector3(-0.02, 0.2, -0.04));
  rod(kit, body, hand.clone().add(new THREE.Vector3(0, -0.05, 0)), micTop, 0.03, 0x2a2440);
  kit.put(body, kit.sph(0.065, 12, 10), kit.mat(s.neon, 0.8, 0.3), [micTop.x, micTop.y + 0.03, micTop.z]);
  return b;
}

// ---------------------------------------------------------------------------
// 6. Extraterrestre
// ---------------------------------------------------------------------------

function buildAlien(): CharacterModel {
  const skin = 0x7fe0b8;
  const suit = 0xc9c3ff;
  const b = biped({
    skin,
    top: suit,
    sleeve: suit,
    legs: suit,
    shoes: 0x6a5acd,
    headR: 0.42,
    eye: 0x10131f,
    eyeSize: 1.8,
  });
  const { kit, body, head, headR } = b;
  // shiny belt + star
  kit.put(body, kit.torus(0.235, 0.03), kit.mat(0xb0b8c8, 0, 0.3, 0.7), [0, 0.86, 0], [Math.PI / 2, 0, 0]);
  kit.put(body, kit.cone(0.06, 0.06, 5), kit.mat(0xffd34d, 0.4, 0.3, 0.5), [0, 1.12, -0.235], [Math.PI / 2, 0, 0]);
  // antennae with glowing tips
  const glow = kit.mat(0xfff06b, 0.9, 0.3);
  for (const side of [-1, 1]) {
    const a = new THREE.Group();
    a.position.set(side * 0.16, headR - 0.04, 0);
    a.rotation.z = -side * 0.35;
    head.add(a);
    kit.put(a, kit.cyl(0.02, 0.025, 0.3, 6), skin, [0, 0.15, 0]);
    kit.put(a, kit.sph(0.06, 12, 10), glow, [0, 0.32, 0]);
    // little pointed ears
    kit.put(head, kit.cone(0.07, 0.18, 8), skin, [side * 0.42, 0.02, 0], [0, 0, -side * 1.3]);
  }
  // freckle spots on top of the head
  for (const [x, y, z] of [[0.1, 0.36, 0.12], [-0.15, 0.33, 0.18], [0.02, 0.3, 0.28]] as const) {
    kit.put(head, kit.sph(0.04, 8, 6), 0x4fc49a, [x, y, z]);
  }
  return b;
}

// ---------------------------------------------------------------------------
// 7. Guerreira (~1500 d.C.)
// ---------------------------------------------------------------------------

function buildGuerreira(): CharacterModel {
  const tunic = 0xc0392b;
  const leather = 0x7a4a26;
  const steel = 0xb8c2cc;
  const b = biped({
    skin: 0xf2c9a0,
    top: tunic,
    sleeve: 0xe8dcc0,
    legs: 0x4a5a3a,
    shoes: leather,
    hips: tunic,
    boots: { color: leather, h: 0.3 },
  });
  const { kit, body, head, armR } = b;
  // tunic skirt + leather belt with buckle
  kit.put(body, kit.cyl(0.25, 0.34, 0.3, 16), tunic, [0, 0.64, 0]);
  kit.put(body, kit.torus(0.24, 0.035), leather, [0, 0.84, 0], [Math.PI / 2, 0, 0]);
  kit.put(body, kit.box(0.08, 0.07, 0.03), kit.mat(0xffd34d, 0, 0.3, 0.6), [0, 0.84, -0.27]);
  // golden diamond emblem + laced collar
  kit.put(body, kit.box(0.13, 0.13, 0.02), 0xf4d35e, [0, 1.12, -0.225], [0, 0, Math.PI / 4]);
  kit.put(body, kit.torus(0.19, 0.03), 0xe8dcc0, [0, 1.33, 0], [Math.PI / 2, 0, 0]);
  // brown braid at the back + simple steel cap with brim
  const hair = 0x6b3a1e;
  hairCap(b, hair, 0.35);
  putHair(b, kit.cyl(0.07, 0.04, 0.55, 8), hair, [0, -0.35, 0.3], [0.25, 0, 0]);
  kit.put(head, kit.sph(0.05, 8, 6), 0xffd34d, [0, -0.63, 0.37]);
  const metal = kit.mat(steel, 0, 0.35, 0.6);
  kit.put(head, kit.cap(0.37, Math.PI * 0.42), metal, [0, 0.06, 0.02], [0.2, 0, 0]);
  kit.put(head, kit.torus(0.3, 0.03), metal, [0, 0.13, 0.02], [Math.PI / 2 + 0.2, 0, 0]);
  kit.put(head, kit.cone(0.035, 0.12, 6), metal, [0, 0.45, 0]);
  // round wooden shield on the back
  const wood = 0xa86a3a;
  kit.put(body, kit.cyl(0.3, 0.3, 0.05, 20), wood, [0, 1.05, 0.29], [Math.PI / 2, 0, 0]);
  kit.put(body, kit.torus(0.3, 0.025), metal, [0, 1.05, 0.31]);
  kit.put(body, kit.sph(0.07, 12, 8), metal, [0, 1.05, 0.33], undefined, [1, 1, 0.6]);
  // small wooden practice sword held up
  aim(armR, 0.3, -0.85, -0.45);
  const sword = new THREE.Group();
  sword.position.copy(handPos(armR));
  sword.rotation.x = -0.35;
  body.add(sword);
  kit.put(sword, kit.box(0.07, 0.48, 0.03), 0xd9b380, [0, 0.3, 0]);
  kit.put(sword, kit.cone(0.035, 0.06, 4), 0xd9b380, [0, 0.57, 0], [0, Math.PI / 4, 0]);
  kit.put(sword, kit.box(0.2, 0.045, 0.06), leather, [0, 0.06, 0]);
  return b;
}

// ---------------------------------------------------------------------------
// 8. Voleibolista
// ---------------------------------------------------------------------------

function buildVoleibol(): CharacterModel {
  const shirt = 0xff8a1f;
  const navy = 0x1f3a7a;
  const b = biped({
    skin: 0xe0ac7e,
    top: shirt,
    sleeve: shirt,
    shortSleeve: true,
    legs: 0xe0ac7e,
    shoes: 0xffffff,
    hips: navy,
  });
  const { kit, body, head, armL } = b;
  // shorts
  kit.put(body, kit.cyl(0.25, 0.27, 0.16, 16), navy, [0, 0.66, 0]);
  // number 7 on the chest (white bars) + side stripe
  const white = kit.mat(0xffffff, 0.1);
  kit.put(body, kit.box(0.16, 0.045, 0.02), white, [0, 1.2, -0.226]);
  kit.put(body, kit.box(0.045, 0.24, 0.02), white, [-0.02, 1.07, -0.232], [0, 0, 0.35]);
  // knee pads
  for (const leg of b.legs) kit.put(leg.pivot, kit.cyl(0.1, 0.1, 0.1, 12), 0xffffff, [0, -0.34, 0]);
  // hair: dark ponytail + yellow headband
  const hair = 0x2a1a12;
  hairCap(b, hair, 0.3);
  kit.put(head, kit.torus(0.335, 0.03), 0xffe14d, [0, 0.12, 0.02], [Math.PI / 2 + 0.3, 0, 0]);
  putHair(b, kit.sph(0.1), hair, [0, 0.18, 0.36]);
  putHair(b, kit.cone(0.1, 0.45, 10), hair, [0, -0.08, 0.42], [Math.PI - 0.25, 0, 0]);
  // ball held in the left hand
  aim(armL, -0.2, -0.7, -0.55);
  const bp = handPos(armL).add(new THREE.Vector3(0.06, 0.02, -0.12));
  const ball = kit.put(body, kit.sph(0.15, 18, 14), 0xffffff, [bp.x, bp.y, bp.z]);
  kit.put(ball, kit.torus(0.15, 0.018), 0x2b7bff, [0, 0, 0]);
  kit.put(ball, kit.torus(0.15, 0.018), 0xffd400, [0, 0, 0], [0, Math.PI / 2, 0]);
  return b;
}

// ---------------------------------------------------------------------------
// 9. Bailarina
// ---------------------------------------------------------------------------

function buildBailarina(): CharacterModel {
  const leo = 0xff9ecf;
  const tights = 0xffe3ef;
  const b = biped({
    skin: 0xffdcc4,
    top: leo,
    legs: tights,
    shoes: 0xff7fbf,
    hips: leo,
    legR: 0.075,
    armSpread: 0.3,
  });
  const { kit, body, head, armL } = b;
  // layered tutu
  kit.put(body, kit.cyl(0.43, 0.45, 0.06, 24), 0xffc4e1, [0, 0.74, 0]);
  kit.put(body, kit.cyl(0.38, 0.41, 0.06, 24), 0xffd9eb, [0, 0.8, 0]);
  kit.put(body, kit.cyl(0.32, 0.34, 0.05, 24), 0xffc4e1, [0, 0.85, 0]);
  // little bow on the chest
  for (const side of [-1, 1]) {
    kit.put(body, kit.cone(0.05, 0.1, 8), 0xff5aa8, [side * 0.05, 1.2, -0.215], [0, 0, side * Math.PI / 2], [1, 1, 0.4]);
  }
  // one arm up in a graceful curve
  armL.rotation.z = -2.6;
  // hair: golden-brown with a bun and a ribbon
  const hair = 0xb87333;
  hairCap(b, hair, 0.4, Math.PI * 0.58);
  putHair(b, kit.sph(0.13), hair, [0, 0.33, 0.12]);
  kit.put(head, kit.torus(0.11, 0.025), kit.mat(0xff5aa8), [0, 0.28, 0.1], [Math.PI / 2 - 0.4, 0, 0]);
  return b;
}

// ---------------------------------------------------------------------------
// 10. Karateca
// ---------------------------------------------------------------------------

function buildKarateca(): CharacterModel {
  const gi = 0xfbfbf7;
  const skin = 0xf0c39a;
  const b = biped({
    skin,
    top: gi,
    sleeve: gi,
    legs: gi,
    shoes: skin,
    hips: gi,
    legR: 0.1,
  });
  const { kit, body, head } = b;
  // gi jacket lower half + crossed lapels
  kit.put(body, kit.cyl(0.26, 0.29, 0.22, 16), gi, [0, 0.74, 0]);
  const lapel = kit.mat(0xd8d8d0);
  kit.put(body, kit.box(0.05, 0.38, 0.02), lapel, [-0.07, 1.16, -0.222], [0, 0, 0.42]);
  kit.put(body, kit.box(0.05, 0.38, 0.02), lapel, [0.07, 1.16, -0.222], [0, 0, -0.42]);
  kit.put(body, kit.cone(0.1, 0.22, 3), skin, [0, 1.25, -0.2], [Math.PI, 0, 0], [1, 1, 0.25]);
  // orange karate belt: snug wrap + square knot + long hanging tails (reads as faixa, not a hoop/pouch)
  const belt = 0xff8c1a;
  kit.put(body, kit.torus(0.255, 0.022), belt, [0, 0.88, 0], [Math.PI / 2, 0, 0]);
  // square knot (two overlapping flat loops) at the front (−Z)
  kit.put(body, kit.box(0.11, 0.055, 0.04), belt, [-0.035, 0.9, -0.26], [0, 0, 0.4]);
  kit.put(body, kit.box(0.11, 0.055, 0.04), belt, [0.035, 0.9, -0.26], [0, 0, -0.4]);
  kit.put(body, kit.box(0.05, 0.05, 0.04), belt, [0, 0.875, -0.28]);
  // long flat tails hanging down the front
  kit.put(body, kit.box(0.05, 0.42, 0.018), belt, [-0.045, 0.64, -0.29], [0.12, 0, 0.1]);
  kit.put(body, kit.box(0.05, 0.38, 0.018), belt, [0.055, 0.66, -0.29], [0.1, 0, -0.12]);
  // spiky black hair + red forehead band with side knot (not a full ring under the chin)
  const hair = 0x1a1a22;
  hairCap(b, hair, 0.4);
  for (const [x, z, rx, rz] of [
    [0, -0.12, -0.6, 0],
    [-0.15, -0.05, -0.3, 0.5],
    [0.15, -0.05, -0.3, -0.5],
    [0, 0.12, 0.3, 0],
  ] as const) {
    putHair(b, kit.cone(0.1, 0.22, 6), hair, [x, 0.33, z], [rx, 0, rz]);
  }
  const red = 0xe23b3b;
  // forehead strap only (arc across the front) — kids read “faixa de karate”
  kit.put(head, kit.torus(0.34, 0.032, Math.PI * 1.15), red, [0, 0.12, -0.02], [Math.PI / 2 + 0.2, 0, Math.PI]);
  // knot + short tails on the left side
  kit.put(head, kit.box(0.07, 0.06, 0.05), red, [-0.32, 0.1, 0.05]);
  kit.put(head, kit.box(0.04, 0.14, 0.02), red, [-0.34, 0.0, 0.08], [0.3, 0, 0.2]);
  kit.put(head, kit.box(0.04, 0.12, 0.02), red, [-0.3, 0.01, 0.1], [0.25, 0, -0.15]);
  return b;
}

// ---------------------------------------------------------------------------
// 11. Astronauta
// ---------------------------------------------------------------------------

function buildAstronauta(): CharacterModel {
  const suit = 0xf4f6fb;
  const trim = 0xff7a3d;
  const trim2 = 0x4d7cff;
  const b = biped({
    skin: 0xf6cfae,
    top: suit,
    sleeve: suit,
    legs: suit,
    shoes: 0xc9d0dc,
    hips: 0xdfe4ee,
    legR: 0.1,
    boots: { color: 0xdfe4ee, h: 0.24 },
  });
  const { kit, body, head, headR } = b;
  // chunky boots (wide soles) + orange knee bands
  for (const leg of b.legs) {
    kit.put(leg.pivot, kit.box(0.22, 0.08, 0.32), 0x8a94a8, [0, -HIP + 0.04, -0.04]);
    kit.put(leg.pivot, kit.cyl(0.115, 0.115, 0.06, 14), trim, [0, -0.36, 0]);
  }
  // puffy suit lower half, belt with orange trim
  kit.put(body, kit.cyl(0.26, 0.27, 0.2, 16), suit, [0, 0.76, 0]);
  kit.put(body, kit.torus(0.25, 0.035), trim, [0, 0.87, 0], [Math.PI / 2, 0, 0]);
  // chest control panel (coloured buttons) + generic star patch
  kit.put(body, kit.box(0.2, 0.13, 0.04), 0xdfe4ee, [0.04, 1.03, -0.235]);
  kit.put(body, kit.sph(0.025, 8, 6), kit.mat(0xff5a5a, 0.6), [-0.02, 1.03, -0.26]);
  kit.put(body, kit.sph(0.025, 8, 6), kit.mat(0x6bd96b, 0.6), [0.04, 1.03, -0.26]);
  kit.put(body, kit.sph(0.025, 8, 6), kit.mat(0x4db8ff, 0.6), [0.1, 1.03, -0.26]);
  kit.put(body, kit.cyl(0.06, 0.06, 0.02, 16), trim2, [-0.1, 1.2, -0.225], [Math.PI / 2, 0, 0]);
  kit.put(body, kit.cone(0.045, 0.03, 5), kit.mat(0xffd34d, 0.4, 0.3, 0.5), [-0.1, 1.2, -0.24], [-Math.PI / 2, 0, 0]);
  // life-support backpack with a blue stripe and two little tanks
  kit.put(body, kit.box(0.4, 0.5, 0.18), 0xe6e9f0, [0, 1.08, 0.3]);
  kit.put(body, kit.box(0.41, 0.06, 0.19), trim2, [0, 1.2, 0.3]);
  for (const side of [-1, 1]) kit.put(body, kit.cyl(0.05, 0.05, 0.36, 10), 0xb8c2cc, [side * 0.13, 1.06, 0.41]);
  // neck ring
  kit.put(body, kit.torus(0.22, 0.05), kit.mat(0xb8c2cc, 0, 0.35, 0.6), [0, 1.37, 0], [Math.PI / 2, 0, 0]);
  // arm trims + chunky gloves
  for (const arm of [b.armL, b.armR]) {
    kit.put(arm, kit.cyl(0.075, 0.075, 0.05, 12), trim, [0, -0.3, 0]);
    kit.put(arm, kit.cyl(0.085, 0.08, 0.08, 12), trim2, [0, -0.48, 0]);
    kit.put(arm, kit.sph(0.1, 14, 10), 0xdfe4ee, HAND);
  }
  // short brown hair under the helmet
  hairCap(b, 0x7a4a2a, 0.4, Math.PI * 0.5);
  // clear bubble helmet (face visible) with a gold sun visor pushed up and a small antenna
  const glass = new THREE.MeshStandardMaterial({
    color: 0xcfe8ff,
    roughness: 0.05,
    metalness: 0.1,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  const bubble = new THREE.Mesh(kit.sph(headR * 1.32, 28, 20), glass);
  bubble.position.set(0, 0.02, 0);
  bubble.renderOrder = 2;
  head.add(bubble);
  const gold = kit.mat(0xffc93d, 0.15, 0.2, 0.7);
  kit.put(head, kit.cap(headR * 1.35, Math.PI * 0.3), gold, [0, 0.02, 0], [0.3, 0, 0]);
  kit.put(head, kit.torus(headR * 1.18, 0.04), kit.mat(0xdfe4ee, 0, 0.4, 0.3), [0, -0.2, 0], [Math.PI / 2, 0, 0]);
  kit.put(head, kit.cyl(0.012, 0.012, 0.22, 6), 0xb8c2cc, [0.26, 0.42, 0.12], [0, 0, -0.3]);
  kit.put(head, kit.sph(0.035, 10, 8), kit.mat(0xff5a5a, 0.9), [0.3, 0.53, 0.12]);
  return b;
}

// ---------------------------------------------------------------------------
// 12. Alice (País das Maravilhas) — based on Tenniel's own colouring in "The Nursery Alice" (1890, public domain)
// ---------------------------------------------------------------------------

function buildAlice(): CharacterModel {
  const yellow = 0xf6c73a;
  const white = 0xfdfcf6;
  const blue = 0x2f62d8;
  const b = biped({
    skin: 0xffdcc4,
    top: yellow,
    sleeve: yellow,
    shortSleeve: true,
    legs: 0xfdfcf6,
    shoes: 0x1c1c24,
    hips: yellow,
    legR: 0.075,
  });
  const { kit, body, head, armL } = b;
  // striped stockings
  for (const leg of b.legs) {
    for (let i = 0; i < 5; i++) kit.put(leg.pivot, kit.cyl(0.079, 0.079, 0.04, 12), blue, [0, -0.6 + i * 0.09, 0]);
  }
  // knee-length yellow skirt + puff sleeves
  kit.put(body, kit.cyl(0.23, 0.42, 0.5, 20), yellow, [0, 0.6, 0]);
  for (const side of [-1, 1]) kit.put(body, kit.sph(0.11), yellow, [side * 0.27, 1.27, 0]);
  // white pinafore: bib on the chest, straps with frills, apron over the front of the skirt
  const apron = new THREE.MeshStandardMaterial({ color: white, roughness: 0.85, side: THREE.DoubleSide });
  kit.put(body, new THREE.CylinderGeometry(0.218, 0.243, 0.3, 16, 1, true, Math.PI * 0.72, Math.PI * 0.56), apron, [0, 1.1, 0]);
  for (const side of [-1, 1]) {
    kit.put(body, kit.box(0.06, 0.04, 0.4), apron, [side * 0.12, 1.33, 0]);
    kit.put(body, kit.sph(0.07, 10, 8), apron, [side * 0.17, 1.31, -0.12], undefined, [1, 0.5, 1]);
  }
  const front = Math.PI;
  const w = Math.PI * 0.9;
  kit.put(body, new THREE.CylinderGeometry(0.245, 0.435, 0.46, 20, 1, true, front - w / 2, w), apron, [0, 0.6, 0]);
  kit.put(body, kit.torus(0.235, 0.03), apron, [0, 0.86, 0], [Math.PI / 2, 0, 0]);
  // apron bow at the back
  for (const side of [-1, 1]) {
    kit.put(body, kit.cone(0.07, 0.14, 8), apron, [side * 0.07, 0.86, 0.26], [0, 0, side * Math.PI / 2], [1, 1, 0.4]);
  }
  // long blonde hair with side locks
  const hair = 0xf2d16b;
  hairCap(b, hair, 0.35, Math.PI * 0.57, 1.08);
  hairBack(b, hair, 0.9, 0.33);
  for (const side of [-1, 1]) {
    putHair(b, kit.cyl(0.08, 0.06, 0.5, 10), hair, [side * 0.3, -0.25, 0.02], [0, 0, side * 0.08]);
  }
  // blue hair ribbon (band) + bow on top
  kit.put(head, kit.torus(0.355, 0.028), blue, [0, 0.16, 0.03], [Math.PI / 2 + 0.55, 0, 0]);
  for (const side of [-1, 1]) {
    kit.put(head, kit.cone(0.08, 0.16, 8), blue, [side * 0.1, 0.36, 0.12], [0.4, 0, side * Math.PI / 2], [1, 1, 0.5]);
  }
  kit.put(head, kit.sph(0.045, 10, 8), blue, [0, 0.36, 0.11]);
  // small teacup (with saucer) in the left hand
  aim(armL, -0.25, -0.7, -0.6);
  const cp = handPos(armL).add(new THREE.Vector3(0.02, 0.07, -0.04));
  const cupMat = kit.mat(0xffffff, 0, 0.35);
  kit.put(body, kit.cyl(0.08, 0.08, 0.015, 16), cupMat, [cp.x, cp.y, cp.z]);
  kit.put(body, kit.cyl(0.055, 0.04, 0.07, 14), cupMat, [cp.x, cp.y + 0.045, cp.z]);
  kit.put(body, kit.cyl(0.05, 0.05, 0.01, 14), 0xa0522d, [cp.x, cp.y + 0.075, cp.z]);
  kit.put(body, kit.torus(0.025, 0.008), cupMat, [cp.x + 0.065, cp.y + 0.045, cp.z]);
  kit.put(body, kit.torus(0.057, 0.008), 0x4d8cff, [cp.x, cp.y + 0.07, cp.z], [Math.PI / 2, 0, 0]);
  return b;
}

// ---------------------------------------------------------------------------

export const CHARACTERS: CharacterDef[] = [
  { id: 'princesa', name: 'Emma', label: 'Princesa', build: buildPrincesa },
  { id: 'unicornio', name: 'Estrela', label: 'Unicórnio', build: buildUnicornio },
  { id: 'cantora-bia', name: 'Bia', label: 'Cantora K-pop', build: buildBia },
  { id: 'cantora-nina', name: 'Valentina', label: 'Cantora K-pop', build: buildNina },
  { id: 'cantora-ines', name: 'Inês', label: 'Cantora K-pop', build: buildInes },
  { id: 'alice', name: 'Alice', label: 'País das Maravilhas', build: buildAlice },
  { id: 'guerreira', name: 'Íris', label: 'Guerreira', build: buildGuerreira },
  { id: 'voleibolista', name: 'Maria', label: 'Voleibolista', build: buildVoleibol },
  { id: 'bailarina', name: 'Clara', label: 'Bailarina', build: buildBailarina },
  { id: 'karateca', name: 'Tomás', label: 'Karateca', build: buildKarateca, boy: true },
  { id: 'astronauta', name: 'Vega', label: 'Astronauta', build: buildAstronauta },
];
// Zuca (extraterrestre) moved to "Mais personagens" (characters-more-a.ts); old saves with his id still load.

/** Extra characters ("Mais personagens", characters-more-*.ts) register here so characterById finds them. */
export const EXTRA_CHARACTERS: CharacterDef[] = [];
export function registerCharacters(defs: CharacterDef[], swim?: Record<string, { color: number; trunks?: boolean }>): void {
  for (const d of defs) if (!EXTRA_CHARACTERS.some((e) => e.id === d.id)) EXTRA_CHARACTERS.push(d);
  if (swim) Object.assign(SWIM, swim);
}

export function characterById(id: string): CharacterDef {
  return CHARACTERS.find((c) => c.id === id) ?? EXTRA_CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
}

// ---------------------------------------------------------------------------
// Swimsuits (pool): same head, hair and accessories on a swimsuit body in the character's colour
// ---------------------------------------------------------------------------

const SWIM: Record<string, { color: number; trunks?: boolean }> = {
  princesa: { color: 0xb68cf0 },
  'cantora-bia': { color: 0xff5fa2 },
  'cantora-nina': { color: 0x4db8ff },
  'cantora-ines': { color: 0xffb53d },
  extraterrestre: { color: 0xc9c3ff },
  guerreira: { color: 0xc0392b },
  voleibolista: { color: 0x1f8ef1 },
  bailarina: { color: 0xffa8d0 },
  karateca: { color: 0x2f9e44, trunks: true },
  astronauta: { color: 0xff7a3d },
  alice: { color: 0xf6c73a },
};

/** Shop outfits (S04): kids' clothes on a fresh body, same head/hair as the chosen character. */
export type ShopOutfitId =
  | 'srv-vestido'
  | 'srv-casaco'
  | 'srv-calcoes'
  | 'srv-jardineiras'
  | 'srv-arcoiris'
  | 'srv-noite'
  /** Season 2 clothes of an age (not sold): furs in the age of the cave people (Character.setEra). */
  | 'era-peles'
  /** Mesopotâmia: a long wool dress in tiers, a shawl over one shoulder, a headband. */
  | 'era-sumeria'
  /** Antigo Egito: a long white linen dress, a broad collar of coloured beads, a golden belt. */
  | 'era-egito'
  /** Grécia Antiga: a white chiton to the ankles with a blue Greek-key border, a golden belt, sandals. */
  | 'era-grecia'
  /** Império Romano: a long saffron stola with a wine-red hem, a wine-red palla over the shoulder, a golden cord. */
  | 'era-roma'
  /** China imperial: a hanfu — a pink jacket crossed over at the front (white collar), a long pale skirt, a red sash. */
  | 'era-china'
  /** Bagdade (Idade de Ouro árabe): a long turquoise tunic with a golden hem, a short plum waistcoat, an orange sash. */
  | 'era-arabe'
  /** Vikings: a long blue wool dress, a red apron dress held by two round golden brooches with beads between, a green cloak with a fur collar. */
  | 'era-viking'
  /** Idade Média: a long sky-blue kirtle to the feet, a red sleeveless surcoat over it with a golden hem, a golden girdle worn low. */
  | 'era-medieval';

const SHOP_OUTFITS: Record<
  ShopOutfitId,
  {
    top: number;
    sleeve: number;
    legs: number;
    shoes: number;
    hips: number;
    shortSleeve?: boolean;
    /** Bare legs (her own skin), e.g. the cave people's tunic. */
    bareLegs?: boolean;
    decorate: (b: Biped) => void;
  }
> = {
  'srv-vestido': {
    top: 0xff6b9d,
    sleeve: 0xffc9c9,
    legs: 0xffd9bf,
    shoes: 0xff922b,
    hips: 0xff6b9d,
    shortSleeve: true,
    decorate(b) {
      // flared pink dress + white sash + little flower
      b.kit.put(b.body, b.kit.cyl(0.22, 0.48, 0.75, 20), 0xff6b9d, [0, 0.42, 0]);
      b.kit.put(b.body, b.kit.cyl(0.26, 0.26, 0.08, 16), 0xffffff, [0, 0.88, 0]);
      b.kit.put(b.body, b.kit.sph(0.06), 0xffe066, [0.12, 1.15, -0.22]);
      for (const side of [-1, 1]) b.kit.put(b.body, b.kit.sph(0.11), 0xffc9c9, [side * 0.27, 1.28, 0]);
    },
  },
  'srv-casaco': {
    top: 0x4dabf7,
    sleeve: 0x4dabf7,
    legs: 0x364fc7,
    shoes: 0x212529,
    hips: 0x364fc7,
    decorate(b) {
      // blue jacket over white shirt + yellow buttons
      b.kit.put(b.body, b.kit.cyl(0.22, 0.26, 0.55, 16), 0xffffff, [0, 1.08, 0]);
      b.kit.put(b.body, b.kit.box(0.52, 0.55, 0.38), 0x4dabf7, [0, 1.1, 0.02]);
      for (const y of [1.25, 1.1, 0.95]) b.kit.put(b.body, b.kit.sph(0.035), 0xffe066, [0, y, -0.2]);
      b.kit.put(b.body, b.kit.box(0.48, 0.08, 0.4), 0x228be6, [0, 0.82, 0]); // hem
    },
  },
  'srv-calcoes': {
    top: 0x51cf66,
    sleeve: 0x51cf66,
    legs: 0xffd9bf,
    shoes: 0xe03131,
    hips: 0xff922b,
    shortSleeve: true,
    decorate(b) {
      // green tee + orange shorts + white stripes
      b.kit.put(b.body, b.kit.cyl(0.24, 0.26, 0.28, 14), 0xff922b, [0, 0.72, 0]);
      b.kit.put(b.body, b.kit.cyl(0.255, 0.255, 0.05, 14), 0xffffff, [0, 0.86, 0]);
      for (const side of [-1, 1]) b.kit.put(b.body, b.kit.box(0.08, 0.35, 0.42), 0xffffff, [side * 0.12, 1.15, 0]);
    },
  },
  'srv-jardineiras': {
    top: 0xffffff,
    sleeve: 0xff6b6b,
    legs: 0xfab005,
    shoes: 0x7048e8,
    hips: 0xfab005,
    shortSleeve: true,
    decorate(b) {
      // yellow dungarees (bib + straps + front pocket) over a red-and-white striped tee
      for (const y of [0.98, 1.12, 1.26]) b.kit.put(b.body, b.kit.cyl(0.235, 0.235, 0.05, 16), 0xff6b6b, [0, y, 0]);
      b.kit.put(b.body, b.kit.box(0.34, 0.3, 0.1), 0xfab005, [0, 1.02, -0.2]);
      b.kit.put(b.body, b.kit.box(0.16, 0.1, 0.04), 0xf08c00, [0, 1.0, -0.26]);
      for (const side of [-1, 1]) {
        b.kit.put(b.body, b.kit.box(0.07, 0.42, 0.5), 0xfab005, [side * 0.13, 1.2, 0]);
        b.kit.put(b.body, b.kit.sph(0.03), 0x7048e8, [side * 0.13, 1.18, -0.26]);
      }
    },
  },
  'srv-arcoiris': {
    top: 0xff6b6b,
    sleeve: 0x845ef7,
    legs: 0x1c7ed6,
    shoes: 0xffffff,
    hips: 0x1c7ed6,
    decorate(b) {
      // rainbow jumper (coloured rings) over blue trousers
      const bands = [0xff6b6b, 0xff922b, 0xffd43b, 0x51cf66, 0x339af0, 0x845ef7];
      bands.forEach((c, i) => b.kit.put(b.body, b.kit.cyl(0.255 - i * 0.008, 0.255 - i * 0.008, 0.1, 16), c, [0, 0.84 + i * 0.09, 0]));
      b.kit.put(b.body, b.kit.cyl(0.14, 0.16, 0.06, 14), 0xffffff, [0, 1.38, 0]); // collar
    },
  },
  'era-peles': {
    top: 0x8b5a2b,
    sleeve: 0x8b5a2b,
    legs: 0x8b5a2b,
    shoes: 0x5c3a22,
    hips: 0x8b5a2b,
    shortSleeve: true,
    bareLegs: true,
    decorate(b) {
      // Telmo 2026-12-09: "menos índios, mais homens das cavernas" — a rough fur tunic to the knees with a ragged hem,
      // a fur strap over one shoulder (the other one bare), a rope belt and shaggy tufts; no spots, no neat collar
      const fur = 0x8b5a2b;
      const dark = 0x6b4423;
      const light = 0xa8774a;
      b.kit.put(b.body, b.kit.cyl(0.24, 0.4, 0.62), fur, [0, 0.66, 0]);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + (i % 3) * 0.12;
        const h = 0.1 + (i % 3) * 0.05;
        b.kit.put(b.body, b.kit.cone(0.07, h, 4), i % 3 ? fur : dark, [Math.sin(a) * 0.36, 0.35 - h / 2 + 0.02, Math.cos(a) * 0.36], [Math.PI, 0, 0]);
      }
      b.kit.put(b.body, b.kit.sph(0.12, 8, 6), b.skin, [0.17, 1.3, 0]); // the bare shoulder
      b.kit.put(b.body, b.kit.box(0.14, 0.5, 0.44), fur, [-0.08, 1.2, 0], [0, 0, -0.5]); // the strap
      b.kit.put(b.body, b.kit.cyl(0.255, 0.255, 0.05, 12), 0x5c4630, [0, 0.92, 0]); // rope belt
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.4;
        b.kit.put(b.body, b.kit.sph(0.06, 5, 3), i % 2 ? light : dark, [Math.sin(a) * 0.33, 0.5 + (i % 3) * 0.12, Math.cos(a) * 0.33]);
      }
    },
  },
  'era-sumeria': {
    top: 0xefe0bf,
    sleeve: 0xefe0bf,
    legs: 0xefe0bf,
    shoes: 0x8a6a44,
    hips: 0xefe0bf,
    shortSleeve: true,
    decorate(b) {
      // Sumerian look (statues of Ur and Mari, ~2500 BC): a long wool dress in stacked tiers, a shawl with a red border
      // over the left shoulder, a red sash; no fringes
      const wool = 0xefe0bf;
      const tier = 0xdccaa2;
      for (let i = 0; i < 4; i++) {
        const y = 0.78 - i * 0.2;
        const r0 = 0.24 + i * 0.06;
        b.kit.put(b.body, b.kit.cyl(r0, r0 + 0.07, 0.21, 16), i % 2 ? tier : wool, [0, y, 0]);
        b.kit.put(b.body, b.kit.cyl(r0 + 0.075, r0 + 0.075, 0.03, 16), 0xc9b48a, [0, y - 0.1, 0]);
      }
      b.kit.put(b.body, b.kit.box(0.16, 0.56, 0.46), wool, [0.08, 1.18, 0], [0, 0, 0.5]); // the shawl over the left shoulder
      b.kit.put(b.body, b.kit.box(0.17, 0.05, 0.47), 0xb03a2e, [0.2, 0.96, 0], [0, 0, 0.5]); // its red border
      b.kit.put(b.body, b.kit.cyl(0.255, 0.255, 0.06, 14), 0xb03a2e, [0, 0.92, 0]); // sash
    },
  },
  'era-egito': {
    top: 0xf5efe0,
    sleeve: 0xf5efe0,
    legs: 0xf5efe0,
    shoes: 0xc9a46b,
    hips: 0xf5efe0,
    shortSleeve: true,
    decorate(b) {
      // Egyptian look (tomb paintings, ~2500 BC): a long straight dress of white linen, a broad collar of blue, gold and
      // red beads over the shoulders, a golden belt; reed sandals
      b.kit.put(b.body, b.kit.cyl(0.25, 0.34, 0.92, 18), 0xf5efe0, [0, 0.43, 0]);
      b.kit.put(b.body, b.kit.cyl(0.255, 0.255, 0.06, 16), 0xf2c94c, [0, 0.9, 0]);
      [[0.31, 0x2f6fb3], [0.26, 0xf2c94c], [0.21, 0xb03a2e]].forEach(([r, c], i) => {
        b.kit.put(b.body, b.kit.cyl(r, r, 0.035, 18), c, [0, 1.36 + i * 0.012, 0]);
      });
    },
  },
  'era-grecia': {
    top: 0xf8f5ee,
    sleeve: 0xf8f5ee,
    legs: 0xf8f5ee,
    shoes: 0xa0703f,
    hips: 0xf8f5ee,
    shortSleeve: true,
    decorate(b) {
      // Ancient Greek look: a long white chiton gathered at the waist with a golden cord, a blue band with gold at the
      // hem (the Greek key), sandals; a fold falling from the shoulder
      b.kit.put(b.body, b.kit.cyl(0.26, 0.38, 0.92, 18), 0xf8f5ee, [0, 0.43, 0]);
      b.kit.put(b.body, b.kit.cyl(0.385, 0.39, 0.08, 18), 0x2f5fb3, [0, 0.03, 0]);
      b.kit.put(b.body, b.kit.cyl(0.375, 0.378, 0.025, 18), 0xf2c94c, [0, 0.09, 0]);
      b.kit.put(b.body, b.kit.cyl(0.255, 0.255, 0.05, 16), 0xf2c94c, [0, 0.9, 0]);
      b.kit.put(b.body, b.kit.box(0.14, 0.5, 0.05), 0xefe9dc, [-0.16, 1.15, -0.2], [0, 0, -0.35]);
    },
  },
  'era-roma': {
    top: 0xefcf84,
    sleeve: 0xefcf84,
    legs: 0xefcf84,
    shoes: 0x8a5a2b,
    hips: 0xefcf84,
    shortSleeve: true,
    decorate(b) {
      // Roman look (wall paintings of Pompeii, ~70 AD): a long stola in a warm saffron colour with a wine-red band at
      // the hem, a wine-red palla (shawl) over the left shoulder and across to the right hip, a golden cord; sandals
      b.kit.put(b.body, b.kit.cyl(0.26, 0.37, 0.92, 18), 0xefcf84, [0, 0.43, 0]);
      b.kit.put(b.body, b.kit.cyl(0.375, 0.38, 0.09, 18), 0x9c2f2f, [0, 0.03, 0]);
      b.kit.put(b.body, b.kit.cyl(0.255, 0.255, 0.05, 16), 0xf2c94c, [0, 0.9, 0]);
      b.kit.put(b.body, b.kit.box(0.6, 0.16, 0.5), 0x9c2f2f, [0, 1.16, 0], [0, 0, -0.62]);
    },
  },
  'era-china': {
    top: 0xf06595,
    sleeve: 0xf06595,
    legs: 0xffdeeb,
    shoes: 0x8a2b4a,
    hips: 0xffdeeb,
    decorate(b) {
      // Han-style hanfu (paintings and figurines of the Han dynasty, ~100 AD): a long pale-pink skirt to the feet with a
      // deeper hem, a broad red sash tied at the waist with its ends hanging in front, a pink jacket whose white collar
      // crosses over the chest (left over right, as it should be)
      b.kit.put(b.body, b.kit.cyl(0.27, 0.4, 0.92, 18), 0xffdeeb, [0, 0.43, 0]);
      b.kit.put(b.body, b.kit.cyl(0.405, 0.41, 0.09, 18), 0xd6336c, [0, 0.03, 0]);
      b.kit.put(b.body, b.kit.cyl(0.27, 0.275, 0.14, 16), 0xc92a2a, [0, 0.92, 0]);
      b.kit.put(b.body, b.kit.box(0.07, 0.36, 0.03), 0xc92a2a, [0.06, 0.7, -0.3], [0, 0, 0.12]);
      b.kit.put(b.body, b.kit.box(0.07, 0.3, 0.03), 0xc92a2a, [-0.03, 0.72, -0.3], [0, 0, -0.1]);
      b.kit.put(b.body, b.kit.box(0.07, 0.46, 0.04), 0xffffff, [0.05, 1.27, -0.27], [0, 0, -0.6]);
      b.kit.put(b.body, b.kit.box(0.07, 0.3, 0.04), 0xffffff, [-0.08, 1.32, -0.265], [0, 0, 0.6]);
    },
  },
  'era-arabe': {
    top: 0x2bb3a6,
    sleeve: 0x2bb3a6,
    legs: 0xf8e1b5,
    shoes: 0xc92a2a,
    hips: 0x2bb3a6,
    decorate(b) {
      // Abbasid Baghdad (book paintings of the 13th c. — the Maqamat of al-Wasiti): a long turquoise tunic to the feet
      // with a golden embroidered band at the hem and round the neck, a short plum waistcoat edged in gold, a broad
      // orange sash wound round the waist with its end hanging at the side; light trousers and red pointed slippers
      b.kit.put(b.body, b.kit.cyl(0.26, 0.38, 0.92, 18), 0x2bb3a6, [0, 0.43, 0]);
      b.kit.put(b.body, b.kit.cyl(0.385, 0.39, 0.1, 18), 0xf2c94c, [0, 0.03, 0]);
      b.kit.put(b.body, b.kit.cyl(0.27, 0.275, 0.15, 16), 0xe8590c, [0, 0.9, 0]);
      b.kit.put(b.body, b.kit.box(0.09, 0.4, 0.03), 0xe8590c, [0.2, 0.66, -0.2], [0, 0.6, 0.08]);
      b.kit.put(b.body, b.kit.box(0.5, 0.42, 0.04), 0x9c2f6b, [0, 1.17, 0.24]);
      for (const s of [-1, 1]) {
        b.kit.put(b.body, b.kit.box(0.13, 0.42, 0.04), 0x9c2f6b, [s * 0.18, 1.17, -0.25]);
        b.kit.put(b.body, b.kit.box(0.025, 0.42, 0.045), 0xf2c94c, [s * 0.115, 1.17, -0.255]);
      }
      b.kit.put(b.body, b.kit.box(0.16, 0.04, 0.03), 0xf2c94c, [0, 1.38, -0.27]);
    },
  },
  'era-viking': {
    top: 0x4f86c6,
    sleeve: 0x4f86c6,
    legs: 0x4f86c6,
    shoes: 0x6b4a2b,
    hips: 0x4f86c6,
    decorate(b) {
      // Viking women's dress (the finds of Birka and Hedeby, ~900 AD): a long blue wool dress to the feet, over it a red
      // apron dress (smokkr) from the chest to below the knee, held at the front by two round golden "tortoise" brooches
      // with a string of coloured glass beads hanging between them; a warm green wool cloak on the back with a fur collar
      b.kit.put(b.body, b.kit.cyl(0.26, 0.4, 0.92, 18), 0x4f86c6, [0, 0.43, 0]);
      b.kit.put(b.body, b.kit.cyl(0.405, 0.41, 0.06, 18), 0x2f5f9a, [0, 0.02, 0]);
      b.kit.put(b.body, b.kit.cyl(0.215, 0.335, 0.8, 18), 0xb8372b, [0, 0.95, 0]);
      for (const s of [-1, 1]) {
        b.kit.put(b.body, b.kit.box(0.06, 0.2, 0.03), 0xb8372b, [s * 0.11, 1.4, -0.2]); // the straps
        b.kit.put(b.body, b.kit.sph(0.055, 10, 6), b.kit.mat(0xd4a83a, 0.15, 0.4, 0.6), [s * 0.11, 1.27, -0.235], undefined, [1, 1.25, 0.55]);
      }
      const beads = [0xc0392b, 0x2f5fa8, 0xf2c94c, 0x2b8a3e, 0xc0392b];
      beads.forEach((c, i) => {
        const t = (i + 1) / 6;
        b.kit.put(b.body, b.kit.sph(0.02, 6, 4), c, [-0.11 + t * 0.22, 1.24 - Math.sin(t * Math.PI) * 0.06, -0.245]);
      });
      b.kit.put(b.body, b.kit.box(0.5, 0.78, 0.04), 0x2f6b45, [0, 0.98, 0.27]);
      b.kit.put(b.body, b.kit.cyl(0.2, 0.24, 0.1, 14), 0xe9dcc0, [0, 1.38, 0.02]);
    },
  },
  'era-medieval': {
    top: 0x5b9bd5,
    sleeve: 0x5b9bd5,
    legs: 0x5b9bd5,
    shoes: 0x5c3a1a,
    hips: 0x5b9bd5,
    decorate(b) {
      // High-medieval dress (manuscript paintings of the 13th–14th c.): a long sky-blue kirtle with tight sleeves down to
      // the feet; over it a red sideless surcoat from the shoulders to below the knee with a golden band at the hem and
      // round the neck; a thin golden girdle worn low on the hips with its end hanging in front
      b.kit.put(b.body, b.kit.cyl(0.26, 0.4, 0.92, 18), 0x5b9bd5, [0, 0.43, 0]);
      b.kit.put(b.body, b.kit.cyl(0.405, 0.41, 0.05, 18), 0x3f7fbf, [0, 0.02, 0]);
      b.kit.put(b.body, b.kit.cyl(0.225, 0.345, 0.86, 18), 0xb8322b, [0, 0.93, 0]);
      b.kit.put(b.body, b.kit.cyl(0.35, 0.352, 0.06, 18), 0xe0b13a, [0, 0.52, 0]);
      b.kit.put(b.body, b.kit.cyl(0.2, 0.22, 0.06, 14), 0xe0b13a, [0, 1.37, 0]);
      b.kit.put(b.body, b.kit.cyl(0.285, 0.29, 0.04, 16), 0xf2c94c, [0, 0.82, 0]);
      b.kit.put(b.body, b.kit.box(0.04, 0.32, 0.02), 0xf2c94c, [0.05, 0.64, -0.3], [0, 0, 0.05]);
    },
  },
  'srv-noite': {
    top: 0x364fc7,
    sleeve: 0x364fc7,
    legs: 0xffd9bf,
    shoes: 0xffd43b,
    hips: 0x364fc7,
    decorate(b) {
      // long navy dress sprinkled with golden stars + golden belt
      b.kit.put(b.body, b.kit.cyl(0.22, 0.52, 0.9, 20), 0x364fc7, [0, 0.36, 0]);
      b.kit.put(b.body, b.kit.cyl(0.235, 0.235, 0.06, 16), 0xffd43b, [0, 0.86, 0]);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        const y = 0.2 + (i % 3) * 0.2;
        const r = 0.5 - (y - 0.2) * 0.35 + 0.02;
        b.kit.put(b.body, b.kit.sph(0.035, 8, 6), b.kit.mat(0xffd43b, 0.5, 0.4), [Math.sin(a) * r, y, Math.cos(a) * r]);
      }
    },
  },
};

/** Faceless shop mannequin wearing a shop outfit (clothes shop display, full size, faces −Z). */
export function buildOutfitMannequin(outfit: ShopOutfitId): THREE.Group {
  const look = SHOP_OUTFITS[outfit];
  const b = biped({
    skin: 0xf1e4d8,
    top: look.top,
    sleeve: look.sleeve,
    legs: look.legs,
    shoes: look.shoes,
    hips: look.hips,
    shortSleeve: look.shortSleeve,
  });
  look.decorate(b);
  // plain egg head (no face) so it reads as a shop dummy, not a person
  const at = b.head.position.clone();
  b.body.remove(b.head);
  b.kit.put(b.body, b.kit.sph(0.3, 16, 12), 0xf1e4d8, [at.x, at.y, at.z], undefined, [0.9, 1.1, 0.9]);
  return b.model;
}

export function shopOutfitIds(): ShopOutfitId[] {
  return (Object.keys(SHOP_OUTFITS) as ShopOutfitId[]).filter((k) => !k.startsWith('era-')); // the ages' clothes aren't sold
}

export function isShopOutfit(kind: string): kind is ShopOutfitId {
  return kind in SHOP_OUTFITS;
}

/** Kids' shop clothes: same head/hair, new body (no helmet/sword from guerreira body props). */
export function buildShopOutfit(id: string, outfit: ShopOutfitId): CharacterModel {
  const orig = characterById(id).build() as CharacterModel & Partial<Biped>;
  if (!orig.head || orig.skin === undefined || !orig.headR) {
    // unicorn etc.: keep the body, wear the outfit as a blanket coat on the back + a colourful bow on the mane tip
    const look = SHOP_OUTFITS[outfit];
    const main = look.top === 0xffffff ? look.hips : look.top; // white tee under dungarees → show the dungarees
    const coat = new THREE.MeshStandardMaterial({ color: main, roughness: 0.7 });
    const edge = new THREE.MeshStandardMaterial({ color: look.sleeve === main ? look.hips : look.sleeve, roughness: 0.7 });
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.07, 0.72), coat);
    back.position.set(0, 1.3, 0.05);
    orig.body.add(back);
    for (const side of [-1, 1]) {
      const drape = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.72), coat);
      drape.position.set(side * 0.37, 1.13, 0.05);
      orig.body.add(drape);
      const hem = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.74), edge);
      hem.position.set(side * 0.38, 0.96, 0.05);
      orig.body.add(hem);
    }
    const bow = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshStandardMaterial({ color: 0xff6b9d }));
    bow.scale.set(1.4, 0.5, 0.8);
    bow.position.set(0, 1.6, -0.6);
    orig.body.add(bow);
    return orig;
  }
  const look = SHOP_OUTFITS[outfit];
  const b = biped({
    skin: orig.skin,
    top: look.top,
    sleeve: look.sleeve,
    legs: look.bareLegs ? orig.skin : look.legs,
    shoes: look.shoes,
    hips: look.hips,
    shortSleeve: look.shortSleeve,
    headR: orig.headR,
  });
  look.decorate(b);
  b.body.remove(b.head);
  const head = orig.head;
  head.removeFromParent();
  head.position.copy(b.head.position);
  b.body.add(head);
  b.head = head;
  // drop helmets / visors / armour on the head (shop clothes = civilian look)
  stripHeadGear(head);
  return b;
}

/** Remove metallic / hard-hat gear so a shop outfit never keeps a knight helmet. */
function stripHeadGear(head: THREE.Object3D): void {
  const drop: THREE.Object3D[] = [];
  head.traverse((o) => {
    if (o === head) return;
    if (o.userData.headGear) {
      drop.push(o); // hats / helmets of the extra characters (characters-more-*.ts)
      return;
    }
    if (!(o instanceof THREE.Mesh)) return;
    const m = o.material as THREE.MeshStandardMaterial;
    if (!m || !('metalness' in m)) return;
    if (m.metalness >= 0.25 || (m.color && m.color.getHex() >= 0xa0a8b0 && m.color.getHex() <= 0xd0d8e0)) {
      drop.push(o);
    }
  });
  for (const o of drop) o.removeFromParent();
}

/**
 * The character in swimwear. Non-human shapes (the unicorn) keep their body and get a float ring.
 * `stripGear`: drop helmets/visors from the head — set when she wore shop clothes (no helmet) before changing, so
 * her head stays exactly as it was (the guerreira must not get her steel cap back in the water).
 */
export function buildSwimsuit(id: string, stripGear = false): CharacterModel {
  const orig = characterById(id).build() as CharacterModel & Partial<Biped>;
  if (!orig.head || orig.skin === undefined || !orig.headR) {
    const ringMat = new THREE.MeshStandardMaterial({ color: 0xff5a5a, roughness: 0.5 });
    const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.17, 10, 28), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.0;
    ring.castShadow = true;
    orig.body.add(ring);
    for (let i = 0; i < 4; i++) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.36, 0.36), white);
      const a = (i / 4) * Math.PI * 2;
      stripe.position.set(Math.cos(a) * 0.62, 1.0, Math.sin(a) * 0.62);
      stripe.rotation.y = -a;
      orig.body.add(stripe);
    }
    orig.floatUpright = true;
    return orig;
  }
  const look = SWIM[id] ?? { color: 0x4dabf7 };
  const b = biped({
    skin: orig.skin,
    top: look.trunks ? orig.skin : look.color,
    legs: orig.skin,
    shoes: orig.skin,
    hips: look.color,
    headR: orig.headR,
  });
  // keep the original head (hair, tiara, antennae...) on the new body
  b.body.remove(b.head);
  const head = orig.head;
  head.removeFromParent();
  head.position.copy(b.head.position);
  b.body.add(head);
  if (stripGear) stripHeadGear(head);
  const trim = b.kit.mat(0xffffff, 0, 0.6);
  if (look.trunks) {
    b.kit.put(b.body, b.kit.cyl(0.25, 0.25, 0.05), trim, [0, 0.86, 0]); // drawstring
  } else {
    for (const side of [-1, 1]) b.kit.put(b.body, b.kit.box(0.06, 0.2, 0.42), look.color, [side * 0.12, 1.36, 0]); // straps
    b.kit.put(b.body, b.kit.cyl(0.255, 0.255, 0.04), trim, [0, 0.7, 0]);
  }
  b.head = head;
  return b;
}

// ---------------------------------------------------------------------------
// Bathrobe (SPA): same head and hair on a fluffy robe body; the unicorn gets a robe draped over her back
// ---------------------------------------------------------------------------

const ROBE = 0xfff0f6;
const ROBE_BELT = 0xf783ac;

/**
 * The character in a fluffy SPA bathrobe (with slippers). Non-human shapes keep their body under a robe blanket.
 * The head stays as it was before changing: `stripGear` (she wore shop clothes = civilian head) drops helmets;
 * otherwise her own head (the guerreira's cap included) is kept, like in the swimsuit.
 */
export function buildRobe(id: string, stripGear = false): CharacterModel {
  const orig = characterById(id).build() as CharacterModel & Partial<Biped>;
  if (!orig.head || orig.skin === undefined || !orig.headR) {
    // unicorn etc.: a robe blanket over the back + belt band, sized from the model itself
    orig.model.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(orig.body);
    const size = bb.getSize(new THREE.Vector3());
    const c = bb.getCenter(new THREE.Vector3());
    const robe = new THREE.MeshStandardMaterial({ color: ROBE, roughness: 0.95 });
    const belt = new THREE.MeshStandardMaterial({ color: ROBE_BELT, roughness: 0.8 });
    const blanket = new THREE.Mesh(new THREE.BoxGeometry(size.x * 1.08, size.y * 0.32, size.z * 0.5), robe);
    blanket.position.set(c.x, c.y + size.y * 0.05, c.z + size.z * 0.12);
    blanket.castShadow = true;
    orig.body.add(blanket);
    const band = new THREE.Mesh(new THREE.BoxGeometry(size.x * 1.12, size.y * 0.06, size.z * 0.1), belt);
    band.position.set(c.x, c.y + size.y * 0.05, c.z + size.z * 0.12);
    orig.body.add(band);
    return orig;
  }
  const b = biped({
    skin: orig.skin,
    top: ROBE,
    sleeve: ROBE,
    legs: orig.skin,
    shoes: 0xffffff, // slippers
    hips: ROBE,
    headR: orig.headR,
  });
  const k = b.kit;
  k.put(b.body, k.cyl(0.215, 0.27, 0.6), ROBE, [0, 1.06, 0]); // fluffy body
  k.put(b.body, k.cyl(0.27, 0.34, 0.5), ROBE, [0, 0.52, 0]); // long robe to the knees
  k.put(b.body, k.cyl(0.262, 0.262, 0.07), ROBE_BELT, [0, 0.9, 0]); // belt
  k.put(b.body, k.box(0.09, 0.07, 0.06), ROBE_BELT, [0.1, 0.84, -0.27]); // belt knot
  for (const side of [-1, 1]) k.put(b.body, k.box(0.07, 0.4, 0.04), 0xffdeeb, [side * 0.07, 1.16, -0.23], [0, 0, side * 0.35]); // lapels
  k.put(b.body, k.torus(0.16, 0.06), ROBE, [0, 1.37, 0], [Math.PI / 2, 0, 0]); // soft collar
  k.put(b.body, k.box(0.12, 0.1, 0.03), 0xffdeeb, [-0.13, 0.62, -0.32]); // pocket
  b.body.remove(b.head);
  const head = orig.head;
  head.removeFromParent();
  head.position.copy(b.head.position);
  b.body.add(head);
  b.head = head;
  if (stripGear) stripHeadGear(head);
  return b;
}

// ---------------------------------------------------------------------------
// Spacesuit (the Moon, Telmo 2026-11-21): put on inside the rocket at Cabo Canaveral, worn the whole time on the Moon.
// Same head and hair inside a round glass helmet; white puffy suit, backpack, gloves and boots. No agency logos or
// flags. Vega (astronauta) already wears hers; the unicorn gets a bubble helmet and a backpack.
// ---------------------------------------------------------------------------

const SUIT = 0xf4f6fb;
const SUIT_SHADE = 0xdfe4ee;
const SUIT_TRIM = 0x9aa5b8;

function helmetGlass(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: 0xcfe8ff,
    roughness: 0.05,
    metalness: 0.1,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
}

/** The character in a spacesuit. */
export function buildSpacesuit(id: string): CharacterModel {
  const orig = characterById(id).build() as CharacterModel & Partial<Biped>;
  if (id === 'astronauta') return orig; // her own suit already has the bubble helmet
  if (!orig.head || orig.skin === undefined || !orig.headR) {
    // unicorn etc.: a glass bubble around the head (the horn sits inside it) + a backpack on the back
    const head = (orig as CharacterModel & { head?: THREE.Object3D }).head;
    if (head) {
      const bubble = new THREE.Mesh(new THREE.SphereGeometry(0.56, 28, 20), helmetGlass());
      bubble.position.set(0, 0.08, -0.08);
      bubble.renderOrder = 2;
      head.add(bubble);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.05, 8, 28), new THREE.MeshStandardMaterial({ color: SUIT_TRIM, metalness: 0.4, roughness: 0.35 }));
      ring.position.set(0, -0.3, 0.12);
      ring.rotation.x = Math.PI / 2 - 0.5;
      head.add(ring);
    }
    const shell = new THREE.MeshStandardMaterial({ color: SUIT_SHADE, roughness: 0.6 });
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.5), shell);
    pack.position.set(0, 1.42, 0.12);
    pack.castShadow = true;
    orig.body.add(pack);
    for (const side of [-1, 1]) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 10), new THREE.MeshStandardMaterial({ color: 0xb8c2cc, roughness: 0.4 }));
      tank.rotation.x = Math.PI / 2;
      tank.position.set(side * 0.16, 1.62, 0.12);
      orig.body.add(tank);
    }
    // a white quilt over the back, like the suit's fabric
    const quilt = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.07, 0.8), new THREE.MeshStandardMaterial({ color: SUIT, roughness: 0.8 }));
    quilt.position.set(0, 1.28, 0.08);
    orig.body.add(quilt);
    return orig;
  }
  const b = biped({
    skin: orig.skin,
    top: SUIT,
    sleeve: SUIT,
    legs: SUIT,
    shoes: 0x8a94a8,
    hips: SUIT_SHADE,
    legR: 0.1,
    boots: { color: SUIT_SHADE, h: 0.26 },
    headR: orig.headR,
  });
  const k = b.kit;
  // puffy: wider torso and hips, knee and elbow rings
  k.put(b.body, k.cyl(0.25, 0.29, 0.62, 16), SUIT, [0, 1.06, 0]);
  k.put(b.body, k.cyl(0.28, 0.29, 0.22, 16), SUIT_SHADE, [0, 0.77, 0]);
  k.put(b.body, k.torus(0.28, 0.035), SUIT_TRIM, [0, 0.88, 0], [Math.PI / 2, 0, 0]);
  for (const leg of b.legs) {
    k.put(leg.pivot, k.box(0.22, 0.08, 0.32), 0x8a94a8, [0, -HIP + 0.04, -0.04]); // wide soles
    k.put(leg.pivot, k.cyl(0.12, 0.12, 0.07, 14), SUIT_SHADE, [0, -0.36, 0]);
  }
  for (const arm of [b.armL, b.armR]) {
    k.put(arm, k.cyl(0.085, 0.08, 0.5), SUIT, [0, -0.25, 0]);
    k.put(arm, k.cyl(0.09, 0.09, 0.06, 12), SUIT_SHADE, [0, -0.28, 0]);
    k.put(arm, k.sph(0.105, 14, 10), SUIT_SHADE, HAND); // chunky gloves
  }
  // chest control box with three coloured buttons (no logos)
  k.put(b.body, k.box(0.22, 0.14, 0.05), SUIT_SHADE, [0, 1.04, -0.27]);
  [0xff5a5a, 0x6bd96b, 0x4db8ff].forEach((c, i) => k.put(b.body, k.sph(0.026, 8, 6), k.mat(c, 0.6), [-0.06 + i * 0.06, 1.04, -0.3]));
  // life-support backpack with two tanks
  k.put(b.body, k.box(0.44, 0.56, 0.2), 0xe6e9f0, [0, 1.08, 0.33]);
  k.put(b.body, k.box(0.45, 0.05, 0.21), SUIT_TRIM, [0, 1.25, 0.33]);
  for (const side of [-1, 1]) k.put(b.body, k.cyl(0.055, 0.055, 0.4, 10), 0xb8c2cc, [side * 0.14, 1.06, 0.45]);
  // neck ring the helmet locks onto
  k.put(b.body, k.torus(0.24, 0.055), k.mat(0xb8c2cc, 0, 0.35, 0.6), [0, 1.37, 0], [Math.PI / 2, 0, 0]);
  // keep her own head (face, hair) on the new body, inside a round glass helmet
  b.body.remove(b.head);
  const head = orig.head;
  head.removeFromParent();
  head.position.copy(b.head.position);
  b.body.add(head);
  b.head = head;
  stripHeadGear(head); // no knight helmet / visor inside the space helmet
  const bubble = new THREE.Mesh(k.sph(orig.headR * 1.4, 28, 20), helmetGlass());
  bubble.position.set(0, 0.04, 0);
  bubble.renderOrder = 2;
  head.add(bubble);
  k.put(head, k.torus(orig.headR * 1.2, 0.045), k.mat(SUIT_SHADE, 0, 0.4, 0.3), [0, -orig.headR * 0.62, 0], [Math.PI / 2, 0, 0]);
  return b;
}

// Building kit for the extra characters (characters-more-*.ts).
export { Kit, biped, aim, handPos, rod, asHair, putHair, hairCap, hairBack, HIP, HAND, SHOULDER_Y, NECK_Y };
export type { Biped, BipedOpts, V3 };
export { buildAlien };
