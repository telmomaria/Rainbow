import * as THREE from 'three';
import { tone } from './audio';
import { feel } from './bus';
import { mat } from './dino-models';
import type { GameCtx } from './gamectx';
import { addNoSpawnZone, inPlayArea, isFree } from './spawn';
import { SPAWN, type Interactable, type Obstacle } from './world';

/**
 * The free food of the Season 2 ages (Telmo 2026-12-13: "energia: fruta no mercado, peixe, ou carne a grelhar… o que
 * houver em cada nível"). The time machine is hidden far away now, so its snack is no longer at hand: every age has one
 * spot near where she arrives, on the way to its market / food stall, where she eats for free.
 *  - Touch it (walk into it / tap it / Enter beside it) when she is tired = she eats: munch sounds, a bit of the food
 *    disappears (and grows back), the fire flares and sizzles or the tea steams, energy full (`feel('capsule')`, as
 *    the machine's snack), the narrator says what she ate. Cool-down 20 s.
 *  - Energy already full: "Ainda não tenho fome!" (at most every 8 s), nothing else.
 *  - No coins, no UI: the food in the world is the only sign.
 */

export type SnackKind = 'fruit-tree' | 'spit' | 'dates' | 'fish-fire' | 'olives' | 'bread-grapes' | 'tea-buns' | 'mint-tea' | 'viking-fire' | 'apple-tree';

export interface EraSnackOpts {
  kind: SnackKind;
  /** Where the age's food is (market, stall, camp…): the spot is put ~7.5 m from SPAWN in that direction. */
  toward: { x: number; z: number };
  energyFull: () => boolean;
  /** The age's narrator queue (waits for silence). */
  tell: (lines: string[]) => void;
  /** Spoken when she eats. */
  ate: string[];
  heightAt?: (x: number, z: number) => number;
  /** Distance from SPAWN (default 7.5 m). */
  dist?: number;
  /** Paths / roads [x0, x1, z0, z1] it must not stand on. */
  avoid?: readonly (readonly [number, number, number, number])[];
}

const COOL_S = 20;
const FULL_SAY_S = 8;

export class EraSnack {
  readonly things: Interactable[] = [];
  readonly group = new THREE.Group();
  readonly at = new THREE.Vector3();
  private t = 0;
  private eatAt = -99;
  private fullAt = -99;
  private lastTouch = -99;
  /** Food that is eaten (shrinks away) and grows back. */
  private readonly bites: THREE.Object3D[] = [];
  private readonly flames: THREE.Mesh[] = [];
  private readonly puffs: { s: THREE.Sprite; v: THREE.Vector3; life: number; max: number }[] = [];
  private readonly puffMat: THREE.SpriteMaterial;
  private puffEvery = 0;
  private puffT = 0;
  private flare = 0;
  private sway = 0;
  private swayer: THREE.Object3D | null = null;

  constructor(
    scene: THREE.Scene,
    obstacles: Obstacle[],
    private readonly ctx: GameCtx,
    private readonly o: EraSnackOpts,
  ) {
    const r = o.kind === 'fruit-tree' || o.kind === 'apple-tree' ? 1.0 : 0.9;
    const p = pickSpot(o.toward, o.dist ?? 7.5, r + 0.9, obstacles, o.heightAt, o.avoid ?? []);
    const y = o.heightAt?.(p.x, p.z) ?? 0;
    this.at.set(p.x, y, p.z);
    this.group.position.copy(this.at);
    // face SPAWN (where she comes from)
    this.group.rotation.y = Math.atan2(SPAWN.x - p.x, SPAWN.z - p.z);
    this.puffMat = new THREE.SpriteMaterial({ map: puffTexture(), transparent: true, depthWrite: false, opacity: 0.7 });
    this.build();
    scene.add(this.group);
    obstacles.push({ minX: p.x - r, maxX: p.x + r, minZ: p.z - r, maxZ: p.z + r, height: 1.2 });
    addNoSpawnZone({ minX: p.x - r - 1.5, maxX: p.x + r + 1.5, minZ: p.z - r - 1.5, maxZ: p.z + r + 1.5 });
    const pos = new THREE.Vector3(p.x, y, p.z);
    // walking into it eats; tapping it / Enter beside it too (the click twin: Enter only works on requiresClick things)
    this.things.push(
      { object: this.group, position: pos, radius: r + 0.9, interact: () => this.touch() },
      { object: this.group, position: pos, radius: r + 1.4, requiresClick: true, interact: () => this.touch() },
    );
  }

  // ------------------------------------------------------------------ models
  private build(): void {
    const g = this.group;
    const wood = mat(0x8a5a2b, { roughness: 0.9 });
    const add = (m: THREE.Object3D, x: number, y: number, z: number) => {
      m.position.set(x, y, z);
      g.add(m);
      return m;
    };
    const bite = (m: THREE.Object3D) => {
      this.bites.push(m);
      return m;
    };
    const table = (w: number, d: number, h: number, color = 0x9c6b3c) => {
      const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), mat(color, { roughness: 0.85 }));
      top.castShadow = true;
      add(top, 0, h, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.Mesh(new THREE.BoxGeometry(0.08, h, 0.08), wood), sx * (w / 2 - 0.08), h / 2, sz * (d / 2 - 0.08));
      return h + 0.04;
    };
    const basket = (x: number, y: number, z: number, rad = 0.26, color = 0xc9a26b) => {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad * 0.8, 0.16, 14, 1, true), mat(color, { side: THREE.DoubleSide, roughness: 1 }));
      add(b, x, y + 0.08, z);
      const bottom = new THREE.Mesh(new THREE.CircleGeometry(rad * 0.8, 14), mat(color));
      bottom.rotation.x = -Math.PI / 2;
      add(bottom, x, y + 0.01, z);
    };
    const pile = (x: number, y: number, z: number, n: number, rad: number, color: number, spread: number, scaleY = 1) => {
      const gr = new THREE.Group();
      const m = mat(color, { roughness: 0.45 });
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + i;
        const rr = i === 0 ? 0 : spread * (0.5 + 0.5 * ((i * 7) % 3) / 2);
        const s = new THREE.Mesh(new THREE.SphereGeometry(rad, 10, 8), m);
        s.scale.y = scaleY;
        s.position.set(Math.cos(a) * rr, rad + (i === 0 ? rad * 0.9 : 0), Math.sin(a) * rr);
        gr.add(s);
      }
      add(gr, x, y, z);
      return bite(gr);
    };
    const fire = (x: number, z: number) => {
      for (let i = 0; i < 4; i++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.9, 6), mat(0x5c3b1e));
        log.rotation.z = Math.PI / 2;
        log.rotation.y = (i / 4) * Math.PI;
        add(log, x, 0.07, z);
      }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.1, 6, 12), mat(0x868e96, { roughness: 1 }));
      ring.rotation.x = Math.PI / 2;
      add(ring, x, 0.06, z);
      [0xff922b, 0xffd43b].forEach((c, i) => {
        const f = new THREE.Mesh(new THREE.ConeGeometry(0.28 - i * 0.1, 0.7 - i * 0.25, 8), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.9 }));
        add(f, x, 0.4 - i * 0.08, z);
        this.flames.push(f);
      });
      this.puffEvery = 0.5;
    };
    const fish = (color = 0xadb5bd) => {
      const f = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), mat(color, { roughness: 0.6 }));
      body.scale.set(2.4, 1, 0.6);
      f.add(body);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.14, 4), mat(color));
      tail.rotation.z = Math.PI / 2;
      tail.position.x = -0.3;
      f.add(tail);
      return f;
    };
    const stick = (x: number, z: number, lean: number, item: THREE.Object3D) => {
      const s = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.2, 5), wood);
      pole.position.y = 0.6;
      s.add(pole);
      item.rotation.z = Math.PI / 2;
      item.position.y = 0.95;
      s.add(item);
      s.rotation.z = lean;
      add(s, x, 0, z);
      bite(item);
    };
    const bread = (x: number, y: number, z: number, color = 0xd9a05b) => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), mat(color, { roughness: 0.8 }));
      b.scale.set(1.3, 0.6, 1);
      add(b, x, y + 0.08, z);
      return bite(b);
    };
    const grapes = (x: number, y: number, z: number) => {
      const gr = new THREE.Group();
      const m = mat(0x7048e8, { roughness: 0.4 });
      for (let i = 0; i < 10; i++) {
        const row = Math.floor(i / 4);
        const s = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), m);
        s.position.set(((i % 4) - 1.5) * 0.07 * (1 - row * 0.25), 0.05 + (2 - row) * 0.07, ((i * 3) % 2) * 0.05);
        gr.add(s);
      }
      add(gr, x, y, z);
      return bite(gr);
    };
    const pot = (x: number, y: number, z: number, color: number, rad = 0.13, h = 0.2) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.8, rad, h, 14), mat(color, { roughness: 0.5 }));
      add(p, x, y + h / 2, z);
      const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.16, 6), mat(color));
      spout.rotation.z = -0.9;
      add(spout, x + rad + 0.04, y + h * 0.6, z);
      const lid = new THREE.Mesh(new THREE.SphereGeometry(rad * 0.8, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(color));
      add(lid, x, y + h, z);
    };
    const cup = (x: number, y: number, z: number, color: number, liquid: number) => {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.08, 10), mat(color, { roughness: 0.3 }));
      add(c, x, y + 0.04, z);
      const l = new THREE.Mesh(new THREE.CircleGeometry(0.045, 10), mat(liquid));
      l.rotation.x = -Math.PI / 2;
      add(l, x, y + 0.075, z);
      bite(l);
    };

    switch (this.o.kind) {
      case 'fruit-tree': {
        // a low ancient fruit tree (a cycad-like trunk with a round crown and big orange fruit)
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 2.2, 8), mat(0x7a5230, { roughness: 1 }));
        trunk.castShadow = true;
        add(trunk, 0, 1.1, 0);
        const crown = new THREE.Group();
        const leaves = mat(0x2f9e44, { roughness: 0.8 });
        for (const [x, y, z, s] of [[0, 2.6, 0, 1.1], [0.6, 2.3, 0.3, 0.75], [-0.55, 2.35, -0.25, 0.8], [0.1, 2.3, -0.6, 0.7], [-0.2, 2.25, 0.6, 0.7]]) {
          const l = new THREE.Mesh(new THREE.SphereGeometry(s, 12, 9), leaves);
          l.position.set(x, y, z);
          l.castShadow = true;
          crown.add(l);
        }
        g.add(crown);
        this.swayer = crown;
        const fm = mat(0xff8c42, { roughness: 0.45, emissive: 0x6b2a00, emissiveIntensity: 0.15 });
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const f = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), fm);
          f.position.set(Math.cos(a) * 1.3, 1.75 + (i % 2) * 0.3, Math.sin(a) * 1.3);
          crown.add(f);
          this.bites.push(f);
        }
        // a few fallen fruits at its foot
        for (const [x, z] of [[0.7, 0.55], [-0.6, 0.7], [0.15, 0.95]]) {
          const f = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), fm);
          add(f, x, 0.13, z);
        }
        break;
      }
      case 'spit': {
        // meat roasting on a spit over a campfire
        fire(0, 0);
        for (const sx of [-0.75, 0.75]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.0, 6), wood);
          add(post, sx, 0.5, 0);
          const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.25, 5), wood);
          fork.rotation.z = sx > 0 ? 0.5 : -0.5;
          add(fork, sx + (sx > 0 ? 0.05 : -0.05), 1.05, 0);
        }
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.7, 6), wood);
        bar.rotation.z = Math.PI / 2;
        add(bar, 0, 0.98, 0);
        const meat = new THREE.Group();
        const mm = mat(0x9c4a1a, { roughness: 0.6 });
        const a = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 9), mm);
        a.scale.set(1.6, 1, 1);
        meat.add(a);
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), mat(0xb3591f, { roughness: 0.6 }));
        b.position.set(0.32, 0.02, 0);
        meat.add(b);
        add(meat, -0.1, 0.98, 0);
        this.bites.push(meat);
        this.swayer = meat; // the spit turns
        break;
      }
      case 'dates': {
        // a low mud-brick bench with a basket of dates and flat bread, a water jar beside it
        const bench = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 0.8), mat(0xc9a26b, { roughness: 1 }));
        bench.castShadow = true;
        add(bench, 0, 0.25, 0);
        basket(-0.3, 0.5, 0);
        pile(-0.3, 0.52, 0, 9, 0.06, 0x7b3f1d, 0.14, 1.5);
        bread(0.3, 0.5, -0.1, 0xe0b878);
        bread(0.35, 0.5, 0.18, 0xd9a05b);
        const jar = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 10), mat(0xb5651d, { roughness: 0.9 }));
        jar.scale.y = 1.3;
        add(jar, 0.95, 0.32, 0.1);
        break;
      }
      case 'fish-fire': {
        // fish grilling on sticks round a little fire, a basket of figs and bread on a mat
        fire(0, 0);
        stick(-0.35, 0.3, 0.35, fish(0xc0a080));
        stick(0.35, 0.3, -0.35, fish(0xb09070));
        stick(0, -0.45, 0.0, fish(0xa89070));
        const matt = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6), mat(0xe9d8a6, { side: THREE.DoubleSide }));
        matt.rotation.x = -Math.PI / 2;
        add(matt, 0, 0.01, 1.0);
        basket(-0.2, 0, 1.0, 0.2);
        pile(-0.2, 0.02, 1.0, 6, 0.06, 0x6f2dbd, 0.1);
        bread(0.22, 0, 1.0, 0xd9a05b);
        break;
      }
      case 'olives': {
        // a marble table with olives, figs and bread, an amphora beside it
        const h = table(1.3, 0.75, 0.75, 0xf1f3f5);
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.12, 0.1, 14), mat(0xd9480f));
        add(bowl, -0.35, h + 0.05, 0);
        pile(-0.35, h + 0.05, 0, 9, 0.04, 0x5c940d, 0.11, 1.3);
        pile(0.1, h, 0.05, 5, 0.07, 0x6f2dbd, 0.09);
        bread(0.42, h, -0.08, 0xd9a05b);
        const amph = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), mat(0xd9480f, { roughness: 0.8 }));
        amph.scale.y = 1.6;
        add(amph, 0.95, 0.36, 0.1);
        break;
      }
      case 'bread-grapes': {
        // a wooden table with round loaves and bunches of grapes, a jug
        const h = table(1.4, 0.8, 0.78);
        bread(-0.4, h, 0.05, 0xc68642);
        bread(-0.05, h, -0.15, 0xd9a05b);
        grapes(0.3, h, 0.1);
        grapes(0.5, h, -0.15);
        const jug = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.3, 12), mat(0xb5651d));
        add(jug, -0.5, h + 0.15, -0.25);
        break;
      }
      case 'tea-buns': {
        // a low red table with a steaming bamboo basket of buns, a teapot and cups
        const h = table(1.2, 0.8, 0.5, 0xc92a2a);
        const steamer = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 16), mat(0xd4b483, { roughness: 1 }));
        add(steamer, -0.3, h + 0.07, 0);
        pile(-0.3, h + 0.12, 0, 5, 0.08, 0xfff8e7, 0.12, 0.8);
        pot(0.25, h, -0.1, 0x2b8a3e);
        cup(0.32, h, 0.2, 0xf8f9fa, 0x94a35a);
        cup(0.12, h, 0.25, 0xf8f9fa, 0x94a35a);
        this.puffEvery = 0.9; // steam
        break;
      }
      case 'mint-tea': {
        // a round brass tray on a low stand: a teapot, glasses of mint tea and a bowl of dates
        const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.45, 10), mat(0x8a5a2b));
        add(stand, 0, 0.22, 0);
        const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.04, 24), new THREE.MeshStandardMaterial({ color: 0xd4a017, metalness: 0.5, roughness: 0.35 }));
        tray.castShadow = true;
        add(tray, 0, 0.47, 0);
        const h = 0.49;
        pot(-0.2, h, -0.15, 0xced4da, 0.12, 0.22);
        cup(0.2, h, -0.2, 0xb2f2bb, 0x2b8a3e);
        cup(0.3, h, 0.05, 0xb2f2bb, 0x2b8a3e);
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.1, 0.08, 14), mat(0x1971c2));
        add(bowl, -0.05, h + 0.04, 0.25);
        pile(-0.05, h + 0.05, 0.25, 7, 0.045, 0x7b3f1d, 0.09, 1.5);
        // a little cushion to sit by it
        const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.15, 14), mat(0xc2255c));
        add(cushion, 0, 0.08, 0.95);
        this.puffEvery = 1.1;
        break;
      }
      case 'viking-fire': {
        // fish smoking on sticks round a fire, a flat stone with bread
        fire(0, 0);
        stick(-0.4, 0.25, 0.4, fish(0xc0a080));
        stick(0.4, 0.25, -0.4, fish(0xb08860));
        stick(0.0, -0.45, 0.05, fish(0xa07850));
        const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.45, 0.25, 9), mat(0x868e96, { roughness: 1 }));
        add(stone, 0.1, 0.12, 1.05);
        bread(0, 0.25, 1.0, 0x9c6b3c);
        bread(0.25, 0.25, 1.15, 0xa87642);
        break;
      }
      case 'apple-tree': {
        // an apple tree with red apples (Idade Média), and at its foot a basket of round loaves on a stool
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.9, 8), mat(0x6b4a2e, { roughness: 1 }));
        trunk.castShadow = true;
        add(trunk, 0, 0.95, 0);
        const crown = new THREE.Group();
        const leaves = mat(0x4c9a2a, { roughness: 0.85 });
        for (const [x, y, z, sc] of [[0, 2.45, 0, 1.15], [0.65, 2.15, 0.25, 0.8], [-0.6, 2.2, -0.2, 0.85], [0.15, 2.1, -0.65, 0.75], [-0.25, 2.05, 0.6, 0.75]]) {
          const l = new THREE.Mesh(new THREE.SphereGeometry(sc, 12, 9), leaves);
          l.position.set(x, y, z);
          l.castShadow = true;
          crown.add(l);
        }
        g.add(crown);
        this.swayer = crown;
        const am = mat(0xd62f2f, { roughness: 0.4, emissive: 0x5a0000, emissiveIntensity: 0.12 });
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * Math.PI * 2;
          const f = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), am);
          f.position.set(Math.cos(a) * 1.25, 1.6 + (i % 3) * 0.25, Math.sin(a) * 1.25);
          crown.add(f);
          this.bites.push(f);
        }
        for (const [x, z] of [[0.75, 0.5], [-0.55, 0.75]]) {
          const f = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), am);
          add(f, x, 0.12, z);
        }
        const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.4, 10), mat(0x8a5a2b, { roughness: 0.9 }));
        add(stool, 0.2, 0.2, 1.15);
        basket(0.2, 0.4, 1.15, 0.3);
        bread(0.12, 0.5, 1.1, 0xb07a3c);
        bread(0.3, 0.5, 1.22, 0xa06a30);
        break;
      }
    }
  }

  // ------------------------------------------------------------------ eating
  private touch(): void {
    if (this.t < 1 || this.t - this.lastTouch < 1.5) return; // (tap = walk in + click twin: one go)
    this.lastTouch = this.t;
    if (this.o.energyFull()) {
      this.wiggle();
      if (this.t - this.fullAt < FULL_SAY_S) return;
      this.fullAt = this.t;
      this.ctx.say(['Ainda não tenho fome!']);
      return;
    }
    if (this.t - this.eatAt < COOL_S) {
      this.wiggle();
      return;
    }
    this.eatAt = this.t;
    // munch, munch, munch… yum
    for (let i = 0; i < 4; i++) {
      tone(820 + (i % 2) * 140, i * 0.16, 0.07, 'square', 0.03);
      tone(180, i * 0.16, 0.05, 'triangle', 0.05);
    }
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.75 + i * 0.08, 0.15, 'triangle', 0.05));
    if (this.flames.length) {
      // sizzle
      for (let i = 0; i < 6; i++) tone(2400 + Math.random() * 1600, i * 0.05, 0.04, 'sawtooth', 0.012);
      this.flare = 1.5;
    }
    for (let i = 0; i < 6; i++) this.puff(0.8 + Math.random() * 0.4);
    // some of the food goes (it grows back during the cool-down)
    for (const b of this.bites) b.scale.setScalar(0.001);
    this.wiggle();
    feel('capsule');
    this.o.tell(this.o.ate);
  }

  private wiggle(): void {
    this.sway = 1;
  }

  private puff(y = 0.9): void {
    const s = new THREE.Sprite(this.puffMat.clone());
    s.position.set((Math.random() - 0.5) * 0.4, y, (Math.random() - 0.5) * 0.4);
    s.scale.setScalar(0.3);
    this.group.add(s);
    this.puffs.push({ s, v: new THREE.Vector3((Math.random() - 0.5) * 0.2, 0.5 + Math.random() * 0.3, (Math.random() - 0.5) * 0.2), life: 0, max: 1.8 + Math.random() });
  }

  update(dt: number): void {
    this.t += dt;
    // food grows back over the cool-down
    const k = Math.min(1, Math.max(0.001, (this.t - this.eatAt - 2) / (COOL_S - 2)));
    for (const b of this.bites) b.scale.setScalar(k);
    // fire flicker (brighter for a moment when she eats: the meat sizzles)
    this.flare = Math.max(0, this.flare - dt);
    this.flames.forEach((f, i) => {
      const s = 1 + 0.15 * Math.sin(this.t * 13 + i * 2) + 0.1 * Math.sin(this.t * 7.3 + i) + this.flare * 0.4;
      f.scale.set(1, s, 1);
    });
    if (this.puffEvery > 0 && this.ctx.player.distanceTo(this.at) < 60) {
      this.puffT += dt;
      if (this.puffT > this.puffEvery) {
        this.puffT = 0;
        this.puff(this.flames.length ? 0.8 : 0.65);
      }
    }
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i];
      p.life += dt;
      p.s.position.addScaledVector(p.v, dt);
      p.s.scale.setScalar(0.3 + p.life * 0.35);
      (p.s.material as THREE.SpriteMaterial).opacity = 0.55 * (1 - p.life / p.max);
      if (p.life >= p.max) {
        p.s.removeFromParent();
        (p.s.material as THREE.SpriteMaterial).dispose();
        this.puffs.splice(i, 1);
      }
    }
    // a little shake when touched; the spit turns slowly
    this.sway = Math.max(0, this.sway - dt * 1.5);
    if (this.swayer) {
      if (this.o.kind === 'spit') this.swayer.rotation.x += dt * 0.8;
      else this.swayer.rotation.z = Math.sin(this.t * 18) * 0.06 * this.sway;
    }
  }

  debug(): { x: number; z: number; cool: number } {
    return { x: +this.at.x.toFixed(1), z: +this.at.z.toFixed(1), cool: +Math.max(0, COOL_S - (this.t - this.eatAt)).toFixed(1) };
  }

  dispose(): void {
    this.group.removeFromParent();
    this.group.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    this.puffMat.dispose();
  }
}

/** A free spot ~dist m from SPAWN towards `toward`, flat and in the play area (searching outwards if taken). */
function pickSpot(
  toward: { x: number; z: number },
  dist: number,
  r: number,
  obstacles: Obstacle[],
  heightAt: ((x: number, z: number) => number) | undefined,
  avoid: readonly (readonly [number, number, number, number])[],
): { x: number; z: number } {
  const offPaths = (x: number, z: number) => avoid.every(([x0, x1, z0, z1]) => x < x0 - r || x > x1 + r || z < z0 - r || z > z1 + r);
  const a0 = Math.atan2(toward.z - SPAWN.z, toward.x - SPAWN.x);
  const flat = (x: number, z: number) => {
    if (!heightAt) return true;
    const h = heightAt(x, z);
    return h > -0.05 && [[r, 0], [-r, 0], [0, r], [0, -r]].every(([dx, dz]) => Math.abs(heightAt(x + dx, z + dz) - h) < 0.15);
  };
  for (let d = dist; d < dist + 14; d += 1.5) {
    for (let i = 0; i < 13; i++) {
      const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.22;
      const x = SPAWN.x + Math.cos(a) * d;
      const z = SPAWN.z + Math.sin(a) * d;
      if (inPlayArea(x, z, 2) && isFree(x, z, r + 0.6, obstacles) && flat(x, z) && offPaths(x, z)) return { x, z };
    }
  }
  return { x: SPAWN.x + Math.cos(a0) * dist, z: SPAWN.z + Math.sin(a0) * dist };
}

let puffTex: THREE.CanvasTexture | null = null;
function puffTexture(): THREE.CanvasTexture {
  if (puffTex) return puffTex;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,0.9)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  puffTex = new THREE.CanvasTexture(cv);
  return puffTex;
}
