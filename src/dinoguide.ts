import * as THREE from 'three';
import { chirp, tone } from './audio';
import { babyDino } from './dino-models';
import type { QuestionNpc } from './npcs';
import { QUESTIONS, type Question } from './questions';
import { isFree } from './spawn';
import { PERSON_CLEAR, type Obstacle } from './world';

/**
 * Pipo — the baby dinosaur who guides her in the dinosaur valley (Season 2 level 1, docs/season2.md: "guia: um bebé
 * dinossauro que a segue"). He trots after her and, now and then, gives her a hint about something she hasn't done yet
 * (dinoplay.ts hint()). He is the level's question-giver: when he has a question he runs a little ahead, stops and
 * waits facing her, wagging his tail; she walks up to him → the usual question (main.ts meet). Going up to him any time
 * (≥15 s after the last question) also gets one at once — he never runs away from her (Telmo 2026-12-13). Questions: the bank's
 * `city: 'Dinossauros'` ones first, then the general ones. Duck-typed as Npcs (list / update / dismiss).
 */

const MEET_RADIUS = PERSON_CLEAR + 0.35;
const FOLLOW_DIST = 6; // he keeps this far behind her (Telmo 2026-12-12: 3,2 m = always bumping into him)
const PERSONAL = 4; // closer than this she came to him: he stops and waits (and asks, if it has been a while)
const ASK_GAP = 15; // s after a question before going up to him gives the next one at once
const RUN_SPEED = 7.2; // a bit faster than her (6.5 m/s), so he keeps up
const QUESTION_EVERY = 90; // s between questions (40 s was too often)
const HINT_EVERY = 55; // s between hints
const BODY_R = 0.5;
/** Guides who already introduced themselves (this page session). */
const introduced = new Set<string>();

/** Who the guide is: Pipo (dinosaurs, the default) or a child of the age (caves: Nara). */
export interface GuideLook {
  name: string;
  /** Question bank of the age (QUESTIONS city). */
  city: string;
  intro: string[];
  /** Voice pitch (chirp): Pipo squeaks, the children a little lower. */
  pitch: number;
  build: () => { root: THREE.Group; head: THREE.Object3D; tail?: THREE.Object3D; legs: THREE.Object3D[] };
  scale: number;
}
export const PIPO: GuideLook = {
  name: 'Pipo',
  city: 'Dinossauros',
  intro: ['Olá! Eu sou o Pipo, um bebé dinossauro!', 'Eu mostro-te o vale!'],
  pitch: 1.65,
  build: babyDino,
  scale: 0.75,
};
const GENERAL = (): Question[] => QUESTIONS.filter((q) => !q.city);

interface Guide extends QuestionNpc {
  head: THREE.Object3D;
  tail?: THREE.Object3D;
  legs: THREE.Object3D[];
}

export class DinoGuide {
  readonly list: Guide[] = [];
  private readonly reserved = new Set<string>();
  private ready = false;
  private armed = true;
  private qWait = 25; // first question a little after arriving
  private ignored = 0;
  private hintWait = 30;
  private t = 0;
  private waitSpot: THREE.Vector3 | null = null;
  private stuck = 0;
  /** When the last question was asked (this.t). */
  private askedAt = -99;
  /** The age has her busy (Egito: pulling the rope): no questions, no hints, he keeps away (Telmo 2026-12-12). */
  busy: () => boolean = () => false;
  /** Uneven ground of the age (Grécia: the Acropolis and its ramp): his feet follow it. */
  heightAt: ((x: number, z: number) => number) | null = null;
  /** Places the guide never goes into (Telmo 2026-12-13: Bagdade's cave — she blocked the way —, Roma's circus…): he
   *  waits outside while she is in there. */
  avoid: ((x: number, z: number) => boolean) | null = null;

  constructor(
    scene: THREE.Scene,
    private readonly obstacles: Obstacle[],
    private readonly available: (id: string) => boolean,
    private readonly recyclable: (id: string) => boolean,
    private readonly hint: () => string | null,
    start: THREE.Vector3,
    /** Her heading (0 = facing −Z): with a question he waits in front of her, where she can see him. */
    private readonly heading: () => number,
    private readonly look: GuideLook = PIPO,
  ) {
    const b = look.build();
    b.root.scale.setScalar(look.scale);
    b.root.position.set(start.x + 3, 0, start.z - 2.5); // in front of her on arrival (she faces +X), not under the camera
    scene.add(b.root);
    this.list.push({
      group: b.root,
      head: b.head,
      tail: b.tail,
      legs: b.legs,
      question: this.ageQuestions()[0],
      leaving: null,
      home: b.root.position.clone(),
      target: null,
      wait: 0,
      step: 0,
      // he follows her everywhere: no solid body (she would bump into him all the time); main.ts still keeps her ≥1.7 m away
      body: { minX: 0, maxX: 0, minZ: 0, maxZ: 0 },
    });
  }

  private ageQuestions(): Question[] {
    return QUESTIONS.filter((q) => q.city === this.look.city);
  }

  get pipo(): Guide {
    return this.list[0];
  }

  /** A question nobody holds: the age's own first (often), then general ones; solved ones as a review at the end. */
  private pick(): Question | null {
    const local = this.ageQuestions().filter((q) => !this.reserved.has(q.id));
    const general = GENERAL().filter((q) => !this.reserved.has(q.id));
    const openLocal = local.filter((q) => this.available(q.id));
    const openGeneral = general.filter((q) => this.available(q.id));
    // the age's own questions ~60% of the time while there are some left
    let pool = openLocal.length > 0 && (openGeneral.length === 0 || Math.random() < 0.6) ? openLocal : openGeneral;
    if (pool.length === 0) pool = [...local, ...general].filter((q) => this.recyclable(q.id));
    if (pool.length === 0) return null;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  update(dt: number, player: THREE.Vector3, paused = false): QuestionNpc | null {
    const g = this.pipo.group;
    this.t += dt;
    const d = Math.hypot(g.position.x - player.x, g.position.z - player.z);
    if (paused) return null;

    if (!introduced.has(this.look.name) && d < 9 && !speechSynthesis.speaking && !this.busy()) {
      introduced.add(this.look.name);
      chirp(this.look.intro, this.look.pitch);
    }

    // a question gets ready every ~90 s; then he runs a little ahead of her and waits
    if (!this.ready) {
      this.qWait -= dt;
      if (this.qWait <= 0) {
        const q = this.pick();
        if (q) {
          this.pipo.question = q;
          this.reserved.add(q.id);
          this.ready = true;
          this.waitSpot = null;
          tone(1700, 0, 0.08, 'sine', 0.04);
          tone(2100, 0.1, 0.1, 'sine', 0.04);
        } else this.qWait = 5;
      }
    }
    if (d > MEET_RADIUS + 2.5) this.armed = true;

    let speed = 0;
    let face: { x: number; z: number } | null = null;
    // far behind (stuck behind the lake, the cliff, a dinosaur…): he pops up near her, out of sight
    if (d > 26 && !this.avoid?.(player.x, player.z)) {
      this.stuck += dt;
      if (this.stuck > 3) {
        this.respawnNear(player);
        this.waitSpot = null;
        this.stuck = 0;
      }
    } else this.stuck = 0;
    const busy = this.busy();
    if (busy) this.waitSpot = null;
    if (this.ready && this.armed && !busy) {
      // wait a few metres in front of her (where she is looking); if she wanders off, pick a new spot
      // to one SIDE of her path, not in it: she only gets the question if she goes up to him (Telmo 2026-12-12)
      if (!this.waitSpot || Math.hypot(this.waitSpot.x - player.x, this.waitSpot.z - player.z) > 14) {
        if (this.waitSpot && ++this.ignored >= 3) {
          // she walked past him three times: she is busy — he asks later
          this.reserved.delete(this.pipo.question.id);
          this.ready = false;
          this.waitSpot = null;
          this.ignored = 0;
          this.qWait = 60;
          return null;
        }
        const h = this.heading();
        this.waitSpot = g.position.clone();
        for (const off of [0.9, -0.9, 1.2, -1.2, 0.7, -0.7]) {
          const spot = new THREE.Vector3(player.x - Math.sin(h + off) * 6.5, 0, player.z - Math.cos(h + off) * 6.5);
          if (isFree(spot.x, spot.z, BODY_R + 0.3, this.obstacles) && !this.avoid?.(spot.x, spot.z)) {
            this.waitSpot = spot;
            break;
          }
        }
      }
      speed = this.moveTo(this.waitSpot, dt, 0.3);
      face = { x: player.x, z: player.z };
    } else {
      // follow her, a few metres behind
      if (d > FOLLOW_DIST) {
        const k = (d - FOLLOW_DIST) / d;
        const to = new THREE.Vector3(g.position.x + (player.x - g.position.x) * k, 0, g.position.z + (player.z - g.position.z) * k);
        speed = this.moveTo(to, dt, 0.2, d > 10 ? RUN_SPEED : 4);
      } else if (!this.armed && d < PERSONAL && d > 0.01) {
        // just after a question (Telmo 2026-12-13: "depois de respondida uma pergunta… deveria sair da frente"): he
        // waves and trots out of her way, back and to the side, until she walks on (armed again)
        const ax = (g.position.x - player.x) / d;
        const az = (g.position.z - player.z) / d;
        const to = new THREE.Vector3(player.x + (ax - az * 0.8) * FOLLOW_DIST, 0, player.z + (az + ax * 0.8) * FOLLOW_DIST);
        speed = this.moveTo(to, dt, 0.2, 4);
        if (speed === 0) face = { x: player.x, z: player.z };
      } else {
        // she came up to him (Telmo 2026-12-13: "ela foge… assim não consigo responder a perguntas"): he never runs
        // away — he stops, looks at her and, if the last question was a while ago, has one ready right there
        face = { x: player.x, z: player.z };
        if (d < PERSONAL && !this.ready && this.armed && !busy && this.t - this.askedAt > ASK_GAP) {
          const q = this.pick();
          if (q) {
            this.pipo.question = q;
            this.reserved.add(q.id);
            this.ready = true;
            this.waitSpot = g.position.clone(); // stay put: she is already walking to him
            tone(1700, 0, 0.08, "sine", 0.04);
            tone(2100, 0.1, 0.1, "sine", 0.04);
          }
        }
      }
    }
    if (face && speed === 0) turnTo(g, face.x - g.position.x, face.z - g.position.z, dt * 5);

    // walk / wag / hint
    const pipo = this.pipo;
    pipo.step += dt * (speed > 0 ? speed * 2.2 : 0);
    const sw = speed > 0 ? Math.sin(pipo.step) * 0.6 : 0;
    pipo.legs.forEach((l, i) => (l.rotation.x = i % 3 === 0 ? sw : -sw));
    const gy = this.heightAt?.(g.position.x, g.position.z) ?? 0;
    g.position.y = gy + (speed > 0 ? Math.abs(Math.sin(pipo.step)) * 0.06 : 0);
    const waiting = this.ready && this.armed && !busy && speed === 0;
    if (pipo.tail) pipo.tail.rotation.y = Math.sin(this.t * (waiting ? 12 : 5)) * (waiting ? 0.6 : 0.3);
    pipo.head.rotation.x = waiting ? Math.sin(this.t * 4) * 0.15 : 0;
    if (pipo.cheer) {
      pipo.cheer = Math.max(0, pipo.cheer - dt);
      g.position.y = gy + Math.abs(Math.sin(pipo.cheer * 8)) * 0.4;
    }
    this.hintWait -= dt;
    if (this.hintWait <= 0 && !this.ready && !busy && d < 10 && !speechSynthesis.speaking) {
      this.hintWait = HINT_EVERY;
      const h = this.hint();
      if (h) chirp([h], this.look.pitch);
    }

    return this.ready && this.armed && !busy && d < MEET_RADIUS ? pipo : null;
  }

  /** Walk towards `to`; returns the speed used (0 = arrived / blocked). */
  private moveTo(to: THREE.Vector3, dt: number, stop: number, speed = 4.5): number {
    const g = this.pipo.group;
    const dx = to.x - g.position.x;
    const dz = to.z - g.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist < stop) return 0;
    const s = Math.min(speed * dt, dist);
    // straight on; if something is in the way, try going round it (a little to one side, then more)
    const base = Math.atan2(dx, dz);
    const outside = !this.avoid?.(g.position.x, g.position.z); // already inside one: he may walk out
    for (const off of [0, 0.7, -0.7, 1.3, -1.3, 1.9, -1.9]) {
      const a = base + off;
      const nx = g.position.x + Math.sin(a) * s;
      const nz = g.position.z + Math.cos(a) * s;
      if (!isFree(nx, nz, BODY_R, this.obstacles)) continue;
      if (outside && this.avoid?.(nx, nz)) continue;
      g.position.x = nx;
      g.position.z = nz;
      turnTo(g, Math.sin(a), Math.cos(a), dt * 8);
      return speed;
    }
    return 0;
  }

  private respawnNear(player: THREE.Vector3): void {
    const g = this.pipo.group;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const x = player.x + Math.cos(a) * 5;
      const z = player.z + Math.sin(a) * 5;
      if (isFree(x, z, BODY_R, this.obstacles) && !this.avoid?.(x, z)) {
        g.position.set(x, 0, z);
        return;
      }
    }
  }

  /** The question was asked (right or wrong): he goes back to following her; the next one in ~90 s. */
  dismiss(n: QuestionNpc): void {
    this.reserved.delete(n.question.id);
    this.ready = false;
    this.armed = false;
    this.waitSpot = null;
    this.ignored = 0;
    this.qWait = QUESTION_EVERY;
    this.askedAt = this.t;
  }

  debug(): object {
    const g = this.pipo.group;
    return { x: +g.position.x.toFixed(1), z: +g.position.z.toFixed(1), q: this.ready ? this.pipo.question.id : null, armed: this.armed };
  }
}

/** Turn a group (facing +Z) towards (dx, dz), at most `k` of the way this frame. */
function turnTo(g: THREE.Object3D, dx: number, dz: number, k: number): void {
  if (Math.abs(dx) + Math.abs(dz) < 1e-4) return;
  const want = Math.atan2(dx, dz);
  let diff = want - g.rotation.y;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  g.rotation.y += diff * Math.min(1, k);
}
