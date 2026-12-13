import * as THREE from 'three';
import { taunt, tone } from './audio';
import { buildFolk, type Folk } from './venue';

/**
 * Father Christmas (Telmo 2026-12-13): from 1 to 25 December, in the Christian cities of Season 1 (not Pequim, Tóquio
 * nor the Moon), he comes to ONE house per city — the city's Casa (house.ts). When she is near that house, the sleigh
 * with its reindeer flies in and lands on the roof ridge (sleigh bells all the time), he climbs to the chimney with his
 * sack of presents and goes down it; 10 s later he comes back up, sits in the sleigh and flies off into the sky.
 * Then he comes back a few minutes later if she is still around. No UI: only the sky, the bells and "Ho, ho, ho!".
 * QA: `?xmas` (any date) and, with `?debug`, the event `rainbow-santa` (comes now).
 */

/** Season 1 cities where Christmas is celebrated (no Pequim, Tóquio, Lua). */
const CHRISTIAN = new Set([
  'Porto',
  'Roma',
  'Madrid',
  'Londres',
  'Paris',
  'Varsóvia',
  'Vilnius',
  'Moscovo',
  'Rio de Janeiro',
  'Cidade do México',
  'Reiquiavique',
  'Nuuk',
  'Estados Unidos',
]);

/** 1–25 December by the device's clock (or `?xmas` for tests). */
export function isChristmasTime(now = new Date()): boolean {
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).has('xmas')) return true;
  return now.getMonth() === 11 && now.getDate() <= 25;
}
export function hasSanta(city: string): boolean {
  return CHRISTIAN.has(city) && isChristmasTime();
}

export interface SantaOpts {
  /** The house's chimney top, the sleigh's spot on the ridge, the ridge's direction, the house's middle. */
  spot: { top: THREE.Vector3; ridge: THREE.Vector3; along: THREE.Vector3; centre: THREE.Vector3 };
  her: () => THREE.Vector3;
  /** The narrator (gameCtx.say). */
  say: (lines: string[]) => void;
  /** Free to start (no flight, no question, no hospital…). */
  canStart: () => boolean;
}

type Phase = 'idle' | 'in' | 'land' | 'hopIn' | 'sink' | 'inside' | 'rise' | 'hopOut' | 'settle' | 'out';
const DUR: Record<Phase, number> = { idle: 0, in: 9, land: 0.8, hopIn: 1.4, sink: 1.2, inside: 10, rise: 1.2, hopOut: 1.4, settle: 0.8, out: 10 };
const NEXT: Record<Phase, Phase> = { idle: 'idle', in: 'land', land: 'hopIn', hopIn: 'sink', sink: 'inside', inside: 'rise', rise: 'hopOut', hopOut: 'settle', settle: 'out', out: 'idle' };
/** She has to be this close to the house for him to come. */
const NEAR = 70;
/** Minutes between visits while she stays around. */
const AGAIN = 240;
/** Where he sits in the sleigh (sleigh-local). */
const SEAT = new THREE.Vector3(-0.25, 0.5, 0);

const told = new Set<string>();

const m = (c: number, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, ...o });
function add(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

/** Father Christmas: red suit with white fur, black belt and boots, white beard, red hat with a white bobble. Faces −Z. */
function santaFolk(): { f: Folk; sack: THREE.Object3D } {
  const f = buildFolk({ shirt: 0xd62828, pants: 0xd62828, skin: 0xf2c6a0, hair: 0xf8f9fa });
  const white = m(0xf8f9fa);
  const red = m(0xd62828);
  // a round tummy, the fur trim and the belt
  const tum = add(f.body, new THREE.SphereGeometry(0.42, 14, 10), red, 0, 1.25, -0.06);
  tum.scale.set(1, 1.1, 0.95);
  add(f.body, new THREE.CylinderGeometry(0.44, 0.44, 0.1, 16), m(0x212529), 0, 1.12, -0.04);
  add(f.body, new THREE.BoxGeometry(0.18, 0.13, 0.04), m(0xf2c94c, { metalness: 0.6, roughness: 0.3 }), 0, 1.12, -0.47);
  add(f.body, new THREE.CylinderGeometry(0.46, 0.46, 0.1, 16), white, 0, 0.82, -0.04);
  add(f.body, new THREE.BoxGeometry(0.1, 0.7, 0.04), white, 0, 1.3, -0.43);
  for (const leg of [f.legL, f.legR]) add(leg, new THREE.CylinderGeometry(0.14, 0.15, 0.3, 10), m(0x212529), 0, -0.3, -0.02);
  // the beard and the moustache
  const beard = add(f.head, new THREE.SphereGeometry(0.27, 12, 10), white, 0, -0.2, -0.13);
  beard.scale.set(1, 1.1, 0.7);
  add(f.head, new THREE.BoxGeometry(0.3, 0.07, 0.08), white, 0, -0.05, -0.29);
  add(f.head, new THREE.SphereGeometry(0.06, 8, 6), m(0xe8908a), 0, 0.0, -0.3); // a red nose
  // the hat: a red cone bent over, the fur band, the bobble
  add(f.head, new THREE.CylinderGeometry(0.33, 0.33, 0.12, 16), white, 0, 0.2, 0);
  const cone = add(f.head, new THREE.ConeGeometry(0.3, 0.6, 14), red, 0.05, 0.5, 0.05);
  cone.rotation.z = -0.5;
  add(f.head, new THREE.SphereGeometry(0.09, 10, 8), white, 0.26, 0.68, 0.05);
  // the sack of presents over his shoulder (on his back)
  const sack = new THREE.Group();
  const bag = add(sack, new THREE.SphereGeometry(0.45, 12, 10), m(0x8b5a2b), 0, 0, 0);
  bag.scale.set(1, 1.15, 0.9);
  add(sack, new THREE.CylinderGeometry(0.1, 0.16, 0.22, 8), m(0x8b5a2b), 0, 0.55, 0);
  add(sack, new THREE.TorusGeometry(0.12, 0.03, 5, 10), m(0xf2c94c), 0, 0.48, 0).rotation.x = Math.PI / 2;
  for (const [x, c] of [[-0.12, 0x2f9e44], [0.12, 0x1c7ed6]] as const) add(sack, new THREE.BoxGeometry(0.18, 0.18, 0.18), m(c), x, 0.66, 0);
  sack.position.set(0.1, 1.45, 0.42);
  f.body.add(sack);
  return { f, sack };
}

/** A reindeer facing +X: brown body, white tail, antlers, a red harness with a little bell. */
function reindeer(): { g: THREE.Group; legs: THREE.Mesh[]; head: THREE.Group } {
  const g = new THREE.Group();
  const fur = m(0x8b5e3c);
  const body = add(g, new THREE.CapsuleGeometry(0.28, 0.75, 4, 10), fur, 0, 1.0, 0);
  body.rotation.z = Math.PI / 2;
  add(g, new THREE.SphereGeometry(0.1, 8, 6), m(0xf8f9fa), -0.6, 1.1, 0);
  const legs: THREE.Mesh[] = [];
  for (const [x, z] of [[0.38, 0.15], [0.38, -0.15], [-0.38, 0.15], [-0.38, -0.15]] as const) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.75, 6), m(0x6b4226));
    leg.geometry.translate(0, -0.37, 0);
    leg.position.set(x, 0.85, z);
    g.add(leg);
    legs.push(leg);
  }
  const head = new THREE.Group();
  head.position.set(0.55, 1.3, 0);
  g.add(head);
  const neck = add(head, new THREE.CylinderGeometry(0.11, 0.15, 0.5, 8), fur, 0.05, 0.15, 0);
  neck.rotation.z = -0.5;
  const skull = add(head, new THREE.CapsuleGeometry(0.13, 0.28, 4, 8), fur, 0.25, 0.4, 0);
  skull.rotation.z = Math.PI / 2;
  add(head, new THREE.SphereGeometry(0.06, 8, 6), m(0x212529), 0.47, 0.4, 0);
  const antler = m(0xc9a27e);
  for (const s of [-1, 1]) {
    const a = add(head, new THREE.CylinderGeometry(0.025, 0.035, 0.45, 5), antler, 0.15, 0.68, s * 0.1);
    a.rotation.x = s * 0.5;
    const b = add(head, new THREE.CylinderGeometry(0.02, 0.025, 0.22, 5), antler, 0.25, 0.8, s * 0.2);
    b.rotation.set(s * 0.3, 0, -0.9);
    const c = add(head, new THREE.CylinderGeometry(0.02, 0.025, 0.2, 5), antler, 0.08, 0.85, s * 0.24);
    c.rotation.set(s * 0.7, 0, 0.5);
    const ear = add(head, new THREE.ConeGeometry(0.05, 0.14, 5), fur, 0.18, 0.52, s * 0.14);
    ear.rotation.x = s * 1.2;
  }
  // the harness: a red band round the chest with a golden bell
  const band = add(g, new THREE.TorusGeometry(0.3, 0.035, 5, 14), m(0xc92a2a), 0.25, 1.0, 0);
  band.rotation.y = Math.PI / 2;
  add(g, new THREE.SphereGeometry(0.06, 8, 6), m(0xf2c94c, { metalness: 0.7, roughness: 0.3 }), 0.35, 0.72, 0);
  return { g, legs, head };
}

/** The sleigh facing +X: red body, curled golden runners, a pile of presents at the back. */
function sleighModel(): THREE.Group {
  const g = new THREE.Group();
  const red = m(0xc92a2a);
  const gold = m(0xf2c94c, { metalness: 0.6, roughness: 0.35 });
  add(g, new THREE.BoxGeometry(2.0, 0.55, 1.2), red, 0, 0.6, 0);
  add(g, new THREE.BoxGeometry(0.5, 0.9, 1.2), red, -0.85, 0.95, 0); // high back
  const front = add(g, new THREE.CylinderGeometry(0.6, 0.6, 1.2, 14, 1, false, 0, Math.PI), red, 0.95, 0.6, 0);
  front.rotation.x = Math.PI / 2;
  add(g, new THREE.BoxGeometry(2.1, 0.08, 1.26), gold, 0, 0.9, 0);
  for (const z of [-0.5, 0.5]) {
    add(g, new THREE.BoxGeometry(2.4, 0.06, 0.08), gold, 0.1, 0.06, z);
    const curl = add(g, new THREE.TorusGeometry(0.28, 0.04, 6, 14, Math.PI * 1.3), gold, 1.3, 0.34, z);
    curl.rotation.z = -Math.PI / 2;
    for (const x of [-0.6, 0.5]) add(g, new THREE.BoxGeometry(0.06, 0.35, 0.06), gold, x, 0.2, z);
  }
  // presents at the back
  const colours = [0x1c7ed6, 0x2f9e44, 0xf2c94c, 0xe64980, 0x7048e8];
  for (let k = 0; k < 5; k++) {
    const s = 0.28 + (k % 2) * 0.08;
    const p = add(g, new THREE.BoxGeometry(s, s, s), m(colours[k]), -0.75 + (k % 3) * 0.18, 1.05 + Math.floor(k / 3) * 0.3, -0.3 + (k % 2) * 0.55);
    p.rotation.y = k * 0.6;
    add(p, new THREE.BoxGeometry(s + 0.01, s + 0.01, 0.06), m(0xffffff), 0, 0, 0);
  }
  return g;
}

/** Bezier point and tangent. */
function bez(p: THREE.Vector3[], u: number, out: THREE.Vector3, tan: THREE.Vector3): void {
  const a = 1 - u;
  out.set(0, 0, 0)
    .addScaledVector(p[0], a * a * a)
    .addScaledVector(p[1], 3 * a * a * u)
    .addScaledVector(p[2], 3 * a * u * u)
    .addScaledVector(p[3], u * u * u);
  tan.set(0, 0, 0)
    .addScaledVector(p[0], -3 * a * a)
    .addScaledVector(p[1], 3 * a * a - 6 * a * u)
    .addScaledVector(p[2], 6 * a * u - 3 * u * u)
    .addScaledVector(p[3], 3 * u * u);
}

export class Santa {
  private readonly root = new THREE.Group();
  /** Sleigh + reindeer, built facing +X; flies along the curves. */
  private readonly team = new THREE.Group();
  private readonly deer: { legs: THREE.Mesh[]; head: THREE.Group; k: number }[] = [];
  private readonly santa: Folk;
  private phase: Phase = 'idle';
  private t = 0;
  private clock = 0;
  private wait = 2;
  private bell = 0;
  private readonly inPath: THREE.Vector3[];
  private readonly outPath: THREE.Vector3[];
  private readonly parked: THREE.Vector3;
  private readonly yaw: number;
  private readonly pos = new THREE.Vector3();
  private readonly tan = new THREE.Vector3();
  private readonly hopFrom = new THREE.Vector3();
  private readonly onTop = new THREE.Vector3();
  private readonly onQa = () => this.start(true);

  constructor(
    scene: THREE.Scene,
    private readonly city: string,
    private readonly o: SantaOpts,
  ) {
    scene.add(this.root);
    this.root.add(this.team);
    this.team.add(sleighModel());
    this.team.scale.setScalar(1.2); // a bit bigger than life, to be seen from the street
    // three pairs of reindeer in front, with reins
    for (let r = 0; r < 3; r++) {
      for (const s of [-1, 1]) {
        const d = reindeer();
        d.g.position.set(2.3 + r * 1.7, 0.15, s * 0.45);
        d.g.scale.setScalar(0.85);
        this.team.add(d.g);
        this.deer.push({ legs: d.legs, head: d.head, k: r * 2 + (s > 0 ? 1 : 0) });
      }
    }
    for (const s of [-1, 1]) {
      const rein = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 5.4, 4), m(0x5c3d24));
      rein.rotation.z = Math.PI / 2 - 0.08;
      rein.position.set(3.4, 1.05, s * 0.45);
      this.team.add(rein);
    }
    const sf = santaFolk();
    this.santa = sf.f;
    this.santa.group.scale.setScalar(0.62);
    this.sitInSleigh();
    // the curves: in along the ridge from far away and high up, out the same way, onwards
    const { ridge, along, top } = o.spot;
    this.parked = ridge.clone();
    this.yaw = Math.atan2(-along.z, along.x);
    const up = new THREE.Vector3(0, 1, 0);
    const P = (dx: number, dy: number) => ridge.clone().addScaledVector(along, dx).addScaledVector(up, dy);
    this.inPath = [P(-110, 45), P(-50, 18), P(-14, 3), P(0, 0)];
    this.outPath = [P(0, 0), P(14, 3), P(50, 22), P(120, 60)];
    this.onTop.copy(top);
    this.root.visible = false;
    window.addEventListener('rainbow-santa', this.onQa);
  }

  private sitInSleigh(): void {
    const s = this.santa;
    this.team.add(s.group);
    s.group.position.copy(SEAT).setY(SEAT.y - 0.15);
    s.group.rotation.set(0, -Math.PI / 2, 0); // faces +X, like the sleigh
    s.legL.rotation.x = s.legR.rotation.x = -1.3;
    s.armL.rotation.x = s.armR.rotation.x = 0.9; // holding the reins
  }
  private standUp(): void {
    const s = this.santa;
    this.root.attach(s.group);
    s.group.rotation.set(0, s.group.rotation.y, 0);
    s.legL.rotation.x = s.legR.rotation.x = 0;
    s.armL.rotation.x = s.armR.rotation.x = 0;
  }

  /** He comes now (when she's near the house, or the QA event). */
  private start(force = false): void {
    if (this.phase !== 'idle') return;
    if (!force && !this.o.canStart()) return;
    this.phase = 'in';
    this.t = 0;
    this.root.visible = true;
    this.santa.group.visible = true;
    if (!told.has(this.city)) {
      told.add(this.city);
      this.o.say(['Olha para o céu! É o Pai Natal!']);
    }
  }

  private jingle(vol: number): void {
    const d = this.team.position.distanceTo(this.o.her());
    const k = Math.max(0, 1 - d / 140) * vol;
    if (k < 0.002) return;
    for (let i = 0; i < 3; i++) tone(2600 + Math.random() * 1800, Math.random() * 0.05, 0.18, 'sine', 0.03 * k);
    tone(5200 + Math.random() * 800, 0.02, 0.08, 'triangle', 0.012 * k);
  }

  private placeTeam(p: THREE.Vector3, tan: THREE.Vector3): void {
    this.team.position.copy(p);
    const h = Math.hypot(tan.x, tan.z);
    this.team.rotation.order = 'YZX';
    this.team.rotation.set(0, Math.atan2(-tan.z, tan.x), Math.atan2(tan.y, h));
  }

  update(dt: number, paused: boolean): void {
    if (paused) return;
    this.clock += dt;
    if (this.phase === 'idle') {
      this.wait -= dt;
      if (this.wait <= 0 && this.o.her().distanceTo(this.o.spot.centre) < NEAR) this.start();
      if (this.wait <= 0 && this.phase === 'idle') this.wait = 1;
      return;
    }
    this.t += dt;
    const ph = this.phase;
    const u = Math.min(1, this.t / DUR[ph]);
    const flying = ph === 'in' || ph === 'out';
    // the reindeer gallop in the air, stamp and nod on the roof
    for (const d of this.deer) {
      const a = this.clock * (flying ? 9 : 2) + d.k * 0.7;
      d.legs.forEach((l, i) => (l.rotation.z = flying ? Math.sin(a + (i < 2 ? 0 : Math.PI)) * 0.6 : Math.sin(a + i) * 0.05));
      d.head.rotation.z = flying ? Math.sin(a) * 0.08 : Math.sin(a * 0.7) * 0.12;
    }
    // the bells: all the way in the air, now and then on the roof
    this.bell -= dt;
    if (this.bell <= 0) {
      this.bell = flying ? 0.13 : 0.9 + Math.random() * 1.2;
      this.jingle(flying ? 1 : 0.6);
    }
    const s = this.santa.group;
    if (ph === 'in') {
      // ease in: slows down as it comes to the roof
      bez(this.inPath, 1 - (1 - u) * (1 - u), this.pos, this.tan);
      this.placeTeam(this.pos, this.tan);
    } else if (ph === 'land') {
      this.team.position.copy(this.parked);
      this.team.rotation.set(0, this.yaw, 0);
      if (this.t < dt * 1.5) taunt('Ho, ho, ho!');
    } else if (ph === 'hopIn' || ph === 'hopOut') {
      if (this.t < dt * 1.5) {
        if (ph === 'hopIn') {
          this.standUp();
          this.hopFrom.copy(s.position);
        } else this.hopFrom.copy(this.onTop);
      }
      const to = ph === 'hopIn' ? this.onTop : this.team.localToWorld(SEAT.clone());
      s.position.lerpVectors(this.hopFrom, to, u);
      s.position.y += Math.sin(u * Math.PI) * 1.6;
      const dx = to.x - this.hopFrom.x;
      const dz = to.z - this.hopFrom.z;
      if (dx * dx + dz * dz > 0.01) s.rotation.y = Math.atan2(-dx, -dz);
      this.santa.legL.rotation.x = Math.sin(u * Math.PI) * 0.6;
      this.santa.legR.rotation.x = -Math.sin(u * Math.PI) * 0.6;
    } else if (ph === 'sink') {
      s.position.copy(this.onTop).setY(this.onTop.y - u * 1.9);
      this.santa.armL.rotation.z = this.santa.armR.rotation.z = 0;
      this.santa.armL.rotation.x = this.santa.armR.rotation.x = u * 2.8; // arms up as he slides in
      if (this.t < dt * 1.5 && !told.has(`${this.city}:chimney`)) {
        told.add(`${this.city}:chimney`);
        this.o.say(['Vai entrar pela chaminé!']);
      }
    } else if (ph === 'inside') {
      s.visible = false;
    } else if (ph === 'rise') {
      s.visible = true;
      s.position.copy(this.onTop).setY(this.onTop.y - (1 - u) * 1.9);
      this.santa.armL.rotation.x = this.santa.armR.rotation.x = (1 - u) * 2.8;
      if (this.t < dt * 1.5) taunt('Ho, ho, ho! Feliz Natal!');
    } else if (ph === 'settle') {
      if (this.t < dt * 1.5) this.sitInSleigh();
    } else if (ph === 'out') {
      // ease out: speeds up as it climbs away
      bez(this.outPath, u * u, this.pos, this.tan);
      this.placeTeam(this.pos, this.tan);
    }
    if (this.t >= DUR[ph]) {
      this.phase = NEXT[ph];
      this.t = 0;
      if (this.phase === 'idle') {
        this.root.visible = false;
        this.wait = AGAIN;
      }
    }
  }

  debug(): Record<string, unknown> {
    return { phase: this.phase, t: +this.t.toFixed(1), wait: Math.round(this.wait), centre: [+this.o.spot.centre.x.toFixed(1), +this.o.spot.centre.z.toFixed(1)], ridge: [+this.parked.x.toFixed(1), +this.parked.y.toFixed(1), +this.parked.z.toFixed(1)], at: [+this.team.position.x.toFixed(1), +this.team.position.y.toFixed(1), +this.team.position.z.toFixed(1)] };
  }

  dispose(): void {
    window.removeEventListener('rainbow-santa', this.onQa);
    this.root.removeFromParent();
  }
}
