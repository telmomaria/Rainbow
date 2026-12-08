import * as THREE from 'three';
import { speak, tone } from './audio';
import { flagTexture } from './flags';
import { APOLLO, moonHeight } from './moon';
import type { QuestionNpc } from './npcs';
import { QUESTIONS, type Question } from './questions';
import { PERSON_BODY_HALF, PERSON_CLEAR, type Interactable, type Obstacle } from './world';

/**
 * Apollo 11 on the Moon (Telmo, 2026-12-07): the Eagle lunar module, the US flag with its top bar, footprints in the dust,
 * and Neil Armstrong + Buzz Aldrin hopping slowly about. They are the Moon's question characters: same flow as the
 * city question-givers (main.ts meet → askQuestion), but they never leave — after a question they wait for her to step
 * back, then hold the next one. They only ask the Moon's own questions (QUESTIONS with city 'Lua': planets and space).
 */

/** The Eagle (descent stage centre). */
const EAGLE = { x: APOLLO.x - 2, z: APOLLO.z - 2 } as const;
/** The US flag pole. */
const FLAG = { x: APOLLO.x + 4.2, z: APOLLO.z + 2.6 } as const;
/** Each astronaut hops around his own spot (clear of the Eagle and the flag). */
const HOMES = [
  { x: APOLLO.x + 3.5, z: APOLLO.z - 4 },
  { x: APOLLO.x + 0.5, z: APOLLO.z + 4.5 },
];
const WANDER = 3.2;
const MEET_RADIUS = PERSON_CLEAR + 0.35;
/** They stop hopping and turn to her inside this distance. */
const STOP_DIST = 8;
/** They introduce themselves when she first comes this close. */
const HELLO_DIST = 9;
/** Astronauts who already introduced themselves (this page session; survives leaving and coming back to the Moon). */
const INTRODUCED = new Set<string>();
const HOP_PERIOD = 1.15; // s — slow Moon hops
const HOP_SPEED = 0.9; // m/s
const BODY_R = 0.6;

const INTROS = [
  'Olá! Sou o Neil Armstrong. Fui o primeiro a pisar a Lua!',
  'Olá! Eu sou o Buzz Aldrin! Cheguei à Lua com o Neil, na Apollo 11.',
];

const MOON_QUESTIONS = (): Question[] => QUESTIONS.filter((q) => q.city === 'Lua');

/** A Moon question nobody is holding: unsolved first, then solved ones as a review (like nextQuestion). */
function pickQuestion(available: (id: string) => boolean, recyclable: (id: string) => boolean, reserved: Set<string>): Question | null {
  const all = MOON_QUESTIONS().filter((q) => !reserved.has(q.id));
  let pool = all.filter((q) => available(q.id));
  if (pool.length === 0) pool = all.filter((q) => recyclable(q.id));
  if (pool.length === 0) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

interface Astronaut extends QuestionNpc {
  name: string;
  intro: string;
  /** null while introducing; true once said (reset when she goes far away) */
  greeted: boolean;
  /** said his "Olá! Sou o…" already (later visits: only the radio beep) */
  introduced: boolean;
  greeting: boolean;
  /** a question is ready (false while none is available / just asked) */
  ready: boolean;
  /** after a question: re-armed once she steps back (no question straight after the last one) */
  armed: boolean;
  rest: number;
  hopT: number;
}

/** Neil Armstrong and Buzz Aldrin — duck-typed as Npcs (list/update/dismiss) so main.ts treats them like any question-giver. */
export class Astronauts {
  readonly list: Astronaut[] = [];
  private readonly reserved = new Set<string>();
  private time = 0;

  constructor(
    scene: THREE.Scene,
    private readonly obstacles: Obstacle[],
    private readonly available: (id: string) => boolean,
    private readonly recyclable: (id: string) => boolean,
  ) {
    HOMES.forEach((h, i) => {
      const group = buildAstronaut(i);
      group.position.set(h.x, moonHeight(h.x, h.z), h.z);
      group.rotation.y = Math.random() * Math.PI * 2;
      scene.add(group);
      const body: Obstacle = { minX: 0, maxX: 0, minZ: 0, maxZ: 0, height: 2 };
      const a: Astronaut = {
        group,
        question: MOON_QUESTIONS()[0],
        leaving: null,
        home: new THREE.Vector3(h.x, 0, h.z),
        target: null,
        wait: Math.random(),
        step: 0,
        body,
        name: i === 0 ? 'Neil Armstrong' : 'Buzz Aldrin',
        intro: INTROS[i],
        greeted: false,
        introduced: false,
        greeting: false,
        ready: false,
        armed: true,
        rest: 0,
        hopT: Math.random() * HOP_PERIOD,
      };
      this.syncBody(a);
      obstacles.push(body);
      this.list.push(a);
      this.refill(a);
    });
  }

  private refill(a: Astronaut): void {
    const q = pickQuestion(this.available, this.recyclable, this.reserved);
    if (!q) return;
    a.question = q;
    a.ready = true;
    this.reserved.add(q.id);
  }

  /** The astronaut she just walked up to (after he said hello), if any. */
  update(dt: number, player: THREE.Vector3, paused = false): QuestionNpc | null {
    this.time += dt;
    let met: Astronaut | null = null;
    this.list.forEach((a, i) => {
      const g = a.group;
      const d = Math.hypot(g.position.x - player.x, g.position.z - player.z);
      if (!a.ready) {
        a.rest -= dt;
        if (a.rest <= 0) {
          a.rest = 1; // try again in a second (all questions may be waiting their ~3 min)
          this.refill(a);
        }
      }
      if (d > MEET_RADIUS + 2.5) a.armed = true;
      // a new visit: only a radio beep (the full "Olá! Sou o…" is said once per game session — Telmo 2026-12-08: no
      // repeated introductions every time she hops away and back)
      if (d > 30 && a.greeted) {
        a.greeted = false;
        a.introduced = true;
      }

      // hop about near home; stand (still bobbing a little) and face her when she is close
      const moving = !paused && d >= STOP_DIST && this.stroll(a, dt);
      if (!paused) a.hopT += dt * (moving ? 1 : 0.55);
      const ph = (a.hopT % HOP_PERIOD) / HOP_PERIOD;
      let lift = Math.sin(ph * Math.PI) * (moving ? 0.45 : 0.12);
      if (a.cheer) {
        a.cheer = Math.max(0, a.cheer - dt);
        lift = Math.abs(Math.sin(a.cheer * 6)) * 0.8; // a present: big happy Moon hops
      }
      g.position.y = moonHeight(g.position.x, g.position.z) + lift;
      // legs tuck in the air, arms float out a little
      const tuck = Math.sin(ph * Math.PI) * (moving ? 0.5 : 0.15);
      const legL = g.getObjectByName('legL');
      const legR = g.getObjectByName('legR');
      if (legL) legL.rotation.x = -tuck;
      if (legR) legR.rotation.x = -tuck;
      const armL = g.getObjectByName('armL');
      if (armL) armL.rotation.z = -0.35 - tuck * 0.4;
      const arm = g.getObjectByName('arm');
      if (arm) {
        const wave = d < 12 && !moving;
        arm.rotation.z = wave ? 2.5 + Math.sin(this.time * 5 + i) * 0.4 : 0.35 + tuck * 0.4;
      }
      if (!moving && d < 12) turnTo(g, player.x - g.position.x, player.z - g.position.z, dt * 4);
      this.syncBody(a);

      // "Olá! Sou o Neil Armstrong…" — once per visit, before the first question
      if (!paused && !a.greeted && !a.greeting && d < HELLO_DIST && !document.querySelector('.quiz') && !speechSynthesis.speaking) {
        a.greeting = true;
        tone(660, 0, 0.08, 'sine', 0.04); // radio beep
        tone(880, 0.1, 0.08, 'sine', 0.04);
        void (a.introduced || INTRODUCED.has(a.name) ? Promise.resolve() : speak([a.intro])).then(() => {
          INTRODUCED.add(a.name);
          a.greeting = false;
          a.greeted = true;
        });
      }
      if (!met && a.ready && a.armed && a.greeted && d < MEET_RADIUS) met = a;
    });
    return met;
  }

  /** One hop step towards a spot near home. True while moving. */
  private stroll(a: Astronaut, dt: number): boolean {
    const g = a.group;
    if (a.wait > 0) {
      a.wait -= dt;
      return false;
    }
    if (!a.target) {
      const ang = Math.random() * Math.PI * 2;
      const r = Math.random() * WANDER;
      const t = new THREE.Vector3(a.home.x + Math.cos(ang) * r, 0, a.home.z + Math.sin(ang) * r);
      if (t.distanceTo(new THREE.Vector3(g.position.x, 0, g.position.z)) < 1.2 || !isFreeIgnoring(t.x, t.z, BODY_R, this.obstacles, a.body)) {
        a.wait = 0.4;
        return false;
      }
      a.target = t;
    }
    const dx = a.target.x - g.position.x;
    const dz = a.target.z - g.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.3) {
      a.target = null;
      a.wait = 0.8 + Math.random() * 2;
      return false;
    }
    const s = Math.min(HOP_SPEED * dt, dist);
    const nx = g.position.x + (dx / dist) * s;
    const nz = g.position.z + (dz / dist) * s;
    if (!isFreeIgnoring(nx, nz, BODY_R, this.obstacles, a.body)) {
      a.target = null;
      a.wait = 0.3;
      return false;
    }
    g.position.x = nx;
    g.position.z = nz;
    turnTo(g, dx, dz, dt * 5);
    return true;
  }

  /** The question was asked (right or wrong): he stays, and holds another one once she steps back. */
  dismiss(n: QuestionNpc): void {
    const a = n as Astronaut;
    this.reserved.delete(a.question.id);
    a.ready = false;
    a.armed = false;
    a.rest = 2;
  }

  private syncBody(a: Astronaut): void {
    const h = PERSON_BODY_HALF;
    const { x, z } = a.group.position;
    a.body.minX = x - h;
    a.body.maxX = x + h;
    a.body.minZ = z - h;
    a.body.maxZ = z + h;
  }

  /** QA (?debug): where they are and what they hold. */
  debug(): object {
    return this.list.map((a) => ({
      name: a.name,
      x: +a.group.position.x.toFixed(1),
      z: +a.group.position.z.toFixed(1),
      q: a.ready ? a.question.id : null,
      greeted: a.greeted,
    }));
  }
}

function isFreeIgnoring(x: number, z: number, r: number, obstacles: Obstacle[], ignore: Obstacle): boolean {
  for (const o of obstacles) {
    if (o === ignore) continue;
    if (x + r > o.minX && x - r < o.maxX && z + r > o.minZ && z - r < o.maxZ) return false;
  }
  return true;
}

/** Turn a group (whose face looks at -Z) smoothly towards (dx, dz). */
function turnTo(g: THREE.Object3D, dx: number, dz: number, k: number): void {
  const target = Math.atan2(dx, dz) + Math.PI;
  let diff = target - g.rotation.y;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  g.rotation.y += diff * Math.min(1, k);
}

const std = (color: number, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra });

/** A 1969 moonwalker: white suit, backpack, helmet with the gold visor raised (his face shows), US flag on the left shoulder. */
function buildAstronaut(which: number): THREE.Group {
  const g = new THREE.Group();
  const suit = std(0xf4f4f0, { roughness: 0.85 });
  const grey = std(0x9aa0a6);
  const shadow = (m: THREE.Mesh) => ((m.castShadow = true), m);

  // legs (pivots at the hips; boots at the bottom)
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.name = side < 0 ? 'legL' : 'legR';
    pivot.position.set(side * 0.18, 0.72, 0);
    const leg = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.4, 4, 10), suit));
    leg.position.y = -0.32;
    const boot = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.4), grey));
    boot.position.set(0, -0.64, -0.05);
    pivot.add(leg, boot);
    g.add(pivot);
  }
  // body
  const torso = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 0.5, 6, 14), suit));
  torso.position.y = 1.2;
  torso.scale.set(1, 1, 0.85);
  // chest control box with a few buttons
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.14), grey);
  chest.position.set(0, 1.25, -0.36);
  const btnCols = [0xe03131, 0x1971c2, 0xffd43b];
  btnCols.forEach((c, k) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 8), std(c, { emissive: c, emissiveIntensity: 0.3 }));
    b.rotation.x = Math.PI / 2;
    b.position.set(-0.12 + k * 0.12, 1.25, -0.44);
    g.add(b);
  });
  // hoses
  for (const s of [-1, 1]) {
    const hose = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.025, 6, 12, Math.PI), std(s < 0 ? 0x1971c2 : 0xe03131));
    hose.position.set(s * 0.2, 1.05, -0.36);
    hose.rotation.y = Math.PI / 2;
    g.add(hose);
  }
  // backpack (life support)
  const pack = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.85, 0.34), suit));
  pack.position.set(0, 1.35, 0.48);
  const packTop = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.26), grey);
  packTop.position.set(0, 1.84, 0.48);
  g.add(torso, chest, pack, packTop);

  // arms: right one ('arm') waves; left one carries the flag patch
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.name = side > 0 ? 'arm' : 'armL';
    pivot.position.set(side * 0.48, 1.55, 0);
    const up = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.5, 4, 10), suit));
    up.position.y = -0.33;
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), grey);
    glove.position.y = -0.7;
    pivot.add(up, glove);
    if (side < 0) {
      const tex = flagTexture('Estados Unidos');
      const patch = new THREE.Mesh(
        new THREE.PlaneGeometry(0.2, 0.13),
        new THREE.MeshStandardMaterial({ map: tex ?? undefined, color: tex ? 0xffffff : 0x1c3f94, roughness: 0.8 }),
      );
      patch.position.set(-0.125, -0.14, 0);
      patch.rotation.y = -Math.PI / 2;
      pivot.add(patch);
    }
    g.add(pivot);
  }

  // head inside the helmet
  const skin = std(which === 0 ? 0xf1c9a5 : 0xe8b98f);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), skin);
  head.position.y = 2.05;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.235, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.45), std(which === 0 ? 0xf8f9fa : 0x5c3d2e));
  cap.position.y = 2.06; // the comms cap: white for Neil, brown for Buzz (tells them apart)
  const eyeMat = std(0x1a1a1a);
  const eyes = [-1, 1].map((s) => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), eyeMat);
    e.position.set(s * 0.08, 2.08, -0.2);
    return e;
  });
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.015, 6, 12, Math.PI), std(0x9c2f2f));
  smile.position.set(0, 1.98, -0.205);
  smile.rotation.z = Math.PI;
  g.add(head, cap, ...eyes, smile);

  // helmet: clear glass bubble, white shell at the back, gold visor pushed up on top
  const glass = new THREE.Mesh(
    new THREE.SphereGeometry(0.38, 24, 18),
    new THREE.MeshStandardMaterial({ color: 0xdbe9ff, transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.1, depthWrite: false }),
  );
  glass.position.y = 2.04;
  const shell = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.4, 24, 16, 0, Math.PI, 0, Math.PI * 0.85), suit));
  shell.position.y = 2.04; // phi 0..π = the back half (+Z)
  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.415, 24, 10, Math.PI * 1.08, Math.PI * 0.84, 0, Math.PI * 0.3),
    new THREE.MeshStandardMaterial({ color: 0xf5c518, metalness: 0.3, roughness: 0.25, emissive: 0x9a6a00, emissiveIntensity: 0.35, side: THREE.DoubleSide }),
  );
  visor.position.y = 2.04; // the front top band (phi π..2π = front): visor raised
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 8, 20), grey);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.72;
  g.add(glass, shell, visor, collar);
  return g;
}

/** The Eagle, the flag and the footprints. Returns what she can touch (the narrator explains). */
export function buildApolloSite(scene: THREE.Scene, obstacles: Obstacle[]): Interactable[] {
  const things: Interactable[] = [];
  const eagle = buildEagle();
  eagle.position.set(EAGLE.x, moonHeight(EAGLE.x, EAGLE.z), EAGLE.z);
  eagle.rotation.y = -0.5; // ladder towards the flag / the astronauts
  scene.add(eagle);
  obstacles.push({ minX: EAGLE.x - 2.4, maxX: EAGLE.x + 2.4, minZ: EAGLE.z - 2.4, maxZ: EAGLE.z + 2.4, height: 4.6 });

  const flag = buildFlag();
  flag.position.set(FLAG.x, moonHeight(FLAG.x, FLAG.z), FLAG.z);
  flag.rotation.y = 0.6;
  scene.add(flag);
  obstacles.push({ minX: FLAG.x - 0.25, maxX: FLAG.x + 0.25, minZ: FLAG.z - 0.25, maxZ: FLAG.z + 0.25, height: 2.5 });

  scene.add(buildFootprints());

  const eagleLines = [
    'Esta é a Apollo 11! Chegou à Lua em 1969.',
    'Este é o módulo lunar Eagle. Eagle quer dizer águia!',
    'A viagem da Terra até à Lua demorou quatro dias!',
  ];
  const flagLines = [
    'Esta bandeira dos Estados Unidos foi posta na Lua em 1969!',
    'Na Lua não há vento. Por isso a bandeira tem uma barra em cima, para ficar esticada!',
    'Olha as pegadas no chão! Sem vento nem chuva, ficam cá muito, muito tempo.',
  ];
  let ei = 0;
  let fi = 0;
  let quietUntil = 0;
  const tell = (lines: string[], k: number) => {
    const now = performance.now();
    if (now < quietUntil || document.querySelector('.quiz')) return;
    quietUntil = now + 3500;
    [523, 659, 784].forEach((f, j) => tone(f, j * 0.09, 0.12, 'triangle', 0.04));
    void speak([lines[k % lines.length]]);
  };
  things.push({
    object: eagle,
    position: new THREE.Vector3(EAGLE.x, 0, EAGLE.z),
    radius: 3.9, // box is ±2.4: touched from ~1.5 m of its side
    interact: () => tell(eagleLines, ei++),
  });
  things.push({
    object: flag,
    position: new THREE.Vector3(FLAG.x, 0, FLAG.z),
    radius: 1.6,
    interact: () => tell(flagLines, fi++),
  });
  return things;
}

/** Apollo 11 lunar module: gold octagonal descent stage on 4 legs with round feet, grey angular ascent stage, ladder. */
function buildEagle(): THREE.Group {
  const g = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: 0xf0b830, metalness: 0.25, roughness: 0.4, emissive: 0x6a4500, emissiveIntensity: 0.3, flatShading: true });
  const black = std(0x2b2b2b, { roughness: 0.5 });
  const silver = new THREE.MeshStandardMaterial({ color: 0xc4c8cc, metalness: 0.5, roughness: 0.45, flatShading: true });
  const greyM = new THREE.MeshStandardMaterial({ color: 0x8d9299, metalness: 0.3, roughness: 0.6, flatShading: true });
  const leg = std(0xb8b8b0, { metalness: 0.6, roughness: 0.4 });
  const shadow = <T extends THREE.Object3D>(m: T) => ((m.castShadow = true), m);

  // descent stage: octagon
  const base = shadow(new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 1.2, 8), gold));
  base.position.y = 1.55;
  base.rotation.y = Math.PI / 8;
  g.add(base);
  const engine = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.6, 14, 1, true), black);
  engine.position.y = 0.75;
  g.add(engine);

  // 4 legs (diagonal) with struts and round foot pads
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    const top = new THREE.Vector3(cx * 1.35, 1.9, cz * 1.35);
    const foot = new THREE.Vector3(cx * 2.25, 0.15, cz * 2.25);
    g.add(shadow(strut(top, foot, 0.07, leg)));
    g.add(strut(new THREE.Vector3(cx * 1.4, 1.05, cz * 1.4), new THREE.Vector3(cx * 2.05, 0.6, cz * 2.05), 0.04, leg));
    const pad = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.12, 14), leg));
    pad.position.set(foot.x, 0.06, foot.z);
    g.add(pad);
    if (k === 1) {
      // front leg: ladder from the porch to the foot pad
      const ladder = new THREE.Group();
      const ladderTop = new THREE.Vector3(cx * 1.5, 1.4, cz * 1.5);
      for (let r = 0; r < 7; r++) {
        const t = r / 7;
        const p = new THREE.Vector3().lerpVectors(foot, ladderTop, t + 0.07);
        const rung = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.04), leg);
        rung.position.copy(p);
        rung.rotation.y = -a + Math.PI / 2;
        ladder.add(rung);
      }
      g.add(ladder);
      // porch + hatch above it
      const porch = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.5), leg);
      porch.position.set(cx * 1.6, 2.15, cz * 1.6);
      porch.rotation.y = -a + Math.PI / 2;
      g.add(porch);
    }
  }

  // ascent stage: angular silver/grey cabin
  const cabin = new THREE.Group();
  cabin.position.y = 2.15;
  const main = shadow(new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.15, 1.1, 6), silver));
  main.position.y = 0.6;
  main.rotation.y = Math.PI / 6;
  const front = shadow(new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.95, 0.5), greyM));
  front.position.set(0, 0.6, -0.95);
  const back = shadow(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 0.6), greyM));
  back.position.set(0, 0.75, 1.0);
  const topBox = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, 0.45, 6), silver));
  topBox.position.y = 1.35;
  topBox.rotation.y = Math.PI / 6;
  const tunnel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.3, 14), greyM);
  tunnel.position.y = 1.7;
  cabin.add(main, front, back, topBox, tunnel);
  // two triangular windows and the square hatch on the front
  const winMat = new THREE.MeshStandardMaterial({ color: 0x111318, metalness: 0.6, roughness: 0.15, emissive: 0x0b1a33, emissiveIntensity: 0.4 });
  for (const s of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.CircleGeometry(0.2, 3), winMat);
    w.position.set(s * 0.3, 0.85, -1.205);
    w.rotation.set(0, Math.PI, s * 0.5);
    cabin.add(w);
  }
  const hatch = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), std(0x5f646b));
  hatch.position.set(0, 0.38, -1.205);
  hatch.rotation.y = Math.PI;
  cabin.add(hatch);
  // thruster quads on the corners
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const q = new THREE.Group();
    q.position.set(Math.cos(a) * 1.15, 1.0, Math.sin(a) * 1.15);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), greyM);
    q.add(box);
    for (const [dx, dy] of [[0.15, 0], [-0.15, 0], [0, 0.15], [0, -0.15]]) {
      const n = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 6), black);
      n.position.set(dx, dy, 0);
      n.rotation.z = dx > 0 ? -Math.PI / 2 : dx < 0 ? Math.PI / 2 : dy < 0 ? Math.PI : 0;
      q.add(n);
    }
    cabin.add(q);
  }
  // antennas: a dish on a mast and a thin whip
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 6), leg);
  mast.position.set(0.6, 1.75, 0.6);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.4), silver);
  dish.position.set(0.6, 2.15, 0.6);
  dish.rotation.x = Math.PI * 0.75;
  const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.9, 4), leg);
  whip.position.set(-0.55, 1.85, 0.4);
  whip.rotation.z = 0.3;
  cabin.add(mast, dish, whip);
  // the cabin's front faces the ladder leg (k = 1, angle 3π/4)
  cabin.rotation.y = -Math.PI / 4;
  g.add(cabin);
  return g;
}

/** A thin cylinder from a to b. */
function strut(a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material): THREE.Mesh {
  const len = a.distanceTo(b);
  const s = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6), m);
  s.position.copy(a).add(b).multiplyScalar(0.5);
  s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return s;
}

/** The flag: silver pole, a horizontal bar on top (no wind on the Moon), the stars and stripes held out, a little rippled. */
function buildFlag(): THREE.Group {
  const g = new THREE.Group();
  const metal = std(0xdee2e6, { metalness: 0.7, roughness: 0.3 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.5, 8), metal);
  pole.position.y = 1.25;
  pole.castShadow = true;
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.4, 6), metal);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0.7, 2.42, 0);
  const W = 1.35;
  const H = 0.88;
  const geo = new THREE.PlaneGeometry(W, H, 16, 6);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setZ(i, Math.sin((x + W / 2) * 7) * 0.035 * ((x + W / 2) / W) + Math.sin(y * 5) * 0.01);
  }
  geo.computeVertexNormals();
  const tex = flagTexture('Estados Unidos');
  const cloth = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ map: tex ?? undefined, color: tex ? 0xffffff : 0xb22234, side: THREE.DoubleSide, roughness: 0.85 }),
  );
  cloth.position.set(0.04 + W / 2, 2.42 - H / 2, 0);
  cloth.castShadow = true;
  g.add(pole, bar, cloth);
  return g;
}

/** Bootprints in the grey dust: trails from the Eagle's ladder to the flag and around the site. */
function buildFootprints(): THREE.InstancedMesh {
  const geo = new THREE.CircleGeometry(0.5, 12);
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.MeshStandardMaterial({ color: 0x55565a, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false, transparent: true, opacity: 0.7 });
  const trails: [number, number, number, number][] = [
    // [fromX, fromZ, toX, toZ]
    [EAGLE.x + 1.4, EAGLE.z + 1.7, FLAG.x - 0.5, FLAG.z - 0.3],
    [FLAG.x + 0.4, FLAG.z - 0.6, HOMES[0].x, HOMES[0].z],
    [EAGLE.x + 2.6, EAGLE.z - 0.6, HOMES[0].x - 1, HOMES[0].z + 1.5],
    [EAGLE.x + 0.5, EAGLE.z + 2.6, HOMES[1].x - 2, HOMES[1].z + 1],
    [HOMES[1].x + 1, HOMES[1].z - 1, FLAG.x - 0.6, FLAG.z + 0.8],
    [EAGLE.x - 2.6, EAGLE.z + 1.5, EAGLE.x - 4.5, EAGLE.z + 5],
  ];
  const marks: THREE.Matrix4[] = [];
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  for (const [ax, az, bx, bz] of trails) {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(2, Math.floor(len / 0.55));
    const yaw = Math.atan2(bx - ax, bz - az);
    const sx = Math.cos(yaw);
    const sz = -Math.sin(yaw);
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      const side = k % 2 === 0 ? 1 : -1;
      const x = ax + (bx - ax) * t + sx * side * 0.16;
      const z = az + (bz - az) * t + sz * side * 0.16;
      q.setFromAxisAngle(up, yaw);
      marks.push(new THREE.Matrix4().compose(new THREE.Vector3(x, moonHeight(x, z) + 0.03, z), q, new THREE.Vector3(0.24, 1, 0.5)));
    }
  }
  const inst = new THREE.InstancedMesh(geo, m, marks.length);
  marks.forEach((mx, i) => inst.setMatrixAt(i, mx));
  inst.receiveShadow = true;
  return inst;
}
