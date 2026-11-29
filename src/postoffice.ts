import * as THREE from 'three';
import { tone } from './audio';
import { feel } from './bus';
import type { Character } from './character';
import type { GameCtx } from './gamectx';
import { registerItem } from './items';
import { openLetterPad } from './letterpad';
import {
  LETTER_KIND,
  OWN_LETTER_KIND,
  addOwnLetter,
  letterFromPhrase,
  letterHooks,
  replyReady,
  takeReply,
} from './letters';
import {
  Flyers,
  box,
  coinMesh,
  cyl,
  mat,
  reserveGround,
  roadsideSite,
  siteBox,
  siteGroup,
  siteHeading,
  siteToWorld,
  type Site,
  type SiteOpts,
} from './places';
import { buildFolk, pick, HAIRS, SKINS, type Folk } from './venue';
import type { Interactable, Obstacle } from './world';

/**
 * Correios (post office) — one per city (not on the Moon: services.ts isn't built there). A small walk-in shop:
 *  - writing desk (tap / Enter next to it): she sits down and the writing sheet opens (letterpad.ts) → ✉️ folds it
 *    into an envelope (`carta-minha`) that goes to her bag;
 *  - counter + clerk (tap / Enter): a stamp costs 1 coin, the clerk stamps it and it goes in the sack; no coins = the
 *    clerk shakes the head. With an answer waiting, the clerk hands it over;
 *  - big red mailbox by the counter (touch): the envelope goes in for free (street mailboxes take it too, props.ts).
 * About 3 min after posting, an answer comes back (postman from Paris on, or this counter) — see letters.ts.
 *
 * Local frame (places.ts): x across, +Z = street, the shop is at z ∈ [-DEPTH, 0], open front.
 */

const HW = 3.5;
const DEPTH = 6;
const H = 2.9;
export const STAMP_COST = 1;

/** Counter across the back right, clerk behind it facing the door. */
const COUNTER = { x0: 0.5, x1: HW - 0.25, z0: -4.95, z1: -4.35 };
const CLERK = { x: 1.9, z: -5.45 };
const PAY = { x: 1.9, z: -3.55, r: 0.85 };
/** Big mailbox against the back wall, left of the counter. */
const SLOT = { x: -0.55, z: -5.5 };
/** Writing desk against the left wall, stool in front of it. */
const DESK = { x0: -HW + 0.25, x1: -2.45, z0: -3.7, z1: -2.2, top: 0.74 };
const STOOL = { x: -2.0, z: -2.95 };

registerItem(OWN_LETTER_KIND, {
  name: 'a tua carta',
  icon: '💌',
  edible: false,
  build: buildEnvelope,
});

/** Her own envelope: white, a red heart seal and a stamp corner. */
function buildEnvelope(): THREE.Group {
  const g = new THREE.Group();
  const paper = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.2), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }));
  paper.position.y = 0.12;
  g.add(paper);
  const flap = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.1, 3), new THREE.MeshStandardMaterial({ color: 0xf1f3f5 }));
  flap.rotation.set(-Math.PI / 2, 0, Math.PI);
  flap.scale.set(1, 1, 0.1);
  flap.position.set(0, 0.132, -0.04);
  g.add(flap);
  const heart = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshStandardMaterial({ color: 0xf03e3e }));
  heart.scale.y = 0.4;
  heart.position.set(0, 0.135, 0.0);
  g.add(heart);
  const stamp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.005, 0.05), new THREE.MeshStandardMaterial({ color: 0xfab005 }));
  stamp.position.set(0.1, 0.133, -0.06);
  g.add(stamp);
  return g;
}

export class PostOffice {
  readonly things: Interactable[] = [];
  private readonly fly: Flyers;
  private group: THREE.Group | null = null;
  private roof: THREE.Group | null = null;
  private site: Site | null = null;
  private clerk: Folk | null = null;
  private flap: THREE.Object3D | null = null;
  private flapT = -1;
  private zoneBox: Obstacle | null = null;
  private payAt: THREE.Vector3 | null = null;
  private sackAt: THREE.Vector3 | null = null;
  private slotAt: THREE.Vector3 | null = null;
  private anim: { kind: 'shake' | 'nod' | 'point' | 'stamp'; t: number } | null = null;
  /** She sits at the desk with the sheet open. */
  private writing = false;
  private seat: { at: THREE.Vector3; heading: number; standAt: THREE.Vector3 } | null = null;
  private stamping = false;
  private wasInside = false;
  private toldHello = false;
  private lastLine = '';
  /** QA (?debug): event 'rainbow-post-reply' = the answers she is waiting for arrive now. */
  private readonly qaReply = (): void => this.ctx.setText('replies', this.ctx.text('replies').replace(/:\d+/g, ':0'));

  constructor(
    scene: THREE.Scene,
    obstacles: Obstacle[],
    rng: () => number,
    private readonly ctx: GameCtx,
    private readonly hero: Character,
    siteOpts: SiteOpts,
  ) {
    this.fly = new Flyers(scene);
    if (new URLSearchParams(location.search).has('debug')) window.addEventListener('rainbow-post-reply', this.qaReply);
    const site = roadsideSite(obstacles, rng, HW, DEPTH, { minD: 35, maxD: 130, ...siteOpts });
    if (!site) return;
    this.site = site;
    const g = siteGroup(scene, site);
    this.group = g;
    this.buildShell(g);
    this.zoneBox = siteBox(site, -HW, HW, -DEPTH, 0);
    reserveGround(obstacles, this.zoneBox, 3);

    // walls (open front), counter, mailbox, desk, envelope rack
    obstacles.push(siteBox(site, -HW, HW, -DEPTH, -DEPTH + 0.25));
    obstacles.push(siteBox(site, -HW, -HW + 0.25, -DEPTH, 0));
    obstacles.push(siteBox(site, HW - 0.25, HW, -DEPTH, 0));
    obstacles.push(siteBox(site, -HW, -HW + 0.45, -0.25, 0.1));
    obstacles.push(siteBox(site, HW - 0.45, HW, -0.25, 0.1));
    obstacles.push(siteBox(site, COUNTER.x0 - 0.1, HW, -DEPTH, COUNTER.z1 + 0.1, 1.1));
    obstacles.push(siteBox(site, SLOT.x - 0.5, SLOT.x + 0.5, -DEPTH, SLOT.z + 0.4, 1.5));
    obstacles.push(siteBox(site, DESK.x0, DESK.x1, DESK.z0, DESK.z1, 0.8));
    obstacles.push(siteBox(site, -HW, -HW + 0.6, -1.5, -0.6, 1.6));

    // clerk behind the counter, looking at the door
    const clerk = buildFolk({ shirt: 0xffd43b, pants: 0x1c3d7a, cap: 0xe03131, skin: pick(rng, SKINS), hair: pick(rng, HAIRS) });
    clerk.group.position.set(CLERK.x, 0, CLERK.z);
    clerk.group.rotation.y = Math.PI;
    this.clerk = clerk;
    const counter = new THREE.Group();
    g.add(counter);
    counter.add(clerk.group);
    this.buildCounter(counter);
    this.payAt = siteToWorld(site, CLERK.x - 0.3, (COUNTER.z0 + COUNTER.z1) / 2, 1.1);
    this.sackAt = siteToWorld(site, CLERK.x + 1.0, -5.5, 0.6);
    this.things.push({
      object: counter,
      position: siteToWorld(site, PAY.x, PAY.z),
      radius: PAY.r,
      requiresClick: true,
      interact: () => this.counterTap(),
    });

    // big red-and-yellow mailbox: touch it with an envelope = it goes in
    const mb = new THREE.Group();
    mb.position.set(SLOT.x, 0, SLOT.z);
    g.add(mb);
    this.flap = this.buildMailbox(mb);
    this.slotAt = siteToWorld(site, SLOT.x, SLOT.z + 0.35, 1.25);
    this.things.push({
      object: mb,
      position: siteToWorld(site, SLOT.x, SLOT.z + 0.95),
      radius: 0.8,
      interact: () => this.slotTouch(),
    });

    // writing desk + stool (tap / Enter: she sits down and writes)
    const desk = new THREE.Group();
    g.add(desk);
    this.buildDesk(desk);
    this.seat = {
      at: siteToWorld(site, STOOL.x, STOOL.z),
      heading: siteHeading(site, Math.PI / 2), // facing the desk (local −X)
      standAt: siteToWorld(site, STOOL.x + 0.75, STOOL.z),
    };
    this.things.push({
      object: desk,
      position: siteToWorld(site, STOOL.x + 0.55, STOOL.z),
      radius: 0.95,
      requiresClick: true,
      interact: () => this.sitAndWrite(),
    });
  }

  /* ---------------------------------------------------------------- building */

  private buildShell(g: THREE.Group): void {
    const wall = mat(0xfff8e7);
    const red = mat(0xe03131);
    const yellow = mat(0xffd43b);
    box(g, mat(0xe9ecef), HW * 2, 0.06, DEPTH, 0, 0.03, -DEPTH / 2);
    // red and white floor tiles
    for (let ix = 0; ix < 6; ix++) {
      for (let iz = 0; iz < 5; iz++) {
        if ((ix + iz) % 2) continue;
        box(g, mat(0xffc9c9), 1.0, 0.012, 1.0, -HW + 0.6 + ix * 1.15, 0.066, -0.6 - iz * 1.12);
      }
    }
    box(g, wall, HW * 2, H, 0.25, 0, H / 2, -DEPTH + 0.125);
    for (const s of [-1, 1]) {
      box(g, wall, 0.25, H, DEPTH, s * (HW - 0.125), H / 2, -DEPTH / 2);
      box(g, red, 0.27, 0.25, DEPTH, s * (HW - 0.125), 0.125, -DEPTH / 2);
      box(g, red, 0.45, H, 0.3, s * (HW - 0.2), H / 2, -0.05);
    }
    box(g, red, HW * 2, 0.25, 0.27, 0, 0.125, -DEPTH + 0.13);
    // yellow stripe along the walls (reads "correios" from afar)
    box(g, yellow, HW * 2 - 0.5, 0.18, 0.02, 0, 1.6, -DEPTH + 0.26);
    for (const s of [-1, 1]) box(g, yellow, 0.02, 0.18, DEPTH - 0.4, s * (HW - 0.26), 1.6, -DEPTH / 2);
    // stamps poster on the back wall (left): a grid of colourful stamps with perforated white edges
    const poster = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.0), new THREE.MeshStandardMaterial({ map: stampTexture() }));
    poster.position.set(-2.2, 2.05, -DEPTH + 0.26);
    g.add(poster);
    // envelope rack on the left wall near the door: pigeon holes full of colourful envelopes
    const rack = new THREE.Group();
    rack.position.set(-HW + 0.3, 0, -1.05);
    g.add(rack);
    box(rack, mat(0xc08a5a), 0.5, 1.5, 0.9, 0.0, 0.75, 0);
    const envCols = [0xffffff, 0xffe3e3, 0xd0ebff, 0xfff3bf, 0xd3f9d8, 0xf3d9fa];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const e = box(rack, mat(envCols[(r * 3 + c) % envCols.length]), 0.04, 0.2, 0.22, 0.27, 0.55 + r * 0.35, -0.28 + c * 0.28);
        e.rotation.z = -0.15;
      }
    }
    // parcels on a shelf behind the clerk
    box(g, mat(0xc08a5a), 1.6, 0.06, 0.45, 2.3, 1.55, -DEPTH + 0.5);
    box(g, mat(0xd9a066), 0.45, 0.35, 0.35, 1.8, 1.76, -DEPTH + 0.5);
    box(g, mat(0xe0b07a), 0.35, 0.25, 0.3, 2.35, 1.71, -DEPTH + 0.5);
    box(g, mat(0xd9a066), 0.4, 0.4, 0.35, 2.85, 1.78, -DEPTH + 0.5);
    // mail sack on the floor beside the clerk
    const sack = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), mat(0x8d6e63));
    sack.scale.set(1, 1.15, 0.9);
    sack.position.set(CLERK.x + 1.0, 0.42, -5.45);
    g.add(sack);
    box(g, yellow, 0.5, 0.08, 0.05, CLERK.x + 1.0, 0.6, -5.1);

    // everything above the opening hides while she is inside
    const top = new THREE.Group();
    g.add(top);
    this.roof = top;
    box(top, red, HW * 2 + 0.1, 0.4, 0.35, 0, H - 0.1, -0.05);
    const n = 10;
    const stripeW = (HW * 2 + 0.6) / n;
    for (let i = 0; i < n; i++) {
      const col = i % 2 ? 0xffd43b : 0xe03131;
      const st = box(top, mat(col), stripeW, 0.06, 1.2, -HW - 0.3 + stripeW * (i + 0.5), H - 0.2, 0.55);
      st.rotation.x = 0.32;
      const sc = new THREE.Mesh(new THREE.SphereGeometry(stripeW / 2, 8, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat(col));
      sc.position.set(-HW - 0.3 + stripeW * (i + 0.5), H - 0.4, 1.12);
      top.add(sc);
    }
    box(top, mat(0xc92a2a), HW * 2 + 0.5, 0.22, DEPTH + 0.4, 0, H + 0.11, -DEPTH / 2 - 0.1);
    box(top, yellow, HW * 2 + 0.6, 0.12, DEPTH + 0.5, 0, H + 0.26, -DEPTH / 2 - 0.1);
    // sign: a big envelope with a post horn (no text)
    const sign = new THREE.Group();
    sign.position.set(0, H + 1.15, 0.1);
    top.add(sign);
    box(sign, red, 3.4, 1.6, 0.14, 0, 0, 0);
    box(sign, yellow, 3.6, 0.16, 0.2, 0, 0.86, 0);
    box(sign, yellow, 3.6, 0.16, 0.2, 0, -0.86, 0);
    for (const sx of [-1, 1]) box(sign, yellow, 0.16, 1.88, 0.2, sx * 1.72, 0, 0);
    box(sign, mat(0xffffff), 1.5, 1.0, 0.06, -0.6, 0, 0.1);
    for (const s of [-1, 1]) {
      const v = box(sign, mat(0xe03131), 0.86, 0.07, 0.03, -0.6 + s * 0.36, 0.22, 0.14);
      v.rotation.z = s * 0.58;
    }
    const horn = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.07, 8, 20, Math.PI * 1.5), mat(0xffd43b, 0.15));
    horn.position.set(0.95, 0.05, 0.12);
    sign.add(horn);
    const bell = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.35, 12, 1, true), mat(0xffd43b, 0.15));
    bell.rotation.z = Math.PI / 2;
    bell.position.set(1.42, 0.05, 0.12);
    sign.add(bell);
    const glow = new THREE.PointLight(0xfff0d0, 1.4, 10, 1.6);
    glow.position.set(0, H - 0.4, -DEPTH / 2);
    g.add(glow);
  }

  private buildCounter(c: THREE.Group): void {
    const cw = COUNTER.x1 - COUNTER.x0;
    const cd = COUNTER.z1 - COUNTER.z0;
    const cx = (COUNTER.x0 + COUNTER.x1) / 2;
    const cz = (COUNTER.z0 + COUNTER.z1) / 2;
    box(c, mat(0xe03131), cw, 1.0, cd, cx, 0.5, cz);
    box(c, mat(0xfff3d6), cw + 0.12, 0.08, cd + 0.12, cx, 1.04, cz);
    box(c, mat(0xffd43b), cw, 0.12, 0.02, cx, 0.75, COUNTER.z1 + 0.01);
    // ink pad + rubber stamp + a little scale on the counter
    box(c, mat(0x364fc7), 0.22, 0.04, 0.16, CLERK.x - 0.45, 1.1, cz);
    cyl(c, mat(0x8d5a3b), 0.04, 0.16, CLERK.x - 0.15, 1.16, cz);
    cyl(c, mat(0x212529), 0.07, 0.04, CLERK.x - 0.15, 1.1, cz);
    cyl(c, mat(0xadb5bd), 0.16, 0.05, CLERK.x + 0.7, 1.11, cz);
    box(c, mat(0xadb5bd), 0.08, 0.14, 0.08, CLERK.x + 0.7, 1.18, cz);
  }

  /** Big red mailbox with a yellow band, a dark slot and a flap (returns the flap, which swings when a letter goes in). */
  private buildMailbox(mb: THREE.Group): THREE.Object3D {
    const red = mat(0xe03131);
    box(mb, red, 0.9, 1.45, 0.6, 0, 0.725, 0);
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.6, 16, 1, false, 0, Math.PI), red);
    dome.rotation.set(0, Math.PI / 2, Math.PI / 2);
    dome.rotation.order = 'ZYX';
    dome.position.set(0, 1.45, 0);
    mb.add(dome);
    box(mb, mat(0xffd43b), 0.92, 0.16, 0.62, 0, 0.95, 0);
    box(mb, mat(0x212529), 0.5, 0.06, 0.02, 0, 1.25, 0.31);
    const flap = new THREE.Group();
    flap.position.set(0, 1.29, 0.32);
    mb.add(flap);
    box(flap, mat(0xc92a2a), 0.56, 0.1, 0.03, 0, -0.05, 0);
    // a little white envelope pictogram on the front
    box(mb, mat(0xffffff), 0.36, 0.24, 0.02, 0, 0.55, 0.31);
    for (const s of [-1, 1]) {
      const v = box(mb, mat(0xe03131), 0.22, 0.025, 0.02, s * 0.085, 0.6, 0.325);
      v.rotation.z = s * 0.55;
    }
    return flap;
  }

  private buildDesk(d: THREE.Group): void {
    const wood = mat(0xc08a5a);
    const cx = (DESK.x0 + DESK.x1) / 2;
    const cz = (DESK.z0 + DESK.z1) / 2;
    const w = DESK.x1 - DESK.x0;
    const dz = DESK.z1 - DESK.z0;
    box(d, wood, w, 0.06, dz, cx, DESK.top, cz);
    for (const sx of [DESK.x0 + 0.06, DESK.x1 - 0.06]) for (const sz of [DESK.z0 + 0.06, DESK.z1 - 0.06]) box(d, wood, 0.06, DESK.top, 0.06, sx, DESK.top / 2, sz);
    // a sheet of paper, a pen pot and a pile of envelopes on the desk
    const sheet = box(d, mat(0xfffdf3), 0.32, 0.01, 0.42, cx + 0.05, DESK.top + 0.035, cz);
    sheet.rotation.y = 0.15;
    cyl(d, mat(0x4dabf7), 0.06, 0.14, cx - 0.15, DESK.top + 0.1, DESK.z0 + 0.2);
    for (const [k, col] of [0xf03e3e, 0x37b24d, 0x7048e8].entries()) {
      const pen = cyl(d, mat(col), 0.012, 0.22, cx - 0.15 + (k - 1) * 0.02, DESK.top + 0.2, DESK.z0 + 0.2);
      pen.rotation.z = (k - 1) * 0.2;
    }
    box(d, mat(0xffffff), 0.26, 0.05, 0.18, cx - 0.1, DESK.top + 0.055, DESK.z1 - 0.2);
    box(d, mat(0xffe3e3), 0.26, 0.02, 0.18, cx - 0.1, DESK.top + 0.09, DESK.z1 - 0.2);
    // desk lamp
    cyl(d, mat(0x212529), 0.07, 0.03, cx - 0.15, DESK.top + 0.045, DESK.z1 - 0.45);
    const arm = cyl(d, mat(0x212529), 0.015, 0.35, cx - 0.1, DESK.top + 0.22, DESK.z1 - 0.45);
    arm.rotation.z = -0.3;
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.12, 12, 1, true), mat(0xffd43b, 0.4));
    shade.position.set(cx, DESK.top + 0.38, DESK.z1 - 0.45);
    shade.rotation.z = 0.5;
    d.add(shade);
    // stool
    cyl(d, mat(0xe03131), 0.24, 0.06, STOOL.x, 0.46, STOOL.z);
    cyl(d, mat(0x495057), 0.04, 0.44, STOOL.x, 0.22, STOOL.z);
    cyl(d, mat(0x495057), 0.18, 0.03, STOOL.x, 0.015, STOOL.z);
  }

  /* ---------------------------------------------------------------- use */

  private say(lines: string[]): void {
    this.lastLine = lines.join(' ');
    this.ctx.say(lines);
  }

  private hand(): THREE.Vector3 {
    return new THREE.Vector3(this.ctx.player.x, 1.2, this.ctx.player.z);
  }

  private get busy(): boolean {
    return this.writing || this.stamping || this.flapT >= 0;
  }

  /** Desk: she sits on the stool and the writing sheet opens. */
  private sitAndWrite(): boolean {
    if (this.busy || this.ctx.isPaused() || this.ctx.isDriving() || this.hero.swimwear || !this.seat) return false;
    if (document.querySelector('.letter-view, .pad-view, .quiz')) return false;
    this.writing = true;
    this.ctx.hold(true);
    const p = this.hero;
    p.position.set(this.seat.at.x, 0, this.seat.at.z);
    p.heading = this.seat.heading;
    p.sitting = true;
    p.airborne = true;
    tone(330, 0, 0.08, 'triangle', 0.04);
    void openLetterPad().then((letter) => {
      const seat = this.seat;
      p.sitting = false;
      p.airborne = false;
      if (seat && Math.hypot(p.position.x - seat.at.x, p.position.z - seat.at.z) < 1) {
        p.position.set(seat.standAt.x, 0, seat.standAt.z);
        p.heading = seat.heading + Math.PI;
      }
      this.writing = false;
      this.ctx.hold(false);
      if (!letter) return;
      addOwnLetter(this.ctx, letter);
      this.ctx.give(OWN_LETTER_KIND); // in her bag and in her hand
      for (let i = 0; i < 4; i++) tone(2400 + Math.random() * 1600, i * 0.05, 0.035, 'square', 0.02); // folding paper
      [659, 880].forEach((f, i) => tone(f, 0.25 + i * 0.1, 0.15, 'triangle', 0.05));
      this.say(['Agora põe a carta no correio!']);
    });
    return true;
  }

  /** Counter: buy a stamp and hand her letter over · get an answer that arrived · or the clerk points at the desk. */
  private counterTap(): boolean {
    if (this.busy || this.fly.busy || this.ctx.isPaused() || this.ctx.isDriving()) return false;
    if ((this.ctx.owns(OWN_LETTER_KIND))) {
      if (this.ctx.coins() < STAMP_COST) {
        this.anim = { kind: 'shake', t: 0 };
        this.say(['O selo custa uma moeda.']);
        tone(196, 0, 0.3, 'sine', 0.13);
        return false;
      }
      const from = this.hand();
      if (!letterHooks.take(false, 'own')) return false;
      const lines = letterHooks.posted();
      this.ctx.addCoins(-STAMP_COST);
      this.stamping = true;
      this.fly.send(coinMesh(), from, this.payAt!, 0.4, 0, () => tone(800, 0, 0.05, 'square', 0.04));
      const env = buildEnvelope();
      this.fly.send(env, from, this.payAt!, 0.5, 0.25, () => {
        // the clerk stamps it (thump thump) and drops it in the sack
        this.anim = { kind: 'stamp', t: 0 };
        tone(140, 0.15, 0.08, 'square', 0.08);
        tone(140, 0.5, 0.08, 'square', 0.08);
        const e2 = buildEnvelope();
        this.fly.send(e2, this.payAt!, this.sackAt!, 0.5, 0.8, () => {
          this.stamping = false;
          [1047, 1319, 1568].forEach((f, i) => tone(f, i * 0.1, 0.3, 'sine', 0.08));
          this.say(lines);
          feel('kind');
        });
      });
      return true;
    }
    if (replyReady(this.ctx)) {
      this.ctx.give(LETTER_KIND);
      const reply = takeReply(this.ctx);
      this.anim = { kind: 'nod', t: 0 };
      tone(880, 0, 0.08, 'square', 0.06);
      tone(1175, 0.09, 0.12, 'triangle', 0.07);
      if (reply) this.say(['Chegou uma carta para ti!', `É ${letterFromPhrase(reply.from)}! Toca na carta para a leres.`]);
      return true;
    }
    this.anim = { kind: 'point', t: 0 };
    this.say(['Escreve uma carta na mesa!']);
    return false;
  }

  /** Mailbox by the counter (touch): her envelope (or a letter from Mãe/Pai) goes in for free. */
  private slotTouch(): void {
    if (this.busy || this.fly.busy || !this.slotAt) return;
    const from = this.hand();
    if (!letterHooks.take(false, 'any')) {
      this.flapT = 0;
      tone(523, 0, 0.08, 'square', 0.03);
      return;
    }
    const lines = letterHooks.posted();
    this.flapT = 0;
    tone(988, 0, 0.1, 'triangle', 0.06);
    this.fly.send(buildEnvelope(), from, this.slotAt, 0.6, 0, () => {
      tone(523, 0, 0.12, 'square', 0.04);
      [1047, 1319, 1568].forEach((f, i) => tone(f, 0.12 + i * 0.1, 0.3, 'sine', 0.08));
      this.say(lines);
      feel('kind');
    });
  }

  /* ---------------------------------------------------------------- frame */

  private local(x: number, z: number): { x: number; z: number } {
    const s = this.site!;
    const c = Math.round(Math.cos(s.rot));
    const si = Math.round(Math.sin(s.rot));
    const dx = x - s.x;
    const dz = z - s.z;
    return { x: dx * c - dz * si, z: dx * si + dz * c };
  }

  update(dt: number): void {
    this.fly.update(dt);
    if (!this.site || !this.group) return;
    const p = this.ctx.player;
    const l = this.local(p.x, p.z);
    const inside = Math.abs(l.x) < HW + 0.1 && l.z < 0.5 && l.z > -DEPTH - 0.1;
    if (this.roof) this.roof.visible = !inside;
    if (inside && !this.wasInside && !this.writing) {
      if (replyReady(this.ctx)) this.say(['Chegou uma carta para ti! Vai ao balcão.']);
      else if (!this.toldHello) this.say(['Os correios! Escreve uma carta na mesa.']);
      this.toldHello = true;
    }
    this.wasInside = inside;
    // keep her on the stool while she writes
    if (this.writing && this.seat) {
      this.hero.position.set(this.seat.at.x, 0, this.seat.at.z);
      this.hero.heading = this.seat.heading;
      this.hero.sitting = true;
    }
    // mailbox flap
    if (this.flap) {
      if (this.flapT >= 0) {
        this.flapT += dt;
        this.flap.rotation.x = -Math.sin(Math.min(1, this.flapT / 0.9) * Math.PI) * 1.1;
        if (this.flapT > 0.9) {
          this.flapT = -1;
          this.flap.rotation.x = 0;
        }
      }
    }
    // clerk gestures
    const c = this.clerk;
    if (c) {
      const a = this.anim;
      c.head.rotation.set(0, 0, 0);
      c.armR.rotation.set(0, 0, 0);
      if (a) {
        a.t += dt;
        if (a.kind === 'shake') c.head.rotation.y = Math.sin(a.t * 14) * 0.45 * Math.max(0, 1 - a.t / 1.2);
        else if (a.kind === 'nod') c.head.rotation.x = Math.abs(Math.sin(a.t * 9)) * 0.35;
        else if (a.kind === 'stamp') {
          // two thumps with the rubber stamp
          c.armR.rotation.x = -1.2 + Math.abs(Math.sin(a.t * 9)) * 0.5;
          c.head.rotation.x = 0.3;
        } else {
          // points at the writing desk (to her left = the clerk's right)
          c.armR.rotation.x = -1.4;
          c.armR.rotation.z = 0.6;
        }
        if (a.t > 1.3) this.anim = null;
      }
    }
  }

  zone(): Obstacle | null {
    return this.zoneBox;
  }

  dispose(): void {
    window.removeEventListener('rainbow-post-reply', this.qaReply);
    if (this.writing) {
      // city change / Casa while the sheet is open: close it without keeping anything
      document.querySelector('.pad-view')?.remove();
      this.hero.sitting = false;
      this.hero.airborne = false;
      this.writing = false;
    }
    this.fly.clear();
    this.group?.removeFromParent();
    this.group = null;
  }

  debug(): Record<string, unknown> {
    if (!this.site) return { placed: false };
    const v = (p: THREE.Vector3) => [+p.x.toFixed(1), +p.z.toFixed(1)];
    return {
      site: [+this.site.x.toFixed(1), +this.site.z.toFixed(1), +this.site.rot.toFixed(2)],
      pay: v(this.things[0].position),
      slot: v(this.things[1].position),
      desk: v(this.things[2].position),
      writing: this.writing,
      stamping: this.stamping,
      envelopes: this.ctx.owns(OWN_LETTER_KIND),
      replyReady: replyReady(this.ctx),
      replies: this.ctx.text('replies'),
      roofHidden: this.roof ? !this.roof.visible : null,
      said: this.lastLine,
    };
  }
}

/** A canvas sheet of colourful stamps (perforated white edges, a little heart / star / flower in each). */
function stampTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 384;
  cv.height = 256;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#5c7cfa';
  g.fillRect(0, 0, cv.width, cv.height);
  const cols = ['#ff6b6b', '#ffd43b', '#69db7c', '#4dabf7', '#f783ac', '#9775fa'];
  const marks = ['❤', '★', '✿', '☀', '♪', '✉'];
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 3; c++) {
      const x = 22 + c * 120;
      const y = 22 + r * 118;
      g.fillStyle = '#ffffff';
      g.fillRect(x, y, 100, 96);
      for (let k = 0; k < 10; k++) {
        g.fillStyle = '#5c7cfa';
        for (const [cx, cy] of [[x + 5 + k * 10, y], [x + 5 + k * 10, y + 96], [x, y + 5 + k * 9.5], [x + 100, y + 5 + k * 9.5]]) {
          g.beginPath();
          g.arc(cx, cy, 3.2, 0, Math.PI * 2);
          g.fill();
        }
      }
      const i = r * 3 + c;
      g.fillStyle = cols[i];
      g.fillRect(x + 10, y + 10, 80, 76);
      g.fillStyle = '#ffffff';
      g.font = 'bold 46px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(marks[i], x + 50, y + 50);
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createPostOffice(
  scene: THREE.Scene,
  obstacles: Obstacle[],
  rng: () => number,
  ctx: GameCtx,
  hero: Character,
  siteOpts: SiteOpts,
): PostOffice {
  return new PostOffice(scene, obstacles, rng, ctx, hero, siteOpts);
}
