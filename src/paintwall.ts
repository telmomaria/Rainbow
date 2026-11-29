import * as THREE from 'three';
import { tone } from './audio';
import type { GameCtx } from './gamectx';
import { clearCityLamps, onReservedGround, parkSite, reserveGround, siteBox, siteGroup, siteToWorld, type Site } from './places';
import { box, cyl, mat } from './venue';
import { onRoad, type Interactable, type Obstacle, type World } from './world';

/**
 * Parede para pintar (Telmo, 2026-11-28: "devo poder pintar numa parede (baldes com 3 ou 4 cores)").
 *
 * One per city (not the Moon): a free-standing white mural wall on a low base, with a striped awning, out in open
 * grass (parkSite: ≥ 7 m from the roads, never at the start point). Everything is discovered by touch, no UI:
 *  - 4 paint buckets on the ground in front (red, yellow, blue, green), each with a brush in it. Tap one (or Enter
 *    beside it) = she takes that brush, dipped in that colour (plop). Another bucket = swap; the same bucket again
 *    = the brush goes back. Walking away (> 10 m), driving or taking something else in her hand puts it back too.
 *  - With a brush: pressing / dragging on the wall paints soft round strokes (the camera does NOT turn then — input.ts
 *    `grab`); a single tap = a dot. From further away she walks up to the wall while painting. Keyboard: Enter / Space
 *    in front of the wall = a splash where she stands. She faces the wall and her arm moves while painting.
 *  - A little tap on the left post with a water bucket and a sponge: touching it = the sponge wipes the wall clean.
 * The mural is kept per city in localStorage (`rainbow:paint:<city>`, a half-size PNG). The save flag `paint:<city>`
 * holds the drawing's id, so "Novo jogo" (which clears the flags) starts with a clean wall again.
 * Site frame (places.ts): x across, +Z = the open field (the side she paints from), the plot is z ∈ [−D, 0].
 */

const HW = 6;
const D = 9;
const WZ = -7; // wall centre line (local z)
const WW = 7; // painted area width (m)
const WH = 2.4; // painted area height (m)
const WB = 0.35; // bottom of the painted area (top of the base)
const FACE_Z = WZ + 0.1; // front face of the wall
const STAND_Z = WZ + 1.05; // where she stands to paint
const CW = 1024; // canvas
const CH = 352;
const BASE = '#f6f3ea';
const BASE_RGB = [0xf6, 0xf3, 0xea];
const BRUSH_R = 16; // px
const BACK_FAR = 10; // the brush goes back to its bucket beyond this (m from the wall)
const QA = new URLSearchParams(location.search).has('debug');
const ROOT_HAND = new THREE.Vector3(0.42, 1.0, -0.32); // characters without arms (unicorn): main.ts holdItem spot

const COLORS = [
  { name: 'vermelho', hex: 0xe8302a, css: '#e8302a' },
  { name: 'amarelo', hex: 0xffcc1a, css: '#ffcc1a' },
  { name: 'azul', hex: 0x2f6fe8, css: '#2f6fe8' },
  { name: 'verde', hex: 0x2fb84a, css: '#2fb84a' },
] as const;
const BUCKET_X = [-2.25, -0.75, 0.75, 2.25];
const BUCKET_Z = WZ + 3.4;

/** What the wall needs from her (main.ts passes the Character + a walk-to). */
export interface PaintWallHost {
  root: THREE.Object3D;
  heading: number;
  /** Her right arm (shoulder pivot), null for characters without arms. */
  readonly armR: THREE.Object3D | null;
  /** Walk her to a world point (click-to-walk target). */
  walkTo(p: THREE.Vector3): void;
}

/** A paint brush: grip at the origin, bristles down along −Y (continues the arm). */
function brushMesh(color: number): THREE.Group {
  const g = new THREE.Group();
  cyl(g, mat(0xb07a45), 0.022, 0.3, 0, -0.15, 0);
  cyl(g, mat(0xc9ccd2), 0.03, 0.07, 0, -0.33, 0);
  const tip = cyl(g, mat(color), 0.034, 0.1, 0, -0.41, 0);
  tip.scale.set(0.045, 0.1, 0.022); // flat brush
  return g;
}

export class PaintWall {
  readonly things: Interactable[] = [];
  /** No-spawn / keep-out rectangle (world). */
  readonly zone: Obstacle;
  private g: THREE.Group;
  private canvas = document.createElement('canvas');
  private c2d: CanvasRenderingContext2D;
  private tex: THREE.CanvasTexture;
  private surface: THREE.Mesh;
  private ray = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private bucketBrushes: THREE.Group[] = [];
  private bucketObjs: THREE.Group[] = [];
  private held: { i: number; brush: THREE.Group } | null = null;
  private stroking = false;
  private last: { x: number; y: number } | null = null;
  private dirty = false;
  private painted = 0;
  private saveTimer = 0;
  private paintT = 0; // seconds of "painting pose" left
  private faceOnArrival = false;
  private posedArm: THREE.Object3D | null = null;
  private time = 0;
  private swishAt = 0;
  private wash: { t: number; sponge: THREE.Mesh } | null = null;
  private spongeHome: THREE.Vector3;
  private sponge: THREE.Mesh;
  private stats = { strokes: 0, splashes: 0, washes: 0, picks: 0 };
  private onKey = (e: KeyboardEvent): void => this.key(e);
  private pending = false;
  /** Leaving / reloading the page: keep a stroke still waiting to be saved. */
  private onHide = (): void => {
    if (this.pending) this.saveNow();
  };
  private onQa?: (e: Event) => void;
  private readonly cityName: string;

  private constructor(
    scene: THREE.Scene,
    private readonly site: Site,
    obstacles: Obstacle[],
    private readonly ctx: GameCtx,
    private readonly host: PaintWallHost,
    private readonly camera: THREE.Camera,
  ) {
    this.cityName = ctx.city();
    this.g = siteGroup(scene, site);
    this.zone = siteBox(site, -HW, HW, -D, 0);
    this.canvas.width = CW;
    this.canvas.height = CH;
    this.c2d = this.canvas.getContext('2d', { willReadFrequently: true })!;
    this.c2d.fillStyle = BASE;
    this.c2d.fillRect(0, 0, CW, CH);
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;

    // --- the wall: low base, white panel, two posts, a striped awning
    const g = this.g;
    box(g, mat(0x9a8f82), WW + 0.6, WB, 0.7, 0, WB / 2, WZ);
    box(g, mat(0xe9e6df), WW, WH, 0.2, 0, WB + WH / 2, WZ);
    for (const sx of [-1, 1]) box(g, mat(0x5b7fa6), 0.26, WB + WH + 0.35, 0.32, sx * (WW / 2 + 0.13), (WB + WH + 0.35) / 2, WZ);
    const awning = new THREE.Group();
    awning.position.set(0, WB + WH + 0.32, WZ + 0.3);
    awning.rotation.x = 0.22;
    g.add(awning);
    const stripes = 10;
    for (let i = 0; i < stripes; i++) {
      const w = (WW + 0.9) / stripes;
      box(awning, mat(i % 2 ? 0xffffff : 0xe8564a), w, 0.06, 1.0, -(WW + 0.9) / 2 + w * (i + 0.5), 0, 0);
    }
    this.surface = new THREE.Mesh(new THREE.PlaneGeometry(WW, WH), new THREE.MeshStandardMaterial({ map: this.tex, roughness: 0.92, emissive: 0xffffff, emissiveMap: this.tex, emissiveIntensity: 0.3 }));
    this.surface.position.set(0, WB + WH / 2, FACE_Z + 0.005);
    this.surface.receiveShadow = true;
    g.add(this.surface);
    obstacles.push(siteBox(site, -WW / 2 - 0.35, WW / 2 + 0.35, WZ - 0.4, WZ + 0.4));

    // --- the 4 paint buckets, each with its brush
    COLORS.forEach((c, i) => {
      const b = new THREE.Group();
      b.position.set(BUCKET_X[i], 0, BUCKET_Z);
      cyl(b, mat(0xd8dde3), 0.2, 0.36, 0, 0.18, 0);
      cyl(b, mat(c.hex), 0.185, 0.02, 0, 0.365, 0); // the paint, up to the rim
      cyl(b, mat(c.hex), 0.203, 0.1, 0, 0.1, 0); // a coloured band (which colour it is, seen from afar)
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.012, 6, 16, Math.PI), mat(0x8a9098));
      handle.position.y = 0.36;
      b.add(handle);
      const br = brushMesh(c.hex);
      br.position.set(0.06, 0.78, 0.02);
      br.rotation.z = -0.25;
      b.add(br);
      g.add(b);
      this.bucketBrushes.push(br);
      this.bucketObjs.push(b);
      this.things.push({
        object: b,
        position: siteToWorld(site, BUCKET_X[i], BUCKET_Z + 0.7),
        radius: 0.95,
        requiresClick: true,
        interact: () => {
          this.pick(i);
        },
      });
    });

    // --- a little tap on the left post, a water bucket and a sponge: touching it washes the wall
    const tapX = -WW / 2 - 0.13;
    const tapG = new THREE.Group();
    g.add(tapG);
    const pipe = box(tapG, mat(0xb8bec6), 0.06, 0.06, 0.3, tapX, 1.0, WZ + 0.3);
    pipe.castShadow = false;
    box(tapG, mat(0xb8bec6), 0.06, 0.16, 0.06, tapX, 0.92, WZ + 0.44);
    box(tapG, mat(0x2f6fe8), 0.16, 0.04, 0.04, tapX, 1.06, WZ + 0.36);
    const wb = new THREE.Group();
    wb.position.set(tapX, 0, WZ + 0.75);
    cyl(wb, mat(0x4a90c8), 0.24, 0.42, 0, 0.21, 0);
    cyl(wb, mat(0x9fd8ff, 0.15), 0.22, 0.02, 0, 0.38, 0);
    tapG.add(wb);
    this.sponge = box(tapG, mat(0xffd84a), 0.24, 0.1, 0.16, tapX + 0.12, 0.47, WZ + 0.75);
    this.spongeHome = this.sponge.position.clone();
    this.things.push({
      object: tapG,
      position: siteToWorld(site, tapX - 0.2, WZ + 1.6),
      radius: 1.0,
      requiresClick: true,
      interact: () => {
        this.startWash();
      },
    });

    this.load();
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('pagehide', this.onHide);
    if (QA) {
      this.onQa = (e) => this.qa((e as CustomEvent).detail);
      window.addEventListener('rainbow-paint', this.onQa);
    }
  }

  /** The wall, or null if the city has no room (a crowded city clears placeholder buildings). */
  static create(scene: THREE.Scene, obstacles: Obstacle[], rng: () => number, ctx: GameCtx, host: PaintWallHost, camera: THREE.Camera, world?: World): PaintWall | null {
    const opts = { minD: 30, maxD: 115 };
    // the same spot as last time if it is still free (some cities place things a little differently on each visit):
    // her mural stays where she painted it
    const key = `paintsite:${ctx.city()}`;
    const [sx, sz, sr] = ctx.text(key).split(',').map(Number);
    let site: Site | null = null;
    if (Number.isFinite(sx) && Number.isFinite(sz) && Number.isFinite(sr)) {
      const was = { x: sx, z: sz, rot: sr };
      const area = siteBox(was, -HW, HW, -D, 0);
      const mid = siteToWorld(was, 0, -D / 2);
      const hit = (o: Obstacle): boolean => area.maxX + 1 > o.minX && area.minX - 1 < o.maxX && area.maxZ + 1 > o.minZ && area.minZ - 1 < o.maxZ;
      if (!onRoad(mid.x, mid.z, 7 + Math.hypot(HW, D / 2)) && !obstacles.some(hit) && !onReservedGround(obstacles, area)) site = was;
    }
    site ??= parkSite(obstacles, rng, HW, D, opts);
    if (!site && world) {
      site = parkSite(obstacles.filter((o) => !world.buildings.has(o)), rng, HW, D, opts);
      if (site) world.clearArea(siteBox(site, -HW, HW, -D, 0), 2);
    }
    if (!site) return null;
    ctx.setText(key, `${site.x.toFixed(2)},${site.z.toFixed(2)},${site.rot.toFixed(4)}`);
    const area = siteBox(site, -HW, HW, -D, 0);
    clearCityLamps(area, obstacles);
    reserveGround(obstacles, area, 3); // ≥ 3 m free all round
    return new PaintWall(scene, site, obstacles, ctx, host, camera);
  }

  /* ---------------------------------------------------------------- helpers */

  private herLocal(): THREE.Vector3 {
    return this.g.worldToLocal(this.ctx.player.clone());
  }
  private busy(): boolean {
    return this.ctx.isPaused() || this.ctx.isDriving();
  }
  /** In front of the wall, close enough to reach it. */
  private atWall(her = this.herLocal()): boolean {
    return her.z > FACE_Z && her.z < FACE_Z + 2.4 && Math.abs(her.x) < WW / 2 + 0.3;
  }
  private storeKey(): string {
    return `rainbow:paint:${this.cityName}`;
  }
  private flagKey(): string {
    return `paint:${this.cityName}`;
  }

  /* ---------------------------------------------------------------- brush */

  private pick(i: number): void {
    if (this.busy()) return;
    const same = this.held?.i === i;
    this.putBack();
    if (same) return; // the same bucket again = the brush goes back
    if (this.ctx.carried()) this.ctx.stowCarried(); // bread / ice cream back to the bag: the brush takes its place
    this.bucketBrushes[i].visible = false;
    const brush = brushMesh(COLORS[i].hex);
    this.held = { i, brush };
    this.attachBrush();
    this.stats.picks++;
    // plop!
    tone(180, 0, 0.09, 'sine', 0.16);
    tone(120, 0.06, 0.12, 'sine', 0.12);
    if (!this.ctx.flag('paint:told')) {
      this.ctx.setFlag('paint:told', 1);
      this.ctx.say(['Pinta a parede!']);
    }
  }

  private putBack(): void {
    if (!this.held) return;
    this.held.brush.removeFromParent();
    this.bucketBrushes[this.held.i].visible = true;
    this.held = null;
    this.stroking = false;
    this.faceOnArrival = false;
    this.restArm();
  }

  /** The brush lives in her right hand (it follows the arm); characters without arms hold it like other items. */
  private attachBrush(): void {
    if (!this.held) return;
    const arm = this.host.armR;
    const parent = arm ?? this.host.root;
    if (this.held.brush.parent === parent) return;
    parent.add(this.held.brush);
    if (arm) {
      this.held.brush.position.set(0, -0.55, 0.02);
      this.held.brush.rotation.set(0, 0, 0);
    } else {
      this.held.brush.position.copy(ROOT_HAND);
      this.held.brush.rotation.set(-1.3, 0, 0); // pointing forward
    }
  }

  private restArm(): void {
    const a = this.posedArm;
    if (!a) return;
    a.rotation.set(0, 0, (a.userData.z0 as number | undefined) ?? a.rotation.z);
    this.posedArm = null;
  }

  /* ---------------------------------------------------------------- painting */

  private hitWall(x: number, y: number): THREE.Intersection | null {
    this.ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
    this.ray.setFromCamera(this.ndc, this.camera);
    return this.ray.intersectObject(this.surface, false)[0] ?? null;
  }

  private stamp(x: number, y: number, r: number): void {
    if (!this.held) return;
    const c = this.c2d;
    const grad = c.createRadialGradient(x, y, 0, x, y, r);
    const css = COLORS[this.held.i].css;
    grad.addColorStop(0, css);
    grad.addColorStop(0.6, css);
    grad.addColorStop(1, css + '00');
    c.fillStyle = grad;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
    this.dirty = true;
  }

  /** A line of soft stamps from the last point (one stroke). */
  private strokeTo(x: number, y: number): void {
    const from = this.last ?? { x, y };
    const d = Math.hypot(x - from.x, y - from.y);
    const n = Math.max(1, Math.ceil(d / (BRUSH_R * 0.3)));
    for (let k = this.last ? 1 : 0; k <= n; k++) this.stamp(from.x + ((x - from.x) * k) / n, from.y + ((y - from.y) * k) / n, BRUSH_R);
    this.last = { x, y };
  }

  /** She faces the wall, her arm moves (and a soft brush sound now and then). */
  private paintingPose(): void {
    this.paintT = 0.5;
    this.host.heading = this.site.rot;
    if (this.time - this.swishAt > 0.22) {
      this.swishAt = this.time;
      tone(900 + Math.random() * 300, 0, 0.05, 'triangle', 0.015);
    }
  }

  /** From further away she walks up to the wall, in front of the spot she paints (only when not at it yet). */
  private comeCloser(localX: number): void {
    const her = this.herLocal();
    const tx = THREE.MathUtils.clamp(localX, -WW / 2 + 0.4, WW / 2 - 0.4);
    if (this.atWall(her)) return; // already at the wall: the brush reaches (no sideways walk swinging the camera)
    this.host.walkTo(siteToWorld(this.site, tx, STAND_Z));
    this.faceOnArrival = true;
  }

  /**
   * One-finger press / drag / release (input.ts `grab`). True on 'down' = the gesture paints (no camera drag, no tap):
   * only while she holds a brush and the finger is on the wall.
   */
  pointer(phase: 'down' | 'move' | 'up', x: number, y: number): boolean {
    if (phase === 'down') {
      if (!this.held || this.busy()) return false;
      const hit = this.hitWall(x, y);
      if (!hit?.uv) return false;
      this.stroking = true;
      this.last = null;
      this.stats.strokes++;
      this.comeCloser(this.g.worldToLocal(hit.point.clone()).x);
      this.strokeTo(hit.uv.x * CW, (1 - hit.uv.y) * CH);
      this.paintingPose();
      return true;
    }
    if (!this.stroking) return false;
    if (phase === 'up') {
      this.stroking = false;
      this.last = null;
      this.scheduleSave();
      return true;
    }
    if (!this.held || this.busy()) return true;
    const hit = this.hitWall(x, y);
    if (!hit?.uv) {
      this.last = null; // off the wall: the stroke breaks, picks up again when back on it
      return true;
    }
    const px = hit.uv.x * CW;
    const py = (1 - hit.uv.y) * CH;
    this.strokeTo(px, py);
    this.paintingPose();
    return true;
  }

  /** Keyboard: a splash on the wall where she stands. */
  private splash(): void {
    if (!this.held) return;
    const her = this.herLocal();
    const u = (THREE.MathUtils.clamp(her.x, -WW / 2 + 0.2, WW / 2 - 0.2) + WW / 2) / WW;
    const cx = u * CW + (Math.random() - 0.5) * 60;
    const cy = CH * (0.25 + Math.random() * 0.4);
    this.stamp(cx, cy, BRUSH_R * 2.3);
    for (let k = 0; k < 7; k++) {
      const a = Math.random() * Math.PI * 2;
      const r = BRUSH_R * (2.4 + Math.random() * 1.6);
      this.stamp(cx + Math.cos(a) * r, cy + Math.sin(a) * r, BRUSH_R * (0.35 + Math.random() * 0.5));
    }
    this.stats.splashes++;
    this.paintingPose();
    this.paintT = 0.8;
    tone(260, 0, 0.08, 'sine', 0.12);
    this.scheduleSave();
  }

  private key(e: KeyboardEvent): void {
    if ((e.key !== 'Enter' && e.key !== ' ') || e.repeat || this.busy()) return;
    if (!this.held || !this.atWall()) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    this.splash();
  }

  /* ---------------------------------------------------------------- wash */

  private startWash(): void {
    if (this.wash || this.busy()) return;
    this.wash = { t: 0, sponge: this.sponge };
    this.stroking = false;
    this.stats.washes++;
    // water splash
    tone(700, 0, 0.12, 'sine', 0.06);
    tone(520, 0.1, 0.14, 'sine', 0.06);
    tone(400, 0.22, 0.2, 'sine', 0.05);
  }

  private updateWash(dt: number): void {
    const w = this.wash;
    if (!w) return;
    const DUR = 2.2;
    const t0 = w.t;
    w.t += dt;
    const k = Math.min(1, w.t / DUR);
    // the sponge sweeps the wall left → right, zig-zagging up and down; the paint disappears behind it
    const x = -WW / 2 + k * WW;
    const y = WB + WH / 2 + Math.sin(w.t * 14) * (WH * 0.42);
    w.sponge.position.set(x, y, FACE_Z + 0.1);
    w.sponge.rotation.z = Math.sin(w.t * 14) * 0.4;
    const c0 = Math.floor((Math.min(1, t0 / DUR) * CW));
    const c1 = Math.ceil(k * CW);
    if (c1 > c0) {
      this.c2d.fillStyle = BASE;
      this.c2d.fillRect(c0 - 2, 0, c1 - c0 + 4, CH);
      this.dirty = true;
    }
    if (Math.floor(w.t / 0.3) !== Math.floor(t0 / 0.3)) tone(1100 + Math.random() * 200, 0, 0.06, 'sine', 0.02);
    if (k >= 1) {
      this.c2d.fillStyle = BASE;
      this.c2d.fillRect(0, 0, CW, CH);
      w.sponge.position.copy(this.spongeHome);
      w.sponge.rotation.z = 0;
      this.wash = null;
      this.painted = 0;
      this.dirty = true;
      this.saveNow();
      tone(660, 0, 0.1, 'triangle', 0.05);
      tone(880, 0.1, 0.14, 'triangle', 0.05);
    }
  }

  /* ---------------------------------------------------------------- persistence */

  private scheduleSave(): void {
    clearTimeout(this.saveTimer);
    this.pending = true;
    this.saveTimer = window.setTimeout(() => this.saveNow(), 500);
  }

  private countPainted(): number {
    const d = this.c2d.getImageData(0, 0, CW, CH).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (Math.abs(d[i] - BASE_RGB[0]) + Math.abs(d[i + 1] - BASE_RGB[1]) + Math.abs(d[i + 2] - BASE_RGB[2]) > 40) n++;
    }
    return n;
  }

  private saveNow(): void {
    clearTimeout(this.saveTimer);
    this.pending = false;
    this.painted = this.countPainted();
    try {
      if (this.painted === 0) {
        localStorage.removeItem(this.storeKey());
        this.ctx.setFlag(this.flagKey(), 0);
        return;
      }
      // half size keeps it small (a few tens of KB); it is scaled back up on load
      const small = document.createElement('canvas');
      small.width = CW / 2;
      small.height = CH / 2;
      small.getContext('2d')!.drawImage(this.canvas, 0, 0, CW / 2, CH / 2);
      const id = this.ctx.flag(this.flagKey()) || 1 + Math.floor(Math.random() * 1e9);
      localStorage.setItem(this.storeKey(), JSON.stringify({ id, img: small.toDataURL('image/png') }));
      if (this.ctx.flag(this.flagKey()) !== id) this.ctx.setFlag(this.flagKey(), id);
    } catch {
      // storage full: the mural just isn't kept
    }
  }

  private load(): void {
    const id = this.ctx.flag(this.flagKey());
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(this.storeKey());
    } catch {
      return;
    }
    if (!raw) return;
    let data: { id: number; img: string } | null = null;
    try {
      data = JSON.parse(raw) as { id: number; img: string };
    } catch {
      data = null;
    }
    if (!id || !data || data.id !== id) {
      localStorage.removeItem(this.storeKey()); // left over from before a "Novo jogo"
      return;
    }
    const img = new Image();
    img.onload = () => {
      if (this.disposed) return;
      this.c2d.imageSmoothingEnabled = true;
      this.c2d.drawImage(img, 0, 0, CW, CH);
      this.painted = this.countPainted();
      this.dirty = true;
    };
    img.src = data.img;
  }
  private disposed = false;

  /* ---------------------------------------------------------------- per frame */

  update(dt: number): void {
    this.time += dt;
    this.updateWash(dt);
    if (this.dirty) {
      this.tex.needsUpdate = true;
      this.dirty = false;
    }
    if (!this.held) return;
    // the brush goes back to its bucket when she walks away, drives off or takes something else in her hand
    const her = this.herLocal();
    if (Math.hypot(her.x, her.z - WZ) > BACK_FAR || this.ctx.isDriving() || this.ctx.carried()) {
      this.putBack();
      return;
    }
    this.attachBrush(); // her model may have been rebuilt (clothes, swimsuit…)
    const arm = this.host.armR;
    // face the wall while painting (also when she has just walked up to it)
    if (this.faceOnArrival && this.atWall(her) && her.z < STAND_Z + 0.4) {
      this.faceOnArrival = false;
      this.paintT = Math.max(this.paintT, 0.6);
    }
    if (this.paintT > 0 && this.atWall(her)) this.host.heading = this.site.rot;
    if (this.paintT > 0 && !this.ctx.isPaused()) {
      this.paintT -= dt;
      if (arm) {
        if (this.posedArm !== arm) {
          this.restArm();
          arm.userData.z0 ??= arm.rotation.z;
          this.posedArm = arm;
        }
        // arm up towards the wall, brushing up and down
        arm.rotation.set(1.75 + Math.sin(this.time * 13) * 0.3, 0, (arm.userData.z0 as number) * 0.3);
      } else {
        this.held.brush.position.y = ROOT_HAND.y + 0.2 + Math.sin(this.time * 13) * 0.12;
      }
      if (this.paintT <= 0) {
        this.restArm();
        if (!arm) this.held.brush.position.copy(ROOT_HAND);
      }
    }
  }

  /* ---------------------------------------------------------------- QA (?debug) */

  private qa(d: { pick?: number; wash?: boolean; splash?: boolean; back?: boolean } | null): void {
    if (!d) return;
    if (d.pick !== undefined) this.pick(d.pick);
    if (d.wash) this.startWash();
    if (d.splash) this.splash();
    if (d.back) this.putBack();
  }

  /** Screen position (px) of a site-local point. */
  private screen(lx: number, y: number, lz: number): [number, number] {
    const p = siteToWorld(this.site, lx, lz, y).project(this.camera);
    return [Math.round(((p.x + 1) / 2) * window.innerWidth), Math.round(((1 - p.y) / 2) * window.innerHeight)];
  }

  debug(): Record<string, unknown> {
    const c = siteToWorld(this.site, 0, WZ);
    const stand = siteToWorld(this.site, 0, STAND_Z + 1.5);
    return {
      wall: [+c.x.toFixed(1), +c.z.toFixed(1)],
      rot: +this.site.rot.toFixed(3),
      stand: [+stand.x.toFixed(1), +stand.z.toFixed(1)],
      atWall: this.atWall(),
      colour: this.held ? COLORS[this.held.i].name : null,
      painted: this.painted,
      washing: !!this.wash,
      ...this.stats,
      screen: {
        wallL: this.screen(-WW / 2 + 0.6, WB + WH * 0.5, FACE_Z),
        wallC: this.screen(0, WB + WH * 0.5, FACE_Z),
        wallR: this.screen(WW / 2 - 0.6, WB + WH * 0.5, FACE_Z),
        wallTop: this.screen(0, WB + WH * 0.85, FACE_Z),
        buckets: BUCKET_X.map((x) => this.screen(x, 0.3, BUCKET_Z)),
        tap: this.screen(-WW / 2 - 0.13, 0.5, WZ + 0.75),
      },
    };
  }

  dispose(): void {
    this.disposed = true;
    clearTimeout(this.saveTimer); // a stroke from the last half second may be lost ("Novo jogo" must not re-save)
    this.putBack();
    this.restArm();
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('pagehide', this.onHide);
    if (this.onQa) window.removeEventListener('rainbow-paint', this.onQa);
    this.g.removeFromParent();
    this.tex.dispose();
    (this.surface.material as THREE.Material).dispose();
    this.surface.geometry.dispose();
  }
}
