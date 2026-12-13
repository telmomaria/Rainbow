import * as THREE from 'three';
import { audioContext, tone } from './audio';
import { feel } from './bus';
import { CITIES, COINS_PER_LEVEL } from './cities';
import { mat } from './dino-models';
import type { GameCtx } from './gamectx';
import { addNoSpawnZone, inNoSpawn, inPlayArea, isFree, playAreaHalf } from './spawn';
import type { Interactable, Obstacle } from './world';

/**
 * The time machine of the Season 2 ages (docs/season2.md: "a máquina do tempo só salta com os 3 artefactos e as 100
 * moedas"). It stands where she arrived — BURIED (Telmo 2026-12-13: "em todos os níveis a máquina do tempo está
 * enterrada e só aparece quando consegue os 3 tesouros, vem o vento e descobre… tem-se que ver a personagem a entrar"):
 *  - it is hidden away from where she arrives (place()); until the 3 artefacts are found it is sunk in the ground: only
 *    its blinking antenna sticks out of a little patch of loose earth (Telmo 2026-12-13: "basta mostrar a antena").
 *    Touch = rumble underground, sand puffs, the snack and what is missing;
 *  - with the 3 artefacts AND 100 coins the compass points to it and, when she comes within ~18 m, the wind blows the sand away and
 *    the machine comes up out of the ground (whoosh, sand pouring off). Saved: flag `<prefix>:machine`;
 *  - the jump: the door opens, she walks round to it and in, the door shuts, the machine whirls → `onJump`.
 * Touching it once uncovered (walk into it / tap it):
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
  /** The patch of loose earth round the buried machine (until the wind uncovers it). */
  private readonly mound: THREE.Mesh;
  private readonly bulb: THREE.Mesh;
  private readonly moundColor: THREE.Color;
  /** Seconds into the uncovering (−1 = not uncovering). */
  private uncover = -1;
  private readonly obstacle: Obstacle;
  private readonly thing: Interactable;
  private readonly door: THREE.Object3D;
  private doorOpen = 0;
  /** The walk to the door during the jump. */
  private path: THREE.Vector3[] = [];
  private inside = false;
  /** Seconds on the last stretch (straight to the door): the camera swings behind her once. */
  private lastLeg = 0;
  private insideAt = 0;
  private hadArts = 0;
  private toldMound = false;
  /** Where it is hidden (chosen on the first update, once the whole age is built — see place()). */
  private at: { x: number; z: number };
  private placed = false;
  private readonly obstacles: Obstacle[];

  constructor(
    private readonly scene: THREE.Scene,
    obstacles: Obstacle[],
    private readonly ctx: GameCtx,
    private readonly o: EraMachineOpts,
  ) {
    this.spark = sparkTexture();
    this.at = { x: o.at.x, z: o.at.z };
    this.obstacles = obstacles;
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
    // the doorway (dark, glowing purple inside) and the door on a hinge at its −Z edge, facing +X (where she arrives)
    const hole = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.7, 0.9), new THREE.MeshStandardMaterial({ color: 0x1a1033, emissive: 0x5f3dc4, emissiveIntensity: 0.55 }));
    hole.position.set(1.39, 1.4, 0);
    g.add(hole);
    const hinge = new THREE.Group();
    hinge.position.set(1.43, 1.4, -0.45);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.7, 0.9), new THREE.MeshStandardMaterial({ color: 0xe8b93a, emissive: 0x8a5a00, emissiveIntensity: 0.3 }));
    door.position.z = 0.45;
    hinge.add(door);
    g.add(hinge);
    this.door = hinge;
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
    // the antenna on top of the dome (sticks out of the ground with the dome tip while it is buried)
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.0, 6), new THREE.MeshStandardMaterial({ color: 0xadb5bd, metalness: 0.5, roughness: 0.4 }));
    mast.position.y = 4.25;
    g.add(mast);
    this.bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), new THREE.MeshStandardMaterial({ color: 0xff6b6b, emissive: 0xff2a2a, emissiveIntensity: 1 }));
    this.bulb.position.y = 4.8;
    g.add(this.bulb);
    // the patch of loose earth round it: a low lumpy disc of the age's ground (the dome tip comes out of its middle)
    const ground = new THREE.Color(CITIES[ctx.level()]?.ground ?? 0xc9a46b);
    this.moundColor = ground.clone().lerp(new THREE.Color(0xd9b98a), 0.55);
    const mg = new THREE.SphereGeometry(1, 28, 18, 0, Math.PI * 2, 0, Math.PI / 2);
    const mp = mg.attributes.position;
    const mcols: number[] = [];
    const cc = new THREE.Color();
    for (let i = 0; i < mp.count; i++) {
      const vx = mp.getX(i), vy = mp.getY(i), vz = mp.getZ(i);
      const a = Math.atan2(vz, vx);
      const k = 1 + 0.07 * Math.sin(a * 3 + vy * 4) + 0.05 * Math.sin(a * 7 - vy * 6);
      mp.setXYZ(i, vx * k, vy * (1 + 0.04 * Math.sin(a * 5)), vz * k);
      cc.copy(this.moundColor).multiplyScalar(0.88 + 0.16 * (0.5 + 0.5 * Math.sin(a * 9 + vy * 11)));
      mcols.push(cc.r, cc.g, cc.b);
    }
    mg.setAttribute('color', new THREE.Float32BufferAttribute(mcols, 3));
    mg.computeVertexNormals();
    this.mound = new THREE.Mesh(mg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
    this.mound.scale.set(1.3, 0.16, 1.3);
    this.mound.position.set(x, -0.04, z);
    this.mound.castShadow = this.mound.receiveShadow = true;
    scene.add(this.mound);
    // uncovered by the older rule (3 treasures only) without the 100 coins: buried again — one rule only
    if (!this.buried() && !this.ready()) ctx.setFlag(`${o.prefix}:machine`, 0);
    const buried = this.buried();
    this.mound.visible = buried;
    g.position.y = buried ? SUNK : 0;
    const r = buried ? 0.6 : 2.2;
    this.obstacle = { minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r };
    obstacles.push(this.obstacle);
    this.thing = {
      object: buried ? this.mound : g,
      position: new THREE.Vector3(x, 0, z),
      // the 2.2 m box stops her ~2.7 m from the centre (~3.75 m at its corners): 4.3 reaches it from every side
      radius: buried ? 2.2 : 4.3,
      interact: () => this.touch(),
    };
    this.things.push(this.thing);
    this.hadArts = this.artCount();
  }

  /**
   * Hide it away from where she arrives and from the middle of the age (Telmo 2026-12-13: "não tem que estar no centro
   * do cenário"): a flat, free spot ~45–85 % of the way to the edge, never in an attraction (no-spawn zones). The same
   * spot every time for this age (seeded by its flag prefix), so a saved, uncovered machine is found again. Done on the
   * first update, when everything of the age is built (its obstacles and zones exist).
   */
  private place(): void {
    this.placed = true;
    const half = playAreaHalf();
    const ground = eraGround;
    const flat = (x: number, z: number) => {
      if (!ground) return true;
      for (let k = 0; k < 9; k++) {
        const a = (k / 8) * Math.PI * 2;
        const r = k === 8 ? 0 : 3;
        if (Math.abs(ground(x + Math.cos(a) * r, z + Math.sin(a) * r)) > 0.06) return false;
      }
      return true;
    };
    let seed = 0;
    for (const ch of this.o.prefix) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const from = this.o.at;
    for (let k = 0; k < 600; k++) {
      const a = rnd() * Math.PI * 2;
      const d = half * (0.45 + rnd() * 0.4);
      const x = from.x + Math.cos(a) * d;
      const z = from.z + Math.sin(a) * d;
      if (Math.hypot(x, z) < half * 0.35) continue; // not the middle of the age
      // room to walk all round it (Telmo 2026-12-13: "não se consegue passar"): ~4 m clear beyond its 2.2 m body
      if (!inPlayArea(x, z, 7) || inNoSpawn(x, z, 5) || !isFree(x, z, 6.5, this.obstacles) || !flat(x, z)) continue;
      this.at = { x, z };
      break;
    }
    const { x, z } = this.at;
    this.group.position.x = x;
    this.group.position.z = z;
    this.mound.position.set(x, -0.04, z);
    this.thing.position.set(x, 0, z);
    const r = this.buried() ? 0.6 : 2.2;
    Object.assign(this.obstacle, { minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r });
    addNoSpawnZone({ minX: x - 3.5, maxX: x + 3.5, minZ: z - 3.5, maxZ: z + 3.5 });
  }

  /** Still under the mound (the wind hasn't uncovered it yet). */
  buried(): boolean {
    return this.ctx.flag(`${this.o.prefix}:machine`) <= 0;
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
  /** Compass target once she has the 3 treasures AND 100 coins (the wind will uncover it) — null otherwise / jumping. */
  compassTarget(): THREE.Vector3 | null {
    return this.ready() && this.jumping < 0
      ? new THREE.Vector3(this.at.x, 0, this.at.z)
      : null;
  }

  private puff(n: number, color: number, y = 2.8, size = 0.45): void {
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.spark, color, transparent: true, depthWrite: false }));
      s.position.set(this.at.x, y, this.at.z);
      s.scale.setScalar(size);
      this.scene.add(s);
      const a = Math.random() * Math.PI * 2;
      this.sparks.push({ s, v: new THREE.Vector3(Math.cos(a) * 2 * Math.random(), 1 + Math.random() * 2, Math.sin(a) * 2 * Math.random()), life: 0 });
    }
  }

  private touch(): void {
    if (this.t < 1.5 || this.jumping >= 0 || this.uncover >= 0) return; // not straight on arrival / Casa
    if (this.buried()) {
      this.touchMound();
      return;
    }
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

  /** The mound: a rumble underground, sand trickles off, the snack and what is missing. */
  private touchMound(): void {
    [98, 110, 92].forEach((f, i) => tone(f, i * 0.12, 0.3, 'sine', 0.09));
    [523, 659].forEach((f, i) => tone(f, 0.35 + i * 0.1, 0.25, 'sine', 0.03));
    this.puff(14, this.moundColor.getHex(), 0.5, 0.5);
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
    if (!this.toldMound) lines.push('Ouves? A máquina do tempo está enterrada aqui!');
    this.toldMound = true;
    const n = this.artCount();
    lines.push(
      `Junta os três tesouros desta época e cem ${this.o.coinWord}, e o vento vai destapá-la.`,
      `Tens ${n === 0 ? 'nenhum tesouro' : n === 1 ? 'um tesouro' : `${n} tesouros`}.`,
    );
    this.pending = { lines, until: this.t + 20 };
  }

  /** The wind blows the sand away and the machine comes up out of the ground. */
  private startUncover(): void {
    this.uncover = 0;
    this.pending = null;
    this.ctx.say(['Olha! O vento!']);
    wind(4.2);
  }

  private endUncover(): void {
    this.uncover = -1;
    this.ctx.setFlag(`${this.o.prefix}:machine`, 1);
    this.mound.visible = false;
    const { x, z } = this.at;
    Object.assign(this.obstacle, { minX: x - 2.2, maxX: x + 2.2, minZ: z - 2.2, maxZ: z + 2.2 });
    this.thing.object = this.group;
    this.thing.radius = 4.3;
    this.poke = 2.5;
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.1, 0.4, 'triangle', 0.06));
    this.puff(16, 0xb197fc);
    this.ctx.say(
      this.ctx.coins() >= COINS_PER_LEVEL
        ? ['A máquina do tempo!', 'Entra na máquina do tempo!']
        : ['A máquina do tempo!', `Agora só faltam ${COINS_PER_LEVEL - this.ctx.coins()} ${this.o.coinWord}.`],
    );
  }

  private startJump(): void {
    this.jumping = 0;
    this.ctx.hold(true); // she stands still, creatures freeze
    this.ctx.stopWalking?.();
    this.pending = null;
    this.inside = false;
    this.lastLeg = 0;
    this.ctx.say(['Vamos para a próxima época!']);
    // her walk to the door (+X side): round the machine on a 3.4 m circle, then straight in
    const { x, z } = this.at;
    const p = this.ctx.player;
    let a = Math.atan2(p.z - z, p.x - x);
    this.path = [];
    const R = 3.4;
    while (Math.abs(a) > 0.3) {
      a -= Math.sign(a) * Math.min(Math.abs(a), 0.45);
      this.path.push(new THREE.Vector3(x + Math.cos(a) * R, 0, z + Math.sin(a) * R));
    }
    this.path.push(new THREE.Vector3(x + R, 0, z), new THREE.Vector3(x + 1.75, 0, z));
  }

  update(dt: number, paused: boolean): void {
    if (!this.placed) this.place();
    this.t += dt;
    const ready = this.ready();
    const arts = this.artCount();
    const all = arts === this.o.arts.length;
    // the third treasure found: the narrator sends her to the machine (the compass points to it)
    if (all && this.hadArts < arts && this.buried() && !paused && !ready) {
      this.ctx.say(['Tens os três tesouros!', `Agora junta cem ${this.o.coinWord} e a máquina do tempo aparece.`]);
    }
    this.hadArts = arts;
    // it only comes out with everything: the 3 treasures AND 100 coins (Telmo 2026-12-13: "surgiu antes das 100 moedas")
    if (ready && this.buried() && this.uncover < 0 && !paused && this.t > 1 && !document.querySelector('.quiz')) {
      const p = this.ctx.player;
      if (Math.hypot(p.x - this.at.x, p.z - this.at.z) < 18) this.startUncover();
    }
    if (this.uncover >= 0 && !paused) {
      const before = this.uncover;
      this.uncover += dt;
      const k = Math.min(1, this.uncover / 3.6);
      const e = k * k * (3 - 2 * k);
      // the loose earth spreads flat and blows off downwind (+Z) while the machine comes up, shaking the sand off
      this.mound.scale.set(1.3 + e * 2.4, 0.16 + 0.1 * Math.sin(e * Math.PI), 1.3 + e * 2.0);
      this.mound.position.z = this.at.z + e * 0.8;
      if (Math.floor(this.uncover * 14) !== Math.floor(before * 14)) this.sandGust(0.6 + 2.5 * e);
      if (this.uncover >= 4) this.endUncover();
    }
    // the door swings out for the jump, shut otherwise
    const wantOpen = this.jumping >= 0 && !this.inside ? 1 : 0;
    this.doorOpen += Math.sign(wantOpen - this.doorOpen) * Math.min(Math.abs(wantOpen - this.doorOpen), dt * 2.2);
    this.door.rotation.y = this.doorOpen * 1.6;
    this.poke = Math.max(0, this.poke - dt);
    const whirl = this.poke > 0 || this.jumping >= 0;
    const spin = this.jumping >= 0 ? (this.inside ? 6 + (this.jumping - this.insideAt) * 8 : 3) : whirl ? 7 : ready ? 2.5 : 0.3;
    this.rings.forEach((r, i) => (r.rotation.z += dt * spin * (i % 2 ? -1 : 1)));
    this.lights.forEach((l, i) => {
      (l.material as THREE.MeshStandardMaterial).emissiveIntensity = whirl || ready ? (Math.floor(this.t * (whirl ? 8 : 4) + i) % 2 ? 1.2 : 0.1) : 0.2;
    });
    // sunk while buried, coming up while the wind uncovers it, on the ground after
    const rise = this.uncover >= 0 ? (() => { const k = Math.min(1, this.uncover / 3.6); return k * k * (3 - 2 * k); })() : this.buried() ? 0 : 1;
    const shake = this.uncover >= 0 && this.uncover < 3.6 ? Math.sin(this.t * 40) * 0.03 : 0;
    this.group.position.x = this.at.x + shake;
    this.group.position.y = SUNK * (1 - rise) + (whirl ? Math.abs(Math.sin(this.t * 20)) * 0.05 : 0);
    (this.bulb.material as THREE.MeshStandardMaterial).emissiveIntensity = Math.floor(this.t * 2.5) % 2 ? 1.4 : 0.15;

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
      this.ctx.say([`Juntaste cem ${this.o.coinWord} e os três tesouros!`, this.buried() ? 'Vai até à máquina do tempo. Segue a bússola!' : 'Volta à máquina do tempo!']);
    }

    // the jump: the door opens, she walks round to it and in, the door shuts, sparkles → main.ts (vortex → next age)
    if (this.jumping >= 0) {
      const before = this.jumping;
      this.jumping += dt;
      if (!this.inside) {
        if (this.jumping > 0.5) {
          const p = this.ctx.player;
          const next = this.path[0];
          if (next) {
            const dx = next.x - p.x;
            const dz = next.z - p.z;
            const d = Math.hypot(dx, dz);
            const step = 2.1 * dt;
            this.ctx.walkAnim(2.1, next.x, next.z);
            if (d <= step) {
              p.set(next.x, 0, next.z);
              this.path.shift();
            } else p.set(p.x + (dx / d) * step, 0, p.z + (dz / d) * step);
            // the last stretch, straight at the door: camera behind her, so we watch her go in
            if (this.path.length === 1) {
              const before2 = this.lastLeg;
              this.lastLeg += dt;
              if (before2 < 0.12 && this.lastLeg >= 0.12) this.ctx.cameraBehind?.();
            }
          }
          // through the door: gone (or a safety net if the walk took far too long)
          if (!next || this.jumping > 14) {
            this.inside = true;
            this.insideAt = this.jumping;
            this.ctx.walkAnim(0);
            this.o.setPlayerVisible(false);
            [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.08, 0.3, 'triangle', 0.06));
          }
        }
      } else {
        const since = this.jumping - this.insideAt;
        if (Math.floor(this.jumping * 6) !== Math.floor(before * 6)) this.puff(4, [0xff6b6b, 0xffd43b, 0x4dabf7][Math.floor(this.jumping * 6) % 3]);
        if (since >= 2.2) {
          this.jumping = -1;
          this.inside = false;
          this.ctx.hold(false);
          this.o.onJump();
        }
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
    return {
      ready: this.ready(),
      arts: this.o.arts.filter((a) => this.hasArt(a.id)).map((a) => a.id),
      jumping: +this.jumping.toFixed(1),
      buried: this.buried(),
      uncover: +this.uncover.toFixed(1),
      inside: this.inside,
      at: this.at,
    };
  }

  /** A gust of sand off the mound, blown downwind (+Z) and up. */
  private sandGust(h: number): void {
    const { x, z } = this.at;
    for (let i = 0; i < 5; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.spark, color: this.moundColor, transparent: true, depthWrite: false }));
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 2.4;
      s.position.set(x + Math.cos(a) * r, 0.3 + Math.random() * h, z + Math.sin(a) * r);
      s.scale.setScalar(0.5 + Math.random() * 0.6);
      this.scene.add(s);
      this.sparks.push({ s, v: new THREE.Vector3((Math.random() - 0.5) * 2, 1.6 + Math.random() * 1.5, 5 + Math.random() * 4), life: 0 });
    }
  }

  dispose(): void {
    this.mound.removeFromParent();
    this.mound.geometry.dispose();
    this.group.removeFromParent();
    for (const p of this.sparks) p.s.removeFromParent();
    this.spark.dispose();
  }
}

/** A rising and falling gust of wind (filtered noise). */
function wind(seconds: number): void {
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
  f.Q.value = 0.9;
  const g = ac.createGain();
  const t = ac.currentTime;
  f.frequency.setValueAtTime(350, t);
  f.frequency.linearRampToValueAtTime(1300, t + seconds * 0.45);
  f.frequency.linearRampToValueAtTime(450, t + seconds);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.28, t + seconds * 0.35);
  g.gain.linearRampToValueAtTime(0.0001, t + seconds);
  src.connect(f).connect(g).connect(ac.destination);
  src.start(t);
  src.stop(t + seconds);
}

/** How deep the machine is sunk while buried: only the antenna sticks out (Telmo 2026-12-13: "basta mostrar a antena"). */
const SUNK = -3.95;

/** Ground height of the age (Grécia: the Acropolis…), to hide the machine on flat ground. main.ts sets it per age. */
let eraGround: ((x: number, z: number) => number) | null = null;
export function setEraGround(fn: ((x: number, z: number) => number) | null): void {
  eraGround = fn;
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
