import * as THREE from 'three';
import {
  aim,
  biped,
  hairBack,
  hairCap,
  handPos,
  HIP,
  putHair,
  registerCharacters,
  rod,
  type Biped,
  type CharacterDef,
  type CharacterModel,
} from './characters';

/**
 * "Mais personagens" (parte B): 7 personagens originais — Joana (ginasta), David (bombeiro), Francisca (veterinária),
 * Benedita (médica), Afonso (cavaleiro), Manuel (pirata simpático), Martim (explorador).
 * Same chibi biped as characters.ts, so the swimsuit / robe / spacesuit / shop clothes keep their head and drop the
 * body props. Hats are tagged `headGear` (dropped inside the space helmet and with shop clothes). Things held in the
 * hands hide while she holds something else (brush, piñata stick, bread…) — see GearWatch.
 */

// ---------------------------------------------------------------------------
// Gear watcher: lives on the head (so it survives into the swimsuit/robe bodies harmlessly), runs every frame in the
// renderer's matrix update.
// ---------------------------------------------------------------------------

interface GearOpts {
  /** Held in a hand: hidden while she holds anything else (on her arms or carried on her root). */
  hands?: THREE.Object3D[];
  /** Held with both arms in a fixed pose (the puppy): also hidden while the arms are posed by the game (petting, painting…). */
  strict?: THREE.Object3D[];
  /** Hats: hidden while a fair/shop hat (head slot) is on her head. */
  hats?: THREE.Object3D[];
  /** Little idle animation (seconds). */
  tick?: (t: number) => void;
}

class GearWatch extends THREE.Object3D {
  private readonly own = new Set<THREE.Object3D>();
  private readonly rest: THREE.Quaternion[];

  constructor(
    private readonly b: Biped,
    private readonly o: GearOpts,
  ) {
    super();
    for (const a of b.arms ?? []) for (const c of a.children) this.own.add(c);
    for (const c of b.head.children) this.own.add(c);
    this.own.add(this);
    this.rest = (b.arms ?? []).map((a) => a.quaternion.clone());
  }

  override updateMatrixWorld(force?: boolean): void {
    const { b, o } = this;
    const arms = b.arms ?? [];
    const root = b.model.parent;
    // something else on her root (an item carried in front of her right hand, the paper plane…); a Scene parent is a
    // portrait render (select.ts thumbnails), never "busy"
    let busy =
      !!root &&
      !(root as THREE.Scene).isScene &&
      root.children.some((c) => c !== b.model && c.visible && !(c as THREE.Light).isLight);
    if (!busy) busy = arms.some((a) => a.children.some((c) => !this.own.has(c) && !c.userData.worn));
    for (const g of o.hands ?? []) g.visible = !busy;
    if (o.strict?.length) {
      const moved = busy || arms.some((a, i) => a.quaternion.angleTo(this.rest[i]) > 0.45);
      for (const g of o.strict) g.visible = !moved;
    }
    if (o.hats?.length) {
      const r = b.headR;
      const hatOn = b.head.children.some((c) => !this.own.has(c) && c.position.y > r * 0.1);
      for (const g of o.hats) g.visible = !hatOn;
    }
    o.tick?.(performance.now() / 1000);
    super.updateMatrixWorld(force);
  }
}

function watch(b: Biped, o: GearOpts): void {
  b.head.add(new GearWatch(b, o));
}

/** Build an object in body space, then move it into an arm so it follows the arm. */
function intoArm(b: Biped, arm: THREE.Object3D, obj: THREE.Object3D): void {
  b.model.updateMatrixWorld(true);
  arm.attach(obj);
}

function gear<T extends THREE.Object3D>(o: T): T {
  o.userData.headGear = true;
  return o;
}

function group(parent: THREE.Object3D, pos: [number, number, number] = [0, 0, 0]): THREE.Group {
  const g = new THREE.Group();
  g.position.set(...pos);
  parent.add(g);
  return g;
}

/** Torso radius of the shared biped at height y (body space), for bands that hug it. */
function torsoR(y: number): number {
  return 0.25 - ((y - 0.77) / 0.58) * 0.05;
}

/** A band round the torso at height y. */
function band(b: Biped, y: number, h: number, color: number | THREE.Material, grow = 0.012): THREE.Mesh {
  const r = torsoR(y) + grow;
  return b.kit.put(b.body, b.kit.cyl(r - h * 0.04, r + h * 0.04, h, 18), color, [0, y, 0]);
}

// ---------------------------------------------------------------------------
// 1. Joana — ginasta
// ---------------------------------------------------------------------------

function buildGinasta(): CharacterModel {
  // white leotard (Telmo 2026-12-08: the purple one "não está bem") with soft sparkles
  const leo = 0xfbfaff;
  const pink = 0xff5fa2;
  const skin = 0xffd6b8;
  const b = biped({ skin, top: leo, sleeve: leo, legs: skin, shoes: 0xffd6e6, hips: leo, legR: 0.075 });
  const { kit, body, head, armR } = b;
  // pearly leotard with a soft pink diagonal stripe and little silver / pink sparkles
  const shiny = kit.mat(0xffffff, 0.08, 0.3, 0.2);
  kit.put(body, kit.cyl(0.205, 0.255, 0.58), shiny, [0, 1.06, 0]);
  kit.put(body, kit.box(0.06, 0.62, 0.02), kit.mat(0xffb3d1, 0.15, 0.35, 0.2), [0, 1.06, -0.235], [0, 0, 0.55]);
  const silverDot = kit.mat(0xdfe6f5, 0.5, 0.25, 0.6);
  const pinkDot = kit.mat(0xffb3d1, 0.5, 0.3, 0.3);
  for (const [i, [x, y]] of ([[-0.12, 1.22], [0.13, 0.95], [-0.05, 0.9], [0.1, 1.24], [-0.15, 1.0], [0.04, 1.12]] as const).entries()) {
    kit.put(body, kit.sph(0.017, 6, 5), i % 2 ? pinkDot : silverDot, [x, y, -torsoR(y) - 0.005]);
  }
  for (const arm of [b.armL, b.armR]) kit.put(arm, kit.cyl(0.07, 0.068, 0.03, 12), silverDot, [0, -0.47, 0]); // cuff trim
  // high ponytail with a pink scrunchie
  const hair = 0x3b2414;
  hairCap(b, hair, 0.35, Math.PI * 0.55);
  putHair(b, kit.sph(0.11), hair, [0.12, 0.22, -0.22], undefined, [1.3, 0.55, 0.8]);
  kit.put(head, kit.torus(0.065, 0.03), pink, [0, 0.31, 0.2], [0.6, 0, 0]);
  putHair(b, kit.sph(0.12), hair, [0, 0.3, 0.32], undefined, [0.9, 1, 1]);
  putHair(b, kit.cone(0.11, 0.6, 12), hair, [0, -0.02, 0.44], [Math.PI - 0.2, 0, 0]);
  // ribbon stick in the right hand, the ribbon waving in the air
  aim(armR, 0.5, -0.65, -0.45);
  const hand = handPos(armR);
  const stick = group(body, [hand.x, hand.y, hand.z]);
  const tip = new THREE.Vector3(0.12, 0.42, -0.18);
  rod(kit, stick, new THREE.Vector3(0, -0.04, 0), tip, 0.012, 0xffffff);
  kit.put(stick, kit.sph(0.02, 8, 6), pink, [tip.x, tip.y, tip.z]);
  const ribbonMat = new THREE.MeshStandardMaterial({ color: pink, roughness: 0.4, emissive: pink, emissiveIntensity: 0.15, side: THREE.DoubleSide });
  // the ribbon: one continuous strip (2 vertices per row) waving like a snake
  const N = 22;
  const pos = new Float32Array((N + 1) * 2 * 3);
  const idx: number[] = [];
  for (let i = 0; i < N; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const strip = new THREE.BufferGeometry();
  strip.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  strip.setIndex(idx);
  const ribbon = new THREE.Mesh(strip, ribbonMat);
  ribbon.castShadow = true;
  ribbon.frustumCulled = false;
  stick.add(ribbon);
  const wave = (t: number): void => {
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const ph = t * 5 - i * 0.45;
      const cx = tip.x + u * 0.55 + Math.sin(ph) * 0.04 * u;
      const cy = tip.y - u * 0.6 + Math.cos(ph * 0.8) * 0.05 * u;
      const cz = tip.z + Math.sin(ph) * 0.2 * u;
      const tw = Math.cos(ph) * 0.9; // twist of the ribbon's width
      const hw = 0.04;
      const dy = Math.cos(tw) * hw;
      const dz = Math.sin(tw) * hw;
      pos.set([cx, cy + dy, cz + dz, cx, cy - dy, cz - dz], i * 6);
    }
    strip.attributes.position.needsUpdate = true;
    strip.computeVertexNormals();
  };
  wave(0);
  intoArm(b, armR, stick);
  watch(b, { hands: [stick], tick: wave });
  return b;
}

// ---------------------------------------------------------------------------
// 2. David — bombeiro
// ---------------------------------------------------------------------------

function buildBombeiro(): CharacterModel {
  const coat = 0x2d3a55;
  const red = 0xd62828;
  const b = biped({
    skin: 0xf0c09a,
    top: coat,
    sleeve: coat,
    legs: coat,
    shoes: 0x1d1d22,
    hips: coat,
    legR: 0.095,
    boots: { color: 0x1d1d22, h: 0.3 },
  });
  const { kit, body, head } = b;
  // coat hem + reflective bands (yellow with a silver line) on the body, arms and legs
  kit.put(body, kit.cyl(0.26, 0.29, 0.24, 18), coat, [0, 0.74, 0]);
  const yellow = kit.mat(0xffd43b, 0.25, 0.5);
  const silver = kit.mat(0xe9eef4, 0.45, 0.3, 0.3);
  for (const y of [0.97, 1.17]) {
    band(b, y, 0.075, yellow);
    band(b, y, 0.025, silver, 0.018);
  }
  kit.put(body, kit.cyl(0.3, 0.3, 0.06, 18), yellow, [0, 0.7, 0]);
  for (const arm of [b.armL, b.armR]) {
    kit.put(arm, kit.cyl(0.072, 0.07, 0.07, 12), yellow, [0, -0.38, 0]);
    kit.put(arm, kit.cyl(0.075, 0.073, 0.022, 12), silver, [0, -0.38, 0]);
  }
  for (const leg of b.legs) {
    kit.put(leg.pivot, kit.cyl(0.105, 0.105, 0.07, 12), yellow, [0, -0.3, 0]);
    kit.put(leg.pivot, kit.cyl(0.108, 0.108, 0.022, 12), silver, [0, -0.3, 0]);
  }
  // zip down the front
  kit.put(body, kit.box(0.025, 0.5, 0.02), 0x1d2333, [0, 1.06, -0.228]);
  // short brown hair under the helmet
  hairCap(b, 0x5a3a22, 0.45, Math.PI * 0.5);
  // classic red firefighter's helmet (Telmo 2026-12-08): tall dome, raised comb from back to front, wide brim that
  // drops lower at the back (neck guard), upright gold shield badge at the front
  const helmet = gear(group(head));
  const hm = kit.mat(red, 0, 0.3, 0.1);
  const shell = group(helmet, [0, 0.06, 0.01]);
  shell.rotation.x = 0.12;
  shell.scale.set(1, 1.15, 1.05);
  kit.put(shell, kit.cap(0.38, Math.PI * 0.5), hm);
  kit.put(shell, kit.torus(0.385, 0.045, Math.PI), hm, [0, 0, 0], [0, Math.PI / 2, 0]); // comb
  for (const side of [-1, 1]) kit.put(shell, kit.torus(0.38, 0.014, Math.PI), hm, [0, 0, 0], [0, Math.PI / 2 + side * 0.5, 0]); // ribs
  const brim = group(helmet, [0, 0.05, 0.07]);
  brim.rotation.x = 0.24; // the back sits lower: neck guard
  brim.scale.set(1, 1, 1.14);
  const brimMat = new THREE.MeshStandardMaterial({ color: red, roughness: 0.3, metalness: 0.1, side: THREE.DoubleSide });
  kit.put(brim, new THREE.CylinderGeometry(0.385, 0.56, 0.1, 32, 1, true), brimMat);
  kit.put(brim, kit.torus(0.56, 0.018), 0xa31515, [0, -0.05, 0], [Math.PI / 2, 0, 0]);
  const badgeG = group(helmet, [0, 0.23, -0.395]);
  badgeG.scale.setScalar(1.3);
  badgeG.rotation.x = 0.35;
  const gold = kit.mat(0xffc93d, 0.2, 0.25, 0.7);
  kit.put(badgeG, heaterShield(0.21, 0.25, 0.025), gold, [0, 0, 0], [0, Math.PI, 0]);
  kit.put(badgeG, heaterShield(0.14, 0.17, 0.02), kit.mat(0x1d3b8b, 0, 0.4), [0, 0.005, -0.012], [0, Math.PI, 0]);
  kit.put(badgeG, kit.cone(0.04, 0.02, 5), kit.mat(0xffffff, 0.4, 0.3), [0, 0.01, -0.025], [-Math.PI / 2, 0, 0]);
  // coiled hose slung across the chest (left shoulder → right hip) with a brass nozzle
  const hose = kit.mat(0xe8d9b0, 0, 0.6);
  const coil = group(body, [0, 1.06, 0]);
  coil.rotation.set(Math.PI / 2, 0, 0);
  coil.rotateOnWorldAxis(new THREE.Vector3(0, 0, 1), 0.62);
  kit.put(coil, kit.torus(0.3, 0.035), hose, [0, 0, 0]);
  kit.put(coil, kit.torus(0.315, 0.032), hose, [0, 0, 0.05]);
  const brass = kit.mat(0xd4a017, 0.1, 0.3, 0.7);
  kit.put(body, kit.cyl(0.04, 0.04, 0.08, 10), brass, [-0.17, 1.3, -0.2], [0.3, 0, 0.3]);
  kit.put(body, kit.cyl(0.022, 0.04, 0.12, 10), brass, [-0.19, 1.39, -0.22], [0.3, 0, 0.3]);
  watch(b, { hats: [helmet] });
  return b;
}

// ---------------------------------------------------------------------------
// 3. Francisca — veterinária
// ---------------------------------------------------------------------------

function buildVeterinaria(): CharacterModel {
  const scrubs = 0x8fd3ff;
  const white = 0xfbfdff;
  const b = biped({ skin: 0xe8b48a, top: scrubs, sleeve: white, legs: scrubs, shoes: 0xffffff, hips: white });
  const { kit, body, head, armL, armR } = b;
  // white coat to the knees, scrubs showing at the neck
  kit.put(body, kit.cyl(0.215, 0.265, 0.56, 18), white, [0, 1.06, 0]);
  kit.put(body, kit.cyl(0.265, 0.33, 0.46, 18), white, [0, 0.56, 0]);
  kit.put(body, kit.cone(0.1, 0.2, 3), scrubs, [0, 1.26, -0.2], [Math.PI, 0, 0], [1, 1, 0.25]);
  for (const side of [-1, 1]) {
    kit.put(body, kit.box(0.06, 0.34, 0.02), 0xe3e8ef, [side * 0.07, 1.18, -0.225], [0, 0, side * 0.4]);
    kit.put(body, kit.box(0.11, 0.1, 0.02), 0xe3e8ef, [side * 0.15, 0.6, -0.3]); // pockets
  }
  // red heart on the chest
  const heart = kit.mat(0xff3b5c, 0.2, 0.5);
  for (const side of [-1, 1]) kit.put(body, kit.sph(0.032, 10, 8), heart, [0.11 + side * 0.026, 1.18, -0.232], undefined, [1, 1, 0.5]);
  kit.put(body, kit.cone(0.05, 0.06, 4), heart, [0.11, 1.15, -0.232], [Math.PI, Math.PI / 4, 0], [1, 1, 0.4]);
  // stethoscope round the neck
  const steth = kit.mat(0x3d4b66, 0, 0.4);
  kit.put(body, kit.torus(0.175, 0.016), steth, [0, 1.36, -0.01], [Math.PI / 2 - 0.25, 0, 0]);
  rod(kit, body, new THREE.Vector3(-0.1, 1.31, -0.17), new THREE.Vector3(-0.06, 1.17, -0.235), 0.014, steth);
  kit.put(body, kit.cyl(0.035, 0.035, 0.02, 14), kit.mat(0xc9d1da, 0, 0.3, 0.7), [-0.06, 1.14, -0.24], [Math.PI / 2, 0, 0]);
  // auburn hair with two low pigtails tied with mint bands
  const hair = 0x8a3b1e;
  hairCap(b, hair, 0.35, Math.PI * 0.57);
  hairBack(b, hair, 0.4, 0.3);
  for (const side of [-1, 1]) {
    kit.put(head, kit.sph(0.04, 8, 6), 0x5fe0b0, [side * 0.3, -0.12, 0.1]);
    putHair(b, kit.cone(0.08, 0.32, 10), hair, [side * 0.33, -0.3, 0.12], [0, 0, side * 0.15]);
  }
  // a puppy held against her chest in both arms
  aim(armL, 0.2, -0.38, -0.4);
  aim(armR, -0.16, -0.3, -0.42);
  const pup = group(body, [0.02, 0.97, -0.38]);
  pup.scale.setScalar(1.3);
  const cream = kit.mat(0xf3d9a4, 0, 0.85);
  const brown = kit.mat(0x8a5a2b, 0, 0.85);
  kit.put(pup, kit.sph(0.12, 14, 10), cream, [0, 0, 0], undefined, [1.35, 0.9, 0.95]);
  kit.put(pup, kit.sph(0.06, 10, 8), brown, [-0.06, 0.06, -0.06], undefined, [1, 0.6, 0.8]);
  const pHead = group(pup, [0.17, 0.1, -0.03]);
  kit.put(pHead, kit.sph(0.1, 14, 10), cream);
  kit.put(pHead, kit.sph(0.05, 10, 8), cream, [0.01, -0.03, -0.08], undefined, [1, 0.8, 1]);
  kit.put(pHead, kit.sph(0.022, 8, 6), 0x1a1a1a, [0.01, -0.01, -0.13]);
  for (const s of [-1, 1]) {
    kit.put(pHead, kit.sph(0.018, 8, 6), 0x1a1a1a, [s * 0.04, 0.03, -0.085]);
    kit.put(pHead, kit.sph(0.045, 8, 6), brown, [s * 0.085, 0.0, 0.02], [0, 0, s * 0.3], [0.5, 1.3, 0.8]);
  }
  kit.put(pHead, kit.sph(0.02, 8, 6), 0xff7f9a, [0.01, -0.06, -0.1], undefined, [1, 0.5, 1]);
  const tail = kit.put(pup, kit.cone(0.025, 0.12, 6), cream, [-0.17, 0.06, 0], [0, 0, 0.9]);
  for (const s of [-1, 1]) kit.put(pup, kit.sph(0.035, 8, 6), cream, [0.1, -0.08, s * 0.06]);
  const tick = (t: number): void => {
    tail.rotation.x = Math.sin(t * 12) * 0.5;
    pHead.rotation.z = Math.sin(t * 1.7) * 0.12;
  };
  watch(b, { strict: [pup], tick });
  return b;
}

// ---------------------------------------------------------------------------
// 4. Benedita — médica (Telmo 2026-12-08: was "cientista inventora")
// ---------------------------------------------------------------------------

function buildMedica(): CharacterModel {
  const scrubs = 0x3fbfa0;
  const white = 0xfbfdff;
  const b = biped({ skin: 0x8d5a3b, top: scrubs, sleeve: white, legs: scrubs, shoes: 0xffffff, hips: scrubs });
  const { kit, body, head, armR } = b;
  // open white coat (front gap shows the green scrubs), to the knees
  const coat = new THREE.MeshStandardMaterial({ color: white, roughness: 0.8, side: THREE.DoubleSide });
  const gap = Math.PI * 0.32;
  const open = (rt: number, rb: number, h: number): THREE.CylinderGeometry =>
    new THREE.CylinderGeometry(rt, rb, h, 20, 1, true, Math.PI + gap / 2, Math.PI * 2 - gap);
  kit.put(body, open(0.215, 0.265, 0.58), coat, [0, 1.06, 0]);
  kit.put(body, open(0.265, 0.33, 0.46), coat, [0, 0.56, 0]);
  kit.put(body, kit.torus(0.19, 0.035), white, [0, 1.34, 0], [Math.PI / 2, 0, 0]);
  // chest pocket with a thermometer (red tip) and a pen
  kit.put(body, kit.box(0.1, 0.1, 0.02), 0xe3e8ef, [0.17, 1.12, -0.21], [0, -0.5, 0]);
  kit.put(body, kit.cyl(0.011, 0.011, 0.12, 8), 0xffffff, [0.15, 1.19, -0.212]);
  kit.put(body, kit.sph(0.014, 8, 6), 0xff3b3b, [0.15, 1.25, -0.212]);
  kit.put(body, kit.cyl(0.009, 0.009, 0.09, 6), 0x4dabf7, [0.185, 1.18, -0.198]);
  // red cross badge on the left side
  const red = kit.mat(0xe03131, 0.15, 0.5);
  kit.put(body, kit.box(0.08, 0.025, 0.01), red, [-0.14, 1.17, -0.222]);
  kit.put(body, kit.box(0.025, 0.08, 0.01), red, [-0.14, 1.17, -0.222]);
  // stethoscope round the neck, both ends hanging down the front, silver chest piece
  const steth = kit.mat(0x2a2f3a, 0, 0.4);
  const steel = kit.mat(0xc9d1da, 0, 0.3, 0.7);
  kit.put(body, kit.torus(0.175, 0.016), steth, [0, 1.36, -0.01], [Math.PI / 2 - 0.25, 0, 0]);
  rod(kit, body, new THREE.Vector3(-0.1, 1.32, -0.15), new THREE.Vector3(-0.09, 1.05, -0.235), 0.014, steth);
  rod(kit, body, new THREE.Vector3(0.1, 1.32, -0.15), new THREE.Vector3(0.08, 1.12, -0.225), 0.014, steth);
  kit.put(body, kit.cyl(0.04, 0.04, 0.022, 14), steel, [-0.09, 1.02, -0.245], [Math.PI / 2, 0, 0]);
  kit.put(body, kit.sph(0.018, 8, 6), steel, [0.08, 1.1, -0.228]);
  // hair: two big afro puffs with green bands
  const hair = 0x1b1410;
  hairCap(b, hair, 0.3, Math.PI * 0.56, 1.09);
  for (const side of [-1, 1]) {
    putHair(b, kit.sph(0.17, 16, 12), hair, [side * 0.25, 0.27, 0.08]);
    kit.put(head, kit.torus(0.08, 0.022), scrubs, [side * 0.18, 0.2, 0.06], [0, 0, side * 0.8]);
  }
  // doctor's bag (red leather, white cross) carried in the right hand
  aim(armR, 0.22, -0.95, -0.2);
  const hp = handPos(armR);
  const bag = group(body, [hp.x + 0.03, hp.y, hp.z]);
  bag.scale.setScalar(1.35);
  const leather = kit.mat(0xb02a2a, 0, 0.55);
  kit.put(bag, kit.box(0.14, 0.2, 0.3), leather, [0, -0.17, 0]);
  kit.put(bag, kit.cyl(0.07, 0.07, 0.3, 12, ), leather, [0, -0.07, 0], [Math.PI / 2, 0, 0], [1, 1, 0.55]);
  kit.put(bag, kit.box(0.145, 0.02, 0.305), kit.mat(0xd4a017, 0.1, 0.3, 0.7), [0, -0.075, 0]); // clasp line
  kit.put(bag, kit.torus(0.05, 0.012, Math.PI), 0x5a1a1a, [0, -0.02, 0], [0, Math.PI / 2, 0]); // handle
  const cross = kit.mat(0xffffff, 0.2, 0.5);
  for (const side of [-1, 1]) {
    kit.put(bag, kit.box(0.01, 0.025, 0.09), cross, [side * 0.072, -0.18, 0]);
    kit.put(bag, kit.box(0.01, 0.09, 0.025), cross, [side * 0.072, -0.18, 0]);
  }
  intoArm(b, armR, bag);
  watch(b, { hands: [bag] });
  return b;
}

// ---------------------------------------------------------------------------
// 5. Afonso — cavaleiro
// ---------------------------------------------------------------------------

function heaterShield(w: number, h: number, depth: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, h / 2);
  s.lineTo(w / 2, h / 2);
  s.lineTo(w / 2, 0);
  s.quadraticCurveTo(w / 2, -h * 0.35, 0, -h / 2);
  s.quadraticCurveTo(-w / 2, -h * 0.35, -w / 2, 0);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
  g.translate(0, 0, -depth / 2);
  return g;
}

function buildCavaleiro(): CharacterModel {
  const steel = 0xc9d1da;
  const mail = 0xa9b2bc;
  const red = 0xd62828;
  const b = biped({
    skin: 0xffdcc0,
    top: steel,
    sleeve: mail,
    legs: 0x8f98a3,
    shoes: 0x5a3a22,
    hips: mail,
    boots: { color: steel, h: 0.32 },
  });
  const { kit, body, armL } = b;
  const metal = kit.mat(steel, 0, 0.3, 0.7);
  // white surcoat with a red cross, brown belt, steel shoulder plates
  kit.put(body, kit.cyl(0.215, 0.3, 0.74, 18), 0xfbf7ec, [0, 0.93, 0]);
  kit.put(body, kit.box(0.08, 0.36, 0.02), red, [0, 1.07, -0.25]);
  kit.put(body, kit.box(0.24, 0.07, 0.02), red, [0, 1.14, -0.24]);
  kit.put(body, kit.torus(0.255, 0.03), 0x7a4a26, [0, 0.86, 0], [Math.PI / 2, 0, 0]);
  kit.put(body, kit.box(0.08, 0.07, 0.03), kit.mat(0xffd34d, 0, 0.3, 0.6), [0, 0.86, -0.28]);
  kit.put(body, kit.torus(0.19, 0.035), metal, [0, 1.34, 0], [Math.PI / 2, 0, 0]);
  for (const side of [-1, 1]) kit.put(body, kit.sph(0.13, 14, 10), metal, [side * 0.27, 1.29, 0], undefined, [1, 0.75, 1]);
  for (const leg of b.legs) kit.put(leg.pivot, kit.sph(0.1, 10, 8), metal, [0, -0.34, -0.03], undefined, [1, 0.8, 1]); // knee plates
  // long dark-brown hair down to the shoulders, with a side fringe (Telmo 2026-12-08)
  const hair = 0x3b2416;
  hairCap(b, hair, 0.38, Math.PI * 0.55);
  hairBack(b, hair, 0.56, 0.31);
  putHair(b, kit.sph(0.12), hair, [-0.1, 0.23, -0.24], undefined, [1.4, 0.55, 0.8]);
  for (const side of [-1, 1]) {
    putHair(b, kit.cyl(0.085, 0.08, 0.42, 10), hair, [side * 0.29, -0.22, 0.06], [0, 0, side * 0.08]);
    putHair(b, kit.sph(0.082, 10, 8), hair, [side * 0.3, -0.43, 0.07], undefined, [1, 0.7, 1]); // ends on the shoulders
  }
  // blue heater shield with a gold cross on the left forearm
  aim(armL, -0.3, -0.85, -0.35);
  const hp = handPos(armL);
  const shield = group(body, [hp.x - 0.08, hp.y + 0.16, hp.z - 0.04]);
  shield.rotation.y = -Math.PI + 0.55;
  const blue = kit.mat(0x2f62d8, 0, 0.5);
  kit.put(shield, heaterShield(0.46, 0.56, 0.04), metal, [0, 0, -0.015], undefined, [1.08, 1.06, 1]);
  kit.put(shield, heaterShield(0.4, 0.5, 0.04), blue, [0, 0, 0.0]);
  const cross = kit.mat(0xffd34d, 0.15, 0.3, 0.5);
  kit.put(shield, kit.box(0.06, 0.36, 0.02), cross, [0, -0.02, 0.03]);
  kit.put(shield, kit.box(0.26, 0.06, 0.02), cross, [0, 0.07, 0.03]);
  intoArm(b, armL, shield);
  watch(b, { hands: [shield] });
  return b;
}

// ---------------------------------------------------------------------------
// 6. Manuel — pirata simpático
// ---------------------------------------------------------------------------

function buildPirata(): CharacterModel {
  const navy = 0x1d3b8b;
  const b = biped({
    skin: 0xe9b98f,
    top: 0xffffff,
    sleeve: 0xffffff,
    legs: 0x3a3f58,
    shoes: 0x1d1d22,
    hips: 0x3a3f58,
    boots: { color: 0x2a1f18, h: 0.3 },
  });
  const { kit, body, head } = b;
  // striped shirt (body and sleeves)
  for (const y of [0.86, 1.0, 1.14, 1.28]) band(b, y, 0.055, navy, 0.006);
  for (const arm of [b.armL, b.armR]) {
    for (const y of [-0.12, -0.24, -0.36]) kit.put(arm, kit.cyl(0.069, 0.068, 0.045, 12), navy, [0, y, 0]);
  }
  // wide belt with a gold buckle + red sash knot at the side
  kit.put(body, kit.torus(0.245, 0.04), 0x5a3a22, [0, 0.84, 0], [Math.PI / 2, 0, 0]);
  kit.put(body, kit.box(0.1, 0.08, 0.03), kit.mat(0xffd34d, 0.1, 0.3, 0.6), [0, 0.84, -0.28]);
  kit.put(body, kit.box(0.06, 0.2, 0.03), 0xe03131, [0.22, 0.74, -0.14], [0, 0.5, 0.2]);
  // boot cuffs
  for (const leg of b.legs) kit.put(leg.pivot, kit.cyl(0.13, 0.11, 0.07, 12), 0x2a1f18, [0, -HIP + 0.38, 0]);
  // red neckerchief
  const scarf = 0xe03131;
  kit.put(body, kit.torus(0.18, 0.04), scarf, [0, 1.36, 0], [Math.PI / 2, 0, 0]);
  kit.put(body, kit.cone(0.09, 0.16, 3), scarf, [0, 1.27, -0.2], [Math.PI + 0.25, 0, 0], [1, 1, 0.35]);
  for (const y of [1.25, 1.33]) kit.put(body, kit.sph(0.012, 6, 5), 0xffffff, [0.03, y, -0.215]);
  // medium-brown wavy hair down to the shoulders, coming out under the hat (Telmo 2026-12-08) + gold earring
  const hair = 0x7a4a26;
  hairCap(b, hair, 0.35, Math.PI * 0.56);
  hairBack(b, hair, 0.56, 0.31);
  for (const side of [-1, 1]) {
    putHair(b, kit.cyl(0.085, 0.075, 0.4, 10), hair, [side * 0.29, -0.22, 0.06], [0, 0, side * 0.1]);
    putHair(b, kit.sph(0.085, 10, 8), hair, [side * 0.31, -0.42, 0.07]); // wavy ends on the shoulders
    putHair(b, kit.sph(0.09, 10, 8), hair, [side * 0.16, -0.46, 0.2]);
  }
  kit.put(head, kit.torus(0.035, 0.01), kit.mat(0xffd34d, 0.2, 0.3, 0.7), [0.33, -0.12, -0.08], [0, Math.PI / 2, 0]);
  // pirate hat (bicorne) with gold trim and a gold coin in front — no skull
  const hat = gear(group(head, [0, 0.24, 0.02]));
  hat.rotation.x = 0.12;
  const felt = kit.mat(0x1f1f24, 0, 0.7);
  const goldTrim = kit.mat(0xffc93d, 0.15, 0.3, 0.6);
  kit.put(hat, kit.cap(0.33, Math.PI * 0.5), felt, [0, 0, 0], undefined, [1, 0.75, 1]);
  kit.put(hat, kit.cyl(0.42, 0.42, 0.035, 26), felt, [0, 0.0, 0], undefined, [1.1, 1, 0.8]);
  const wing = new THREE.CylinderGeometry(0.42, 0.42, 0.04, 24, 1, false, -Math.PI / 2, Math.PI);
  for (const side of [-1, 1]) {
    const w = kit.put(hat, wing, felt, [0, 0.04, side * 0.04], [Math.PI / 2 - side * 0.35, side > 0 ? Math.PI : 0, 0], [1.05, 1, 0.75]);
    void w;
  }
  kit.put(hat, kit.torus(0.42, 0.014, Math.PI), goldTrim, [0, 0.04, -0.06], [-0.35, 0, 0], [1.05, 0.75, 1]);
  kit.put(hat, kit.cyl(0.06, 0.06, 0.015, 16), goldTrim, [0, 0.2, -0.16], [Math.PI / 2 - 0.35, 0, 0]);
  // friendly parrot on the left shoulder
  const parrot = group(body, [-0.3, 1.43, 0.02]);
  const green = kit.mat(0x2fbf4a, 0, 0.6);
  kit.put(parrot, kit.sph(0.085, 12, 10), green, [0, 0, 0], undefined, [0.85, 1.2, 0.95]);
  for (const s of [-1, 1]) kit.put(parrot, kit.sph(0.05, 10, 8), 0x2f7bff, [s * 0.065, -0.01, 0.02], undefined, [0.5, 1.2, 1.1]);
  kit.put(parrot, kit.cone(0.04, 0.2, 8), 0x2f7bff, [0, -0.11, 0.08], [-0.5 + Math.PI, 0, 0]);
  kit.put(parrot, kit.cone(0.025, 0.14, 6), 0xffd43b, [0.02, -0.12, 0.09], [-0.4 + Math.PI, 0, 0.15]);
  const pHead = group(parrot, [0, 0.12, -0.01]);
  kit.put(pHead, kit.sph(0.065, 12, 10), 0xe03131);
  kit.put(pHead, kit.sph(0.04, 10, 8), 0xffd43b, [0, -0.01, -0.04], undefined, [1, 0.8, 0.8]);
  kit.put(pHead, kit.cone(0.025, 0.07, 8), 0xffb02e, [0, -0.015, -0.085], [-Math.PI / 2 - 0.4, 0, 0]);
  for (const s of [-1, 1]) {
    kit.put(pHead, kit.sph(0.016, 8, 6), 0xffffff, [s * 0.045, 0.015, -0.035]);
    kit.put(pHead, kit.sph(0.009, 6, 5), 0x111111, [s * 0.052, 0.017, -0.045]);
  }
  const tick = (t: number): void => {
    pHead.rotation.z = Math.sin(t * 1.3) * 0.25;
    pHead.rotation.y = Math.sin(t * 0.7) * 0.5;
    parrot.position.y = 1.43 + Math.max(0, Math.sin(t * 2.1)) * 0.012;
  };
  watch(b, { hats: [hat], tick });
  return b;
}

// ---------------------------------------------------------------------------
// 7. Martim — explorador
// ---------------------------------------------------------------------------

function buildExplorador(): CharacterModel {
  const khaki = 0xc8b27a;
  const shorts = 0x8a6a3a;
  const skin = 0xd9a27a;
  const b = biped({
    skin,
    top: khaki,
    sleeve: khaki,
    shortSleeve: true,
    legs: skin,
    shoes: 0x5a3a22,
    hips: shorts,
    boots: { color: 0x6b4423, h: 0.2 },
  });
  const { kit, body, head, armR } = b;
  // shorts, socks, shirt pockets + collar + buttons
  kit.put(body, kit.cyl(0.25, 0.28, 0.2, 16), shorts, [0, 0.66, 0]);
  for (const leg of b.legs) kit.put(leg.pivot, kit.cyl(0.095, 0.095, 0.12, 12), 0x6b7a3a, [0, -HIP + 0.3, 0]);
  const darker = 0xb39c62;
  for (const side of [-1, 1]) {
    kit.put(body, kit.box(0.1, 0.1, 0.02), darker, [side * 0.1, 1.16, -0.225]);
    kit.put(body, kit.box(0.1, 0.03, 0.025), darker, [side * 0.1, 1.215, -0.228]);
    kit.put(body, kit.box(0.12, 0.05, 0.1), darker, [side * 0.1, 1.36, -0.13], [0.5, 0, side * 0.35]);
  }
  for (const y of [0.95, 1.05]) kit.put(body, kit.sph(0.014, 6, 5), 0x5a3a22, [0, y, -torsoR(y) - 0.004]);
  kit.put(body, kit.torus(0.245, 0.03), 0x5a3a22, [0, 0.8, 0], [Math.PI / 2, 0, 0]);
  // backpack with a rolled blanket on top, straps over the shoulders
  const pack = 0x5c7a3a;
  kit.put(body, kit.box(0.36, 0.42, 0.18), pack, [0, 1.06, 0.31]);
  kit.put(body, kit.box(0.37, 0.12, 0.2), 0x4c6a2e, [0, 1.22, 0.31]);
  kit.put(body, kit.box(0.24, 0.14, 0.06), 0x4c6a2e, [0, 0.96, 0.42]);
  kit.put(body, kit.cyl(0.07, 0.07, 0.42, 12), 0xb5543a, [0, 1.33, 0.3], [0, 0, Math.PI / 2]);
  for (const side of [-1, 1]) kit.put(body, kit.box(0.05, 0.42, 0.02), 0x4c6a2e, [side * 0.13, 1.14, -0.235], [0.1, 0, 0]);
  // binoculars on the chest (strap round the neck)
  const dark = kit.mat(0x2b2b30, 0, 0.4);
  kit.put(body, kit.torus(0.17, 0.012), dark, [0, 1.3, -0.04], [Math.PI / 2 - 0.5, 0, 0]);
  for (const side of [-1, 1]) {
    kit.put(body, kit.cyl(0.045, 0.045, 0.13, 12), dark, [side * 0.05, 1.05, -0.27]);
    kit.put(body, kit.cyl(0.035, 0.035, 0.01, 12), kit.mat(0x8ad0ff, 0.3, 0.1), [side * 0.05, 0.985, -0.27]);
  }
  kit.put(body, kit.box(0.06, 0.04, 0.05), dark, [0, 1.08, -0.27]);
  // brown hair peeking out under an explorer's helmet
  const hair = 0x4a2a14;
  hairCap(b, hair, 0.4, Math.PI * 0.55);
  putHair(b, kit.sph(0.1), hair, [0.1, 0.17, -0.27], undefined, [1.3, 0.5, 0.7]);
  const hat = gear(group(head, [0, 0.1, 0.01]));
  hat.rotation.x = 0.12;
  const helmetMat = kit.mat(0xe8dbb4, 0, 0.7);
  kit.put(hat, kit.cap(0.38, Math.PI * 0.5), helmetMat, [0, 0.02, 0], undefined, [1, 0.85, 1.05]);
  kit.put(hat, kit.cyl(0.46, 0.5, 0.04, 28), helmetMat, [0, 0.03, 0], undefined, [1, 1, 1.08]);
  kit.put(hat, kit.cyl(0.385, 0.39, 0.06, 26), 0x6b5a3a, [0, 0.07, 0], undefined, [1, 1, 1.05]);
  kit.put(hat, kit.sph(0.04, 8, 6), helmetMat, [0, 0.34, 0]);
  // magnifying glass in the right hand
  aim(armR, 0.35, -0.55, -0.6);
  const hp = handPos(armR);
  const lupa = group(body, [hp.x, hp.y, hp.z]);
  lupa.rotation.set(-0.35, 0.3, -0.25);
  kit.put(lupa, kit.cyl(0.022, 0.026, 0.18, 8), 0x8a5a2b, [0, 0.04, 0]);
  const ring = group(lupa, [0, 0.22, 0]);
  kit.put(ring, kit.torus(0.09, 0.016), kit.mat(0xd4a017, 0.1, 0.3, 0.7), [0, 0, 0]);
  const lens = new THREE.MeshStandardMaterial({ color: 0xcfeeff, roughness: 0.05, transparent: true, opacity: 0.45, depthWrite: false });
  kit.put(ring, kit.cyl(0.085, 0.085, 0.01, 20), lens, [0, 0, 0], [Math.PI / 2, 0, 0]).renderOrder = 2;
  intoArm(b, armR, lupa);
  watch(b, { hands: [lupa], hats: [hat] });
  return b;
}

// ---------------------------------------------------------------------------

export const MORE_B: CharacterDef[] = [
  { id: 'ginasta', name: 'Joana', label: 'Ginasta', build: buildGinasta },
  { id: 'bombeiro', name: 'David', label: 'Bombeiro', build: buildBombeiro, boy: true },
  { id: 'veterinaria', name: 'Francisca', label: 'Veterinária', build: buildVeterinaria },
  { id: 'medica', name: 'Benedita', label: 'Médica', build: buildMedica },
  { id: 'cavaleiro', name: 'Afonso', label: 'Cavaleiro', build: buildCavaleiro, boy: true },
  { id: 'pirata', name: 'Manuel', label: 'Pirata', build: buildPirata, boy: true },
  { id: 'explorador', name: 'Martim', label: 'Explorador', build: buildExplorador, boy: true },
];

/** Swimsuit colours (pool): the boys get trunks. */
const SWIM_B: Record<string, { color: number; trunks?: boolean }> = {
  ginasta: { color: 0x9b4dff },
  bombeiro: { color: 0xd62828, trunks: true },
  veterinaria: { color: 0x4dd0c4 },
  medica: { color: 0x3fbfa0 },
  cavaleiro: { color: 0x2f62d8, trunks: true },
  pirata: { color: 0x1d3b8b, trunks: true },
  explorador: { color: 0x6b8e23, trunks: true },
};

// so characterById / buildSwimsuit / buildRobe / buildSpacesuit find them as soon as this module is imported
registerCharacters(MORE_B, SWIM_B);
