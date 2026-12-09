import * as THREE from 'three';
import { tone } from './audio';
import { feel } from './bus';
import { COINS_PER_LEVEL } from './cities';
import { mat } from './dino-models';
import type { GameCtx } from './gamectx';
import { addNoSpawnZone } from './spawn';
import type { Interactable, Obstacle } from './world';

/**
 * The time machine of the Season 2 ages (docs/season2.md: "a máquina do tempo só salta com os 3 artefactos e as 100
 * moedas"). It stands where she arrived. Touching it (walk into it / tap it):
 *  - always answers in the world: the rings whirl, the lights flash, a rising hum, purple sparkles (no UI);
 *  - gives a snack when she is tired (energy full; the ages have no shops);
 *  - says what is still missing (100 coins — or the age's currency — and the 3 artefacts), or, with everything:
 *    jumps to the next age (she vanishes into it, then `onJump` — main.ts plays the vortex and builds the next age);
 *    if the next age isn't built yet it says so.
 * Artefacts: flag `<prefix>:art:<id>` (they are found in the age's attractions; the bag item is `art-<id>`).
 */

export interface EraArtefact {
  id: string;
  /** Spoken, with its article ("o fóssil de amonite"). */
  name: string;
}

export interface EraMachineOpts {
  at: { x: number; z: number };
  /** Flag prefix of the age ('dino', 'caves'…). */
  prefix: string;
  arts: readonly EraArtefact[];
  /** The age's currency, spoken in the plural ("moedas", "conchas"). */
  coinWord: string;
  /** Is the next age built? (false: "a próxima época ainda está a ser preparada") */
  hasNext: boolean;
  energyFull: () => boolean;
  setPlayerVisible: (v: boolean) => void;
  /** Everything gathered and touched: spend and go (main.ts). */
  onJump: () => void;
}

export class EraMachine {
  readonly things: Interactable[] = [];
  readonly group = new THREE.Group();
  private readonly rings: THREE.Mesh[] = [];
  private readonly lights: THREE.Mesh[] = [];
  private readonly sparks: { s: THREE.Sprite; v: THREE.Vector3; life: number }[] = [];
  private readonly spark: THREE.CanvasTexture;
  private t = 0;
  private snackAt = -99;
  private toldAt = -99;
  private poke = 0;
  private pending: { lines: string[]; until: number } | null = null;
  private announced = false;
  /** Seconds into the jump (−1 = not jumping). */
  private jumping = -1;

  constructor(
    private readonly scene: THREE.Scene,
    obstacles: Obstacle[],
    private readonly ctx: GameCtx,
    private readonly o: EraMachineOpts,
  ) {
    this.spark = sparkTexture();
    const brass = new THREE.MeshStandardMaterial({ color: 0xf2c94c, metalness: 0.15, roughness: 0.35, emissive: 0x8a5a00, emissiveIntensity: 0.25 });
    const purple = mat(0x6741d9, { roughness: 0.4 });
    const g = this.group;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.2, 0.45, 28), purple);
    base.position.y = 0.22;
    base.castShadow = true;
    g.add(base);
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.45, 2.1, 28), brass);
    pod.position.y = 1.5;
    pod.castShadow = true;
    g.add(pod);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.7, 0.9), new THREE.MeshStandardMaterial({ color: 0xe8b93a, emissive: 0x8a5a00, emissiveIntensity: 0.3 }));
    door.position.set(1.42, 1.4, 0); // facing +X, towards where she stands on arrival
    g.add(door);
    const win = new THREE.Mesh(new THREE.CircleGeometry(0.22, 18), new THREE.MeshStandardMaterial({ color: 0x99e9f2, emissive: 0x3bc9db, emissiveIntensity: 0.6 }));
    win.position.set(1.46, 1.75, 0);
    win.rotation.y = Math.PI / 2;
    g.add(win);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1.25, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x99e9f2, transparent: true, opacity: 0.45, roughness: 0.05, emissive: 0x3bc9db, emissiveIntensity: 0.25 }),
    );
    dome.position.y = 2.55;
    g.add(dome);
    [0xff6b6b, 0xffd43b, 0x4dabf7].forEach((c, i) => {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.85 + i * 0.12, 0.07, 8, 48),
        new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.45, metalness: 0.3, roughness: 0.4 }),
      );
      ring.position.y = 1.6;
      ring.rotation.set(Math.PI / 2 + (i - 1) * 0.5, 0, i * 0.7);
      g.add(ring);
      this.rings.push(ring);
    });
    const cols = [0xff6b6b, 0xffa94d, 0xffe066, 0x69db7c, 0x4dabf7, 0x9775fa, 0xf783ac, 0xffffff];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshStandardMaterial({ color: cols[i], emissive: cols[i], emissiveIntensity: 0.2 }));
      l.position.set(Math.cos(a) * 1.75, 0.55, Math.sin(a) * 1.75);
      g.add(l);
      this.lights.push(l);
    }
    const { x, z } = o.at;
    g.position.set(x, 0, z);
    scene.add(g);
    obstacles.push({ minX: x - 2.2, maxX: x + 2.2, minZ: z - 2.2, maxZ: z + 2.2 });
    addNoSpawnZone({ minX: x - 3.5, maxX: x + 3.5, minZ: z - 3.5, maxZ: z + 3.5 });
    this.things.push({
      object: g,
      position: new THREE.Vector3(x, 0, z),
      // the 2.2 m box stops her ~2.7 m from the centre (~3.75 m at its corners): 4.3 reaches it from every side
      radius: 4.3,
      interact: () => this.touch(),
    });
  }

  hasArt(id: string): boolean {
    return this.ctx.flag(`${this.o.prefix}:art:${id}`) > 0;
  }
  artCount(): number {
    return this.o.arts.filter((a) => this.hasArt(a.id)).length;
  }
  /** 100 coins and the 3 artefacts. */
  ready(): boolean {
    return this.ctx.coins() >= COINS_PER_LEVEL && this.artCount() === this.o.arts.length;
  }
  /** Compass target once it is ready (null otherwise / while jumping). */
  compassTarget(): THREE.Vector3 | null {
    return this.ready() && this.jumping < 0 ? new THREE.Vector3(this.o.at.x, 0, this.o.at.z) : null;
  }

  private puff(n: number, color: number): void {
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.spark, color, transparent: true, depthWrite: false }));
      s.position.set(this.o.at.x, 2.8, this.o.at.z);
      s.scale.setScalar(0.45);
      this.scene.add(s);
      const a = Math.random() * Math.PI * 2;
      this.sparks.push({ s, v: new THREE.Vector3(Math.cos(a) * 2 * Math.random(), 1 + Math.random() * 2, Math.sin(a) * 2 * Math.random()), life: 0 });
    }
  }

  private touch(): void {
    if (this.t < 1.5 || this.jumping >= 0) return; // not straight on arrival / Casa
    this.poke = 2.2;
    [262, 330, 392, 523].forEach((f, i) => tone(f, i * 0.09, 0.35, 'sine', 0.05));
    this.puff(10, 0xb197fc);
    if (this.ready() && this.o.hasNext) {
      this.startJump();
      return;
    }
    let snack = false;
    if (!this.o.energyFull() && this.t - this.snackAt > 20) {
      this.snackAt = this.t;
      snack = true;
      [523, 587, 523, 784].forEach((f, i) => tone(f, i * 0.1, 0.12, 'triangle', 0.05));
      feel('capsule');
    }
    if (this.t - this.toldAt < 6 && !snack) return;
    this.toldAt = this.t;
    const lines: string[] = snack ? ['Um lanche da máquina do tempo! Energia cheia!'] : [];
    if (this.ready()) {
      lines.push('A máquina do tempo está pronta!', 'A próxima época ainda está a ser preparada. Volta em breve!');
    } else {
      const n = this.artCount();
      lines.push(
        `Para saltar para outra época, a máquina do tempo precisa de cem ${this.o.coinWord} e de três tesouros.`,
        `Tens ${this.ctx.coins()} ${this.o.coinWord} e ${n === 0 ? 'nenhum tesouro' : n === 1 ? 'um tesouro' : `${n} tesouros`}.`,
      );
    }
    this.pending = { lines, until: this.t + 20 };
  }

  private startJump(): void {
    this.jumping = 0;
    this.ctx.hold(true); // she stands still, creatures freeze
    this.pending = null;
    this.ctx.say(['Vamos para a próxima época!']);
  }

  update(dt: number, paused: boolean): void {
    this.t += dt;
    const ready = this.ready();
    this.poke = Math.max(0, this.poke - dt);
    const whirl = this.poke > 0 || this.jumping >= 0;
    const spin = this.jumping >= 0 ? 4 + this.jumping * 6 : whirl ? 7 : ready ? 2.5 : 0.3;
    this.rings.forEach((r, i) => (r.rotation.z += dt * spin * (i % 2 ? -1 : 1)));
    this.lights.forEach((l, i) => {
      (l.material as THREE.MeshStandardMaterial).emissiveIntensity = whirl || ready ? (Math.floor(this.t * (whirl ? 8 : 4) + i) % 2 ? 1.2 : 0.1) : 0.2;
    });
    this.group.position.y = whirl ? Math.abs(Math.sin(this.t * 20)) * 0.05 : 0;

    if (this.pending) {
      const busy = typeof speechSynthesis !== 'undefined' && (speechSynthesis.speaking || speechSynthesis.pending);
      if (this.t > this.pending.until) this.pending = null;
      else if (!busy && !paused && !document.querySelector('.quiz')) {
        this.ctx.say(this.pending.lines);
        this.pending = null;
      }
    }
    if (ready && !this.announced && !paused) {
      this.announced = true;
      this.ctx.say([`Juntaste cem ${this.o.coinWord} e os três tesouros!`, 'Volta à máquina do tempo!']);
    }

    // the jump: sparkles, she vanishes into the machine, then main.ts takes over (vortex → next age)
    if (this.jumping >= 0) {
      const before = this.jumping;
      this.jumping += dt;
      if (Math.floor(this.jumping * 6) !== Math.floor(before * 6)) this.puff(4, [0xff6b6b, 0xffd43b, 0x4dabf7][Math.floor(this.jumping * 6) % 3]);
      if (before < 1.6 && this.jumping >= 1.6) {
        this.o.setPlayerVisible(false);
        [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.08, 0.3, 'triangle', 0.06));
      }
      if (before < 3 && this.jumping >= 3) {
        this.ctx.hold(false);
        this.o.onJump();
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const p = this.sparks[i];
      p.life += dt;
      p.v.y -= 1.5 * dt;
      p.s.position.addScaledVector(p.v, dt);
      p.s.material.opacity = Math.max(0, 1 - p.life / 1.2);
      if (p.life > 1.2) {
        p.s.removeFromParent();
        p.s.material.dispose();
        this.sparks.splice(i, 1);
      }
    }
  }

  debug(): Record<string, unknown> {
    return { ready: this.ready(), arts: this.o.arts.filter((a) => this.hasArt(a.id)).map((a) => a.id), jumping: +this.jumping.toFixed(1) };
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const p of this.sparks) p.s.removeFromParent();
    this.spark.dispose();
  }
}

function sparkTexture(): THREE.CanvasTexture {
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
