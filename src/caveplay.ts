import * as THREE from 'three';
import { audioContext, tone } from './audio';
import { feel } from './bus';
import { BEAR, BERRY_BUSHES, CAMP, CAVE, CAVE_MACHINE, CLIFF, FISHING, RIVER, SEW, TUSK, type CaveWorld } from './caves';
import { glints, mat, rng, spinGlints } from './dino-models';
import type { GuideLook } from './dinoguide';
import { EraMachine, type EraMachineOpts } from './eramachine';
import { EraSnack } from './erasnack';
import type { GameCtx } from './gamectx';
import { registerItem, registerWearable } from './items';
import { rockFace } from './rockface';
import { Sleeper } from './sleeper';
import { addNoSpawnZone } from './spawn';
import { buildFolk, type Folk } from './venue';
import type { Interactable, Obstacle } from './world';

/**
 * What she does in the age of the cave people (Season 2, level 2 — docs/season2.md). Found by walking up / tapping:
 *  - Camp: the family in furs (ragged one-shoulder tunics, bare arms, shaggy hair — Telmo 2026-12-09: "menos índios,
 *    mais homens das cavernas") — the hunter shaping a spear, the mother scraping a skin (her basket takes the berries:
 *    +2 coins for each handful), the grandfather by the fire (tap = a story), two children running round the camp.
 *    Their homes are caves in a rock cliff behind the camp, a fire burning at each door (no tipis, no huts), a mammoth-tusk arch, a drum (tap = it booms, the kids dance).
 *  - A cave bear asleep at its den with a mammoth tusk by its nose → artefact "dente de mamute" (sleeper.ts: walk
 *    only while it snores; move while it looks = it growls and pushes her away).
 *  - Hearth: unlit at first — touching it, she strikes two stones: sparks, sparks… fire! (the flint → artefact
 *    "pedra lascada"). A lit fire keeps the wolves away. A fish she caught + the fire = roasted fish (eat = energy);
 *    without a fish, the roasting stick sells one for 1 shell.
 *  - Berry bushes all round the valley: touch = a handful of berries (they grow back).
 *  - The painted cave: old paintings on the back wall; touching an empty bit of wall, she paints (a hand, a bison, a
 *    horse, a deer, a mammoth…). Four paintings = +3 coins.
 *  - River: at the fishing rocks a fish jumps now and then; tap / Enter while it is in the air = caught (bag 🐟).
 *  - Necklace of shells and teeth on the mother's skin mat: tap = 3 shells, she wears it (saved).
 *  - Time machine (where she arrived): eramachine.ts — 100 shells + the 3 artefacts.
 * Money: the normal coins (Telmo 2026-12-08 — the shells idea was dropped).
 * Treasures (Telmo 2026-12-08/09): the flint by the fire and the bone needle by the grandmother sewing near the river (2026-12-12) lie in plain
 * sight, sparkling (walk up = it's hers); the mammoth tusk is the hard one, by the sleeping bear.
 * Progress: flags `caves:*` (Novo jogo clears them).
 */

export const CAVE_ARTEFACTS = ['pedra', 'mamute', 'agulha'] as const;
type ArtId = (typeof CAVE_ARTEFACTS)[number];
const ART_NAME: Record<ArtId, string> = { pedra: 'a pedra lascada', mamute: 'o dente de mamute', agulha: 'a agulha de osso' };
const ART_ICON: Record<ArtId, string> = { pedra: '🪨', mamute: '🦷', agulha: '🪡' };
const ART_FACT: Record<ArtId, string> = {
  pedra: 'Com pedras lascadas cortavam a carne e as peles.',
  mamute: 'As presas do mamute são dentes muito compridos!',
  agulha: 'Com agulhas de osso coziam as peles para fazer roupa.',
};
const BERRY_REWARD = 2;
const PAINT_REWARD = 3;
const ROAST_COST = 1;
const NECKLACE_COST = 3;
const PAINT_NEED = 4;
/** Wall slots: the first two were painted long ago by the family; she paints the others. */
const SLOTS = 8;
const OLD = [1, 6];
const MOTIFS = ['hand', 'bison', 'horse', 'deer', 'mammoth', 'hand2', 'bison', 'horse'] as const;
type Motif = (typeof MOTIFS)[number];

export type MachineHooks = Pick<EraMachineOpts, 'energyFull' | 'hasNext' | 'setPlayerVisible' | 'onJump'>;

// ---------------------------------------------------------------- items
function berriesModel(): THREE.Group {
  const g = new THREE.Group();
  const m = mat(0x5c2a7a, { roughness: 0.4 });
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), m);
    b.position.set((i % 3) * 0.07 - 0.07, 0.06 + Math.floor(i / 3) * 0.06, (i % 2) * 0.05);
    g.add(b);
  }
  return g;
}
/** Seconds a jumping fish stays in the air (was 1.3 s — too quick for 7-year-olds). */
const FISH_AIR = 2.1;
/** Seconds between jumps while she stands at the rocks (Telmo 2026-12-12: one every 15 s). */
const FISH_EVERY = 15;

function fishModel(cooked = false): THREE.Group {
  const g = new THREE.Group();
  const m = mat(cooked ? 0xc9762b : 0x8fb3c8, { roughness: 0.5 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), m);
  body.scale.set(0.6, 1, 2.2);
  body.position.y = 0.12;
  g.add(body);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.16, 4), m);
  tail.rotation.x = -Math.PI / 2;
  tail.position.set(0, 0.12, 0.33);
  g.add(tail);
  if (cooked) {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.9, 5), mat(0x8a6a44));
    stick.rotation.x = Math.PI / 2;
    stick.position.y = 0.12;
    g.add(stick);
  }
  return g;
}
function necklaceModel(): THREE.Group {
  const g = new THREE.Group();
  const cord = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.012, 6, 24), mat(0x6b4f35));
  cord.rotation.x = Math.PI / 2;
  cord.position.y = -0.06;
  g.add(cord);
  const shell = mat(0xffe3d1, { roughness: 0.4 });
  const tooth = mat(0xfff8e7);
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * 0.15 + (i / 6) * Math.PI * 0.7; // the front half (−Z)
    const p = i % 2 ? new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.08, 5), tooth) : new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), shell);
    p.position.set(Math.cos(a) * 0.19, -0.1, -Math.sin(a) * 0.19);
    if (i % 2) p.rotation.x = Math.PI;
    g.add(p);
  }
  return g;
}
function flintModel(): THREE.Group {
  const g = new THREE.Group();
  const s = new THREE.Mesh(new THREE.TetrahedronGeometry(0.13, 0), mat(0x6c7a89, { roughness: 0.5 }));
  s.scale.set(1, 1.6, 0.6);
  s.position.y = 0.13;
  g.add(s);
  return g;
}
function fluteModel(): THREE.Group {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.32, 8), mat(0xfff3d6));
  b.position.y = 0.16;
  g.add(b);
  for (let i = 0; i < 3; i++) {
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.008, 4, 3), mat(0x333333));
    h.position.set(0, 0.1 + i * 0.07, -0.026);
    g.add(h);
  }
  return g;
}
/** A mammoth tusk (a long curved tooth, ivory). */
function tuskModel(): THREE.Group {
  const g = new THREE.Group();
  // an arc standing up from the ground, thicker at the root (two tori: root half + thinner tip half)
  const ivory = mat(0xfff3d6, { roughness: 0.5 });
  const root = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.055, 6, 10, Math.PI * 0.4), ivory);
  g.add(root);
  const tip = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.035, 6, 10, Math.PI * 0.4), ivory);
  tip.rotation.z = Math.PI * 0.4;
  g.add(tip);
  g.position.x = -0.1;
  const wrap = new THREE.Group();
  wrap.add(g);
  return wrap;
}
/** A bone needle (long, thin, with an eye). */
function needleModel(): THREE.Group {
  const g = new THREE.Group();
  const bone = mat(0xfff3d6, { roughness: 0.5 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.004, 0.24, 6), bone);
  shaft.position.y = 0.14;
  g.add(shaft);
  const eye = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.006, 4, 10), bone);
  eye.position.y = 0.27;
  g.add(eye);
  return g;
}
function lampModel(lit = true): THREE.Group {
  const g = new THREE.Group();
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.11, 0.1, 10), mat(0xa8957a));
  bowl.position.y = 0.05;
  g.add(bowl);
  if (lit) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.14, 6), new THREE.MeshBasicMaterial({ color: 0xffb347 }));
    f.position.y = 0.17;
    g.add(f);
  }
  return g;
}
registerItem('bagas', { name: 'bagas', icon: '🫐', build: berriesModel, edible: false });
registerItem('peixe', { name: 'peixe', icon: '🐟', build: () => fishModel(false), edible: false });
registerItem('assado', { name: 'peixe assado', icon: '🍢', build: () => fishModel(true), edible: true });
/** 'art-pedra' / 'art-mascara' exist in two ages (Cavernas + Vikings, Egito + Grécia) and the item registry keeps only the
 *  last one: each age registers its own again when it starts (constructor), so the bag shows the right one. */
const registerSharedArt = (): void => registerItem('art-pedra', { name: 'pedra lascada', icon: '🪨', build: flintModel, edible: false });
registerSharedArt();
registerItem('art-mamute', { name: 'dente de mamute', icon: '🦷', build: tuskModel, edible: false });
registerItem('art-agulha', { name: 'agulha de osso', icon: '🪡', build: needleModel, edible: false });
// (2026-12-09: no longer treasures; kept registered so an old bag still shows them)
registerItem('art-flauta', { name: 'flauta de osso', icon: '🦴', build: fluteModel, edible: false });
registerItem('art-lamparina', { name: 'lamparina de pedra', icon: '🪔', build: () => lampModel(false), edible: false });
registerWearable('era-colar', { name: 'colar de conchas e dentes', slot: 'neck', build: necklaceModel });

/**
 * A cave person (friendly). Faces −Z like every person in the game. Telmo 2026-12-09: "menos índios, mais homens das
 * cavernas" — so no fringed suits, bead-like spots, neat collars or flowers: a ragged fur tunic over one shoulder (the
 * other shoulder and the arms bare), bare legs with fur wraps on the feet, shaggy uncombed hair, bushy beards.
 */
export function cavePerson(o: { fur: number; skin: number; hair: number; dress?: boolean; long?: boolean; beard?: boolean; scale?: number }): Folk {
  const f = buildFolk({ shirt: o.fur, pants: o.skin, skin: o.skin, hair: o.hair, longHair: o.long, bare: true });
  const r = rng(Math.floor(o.fur / 13) + (o.long ? 7 : 0));
  const fur = mat(o.fur);
  const furDark = mat(new THREE.Color(o.fur).multiplyScalar(0.72).getHex());
  const furLight = mat(new THREE.Color(o.fur).multiplyScalar(1.18).getHex());
  // the tunic: a wide fur cone down to the knees (longer for the women), its hem cut in ragged points
  const len = o.dress ? 0.95 : 0.72;
  const rad = o.dress ? 0.6 : 0.52;
  const tunic = new THREE.Mesh(new THREE.ConeGeometry(rad, len, 9), fur);
  tunic.position.y = 1.32 - len / 2;
  tunic.castShadow = true;
  f.body.add(tunic);
  const hemY = 1.32 - len;
  for (let i = 0; i < 9; i++) {
    const ang = (i / 9) * Math.PI * 2 + r() * 0.3;
    const h = 0.12 + r() * 0.12;
    const p = new THREE.Mesh(new THREE.ConeGeometry(0.1, h, 4), i % 3 ? fur : furDark);
    p.rotation.x = Math.PI; // pointing down
    p.position.set(Math.cos(ang) * rad * 0.88, hemY - h / 2 + 0.02, Math.sin(ang) * rad * 0.88);
    f.body.add(p);
  }
  // one bare shoulder (left), the strap of fur over the right one
  const bareShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.23, 8, 6), mat(o.skin));
  bareShoulder.position.set(0.22, 1.56, 0);
  f.body.add(bareShoulder);
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.62, 0.72), fur);
  strap.position.set(-0.12, 1.42, 0);
  strap.rotation.z = -0.55;
  f.body.add(strap);
  // shaggy tufts of fur on the strap and the tunic
  for (let i = 0; i < 6; i++) {
    const t = new THREE.Mesh(new THREE.DodecahedronGeometry(0.09 + r() * 0.05, 0), i % 2 ? furLight : furDark);
    const ang = r() * Math.PI * 2;
    t.position.set(Math.cos(ang) * 0.38, 0.75 + r() * 0.45, Math.sin(ang) * 0.38);
    f.body.add(t);
  }
  // a rope belt
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.035, 5, 14), mat(0x5c4630));
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 1.0;
  f.body.add(belt);
  // fur wraps on the feet
  for (const leg of [f.legL, f.legR]) {
    const wrap = new THREE.Mesh(new THREE.DodecahedronGeometry(0.17, 0), furDark);
    wrap.scale.set(1, 0.8, 1.3);
    wrap.position.set(0, -0.36, -0.04);
    leg.add(wrap);
  }
  // shaggy, uncombed hair: tufts all over the cap, more of them hanging at the back when it is long
  const hair = mat(o.hair);
  const tufts = o.long ? 14 : 9;
  for (let i = 0; i < tufts; i++) {
    const t = new THREE.Mesh(new THREE.DodecahedronGeometry(0.1 + r() * 0.06, 0), hair);
    const ang = r() * Math.PI * 2;
    const up = 0.1 + r() * 0.22;
    const back = o.long && i > 8;
    t.position.set(Math.cos(ang) * (back ? 0.22 : 0.27), back ? -0.15 - r() * 0.35 : up, back ? 0.18 + r() * 0.08 : Math.sin(ang) * 0.27 + 0.05);
    t.rotation.set(r(), r(), r());
    f.head.add(t);
  }
  if (o.beard) {
    for (let i = 0; i < 5; i++) {
      const t = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11 + r() * 0.04, 0), hair);
      t.position.set((i - 2) * 0.08, -0.2 - (i % 2) * 0.08 - (i === 2 ? 0.1 : 0), -0.2);
      f.head.add(t);
    }
  }
  if (o.scale) f.group.scale.setScalar(o.scale);
  return f;
}

/** A cave bear lying asleep, head on its paws. Faces +Z. A Sleeper rig (sleeper.ts). */
function caveBear(): { root: THREE.Group; head: THREE.Group; lids: THREE.Mesh[]; jaw: THREE.Group; chest: THREE.Group } {
  const root = new THREE.Group();
  const fur = mat(0x6b4a2e);
  const light = mat(0x9a7350);
  const chest = new THREE.Group();
  chest.position.y = 0.95;
  root.add(chest);
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), fur);
  body.scale.set(1.25, 0.95, 1.8);
  body.castShadow = true;
  chest.add(body);
  for (const sd of [-1, 1]) {
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), fur);
    paw.scale.set(1, 0.6, 1.5);
    paw.position.set(sd * 0.5, 0.2, 1.75);
    root.add(paw);
    const hind = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), fur);
    hind.position.set(sd * 0.95, 0.45, -1.1);
    root.add(hind);
  }
  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 4), fur);
  tail.position.set(0, 1.0, -1.8);
  root.add(tail);
  const head = new THREE.Group();
  head.position.set(0, 1.05, 1.45);
  root.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 10), fur);
  skull.position.set(0, 0, 0.35);
  skull.castShadow = true;
  head.add(skull);
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), light);
  snout.scale.set(1, 0.8, 1.3);
  snout.position.set(0, -0.12, 0.88);
  head.add(snout);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), mat(0x1a1a1a));
  nose.position.set(0, -0.02, 1.25);
  head.add(nose);
  for (const sd of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), fur);
    ear.position.set(sd * 0.4, 0.45, 0.15);
    head.add(ear);
  }
  const lids: THREE.Mesh[] = [];
  for (const sd of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), mat(0x1a1a1a, { roughness: 0.3 }));
    e.position.set(sd * 0.24, 0.16, 0.85);
    head.add(e);
    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), mat(0xffffff));
    shine.position.set(sd * 0.02, 0.03, 0.06);
    e.add(shine);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), fur);
    lid.position.copy(e.position);
    head.add(lid);
    lids.push(lid);
  }
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.3, 0.7);
  head.add(jaw);
  const lower = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), light);
  lower.scale.set(1, 0.45, 1.3);
  lower.position.set(0, 0, 0.25);
  jaw.add(lower);
  return { root, head, lids, jaw, chest };
}

/** Nara, the cave girl who guides her (eraguide: follows her, hints, asks the age's questions). Faces +Z. */
export const NARA: GuideLook = {
  name: 'Nara',
  city: 'Cavernas',
  intro: ['Olá! Eu sou a Nara!', 'Vivo aqui com a minha família. Anda conhecer o nosso vale!'],
  pitch: 1.35,
  build: () => {
    const f = cavePerson({ fur: 0xb08a62, skin: 0xd9a77c, hair: 0x6b3a1e, dress: true, long: true });
    const root = new THREE.Group();
    f.group.rotation.y = Math.PI; // people face −Z; the guide code wants +Z
    root.add(f.group);
    return { root, head: f.head, legs: [f.legL, f.legR] };
  },
  scale: 0.62,
};

function noise(seconds: number, freq: number, vol = 0.2, q = 0.7): void {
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
  g.gain.linearRampToValueAtTime(vol, t + Math.min(0.05, seconds * 0.2));
  g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  src.connect(f).connect(g).connect(ac.destination);
  src.start(t);
}
const boom = (k = 0) => {
  tone(90 + k * 15, 0, 0.35, 'sine', 0.12);
  noise(0.15, 300, 0.08);
};
const fluteTune = () => [587, 659, 784, 659, 587, 523, 587].forEach((f, i) => tone(f, i * 0.28, 0.32, 'sine', 0.05));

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

// ---------------------------------------------------------------- the painted wall (canvas)
const WALL_W = 1024;
const WALL_H = 292;
function wallBase(g: CanvasRenderingContext2D): void {
  g.fillStyle = '#a8957f';
  g.fillRect(0, 0, WALL_W, WALL_H);
  const r = rng(77);
  for (let i = 0; i < 900; i++) {
    const v = 120 + Math.floor(r() * 70);
    g.fillStyle = `rgba(${v},${v - 12},${v - 26},0.35)`;
    g.fillRect(r() * WALL_W, r() * WALL_H, 2 + r() * 10, 2 + r() * 6);
  }
}
/** Paint one motif in slot `i`, `k` (0..1) of the way (it appears stroke by stroke as alpha). */
function paintMotif(g: CanvasRenderingContext2D, i: number, motif: Motif, k: number): void {
  const cx = (i + 0.5) * (WALL_W / SLOTS);
  const cy = WALL_H * 0.52;
  g.save();
  g.globalAlpha = Math.min(1, k);
  g.translate(cx, cy);
  const ochre = '#b5451b';
  const black = '#2b1d14';
  const brown = '#7a3b1a';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const ell = (x: number, y: number, rx: number, ry: number, rot = 0) => {
    g.beginPath();
    g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    g.fill();
  };
  const line = (pts: [number, number][], w: number) => {
    g.lineWidth = w;
    g.beginPath();
    pts.forEach(([x, y], j) => (j ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  };
  if (motif === 'hand' || motif === 'hand2') {
    // stencilled hand: spray around, the hand left bare
    const col = motif === 'hand' ? '181,69,27' : '120,40,20';
    const r = rng(i * 31 + 5);
    for (let n = 0; n < 380; n++) {
      const a = r() * Math.PI * 2;
      const d = 38 + r() * 30;
      g.fillStyle = `rgba(${col},${0.25 + r() * 0.4})`;
      g.fillRect(Math.cos(a) * d, Math.sin(a) * d * 1.2, 2.5, 2.5);
    }
    g.fillStyle = `rgba(${col},0.18)`;
    ell(0, 0, 62, 75);
    g.fillStyle = '#c9b49a';
    ell(0, 18, 26, 30);
    [-26, -12, 2, 16].forEach((x, j) => ell(x, -22 - (j === 1 || j === 2 ? 14 : 6), 7, 22));
    ell(32, 10, 7, 18, -0.8); // thumb
  } else if (motif === 'bison') {
    g.fillStyle = black;
    ell(0, 0, 46, 26);
    ell(-30, -14, 24, 22); // hump
    ell(-48, 4, 14, 12); // head
    g.strokeStyle = black;
    line([[-54, -6], [-62, -18]], 4);
    line([[-44, -8], [-40, -20]], 4);
    for (const x of [-28, -14, 18, 32]) line([[x, 18], [x, 44]], 6);
    g.fillStyle = brown;
    ell(6, -4, 26, 12);
  } else if (motif === 'horse') {
    g.fillStyle = brown;
    ell(0, 4, 42, 20);
    g.strokeStyle = brown;
    line([[-30, -4], [-46, -30]], 14);
    ell(-52, -36, 14, 9, 0.5);
    g.strokeStyle = black;
    line([[-40, -26], [-24, -2]], 5); // mane
    for (const x of [-24, -12, 18, 30]) line([[x, 18], [x + 2, 46]], 5);
    line([[40, 0], [52, 20]], 5);
  } else if (motif === 'deer') {
    g.fillStyle = ochre;
    ell(0, 6, 36, 16);
    g.strokeStyle = ochre;
    line([[-26, 0], [-38, -22]], 9);
    ell(-42, -28, 10, 7, 0.4);
    g.strokeStyle = black;
    line([[-42, -34], [-50, -62], [-60, -70]], 3);
    line([[-48, -54], [-38, -66]], 3);
    line([[-40, -34], [-30, -58], [-20, -64]], 3);
    for (const x of [-20, -10, 16, 26]) line([[x, 18], [x, 50]], 4);
  } else if (motif === 'mammoth') {
    g.fillStyle = brown;
    ell(0, 0, 48, 36);
    ell(-24, -24, 26, 20);
    g.strokeStyle = brown;
    line([[-44, -10], [-58, 14], [-52, 34]], 12); // trunk
    g.strokeStyle = '#efe3cf';
    line([[-40, 6], [-56, 18], [-62, 6]], 5); // tusk
    g.strokeStyle = black;
    for (const x of [-26, -10, 16, 30]) line([[x, 28], [x, 50]], 9);
  }
  g.restore();
}

export class CavePlay {
  readonly things: Interactable[] = [];
  private snack!: EraSnack;
  readonly machine: EraMachine;
  private readonly root = new THREE.Group();
  private readonly puff = puffTexture();
  private readonly particles: { s: THREE.Sprite; v: THREE.Vector3; life: number; max: number; up: boolean }[] = [];
  private t = 0;
  private born = 0;

  // family
  private readonly hunter: Folk;
  private readonly mother: Folk;
  private readonly grandpa: Folk;
  private readonly kids: Folk[] = [];
  /** More of the family (Telmo 2026-12-12: "coloca mais gente"): workers with a looping arm move, and a woodcutter. */
  private readonly workers: { f: Folk; arm: 'R' | 'L'; speed: number; amp: number; base: number }[] = [];
  private wood: { f: Folk; t: number } | null = null;
  private grandpaTalk = 0;
  private dance = 0;
  // fire
  private readonly flames: THREE.Mesh[] = [];
  /** The fires at the cave doors (always burning). */
  private readonly doorFlames: THREE.Mesh[] = [];
  private readonly doorGlows: THREE.Sprite[] = [];
  private readonly fireLight: THREE.PointLight;
  private striking = -1;
  // berries
  private readonly bushes: { berries: THREE.Group; regrow: number; x: number; z: number }[] = [];
  // painting
  private readonly wallCanvas: HTMLCanvasElement;
  private readonly wallTex: THREE.CanvasTexture;
  private readonly painting: { slot: number; motif: Motif; k: number }[] = [];
  // fishing
  private fish: { mesh: THREE.Group; t: number; x: number } | null = null;
  private nextFish = 2;
  /** Where the next fish jumps (x) and whether the water already rippled for it. */
  private fishX: number = FISHING.x;
  private rippled = false;
  private atBank = false;
  /** The fishing interactable's spot: it follows her along the bank. */
  private readonly fishSpot = new THREE.Vector3(FISHING.x, 0, FISHING.z);
  private readonly fishMesh: THREE.Group;
  private spear: { mesh: THREE.Mesh; t: number; to: THREE.Vector3 } | null = null;
  // flying artefacts
  private readonly flying: { g: THREE.Object3D; from: THREE.Vector3; t: number; done: () => void }[] = [];
  // the sleeping cave bear and the mammoth tusk
  private readonly sleeper: Sleeper;
  private bearWakeTalk = 0;

  constructor(
    scene: THREE.Scene,
    private readonly world: CaveWorld,
    private readonly ctx: GameCtx,
    hooks: MachineHooks,
  ) {
    registerSharedArt();
    scene.add(this.root);
    const obstacles = world.obstacles;
    // a treasure counted as found but missing from her bag (the page closed while it flew to her, or she came back to
    // this age after the machine kept it — Telmo 2026-12-12: "nem estão no terreno nem os tenho") goes back into the bag
    // (after the game has finished starting: giving an item while the level is still being built breaks the start)
    setTimeout(() => {
      for (const a of CAVE_ARTEFACTS) {
        if (this.hasArt(a) && ctx.bagCount(`art-${a}`) === 0) {
          ctx.give(`art-${a}`);
          ctx.stowCarried();
        }
      }
    }, 0);
    this.machine = new EraMachine(scene, obstacles, ctx, {
      at: CAVE_MACHINE,
      prefix: 'caves',
      arts: CAVE_ARTEFACTS.map((id) => ({ id, name: ART_NAME[id] })),
      coinWord: 'moedas',
      ...hooks,
    });
    this.things.push(...this.machine.things);

    // --- camp: tents, tusk arch, skin frame, the family
    this.buildCamp(obstacles);
    this.hunter = cavePerson({ fur: 0x8a5a34, skin: 0xd9a77c, hair: 0x2b1d14, beard: true });
    this.place(this.hunter, CAMP.x + 6, CAMP.z - 4, -2.2, obstacles);
    const spear = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2, 5), mat(0x8a6a44));
    spear.position.set(0, -0.62, -0.3);
    spear.rotation.x = Math.PI / 2.4;
    this.hunter.armR.add(spear);
    this.mother = cavePerson({ fur: 0xb07a4a, skin: 0xc68b5e, hair: 0x4a2a14, dress: true, long: true });
    this.place(this.mother, CAMP.x - 5, CAMP.z + 5, Math.PI * 0.8, obstacles);
    this.grandpa = cavePerson({ fur: 0x9c8a74, skin: 0xe0b18b, hair: 0xe9ecef, beard: true });
    this.grandpa.group.position.set(CAMP.x - 3.2, -0.55, CAMP.z - 1.8); // sitting on a log by the fire
    this.grandpa.group.rotation.y = Math.atan2(-(CAMP.x - (CAMP.x - 3.2)), -(CAMP.z - (CAMP.z - 1.8))) + Math.PI;
    this.grandpa.legL.rotation.x = this.grandpa.legR.rotation.x = -1.3;
    this.grandpa.legL.position.z = this.grandpa.legR.position.z = -0.3;
    this.grandpa.legL.position.y = this.grandpa.legR.position.y = 0.62;
    this.root.add(this.grandpa.group);
    obstacles.push(box(CAMP.x - 3.2, CAMP.z - 1.8, 0.9));
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 1.6, 8), mat(0x6b4f35));
    log.rotation.z = Math.PI / 2;
    log.rotation.y = this.grandpa.group.rotation.y;
    log.position.set(CAMP.x - 3.4, 0.25, CAMP.z - 2);
    this.root.add(log);
    for (let i = 0; i < 3; i++) {
      const k = cavePerson({ fur: [0x9a6a3a, 0xc08a5a, 0x7a5236][i], skin: [0xe0b18b, 0xc68b5e, 0xa8744e][i], hair: [0x8a4a1a, 0x2b1d14, 0x3b2414][i], dress: i === 1, long: i === 1, scale: 0.58 });
      this.root.add(k.group);
      this.kids.push(k);
    }
    this.things.push(
      {
        object: this.grandpa.group,
        position: this.grandpa.group.position.clone().setY(0),
        radius: 2.6,
        keepClear: 1.7,
        requiresClick: true,
        interact: () => this.story(),
      },
      {
        object: this.hunter.group,
        position: this.hunter.group.position.clone(),
        radius: 2.4,
        keepClear: 1.7,
        interact: () => this.greet(this.hunter, ['Olá! Estou a fazer uma lança para pescar.']),
      },
    );

    // --- fire
    this.fireLight = new THREE.PointLight(0xff9a3c, 0, 14, 1.5);
    this.fireLight.position.set(CAMP.x, 1.2, CAMP.z);
    this.root.add(this.fireLight);
    this.buildHearth(obstacles);
    // --- berries, basket, necklaces, drum
    this.buildBushes(obstacles);
    this.buildBasketAndMat(obstacles);
    this.buildDrum(obstacles);
    // --- the painted wall
    this.wallCanvas = document.createElement('canvas');
    this.wallCanvas.width = WALL_W;
    this.wallCanvas.height = WALL_H;
    this.wallTex = new THREE.CanvasTexture(this.wallCanvas);
    this.wallTex.colorSpace = THREE.SRGBColorSpace;
    this.buildWall();
    // --- the three treasures, sparkling, in plain sight
    this.placeTreasure('pedra', flintModel(), 3.6, CAMP.x, CAMP.z + 2.8);
    this.buildMorePeople(obstacles);
    this.placeTreasure('agulha', needleModel(), 3.4, SEW.x + 1.7, SEW.z - 0.6);
    this.sleeper = this.buildBear(obstacles);
    // old saves (before 2026-12-09): the bone flute and the stone lamp were treasures
    for (const k of ['art-flauta', 'art-lamparina']) if (ctx.bagCount(k) > 0) ctx.useUp(k, ctx.bagCount(k));
    // --- fishing
    this.fishMesh = fishModel(false);
    this.fishMesh.scale.setScalar(2.2);
    this.fishMesh.visible = false;
    this.buildFishing();
    // free food near where she arrives (erasnack.ts): her energy, now that the time machine is hidden away
    this.snack = new EraSnack(scene, obstacles, ctx, {
      kind: 'spit',
      toward: CAMP,
      energyFull: hooks.energyFull,
      tell: (l) => this.tell(l),
      ate: ['Carne assada na fogueira! Que bom! Energia cheia!'],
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
    this.ctx.setFlag(key, 1);
    this.tell(lines);
  }
  hasArt(a: ArtId): boolean {
    return this.flag(`caves:art:${a}`) > 0;
  }
  ready(): boolean {
    return this.machine.ready();
  }
  compassTarget(): THREE.Vector3 | null {
    return this.machine.compassTarget();
  }
  /** Is (x, z) near the lit fire? The wolves keep away from it (and from her while she is by it). */
  fireNear(x: number, z: number): boolean {
    if (this.lit() && Math.hypot(x - CAMP.x, z - CAMP.z) < 13) return true;
    return CLIFF.doors.some((d) => Math.hypot(x - (CLIFF.x - 2.4), z - (d - 1.6)) < 7); // the fires at the cave doors
  }
  private lit(): boolean {
    return this.flag('caves:fire') > 0;
  }
  private place(f: Folk, x: number, z: number, rotY: number, obstacles: Obstacle[]): void {
    f.group.position.set(x, 0, z);
    f.group.rotation.y = rotY;
    this.root.add(f.group);
    obstacles.push(box(x, z, 0.95));
  }
  private greet(f: Folk, lines: string[]): void {
    const k = `caves:hi:${lines[0].slice(0, 12)}`;
    if (this.flag(k)) return;
    f.armR.rotation.z = 2.4;
    setTimeout(() => (f.armR.rotation.z = 0), 1500);
    this.once(k, lines);
  }
  private burst(at: THREE.Vector3, n: number, color: number, speed = 2, size = 0.4, up = false): void {
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.puff, color, transparent: true, depthWrite: false }));
      s.position.copy(at);
      s.scale.setScalar(size);
      this.root.add(s);
      const a = Math.random() * Math.PI * 2;
      this.particles.push({ s, v: new THREE.Vector3(Math.cos(a) * speed * Math.random(), speed * (0.5 + Math.random()), Math.sin(a) * speed * Math.random()), life: 0, max: 0.7 + Math.random() * 0.6, up });
    }
  }
  /** An artefact flies into her hands: bag + flag + fanfare + how many are left. */
  private award(a: ArtId, obj: THREE.Object3D): void {
    if (this.hasArt(a)) return;
    this.ctx.setFlag(`caves:art:${a}`, 1);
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
        [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.2, 'triangle', 0.06));
        const n = CAVE_ARTEFACTS.filter((x) => this.hasArt(x)).length;
        const left = CAVE_ARTEFACTS.length - n;
        this.tell([
          `Encontraste um tesouro: ${ART_NAME[a]}!`,
          ART_FACT[a],
          left > 0 ? `Já tens ${n === 1 ? 'um' : 'dois'}. Falta${left > 1 ? 'm' : ''} ${left === 1 ? 'um' : 'dois'}!` : 'Já tens os três tesouros! Vamos à máquina do tempo!',
        ]);
      },
    });
  }

  // ------------------------------------------------------------------ camp
  private buildCamp(obstacles: Obstacle[]): void {
    this.buildCliff(obstacles);
    // mammoth-tusk arch at the camp's entrance (towards her arrival, −X)
    const ivory = mat(0xfff3d6);
    for (const s of [-1, 1]) {
      const tusk = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.16, 8, 16, Math.PI * 0.55), ivory);
      tusk.position.set(CAMP.x - 13, 0, CAMP.z + s * 1.6);
      tusk.rotation.set(0, 0, s > 0 ? Math.PI * 0.45 : Math.PI * 0.0);
      tusk.rotation.y = Math.PI / 2;
      tusk.castShadow = true;
      this.root.add(tusk);
      obstacles.push(box(CAMP.x - 13, CAMP.z + s * 2.6, 0.35));
    }
    // skin stretched on a frame (the mother scrapes it)
    const frame = new THREE.Group();
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2, 5), mat(0x6b4f35));
      post.position.set(s * 0.9, 1, 0);
      frame.add(post);
    }
    const hide = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.3), mat(0xd9b48a, { side: THREE.DoubleSide }));
    hide.position.y = 1.2;
    frame.add(hide);
    frame.position.set(CAMP.x - 6.2, 0, CAMP.z + 3.3);
    frame.rotation.y = 0.6;
    this.root.add(frame);
    obstacles.push(box(CAMP.x - 6.2, CAMP.z + 3.3, 0.8));
    addNoSpawnZone({ minX: CAMP.x - 14, maxX: CAMP.x + 13, minZ: CAMP.z - 12, maxZ: CAMP.z + 9 });
  }

  // ------------------------------------------------------------------ more people
  private sit(f: Folk, x: number, z: number, rotY: number, obstacles: Obstacle[]): void {
    f.group.position.set(x, -0.55, z);
    f.group.rotation.y = rotY;
    f.legL.rotation.x = f.legR.rotation.x = -1.3;
    f.legL.position.z = f.legR.position.z = -0.3;
    f.legL.position.y = f.legR.position.y = 0.62;
    this.root.add(f.group);
    obstacles.push(box(x, z, 0.85));
  }
  private buildMorePeople(obstacles: Obstacle[]): void {
    const face = (fx: number, fz: number, tx: number, tz: number) => Math.atan2(-(tx - fx), -(tz - fz));
    // the grandmother sewing furs on a log by the river path, a pile of furs and a drying frame beside her
    const gran = cavePerson({ fur: 0x8f7a62, skin: 0xd9a77c, hair: 0xdfe3e6, dress: true, long: true });
    this.sit(gran, SEW.x, SEW.z, face(SEW.x, SEW.z, SEW.x + 3, SEW.z - 2), obstacles);
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 1.4, 8), mat(0x6b4f35));
    log.rotation.z = Math.PI / 2;
    log.rotation.y = gran.group.rotation.y;
    log.position.set(SEW.x, 0.25, SEW.z);
    this.root.add(log);
    for (let k = 0; k < 4; k++) {
      const pelt = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 5), mat([0xa47148, 0xd9b48a, 0x7a5236, 0xc49a6c][k]));
      pelt.scale.set(1, 0.14, 0.75);
      pelt.position.set(SEW.x - 1.5, 0.08 + k * 0.1, SEW.z + 0.9);
      pelt.rotation.y = k * 0.7;
      this.root.add(pelt);
    }
    const frame = new THREE.Group();
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2, 5), mat(0x6b4f35));
      post.position.set(s * 0.9, 1, 0);
      frame.add(post);
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2, 5), mat(0x6b4f35));
    bar.rotation.z = Math.PI / 2;
    bar.position.y = 1.9;
    frame.add(bar);
    const hide = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.2), mat(0xc49a6c, { side: THREE.DoubleSide }));
    hide.position.y = 1.25;
    frame.add(hide);
    frame.position.set(SEW.x - 2.6, 0, SEW.z - 2);
    frame.rotation.y = 0.9;
    this.root.add(frame);
    obstacles.push(box(SEW.x - 2.6, SEW.z - 2, 0.8));
    this.workers.push({ f: gran, arm: 'R', speed: 4, amp: 0.35, base: -1.1 });
    this.things.push({
      object: gran.group,
      position: new THREE.Vector3(SEW.x, 0, SEW.z),
      radius: 2.6,
      keepClear: 1.7,
      interact: () => this.greet(gran, ['Olá! Sou a avó.', 'Estou a coser peles para fazer roupa quentinha.']),
    });
    addNoSpawnZone({ minX: SEW.x - 4, maxX: SEW.x + 4, minZ: SEW.z - 4, maxZ: SEW.z + 3 });

    // at the cliff: a young man knapping stone at the first fire, a mother with her baby at the second
    const X = CLIFF.x;
    const knap = cavePerson({ fur: 0x6e4a2c, skin: 0xc68b5e, hair: 0x1f150e, beard: false });
    this.sit(knap, X - 3.4, CLIFF.doors[0] - 3.6, face(X - 3.4, CLIFF.doors[0] - 3.6, X - 2.4, CLIFF.doors[0] - 1.6), obstacles);
    this.workers.push({ f: knap, arm: 'R', speed: 9, amp: 0.5, base: -0.9 });
    const chips = mat(0x6e7073);
    for (let k = 0; k < 5; k++) {
      const c = new THREE.Mesh(new THREE.DodecahedronGeometry(0.07, 0), chips);
      c.position.set(X - 3.0 + (k % 3) * 0.2, 0.05, CLIFF.doors[0] - 3.0 + k * 0.1);
      this.root.add(c);
    }
    const mum = cavePerson({ fur: 0xa06a40, skin: 0xd9a77c, hair: 0x5a3418, dress: true, long: true });
    this.sit(mum, X - 3.4, CLIFF.doors[1] - 3.8, face(X - 3.4, CLIFF.doors[1] - 3.8, X - 2.4, CLIFF.doors[1] - 1.6), obstacles);
    const baby = new THREE.Group();
    const wrap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), mat(0xd9b48a));
    wrap.scale.set(1, 0.8, 1.5);
    baby.add(wrap);
    const bh = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), mat(0xe0b18b));
    bh.position.set(0, 0.08, -0.25);
    baby.add(bh);
    baby.position.set(0, 1.25, -0.3);
    mum.body.add(baby);
    mum.armL.rotation.x = mum.armR.rotation.x = -1.2;
    this.workers.push({ f: mum, arm: 'L', speed: 1.6, amp: 0.12, base: -1.2 });
    this.things.push({
      object: mum.group,
      position: new THREE.Vector3(X - 3.4, 0, CLIFF.doors[1] - 3.8),
      radius: 2.4,
      keepClear: 1.7,
      interact: () => this.greet(mum, ['Chiu… o bebé está a dormir.']),
    });

    // a woodcutter carrying a bundle of branches from the trees to the camp and back
    const wc = cavePerson({ fur: 0x7a5a3a, skin: 0xb07a52, hair: 0x2b1d14, beard: true });
    const bundle = new THREE.Group();
    for (let k = 0; k < 5; k++) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 5), mat(0x5c3d24));
      b.rotation.z = Math.PI / 2;
      b.position.set(0, (k % 2) * 0.09, (k - 2) * 0.08);
      bundle.add(b);
    }
    bundle.position.set(0, 1.75, 0.05);
    wc.body.add(bundle);
    wc.armL.rotation.x = wc.armR.rotation.x = -2.6;
    this.root.add(wc.group);
    this.wood = { f: wc, t: 0 };
    // the woodpile at the camp end of his path
    for (let k = 0; k < 7; k++) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.4, 5), mat(0x5c3d24));
      b.rotation.z = Math.PI / 2;
      b.rotation.y = 0.4;
      b.position.set(CAMP.x - 9 + (k % 3) * 0.05, 0.08 + Math.floor(k / 3) * 0.14, CAMP.z - 8 + (k % 3) * 0.16);
      this.root.add(b);
    }
    obstacles.push(box(CAMP.x - 9, CAMP.z - 8, 0.7, 0.5));
  }

  // ------------------------------------------------------------------ the family's caves
  /**
   * A rock cliff behind the camp with three cave mouths (their homes), a fire burning at each door (Telmo 2026-12-09:
   * "cavernas nas rochas a servir de casa com fogo à porta"). She can step into a mouth: inside, a bed of furs.
   */
  private buildCliff(obstacles: Obstacle[]): void {
    const X = CLIFF.x;
    const DEPTH = 9;
    const HW = 1.9; // half width of a mouth
    const MH = 3.0; // mouth height
    const IN = 3.4; // how deep the cave goes
    const heightAt = (z: number) => 6.5 + Math.sin(z * 0.23) * 1.2 + Math.sin(z * 0.61 + 1) * 0.6;
    // one rough rock face with the three homes dug into it (rockface.ts; no boxes — Telmo 2026-12-12)
    const cliff = rockFace({
      x: X,
      facing: -1,
      z0: CLIFF.z0 - 4,
      z1: CLIFF.z1 + 4,
      height: heightAt,
      capDepth: DEPTH + 2,
      niches: CLIFF.doors.map((d) => ({ z: d, hw: HW + 0.5, h: MH + 0.4, depth: IN + 0.4, flat: 0.5 })),
      seed: 7,
    });
    this.root.add(cliff.mesh);
    obstacles.push(...cliff.obstacles);
    for (const d of CLIFF.doors) {
      // a bed of furs and a few bones inside
      const bed = new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 5), mat(0xa47148));
      bed.scale.set(1.1, 0.18, 0.75);
      bed.position.set(X + IN - 1.1, 0.12, d + 0.4);
      this.root.add(bed);
      const bed2 = new THREE.Mesh(new THREE.SphereGeometry(0.7, 8, 5), mat(0xd9b48a));
      bed2.scale.set(1, 0.16, 0.8);
      bed2.position.set(X + IN - 1.0, 0.16, d - 0.6);
      this.root.add(bed2);
      // the fire at the door (always burning: it keeps them warm and the animals away)
      const fx = X - 2.4;
      const fz = d - 1.6;
      const stone = mat(0x6e7073);
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2;
        const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), stone);
        s.position.set(fx + Math.cos(a) * 0.62, 0.12, fz + Math.sin(a) * 0.62);
        this.root.add(s);
      }
      const wood = mat(0x5c3d24);
      for (let k = 0; k < 3; k++) {
        const l = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.9, 6), wood);
        l.rotation.z = Math.PI / 2 - 0.5;
        l.rotation.y = (k / 3) * Math.PI;
        l.position.set(fx, 0.25, fz);
        this.root.add(l);
      }
      const cols = [0xffd43b, 0xff922b, 0xff6b3b];
      for (let k = 0; k < 4; k++) {
        const f = new THREE.Mesh(new THREE.ConeGeometry(0.2 - k * 0.03, 0.75 - k * 0.08, 7), new THREE.MeshBasicMaterial({ color: cols[k % 3], transparent: true, opacity: 0.9 }));
        f.position.set(fx + (k - 1.5) * 0.11, 0.48, fz + ((k * 5) % 3 - 1) * 0.1);
        this.root.add(f);
        this.doorFlames.push(f);
      }
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff9a3c, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
      glow.position.set(fx, 0.9, fz);
      glow.scale.setScalar(3.2);
      this.root.add(glow);
      this.doorGlows.push(glow);
      obstacles.push(box(fx, fz, 0.75, 0.5));
    }
    addNoSpawnZone({ minX: X - 4, maxX: X + DEPTH + 4, minZ: CLIFF.z0 - 5, maxZ: CLIFF.z1 + 5 });
  }

  // ------------------------------------------------------------------ hearth
  private buildHearth(obstacles: Obstacle[]): void {
    const stone = mat(0x7d7f82);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), stone);
      s.position.set(CAMP.x + Math.cos(a) * 1.0, 0.15, CAMP.z + Math.sin(a) * 1.0);
      this.root.add(s);
    }
    const wood = mat(0x5c3d24);
    for (let i = 0; i < 4; i++) {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.2, 6), wood);
      l.rotation.z = Math.PI / 2 - 0.5;
      l.rotation.y = (i / 4) * Math.PI;
      l.position.set(CAMP.x, 0.3, CAMP.z);
      this.root.add(l);
    }
    const cols = [0xffd43b, 0xff922b, 0xff6b3b];
    for (let i = 0; i < 5; i++) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.25 - i * 0.03, 0.9 - i * 0.08, 7), new THREE.MeshBasicMaterial({ color: cols[i % 3], transparent: true, opacity: 0.9 }));
      f.position.set(CAMP.x + (i - 2) * 0.12, 0.55, CAMP.z + ((i * 7) % 3 - 1) * 0.12);
      this.root.add(f);
      this.flames.push(f);
    }
    obstacles.push(box(CAMP.x, CAMP.z, 1.2, 0.5));
    // roasting stick (tap = a roasted fish for 1 shell, when the fire burns)
    const stand = new THREE.Group();
    for (const s of [-1, 1]) {
      const y = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 5), wood);
      y.position.set(s * 0.6, 0.55, 0);
      stand.add(y);
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.4, 5), wood);
    bar.rotation.z = Math.PI / 2;
    bar.position.y = 1.05;
    stand.add(bar);
    const fishes = fishModel(true);
    fishes.position.set(0, 0.85, 0);
    fishes.rotation.y = Math.PI / 2;
    stand.add(fishes);
    stand.position.set(CAMP.x + 1.9, 0, CAMP.z + 1.3);
    stand.rotation.y = -0.6;
    this.root.add(stand);
    this.things.push(
      {
        object: this.flames[0],
        position: new THREE.Vector3(CAMP.x, 0, CAMP.z),
        radius: 2.9, // the 1.2 m hearth box stops her ~1.65 m out (~2.3 m at its corners)
        interact: () => this.atFire(),
      },
      {
        object: stand,
        position: stand.position.clone(),
        radius: 2,
        requiresClick: true,
        interact: () => {
          if (!this.lit()) {
            this.tell(['Primeiro é preciso acender a fogueira!']);
            return false;
          }
          if (this.ctx.coins() < ROAST_COST) {
            tone(200, 0, 0.2, 'triangle', 0.04);
            this.tell(['Um peixe assado custa uma moeda.']);
            return false;
          }
          this.ctx.addCoins(-ROAST_COST);
          this.ctx.give('assado');
          this.tell(['Um peixe assado! Toca nele para comer.']);
          return true;
        },
      },
    );
  }
  private atFire(): void {
    if (!this.lit()) {
      if (this.striking >= 0) return;
      this.striking = 0; // three strikes, sparks, then flames (update)
      this.once('caves:strike', ['Bate as pedras para fazer faíscas!']);
      return;
    }
    if (this.ctx.owns('peixe')) {
      this.ctx.useUp('peixe');
      this.ctx.give('assado');
      noise(0.8, 2500, 0.1);
      this.tell(['O peixe ficou assado! Toca nele para comer.']);
      return;
    }
    feel('rest');
    this.once('caves:warm', ['Que quentinho!']);
  }

  // ------------------------------------------------------------------ berries, basket, necklace, drum
  private buildBushes(obstacles: Obstacle[]): void {
    const leaf = mat(0x3d6b45);
    const berry = mat(0x5c2a7a, { roughness: 0.4 });
    BERRY_BUSHES.forEach((b, i) => {
      const g = new THREE.Group();
      const r = rng(i + 3);
      for (let k = 0; k < 5; k++) {
        const s = new THREE.Mesh(new THREE.SphereGeometry(0.6 + r() * 0.25, 8, 6), leaf);
        s.position.set((r() - 0.5) * 1.1, 0.55 + r() * 0.35, (r() - 0.5) * 1.1);
        s.castShadow = true;
        g.add(s);
      }
      const berries = new THREE.Group();
      for (let k = 0; k < 14; k++) {
        const s = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 4), berry);
        const a = r() * Math.PI * 2;
        s.position.set(Math.cos(a) * 0.85, 0.45 + r() * 0.8, Math.sin(a) * 0.85);
        berries.add(s);
      }
      g.add(berries);
      g.position.set(b.x, 0, b.z);
      this.root.add(g);
      obstacles.push(box(b.x, b.z, 0.9, 1.5));
      const bush = { berries, regrow: 0, x: b.x, z: b.z };
      this.bushes.push(bush);
      this.things.push({
        object: g,
        position: new THREE.Vector3(b.x, 0, b.z),
        radius: 2.2,
        interact: () => {
          if (bush.regrow > 0) return;
          bush.regrow = 60;
          berries.visible = false;
          this.ctx.give('bagas');
          tone(990, 0, 0.06, 'triangle', 0.04);
          if (!this.flag('caves:berry')) {
            this.ctx.setFlag('caves:berry', 1);
            this.tell(['Bagas!', 'Leva-as ao cesto do acampamento.']);
          }
        },
      });
    });
  }
  private buildBasketAndMat(obstacles: Obstacle[]): void {
    // basket beside the mother
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.38, 0.55, 12, 1, true), mat(0xc9a26b, { side: THREE.DoubleSide }));
    basket.position.set(CAMP.x - 3.2, 0.28, CAMP.z + 6.2);
    this.root.add(basket);
    const inside = new THREE.Group();
    inside.position.copy(basket.position).setY(0.4);
    this.root.add(inside);
    obstacles.push(box(basket.position.x, basket.position.z, 0.5, 0.6));
    this.things.push({
      object: basket,
      position: basket.position.clone().setY(0),
      radius: 2,
      interact: () => {
        const n = this.ctx.bagCount('bagas');
        if (n <= 0) {
          this.greet(this.mother, ['Olá! Estou a preparar uma pele para fazer roupa.', 'Apanhas bagas para nós? Põe-nas aqui no cesto.']);
          return;
        }
        this.ctx.useUp('bagas', n);
        this.ctx.addCoins(BERRY_REWARD * n);
        this.burst(basket.position.clone().setY(0.8), 6, 0x9775fa, 1, 0.3);
        tone(784, 0, 0.1, 'triangle', 0.05);
        tone(988, 0.1, 0.14, 'triangle', 0.05);
        feel('kind');
        for (let k = 0; k < Math.min(n * 4, 12); k++) {
          const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), mat(0x5c2a7a));
          b.position.set((Math.random() - 0.5) * 0.6, Math.random() * 0.1, (Math.random() - 0.5) * 0.6);
          inside.add(b);
        }
        this.tell([`Obrigada pelas bagas! Toma ${BERRY_REWARD * n} moedas.`]);
      },
    });
    // the mother's skin mat with necklaces of shells and teeth
    const matSkin = new THREE.Mesh(new THREE.CircleGeometry(0.9, 14), mat(0xd9b48a));
    matSkin.rotation.x = -Math.PI / 2;
    matSkin.position.set(CAMP.x - 7.4, 0.03, CAMP.z + 6.4);
    this.root.add(matSkin);
    for (let k = 0; k < 2; k++) {
      const n = necklaceModel();
      n.scale.setScalar(1.4);
      n.position.set(matSkin.position.x + (k - 0.5) * 0.7, 0.2, matSkin.position.z);
      this.root.add(n);
    }
    this.things.push({
      object: matSkin,
      position: matSkin.position.clone().setY(0),
      radius: 1.8,
      requiresClick: true,
      interact: () => {
        if (this.ctx.worn().neck === 'era-colar') {
          this.tell(['Já tens um colar de conchas!']);
          return false;
        }
        if (this.ctx.coins() < NECKLACE_COST) {
          tone(200, 0, 0.2, 'triangle', 0.04);
          this.tell(['Um colar de conchas e dentes custa três moedas.']);
          return false;
        }
        this.ctx.addCoins(-NECKLACE_COST);
        this.ctx.wear('neck', 'era-colar');
        feel('shop');
        [659, 784, 988].forEach((f, i) => tone(f, i * 0.09, 0.15, 'triangle', 0.05));
        this.tell(['Que colar tão bonito!']);
        return true;
      },
    });
  }
  private buildDrum(obstacles: Obstacle[]): void {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.4, 0.7, 14, 1, true), mat(0x8a5a34, { side: THREE.DoubleSide }));
    body.position.y = 0.35;
    g.add(body);
    const skin = new THREE.Mesh(new THREE.CircleGeometry(0.45, 14), mat(0xe9d3b0));
    skin.rotation.x = -Math.PI / 2;
    skin.position.y = 0.7;
    g.add(skin);
    g.position.set(CAMP.x + 3.5, 0, CAMP.z + 6);
    this.root.add(g);
    obstacles.push(box(g.position.x, g.position.z, 0.5, 0.7));
    this.things.push({
      object: g,
      position: g.position.clone(),
      radius: 1.8,
      requiresClick: true,
      interact: () => {
        if (this.dance > 1) return false;
        [0, 0.3, 0.6, 0.75, 0.9, 1.2, 1.5, 1.65, 1.8].forEach((d, i) => setTimeout(() => boom(i % 3), d * 1000));
        this.dance = 4;
        skin.scale.setScalar(1);
        feel('play');
        this.once('caves:drum', ['Bum, bum! Os meninos dançam!']);
        return false; // nothing to pay, no seat
      },
    });
  }

  // ------------------------------------------------------------------ the grandfather's story
  private story(): boolean {
    if (this.grandpaTalk > 0) return false;
    this.grandpaTalk = 7;
    const first = !this.flag('caves:story');
    this.ctx.setFlag('caves:story', 1);
    const tales = [
      ['Há muito tempo, os mamutes eram os maiores animais do vale.', 'Tinham pelo comprido para não terem frio!'],
      ['Pintamos os animais na parede da gruta.', 'Assim lembramo-nos deles no inverno.'],
      ['O fogo dá-nos luz e calor.', 'E os lobos têm medo dele!'],
    ];
    const tale = tales[Math.floor(this.t) % tales.length];
    this.tell(first ? [`Olá, ${this.ctx.isBoy() ? 'pequenino' : 'pequenina'}! Senta-te ao pé do fogo.`, ...tales[0]] : tale);
    setTimeout(fluteTune, first ? 8000 : 300);
    return false;
  }

  // ------------------------------------------------------------------ treasures
  private readonly treasures: { g: THREE.Group; glint: THREE.Group; id: ArtId; y: number }[] = [];
  /** A treasure lying in plain sight with golden sparkles: walking up to it (or tapping it) = it's hers. */
  private placeTreasure(id: ArtId, model: THREE.Object3D, scale: number, x: number, z: number, y = 0, canTake: () => boolean = () => true): THREE.Group {
    const g = new THREE.Group();
    model.scale.setScalar(scale);
    g.add(model);
    const glint = glints(0.55, 0.5);
    g.add(glint);
    g.position.set(x, y, z);
    this.root.add(g);
    g.visible = !this.hasArt(id);
    this.treasures.push({ g, glint, id, y });
    this.things.push({
      object: g,
      position: new THREE.Vector3(x, 0, z),
      radius: 1.7,
      interact: () => {
        if (this.hasArt(id) || !canTake()) return;
        glint.removeFromParent();
        this.award(id, g);
      },
    });
    return g;
  }

  // ------------------------------------------------------------------ the sleeping cave bear + the mammoth tusk
  private buildBear(obstacles: Obstacle[]): Sleeper {
    const rig = caveBear();
    rig.root.position.set(BEAR.x, 0, BEAR.z);
    rig.root.rotation.y = Math.PI / 2; // faces +X
    this.root.add(rig.root);
    obstacles.push({ minX: BEAR.x - 2, maxX: BEAR.x + 3.3, minZ: BEAR.z - 1.4, maxZ: BEAR.z + 1.4, height: 1.9 });
    // its den: big rocks behind and round it, open towards +X
    const rock = mat(0x8d8174);
    const rockDark = mat(0x766b5f);
    const rr = rng(61);
    const rocks: [number, number, number][] = [
      [-4.2, 0, 3.2], [-3.6, -3, 2.6], [-3.6, 3, 2.6], [-1.2, -3.8, 2.0], [-1.2, 3.8, 2.0], [-2.6, 0, 2.4],
    ];
    for (const [dx, dz, sz] of rocks) {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(sz, 0), rr() > 0.5 ? rock : rockDark);
      m.position.set(BEAR.x + dx, sz * 0.55, BEAR.z + dz);
      m.rotation.set(rr(), rr(), rr());
      m.castShadow = true;
      this.root.add(m);
      obstacles.push({ minX: BEAR.x + dx - sz * 0.75, maxX: BEAR.x + dx + sz * 0.75, minZ: BEAR.z + dz - sz * 0.75, maxZ: BEAR.z + dz + sz * 0.75 });
    }
    // old mammoth bones scattered in front of the den
    const bone = mat(0xefe3c8);
    for (let i = 0; i < 6; i++) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.9 + rr() * 0.6, 6), bone);
      b.rotation.set(Math.PI / 2, rr() * Math.PI, 0);
      b.position.set(BEAR.x + 3.5 + rr() * 4, 0.1, BEAR.z - 3 + rr() * 6);
      this.root.add(b);
    }
    addNoSpawnZone({ minX: BEAR.x - 8, maxX: TUSK.x + 4, minZ: BEAR.z - 7, maxZ: BEAR.z + 7 });
    const sleeper = new Sleeper({
      rig: { root: rig.root, head: rig.head, lids: rig.lids, jaw: rig.jaw, chest: rig.chest },
      at: { x: (BEAR.x + TUSK.x) / 2, z: (BEAR.z + TUSK.z) / 2 },
      zone: 13,
      headDown: 0.3,
      headUp: -0.25,
      voice: 95,
      ctx: this.ctx,
      onWake: () => {
        this.bearWakeTalk++;
        const still = this.ctx.isBoy() ? 'quietinho' : 'quietinha';
        this.tell(
          this.bearWakeTalk === 1
            ? ['Ups! O urso acordou!', `Só podes andar quando ele ressona. Quando ele parar, fica ${still}!`]
            : this.bearWakeTalk % 2
              ? [`Acordou outra vez! Quando ele parar de ressonar, fica ${still}!`]
              : ['Acordou! Tenta outra vez!'],
        );
      },
    });
    if (this.hasArt('mamute')) sleeper.deep = true;
    this.placeTreasure('mamute', tuskModel(), 3.2, TUSK.x, TUSK.z, 0, () => {
      if (sleeper.phase === 'awake') return false;
      sleeper.deep = true; // got it: it sleeps soundly now
      return true;
    });
    return sleeper;
  }

  // ------------------------------------------------------------------ painting
  private buildWall(): void {
    const w = CAVE.z1 - CAVE.z0 - 4;
    const h = w * (WALL_H / WALL_W);
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: this.wallTex, roughness: 0.95 }));
    plane.position.set(this.world.wallX, 0.5 + h / 2, (CAVE.z0 + CAVE.z1) / 2);
    plane.rotation.y = Math.PI / 2; // faces +X (the cave's mouth)
    this.root.add(plane);
    this.redrawWall();
    for (let i = 0; i < SLOTS; i++) {
      if (OLD.includes(i)) continue;
      // canvas x → world z: the plane faces +X, so canvas left is at +z… (rotation π/2: local +x → world −z)
      const z = plane.position.z + w / 2 - ((i + 0.5) / SLOTS) * w;
      this.things.push({
        object: plane,
        position: new THREE.Vector3(this.world.wallX + 0.9, 0, z),
        radius: 1.25,
        interact: () => this.paint(i),
      });
    }
  }
  private painted(): number {
    let n = 0;
    for (let i = 0; i < SLOTS; i++) if (!OLD.includes(i) && this.flag(`caves:paint:${i}`) > 0) n++;
    return n;
  }
  private redrawWall(): void {
    const g = this.wallCanvas.getContext('2d')!;
    wallBase(g);
    for (let i = 0; i < SLOTS; i++) {
      const anim = this.painting.find((p) => p.slot === i);
      if (OLD.includes(i)) paintMotif(g, i, MOTIFS[i], 0.85);
      else if (anim) paintMotif(g, i, anim.motif, anim.k);
      else if (this.flag(`caves:paint:${i}`) > 0) paintMotif(g, i, MOTIFS[this.flag(`caves:paint:${i}`) - 1], 1);
    }
    this.wallTex.needsUpdate = true;
  }
  private paint(i: number): void {
    if (this.flag(`caves:paint:${i}`) > 0 || this.painting.some((p) => p.slot === i)) return;
    const order: Motif[] = ['hand', 'bison', 'horse', 'deer', 'mammoth', 'hand2'];
    const motif = order[this.painted() % order.length];
    this.ctx.setFlag(`caves:paint:${i}`, MOTIFS.indexOf(motif) + 1);
    this.painting.push({ slot: i, motif, k: 0 });
    noise(1.2, 3500, 0.05, 2); // brush / blowing ochre
    const names: Record<Motif, string> = { hand: 'a tua mão', hand2: 'a tua mão', bison: 'um bisonte', horse: 'um cavalo', deer: 'um veado', mammoth: 'um mamute' };
    const n = this.painted();
    if (n === 1) this.tell(['Pintaste ' + names[motif] + '!', 'As pessoas pintavam com terra vermelha e carvão.']);
    else if (n === PAINT_NEED && !this.flag('caves:paintpaid')) {
      this.ctx.setFlag('caves:paintpaid', 1);
      this.ctx.addCoins(PAINT_REWARD);
      this.tell(['Que pintura tão bonita!', `Ganhaste ${PAINT_REWARD} moedas.`]);
    } else this.tell(['Pintaste ' + names[motif] + '!']);
  }
  // ------------------------------------------------------------------ fishing
  private buildFishing(): void {
    const rock = mat(0x8f9499);
    for (let k = 0; k < 3; k++) {
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 0.3, 8), rock);
      r.position.set(FISHING.x - 1.6 + k * 1.6, 0.12, FISHING.z + (k % 2) * 0.4);
      this.root.add(r);
    }
    // she has to hit the fish itself (Telmo 2026-12-12); it flies slowly (FISH_AIR) so she can
    this.root.add(this.fishMesh);
    this.things.push({
      object: this.fishMesh,
      position: this.fishSpot,
      radius: 3,
      requiresClick: true,
      interact: () => {
        this.throwSpear();
        return false;
      },
    });
  }
  private throwSpear(): void {
    if (this.spear) return;
    const to = this.fish ? this.fishMesh.position.clone() : new THREE.Vector3(this.ctx.player.x, 0, RIVER.z0 + 2);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.8, 5), mat(0x8a6a44));
    m.position.copy(this.ctx.player).setY(1.3);
    this.root.add(m);
    this.spear = { mesh: m, t: 0, to };
    noise(0.3, 1200, 0.08);
    if (this.fish && this.fish.t > 0.05 && this.fish.t < FISH_AIR - 0.05) {
      // caught! (it lands in her hands — no harm shown: it just flops into her bag)
      this.fish = null;
      this.fishMesh.visible = false;
      this.ctx.give('peixe');
      [784, 988, 1175].forEach((f, i) => tone(f, i * 0.08, 0.12, 'triangle', 0.05));
      this.burst(to, 8, 0xd0ebff, 1.6, 0.35);
      this.tell(this.flag('caves:fish') ? ['Mais um peixe!'] : ['Apanhaste um peixe!', 'Leva-o à fogueira para o assar.']);
      this.ctx.setFlag('caves:fish', 1);
    } else this.tell(['Quase! Espera que o peixe salte.']);
  }

  // ------------------------------------------------------------------ Nara's hints (eraguide.ts asks)
  hint(): string | null {
    const opts: string[] = [];
    const still = this.ctx.isBoy() ? 'quietinho' : 'quietinha';
    const where: Record<ArtId, string> = {
      pedra: 'Há um tesouro a brilhar ao pé da fogueira!',
      agulha: 'Há um tesouro a brilhar ao pé da minha avó, que está a coser peles perto do rio!',
      mamute: `O dente de mamute está ao pé do urso a dormir! Só andas quando ele ressona. Quando ele parar, fica ${still}!`,
    };
    const missing = CAVE_ARTEFACTS.filter((a) => !this.hasArt(a));
    if (missing.length && !this.ready()) return where[missing[Math.floor(Math.random() * missing.length)]];
    if (!this.lit()) opts.push('A fogueira está apagada. Bate as pedras para fazer fogo!');
    opts.push('O meu avô conta histórias ao pé do fogo. Toca nele!');
    if (this.painted() < PAINT_NEED) opts.push('Vamos pintar a parede da gruta? É ali, nas rochas!');
    if (!this.flag('caves:fish')) opts.push('No rio há peixes que saltam!');
    opts.push('Apanha bagas e leva-as ao cesto da minha mãe!');
    if (this.ready()) return 'Já tens tudo! Vamos à máquina do tempo!';
    return opts[Math.floor(Math.random() * opts.length)];
  }

  // ------------------------------------------------------------------ frame
  update(dt: number, paused: boolean): void {
    this.t += dt;
    this.born += dt;
    this.flushTell(paused);
    this.machine.update(dt, paused);
    this.snack.update(dt);
    const p = this.ctx.player;

    if (this.born > 2.5) this.once('caves:arrived', ['Há muitos milhares de anos!', 'As pessoas viviam em grutas e vestiam peles.']);
    if (this.born > 4)
      this.once('caves:goal', ['Aqui a máquina do tempo também precisa de cem moedas e de três tesouros:', 'uma pedra lascada, uma agulha de osso e um dente de mamute.']);
    if (!this.hasArt('mamute') && this.near(TUSK.x, TUSK.z, 22))
      this.once('caves:bear', ['Chiu! Um urso das cavernas a dormir!', 'Ao pé dele há um dente de mamute. É um tesouro!', `Só podes andar quando ele ressona. Quando ele parar, fica ${this.ctx.isBoy() ? 'quietinho' : 'quietinha'}!`]);
    this.sleeper.update(dt, paused);
    if (this.near(CAMP.x, CAMP.z, 14)) this.once('caves:camp', ['O acampamento da família!', 'Olá! Olá!']);
    if (this.near((CAVE.back + CAVE.front) / 2, (CAVE.z0 + CAVE.z1) / 2, 11)) this.once('caves:cave', ['Uma gruta com pinturas!', 'Toca na parede para pintares também.']);
    if (this.near(FISHING.x, FISHING.z, 4)) this.once('caves:river', ['Quando o peixe saltar, toca nele!']);

    // fire: striking the stones (three sparks), then it catches
    if (this.striking >= 0) {
      const before = this.striking;
      this.striking += dt;
      for (const at of [0.3, 1.0, 1.7]) {
        if (before < at && this.striking >= at) {
          tone(2400, 0, 0.04, 'square', 0.05); // click of flint
          this.burst(new THREE.Vector3(CAMP.x, 0.5, CAMP.z), 6, 0xffd43b, 1.8, 0.18, true);
        }
      }
      if (this.striking > 2.4) {
        this.striking = -1;
        this.ctx.setFlag('caves:fire', 1);
        noise(1.5, 500, 0.2);
        this.tell(['Fogo! Conseguiste!', 'Os lobos têm medo do fogo.']);
      }
    }
    const lit = this.lit();
    this.flames.forEach((f, i) => {
      f.visible = lit;
      f.scale.set(1, 0.8 + Math.abs(Math.sin(this.t * 9 + i * 1.7)) * 0.5, 1);
    });
    this.doorFlames.forEach((f, i) => f.scale.set(1, 0.75 + Math.abs(Math.sin(this.t * 8 + i * 2.1)) * 0.55, 1));
    this.doorGlows.forEach((g, i) => (g.material.opacity = 0.45 + Math.sin(this.t * 11 + i * 3) * 0.1));
    this.fireLight.intensity = lit ? 9 + Math.sin(this.t * 13) * 1.5 : 0;
    if (lit && Math.random() < dt * 3) this.burst(new THREE.Vector3(CAMP.x, 1.1, CAMP.z), 1, 0xffa94d, 0.6, 0.12, true);

    // family moves
    const work = Math.sin(this.t * 6);
    this.hunter.armR.rotation.x = -0.6 + work * 0.3; // shaping the spear
    this.hunter.armL.rotation.x = -0.8 - work * 0.2;
    this.mother.armR.rotation.x = -1.2 + Math.sin(this.t * 3) * 0.35; // scraping the skin
    this.mother.armL.rotation.x = -1.0;
    if (this.grandpaTalk > 0) {
      this.grandpaTalk -= dt;
      this.grandpa.head.rotation.x = Math.sin(this.t * 7) * 0.08;
      this.grandpa.armR.rotation.x = -0.8 + Math.sin(this.t * 3) * 0.4;
    } else {
      this.grandpa.armR.rotation.x = -0.6;
      this.grandpa.armL.rotation.x = -0.6; // warming his hands
    }
    for (const w of this.workers) {
      const arm = w.arm === 'R' ? w.f.armR : w.f.armL;
      arm.rotation.x = w.base + Math.sin(this.t * w.speed) * w.amp;
    }
    if (this.wood) {
      // to and fro between the trees (12, −26) and the woodpile, 1.2 m/s, a short rest at each end
      const A = new THREE.Vector2(12, -26);
      const B = new THREE.Vector2(CAMP.x - 10.2, CAMP.z - 7.4);
      const len = A.distanceTo(B);
      const leg = len / 1.2;
      const cycle = 2 * leg + 6;
      this.wood.t = (this.wood.t + (paused ? 0 : dt)) % cycle;
      const t = this.wood.t;
      const u = t < leg ? t / leg : t < leg + 3 ? 1 : t < 2 * leg + 3 ? 1 - (t - leg - 3) / leg : 0;
      const walking = (t < leg) || (t > leg + 3 && t < 2 * leg + 3);
      const g = this.wood.f.group;
      g.position.set(A.x + (B.x - A.x) * u, walking ? Math.abs(Math.sin(this.t * 7)) * 0.05 : 0, A.y + (B.y - A.y) * u);
      const dir = t < leg + 3 ? 1 : -1;
      g.rotation.y = Math.atan2(-(B.x - A.x) * dir, -(B.y - A.y) * dir);
      const sw = walking ? Math.sin(this.t * 7) * 0.5 : 0;
      this.wood.f.legL.rotation.x = sw;
      this.wood.f.legR.rotation.x = -sw;
    }
    this.dance = Math.max(0, this.dance - dt);
    this.kids.forEach((k, i) => {
      if (this.dance > 0) {
        // dance by the drum
        const a = (i * Math.PI * 2) / 3 + this.t;
        k.group.position.set(CAMP.x + 3.5 + Math.cos(a) * 1.8, Math.abs(Math.sin(this.t * 8 + i)) * 0.25, CAMP.z + 6 + Math.sin(a) * 1.8 - 2.5);
        k.armL.rotation.z = -2.4;
        k.armR.rotation.z = 2.4;
      } else {
        // chasing each other round the camp
        const a = this.t * 0.35 + i * 0.6;
        const R = 12;
        k.group.position.set(CAMP.x + Math.cos(a) * R, Math.abs(Math.sin(this.t * 9 + i)) * 0.08, CAMP.z + Math.sin(a) * R * 0.75);
        k.group.rotation.y = Math.atan2(Math.sin(a), -Math.cos(a) * 0.75) + Math.PI;
        k.armL.rotation.z = k.armR.rotation.z = 0;
        k.armL.rotation.x = Math.sin(this.t * 9 + i) * 0.7;
        k.armR.rotation.x = -Math.sin(this.t * 9 + i) * 0.7;
        k.legL.rotation.x = Math.sin(this.t * 9 + i) * 0.6;
        k.legR.rotation.x = -Math.sin(this.t * 9 + i) * 0.6;
      }
    });

    // berries grow back
    for (const b of this.bushes) {
      if (b.regrow > 0) {
        b.regrow -= dt;
        if (b.regrow <= 0) b.berries.visible = true;
      }
    }

    // painting appears stroke by stroke
    if (this.painting.length) {
      for (const pt of this.painting) pt.k += dt / 1.4;
      this.redrawWall();
      for (let i = this.painting.length - 1; i >= 0; i--) if (this.painting[i].k >= 1) this.painting.splice(i, 1);
      if (!this.painting.length) this.redrawWall();
    }
    // treasures bob a little and sparkle
    for (const tr of this.treasures) {
      if (this.hasArt(tr.id)) continue;
      tr.g.position.y = tr.y + Math.abs(Math.sin(this.t * 2)) * 0.08;
      tr.g.rotation.y += dt * 0.8;
      spinGlints(tr.glint, this.t);
    }

    // fishing: anywhere on the river bank (Telmo 2026-12-12: away from the rocks no fish ever came) a fish jumps in front
    // of her every 15 s; the first one soon after she gets there; rings on the water a second before each jump
    const bank = (p.z > RIVER.z0 - 3.5 && p.z < RIVER.z0 + 1) || this.near(FISHING.x, FISHING.z, 4.5);
    if (bank && !this.atBank) {
      this.nextFish = Math.min(this.nextFish, 1.8);
      this.fishX = p.x + (Math.random() - 0.5) * 4;
      this.rippled = false;
    }
    this.atBank = bank;
    if (bank) this.fishSpot.set(p.x, 0, Math.min(p.z, RIVER.z0 - 0.5));
    if (bank && !paused) {
      this.nextFish -= dt;
      if (!this.fish && !this.rippled && this.nextFish < 1) {
        this.rippled = true;
        this.burst(new THREE.Vector3(this.fishX, 0.05, RIVER.z0 + 2.4), 6, 0xd0ebff, 0.8, 0.35);
      }
      if (!this.fish && this.nextFish <= 0) {
        this.fish = { mesh: this.fishMesh, t: 0, x: this.fishX };
        this.fishMesh.visible = true;
        noise(0.3, 1800, 0.08);
      }
    }
    if (this.fish) {
      const f = this.fish;
      f.t += dt;
      const u = f.t / FISH_AIR;
      this.fishMesh.position.set(f.x + u * 1.5, Math.sin(Math.min(1, u) * Math.PI) * 1.8, RIVER.z0 + 2.4);
      this.fishMesh.rotation.x = -1.2 + u * 2.4;
      if (u >= 1) {
        this.burst(this.fishMesh.position.clone().setY(0.1), 6, 0xd0ebff, 1.4, 0.3);
        this.fish = null;
        this.fishMesh.visible = false;
        this.nextFish = FISH_EVERY;
        this.fishX = p.x + (Math.random() - 0.5) * 4;
        this.rippled = false;
      }
    }
    if (this.spear) {
      const s = this.spear;
      s.t += dt / 0.35;
      const from = p.clone().setY(1.3);
      s.mesh.position.lerpVectors(from, s.to, Math.min(1, s.t));
      s.mesh.lookAt(s.to);
      s.mesh.rotateX(Math.PI / 2);
      if (s.t > 1.6) {
        s.mesh.removeFromParent();
        this.spear = null;
      }
    }

    // artefacts flying into her hands
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const f = this.flying[i];
      f.t += dt / 1.1;
      const to = p.clone().setY(p.y + 1.3);
      const u = Math.min(1, f.t);
      f.g.position.lerpVectors(f.from, to, u);
      f.g.position.y += Math.sin(u * Math.PI) * 2;
      f.g.rotation.y += dt * 8;
      if (u >= 1) {
        this.flying.splice(i, 1);
        f.done();
      }
    }
    // particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const q = this.particles[i];
      q.life += dt;
      q.v.y -= (q.up ? -0.5 : 4) * dt;
      q.s.position.addScaledVector(q.v, dt);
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
    return CAVE_ARTEFACTS.map((a) => ({ icon: ART_ICON[a], have: this.hasArt(a) }));
  }

  debug(): Record<string, unknown> {
    return {
      snack: this.snack.debug(),
      ...this.machine.debug(),
      bear: this.sleeper.debug(),
      fire: this.lit(),
      painted: this.painted(),
      fish: !!this.fish,
      bushes: this.bushes.map((b) => b.regrow <= 0),
    };
  }

  dispose(): void {
    this.machine.dispose();
    this.snack.dispose();
    this.sleeper.dispose();
    this.root.removeFromParent();
    this.puff.dispose();
    this.wallTex.dispose();
  }
}

let glowTex: THREE.CanvasTexture | null = null;
/** A soft round glow (the light of a fire, without a real light). */
function glowTexture(): THREE.CanvasTexture {
  if (glowTex) return glowTex;
  const cv = document.createElement("canvas");
  cv.width = cv.height = 64;
  const g = cv.getContext("2d")!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,255,255,1)");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(cv);
  return glowTex;
}

function box(x: number, z: number, h: number, height?: number): Obstacle {
  return { minX: x - h, maxX: x + h, minZ: z - h, maxZ: z + h, ...(height !== undefined ? { height } : {}) };
}
