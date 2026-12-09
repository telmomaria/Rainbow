import * as THREE from 'three';
import { audioContext, tone } from './audio';
import type { GameCtx } from './gamectx';

/**
 * A big animal asleep next to a treasure (Season 2 — Telmo 2026-12-09: "alguma tarefa que seja difícil, sem acordar o
 * tiranossauro"). The game is "macaquinho do chinês" (red light, green light):
 *  - asleep: it snores (sound + "Z" floating up) — she may walk;
 *  - stirring: the snoring stops, it grunts and lifts its head a little — she must stop (a walk-by-tap is cancelled
 *    for her, so on a tablet she just must not tap again);
 *  - watching: its eyes are open for a moment — if she moves inside its zone, it wakes up: a roar, she is pushed away
 *    (no coins lost), and it goes back to sleep.
 * No UI: the cues are the snoring, the Zs, the head and the eyes.
 */

export interface SleeperRig {
  root: THREE.Group;
  /** rotation.x: `down` asleep, `up` awake. */
  head: THREE.Object3D;
  /** Eyelids: visible = eyes closed. */
  lids: THREE.Object3D[];
  /** Opens (rotation.x) when it roars. */
  jaw?: THREE.Object3D;
  /** Breathes (scale). */
  chest: THREE.Object3D;
}

export interface SleeperOpts {
  rig: SleeperRig;
  /** Where it lies (the middle of its zone). */
  at: { x: number; z: number };
  /** Moving closer than this while it watches wakes it. */
  zone: number;
  headDown: number;
  headUp: number;
  /** Low voice: the T. rex rumbles lower than the bear. */
  voice: number;
  ctx: GameCtx;
  /** It woke because she moved (the age says something). */
  onWake: () => void;
}

type Phase = 'sleep' | 'stir' | 'watch' | 'awake';
const STIR = 1.4;
const WATCH = 2.6;
const AWAKE = 3.2;

let zTex: THREE.CanvasTexture | null = null;
function zTexture(): THREE.CanvasTexture {
  if (zTex) return zTex;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d')!;
  g.font = '900 54px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 6;
  g.strokeStyle = '#3b2a5a';
  g.strokeText('Z', 32, 34);
  g.fillStyle = '#ffffff';
  g.fillText('Z', 32, 34);
  zTex = new THREE.CanvasTexture(cv);
  return zTex;
}

function noise(seconds: number, freq: number, vol: number, q = 0.8): void {
  const ac = audioContext();
  if (!ac) return;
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
  const t = ac.currentTime;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + seconds * 0.4);
  g.gain.linearRampToValueAtTime(0.0001, t + seconds);
  src.connect(f).connect(g).connect(ac.destination);
  src.start(t);
}

export class Sleeper {
  phase: Phase = 'sleep';
  /** After the treasure is taken it sleeps soundly: no more watching. */
  deep = false;
  /** How many times she woke it (QA). */
  wakes = 0;
  private left = 6;
  private t = 0;
  private snoreIn = 0.5;
  private readonly last = new THREE.Vector3();
  private readonly zs: { s: THREE.Sprite; k: number }[] = [];
  private readonly headW = new THREE.Vector3();

  constructor(private readonly o: SleeperOpts) {
    this.last.copy(o.ctx.player);
    o.rig.head.rotation.x = o.headDown;
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: zTexture(), transparent: true, depthWrite: false, opacity: 0 }));
      o.rig.root.parent?.add(s);
      this.zs.push({ s, k: i / 3 });
    }
  }

  private dist(): number {
    const p = this.o.ctx.player;
    return Math.hypot(p.x - this.o.at.x, p.z - this.o.at.z);
  }
  /** She is inside its zone. */
  near(): boolean {
    return this.dist() < this.o.zone;
  }
  asleep(): boolean {
    return this.phase === 'sleep';
  }
  /** Seconds left in the current phase (QA: `?debug`). */
  debug(): Record<string, unknown> {
    return { phase: this.phase, left: +this.left.toFixed(1), wakes: this.wakes, deep: this.deep };
  }

  private enter(p: Phase): void {
    this.phase = p;
    if (p === 'sleep') this.left = 3.5 + Math.random() * 3.5;
    else if (p === 'stir') {
      this.left = STIR;
      if (this.near()) this.o.ctx.stopWalking?.(); // a walk-by-tap stops: she must not tap again until it snores
      if (this.dist() < 40) {
        tone(this.o.voice * 1.6, 0, 0.35, 'sine', 0.07); // "hmm?"
        tone(this.o.voice * 1.9, 0.3, 0.3, 'sine', 0.06);
      }
    } else if (p === 'watch') this.left = WATCH;
    else {
      this.left = AWAKE;
      this.wakes++;
      // ROAR (loud but short — a children's game)
      [1.3, 1.15, 1.0, 0.85].forEach((k, i) => tone(this.o.voice * k, i * 0.18, 0.5, 'sawtooth', 0.07));
      noise(1.3, this.o.voice * 3, 0.3, 0.6);
      this.o.rig.head.getWorldPosition(this.headW);
      this.o.ctx.hurt(this.headW, 0); // pushed away, no coins lost
      this.o.onWake();
    }
  }

  update(dt: number, paused: boolean): void {
    this.t += dt;
    const p = this.o.ctx.player;
    const step = Math.hypot(p.x - this.last.x, p.z - this.last.z);
    const moving = step > 0.02 && step < 3; // (not a teleport)
    this.last.copy(p);
    const rig = this.o.rig;

    if (!paused) {
      this.left -= dt;
      if (this.deep && this.phase !== 'awake') this.phase = 'sleep';
      else if (this.left <= 0) {
        if (this.phase === 'sleep') this.enter('stir');
        else if (this.phase === 'stir') this.enter('watch');
        else this.enter('sleep'); // watch ended quietly, or it calms down after waking
      }
      if (this.phase === 'watch' && moving && this.near()) this.enter('awake');
    }

    // head, eyes, jaw
    const want = this.phase === 'sleep' ? this.o.headDown : this.phase === 'stir' ? (this.o.headDown + this.o.headUp) / 2 : this.o.headUp;
    const awake = this.phase === 'awake';
    rig.head.rotation.x += ((awake ? want - 0.15 : want) - rig.head.rotation.x) * Math.min(1, dt * (awake ? 8 : 3));
    const eyesOpen = this.phase === 'watch' || awake;
    for (const l of rig.lids) l.visible = !eyesOpen;
    if (rig.jaw) {
      const open = awake && AWAKE - this.left < 1.3 ? 0.55 : 0;
      rig.jaw.rotation.x += (open - rig.jaw.rotation.x) * Math.min(1, dt * 10);
    }
    // breathing: slow and deep asleep, quick when awake
    const br = this.phase === 'sleep' ? Math.sin(this.t * 1.6) * 0.035 : Math.sin(this.t * 4) * 0.015;
    rig.chest.scale.set(1 + br, 1 + br, 1);

    // snoring + floating Zs while asleep
    const sleeping = this.phase === 'sleep';
    if (sleeping && !paused) {
      this.snoreIn -= dt;
      if (this.snoreIn <= 0) {
        this.snoreIn = 2.3;
        if (this.dist() < 32) {
          tone(this.o.voice * 0.6, 0, 0.9, 'sawtooth', 0.035); // rrrr
          noise(0.9, this.o.voice * 4, 0.12);
          noise(0.7, 2200, 0.05); // psss
        }
      }
    } else this.snoreIn = 0.4;
    rig.head.getWorldPosition(this.headW);
    for (const z of this.zs) {
      z.k = (z.k + dt * 0.35) % 1;
      z.s.position.set(this.headW.x + Math.sin(z.k * 6) * 0.4, this.headW.y + 0.8 + z.k * 2.6, this.headW.z);
      z.s.scale.setScalar(0.5 + z.k * 0.7);
      const target = sleeping ? Math.min(1, z.k * 4) * (1 - z.k) * 1.2 : 0;
      z.s.material.opacity += (target - z.s.material.opacity) * Math.min(1, dt * 6);
    }
  }

  dispose(): void {
    for (const z of this.zs) {
      z.s.removeFromParent();
      z.s.material.dispose();
    }
  }
}
