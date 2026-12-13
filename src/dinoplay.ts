import * as THREE from 'three';
import { audioContext, tone } from './audio';
import { feel } from './bus';
import { amber, ammonite, ancientTree, babyDino, egg, footprintMark, footprintStone, fruit, glints, mat, nest, ptero, rex, rexTooth, rng, spinGlints, trike } from './dino-models';
import { FALLS, FOSSILS, FRUIT_BUSH, GEYSER, LOST_EGGS, MACHINE, MEADOW, NEST, REX, REX_TOOTH, TRAIL, circleBoxes, type DinoWorld } from './dino';
import { EraMachine, type EraMachineOpts } from './eramachine';
import { EraSnack } from './erasnack';
import type { GameCtx } from './gamectx';
import { registerItem } from './items';
import type { SwingSeat } from './props';
import { Sleeper } from './sleeper';
import { addNoSpawnZone } from './spawn';
import type { Interactable, Obstacle } from './world';

/**
 * What she does in the dinosaur valley (Season 2, level 1 — docs/season2.md). Everything is found by walking up to it
 * or tapping it; no UI in the world:
 *  - Nest: coming near, its eggs crack and baby dinosaurs pop out. Three eggs rolled away across the valley: touching
 *    one picks it up (bag 🐣); bringing it back to the nest = it hatches too, +3 coins.
 *  - A tyrannosaurus asleep in the west with a tooth by its nose → artefact "dente de tiranossauro" (sleeper.ts: she may
 *    only walk while it snores; if she moves while it looks, it roars and pushes her away — Telmo 2026-12-09).
 *  - Fossil valley: four sandy mounds with a bone sticking out (touch = dig, +2 coins once each); the big rock in the
 *    middle splits open → artefact "fóssil de amonite".
 *  - Giant footprints from near her arrival towards the waterfall: they lead to a very old tree with a drop of amber on
 *    its trunk (a mosquito inside) → artefact "âmbar" (Telmo 2026-12-12: replaces the stone footprint).
 *  - Fruit bush: tap = a fruit in her hand (free — Telmo 2026-12-09: "não podemos cobrar uma moeda por pegar fruta").
 *  - Triceratops: give it a fruit (walk up with it, or tap it) = it lets her climb on its back and walks one lap of its
 *    meadow. Without a fruit it shakes its head ("Traz-lhe uma fruta!"). Other dinosaurs eat a fruit too (hearts).
 *  - Geyser (erupts by itself, when she comes near and when touched), waterfall pool (drink = energy), ferns that rustle
 *    as she walks through, a pterosaur that keeps her company overhead.
 *  - Time machine (where she arrived): touching it gives a snack (energy) and says what it still needs to jump to the
 *    next age: 100 coins + the 3 artefacts. Level 2 isn't built yet, so when it is ready it says "brevemente".
 * Progress lives in module flags `dino:*` (Novo jogo clears them); the artefacts also go into her bag.
 */

/** The three artefacts of this age (flag `dino:art:<id>`, bag item `art-<id>`). */
export const DINO_ARTEFACTS = ['amonite', 'ambar', 'dente'] as const;
type ArtId = (typeof DINO_ARTEFACTS)[number];
const ART_NAME: Record<ArtId, string> = { amonite: 'o fóssil de amonite', ambar: 'o âmbar com um mosquito', dente: 'o dente de tiranossauro' };
/** Top-left treasure counter (ui.ts Hud.setTreasures): grey until found. */
const ART_ICON: Record<ArtId, string> = { amonite: '🐚', ambar: '🟠', dente: '🦷' };
/** A short fact when it is found (the game is didactic). */
const ART_FACT: Record<ArtId, string> = {
  amonite: 'A amonite era um animal do mar com uma concha em caracol.',
  ambar: 'O âmbar é resina de árvore que ficou dura. Este mosquito está lá dentro há milhões de anos!',
  dente: 'O tiranossauro tinha dentes maiores do que uma banana!',
};
/** What main.ts gives the time machine (eramachine.ts). */
export type MachineHooks = Pick<EraMachineOpts, 'energyFull' | 'hasNext' | 'setPlayerVisible' | 'onJump'>;
const EGG_REWARD = 3;
const FOSSIL_REWARD = 2;
const RIDE_SPEED = 2.4; // m/s round the meadow

registerItem('dino-ovo', { name: 'ovo perdido', icon: '🐣', build: () => egg(0xfff3d6, 0xc9a26b, 0.7), edible: false });
registerItem('dino-fruta', { name: 'fruta', icon: '🍒', build: fruit, edible: false });
registerItem('art-amonite', { name: 'fóssil de amonite', icon: '🐚', build: () => ammonite(0.45), edible: false });
registerItem('art-ambar', { name: 'âmbar com um mosquito', icon: '🟠', build: () => amber(1.6), edible: false });
// (2026-12-12: the stone footprint is no longer a treasure; kept registered so an old bag still shows it)
registerItem('art-pegada', { name: 'pegada de pedra', icon: '🦶', build: () => footprintStone(0.4), edible: false });
registerItem('art-dente', { name: 'dente de tiranossauro', icon: '🦷', build: () => rexTooth(1.4), edible: false });
// (2026-12-09: the stone egg is no longer a treasure; kept registered so an old bag still shows it)
registerItem('art-ovo', { name: 'ovo de pedra', icon: '🥚', build: () => egg(0xb8a58a, 0x8a7a62, 0.7), edible: false });

/** Soft round sprite (dust, hearts' glow, geyser water). */
function puffTexture(): THREE.CanvasTexture {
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
function heartTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d')!;
  g.font = '52px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('❤️', 32, 36);
  return new THREE.CanvasTexture(cv);
}

/** A short noise burst (geyser whoosh, digging, splash). */
function noise(seconds: number, freq: number, vol = 0.2): void {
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
  f.Q.value = 0.7;
  const g = ac.createGain();
  const t = ac.currentTime;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + Math.min(0.25, seconds * 0.3));
  g.gain.linearRampToValueAtTime(0.0001, t + seconds);
  src.connect(f).connect(g).connect(ac.destination);
  src.start(t);
}
const chirpSfx = (base = 1800) => {
  tone(base, 0, 0.07, 'sine', 0.04);
  tone(base * 1.2, 0.08, 0.09, 'sine', 0.035);
};
const fanfare = () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.2, 'triangle', 0.06));
const munch = () => [0, 0.15, 0.3].forEach((d) => tone(220 + Math.random() * 60, d, 0.08, 'square', 0.04));

interface Particle {
  s: THREE.Sprite;
  v: THREE.Vector3;
  life: number;
  max: number;
  grow: number;
}

/** A baby that hatched: hops round the nest. */
interface Baby {
  root: THREE.Group;
  head: THREE.Group;
  tail: THREE.Group;
  a: number;
  hop: number;
  born: number;
}

/** The triceratops' ride (a SwingSeat: main.ts seats her, follows pose(), lets her off when done()). */
class TrikeRide implements SwingSeat {
  active = false;
  private lap = 0;
  constructor(private readonly owner: DinoPlay) {}
  take(): number {
    this.active = true;
    this.lap = 0;
    this.owner.rideStart();
    return 0;
  }
  pose(): { pos: THREE.Vector3; heading: number; tilt: number } {
    return this.owner.saddle();
  }
  advance(d: number): void {
    this.lap += d;
  }
  done(): boolean {
    return this.lap >= Math.PI * 2;
  }
  leave(): void {
    this.active = false;
    this.owner.rideEnd();
  }
  getOff(): THREE.Vector3 {
    return this.owner.offPoint();
  }
}

export class DinoPlay {
  readonly things: Interactable[] = [];
  private snack!: EraSnack;
  private readonly root = new THREE.Group();
  private readonly puff = puffTexture();
  private readonly heart = heartTexture();
  private readonly particles: Particle[] = [];
  private t = 0;
  private born = 0;
  private readonly last = new THREE.Vector3();
  private moving = false;

  // nest
  private readonly nestEggs: THREE.Group[] = [];
  private readonly babies: Baby[] = [];
  private rockGlint: THREE.Group | null = null;
  private hatching = 0;
  // lost eggs
  private readonly lost: (THREE.Group | null)[] = [];
  // fossils
  private readonly mounds: { g: THREE.Group; bone: THREE.Object3D; up: number; dug: boolean; x: number; z: number }[] = [];
  private readonly rockHalves: THREE.Mesh[] = [];
  private rockOpen = 0;
  private readonly ammo: THREE.Group;
  // footprints → the old tree with the amber
  private readonly slab: THREE.Group;
  // triceratops
  private readonly tri = trike();
  private readonly babyTri = trike();
  private readonly triBox: Obstacle = { minX: 0, maxX: 0, minZ: 0, maxZ: 0, height: 2.6 };
  private triAngle = 0;
  /** She gave it a fruit: it lets her ride once. */
  private triFed = false;
  // the sleeping tyrannosaurus and its tooth
  private readonly rexRig = rex();
  private readonly sleeper: Sleeper;
  private tooth: THREE.Group | null = null;
  private toothGlint: THREE.Group | null = null;
  private rexWakeTalk = 0;
  private shake = 0;
  readonly ride = new TrikeRide(this);
  // fruit bush
  private readonly bush = new THREE.Group();
  private bushShake = 0;
  // geyser
  private geyserT = 0; // seconds left of the current eruption
  private geyserIdle = 0;
  private readonly geyserDrops: Particle[] = [];
  // pterosaur
  private readonly pt = ptero();
  private readonly ptCenter = new THREE.Vector3();
  private ptDive = 0;
  private ptNextDive = 20;
  // time machine (eramachine.ts)
  readonly machine: EraMachine;
  // flying artefacts
  private readonly flying: { g: THREE.Object3D; from: THREE.Vector3; t: number; done: () => void }[] = [];
  private readonly ferns: { g: THREE.Group; amp: number }[];

  constructor(
    scene: THREE.Scene,
    private readonly world: DinoWorld,
    private readonly ctx: GameCtx,
    hooks: MachineHooks,
  ) {
    scene.add(this.root);
    const obstacles = world.obstacles;
    this.ferns = world.ferns.map((g) => ({ g, amp: 0 }));
    this.last.copy(ctx.player);

    this.buildNest(obstacles);
    this.buildLostEggs();
    this.ammo = this.buildFossils(obstacles);
    this.slab = this.buildTrail(obstacles);
    this.buildTrike(obstacles);
    this.buildBush(obstacles);
    this.buildGeyser(obstacles);
    this.buildFalls();
    this.sleeper = this.buildRex(obstacles);
    // old saves: the stone egg (before 2026-12-09) and the stone footprint (before 2026-12-12) were treasures
    for (const k of ['art-ovo', 'art-pegada']) if (ctx.bagCount(k) > 0) ctx.useUp(k, ctx.bagCount(k));
    // a treasure counted as found but missing from her bag (the page closed while it flew to her, or she came back to
    // this age after the machine kept it — Telmo 2026-12-12: "nem estão no terreno nem os tenho") goes back into the bag
    // (after the game has finished starting: giving an item while the level is still being built breaks the start)
    setTimeout(() => {
      for (const a of DINO_ARTEFACTS) {
        if (this.hasArt(a) && ctx.bagCount(`art-${a}`) === 0) {
          ctx.give(`art-${a}`);
          ctx.stowCarried();
        }
      }
    }, 0);
    this.machine = new EraMachine(scene, obstacles, ctx, {
      at: MACHINE,
      prefix: 'dino',
      arts: DINO_ARTEFACTS.map((id) => ({ id, name: ART_NAME[id] })),
      coinWord: 'moedas',
      ...hooks,
    });
    this.things.push(...this.machine.things);
    this.root.add(this.pt.root);
    this.ptCenter.copy(ctx.player);
    // free food near where she arrives (erasnack.ts): her energy, now that the time machine is hidden away
    this.snack = new EraSnack(scene, obstacles, ctx, {
      kind: 'fruit-tree',
      toward: { x: 16, z: 22 }, // (where the fruit bush used to be: near her arrival)
      energyFull: hooks.energyFull,
      tell: (l) => this.tell(l),
      ate: ['Que fruta tão doce! Energia cheia!'],
      heightAt: (x, z) => world.heightAt?.(x, z) ?? 0,
    });
    this.things.push(...this.snack.things);
  }

  // ------------------------------------------------------------------ helpers
  private flag(k: string): number {
    return this.ctx.flag(k);
  }
  /** Lines waiting for silence (no question on screen, nobody talking): said in order, never lost. */
  private readonly queue: string[][] = [];
  private queuedFor = 0;
  private lastTold = 0;
  private tell(lines: string[]): void {
    this.queue.push(lines);
  }
  private flushTell(paused: boolean): void {
    if (!this.queue.length || paused || document.querySelector('.quiz')) return;
    const now = performance.now();
    if (!this.queuedFor) this.queuedFor = now;
    const busy = typeof speechSynthesis !== 'undefined' && (speechSynthesis.speaking || speechSynthesis.pending);
    // (some browsers keep `speaking` true for a long time: after ~5 s it goes anyway — ctx.say waits a little more)
    // when nobody talks it goes now; if the voice looks stuck, at most one line every 9 s (ctx.say keeps only the
    // newest waiting line: two in a row would lose the first)
    if (busy && (now - this.queuedFor < 5000 || now - this.lastTold < 9000)) return;
    this.queuedFor = 0;
    this.lastTold = now;
    this.ctx.say(this.queue.shift()!);
  }
  private near(x: number, z: number, r: number): boolean {
    return Math.hypot(this.ctx.player.x - x, this.ctx.player.z - z) < r;
  }
  private once(key: string, lines: string[]): void {
    if (this.flag(key)) return;
    // ctx.say skips a line while something else is being said: wait for silence, never lose it
    this.ctx.setFlag(key, 1);
    this.tell(lines);
  }
  hasArt(a: ArtId): boolean {
    return this.flag(`dino:art:${a}`) > 0;
  }
  artCount(): number {
    return DINO_ARTEFACTS.filter((a) => this.hasArt(a)).length;
  }
  /** 100 coins and the 3 artefacts: the time machine could jump to the next age. */
  ready(): boolean {
    return this.machine.ready();
  }
  /** Compass: towards the time machine once it is ready. */
  compassTarget(): THREE.Vector3 | null {
    return this.machine.compassTarget();
  }

  private burst(at: THREE.Vector3, n: number, color: number, speed = 2.5, size = 0.5, map = this.puff): void {
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false }));
      s.position.copy(at);
      s.scale.setScalar(size);
      this.root.add(s);
      const a = Math.random() * Math.PI * 2;
      const v = new THREE.Vector3(Math.cos(a) * speed * Math.random(), speed * (0.6 + Math.random() * 0.8), Math.sin(a) * speed * Math.random());
      this.particles.push({ s, v, life: 0, max: 0.9 + Math.random() * 0.6, grow: map === this.heart ? 0.2 : 1.4 });
    }
  }
  private hearts(at: THREE.Vector3): void {
    this.burst(at, 5, 0xffffff, 1.4, 0.45, this.heart);
  }

  /** An artefact flies from where it was found into her hands; then it is hers (bag + flag) with a fanfare. */
  private award(a: ArtId, obj: THREE.Object3D): void {
    if (this.hasArt(a)) return;
    this.ctx.setFlag(`dino:art:${a}`, 1);
    const from = new THREE.Vector3();
    obj.getWorldPosition(from);
    this.root.attach(obj);
    this.flying.push({
      g: obj,
      from,
      t: 0,
      done: () => {
        obj.removeFromParent();
        this.ctx.give(`art-${a}`);
        fanfare();
        const n = this.artCount();
        const left = DINO_ARTEFACTS.length - n;
        this.tell([
          `Encontraste um tesouro: ${ART_NAME[a]}!`,
          ART_FACT[a],
          left > 0 ? `Já tens ${n === 1 ? 'um' : 'dois'}. Falta${left > 1 ? 'm' : ''} ${left === 1 ? 'um' : 'dois'}!` : 'Já tens os três tesouros! Vamos à máquina do tempo!',
        ]);
      },
    });
  }

  // ------------------------------------------------------------------ nest + eggs
  private buildNest(obstacles: Obstacle[]): void {
    const n = nest();
    n.position.set(NEST.x, 0, NEST.z);
    this.root.add(n);
    obstacles.push(...circleBoxes(NEST.x, NEST.z, 1.45, 0.5, 3));
    addNoSpawnZone({ minX: NEST.x - 3, maxX: NEST.x + 3, minZ: NEST.z - 3, maxZ: NEST.z + 3 });
    const hatched = this.flag('dino:hatched') > 0;
    for (let i = 0; i < 3; i++) {
      const e = egg(0xfff3d6, 0xc9a26b);
      const a = (i / 3) * Math.PI * 2;
      e.position.set(NEST.x + Math.cos(a) * 0.45, 0.12, NEST.z + Math.sin(a) * 0.45);
      e.rotation.z = (Math.random() - 0.5) * 0.4;
      this.root.add(e);
      this.nestEggs.push(e);
      if (hatched) {
        e.visible = false;
        this.addBaby(i);
      }
    }
    LOST_EGGS.forEach((_, i) => {
      if (this.flag(`dino:egg:${i}`) === 2) this.addBaby(3 + i);
    });
    this.things.push({
      object: n,
      position: new THREE.Vector3(NEST.x, 0, NEST.z),
      radius: 3.4,
      interact: () => this.atNest(),
    });
  }
  private delivered(): number {
    return LOST_EGGS.filter((_, i) => this.flag(`dino:egg:${i}`) === 2).length;
  }
  private addBaby(i: number): void {
    const b = babyDino();
    b.root.scale.setScalar(0.42);
    const a = (i / 6) * Math.PI * 2;
    b.root.position.set(NEST.x + Math.cos(a) * 2.3, 0, NEST.z + Math.sin(a) * 2.3);
    this.root.add(b.root);
    this.babies.push({ root: b.root, head: b.head, tail: b.tail, a, hop: Math.random() * 3, born: 0 });
  }
  private hatch(e: THREE.Group, i: number): void {
    const at = e.position.clone().setY(0.4);
    this.burst(at, 8, 0xfff3d6, 2, 0.35);
    e.visible = false;
    this.addBaby(i);
    chirpSfx(2000 + i * 150);
  }
  private atNest(): void {
    // eggs she carries (bag 🐣) go back into the nest and hatch
    const carrying = LOST_EGGS.map((_, i) => i).filter((i) => this.flag(`dino:egg:${i}`) === 1);
    if (carrying.length > 0) {
      for (const i of carrying) {
        this.ctx.setFlag(`dino:egg:${i}`, 2);
        const e = egg(0xfff3d6, 0xc9a26b);
        const a = ((i + 0.5) / 3) * Math.PI * 2;
        e.position.set(NEST.x + Math.cos(a) * 0.7, 0.12, NEST.z + Math.sin(a) * 0.7);
        this.root.add(e);
        setTimeout(() => this.hatch(e, 3 + i), 900 + i * 500);
        this.ctx.addCoins(EGG_REWARD);
      }
      this.ctx.useUp('dino-ovo', carrying.length); // the eggs are no longer in her bag
      feel('kind');
      const left = LOST_EGGS.length - this.delivered();
      if (left > 0) this.tell([carrying.length > 1 ? 'Os ovos voltaram para o ninho!' : 'O ovo voltou para o ninho!', `Falta${left > 1 ? 'm' : ''} ${left === 1 ? 'um ovo' : `${left} ovos`}.`]);
      else this.tell(['Todos os ovos voltaram para o ninho! Obrigado!']);
    }
  }
  private buildLostEggs(): void {
    LOST_EGGS.forEach((p, i) => {
      const e = egg(0xfff3d6, 0xc9a26b, 0.9);
      e.position.set(p.x, 0, p.z);
      e.rotation.z = 0.3;
      this.root.add(e);
      const gone = this.flag(`dino:egg:${i}`) > 0;
      e.visible = !gone;
      this.lost.push(gone ? null : e);
      this.things.push({
        object: e,
        position: new THREE.Vector3(p.x, 0, p.z),
        radius: 1.5,
        interact: () => {
          const m = this.lost[i];
          if (!m) return;
          this.lost[i] = null;
          m.visible = false;
          this.ctx.setFlag(`dino:egg:${i}`, 1);
          this.ctx.give('dino-ovo');
          chirpSfx(1500);
          const first = LOST_EGGS.filter((_, k) => this.flag(`dino:egg:${k}`) > 0).length === 1;
          this.tell(first ? ['Um ovo perdido!', 'Leva-o ao ninho!'] : ['Mais um ovo! Leva-o ao ninho!']);
        },
      });
    });
  }

  // ------------------------------------------------------------------ fossils
  private buildFossils(obstacles: Obstacle[]): THREE.Group {
    const sand = mat(0xd9bf8c);
    const boneM = mat(0xfff8e7, { roughness: 0.6 });
    for (let i = 0; i < 4; i++) {
      const a = 0.5 + (i / 4) * Math.PI * 2;
      const x = FOSSILS.x + Math.cos(a) * 7;
      const z = FOSSILS.z + Math.sin(a) * 7;
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      const mound = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), sand);
      mound.scale.y = 0.45;
      g.add(mound);
      const bone = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.8, 6), boneM);
      shaft.rotation.z = Math.PI / 2;
      bone.add(shaft);
      for (const s of [-1, 1])
        for (const k of [-1, 1]) {
          const knob = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 4), boneM);
          knob.position.set(s * 0.42, k * 0.07, 0);
          bone.add(knob);
        }
      bone.position.set(0.25, 0.3, 0);
      bone.rotation.z = 0.5;
      g.add(bone);
      this.root.add(g);
      const dug = this.flag(`dino:fossil:${i}`) > 0;
      const m = { g, bone, up: dug ? 1 : 0, dug, x, z };
      if (dug) this.restBone(m);
      this.mounds.push(m);
      this.things.push({
        object: g,
        position: new THREE.Vector3(x, 0, z),
        radius: 1.7,
        interact: () => {
          if (m.dug) return;
          m.dug = true;
          this.ctx.setFlag(`dino:fossil:${i}`, 1);
          this.burst(new THREE.Vector3(x, 0.4, z), 12, 0xd9bf8c, 2.2, 0.6);
          noise(0.5, 900, 0.15);
          this.ctx.addCoins(FOSSIL_REWARD);
          const n = this.mounds.filter((q) => q.dug).length;
          this.tell(n === 1 ? ['Encontraste um osso de dinossauro!', 'É um fóssil!'] : n === 4 ? ['Encontraste os ossos todos!'] : ['Mais um fóssil!']);
        },
      });
    }
    // the big rock in the middle (splits open: the ammonite)
    const rockM = mat(0xa8957a, { side: THREE.DoubleSide }); // open halves: the inside shows when it splits
    const halves: THREE.Mesh[] = [];
    for (const s of [-1, 1]) {
      // the −X half and the +X half (Telmo 2026-12-13: "as conchas abrem-se ao contrário" — they were swapped)
      const h = new THREE.Mesh(new THREE.SphereGeometry(1.3, 10, 8, s < 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI), rockM);
      h.scale.y = 0.85;
      h.position.set(FOSSILS.x, 0.9, FOSSILS.z);
      h.castShadow = true;
      this.root.add(h);
      halves.push(h);
    }
    this.rockHalves.push(...halves);
    obstacles.push({ minX: FOSSILS.x - 1.3, maxX: FOSSILS.x + 1.3, minZ: FOSSILS.z - 1.3, maxZ: FOSSILS.z + 1.3, height: 1.8 });
    addNoSpawnZone({ minX: FOSSILS.x - 2.5, maxX: FOSSILS.x + 2.5, minZ: FOSSILS.z - 2.5, maxZ: FOSSILS.z + 2.5 });
    if (!this.hasArt('amonite')) {
      this.rockGlint = glints(1.4, 1.6);
      this.rockGlint.position.set(FOSSILS.x, 0, FOSSILS.z);
      this.root.add(this.rockGlint);
    }
    const am = ammonite(1);
    am.position.set(FOSSILS.x, 0.5, FOSSILS.z);
    am.visible = false;
    this.root.add(am);
    if (this.hasArt('amonite')) this.rockOpen = 1;
    this.things.push({
      object: halves[0],
      position: new THREE.Vector3(FOSSILS.x, 0, FOSSILS.z),
      radius: 2.6,
      interact: () => {
        if (this.hasArt('amonite') || this.rockOpen > 0) return;
        this.rockOpen = 0.001;
        this.rockGlint?.removeFromParent();
        this.rockGlint = null;
        noise(0.8, 300, 0.25);
        tone(110, 0, 0.3, 'square', 0.06);
        this.burst(new THREE.Vector3(FOSSILS.x, 1, FOSSILS.z), 14, 0xbfae8f, 2.5, 0.7);
        am.visible = true;
        setTimeout(() => this.award('amonite', am), 1300);
      },
    });
    return am;
  }
  private restBone(m: { bone: THREE.Object3D; g: THREE.Group }): void {
    m.bone.position.set(0.9, 0.08, 0.4);
    m.bone.rotation.set(0, 0.7, Math.PI / 2);
    (m.g.children[0] as THREE.Mesh).scale.y = 0.12;
  }

  // ------------------------------------------------------------------ footprints
  private buildTrail(obstacles: Obstacle[]): THREE.Group {
    const pts = TRAIL.map((p) => new THREE.Vector2(p.x, p.z));
    let side = 1;
    for (let k = 0; k < pts.length - 1; k++) {
      const a = pts[k];
      const b = pts[k + 1];
      const len = a.distanceTo(b);
      const dx = (b.x - a.x) / len;
      const dz = (b.y - a.y) / len;
      for (let d = k === 0 ? 0 : 3; d < len - 0.5; d += 3) {
        const m = footprintMark(0x4a3a26, 2.2); // big and dark: easy to see from far
        m.position.set(a.x + dx * d - dz * 0.8 * side, 0.01, a.y + dz * d + dx * 0.8 * side);
        m.rotation.y = Math.atan2(-dx, -dz);
        this.root.add(m);
        side = -side;
      }
    }
    // a few short tracks of smaller dinosaurs elsewhere in the valley (decoration, Telmo 2026-12-12)
    for (const [x, z, h] of [[-5, -15, 0.6], [40, -10, 2.2], [-20, 10, -1], [10, 45, 3.6], [-40, -45, 1.2]]) {
      for (let k = 0; k < 5; k++) {
        const m = footprintMark(0x5a4a34, 1.3);
        const f = k * 1.6;
        const sd = k % 2 ? 0.45 : -0.45;
        m.position.set(x - Math.sin(h) * f + Math.cos(h) * sd, 0.012, z - Math.cos(h) * f - Math.sin(h) * sd);
        m.rotation.y = h;
        this.root.add(m);
      }
    }
    // at the end: a very old tree with a drop of amber on its trunk, facing the trail (she comes from +X)
    const end = TRAIL[TRAIL.length - 1];
    const tx = end.x - 1.2;
    const tz = end.z;
    const tree = ancientTree();
    tree.position.set(tx, 0, tz);
    tree.rotation.y = Math.PI / 2; // its resin side (+Z local) towards +X
    this.root.add(tree);
    obstacles.push({ minX: tx - 0.8, maxX: tx + 0.8, minZ: tz - 0.8, maxZ: tz + 0.8, height: 6 });
    const drop = amber(2.2);
    drop.position.set(tx + 0.78, 1.05, tz);
    drop.rotation.y = Math.PI / 2;
    // golden sparkles circling it, so the treasure shows from far away
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.puff, color: 0xffe066, transparent: true, depthWrite: false }));
      g.scale.setScalar(0.25);
      g.userData.glint = i;
      drop.add(g);
    }
    this.root.add(drop);
    drop.visible = !this.hasArt('ambar');
    this.things.push({
      object: tree,
      position: new THREE.Vector3(tx + 0.8, 0, tz),
      radius: 2.4,
      interact: () => {
        if (this.hasArt('ambar')) return;
        this.burst(new THREE.Vector3(tx + 0.9, 1.2, tz), 8, 0xffe066, 2, 0.4);
        this.award('ambar', drop);
      },
    });
    return drop;
  }

  // ------------------------------------------------------------------ triceratops
  private buildTrike(obstacles: Obstacle[]): void {
    this.root.add(this.tri.root);
    this.placeTrike();
    obstacles.push(this.triBox);
    this.babyTri.root.scale.setScalar(0.5);
    this.babyTri.root.position.set(MEADOW.x, 0, MEADOW.z);
    this.babyTri.root.rotation.y = 0.8;
    this.root.add(this.babyTri.root);
    obstacles.push({ minX: MEADOW.x - 1.1, maxX: MEADOW.x + 1.1, minZ: MEADOW.z - 1.1, maxZ: MEADOW.z + 1.1, height: 1.2 });
    addNoSpawnZone({ minX: MEADOW.x - MEADOW.r - 3, maxX: MEADOW.x + MEADOW.r + 3, minZ: MEADOW.z - MEADOW.r - 3, maxZ: MEADOW.z + MEADOW.r + 3 });
    this.things.push({
      object: this.tri.root,
      position: this.tri.root.position, // live: follows it round the meadow
      radius: 4,
      requiresClick: true,
      seat: this.ride,
      interact: () => {
        if (this.ride.active) return false;
        if (!this.triFed && this.ctx.carried() === 'dino-fruta') this.feedTrike();
        if (!this.triFed) {
          this.shake = 1;
          tone(160, 0, 0.25, 'sawtooth', 0.05);
          this.tell(['O tricerátopo tem fome.', 'Traz-lhe uma fruta do arbusto, do outro lado do vale, e ele deixa-te subir!']);
          return false;
        }
        this.triFed = false;
        feel('play');
        return true;
      },
    });
  }
  private placeTrike(): void {
    const a = this.triAngle;
    const p = this.tri.root.position;
    p.set(MEADOW.x + Math.cos(a) * MEADOW.r, 0, MEADOW.z + Math.sin(a) * MEADOW.r);
    this.tri.root.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a)); // facing along the ring (anticlockwise)
    const h = 2.1;
    this.triBox.minX = p.x - h;
    this.triBox.maxX = p.x + h;
    this.triBox.minZ = p.z - h;
    this.triBox.maxZ = p.z + h;
  }
  rideStart(): void {
    tone(120, 0, 0.4, 'sawtooth', 0.05); // a low happy grunt
    tone(150, 0.25, 0.4, 'sawtooth', 0.04);
    this.once('dino:rode', ['Segura-te bem!', 'O tricerátopo tem três cornos!']);
  }
  rideEnd(): void {
    this.tell(['Que passeio tão bom!']);
  }
  saddle(): { pos: THREE.Vector3; heading: number; tilt: number } {
    const p = this.tri.root.position;
    const bob = Math.abs(Math.sin(this.t * 4.5)) * 0.08;
    return { pos: new THREE.Vector3(p.x, 3.0 + bob, p.z), heading: this.tri.root.rotation.y + Math.PI, tilt: 0 };
  }
  offPoint(): THREE.Vector3 {
    // beside it, on the outside of the ring
    const a = this.triAngle;
    return new THREE.Vector3(MEADOW.x + Math.cos(a) * (MEADOW.r + 3.2), 0, MEADOW.z + Math.sin(a) * (MEADOW.r + 3.2));
  }

  // ------------------------------------------------------------------ fruit bush
  private buildBush(obstacles: Obstacle[]): void {
    const leaf = mat(0x2f9e44);
    const r = rng(3);
    for (let i = 0; i < 6; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.8 + r() * 0.3, 8, 6), leaf);
      b.position.set((r() - 0.5) * 1.4, 0.7 + r() * 0.5, (r() - 0.5) * 1.4);
      b.castShadow = true;
      this.bush.add(b);
    }
    const fm = mat(0xff6b4a, { roughness: 0.5 });
    for (let i = 0; i < 12; i++) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), fm);
      const a = r() * Math.PI * 2;
      f.position.set(Math.cos(a) * 1.05, 0.6 + r() * 1.0, Math.sin(a) * 1.05);
      this.bush.add(f);
    }
    this.bush.position.set(FRUIT_BUSH.x, 0, FRUIT_BUSH.z);
    this.root.add(this.bush);
    obstacles.push({ minX: FRUIT_BUSH.x - 1.2, maxX: FRUIT_BUSH.x + 1.2, minZ: FRUIT_BUSH.z - 1.2, maxZ: FRUIT_BUSH.z + 1.2, height: 1.8 });
    this.things.push({
      object: this.bush,
      position: new THREE.Vector3(FRUIT_BUSH.x, 0, FRUIT_BUSH.z),
      radius: 2.6,
      requiresClick: true,
      interact: () => {
        this.bushShake = 1;
        if (this.ctx.carried() === 'dino-fruta') return false; // one at a time
        this.ctx.give('dino-fruta');
        tone(880, 0, 0.08, 'triangle', 0.05);
        if (!this.flag('dino:fruit')) {
          this.ctx.setFlag('dino:fruit', 1);
          this.tell(['Uma fruta!', 'Leva-a ao tricerátopo. Ele deixa-te subir para as costas dele!']);
        }
        return false; // nothing paid, no seat
      },
    });
  }

  /** Walking up to a dinosaur with a fruit in her hand: it eats it. */
  private feedNearby(): void {
    if (this.ctx.carried() !== 'dino-fruta') return;
    const p = this.ctx.player;
    const head = new THREE.Vector3();
    const cands: { at: THREE.Vector3; r: number; name: string; head: () => THREE.Vector3; key: string }[] = [
      { at: this.tri.root.position, r: 3.8, name: 'O tricerátopo', head: () => this.tri.head.getWorldPosition(head), key: 'tri' },
      { at: this.babyTri.root.position, r: 2.4, name: 'O bebé tricerátopo', head: () => this.babyTri.head.getWorldPosition(head), key: 'babytri' },
      ...this.world.brachios.map((b) => ({ at: b.root.position, r: 5.5, name: 'O braquiossauro', head: () => b.head.getWorldPosition(head), key: 'brachio' })),
      ...this.babies.map((b) => ({ at: b.root.position, r: 1.8, name: 'O bebé dinossauro', head: () => b.head.getWorldPosition(head), key: 'baby' })),
    ];
    // (not Pipo: he follows her everywhere and ate every fruit before it reached the triceratops — 2026-12-09)
    for (const c of cands) {
      if (Math.hypot(p.x - c.at.x, p.z - c.at.z) > c.r) continue;
      this.ctx.setCarried(null); // eaten
      munch();
      this.hearts(c.head().clone().add(new THREE.Vector3(0, 0.5, 0)));
      feel('kind');
      if (c.key === 'tri') {
        this.triFed = true;
        this.shake = -1; // a happy nod
        this.tell(['Nham! O tricerátopo adorou a fruta!', 'Agora toca nele para subires!']);
        return;
      }
      this.tell([`Nham! ${c.name} adorou a fruta!`]);
      return;
    }
  }
  /** Tapping the triceratops with a fruit in her hand: it eats it and lets her climb up. */
  private feedTrike(): void {
    this.ctx.setCarried(null);
    munch();
    this.hearts(this.tri.head.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.5, 0)));
    feel('kind');
    this.triFed = true;
    this.shake = -1;
  }
  /** Pipo's position (dinoguide.ts), so he can be fed too. */
  guidePos: THREE.Vector3 | null = null;

  // ------------------------------------------------------------------ geyser
  private buildGeyser(obstacles: Obstacle[]): void {
    const stone = mat(0x8f8a80);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.35, 0), stone);
      rk.position.set(GEYSER.x + Math.cos(a) * 0.9, 0.15, GEYSER.z + Math.sin(a) * 0.9);
      this.root.add(rk);
    }
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.6, 16), mat(0x6fc3df, { roughness: 0.1 }));
    hole.rotation.x = -Math.PI / 2;
    hole.position.set(GEYSER.x, 0.03, GEYSER.z);
    this.root.add(hole);
    obstacles.push({ minX: GEYSER.x - 1.1, maxX: GEYSER.x + 1.1, minZ: GEYSER.z - 1.1, maxZ: GEYSER.z + 1.1, height: 0.4 });
    addNoSpawnZone({ minX: GEYSER.x - 2, maxX: GEYSER.x + 2, minZ: GEYSER.z - 2, maxZ: GEYSER.z + 2 });
    for (let i = 0; i < 40; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.puff, color: 0xe7f5ff, transparent: true, depthWrite: false, opacity: 0 }));
      this.root.add(s);
      this.geyserDrops.push({ s, v: new THREE.Vector3(), life: 1, max: 1, grow: 1 });
    }
    this.things.push({
      object: hole,
      position: new THREE.Vector3(GEYSER.x, 0, GEYSER.z),
      radius: 2.4,
      interact: () => this.erupt(),
    });
    this.geyserIdle = 10;
  }
  private erupt(): void {
    if (this.geyserT > 0 || this.geyserIdle < 3) return;
    this.geyserT = 4;
    this.geyserIdle = 0;
    noise(4, 600, 0.22);
    if (this.near(GEYSER.x, GEYSER.z, 14)) this.once('dino:geyser', ['Um géiser!', 'A água quente sai da terra e salta muito alto!']);
  }

  // ------------------------------------------------------------------ the sleeping tyrannosaurus + its tooth
  private buildRex(obstacles: Obstacle[]): Sleeper {
    const r = this.rexRig;
    r.root.position.set(REX.x, 0, REX.z);
    r.root.scale.setScalar(1.5); // huge: about twice her height even lying down
    this.root.add(r.root); // faces +Z: from the valley (east) she sees it side-on
    // body + head, and the tail curling towards +X
    obstacles.push(
      { minX: REX.x - 3.3, maxX: REX.x + 3.3, minZ: REX.z - 4.5, maxZ: REX.z + 7.6, height: 3.8 },
      { minX: REX.x - 1.5, maxX: REX.x + 4.2, minZ: REX.z - 14, maxZ: REX.z - 4.5, height: 2 },
    );
    addNoSpawnZone({ minX: REX.x - 6, maxX: REX_TOOTH.x + 6, minZ: REX.z - 15, maxZ: REX_TOOTH.z + 5 });
    const sleeper = new Sleeper({
      rig: { root: r.root, head: r.head, lids: r.lids, jaw: r.jaw, chest: r.chest },
      at: { x: (REX.x + REX_TOOTH.x) / 2, z: (REX.z + REX_TOOTH.z) / 2 },
      zone: 15,
      headDown: 0.28,
      headUp: -0.3,
      voice: 70,
      ctx: this.ctx,
      onWake: () => {
        this.rexWakeTalk++;
        const still = this.ctx.isBoy() ? 'quietinho' : 'quietinha';
        this.tell(
          this.rexWakeTalk === 1
            ? ['Ups! O tiranossauro acordou!', `Só podes andar quando ele ressona. Quando ele parar, fica ${still}!`]
            : this.rexWakeTalk % 2
              ? [`Acordou outra vez! Quando ele parar de ressonar, fica ${still}!`]
              : ['Acordou! Tenta outra vez!'],
        );
      },
    });
    if (this.hasArt('dente')) sleeper.deep = true;
    else {
      const t = new THREE.Group();
      const m = rexTooth(3);
      t.add(m);
      this.toothGlint = glints(0.55, 0.6);
      t.add(this.toothGlint);
      t.position.set(REX_TOOTH.x, 0, REX_TOOTH.z);
      this.root.add(t);
      this.tooth = t;
    }
    if (this.tooth) this.things.push({
      object: this.tooth,
      position: new THREE.Vector3(REX_TOOTH.x, 0, REX_TOOTH.z),
      radius: 1.8,
      interact: () => {
        const t = this.tooth;
        if (!t || this.hasArt('dente') || sleeper.phase === 'awake') return;
        this.tooth = null;
        this.toothGlint?.removeFromParent();
        this.toothGlint = null;
        sleeper.deep = true; // got it: it sleeps soundly now
        this.award('dente', t);
      },
    });
    return sleeper;
  }

  // ------------------------------------------------------------------ waterfall pool (drink)
  private buildFalls(): void {
    const marker = new THREE.Object3D();
    marker.position.set(FALLS.x, 0, FALLS.z);
    this.root.add(marker);
    this.things.push({
      object: marker,
      position: new THREE.Vector3(FALLS.x, 0, FALLS.z),
      radius: FALLS.r + 1.4,
      interact: () => {
        noise(0.6, 1500, 0.15);
        this.burst(new THREE.Vector3(FALLS.x + FALLS.r * 0.7, 0.2, FALLS.z), 8, 0xd0ebff, 1.6, 0.4);
        feel('drink');
        if (!this.flag('dino:falls')) {
          this.ctx.setFlag('dino:falls', 1);
          this.tell(['Uma cascata!', 'Que água tão fresquinha!']);
        }
      },
    });
  }

  // ------------------------------------------------------------------ Pipo's hints (dinoguide.ts asks)
  /** Something not done yet, as a short hint in Pipo's voice (null = all done). */
  hint(): string | null {
    if (this.ready()) return 'Já tens tudo! Vamos à máquina do tempo!';
    const still = this.ctx.isBoy() ? 'quietinho' : 'quietinha';
    const treasure: Record<ArtId, string> = {
      amonite: 'Um tesouro: no vale dos fósseis há uma pedra grande. O que estará lá dentro?',
      ambar: 'Um tesouro: segue as pegadas gigantes! Vão dar a uma árvore muito antiga.',
      dente: `Um tesouro: ao pé do tiranossauro a dormir há um dente! Só andas quando ele ressona. Quando ele parar, fica ${still}!`,
    };
    const missing = DINO_ARTEFACTS.filter((a) => !this.hasArt(a));
    // the treasures are what moves her on: most hints are about one of them
    if (missing.length && Math.random() < 0.7) return treasure[missing[Math.floor(Math.random() * missing.length)]];
    const opts: string[] = [];
    if (LOST_EGGS.some((_, i) => this.flag(`dino:egg:${i}`) === 0)) opts.push('Há ovos perdidos pelo vale. A mãe quer os ovos no ninho!');
    if (LOST_EGGS.some((_, i) => this.flag(`dino:egg:${i}`) === 1)) opts.push('Leva o ovo ao ninho!');
    if (!this.flag('dino:rode')) opts.push('O tricerátopo gosta de fruta. O arbusto da fruta fica do outro lado do vale!');
    if (this.mounds.some((m) => !m.dug)) opts.push('Há ossos escondidos na areia, no vale dos fósseis!');
    for (const a of missing) opts.push(treasure[a]);
    if (opts.length === 0) return null;
    return opts[Math.floor(Math.random() * opts.length)];
  }

  // ------------------------------------------------------------------ frame
  update(dt: number, paused: boolean): void {
    this.t += dt;
    this.born += dt;
    this.flushTell(paused);
    const p = this.ctx.player;
    const step = Math.hypot(p.x - this.last.x, p.z - this.last.z);
    this.moving = step > 0.02 && step < 3; // (not a teleport)
    this.last.copy(p);

    // first arrival
    if (this.born > 2.5 && !this.flag('dino:arrived')) this.once('dino:arrived', ['Há mais de sessenta e seis milhões de anos!', 'Ainda não havia pessoas. Só dinossauros!']);
    // what to do here (Telmo 2026-12-09: "não se percebe que tesouros são"): the machine needs 100 coins + 3 treasures
    if (this.born > 4 && !this.flag('dino:goal'))
      this.once('dino:goal', [
        'Para a máquina do tempo voltar a andar, precisa de cem moedas e de três tesouros desta época:',
        'um fóssil de amonite, um âmbar com um mosquito e um dente de tiranossauro.',
        'Lá em cima, ao pé das moedas, vês os tesouros que já tens.',
      ]);
    // the tyrannosaurus: the first time she comes near
    if (!this.hasArt('dente') && this.near(REX_TOOTH.x, REX_TOOTH.z, 24))
      this.once('dino:rex', ['Chiu! Um tiranossauro a dormir!', 'Ao pé dele há um dente. É um tesouro!', `Só podes andar quando ele ressona. Quando ele parar, fica ${this.ctx.isBoy() ? 'quietinho' : 'quietinha'}!`]);
    this.sleeper.update(dt, paused);
    if (this.tooth && this.toothGlint) {
      spinGlints(this.toothGlint, this.t);
      this.tooth.rotation.y += dt * 0.8;
      this.tooth.position.y = Math.abs(Math.sin(this.t * 2)) * 0.08;
    }

    // ferns rustle as she walks through them
    for (const f of this.ferns) {
      if (this.moving && Math.hypot(f.g.position.x - p.x, f.g.position.z - p.z) < 1.8 * f.g.scale.x) {
        if (f.amp < 0.3) noise(0.25, 2500, 0.05);
        f.amp = 1;
      }
      if (f.amp > 0) {
        f.amp = Math.max(0, f.amp - dt * 1.5);
        f.g.rotation.z = Math.sin(this.t * 18) * 0.12 * f.amp;
        f.g.rotation.x = Math.cos(this.t * 14) * 0.08 * f.amp;
      }
    }

    // nest: first time she comes near, its eggs hatch
    if (!this.flag('dino:hatched') && this.near(NEST.x, NEST.z, 7)) {
      this.ctx.setFlag('dino:hatched', 1);
      this.hatching = 0.01;
      this.tell(['Olha! Os ovos estão a partir-se!', 'São bebés dinossauros!']);
    }
    if (this.hatching > 0) {
      this.hatching += dt;
      this.nestEggs.forEach((e, i) => {
        if (!e.visible) return;
        e.rotation.z = Math.sin(this.hatching * 25 + i) * 0.25;
        if (this.hatching > 1.4 + i * 0.7) this.hatch(e, i);
      });
      if (this.nestEggs.every((e) => !e.visible)) this.hatching = 0;
    }
    for (const b of this.babies) {
      b.born = Math.min(1, b.born + dt * 2);
      b.root.scale.setScalar(0.42 * (0.4 + 0.6 * b.born));
      if (!paused) {
        b.hop += dt;
        b.a += dt * 0.25;
        b.root.position.set(NEST.x + Math.cos(b.a) * 2.3, Math.abs(Math.sin(b.hop * 5)) * 0.12, NEST.z + Math.sin(b.a) * 2.3);
        b.root.rotation.y = Math.atan2(-Math.sin(b.a), Math.cos(b.a));
        b.tail.rotation.y = Math.sin(b.hop * 8) * 0.4;
        b.head.rotation.x = Math.sin(b.hop * 3) * 0.15;
      }
    }
    if (this.rockGlint) spinGlints(this.rockGlint, this.t);
    // lost eggs wobble a little
    this.lost.forEach((e, i) => {
      if (e) e.rotation.z = 0.3 + Math.sin(this.t * 2 + i) * 0.08;
    });

    // fossils: the first time she comes into the valley
    if (this.near(FOSSILS.x, FOSSILS.z, FOSSILS.r + 2)) this.once('dino:fossils', ['O vale dos fósseis!', 'Procura ossos escondidos na areia!']);
    for (const m of this.mounds) {
      if (m.dug && m.up < 1) {
        m.up = Math.min(1, m.up + dt * 0.8);
        const u = m.up;
        m.bone.position.set(0.25 + u * 0.65, 0.3 + Math.sin(u * Math.PI) * 1.4, u * 0.4);
        m.bone.rotation.y += dt * 8;
        (m.g.children[0] as THREE.Mesh).scale.y = 0.45 - u * 0.33;
        if (u >= 1) this.restBone(m);
      }
    }
    if (this.rockOpen > 0 && this.rockOpen < 1) this.rockOpen = Math.min(1, this.rockOpen + dt * 1.2);
    this.rockHalves.forEach((h, i) => {
      const s = i === 0 ? -1 : 1;
      h.position.x = FOSSILS.x + s * this.rockOpen * 0.9;
      h.rotation.z = -s * this.rockOpen * 0.35; // the tops fall outwards, the inside shows
    });
    if (this.ammo.visible && this.ammo.parent === this.root && !this.flying.some((f) => f.g === this.ammo)) {
      this.ammo.position.y = 0.5 + Math.min(1, this.rockOpen) * 0.9;
      this.ammo.rotation.y += dt;
    }

    // footprints: the first one she steps near
    if (this.near(TRAIL[0].x, TRAIL[0].z, 7)) this.once('dino:trail', ['Pegadas gigantes!', 'Vamos ver onde vão dar?']);
    if (!this.hasArt('ambar') && this.slab.parent === this.root && !this.flying.some((f) => f.g === this.slab)) {
      for (const c of this.slab.children) {
        const i = c.userData.glint as number | undefined;
        if (i === undefined) continue;
        const a = this.t * 1.5 + (i * Math.PI) / 2;
        c.position.set(Math.cos(a) * 0.2, 0.17 + Math.sin(this.t * 3 + i) * 0.1, Math.sin(a) * 0.2); // (amber scale 2.2)
      }
      const end = TRAIL[TRAIL.length - 1];
      if (this.near(end.x, end.z, 9)) this.once('dino:amber', ['Olha! Na árvore há uma pedra cor de mel!', 'Tem um mosquito lá dentro!']);
    }

    // triceratops: grazes, or walks its lap with her on its back
    if (this.ride.active && !paused) {
      const d = (RIDE_SPEED / MEADOW.r) * dt;
      this.triAngle += d;
      this.ride.advance(d);
      this.placeTrike();
      this.tri.head.rotation.x = 0.15 + Math.sin(this.t * 4.5) * 0.06;
      this.tri.root.position.y = Math.abs(Math.sin(this.t * 4.5)) * 0.05;
    } else {
      this.tri.head.rotation.x = 0.35 + Math.max(0, Math.sin(this.t * 0.9)) * 0.35 + Math.sin(this.t * 7) * 0.04;
      this.tri.root.position.y = 0;
    }
    if (this.shake !== 0) {
      const s = this.shake;
      this.shake = Math.sign(s) * Math.max(0, Math.abs(s) - dt * 1.2);
      if (s > 0) this.tri.head.rotation.y = Math.sin(this.t * 18) * 0.35 * s; // "no"
      else this.tri.head.rotation.x = 0.2 + Math.sin(this.t * 12) * 0.3 * -s; // happy nod
    } else this.tri.head.rotation.y = 0;
    this.tri.tail.rotation.y = Math.sin(this.t * 1.3) * 0.25;
    this.babyTri.head.rotation.x = 0.2 + Math.max(0, Math.sin(this.t * 1.4 + 1)) * 0.4;
    this.babyTri.tail.rotation.y = Math.sin(this.t * 2.2) * 0.35;
    this.babyTri.root.position.y = Math.abs(Math.sin(this.t * 2.2)) * 0.05;

    // fruit bush shakes when used
    if (this.bushShake > 0) {
      this.bushShake = Math.max(0, this.bushShake - dt * 2);
      this.bush.rotation.z = Math.sin(this.t * 30) * 0.06 * this.bushShake;
    }
    if (!paused) this.feedNearby();

    // geyser: by itself every ~30 s, or when she comes close after a while
    this.geyserIdle += dt;
    if (!paused && this.geyserT <= 0 && (this.geyserIdle > 30 || (this.geyserIdle > 8 && this.near(GEYSER.x, GEYSER.z, 7)))) this.erupt();
    if (this.geyserT > 0) this.geyserT -= dt;
    for (const d of this.geyserDrops) {
      d.life += dt / d.max;
      if (d.life >= 1) {
        if (this.geyserT > 0.4) {
          d.life = 0;
          d.max = 0.9 + Math.random() * 0.5;
          d.s.position.set(GEYSER.x + (Math.random() - 0.5) * 0.4, 0.3, GEYSER.z + (Math.random() - 0.5) * 0.4);
          d.v.set((Math.random() - 0.5) * 1.6, 11 + Math.random() * 4, (Math.random() - 0.5) * 1.6);
        } else {
          d.s.material.opacity = 0;
          continue;
        }
      }
      d.v.y -= 14 * dt;
      d.s.position.addScaledVector(d.v, dt);
      d.s.scale.setScalar(0.6 + d.life * 1.4);
      d.s.material.opacity = 0.8 * (1 - d.life);
    }

    // pterosaur: circles above her, now and then swoops down past her with a squawk
    this.ptCenter.lerp(p, Math.min(1, dt * 0.6));
    this.ptNextDive -= dt;
    if (this.ptNextDive <= 0 && !paused) {
      this.ptDive = 1;
      this.ptNextDive = 22 + Math.random() * 15;
      tone(1300, 0, 0.15, 'sawtooth', 0.03);
      tone(1000, 0.16, 0.2, 'sawtooth', 0.025);
    }
    this.ptDive = Math.max(0, this.ptDive - dt * 0.25);
    const pa = this.t * 0.35;
    const R = 9 - Math.sin(this.ptDive * Math.PI) * 4;
    this.pt.root.position.set(this.ptCenter.x + Math.cos(pa) * R, 11 - Math.sin(this.ptDive * Math.PI) * 7 + Math.sin(this.t * 0.8) * 0.8, this.ptCenter.z + Math.sin(pa) * R);
    this.pt.root.rotation.set(0, -pa, 0.35);
    const flap = Math.sin(this.t * 4) * 0.4;
    this.pt.wings[0].rotation.z = -flap;
    this.pt.wings[1].rotation.z = flap;

    this.machine.update(dt, paused);

    this.snack.update(dt);

    // artefacts flying into her hands
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const f = this.flying[i];
      f.t += dt / 1.1;
      const to = p.clone().setY(p.y + 1.3);
      const u = Math.min(1, f.t);
      f.g.position.lerpVectors(f.from, to, u);
      f.g.position.y += Math.sin(u * Math.PI) * 2;
      f.g.rotation.y += dt * 8;
      f.g.scale.setScalar(Math.max(0.2, 1 - u * 0.6));
      if (u >= 1) {
        this.flying.splice(i, 1);
        f.done();
      }
    }

    // particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const q = this.particles[i];
      q.life += dt;
      q.v.y -= (q.grow > 1 ? 4 : -0.5) * dt;
      q.s.position.addScaledVector(q.v, dt);
      q.s.scale.multiplyScalar(1 + (q.grow - 1) * dt * 0.8);
      q.s.material.opacity = Math.max(0, 1 - q.life / q.max);
      if (q.life >= q.max) {
        q.s.removeFromParent();
        q.s.material.dispose();
        this.particles.splice(i, 1);
      }
    }
  }

  /** The age's three treasures for the top-left counter (ui.ts): found or not yet. */
  treasureList(): { icon: string; have: boolean }[] {
    return DINO_ARTEFACTS.map((a) => ({ icon: ART_ICON[a], have: this.hasArt(a) }));
  }

  debug(): Record<string, unknown> {
    return {
      snack: this.snack.debug(),
      arts: DINO_ARTEFACTS.filter((a) => this.hasArt(a)),
      rex: this.sleeper.debug(),
      eggs: LOST_EGGS.map((_, i) => this.flag(`dino:egg:${i}`)),
      fossils: this.mounds.map((m) => m.dug),
      babies: this.babies.length,
      riding: this.ride.active,
      tri: [+this.tri.root.position.x.toFixed(1), +this.tri.root.position.z.toFixed(1)],
      ready: this.ready(),
      geyser: +this.geyserT.toFixed(1),
    };
  }

  dispose(): void {
    this.machine.dispose();
    this.snack.dispose();
    this.sleeper.dispose();
    this.root.removeFromParent();
    this.puff.dispose();
    this.heart.dispose();
  }
}
