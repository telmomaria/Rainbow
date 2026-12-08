import * as THREE from 'three';
import { tone } from './audio';
import type { GameCtx } from './gamectx';
import { coinMesh, faceAwayFromRoad, Flyers, openSpot, reserveGround } from './places';
import { addNoSpawnZone } from './spawn';
import type { Interactable, Obstacle } from './world';

/**
 * Pinhata mexicana — Cidade do México (Telmo, 2026-12-08).
 *
 * Uma estrela de 7 bicos (corpo de franjas cor-de-rosa/amarelas/azuis, bicos de cores vivas com fitas a pender)
 * pendurada por uma corda de uma trave de madeira (dois postes), num largo de terra batida em relva aberta, longe
 * da estrada. Baloiça devagar sozinha; há um pau encostado ao poste.
 *  - 1.ª vez perto: "Uma pinhata! Bate-lhe com o pau!".
 *  - Tocar / clicar (pinhata, postes, corda) ou Enter ao lado = ela pega no pau (fica-lhe na mão direita), vira-se
 *    para a pinhata e dá uma pancada: braço sobe e desce, a pinhata salta, roda e baloiça com força, saem papelinhos,
 *    som de pancada + papel; a narradora conta ("Um!", "Dois!"… — se estiver a falar, só fica o número mais recente).
 *    Uma pancada de cada vez (~0,5 s entre pancadas).
 *  - A pinhata vai-se estragando: rasgões no corpo (pancadas ímpares) e bicos que caem ao chão (2, 4, 6, 8).
 *  - 10.ª pancada: parte-se — pedaços caem, chuva de papelinhos, 10 moedas caem e saltitam no chão e depois voam
 *    uma a uma até ela (+1 cada), "Partiste a pinhata! Olha as moedas!" e som de festa.
 *  - ~3 min de jogo depois (só conta no México e fora de pausas) desce uma pinhata nova pela corda.
 * Estado gravado em flags: `mexico:pinata` (s que faltam para a nova; 0 = inteira), `mexico:pinata:hits`,
 * `mexico:pinata:owed` (moedas ainda a caminho: pagas ao reconstruir, se se recarregar a meio), `mexico:pinata:told`.
 * Sem UI; nunca custa nada. QA (?debug): evento `rainbow-pinata` {regrow} · estado em landmarks.pinata.
 */

const HITS = 10;
const COINS = 10;
const REGROW_S = 180;
const COOLDOWN = 0.5;
const BAR_Y = 3.4; // crossbar height
const BODY_Y = 2.0; // pinata centre height (above her head: seen past her from the camera)
const SIZE = 1.3; // the pinata model scale
const ROPE = BAR_Y - BODY_Y;
const POST_X = 2.3;
const BODY_R = 0.36;
const GROUND_R = 3.6; // packed-earth circle
const REACH = 2.6; // Enter / tap radius

const matCache = new Map<number, THREE.MeshStandardMaterial>();
const m = (c: number, side: THREE.Side = THREE.FrontSide): THREE.MeshStandardMaterial => {
  const key = c + (side === THREE.DoubleSide ? 0x1000000 : 0);
  let x = matCache.get(key);
  if (!x) {
    x = new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, flatShading: true, side });
    matCache.set(key, x);
  }
  return x;
};

const SPIKE_COLS = [0xff2d55, 0xffd43b, 0x22b8cf, 0x51cf66, 0xff922b, 0xcc5de8, 0x4dabf7];
const RIBBON_COLS = [0xff2d55, 0xffd43b, 0x22b8cf, 0x51cf66, 0xff922b, 0xcc5de8, 0xffffff];

/** The 7 points: 6 round the middle (alternately a bit up / down) and one straight down. */
const SPIKE_DIRS: THREE.Vector3[] = [
  ...Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const e = i % 2 ? -0.28 : 0.32;
    return new THREE.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
  }),
  new THREE.Vector3(0, -1, 0),
];
/** Which spike falls off at which hit. */
const SPIKE_FALLS: Record<number, number> = { 2: 1, 4: 4, 6: 2, 8: 5 };

interface Bit {
  o: THREE.Object3D;
  v: THREE.Vector3;
  spin: THREE.Vector3;
  rest: number; // y where it lies on the ground
  bounces: number;
}

interface Confetto {
  p: THREE.Vector3;
  v: THREE.Vector3;
  r: THREE.Euler;
  w: THREE.Vector3;
  life: number;
}

/** A wooden stick with coloured tape: grip at the origin, along −Y. */
function stickMesh(): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.8, 7), m(0xb07a45));
  wood.position.y = -0.25;
  g.add(wood);
  [0xff2d55, 0xffd43b, 0x22b8cf].forEach((c, i) => {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.06, 7), m(c));
    band.position.y = -0.4 - i * 0.14;
    g.add(band);
  });
  g.traverse((o) => (o.castShadow = true));
  return g;
}

/** A spike: group origin in the middle of the cone (so it falls nicely), cone along `dir`, ribbons hanging from the tip. */
function spike(dir: THREE.Vector3, i: number): THREE.Group {
  const g = new THREE.Group();
  g.position.copy(dir).multiplyScalar(BODY_R + 0.24);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.56, 8), m(SPIKE_COLS[i]));
  cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  cone.castShadow = true;
  g.add(cone);
  // a fringe ring of another colour at the base
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.165, 0.08, 8), m(SPIKE_COLS[(i + 3) % 7]));
  ring.quaternion.copy(cone.quaternion);
  ring.position.copy(dir).multiplyScalar(-0.2);
  g.add(ring);
  // ribbons (fitas) hanging down from the tip
  const tip = dir.clone().multiplyScalar(0.28);
  for (let k = 0; k < 3; k++) {
    const len = 0.5 + ((i + k) % 3) * 0.12;
    const rib = new THREE.Mesh(new THREE.PlaneGeometry(0.04, len), m(RIBBON_COLS[(i + k * 2) % 7], THREE.DoubleSide));
    rib.geometry.translate(0, -len / 2, 0);
    rib.position.set(tip.x + (k - 1) * 0.03, tip.y, tip.z);
    rib.rotation.y = k * 1.1;
    rib.userData.ribbon = k + i;
    g.add(rib);
  }
  return g;
}

function pinataBody(): { body: THREE.Group; shell: THREE.Group; spikes: THREE.Group[]; rips: THREE.Mesh[]; ribbons: THREE.Mesh[] } {
  const body = new THREE.Group();
  const shell = new THREE.Group();
  body.add(shell);
  // the ball, covered in fringe bands
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(BODY_R, 1), m(0xff4d9d));
  ball.castShadow = true;
  shell.add(ball);
  const bands: [number, number][] = [[0.22, 0xffd43b], [0.06, 0x22b8cf], [-0.1, 0xff922b], [-0.24, 0x51cf66]];
  for (const [y, c] of bands) {
    const r = Math.sqrt(Math.max(0.01, BODY_R * BODY_R - y * y)) + 0.015;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.02, 0.07, 12, 1, true), m(c, THREE.DoubleSide));
    band.position.y = y;
    shell.add(band);
  }
  // a little loop on top for the rope
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.015, 6, 10), m(0x8a6b4a));
  loop.position.y = BODY_R + 0.04;
  shell.add(loop);
  const spikes = SPIKE_DIRS.map((d, i) => spike(d, i));
  for (const s of spikes) body.add(s);
  // rips (hidden until hit): dark torn patches with a curled flap
  const rips: THREE.Mesh[] = [];
  const ripDirs = [[0.5, 0.2, 0.84], [-0.7, -0.1, 0.7], [0.2, 0.5, -0.84], [-0.4, -0.45, -0.8], [0.9, -0.3, 0.3]];
  for (const [x, y, z] of ripDirs) {
    const d = new THREE.Vector3(x, y, z).normalize();
    const rip = new THREE.Mesh(new THREE.CircleGeometry(0.1, 5), m(0x3b1f2b, THREE.DoubleSide));
    rip.position.copy(d).multiplyScalar(BODY_R + 0.03);
    rip.lookAt(d.clone().multiplyScalar(2));
    rip.scale.set(1.3, 0.8, 1);
    const flap = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.09), m(0xff4d9d, THREE.DoubleSide));
    flap.position.set(0, -0.08, 0.04);
    flap.rotation.x = 0.9;
    rip.add(flap);
    rip.visible = false;
    shell.add(rip);
    rips.push(rip);
  }
  const ribbons: THREE.Mesh[] = [];
  body.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.userData.ribbon !== undefined) ribbons.push(o as THREE.Mesh);
  });
  return { body, shell, spikes, rips, ribbons };
}

type PinataApi = { regrow(): void };
let current: PinataApi | null = null;
if (typeof window !== 'undefined') {
  window.addEventListener('rainbow-pinata', (e) => {
    const d = (e as CustomEvent).detail as { regrow?: boolean } | null;
    if (d?.regrow) current?.regrow();
  });
}

/** The pinata, or null if the city has no open spot for it. Builds after the landmark plots (they are obstacles). */
export function buildPinata(scene: THREE.Scene, obstacles: Obstacle[], rng: () => number, ctx: GameCtx): { things: Interactable[]; debug: Record<string, unknown> } | null {
  const spot = openSpot(obstacles, rng, GROUND_R + 0.6, { minD: 30, maxD: 120, roadGap: 6 });
  if (!spot) return null;
  const rot = faceAwayFromRoad(spot.x, spot.z);
  const area: Obstacle = { minX: spot.x - GROUND_R, maxX: spot.x + GROUND_R, minZ: spot.z - GROUND_R, maxZ: spot.z + GROUND_R };
  reserveGround(obstacles, area, 3);
  addNoSpawnZone({ minX: area.minX - 1, maxX: area.maxX + 1, minZ: area.minZ - 1, maxZ: area.maxZ + 1 });

  const root = new THREE.Group();
  root.position.set(spot.x, 0, spot.z);
  root.rotation.y = rot;
  scene.add(root);
  const toWorld = (lx: number, lz: number) => new THREE.Vector3(lx, 0, lz).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot).add(spot);

  // packed earth, a few paper scraps from earlier parties
  const earth = new THREE.Mesh(new THREE.CircleGeometry(GROUND_R, 20), new THREE.MeshStandardMaterial({ color: 0xc9a878, roughness: 1 }));
  earth.rotation.x = -Math.PI / 2;
  earth.position.y = 0.025;
  earth.receiveShadow = true;
  root.add(earth);
  for (let i = 0; i < 14; i++) {
    const a = rng() * Math.PI * 2;
    const r = 0.8 + rng() * (GROUND_R - 1);
    const scrap = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.06), m(SPIKE_COLS[i % 7], THREE.DoubleSide));
    scrap.rotation.set(-Math.PI / 2, 0, rng() * 3);
    scrap.position.set(Math.cos(a) * r, 0.035, Math.sin(a) * r);
    root.add(scrap);
  }
  // the frame: two posts and a crossbar, painted in bright stripes at the top
  const wood = m(0x8b5a2b);
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, BAR_Y + 0.2, 8), wood);
    post.position.set(s * POST_X, (BAR_Y + 0.2) / 2, 0);
    post.castShadow = true;
    root.add(post);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.16, 8), m(0x8f8a80));
    foot.position.set(s * POST_X, 0.08, 0);
    root.add(foot);
    for (let k = 0; k < 3; k++) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.12, 8), m(SPIKE_COLS[(k * 2 + (s > 0 ? 1 : 0)) % 7]));
      band.position.set(s * POST_X, 2.4 + k * 0.3, 0);
      root.add(band);
    }
  }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, POST_X * 2 + 0.5, 8), wood);
  bar.rotation.z = Math.PI / 2;
  bar.position.y = BAR_Y;
  bar.castShadow = true;
  root.add(bar);
  // a little papel picado string along the bar
  for (let k = 0; k < 9; k++) {
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.32), m([0xce1126, 0xffffff, 0x006847][k % 3], THREE.DoubleSide));
    flag.position.set(-POST_X + 0.45 + k * ((POST_X * 2 - 0.9) / 8), BAR_Y - 0.22, 0.02);
    root.add(flag);
  }
  // the stick, leaning against the left post (a hint: it's for hitting)
  const restStick = stickMesh();
  restStick.position.set(-POST_X + 0.18, 0.65, 0.12);
  restStick.rotation.set(0, 0, Math.PI - 0.22);
  root.add(restStick);

  // pendulum: pivot at the bar; rope + pinata hang from it
  const pivot = new THREE.Group();
  pivot.position.y = BAR_Y;
  root.add(pivot);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1, 5), m(0xd8c49a));
  rope.geometry.translate(0, -0.5, 0);
  pivot.add(rope);
  const hang = new THREE.Group(); // where the pinata hangs (rope end)
  hang.position.y = -ROPE;
  pivot.add(hang);

  // solids: the posts, and a small one under the pinata (she doesn't walk through it)
  const solid = (lx: number, lz: number, h: number): void => {
    const c = toWorld(lx, lz);
    obstacles.push({ minX: c.x - h, maxX: c.x + h, minZ: c.z - h, maxZ: c.z + h });
  };
  solid(-POST_X, 0, 0.25);
  solid(POST_X, 0, 0.25);
  solid(0, 0, 0.45);

  // --- state
  let p = pinataBody();
  hang.add(p.body);
  let hits = Math.min(HITS - 1, ctx.flag('mexico:pinata:hits'));
  let regrowIn = ctx.flag('mexico:pinata');
  let broken = regrowIn > 0;
  const owed0 = ctx.flag('mexico:pinata:owed');
  if (owed0 > 0) {
    // reloaded while the coins were still flying to her: pay them now
    ctx.addCoins(owed0);
    ctx.setFlag('mexico:pinata:owed', 0);
  }
  let owed = 0;
  const applyDamage = (): void => {
    for (let h = 1; h <= hits; h++) if (SPIKE_FALLS[h] !== undefined) p.spikes[SPIKE_FALLS[h]].visible = false;
    p.rips.forEach((r, i) => (r.visible = i < Math.ceil(hits / 2)));
  };
  if (broken) {
    p.body.visible = false;
    rope.scale.y = ROPE * 0.55;
    hits = 0;
  } else {
    rope.scale.y = ROPE;
    applyDamage();
  }

  const flyers = new Flyers(scene);
  const bits: Bit[] = [];
  const coins: Bit[] = [];
  let coinsT = -1; // s since the coins landed (they fly to her after a moment)

  // confetti: one instanced mesh for every burst
  const MAXC = 220;
  const confMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.07, 0.05), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }), MAXC);
  confMesh.frustumCulled = false;
  const confCol = new THREE.Color();
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < MAXC; i++) {
    confMesh.setMatrixAt(i, zero);
    confMesh.setColorAt(i, confCol.set(RIBBON_COLS[i % 7] === 0xffffff ? 0xff4d9d : RIBBON_COLS[i % 7]));
  }
  scene.add(confMesh);
  const confetti: (Confetto | null)[] = new Array(MAXC).fill(null);
  let confNext = 0;
  let confAlive = 0;
  const burst = (at: THREE.Vector3, n: number, power: number): void => {
    for (let k = 0; k < n; k++) {
      const i = confNext;
      confNext = (confNext + 1) % MAXC;
      if (!confetti[i]) confAlive++;
      const a = Math.random() * Math.PI * 2;
      const s = power * (0.4 + Math.random() * 0.8);
      confetti[i] = {
        p: at.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4)),
        v: new THREE.Vector3(Math.cos(a) * s, 1 + Math.random() * power * 1.2, Math.sin(a) * s),
        r: new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6),
        w: new THREE.Vector3(Math.random() * 12 - 6, Math.random() * 12 - 6, Math.random() * 12 - 6),
        life: 3.5 + Math.random() * 2,
      };
    }
  };
  const mtx = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const updateConfetti = (dt: number): void => {
    if (!confAlive) return;
    confetti.forEach((c, i) => {
      if (!c) return;
      c.life -= dt;
      if (c.life <= 0) {
        confetti[i] = null;
        confAlive--;
        confMesh.setMatrixAt(i, zero);
        return;
      }
      if (c.p.y > 0.04) {
        // paper flutters: strong drag, slow fall, a little sideways wobble
        c.v.y -= 9.8 * dt;
        c.v.multiplyScalar(Math.max(0, 1 - dt * 3.2));
        c.v.y = Math.max(c.v.y, -1.1);
        c.p.addScaledVector(c.v, dt);
        c.p.x += Math.sin(c.life * 7 + i) * dt * 0.3;
        c.r.x += c.w.x * dt;
        c.r.y += c.w.y * dt;
        c.r.z += c.w.z * dt;
      } else {
        c.p.y = 0.04;
        c.r.x = -Math.PI / 2;
      }
      q.setFromEuler(c.r);
      const s = Math.min(1, c.life);
      mtx.compose(c.p, q, one.set(s, s, s));
      confMesh.setMatrixAt(i, mtx);
    });
    confMesh.instanceMatrix.needsUpdate = true;
  };

  // pendulum state (pivot rotations x / z) and the pinata's own spin
  let ax = 0;
  let az = 0;
  let vx = 0;
  let vz = 0;
  let spinV = 0;
  let squash = 0;
  let t = rng() * 10;
  let cool = 0;
  let told = ctx.flag('mexico:pinata:told') > 0;
  let regrowAnim = -1; // 0..1 while a new pinata comes down the rope

  // --- the stick in her hand and the swing
  const heldStick = stickMesh();
  let holding = false;
  let swingT = -1;
  let swingArm: THREE.Object3D | null = null;
  let armRest = new THREE.Euler();
  const dropStick = (): void => {
    if (!holding) return;
    holding = false;
    heldStick.removeFromParent();
    restStick.visible = true;
    if (swingArm) swingArm.rotation.copy(armRest);
    swingArm = null;
    swingT = -1;
  };
  const takeStick = (): THREE.Object3D | null => {
    const arm = ctx.herArms?.()[1] ?? null;
    if (!arm) return null; // characters without arms (the unicorn): she bumps it, no stick
    if (ctx.carried()) ctx.stowCarried();
    if (heldStick.parent !== arm) {
      arm.add(heldStick);
      heldStick.position.set(0, -0.5, 0.02);
      heldStick.rotation.set(0, 0, 0);
    }
    holding = true;
    restStick.visible = false;
    return arm;
  };

  const herDist = (): number => Math.hypot(ctx.player.x - spot.x, ctx.player.z - spot.z);
  const bodyWorld = (): THREE.Vector3 => p.body.getWorldPosition(new THREE.Vector3());

  /** Something falls off (a spike, a shell piece): reparent to the scene and let it drop. */
  const drop = (o: THREE.Object3D, push: THREE.Vector3, rest: number): void => {
    scene.attach(o);
    bits.push({
      o,
      v: push.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.2, 1 + Math.random(), (Math.random() - 0.5) * 1.2)),
      spin: new THREE.Vector3(Math.random() * 8 - 4, Math.random() * 8 - 4, Math.random() * 8 - 4),
      rest,
      bounces: 0,
    });
  };

  const thump = (): void => {
    tone(150, 0, 0.09, 'square', 0.1);
    tone(95, 0.01, 0.14, 'sine', 0.2);
    [0.03, 0.06, 0.1, 0.13].forEach((d, k) => tone(2400 + k * 500, d, 0.025, 'triangle', 0.02)); // paper rustle
  };
  const party = (): void => {
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.1 + i * 0.11, 0.14, 'triangle', 0.06));
    [0, 0.35, 0.7].forEach((d) => tone(1568, 0.9 + d, 0.06, 'square', 0.025));
  };
  const NUMBERS = ['Um!', 'Dois!', 'Três!', 'Quatro!', 'Cinco!', 'Seis!', 'Sete!', 'Oito!', 'Nove!'];

  const breakIt = (away: THREE.Vector3): void => {
    const at = bodyWorld();
    // the spikes still on, then the shell in four pieces
    for (const s of p.spikes) if (s.visible && s.parent === p.body) drop(s, away.clone().multiplyScalar(1.5), 0.12);
    for (let k = 0; k < 4; k++) {
      const piece = new THREE.Mesh(
        new THREE.SphereGeometry(BODY_R * SIZE, 6, 4, (k * Math.PI) / 2, Math.PI / 2, 0, Math.PI * (k % 2 ? 0.6 : 1)),
        m([0xff4d9d, 0xffd43b, 0x22b8cf, 0xff922b][k], THREE.DoubleSide),
      );
      piece.castShadow = true;
      piece.position.copy(at);
      scene.add(piece);
      const a = (k + 0.5) * (Math.PI / 2);
      drop(piece, new THREE.Vector3(Math.cos(a) * 1.6, 0.5, Math.sin(a) * 1.6), 0.1);
    }
    p.body.visible = false;
    rope.scale.y = ROPE * 0.55; // the rope end is left dangling
    burst(at, 140, 2.6);
    // 10 coins pour out, bounce on the earth, then fly to her
    for (let k = 0; k < COINS; k++) {
      const c = coinMesh();
      c.position.copy(at);
      scene.add(c);
      const a = (k / COINS) * Math.PI * 2 + Math.random() * 0.4;
      const s = 0.8 + Math.random() * 1.4;
      coins.push({ o: c, v: new THREE.Vector3(Math.cos(a) * s, 1.5 + Math.random() * 1.5, Math.sin(a) * s), spin: new THREE.Vector3(0, 0, 6 + Math.random() * 6), rest: 0.17, bounces: 0 });
    }
    coinsT = 0;
    owed = COINS;
    ctx.setFlag('mexico:pinata:owed', owed);
    broken = true;
    regrowIn = REGROW_S;
    hits = 0;
    ctx.setFlag('mexico:pinata', regrowIn);
    ctx.setFlag('mexico:pinata:hits', 0);
    party();
    ctx.say(['Partiste a pinhata! Olha as moedas!']);
  };

  /** The moment the stick (or she) hits it. */
  const impact = (): void => {
    if (broken) return;
    hits++;
    const at = bodyWorld();
    const away = new THREE.Vector3(at.x - ctx.player.x, 0, at.z - ctx.player.z);
    if (away.lengthSq() < 1e-4) away.set(0, 0, 1);
    away.normalize();
    thump();
    if (hits >= HITS) {
      breakIt(away);
      return;
    }
    ctx.setFlag('mexico:pinata:hits', hits);
    // swing it hard, away from her (local frame of the frame), spin it, squash it
    const local = away.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -rot);
    vx += -local.z * 1.6;
    vz += local.x * 1.6;
    spinV += (Math.random() < 0.5 ? -1 : 1) * (4 + Math.random() * 3);
    squash = 1;
    burst(at, 18, 1.4);
    // damage
    const fall = SPIKE_FALLS[hits];
    if (fall !== undefined && p.spikes[fall].visible) drop(p.spikes[fall], away.clone().multiplyScalar(1.2), 0.12);
    p.rips.forEach((r, i) => (r.visible = i < Math.ceil(hits / 2)));
    ctx.say([NUMBERS[hits - 1]]);
  };

  const hit = (): void => {
    if (broken || cool > 0 || ctx.isPaused() || ctx.isDriving()) return;
    if (herDist() > REACH + 0.6) return;
    cool = COOLDOWN;
    const b = bodyWorld();
    ctx.walkAnim(0, b.x, b.z); // face the pinata
    const arm = takeStick();
    if (arm) {
      if (swingArm !== arm) {
        swingArm = arm;
        armRest = arm.rotation.clone();
      }
      swingT = 0;
    } else impact(); // no arms: a bump straight away
  };

  const regrow = (): void => {
    if (!broken) return;
    broken = false;
    regrowIn = 0;
    hits = 0;
    ctx.setFlag('mexico:pinata', 0);
    ctx.setFlag('mexico:pinata:hits', 0);
    // clear the old pieces, hang a brand-new pinata (it comes down the rope)
    const dispose = (o: THREE.Object3D): void => {
      o.removeFromParent();
      o.traverse((x) => (x as THREE.Mesh).geometry?.dispose()); // materials are shared (cache): kept
    };
    for (const b of bits) dispose(b.o);
    bits.length = 0;
    dispose(p.body);
    p = pinataBody();
    hang.add(p.body);
    regrowAnim = 0;
    if (herDist() < 20) {
      [784, 988, 1175].forEach((f, i) => tone(f, i * 0.1, 0.1, 'triangle', 0.05));
      ctx.say(['Uma pinhata nova!']);
    }
  };
  current = { regrow: () => (regrowIn = Math.min(regrowIn, 0.5)) };

  const debug: Record<string, unknown> = { at: [+spot.x.toFixed(1), +spot.z.toFixed(1)], rot: +rot.toFixed(2) };
  const writeDebug = (): void => {
    debug.hits = hits;
    debug.broken = broken;
    debug.regrowIn = +regrowIn.toFixed(1);
    debug.owed = owed;
    debug.holding = holding;
    debug.spikes = p.spikes.filter((s) => s.visible && s.parent === p.body).length;
    debug.rips = p.rips.filter((r) => r.visible).length;
  };
  writeDebug();

  let saveT = 0;
  let dbgT = 0;
  const physics = (b: Bit, dt: number): boolean => {
    if (b.bounces > 2) return false;
    b.v.y -= 9.8 * dt;
    b.o.position.addScaledVector(b.v, dt);
    b.o.rotation.x += b.spin.x * dt;
    b.o.rotation.y += b.spin.y * dt;
    b.o.rotation.z += b.spin.z * dt;
    if (b.o.position.y < b.rest) {
      b.o.position.y = b.rest;
      b.v.y = -b.v.y * 0.35;
      b.v.x *= 0.5;
      b.v.z *= 0.5;
      b.spin.multiplyScalar(0.4);
      b.bounces++;
    }
    return true;
  };

  return {
    things: [
      {
        object: root,
        position: new THREE.Vector3(spot.x, 0, spot.z),
        radius: REACH,
        requiresClick: true,
        keepClear: 1.3,
        interact() {
          hit();
          return false; // never a seat
        },
        update(dt) {
          dt = Math.min(dt, 0.1);
          flyers.update(dt);
          updateConfetti(dt);
          for (const b of bits) physics(b, dt);
          for (const c of coins) physics(c, dt);
          // the coins on the ground fly to her one by one (+1 each)
          if (coinsT >= 0) {
            coinsT += dt;
            if (coinsT > 1.3) {
              coinsT = -1;
              coins.forEach((c, k) => {
                const from = c.o.position.clone();
                c.o.removeFromParent();
                const fly = coinMesh();
                flyers.send(fly, from, () => ctx.player.clone().setY(ctx.player.y + 1.1), 0.55, k * 0.12, () => {
                  ctx.addCoins(1);
                  tone(1318 + (k % 3) * 120, 0, 0.07, 'triangle', 0.05);
                  owed = Math.max(0, owed - 1);
                  ctx.setFlag('mexico:pinata:owed', owed);
                });
              });
              coins.length = 0;
            }
          }
          if (ctx.isPaused()) return;
          t += dt;
          cool = Math.max(0, cool - dt);
          const d = herDist();

          // first time near: the narrator
          if (!told && d < 8 && !ctx.isDriving() && !broken) {
            told = true;
            ctx.setFlag('mexico:pinata:told', 1);
            ctx.say(['Uma pinhata! Bate-lhe com o pau!']);
          }

          // the stick goes back to the post when she walks away, drives or takes something else
          if (holding && (d > 7 || ctx.isDriving() || ctx.carried())) dropStick();
          if (holding && heldStick.parent && ctx.herArms?.()[1] !== heldStick.parent) {
            // her model was rebuilt (clothes…): the stick moves to the new arm
            swingArm = null;
            swingT = -1;
            const arm = ctx.herArms?.()[1];
            if (arm) {
              arm.add(heldStick);
              heldStick.position.set(0, -0.5, 0.02);
            } else dropStick();
          }

          // the swing: arm up behind the head, down hard (impact), back down
          if (swingT >= 0 && swingArm) {
            const before = swingT;
            swingT += dt;
            const z0 = armRest.z * 0.3;
            let a: number;
            if (swingT < 0.16) a = THREE.MathUtils.lerp(armRest.x, 3.0, swingT / 0.16);
            else if (swingT < 0.26) a = THREE.MathUtils.lerp(3.0, 2.2, (swingT - 0.16) / 0.1);
            else if (swingT < 0.45) a = THREE.MathUtils.lerp(2.2, armRest.x, (swingT - 0.26) / 0.19);
            else a = armRest.x;
            swingArm.rotation.set(a, armRest.y, z0);
            if (before < 0.24 && swingT >= 0.24) impact();
            if (swingT >= 0.45) {
              swingArm.rotation.copy(armRest);
              swingT = -1;
            }
          }

          // pendulum: gentle drift on its own, damped
          const g = 9.8 / ROPE;
          vx += (-g * Math.sin(ax) + Math.sin(t * 0.7) * 0.05) * dt;
          vz += (-g * Math.sin(az) + Math.cos(t * 0.53) * 0.04) * dt;
          vx *= Math.max(0, 1 - dt * 0.6);
          vz *= Math.max(0, 1 - dt * 0.6);
          ax += vx * dt;
          az += vz * dt;
          ax = THREE.MathUtils.clamp(ax, -0.6, 0.6);
          az = THREE.MathUtils.clamp(az, -0.6, 0.6);
          pivot.rotation.set(ax, 0, az);
          spinV *= Math.max(0, 1 - dt * 1.2);
          p.body.rotation.y += (spinV + 0.15) * dt;
          squash = Math.max(0, squash - dt * 4);
          const sq = Math.sin(squash * Math.PI) * 0.18;
          p.body.scale.set(SIZE * (1 + sq), SIZE * (1 - sq), SIZE * (1 + sq));
          // ribbons flutter
          for (const r of p.ribbons) r.rotation.x = Math.sin(t * 2.4 + (r.userData.ribbon as number)) * 0.15 + (vx + vz) * 0.25;

          // a new pinata comes down the rope
          if (regrowAnim >= 0) {
            regrowAnim = Math.min(1, regrowAnim + dt / 1.6);
            const k = 1 - Math.pow(1 - regrowAnim, 3);
            rope.scale.y = THREE.MathUtils.lerp(0.3, ROPE, k);
            hang.position.y = -rope.scale.y;
            p.body.scale.setScalar(SIZE * (0.3 + 0.7 * k));
            if (regrowAnim >= 1) {
              regrowAnim = -1;
              hang.position.y = -ROPE;
            }
          }

          // regrow timer (game time, only here, saved every few seconds)
          if (broken) {
            regrowIn = Math.max(0, regrowIn - dt);
            saveT -= dt;
            if (regrowIn <= 0) regrow();
            else if (saveT <= 0) {
              saveT = 3;
              ctx.setFlag('mexico:pinata', Math.ceil(regrowIn));
            }
          }

          dbgT -= dt;
          if (dbgT <= 0) {
            dbgT = 0.25;
            writeDebug();
          }
        },
      },
    ],
    debug,
  };
}
