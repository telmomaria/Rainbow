import * as THREE from 'three';
import { audioContext, tone } from './audio';
import {
  ARMILLARY,
  ASTROLABE,
  ASTRONOMER,
  BGD_HALF,
  BGD_MACHINE,
  BOOK_GAP,
  BOOK_PILE,
  CAMEL,
  CARPET_X,
  CASA,
  CASA_GATE_X,
  CAVE,
  COUNTER,
  CUSHION,
  DOCTOR,
  DOOR,
  EAST,
  FOUNTAIN,
  HIDES,
  HIDE_RIGHT,
  HIDE_W,
  LAMP_SPOT,
  LANTERN_X,
  LECTERN,
  LIBRARIAN,
  MINARET,
  OBS,
  ROCK,
  RUG_KID,
  SOUK,
  SOUK_Z,
  SPICE_X,
  STALL_D,
  STORY,
  TEA_X,
  arabLantern,
  carpetTex,
  type BaghdadWorld,
  PATHS,
} from './baghdad';
import { feel } from './bus';
import { glints, mat, rng, spinGlints } from './dino-models';
import type { GuideLook } from './dinoguide';
import { EraMachine, type EraMachineOpts } from './eramachine';
import { EraSnack } from './erasnack';
import type { GameCtx } from './gamectx';
import { registerItem } from './items';
import { ladrao } from './monsters';
import type { SwingSeat } from './props';
import { addNoSpawnZone, isFree } from './spawn';
import { buildFolk, type Folk } from './venue';
import type { Interactable, Obstacle } from './world';

/**
 * What she does in Bagdade, in the Golden Age of the Arab world, about 1200 years ago (Season 2, level 8 —
 * docs/season2.md). Walk up / tap:
 *  - Treasures (2 + 1 hard): the astrolabe on its stand in the observatory, beside the astronomer (walk up to it);
 *    the book of numerals with the zero, open on the lectern in front of the bookcases of the Casa da Sabedoria (walk
 *    up to it); the magic lamp (a golden toy lamp) — the hard one: one of the Forty Thieves stole it from the
 *    storyteller at the east end of the souk. Coloured spice footprints lead along the market to three carpets
 *    hanging at its west end; behind a wrong one there is a cat (it jumps out), behind the right one the thief — he
 *    runs to the cave in the rocks (a second trail), shouts "Abre-te, Sésamo!" and the stone door shuts behind him.
 *    She touches the door: the narrator says "Abre-te, Sésamo!", it rolls aside, the thief runs off into the desert and
 *    the lamp glitters inside. She takes it back to the storyteller: +3 coins once, the lamp is her treasure, and she
 *    sits on the cushion while he tells a little story of the Mil e Uma Noites (Ali Babá, ~45 s; any key / tap = up).
 *  - The flying carpet (2) at the carpet stall in the souk: it goes into her bag and she takes off at once; she sits
 *    on it ~8 m up, arrows / a tap on the ground steer it like walking, Space / Enter / tapping her = it lands gently
 *    (on the nearest free spot). After ~90 s "O tapete está cansado!" and it lands by itself. It stays in her bag:
 *    tapping it there = fly again, free. Up there she can't touch things or pick up coins, and the thieves can't reach
 *    her; the minaret and the big domes are too tall to fly over (she goes round them).
 *  - The Casa da Sabedoria: the fountain of lions, sábios reading, the librarian (walk into the pile of books = they
 *    fly back to the gap on the shelf, +2 once), the mathematician (a sum: +3 when right, one every 3 minutes).
 *  - The observatory: the great quadrant, the armillary sphere (tap = it spins), the astronomer.
 *  - The souk: spices (the seller makes puffs of colour), mint tea 1 · dates 1, a lantern to carry 3, the carpets.
 *  - The camel ride (2): she sits on the hump and the camel walks a big loop in the sand (any key / tap = off).
 *  - The doctor, a child with a little rug, the spiral minaret, boats on the Tigris.
 * The "bichos maus" are the Forty Thieves (monsters.ts look 'ladrao': they stop to count their coins and lose count).
 * Guide: Zahra, a girl of Baghdad. Money: the normal coins. Progress: flags `bgd:*` (Novo jogo clears them).
 */

export const BGD_ARTEFACTS = ['astrolabio', 'livro', 'lampada'] as const;
type ArtId = (typeof BGD_ARTEFACTS)[number];
const ART_NAME: Record<ArtId, string> = { astrolabio: 'o astrolábio', livro: 'o livro dos algarismos', lampada: 'a lâmpada mágica' };
const SVG = (body: string) => `<svg class="icon-svg" viewBox="0 0 64 64" width="1em" height="1em" style="vertical-align:-0.12em">${body}</svg>`;
/** A brass astrolabe: the ring to hang it, the disc with its rim of marks, the star map cut out (rete) and the rule. */
const ASTRO_ICON = SVG(
  '<circle cx="32" cy="9" r="5" fill="none" stroke="#a87b0a" stroke-width="3.5"/><circle cx="32" cy="36" r="25" fill="#e0b04a" stroke="#8a6514" stroke-width="3"/><circle cx="32" cy="36" r="18" fill="#2b3a5c"/><g fill="#f2c94c"><path d="M32 22l2 5 5 0-4 3 2 5-5-3-5 3 2-5-4-3 5 0z"/><circle cx="21" cy="41" r="2.5"/><circle cx="43" cy="44" r="2.5"/><circle cx="40" cy="30" r="2"/></g><path d="M14 50L50 22" stroke="#8a6514" stroke-width="3.5" stroke-linecap="round"/><circle cx="32" cy="36" r="3" fill="#8a6514"/>',
);
/** The book of numerals: an open book with 0 1 2 on one page and 3 4 5 on the other. */
const BOOK_ICON = SVG(
  '<path d="M4 14q14-6 28 2v40q-14-8-28-2z" fill="#fffaf0" stroke="#7a4f2a" stroke-width="3"/><path d="M60 14q-14-6-28 2v40q14-8 28-2z" fill="#fffaf0" stroke="#7a4f2a" stroke-width="3"/><g font-family="Arial,sans-serif" font-weight="bold" font-size="13" fill="#1c3f8a"><text x="8" y="32">0</text><text x="17" y="32">1</text><text x="9" y="47">2</text><text x="37" y="32">3</text><text x="47" y="32">4</text><text x="40" y="47">5</text></g>',
);
/** The magic lamp: a golden oil lamp with its spout, lid and handle (a toy). */
const LAMP_ICON = SVG(
  '<path d="M8 36q12 6 24 4l22-12q2 4-6 8L36 46q-12 6-24 0z" fill="#f2c94c" stroke="#a87b0a" stroke-width="2.5"/><ellipse cx="22" cy="38" rx="15" ry="9" fill="#f2c94c" stroke="#a87b0a" stroke-width="2.5"/><path d="M14 30q8-8 16 0" fill="#e0a82e" stroke="#a87b0a" stroke-width="2.5"/><circle cx="22" cy="23" r="3.5" fill="#e0a82e" stroke="#a87b0a" stroke-width="2"/><path d="M8 34q-8 0-6 8 2 5 8 2" fill="none" stroke="#a87b0a" stroke-width="3"/><rect x="14" y="48" width="16" height="5" rx="2" fill="#e0a82e" stroke="#a87b0a" stroke-width="2"/>',
);
/** A little red carpet with a golden border and tassels (the flying carpet in her bag). */
const CARPET_ICON = SVG(
  '<g stroke="#f2c94c" stroke-width="2.5"><path d="M8 18v-6M14 18v-6M20 18v-6M44 18v-6M50 18v-6M56 18v-6M8 46v6M14 46v6M20 46v6M44 46v6M50 46v6M56 46v6"/></g><rect x="4" y="16" width="56" height="32" rx="2" fill="#f2c94c"/><rect x="9" y="20" width="46" height="24" fill="#a51d2d"/><path d="M32 23l10 9-10 9-10-9z" fill="#1c3f8a"/><circle cx="32" cy="32" r="3" fill="#f2c94c"/>',
);
const DATES_ICON = SVG('<ellipse cx="32" cy="44" rx="24" ry="8" fill="#d9c3a0"/><g fill="#7a3b12"><ellipse cx="22" cy="36" rx="7" ry="10"/><ellipse cx="36" cy="34" rx="7" ry="10"/><ellipse cx="44" cy="40" rx="6" ry="8"/></g>');
const LANTERN_ICON = SVG('<path d="M32 4v6" stroke="#a87b0a" stroke-width="3"/><path d="M20 20l12-10 12 10z" fill="#c9a13b"/><path d="M22 20h20l-3 24H25z" fill="#ffa94d" stroke="#a87b0a" stroke-width="2.5"/><path d="M32 20v24" stroke="#a87b0a" stroke-width="2"/><path d="M24 44h16l-4 6h-8z" fill="#c9a13b"/>');
const ART_ICON: Record<ArtId, string> = { astrolabio: ASTRO_ICON, livro: BOOK_ICON, lampada: LAMP_ICON };
const ART_FACT: Record<ArtId, string> = {
  astrolabio: 'Com o astrolábio, os sábios sabiam as horas e o caminho só de olhar para as estrelas!',
  livro: 'Os algarismos de zero a nove, com o zero, chegaram à Europa vindos daqui! Um sábio de Bagdade, Al-Khwarizmi, escreveu sobre eles. São os números que usamos hoje.',
  lampada: 'É uma lâmpada de brincar, mas faz lembrar as histórias das Mil e Uma Noites!',
};
export const CARPET_ITEM = 'bgd-tapete';
const LAMP_ITEM = 'bgd-lampada';
const CARPET_COST = 2;
const CAMEL_COST = 2;
const TEA_COST = 1;
const DATES_COST = 1;
const LANTERN_COST = 3;
const BOOKS_REWARD = 2;
const SUMS_REWARD = 3;
const LAMP_REWARD = 3;
/** Seconds between two sums with the mathematician. */
const SUMS_EVERY = 180;
/** The carpet: cruising height (m), top speed (m/s), how long it flies before it's tired (s). */
const CRUISE = 8;
const FLY_SPEED = 7.5;
const FLY_TIME = 90;
/** The camel's walk round its loop (m/s). */
const CAMEL_SPEED = 2.2;

/** The lamp's story stages (flag bgd:lamp). */
const enum Lamp {
  None = 0,
  Told = 1,
  Fled = 2,
  Open = 3,
  Taken = 4,
  Back = 5,
}

const SUMS: [string, [string, string, string]][] = [
  ['Vamos fazer uma conta! Quanto é oito mais quatro?', ['12', '11', '14']],
  ['Vamos fazer uma conta! Quanto é dez menos dez?', ['0', '10', '1']],
  ['Vamos fazer uma conta! Quanto é seis mais seis?', ['12', '10', '13']],
  ['Vamos fazer uma conta! Quanto é nove menos três?', ['6', '5', '7']],
  ['Vamos fazer uma conta! Quanto é cinco mais zero?', ['5', '0', '50']],
  ['Vamos fazer uma conta! Quanto é sete mais três?', ['10', '9', '11']],
];

/** Ali Babá and the Forty Thieves (Mil e Uma Noites), told short and kind (~45 s). */
const STORY_LINES = [
  'Esta história vem das Mil e Uma Noites.',
  'Era uma vez um lenhador muito pobre, chamado Ali Babá.',
  'Um dia, na floresta, viu chegar quarenta ladrões, montados a cavalo.',
  'Pararam ao pé de uma rocha enorme, e o chefe gritou: Abre-te, Sésamo!',
  'E a rocha abriu-se! Lá dentro havia uma gruta cheia de tesouros.',
  'Quando os ladrões se foram embora, Ali Babá disse as palavras mágicas e entrou.',
  'Mas Ali Babá não era ganancioso. Levou só um saquinho, para a família ter que comer.',
  'Os ladrões bem o procuraram, mas a esperta Morgiana enganou-os a todos!',
  'E Ali Babá e a família viveram felizes para sempre. Fim!',
];

export type MachineHooks = Pick<EraMachineOpts, 'energyFull' | 'hasNext' | 'setPlayerVisible' | 'onJump'>;

// ---------------------------------------------------------------- models
/** The astrolabe: a brass disc with its rim of marks, the star map (rete) with little stars, the rule, the ring. */
function astrolabeModel(): THREE.Group {
  const g = new THREE.Group();
  const brass = mat(0xe0b04a, { metalness: 0.6, roughness: 0.3 });
  const dark = mat(0x2b3a5c, { metalness: 0.3, roughness: 0.5 });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 28), brass);
  disc.rotation.x = Math.PI / 2;
  disc.position.y = 0.36;
  g.add(disc);
  for (const s of [-1, 1]) {
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.22, 24), dark);
    face.position.set(0, 0.36, s * 0.022);
    if (s < 0) face.rotation.y = Math.PI;
    g.add(face);
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + 0.4;
      const st = new THREE.Mesh(new THREE.OctahedronGeometry(k % 3 ? 0.018 : 0.03), mat(0xf2c94c, { emissive: 0x8a6514 }));
      st.position.set(Math.cos(a) * (0.08 + (k % 3) * 0.05), 0.36 + Math.sin(a) * (0.08 + (k % 3) * 0.05), s * 0.03);
      g.add(st);
    }
    const rule = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.03, 0.012), brass);
    rule.position.set(0, 0.36, s * 0.032);
    rule.rotation.z = 0.6;
    g.add(rule);
  }
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.025, 6, 32), brass);
  rim.position.y = 0.36;
  g.add(rim);
  const throne = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.05), brass);
  throne.position.y = 0.68;
  g.add(throne);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.014, 6, 14), brass);
  ring.position.y = 0.77;
  g.add(ring);
  return g;
}
let numeralsTex: THREE.CanvasTexture | null = null;
/** The pages of the book of numerals: 0 1 2 3 4 on the left page, 5 6 7 8 9 on the right, big and clear. */
function pagesTex(): THREE.CanvasTexture {
  if (numeralsTex) return numeralsTex;
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 128;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#fff6e0';
  g.fillRect(0, 0, 256, 128);
  g.strokeStyle = '#c9a06b';
  g.lineWidth = 3;
  g.strokeRect(6, 6, 116, 116);
  g.strokeRect(134, 6, 116, 116);
  g.fillStyle = '#1c3f8a';
  g.font = 'bold 34px Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  ['0', '1', '2', '3', '4'].forEach((d, i) => g.fillText(d, 30 + (i % 3) * 34, i < 3 ? 44 : 92));
  ['5', '6', '7', '8', '9'].forEach((d, i) => g.fillText(d, 158 + (i % 3) * 34, i < 3 ? 44 : 92));
  // the zero gets a little golden circle round it: it's the new one!
  g.strokeStyle = '#e0a82e';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(30, 44, 19, 0, Math.PI * 2);
  g.stroke();
  numeralsTex = new THREE.CanvasTexture(cv);
  numeralsTex.colorSpace = THREE.SRGBColorSpace;
  return numeralsTex;
}
/** The open book of numerals (pages up, slightly V-shaped, a leather cover under them). */
function bookModel(): THREE.Group {
  const g = new THREE.Group();
  const cover = mat(0x7a2a2a);
  for (const s of [-1, 1]) {
    const half = new THREE.Group();
    half.rotation.z = s * -0.12;
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.46), cover);
    c.position.set(s * 0.17, 0, 0);
    half.add(c);
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.03, 0.43), mat(0xfff6e0));
    p.position.set(s * 0.165, 0.025, 0);
    half.add(p);
    // the page face with the numerals (half of the texture each)
    const geo = new THREE.PlaneGeometry(0.32, 0.43);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setX(i, s < 0 ? uv.getX(i) * 0.5 : 0.5 + uv.getX(i) * 0.5);
    const face = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: pagesTex(), roughness: 0.9 }));
    face.rotation.x = -Math.PI / 2;
    face.position.set(s * 0.165, 0.042, 0);
    half.add(face);
    g.add(half);
  }
  g.position.y = 0.06;
  const root = new THREE.Group();
  root.add(g);
  return root;
}
/** The magic lamp: a golden oil lamp — a squashed round body, a long spout, a lid with a knob, a handle. Spout to −Z. */
function lampModel(): THREE.Group {
  const g = new THREE.Group();
  const gold = mat(0xf2c94c, { metalness: 0.75, roughness: 0.22, emissive: 0x5c4000, emissiveIntensity: 0.3 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), gold);
  body.scale.set(1, 0.6, 1.25);
  body.position.y = 0.12;
  g.add(body);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.05, 14), gold);
  foot.position.y = 0.025;
  g.add(foot);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.05, 0.3, 10), gold);
  spout.rotation.x = -Math.PI / 2 + 0.45;
  spout.position.set(0, 0.17, -0.27);
  g.add(spout);
  const lid = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.08, 14), gold);
  lid.position.y = 0.24;
  g.add(lid);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), gold);
  knob.position.y = 0.29;
  g.add(knob);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.016, 6, 12, Math.PI * 1.4), gold);
  handle.position.set(0, 0.15, 0.22);
  handle.rotation.y = Math.PI / 2;
  handle.rotation.x = -0.3;
  g.add(handle);
  return g;
}
/** A flat carpet (w × l) with a canvas pattern and tassels at both short ends; its geometry ripples (baghdadplay). */
function carpetMesh(seed: number, w = 1.3, l = 1.95): { g: THREE.Group; cloth: THREE.Mesh } {
  const g = new THREE.Group();
  const geo = new THREE.PlaneGeometry(w, l, 8, 12);
  geo.rotateX(-Math.PI / 2);
  const cloth = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: carpetTex(seed), side: THREE.DoubleSide, roughness: 0.9 }));
  cloth.castShadow = true;
  cloth.userData.base = Float32Array.from((geo.attributes.position as THREE.BufferAttribute).array as Float32Array);
  g.add(cloth);
  const tassel = mat(0xf2c94c);
  for (const s of [-1, 1])
    for (let k = 0; k < 6; k++) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.03, 0.14, 4), tassel);
      t.rotation.x = Math.PI / 2;
      t.position.set(-w / 2 + 0.1 + (k * (w - 0.2)) / 5, 0, s * (l / 2 + 0.06));
      g.add(t);
    }
  return { g, cloth };
}
function rolledCarpet(seed: number, len = 1.6): THREE.Mesh {
  const t = carpetTex(seed);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 1);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, len, 12), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }));
  m.castShadow = true;
  return m;
}
function teaGlass(): THREE.Group {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.11, 10), mat(0xffffff, { transparent: true, opacity: 0.45, roughness: 0.1 }));
  glass.position.y = 0.055;
  g.add(glass);
  const tea = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.037, 0.08, 10), mat(0xb8860b, { transparent: true, opacity: 0.85 }));
  tea.position.y = 0.045;
  g.add(tea);
  const mint = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), mat(0x2b8a3e));
  mint.position.y = 0.11;
  g.add(mint);
  return g;
}
function datesBowl(): THREE.Group {
  const g = new THREE.Group();
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat(0x1c5fb3, { side: THREE.DoubleSide }));
  bowl.position.y = 0.1;
  g.add(bowl);
  for (let k = 0; k < 6; k++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), mat(0x7a3b12));
    d.scale.set(1, 0.7, 1.6);
    d.position.set(Math.cos(k) * 0.05, 0.1, Math.sin(k) * 0.05);
    g.add(d);
  }
  return g;
}
function lanternItem(): THREE.Group {
  const l = arabLantern(0xffa94d, 0.8);
  l.position.y = 0.55;
  const root = new THREE.Group();
  root.add(l);
  return root;
}
function heldCarpet(): THREE.Group {
  const r = rolledCarpet(0, 0.7);
  r.rotation.z = Math.PI / 2;
  r.position.y = 0.2;
  const root = new THREE.Group();
  root.add(r);
  return root;
}
registerItem(CARPET_ITEM, { name: 'tapete voador', icon: CARPET_ICON, build: heldCarpet, edible: false });
registerItem(LAMP_ITEM, { name: 'lâmpada', icon: LAMP_ICON, build: () => {
  const l = lampModel();
  l.scale.setScalar(0.9);
  return l;
}, edible: false });
registerItem('bgd-cha', { name: 'chá de menta', icon: '🍵', build: teaGlass, edible: true });
registerItem('bgd-tamaras', { name: 'tâmaras', icon: DATES_ICON, build: datesBowl, edible: true });
registerItem('bgd-lanterna', { name: 'lanterna', icon: LANTERN_ICON, build: lanternItem, edible: false });
registerItem('art-astrolabio', { name: 'astrolábio', icon: ASTRO_ICON, build: () => {
  const a = astrolabeModel();
  a.scale.setScalar(0.6);
  return a;
}, edible: false });
registerItem('art-livro', { name: 'livro dos algarismos', icon: BOOK_ICON, build: () => {
  const b = bookModel();
  b.scale.setScalar(0.7);
  return b;
}, edible: false });
registerItem('art-lampada', { name: 'lâmpada mágica', icon: LAMP_ICON, build: () => {
  const l = lampModel();
  l.scale.setScalar(0.9);
  return l;
}, edible: false });

/**
 * A person of Abbasid Baghdad (book paintings of the 13th c.): a long robe to the ankles with wide sleeves and a sash;
 * men in a turban (sábios in white, with a long beard), women and girls with a head-cloth or a braid. Faces −Z.
 */
export function arab(o: { skin: number; hair: number; robe: number; trim?: number; woman?: boolean; head?: 'turban' | 'scarf' | 'cap' | 'braid'; headColor?: number; beard?: number; scale?: number }): Folk {
  const f = buildFolk({ shirt: o.robe, pants: 0xe9dcc0, skin: o.skin, hair: o.hair, longHair: o.head === 'braid' });
  const cloth = mat(o.robe);
  const trim = mat(o.trim ?? 0xf2c94c);
  const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.46, 1.1, 14), cloth);
  robe.position.y = 0.72;
  robe.castShadow = true;
  f.body.add(robe);
  const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.465, 0.47, 0.08, 14), trim);
  hem.position.y = 0.2;
  f.body.add(hem);
  const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.12, 14), trim);
  sash.position.y = 1.12;
  f.body.add(sash);
  for (const arm of [f.armL, f.armR]) {
    const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.19, 0.4, 8), cloth);
    sl.position.y = -0.46;
    arm.add(sl);
  }
  const hc = o.headColor ?? 0xffffff;
  if (o.head === 'turban') {
    const roll = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.1, 8, 14), mat(hc));
    roll.rotation.x = Math.PI / 2;
    roll.position.y = 0.2;
    f.head.add(roll);
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(hc));
    top.position.y = 0.22;
    f.head.add(top);
  } else if (o.head === 'scarf') {
    const scarf = new THREE.Mesh(new THREE.SphereGeometry(0.31, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), mat(hc));
    scarf.position.y = 0.05;
    scarf.rotation.x = 0.35;
    f.head.add(scarf);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.1), mat(hc));
    back.position.set(0, -0.25, 0.24);
    f.head.add(back);
  } else if (o.head === 'cap') {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.16, 12), mat(hc));
    cap.position.y = 0.27;
    f.head.add(cap);
  } else if (o.head === 'braid') {
    const braid = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.03, 0.6, 6), mat(o.hair));
    braid.position.set(0, -0.35, 0.28);
    f.head.add(braid);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.025, 4, 16), mat(hc));
    band.rotation.x = Math.PI / 2 + 0.25;
    band.position.y = 0.17;
    f.head.add(band);
  }
  if (o.beard !== undefined) {
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.32, 8), mat(o.beard));
    beard.rotation.x = Math.PI;
    beard.position.set(0, -0.3, -0.17);
    f.head.add(beard);
  }
  if (o.scale) f.group.scale.setScalar(o.scale);
  return f;
}

/** Zahra, the girl of Baghdad who guides her (eraguide: follows her, hints, asks the age's questions). Faces +Z. */
export const ZAHRA: GuideLook = {
  name: 'Zahra',
  city: 'Bagdade',
  intro: ['Olá! Eu sou a Zahra!', 'Vivo aqui em Bagdade. Vem ver a Casa da Sabedoria e o mercado das especiarias!'],
  pitch: 1.45,
  build: () => {
    const f = arab({ skin: 0xd9a77c, hair: 0x1b1210, robe: 0xf59f00, trim: 0xc92a2a, woman: true, head: 'braid', headColor: 0xc92a2a });
    const root = new THREE.Group();
    f.group.rotation.y = Math.PI; // people face −Z; the guide code wants +Z
    root.add(f.group);
    return { root, head: f.head, legs: [f.legL, f.legR] };
  },
  scale: 0.62,
};

// ---------------------------------------------------------------- sounds
function noise(seconds: number, freq: number, vol = 0.2, q = 0.7, delay = 0): void {
  const ac = audioContext();
  if (!ac || ac.state !== 'running') return;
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
  const t = ac.currentTime + delay;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + Math.min(0.02, seconds * 0.2));
  g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  src.connect(f).connect(g).connect(ac.destination);
  src.start(t);
}
const nope = () => tone(200, 0, 0.2, 'triangle', 0.04);
const meow = () => {
  tone(700, 0, 0.12, 'sine', 0.05);
  tone(950, 0.1, 0.2, 'sine', 0.05);
  tone(620, 0.28, 0.2, 'sine', 0.04);
};
const rumble = (s = 1.4) => {
  noise(s, 120, 0.2, 0.6);
  tone(55, 0, s, 'sine', 0.12);
};
const chime = () => [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, i * 0.09, 0.5, 'sine', 0.04));
const clap = (n: number) => {
  for (let i = 0; i < n; i++) noise(0.06, 2000, 0.1, 0.8, i * 0.11 + Math.random() * 0.05);
};

/** A looping soft wind while the carpet flies (its loudness follows the speed). */
class Wind {
  private src: AudioBufferSourceNode | null = null;
  private gain: GainNode | null = null;
  start(): void {
    const ac = audioContext();
    if (!ac || ac.state !== 'running' || this.src) return;
    const len = ac.sampleRate * 2;
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = last * 0.97 + (Math.random() * 2 - 1) * 0.03;
      d[i] = last * 6;
    }
    this.src = ac.createBufferSource();
    this.src.buffer = buf;
    this.src.loop = true;
    const f = ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 700;
    this.gain = ac.createGain();
    this.gain.gain.value = 0.0001;
    this.src.connect(f).connect(this.gain).connect(ac.destination);
    this.src.start();
  }
  level(v: number): void {
    const ac = audioContext();
    if (!ac || !this.gain) return;
    this.gain.gain.setTargetAtTime(v, ac.currentTime, 0.3);
  }
  stop(): void {
    try {
      this.src?.stop();
    } catch {
      /* already stopped */
    }
    this.src = null;
    this.gain = null;
  }
}

// ---------------------------------------------------------------- seats
/** The flying carpet (SwingSeat with steer + a landing of its own). */
class CarpetSeat implements SwingSeat {
  readonly follow = true;
  active = false;
  state: 'off' | 'up' | 'fly' | 'glide' | 'down' | 'done' = 'off';
  x = 0;
  z = 0;
  y = 0;
  h = 0;
  v = 0;
  t = 0;
  land0 = new THREE.Vector3();
  constructor(private readonly owner: BaghdadPlay) {}
  take(p: THREE.Vector3): number {
    this.active = true;
    this.x = p.x;
    this.z = p.z;
    this.y = 0;
    this.h = this.owner.heading();
    this.v = 0;
    this.t = 0;
    this.state = 'up';
    this.owner.carpetUp();
    return 0;
  }
  pose(): { pos: THREE.Vector3; heading: number; tilt: number } {
    return { pos: new THREE.Vector3(this.x, this.y + 0.1, this.z), heading: this.h, tilt: 0 };
  }
  steer(dt: number, throttle: number, turn: number): void {
    this.owner.fly(this, dt, throttle, turn);
  }
  land(): boolean {
    if (this.state === 'up' || this.state === 'fly') {
      this.land0.copy(this.owner.landingSpot(this.x, this.z));
      this.state = 'glide';
      this.owner.carpetLanding();
    }
    return true;
  }
  done(): boolean {
    return this.state === 'done';
  }
  leave(): void {
    if (this.state !== 'done' && this.state !== 'glide' && this.state !== 'down') this.land0.copy(this.owner.landingSpot(this.x, this.z));
    this.active = false;
    this.state = 'off';
    this.owner.carpetDown();
  }
  getOff(): THREE.Vector3 {
    return this.land0.clone();
  }
}
/** On the camel's hump: it walks its loop; any key / tap = she gets off (it goes on back to its place). */
class CamelSeat implements SwingSeat {
  active = false;
  constructor(private readonly owner: BaghdadPlay) {}
  take(): number {
    this.active = true;
    this.owner.camelGo();
    return 0;
  }
  pose(): { pos: THREE.Vector3; heading: number; tilt: number } {
    return this.owner.camelPose();
  }
  done(): boolean {
    return this.owner.camelHome();
  }
  leave(): void {
    this.active = false;
  }
  getOff(): THREE.Vector3 {
    return this.owner.camelOff();
  }
}
/** The cushion in front of the storyteller: she sits and listens (any key / tap = up; the story stops). */
class CushionSeat implements SwingSeat {
  active = false;
  constructor(private readonly owner: BaghdadPlay) {}
  take(): number {
    this.active = true;
    this.owner.storySit();
    return 0;
  }
  pose(): { pos: THREE.Vector3; heading: number; tilt: number } {
    return { pos: new THREE.Vector3(CUSHION.x, 0.3, CUSHION.z), heading: -Math.PI / 2, tilt: 0 };
  }
  leave(): void {
    this.active = false;
    this.owner.storyStand();
  }
  getOff(): THREE.Vector3 {
    return new THREE.Vector3(CUSHION.x - 1.3, 0, CUSHION.z + 0.6);
  }
}

interface Cat {
  g: THREE.Group;
  home: THREE.Vector3;
  t: number;
  to: THREE.Vector3;
}
interface Runner {
  pts: THREE.Vector3[];
  i: number;
  then: () => void;
}

export class BaghdadPlay {
  readonly things: Interactable[] = [];
  private snack!: EraSnack;
  readonly machine: EraMachine;
  private readonly root = new THREE.Group();
  private readonly puff = puffTexture();
  private readonly particles: { s: THREE.Sprite; v: THREE.Vector3; life: number; max: number; g: number }[] = [];
  private t = 0;
  private born = 0;
  private readonly flying: { g: THREE.Object3D; from: THREE.Vector3; t: number; done: () => void }[] = [];
  private readonly treasures: { g: THREE.Group; glint: THREE.Group; id: ArtId; y: number }[] = [];
  private readonly told = new Set<string>();

  // the flying carpet
  private readonly carpet: CarpetSeat;
  private readonly flyCarpet: { g: THREE.Group; cloth: THREE.Mesh };
  private readonly wind = new Wind();
  private tiredSaid = false;
  // the camel
  private readonly camelSeat: CamelSeat;
  private readonly camel: THREE.Group;
  private readonly camelLegs: THREE.Object3D[] = [];
  private readonly camelNeck: THREE.Object3D;
  private camelA = -1; // < 0 = waiting at its station; 0..2π = walking its loop
  private readonly handler: Folk;
  // the story
  private readonly cushion: CushionSeat;
  private readonly storyteller: Folk;
  private readonly listeners: Folk[] = [];
  private storyI = -1;
  private storyAt = 0;
  private storyLineAt = 0;
  // the stolen lamp
  private readonly hides: { pivot: THREE.Group; lift: number }[] = [];
  private readonly cats: Cat[] = [];
  private readonly thief: ReturnType<typeof ladrao>;
  private run: Runner | null = null;
  private thiefFade = -1;
  private readonly trail1: THREE.InstancedMesh;
  private readonly trail2: THREE.InstancedMesh;
  private readonly lamp: THREE.Group;
  private readonly lampGlint: THREE.Group;
  private doorOpen = 0; // 0 closed … 1 open
  private doorWant = 0;
  // the library
  private readonly pile: THREE.Mesh[] = [];
  private booksFlying = 0;
  private bookT = 0;
  private sumsAt = -999;
  private readonly sages: Folk[] = [];
  private readonly astronomer: Folk;
  private readonly counter: Folk;
  private armSpin = 0;
  private readonly sellers: Folk[] = [];

  constructor(
    scene: THREE.Scene,
    private readonly world: BaghdadWorld,
    private readonly ctx: GameCtx,
    hooks: MachineHooks,
  ) {
    scene.add(this.root);
    const obstacles = world.obstacles;
    // a treasure (or the lamp she is carrying back) counted but missing from her bag goes back into it (after the start)
    setTimeout(() => {
      for (const a of BGD_ARTEFACTS) {
        if (this.hasArt(a) && ctx.bagCount(`art-${a}`) === 0) {
          ctx.give(`art-${a}`);
          ctx.stowCarried();
        }
      }
      if (this.stage() === Lamp.Taken && ctx.bagCount(LAMP_ITEM) === 0) {
        ctx.give(LAMP_ITEM);
        ctx.stowCarried();
      }
      // (the flying carpet waits in her bag: she takes off only when she taps it there)
      if (ctx.carried() === CARPET_ITEM) ctx.stowCarried();
    }, 0);
    this.machine = new EraMachine(scene, obstacles, ctx, {
      at: BGD_MACHINE,
      prefix: 'bgd',
      arts: BGD_ARTEFACTS.map((id) => ({ id, name: ART_NAME[id] })),
      coinWord: 'moedas',
      ...hooks,
    });
    this.things.push(...this.machine.things);

    this.carpet = new CarpetSeat(this);
    this.flyCarpet = carpetMesh(0);
    this.flyCarpet.g.visible = false;
    this.root.add(this.flyCarpet.g);
    this.camelSeat = new CamelSeat(this);
    this.cushion = new CushionSeat(this);

    // --- the Casa da Sabedoria: the book of numerals, the books to put away, the sábios, the fountain
    this.counter = arab({ skin: 0xc68b5e, hair: 0x6b6b6b, robe: 0x1c3f8a, trim: 0xf2c94c, head: 'turban', beard: 0xdee2e6 });
    this.buildCasa(obstacles);
    // --- the observatory
    this.astronomer = arab({ skin: 0xd9a77c, hair: 0x3b3b3b, robe: 0x5c3d7a, trim: 0xf2c94c, head: 'turban', headColor: 0xf8f9fa, beard: 0x3b3b3b });
    this.buildObservatory(obstacles);
    // --- the souk: spices, tea and dates, lanterns, carpets; the storyteller
    this.storyteller = arab({ skin: 0xc68b5e, hair: 0x2b2b2b, robe: 0xc92a2a, trim: 0xf2c94c, head: 'turban', headColor: 0x2b8a3e, beard: 0x2b2b2b });
    this.buildSouk();
    this.buildStory(obstacles);
    // --- the stolen lamp: the trails of spice footprints, the hanging carpets, the cats, the thief, the cave
    this.thief = ladrao();
    this.trail1 = this.buildTrail([
      [STORY.x - 3, SOUK_Z],
      [SOUK.x0 - 1, SOUK_Z],
      [HIDES[HIDE_RIGHT].x + 1.6, HIDES[HIDE_RIGHT].z - 1],
      [HIDES[HIDE_RIGHT].x + 0.9, HIDES[HIDE_RIGHT].z],
    ], 11);
    this.trail2 = this.buildTrail([
      [HIDES[HIDE_RIGHT].x - 1.6, HIDES[HIDE_RIGHT].z + 0.6],
      [-39, 40],
      [DOOR.x + 2, DOOR.z - 2.4],
      [DOOR.x, DOOR.z - 1.1],
    ], 23);
    this.lamp = lampModel();
    this.lampGlint = glints(0.45, 0.3);
    this.buildHunt(obstacles);
    // --- the camel and its handler
    this.camel = new THREE.Group();
    this.camelNeck = new THREE.Group();
    this.handler = arab({ skin: 0xa8714a, hair: 0x111111, robe: 0xe9dcc0, trim: 0x7a4f2a, head: 'turban', headColor: 0xe9dcc0, beard: 0x111111 });
    this.buildCamel(obstacles);
    // --- other people: the doctor, the child with the little rug
    this.buildPeople(obstacles);
    this.syncHunt();
    // free food near where she arrives (erasnack.ts): her energy, now that the time machine is hidden away
    this.snack = new EraSnack(scene, obstacles, ctx, {
      kind: 'mint-tea',
      toward: { x: 7, z: 29 }, // (the souk)
      energyFull: hooks.energyFull,
      tell: (l) => this.tell(l),
      ate: ['Chá de hortelã e tâmaras! Que bom! Energia cheia!'],
      avoid: PATHS,
      heightAt: (x, z) => world.heightAt?.(x, z) ?? 0,
    });
    this.things.push(...this.snack.things);
  }

  // ------------------------------------------------------------------ helpers
  private flag(k: string): number {
    return this.ctx.flag(k);
  }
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
  private onceNow(key: string, lines: string[]): void {
    if (this.told.has(key)) return;
    this.told.add(key);
    this.tell(lines);
  }
  hasArt(a: ArtId): boolean {
    return this.flag(`bgd:art:${a}`) > 0;
  }
  ready(): boolean {
    return this.machine.ready();
  }
  compassTarget(): THREE.Vector3 | null {
    return this.machine.compassTarget();
  }
  heading(): number {
    return this.ctx.heading();
  }
  private stage(): Lamp {
    return this.flag('bgd:lamp') as Lamp;
  }
  private setStage(s: Lamp): void {
    this.ctx.setFlag('bgd:lamp', s);
  }
  private place(f: Folk, x: number, z: number, rotY: number, obstacles: Obstacle[] | null, r = 0.5, y = 0): void {
    f.group.position.set(x, y, z);
    f.group.rotation.y = rotY;
    this.root.add(f.group);
    if (obstacles) obstacles.push(box(x, z, r));
  }
  /** Rotation so a person (who faces −Z) looks towards (x, z). */
  private static face(fromX: number, fromZ: number, x: number, z: number): number {
    return Math.atan2(-(x - fromX), -(z - fromZ));
  }
  private wave(f: Folk): void {
    f.armR.rotation.z = 2.4;
    setTimeout(() => (f.armR.rotation.z = 0), 1500);
  }
  private shakeHead(f: Folk): void {
    const t0 = performance.now();
    const tick = () => {
      const k = (performance.now() - t0) / 900;
      f.head.rotation.y = k < 1 ? Math.sin(k * Math.PI * 4) * 0.4 : 0;
      if (k < 1) requestAnimationFrame(tick);
    };
    tick();
  }
  /** Seated cross-legged on the ground (or on a seat of height `seatY`). */
  private sit(f: Folk, x: number, z: number, rotY: number, seatY = 0): void {
    f.group.position.set(x, seatY - 0.55 * f.group.scale.y, z);
    f.group.rotation.y = rotY;
    f.legL.rotation.x = f.legR.rotation.x = -1.3;
    f.legL.position.z = f.legR.position.z = -0.3;
    f.legL.position.y = f.legR.position.y = 0.62;
    this.root.add(f.group);
  }
  private burst(at: THREE.Vector3, n: number, color: number, speed = 2, size = 0.4, gravity = 4, life = 0.7): void {
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.puff, color, transparent: true, depthWrite: false }));
      s.position.copy(at);
      s.scale.setScalar(size);
      this.root.add(s);
      const a = Math.random() * Math.PI * 2;
      const e = (Math.random() - 0.3) * Math.PI * 0.5;
      const v = speed * (0.6 + Math.random() * 0.4);
      this.particles.push({ s, v: new THREE.Vector3(Math.cos(a) * Math.cos(e) * v, Math.sin(e) * v + speed * 0.4, Math.sin(a) * Math.cos(e) * v), life: 0, max: life + Math.random() * 0.6, g: gravity });
    }
  }
  private personTap(f: Folk, lines: () => string[], r = 2.3): Interactable {
    return {
      object: f.group,
      position: f.group.position.clone().setY(0),
      radius: r,
      keepClear: 1.5,
      requiresClick: true,
      interact: () => {
        this.wave(f);
        this.tell(lines());
        return false;
      },
    };
  }
  /** A tap target without a body (a building, a stall): an invisible box. */
  private tapAt(x: number, z: number, y: number, size: [number, number, number], standAt: [number, number], r: number, act: () => boolean | void): Interactable {
    const hit = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    hit.position.set(x, y, z);
    this.root.add(hit);
    return {
      object: hit,
      position: new THREE.Vector3(standAt[0], 0, standAt[1]),
      radius: r,
      requiresClick: true,
      interact: () => act() ?? false,
    };
  }
  /** An artefact flies into her hands: bag + flag + fanfare + how many are left. */
  private award(a: ArtId, obj: THREE.Object3D, before: string[] = []): void {
    if (this.hasArt(a)) return;
    this.ctx.setFlag(`bgd:art:${a}`, 1);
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
        const n = BGD_ARTEFACTS.filter((x) => this.hasArt(x)).length;
        const left = BGD_ARTEFACTS.length - n;
        this.tell([
          ...before,
          `Encontraste um tesouro: ${ART_NAME[a]}!`,
          ART_FACT[a],
          left > 0 ? `Já tens ${n === 1 ? 'um' : 'dois'}. Falta${left > 1 ? 'm' : ''} ${left === 1 ? 'um' : 'dois'}!` : 'Já tens os três tesouros! Vamos à máquina do tempo!',
        ]);
      },
    });
  }
  /** A treasure in plain sight with golden sparkles: walking up to it (or tapping it) = it's hers. */
  private placeTreasure(id: ArtId, model: THREE.Object3D, scale: number, x: number, z: number, y: number, radius: number, line: string): THREE.Group {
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
      radius,
      interact: () => {
        if (this.hasArt(id)) return;
        glint.removeFromParent();
        this.award(id, g, [line]);
      },
    });
    return g;
  }

  // ------------------------------------------------------------------ the Casa da Sabedoria
  private buildCasa(obstacles: Obstacle[]): void {
    // the lectern (a folding X-stand on a low table) with the book of numerals
    const wood = mat(0x7a4f2a);
    const table = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.62, 0.7), wood);
    table.position.set(LECTERN.x, 0.31, LECTERN.z);
    this.root.add(table);
    for (const s of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.6), wood);
      leg.position.set(LECTERN.x + s * 0.12, 0.85, LECTERN.z);
      leg.rotation.z = s * 0.55;
      this.root.add(leg);
    }
    obstacles.push(box(LECTERN.x, LECTERN.z, 0.5));
    this.placeTreasure('livro', bookModel(), 1.3, LECTERN.x, LECTERN.z, 1.05, 1.9, 'O livro dos algarismos! Tem os números de zero a nove.');
    addNoSpawnZone({ minX: LECTERN.x - 2, maxX: LECTERN.x + 2, minZ: LECTERN.z - 2, maxZ: LECTERN.z + 2 });
    // the librarian and the pile of books on the floor (walk into it = they fly back to the gap on the shelf)
    const lib = arab({ skin: 0xd9a77c, hair: 0x6b6b6b, robe: 0x2b8a3e, trim: 0xf2c94c, head: 'turban', beard: 0xadb5bd });
    this.place(lib, LIBRARIAN.x, LIBRARIAN.z, BaghdadPlay.face(LIBRARIAN.x, LIBRARIAN.z, LIBRARIAN.x + 3, LIBRARIAN.z + 1), obstacles, 0.45);
    this.sages.push(lib);
    const done = this.flag('bgd:books') > 0;
    const colors = [0x9c2f2f, 0x1c3f8a, 0x2b8a3e, 0xc2410c, 0x5c3d7a];
    for (let k = 0; k < 5; k++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.32), mat(colors[k]));
      if (done) this.shelve(b, k);
      else {
        b.position.set(BOOK_PILE.x + (k % 2) * 0.05, 0.04 + k * 0.075, BOOK_PILE.z + (k % 3) * 0.04);
        b.rotation.y = k * 0.4;
      }
      this.root.add(b);
      this.pile.push(b);
    }
    const putAway = () => {
      if (this.flag('bgd:books') || this.booksFlying > 0) return;
      this.booksFlying = 5;
      this.bookT = 0;
      this.wave(lib);
      this.tell(['Obrigado! Vamos arrumar os livros na estante.']);
    };
    this.things.push(
      { object: this.pile[0], position: new THREE.Vector3(BOOK_PILE.x + 0.9, 0, BOOK_PILE.z), radius: 1.3, interact: putAway },
      this.tapAt(BOOK_PILE.x, BOOK_PILE.z, 0.3, [0.8, 0.6, 0.8], [BOOK_PILE.x + 0.9, BOOK_PILE.z], 1.6, () => {
        if (this.flag('bgd:books')) this.tell(['Os livros já estão todos arrumados!']);
        else putAway();
      }),
      this.personTap(lib, () =>
        this.flag('bgd:books')
          ? ['Obrigado pela ajuda!', 'Aqui guardamos livros de todo o mundo: dos gregos, dos persas e dos indianos.']
          : ['Sou o bibliotecário da Casa da Sabedoria.', 'Ai, caíram-me uns livros ao chão! Ajudas-me a arrumá-los?'],
      ),
    );
    addNoSpawnZone({ minX: BOOK_PILE.x - 1.5, maxX: BOOK_PILE.x + 2, minZ: BOOK_PILE.z - 1.5, maxZ: LIBRARIAN.z + 1 });
    // the mathematician, sitting on a carpet with a sand board full of numbers
    const rug = carpetMesh(3, 1.6, 2.2).g;
    rug.position.set(COUNTER.x, 0.03, COUNTER.z);
    rug.rotation.y = Math.PI / 2;
    this.root.add(rug);
    this.sit(this.counter, COUNTER.x + 0.3, COUNTER.z, Math.PI / 2);
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.05, 0.5), mat(0xe8c27a));
    board.position.set(COUNTER.x - 0.6, 0.1, COUNTER.z);
    this.root.add(board);
    obstacles.push(box(COUNTER.x, COUNTER.z, 0.8));
    this.things.push({
      object: this.counter.group,
      position: new THREE.Vector3(COUNTER.x - 1.6, 0, COUNTER.z),
      radius: 2.4,
      requiresClick: true,
      interact: () => {
        this.wave(this.counter);
        if (this.t - this.sumsAt < SUMS_EVERY) {
          this.tell(['Já fizemos uma conta! Volta daqui a bocadinho para fazermos outra.']);
          return false;
        }
        this.sumsAt = this.t;
        const [text, answers] = SUMS[Math.floor(Math.random() * SUMS.length)];
        void this.ctx.ask({ text, answers }, SUMS_REWARD).then((ok) => {
          if (ok) this.tell(['Muito bem! Com os algarismos e o zero, as contas ficam fáceis!']);
        });
        return false;
      },
    });
    // two sábios reading on carpets in the courtyard
    for (const [x, z, rot, robe] of [[-30, -47, -Math.PI / 2, 0x7a4f2a], [-46, -33, Math.PI, 0x1c5fb3]] as const) {
      const rg = carpetMesh(x > -40 ? 1 : 4, 1.4, 1.9).g;
      rg.position.set(x, 0.03, z);
      this.root.add(rg);
      const s = arab({ skin: 0xd9a77c, hair: 0x6b6b6b, robe, trim: 0xf2c94c, head: 'turban', beard: 0xdee2e6 });
      this.sit(s, x, z, rot);
      s.armL.rotation.x = s.armR.rotation.x = 1.0;
      const bk = bookModel();
      bk.scale.setScalar(0.9);
      const fwd = new THREE.Vector3(-Math.sin(rot), 0, -Math.cos(rot));
      bk.position.set(x + fwd.x * 0.55, 0.62, z + fwd.z * 0.55);
      bk.rotation.y = rot;
      bk.rotation.x = 0.4;
      this.root.add(bk);
      obstacles.push(box(x, z, 0.7));
      this.sages.push(s);
      this.things.push(this.personTap(s, () => (x > -40
        ? ['Aqui na Casa da Sabedoria lemos livros e escrevemos livros novos!', 'Estudamos as estrelas, os números e o corpo humano.']
        : ['Traduzimos para árabe os livros dos sábios gregos, persas e indianos.', 'Assim, ninguém perde o que eles sabiam!']), 2.4));
    }
    // the fountain of lions: walking up to its rim = splash, and the first time the narrator tells what it is
    this.things.push({
      object: this.world.jets[0],
      position: new THREE.Vector3(FOUNTAIN.x, 0, FOUNTAIN.z),
      radius: FOUNTAIN.r + 2.3,
      interact: () => {
        noise(0.8, 1800, 0.05, 0.5);
        this.burst(new THREE.Vector3(FOUNTAIN.x, 1.3, FOUNTAIN.z), 10, 0xbfe7ff, 1.6, 0.25, 4, 0.6);
        this.once('bgd:fountain', ['Uma fonte com doze leões! Deitam água pela boca.', 'Há uma fonte assim num palácio de Espanha, a Alhambra.']);
      },
    });
  }
  /** Where book k of the pile stands on the shelf (in the gap of the last bookcase). */
  private shelve(b: THREE.Mesh, k: number): void {
    b.rotation.set(0, 0, Math.PI / 2);
    b.scale.set(1, 1, 1);
    b.position.set(BOOK_GAP.x, BOOK_GAP.y + 0.2, BOOK_GAP.z - 0.3 + k * 0.08);
    b.rotation.set(Math.PI / 2, 0, 0);
    b.scale.set(1, 1, 1);
    // standing up: spine to the room (+X)
    b.rotation.set(0, Math.PI / 2, Math.PI / 2);
  }
  private updateCasa(dt: number, paused: boolean): void {
    if (this.near(CASA_GATE_X, CASA.z1 - 3, 7)) this.once('bgd:casa', ['A Casa da Sabedoria!', 'Era uma biblioteca enorme, onde os sábios estudavam e escreviam livros.']);
    if (this.booksFlying > 0 && !paused) {
      this.bookT += dt;
      const k = 5 - this.booksFlying;
      const b = this.pile[4 - k];
      const u = Math.min(1, this.bookT / 0.55);
      if (!b.userData.from) b.userData.from = b.position.clone();
      const from = b.userData.from as THREE.Vector3;
      const to = new THREE.Vector3(BOOK_GAP.x, BOOK_GAP.y + 0.2, BOOK_GAP.z - 0.3 + (4 - k) * 0.08);
      b.position.lerpVectors(from, to, u);
      b.position.y += Math.sin(u * Math.PI) * 0.8;
      b.rotation.y += dt * 8;
      if (u >= 1) {
        this.shelve(b, 4 - k);
        tone(600 + k * 90, 0, 0.1, 'triangle', 0.05);
        this.booksFlying--;
        this.bookT = 0;
        if (this.booksFlying === 0 && !this.flag('bgd:books')) {
          this.ctx.setFlag('bgd:books', 1);
          this.ctx.addCoins(BOOKS_REWARD);
          feel('kind');
          [523, 659, 784].forEach((f, i) => tone(f, i * 0.1, 0.15, 'triangle', 0.06));
          this.tell(['Os livros estão arrumados!', 'O bibliotecário dá-te duas moedas.']);
        }
      }
    }
    // the sábios turn pages now and then; the mathematician draws in the sand
    this.sages.forEach((s, i) => (s.head.rotation.x = 0.25 + Math.sin(this.t * 0.7 + i) * 0.08));
    this.counter.armR.rotation.x = 0.9 + Math.sin(this.t * 2.4) * 0.2;
    // the fountain's water shimmers (the jets pulse)
    this.world.jets.forEach((j, i) => (j.scale.y = 1 + Math.sin(this.t * 6 + i) * 0.04));
  }

  // ------------------------------------------------------------------ the observatory
  private buildObservatory(obstacles: Obstacle[]): void {
    // the astrolabe on a little brass stand beside the astronomer
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.25, 1.0, 10), mat(0x8a6514, { metalness: 0.5, roughness: 0.4 }));
    stand.position.set(ASTROLABE.x, 0.5, ASTROLABE.z);
    this.root.add(stand);
    obstacles.push(box(ASTROLABE.x, ASTROLABE.z, 0.3));
    this.placeTreasure('astrolabio', astrolabeModel(), 1.2, ASTROLABE.x, ASTROLABE.z, 1.0, 1.8, 'O sábio diz: Com ele sabemos as horas pelas estrelas!');
    // the astronomer looks at the sky through a sighting tube
    this.place(this.astronomer, ASTRONOMER.x, ASTRONOMER.z, BaghdadPlay.face(ASTRONOMER.x, ASTRONOMER.z, OBS.x, OBS.z - 6), obstacles, 0.45);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.0, 8), mat(0xc9a13b, { metalness: 0.6, roughness: 0.3 }));
    tube.position.set(0, -0.6, 0);
    this.astronomer.armR.add(tube);
    this.astronomer.armR.rotation.x = 2.7; // the tube up to his eye, pointing at the sky
    this.astronomer.armL.rotation.x = 2.3;
    this.astronomer.head.rotation.x = 0.35;
    this.things.push(
      this.personTap(this.astronomer, () => ['Sou astrónomo. Estudo as estrelas e os planetas!', 'Com o astrolábio sabemos as horas pelas estrelas!'], 2.4),
      this.tapAt(ARMILLARY.x, ARMILLARY.z, 1.8, [1.7, 1.7, 1.7], [ARMILLARY.x - 1.4, ARMILLARY.z + 1], 2.4, () => {
        this.armSpin = 4;
        chime();
        this.onceNow('armillary', ['Esta esfera de anéis ajuda os sábios a estudar o céu e as estrelas.']);
      }),
      this.tapAt(MINARET.x, MINARET.z, 8, [9, 16, 9], [MINARET.x, MINARET.z + MINARET.r + 2.2], 3, () => {
        this.onceNow('minaret', ['Um minarete em espiral! Sobe às voltas, como a casca de um caracol.']);
      }),
    );
    addNoSpawnZone({ minX: ASTROLABE.x - 2, maxX: ASTRONOMER.x + 2, minZ: ASTRONOMER.z - 2, maxZ: ASTROLABE.z + 2 });
  }

  // ------------------------------------------------------------------ the souk
  private buildSouk(): void {
    const zN = SOUK.z0 - 1.3; // where a seller stands behind a north-row counter
    const buyAt = (x: number) => new THREE.Vector3(x, 0, SOUK.z0 + 1.0);
    // spice seller
    const spice = arab({ skin: 0xc68b5e, hair: 0x111111, robe: 0xe8590c, trim: 0x7a2a2a, head: 'turban', headColor: 0xf2c94c, beard: 0x111111 });
    this.place(spice, SPICE_X, zN, Math.PI, null);
    this.sellers.push(spice);
    this.things.push({
      ...this.personTap(spice, () => ['Canela, açafrão, cominhos… Cheira tão bem!', 'As especiarias vinham de muito longe, de barco e de camelo.'], 2.6),
      position: buyAt(SPICE_X),
      interact: () => {
        this.wave(spice);
        for (const c of this.world.cones.filter((c) => Math.abs(c.x - SPICE_X) < 3)) this.burst(new THREE.Vector3(c.x, 1.5, c.z), 3, c.color, 1.2, 0.35, -0.3, 1.0);
        noise(0.4, 3000, 0.04, 0.5);
        this.tell(['Canela, açafrão, cominhos… Cheira tão bem!', 'As especiarias vinham de muito longe, de barco e de camelo.']);
        return false;
      },
    });
    // tea and dates: glasses of mint tea and bowls of dates on the counter
    const tea = arab({ skin: 0xd9a77c, hair: 0x111111, robe: 0x2b8a3e, trim: 0xf2c94c, woman: true, head: 'scarf', headColor: 0xf8f1e0 });
    this.place(tea, TEA_X, zN, Math.PI, null);
    this.sellers.push(tea);
    for (let k = 0; k < 4; k++) {
      const gl = teaGlass();
      gl.scale.setScalar(1.4);
      gl.position.set(TEA_X - 1.8 + k * 0.25, 0.85, SOUK.z0 - 0.45);
      this.root.add(gl);
      const db = datesBowl();
      db.scale.setScalar(1.3);
      db.position.set(TEA_X + 0.8 + (k % 2) * 0.45, 0.85, SOUK.z0 - 0.45 - Math.floor(k / 2) * 0.3);
      this.root.add(db);
    }
    const pot = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), mat(0xc9a13b, { metalness: 0.6, roughness: 0.3 }));
    pot.position.set(TEA_X - 0.6, 1.02, SOUK.z0 - 0.45);
    this.root.add(pot);
    for (const kind of ['bgd-cha', 'bgd-tamaras'] as const) {
      const isTea = kind === 'bgd-cha';
      const cost = isTea ? TEA_COST : DATES_COST;
      this.things.push(this.tapAt(TEA_X + (isTea ? -1.2 : 1.2), SOUK.z0 - 0.5, 0.9, [2.2, 1.0, 1.0], [TEA_X + (isTea ? -1.2 : 1.2), SOUK.z0 + 1.0], 1.6, () => {
        if (this.ctx.coins() < cost) {
          nope();
          this.shakeHead(tea);
          this.tell([isTea ? 'O chá de menta custa uma moeda.' : 'As tâmaras custam uma moeda.']);
          return false;
        }
        this.ctx.addCoins(-cost);
        feel('shop');
        this.wave(tea);
        [659, 784].forEach((f, i) => tone(f, i * 0.09, 0.12, 'triangle', 0.05));
        this.ctx.give(kind);
        this.tell([isTea ? 'Um chá de menta, docinho! Toca nele para beberes.' : 'Tâmaras doces, da palmeira! Toca nelas para comeres.']);
        return true;
      }));
    }
    this.things.push(this.personTap(tea, () => ['Chá de menta e tâmaras! Cada um custa uma moeda.'], 2.6));
    // lanterns: hanging all over the stall; one to carry costs 3
    const lant = arab({ skin: 0xc68b5e, hair: 0x2b2b2b, robe: 0x1c3f8a, trim: 0xf2c94c, head: 'cap', headColor: 0xc92a2a, beard: 0x2b2b2b });
    this.place(lant, LANTERN_X, zN, Math.PI, null);
    this.sellers.push(lant);
    const cols = [0xffa94d, 0x69db7c, 0x4dabf7, 0xff6b6b, 0xda77f2, 0xffd43b];
    for (let k = 0; k < 6; k++) {
      const l = arabLantern(cols[k], 0.85);
      l.position.set(LANTERN_X - 2 + k * 0.8, 2.5, SOUK.z0 - 0.4);
      this.root.add(l);
    }
    const buyLantern = () => {
      if (this.ctx.coins() < LANTERN_COST) {
        nope();
        this.shakeHead(lant);
        this.tell(['A lanterna custa três moedas.']);
        return false;
      }
      this.ctx.addCoins(-LANTERN_COST);
      feel('shop');
      this.wave(lant);
      [659, 784, 988].forEach((f, i) => tone(f, i * 0.09, 0.12, 'triangle', 0.05));
      this.ctx.give('bgd-lanterna');
      this.tell(['Uma lanterna de vidros coloridos! Brilha tanto!']);
      return true;
    };
    this.things.push(
      this.tapAt(LANTERN_X, SOUK.z0 - 0.5, 1.4, [STALL_D, 2.4, 1.0], [LANTERN_X, SOUK.z0 + 1.0], 1.8, buyLantern),
      { ...this.personTap(lant, () => []), position: buyAt(LANTERN_X), interact: buyLantern },
    );
    // the flying carpets: rolled carpets leaning on the wall, one laid out on the counter, the carpet seller
    const cs = arab({ skin: 0xd9a77c, hair: 0x111111, robe: 0x7a2a6b, trim: 0xf2c94c, head: 'turban', headColor: 0xfab005, beard: 0x111111 });
    this.place(cs, CARPET_X + 1.4, zN, Math.PI, null);
    this.sellers.push(cs);
    for (let k = 0; k < 4; k++) {
      const rc = rolledCarpet(k + 1, 1.9);
      rc.position.set(CARPET_X - 2 + k * 0.4, 1.0, SOUK.z0 - STALL_D + 0.55);
      rc.rotation.x = 0.25;
      this.root.add(rc);
    }
    const shown = carpetMesh(2, 1.2, 1.8);
    shown.g.position.set(CARPET_X - 0.8, 0.87, SOUK.z0 - 0.5);
    shown.g.rotation.y = Math.PI / 2;
    shown.g.scale.set(1, 1, 0.5);
    this.root.add(shown.g);
    // a little carpet floating above the stall, to show what they do
    const demo = carpetMesh(4, 0.8, 1.2);
    demo.g.position.set(CARPET_X - 0.6, 2.2, SOUK.z0 + 0.2);
    demo.g.name = 'demoCarpet';
    this.root.add(demo.g);
    const buyCarpet = (): boolean => {
      if (this.ctx.carried() === CARPET_ITEM || this.ctx.bagCount(CARPET_ITEM) > 0) {
        this.tell(['Já tens um tapete voador! Toca nele, à esquerda, para voares.']);
        return false;
      }
      if (this.ctx.coins() < CARPET_COST) {
        nope();
        this.shakeHead(cs);
        this.tell(['O tapete voador custa duas moedas.']);
        return false;
      }
      this.ctx.addCoins(-CARPET_COST);
      feel('shop');
      this.wave(cs);
      [659, 784, 988, 1175].forEach((f, i) => tone(f, i * 0.09, 0.14, 'triangle', 0.05));
      this.ctx.give(CARPET_ITEM); // (in her hand: update() takes off at once)
      return false;
    };
    this.things.push(
      this.tapAt(CARPET_X - 0.8, SOUK.z0 - 0.5, 1.2, [STALL_D, 2.4, 1.0], [CARPET_X - 0.8, SOUK.z0 + 1.0], 1.8, buyCarpet),
      { ...this.personTap(cs, () => []), position: buyAt(CARPET_X + 1.4), interact: buyCarpet },
    );
    addNoSpawnZone({ minX: SOUK.x0 - 2, maxX: SOUK.x1 + 2, minZ: SOUK.z0 - 1, maxZ: SOUK.z1 + 1 });
  }

  // ------------------------------------------------------------------ the storyteller
  private buildStory(obstacles: Obstacle[]): void {
    // a big carpet on the ground, his cushion, her cushion, children listening
    const rug = carpetMesh(0, 4.2, 5.6).g;
    rug.position.set(STORY.x - 1.4, 0.03, STORY.z);
    rug.rotation.y = Math.PI / 2;
    this.root.add(rug);
    for (const [x, c] of [[STORY.x, 0x2b8a3e], [CUSHION.x, 0xc92a2a]] as const) {
      const cu = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.25, 12), mat(c));
      cu.position.set(x, 0.15, STORY.z);
      cu.scale.z = 0.8;
      this.root.add(cu);
    }
    this.sit(this.storyteller, STORY.x, STORY.z, BaghdadPlay.face(STORY.x, STORY.z, CUSHION.x, STORY.z), 0.28); // facing his listeners (he had his back to them — Telmo 2026-12-13)
    obstacles.push(box(STORY.x, STORY.z, 0.6));
    for (const [dx, dz, robe] of [[-1.6, -1.6, 0x4dabf7], [-1.9, 1.5, 0xf783ac], [-3.4, -0.9, 0x51cf66]] as const) {
      const kid = arab({ skin: [0xd9a77c, 0xc68b5e, 0xe0b48c][this.listeners.length], hair: 0x1b1210, robe, trim: 0xf2c94c, head: robe === 0xf783ac ? 'braid' : 'cap', headColor: 0xffffff, scale: 0.6 });
      const x = STORY.x + dx;
      const z = STORY.z + dz;
      this.sit(kid, x, z, BaghdadPlay.face(x, z, STORY.x, STORY.z));
      obstacles.push(box(x, z, 0.35));
      this.listeners.push(kid);
    }
    // walking up to him: the story of the stolen lamp (and giving it back)
    this.things.push({
      object: this.storyteller.group,
      position: new THREE.Vector3(STORY.x - 1.5, 0, STORY.z),
      radius: 3.3,
      interact: () => this.meetStoryteller(),
    });
    // tapping him: hear the story (sitting on the cushion) once the lamp is back
    this.things.push({
      object: this.storyteller.group,
      position: new THREE.Vector3(CUSHION.x, 0, CUSHION.z),
      radius: 2.6,
      requiresClick: true,
      seat: this.cushion,
      interact: () => {
        this.wave(this.storyteller);
        if (this.hasLamp()) {
          this.returnLamp(false);
          return true;
        }
        if (this.stage() === Lamp.Back) return true;
        this.meetStoryteller(true);
        return false;
      },
    });
    addNoSpawnZone({ minX: STORY.x - 5, maxX: STORY.x + 2, minZ: STORY.z - 4, maxZ: STORY.z + 4 });
  }
  private hasLamp(): boolean {
    return this.ctx.carried() === LAMP_ITEM || this.ctx.bagCount(LAMP_ITEM) > 0;
  }
  private meetStoryteller(tapped = false): void {
    if (this.hasLamp()) {
      this.returnLamp(true);
      return;
    }
    const s = this.stage();
    if (s === Lamp.None) {
      this.setStage(Lamp.Told);
      this.tell(['Ai, ai! Sou o contador de histórias.', 'Um dos quarenta ladrões roubou a minha lâmpada mágica!', 'Fugiu pelo mercado e deixou pegadas de especiarias no chão. Segue as pegadas coloridas!']);
    } else if (s === Lamp.Told) {
      if (tapped) this.tell(['Segue as pegadas coloridas pelo mercado! Vão dar ao ladrão.']);
      else this.onceNow('story-told', ['Segue as pegadas coloridas pelo mercado!']);
    } else if (s === Lamp.Fled || s === Lamp.Open) {
      if (tapped) this.tell(['O ladrão fugiu para uma gruta nas rochas? Traz-me a minha lâmpada!']);
      else this.onceNow('story-fled', ['Encontra a minha lâmpada, por favor!']);
    } else if (s === Lamp.Back) {
      if (!tapped) this.onceNow('story-again', ['Queres ouvir outra história? Toca em mim e senta-te na almofada!']);
    }
  }
  /** She gives the lamp back: +3 coins once, the lamp becomes her treasure, and she sits down for the story. */
  private returnLamp(seatHer: boolean): void {
    if (!this.hasLamp()) return;
    this.ctx.useUp(LAMP_ITEM);
    this.setStage(Lamp.Back);
    if (!this.flag('bgd:lampcoins')) {
      this.ctx.setFlag('bgd:lampcoins', 1);
      this.ctx.addCoins(LAMP_REWARD);
      feel('kind');
    }
    this.wave(this.storyteller);
    const gift = lampModel();
    gift.position.set(STORY.x - 0.6, 1.0, STORY.z);
    this.root.add(gift);
    this.award('lampada', gift, ['Obrigado! Encontraste a minha lâmpada!', 'Dou-te três moedas. E a lâmpada fica para ti!']);
    this.tell(['Senta-te na almofada. Vou contar-te uma história!']);
    if (seatHer) this.ctx.ride?.(this.cushion);
  }
  storySit(): void {
    this.storyI = 0;
    this.storyAt = this.t + 1.5;
    this.storyLineAt = this.t;
    this.ctx.stopWalking?.();
  }
  storyStand(): void {
    if (this.storyI >= 0 && this.storyI < STORY_LINES.length) {
      if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
      this.tell(['Volta quando quiseres ouvir o resto da história!']);
    }
    this.storyI = -1;
  }
  private updateStory(paused: boolean): void {
    const st = this.storyteller;
    const telling = this.storyI >= 0 && this.storyI <= STORY_LINES.length;
    st.armR.rotation.x = telling ? 1.2 + Math.sin(this.t * 2.2) * 0.4 : 0.3;
    st.armL.rotation.x = telling ? 1.0 + Math.sin(this.t * 1.7 + 1) * 0.35 : 0.3;
    st.head.rotation.y = telling ? Math.sin(this.t * 0.8) * 0.2 : 0;
    this.listeners.forEach((k, i) => (k.head.rotation.x = Math.sin(this.t * 0.9 + i) * 0.06));
    if (!telling || paused || !this.cushion.active || this.t < this.storyAt) return;
    // wait for silence (and for the narrator's lines first) — but never forever, if the voice gets stuck
    const busy = this.queue.length > 0 || (typeof speechSynthesis !== 'undefined' && (speechSynthesis.speaking || speechSynthesis.pending));
    if (busy && this.t - this.storyLineAt < 16) {
      this.storyAt = this.t + 0.5;
      return;
    }
    if (this.storyI < STORY_LINES.length) {
      this.ctx.say([STORY_LINES[this.storyI]]);
      this.storyI++;
      this.storyAt = this.t + 1.0;
      this.storyLineAt = this.t;
    } else {
      // the end: the children clap
      clap(10);
      this.listeners.forEach((k) => this.wave(k));
      this.storyI = STORY_LINES.length + 1;
      this.tell(['Gostaste? Toca em mim se quiseres ouvir outra vez!']);
    }
  }

  // ------------------------------------------------------------------ the stolen lamp (the hard task)
  /** A trail of spice footprints (left, right…) along a polyline, in yellow, orange and red. */
  private buildTrail(pts: [number, number][], seed: number): THREE.InstancedMesh {
    const foot = new THREE.CircleGeometry(0.1, 10);
    foot.scale(0.85, 1.6, 1);
    foot.rotateX(-Math.PI / 2);
    const spots: { x: number; z: number; a: number }[] = [];
    let side = 1;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      const n = Math.max(1, Math.floor(L / 0.6));
      const a = Math.atan2(-(bx - ax), -(bz - az));
      const px = Math.cos(a);
      const pz = -Math.sin(a);
      for (let k = 0; k < n; k++) {
        const u = k / n;
        spots.push({ x: ax + (bx - ax) * u + px * side * 0.14, z: az + (bz - az) * u + pz * side * 0.14, a });
        side = -side;
      }
    }
    const im = new THREE.InstancedMesh(foot, new THREE.MeshStandardMaterial({ roughness: 1, emissive: 0x3a2000, emissiveIntensity: 0.6 }), spots.length);
    const r = rng(seed);
    const cols = [0xf2a516, 0xe8590c, 0xc92a2a, 0xffd43b];
    spots.forEach((s, i) => {
      im.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(s.x, 0.025, s.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s.a, 0)), new THREE.Vector3(1, 1, 1)));
      im.setColorAt(i, new THREE.Color(cols[Math.floor((i / 8 + r() * 0.5) % cols.length)]));
    });
    im.visible = false;
    this.root.add(im);
    return im;
  }
  private buildHunt(obstacles: Obstacle[]): void {
    // the three hanging carpets on wooden frames (each faces +X); a cat behind two of them, the thief behind the third
    HIDES.forEach((h, i) => {
      const frame = new THREE.Group();
      frame.position.set(h.x, 0, h.z);
      const wood = mat(0x7a4f2a);
      for (const s of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 2.8, 6), wood);
        post.position.set(0, 1.4, s * (HIDE_W / 2 + 0.15));
        frame.add(post);
        obstacles.push({ minX: h.x - 0.15, maxX: h.x + 0.15, minZ: h.z + s * (HIDE_W / 2 + 0.15) - 0.15, maxZ: h.z + s * (HIDE_W / 2 + 0.15) + 0.15 });
      }
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, HIDE_W + 0.5, 6), wood);
      bar.rotation.x = Math.PI / 2;
      bar.position.y = 2.65;
      frame.add(bar);
      const pivot = new THREE.Group();
      pivot.position.y = 2.6;
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(HIDE_W, 2.4), new THREE.MeshStandardMaterial({ map: carpetTex(i + 2), side: THREE.DoubleSide, roughness: 0.9 }));
      cloth.rotation.y = Math.PI / 2; // faces +X
      cloth.position.y = -1.22;
      cloth.castShadow = true;
      pivot.add(cloth);
      frame.add(pivot);
      this.root.add(frame);
      obstacles.push({ minX: h.x - 0.12, maxX: h.x + 0.12, minZ: h.z - HIDE_W / 2, maxZ: h.z + HIDE_W / 2 });
      this.hides.push({ pivot, lift: 0 });
      // walking up to the front (or tapping it) = she peeks behind
      this.things.push(
        { object: cloth, position: new THREE.Vector3(h.x + 1.1, 0, h.z), radius: 1.4, interact: () => this.peek(i) },
        this.tapAt(h.x, h.z, 1.4, [0.4, 2.4, HIDE_W], [h.x + 1.1, h.z], 1.8, () => this.peek(i)),
      );
      if (i !== HIDE_RIGHT) {
        const cat = catModel(i ? 0xf08c00 : 0x495057);
        const home = new THREE.Vector3(h.x - 0.7, 0, h.z);
        cat.position.copy(home);
        cat.rotation.y = -Math.PI / 2;
        this.root.add(cat);
        this.cats.push({ g: cat, home, t: -1, to: home.clone() });
      }
    });
    // the thief behind the right carpet (also caught if she walks round behind it)
    this.root.add(this.thief.group);
    this.things.push({
      object: this.thief.group,
      position: new THREE.Vector3(HIDES[HIDE_RIGHT].x - 1.1, 0, HIDES[HIDE_RIGHT].z),
      radius: 1.5,
      interact: () => {
        if (this.stage() < Lamp.Fled && !this.run) this.reveal();
      },
    });
    addNoSpawnZone({ minX: HIDES[0].x - 4, maxX: HIDES[0].x + 3, minZ: HIDES[0].z - 3, maxZ: HIDES[2].z + 3 });
    // the cave: gold, jars, the lamp on a rock in the middle of the chamber
    const gold = mat(0xf2c94c, { metalness: 0.7, roughness: 0.3, emissive: 0x5c4000, emissiveIntensity: 0.4 });
    const r = rng(31);
    const coins: THREE.Matrix4[] = [];
    for (const [cx, cz] of [[CAVE.x0 + 1.2, CAVE.z1 - 1.2], [CAVE.x1 - 1.2, CAVE.z1 - 1.4], [CAVE.x0 + 1.0, CAVE.z0 + 1.8]] as const) {
      for (let k = 0; k < 40; k++) {
        const a = r() * Math.PI * 2;
        const d = Math.sqrt(r()) * 0.9;
        coins.push(new THREE.Matrix4().compose(new THREE.Vector3(cx + Math.cos(a) * d, 0.05 + (0.9 - d) * 0.5 * r(), cz + Math.sin(a) * d), new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 0.6, r() * 3, r() * 0.6)), new THREE.Vector3(1, 1, 1)));
      }
      obstacles.push(box(cx, cz, 0.9));
    }
    const coinIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.09, 0.025, 10), gold, coins.length);
    coins.forEach((m, i) => coinIM.setMatrixAt(i, m));
    this.root.add(coinIM);
    for (const [jx, jz, c] of [[CAVE.x1 - 0.6, CAVE.z0 + 1.0, 0xc2410c], [CAVE.x1 - 0.6, CAVE.z0 + 2.2, 0x1c5fb3], [CAVE.x0 + 0.6, CAVE.z0 + 3.3, 0x2b8a3e], [CAVE.x1 - 0.7, CAVE.z0 + 3.6, 0xc2410c]] as const) {
      const jar = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), mat(c, { roughness: 0.5 }));
      jar.scale.set(1, 1.35, 1);
      jar.position.set(jx, 0.55, jz);
      this.root.add(jar);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.25, 10), mat(c, { roughness: 0.5 }));
      neck.position.set(jx, 1.18, jz);
      this.root.add(neck);
      obstacles.push(box(jx, jz, 0.45));
    }
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), new THREE.MeshStandardMaterial({ color: 0x9c7a52, flatShading: true }));
    rock.scale.set(1, 0.7, 1);
    rock.position.set(LAMP_SPOT.x, 0.3, LAMP_SPOT.z);
    this.root.add(rock);
    obstacles.push(box(LAMP_SPOT.x, LAMP_SPOT.z, 0.4));
    this.lamp.position.set(LAMP_SPOT.x, 0.6, LAMP_SPOT.z);
    this.lamp.scale.setScalar(1.6);
    this.lamp.add(this.lampGlint);
    this.root.add(this.lamp);
    this.things.push(
      { object: this.lamp, position: new THREE.Vector3(LAMP_SPOT.x, 0, LAMP_SPOT.z - 0.9), radius: 1.3, interact: () => this.takeLamp() },
      { object: this.world.door, position: new THREE.Vector3(DOOR.x, 0, DOOR.z - 1.4), radius: 1.6, interact: () => this.touchDoor() },
      this.tapAt(DOOR.x, DOOR.z - 0.3, 1.5, [DOOR.w + 0.6, 3, 0.8], [DOOR.x, DOOR.z - 1.4], 2.2, () => this.touchDoor(true)),
    );
  }
  /** Show / hide the hunt's pieces as its stage says (start, reload). */
  private syncHunt(): void {
    const s = this.stage();
    const thiefAt = s < Lamp.Fled ? new THREE.Vector3(HIDES[HIDE_RIGHT].x - 0.9, 0, HIDES[HIDE_RIGHT].z) : new THREE.Vector3(-53.4, 0, 54.6);
    this.thief.group.position.copy(thiefAt);
    this.thief.group.rotation.y = s < Lamp.Fled ? -Math.PI / 2 : Math.PI * 0.8;
    this.thief.group.visible = s <= Lamp.Fled;
    this.lamp.visible = s <= Lamp.Open;
    this.doorOpen = this.doorWant = s >= Lamp.Open ? 1 : 0;
    this.setDoorBlock(this.doorOpen > 0.5);
    this.placeDoor();
  }
  private setDoorBlock(open: boolean): void {
    const o = this.world.doorObstacle;
    const k = this.world.obstacles.indexOf(o);
    if (open && k >= 0) this.world.obstacles.splice(k, 1);
    if (!open && k < 0) this.world.obstacles.push(o);
  }
  private placeDoor(): void {
    // the round stone rolls west into the rock
    this.world.door.position.x = DOOR.x - this.doorOpen * (DOOR.w + 0.4);
    this.world.door.rotation.z = this.doorOpen * 2.2;
  }
  private peek(i: number): void {
    const h = this.hides[i];
    if (h.lift > 0) return;
    h.lift = 4.5; // seconds: lift, hold, down
    noise(0.4, 900, 0.05, 0.5);
    if (i === HIDE_RIGHT) {
      if (this.stage() < Lamp.Fled && !this.run) this.reveal();
      else this.tell(['Aqui já não está ninguém.']);
      return;
    }
    const cat = this.cats[i < HIDE_RIGHT ? i : i - 1];
    if (cat && cat.t < 0) {
      cat.t = 0;
      const p = this.ctx.player;
      // it jumps out past her and runs off a little way, then sits down
      cat.to.set(HIDES[i].x + 3.5, 0, HIDES[i].z + (p.z > HIDES[i].z ? -2.5 : 2.5));
      setTimeout(meow, 250);
      this.tell(this.flag('bgd:cat') ? ['Miau! Outra vez o gato!'] : ['Miau! Afinal era só um gato!', 'O ladrão não está aqui. Segue as pegadas coloridas!']);
      this.ctx.setFlag('bgd:cat', 1);
    }
  }
  /** The thief is found: he jumps, then runs off to the cave in the rocks. */
  private reveal(): void {
    this.setStage(Lamp.Fled);
    const h = HIDES[HIDE_RIGHT];
    this.hides[HIDE_RIGHT].lift = Math.max(this.hides[HIDE_RIGHT].lift, 3);
    this.thief.group.rotation.y = -Math.PI / 2;
    feel('play');
    tone(880, 0, 0.12, 'square', 0.04);
    tone(660, 0.12, 0.15, 'square', 0.04);
    this.ctx.say(['O ladrão! Ele tem a lâmpada!']);
    this.tell(['Olha, está a fugir para as rochas! Segue as pegadas!']);
    setTimeout(() => {
      this.runTo(
        [new THREE.Vector3(h.x - 1.6, 0, h.z + 0.8), new THREE.Vector3(-39, 0, 40), new THREE.Vector3(DOOR.x + 2, 0, DOOR.z - 2.4), new THREE.Vector3(DOOR.x, 0, DOOR.z - 1.0)],
        () => {
          // at the door: he shouts the magic words, the door rolls open, he goes in, it shuts behind him
          this.tell(['O ladrão gritou: Abre-te, Sésamo! E a porta de pedra abriu-se!']);
          rumble(1.0);
          this.doorWant = 1;
          setTimeout(() => {
            this.runTo([new THREE.Vector3(DOOR.x, 0, DOOR.z + 2), new THREE.Vector3(-53.4, 0, 54.6)], () => {
              this.doorWant = 0;
              rumble(1.0);
              this.thief.group.rotation.y = Math.PI * 0.8;
              this.tell(['Ele escondeu-se na gruta e a porta fechou-se.', 'Vai até à porta de pedra e toca nela!']);
            });
          }, 900);
        },
      );
    }, 1200);
  }
  private runTo(pts: THREE.Vector3[], then: () => void): void {
    this.run = { pts, i: 0, then };
  }
  private touchDoor(tapped = false): void {
    const s = this.stage();
    if (s < Lamp.Fled) {
      if (tapped || !this.told.has('door-closed')) {
        this.told.add('door-closed');
        this.tell(['Uma porta de pedra, redonda… Está bem fechada.']);
      }
      return;
    }
    if (s !== Lamp.Fled || this.run || this.doorWant > 0) return;
    // the magic words!
    this.setStage(Lamp.Open);
    this.ctx.say(['Abre-te, Sésamo!']);
    feel('play');
    setTimeout(() => {
      rumble(1.6);
      this.doorWant = 1;
    }, 900);
    setTimeout(() => {
      // the thief, caught, runs off into the desert
      this.tell(['Ai! Apanhaste-me!', 'Está bem, está bem! A lâmpada é do contador de histórias. Adeus!']);
      this.thief.group.position.y = 0.4;
      setTimeout(() => (this.thief.group.position.y = 0), 250);
      setTimeout(() => {
        const p = this.ctx.player;
        const side = p.x < DOOR.x ? 1 : -1;
        this.runTo(
          [new THREE.Vector3(DOOR.x + side * 0.7, 0, DOOR.z + 1.2), new THREE.Vector3(DOOR.x + side * 0.9, 0, DOOR.z - 1.6), new THREE.Vector3(DOOR.x + side * 7, 0, DOOR.z - 6), new THREE.Vector3(-30, 0, 62)],
          () => (this.thiefFade = 1),
        );
      }, 2600);
    }, 2400);
  }
  private takeLamp(): void {
    if (this.stage() !== Lamp.Open || this.doorOpen < 0.9) return;
    this.setStage(Lamp.Taken);
    this.lamp.visible = false;
    this.ctx.give(LAMP_ITEM);
    chime();
    feel('kind');
    this.tell(['Encontraste a lâmpada mágica!', 'Agora leva-a ao contador de histórias, ao fundo do mercado.']);
  }
  private updateHunt(dt: number, paused: boolean): void {
    const s = this.stage();
    this.trail1.visible = s < Lamp.Fled;
    this.trail2.visible = s >= Lamp.Fled && s < Lamp.Taken;
    // first time on the trail
    if (s < Lamp.Fled && this.near(10, SOUK_Z, 22) && this.flag('bgd:lamp') >= Lamp.Told) this.onceNow('trail', ['Olha as pegadas coloridas! Vão pelo mercado fora.']);
    // the carpets swing up and down again
    for (const h of this.hides) {
      if (h.lift <= 0) {
        h.pivot.rotation.z = 0;
        continue;
      }
      if (!paused) h.lift = Math.max(0, h.lift - dt);
      const k = Math.min(1, (4.5 - h.lift) / 0.5, h.lift / 0.8);
      h.pivot.rotation.z = 1.25 * Math.max(0, k);
    }
    // cats: jump out, run, sit, wait, then sneak back behind their carpet
    for (const c of this.cats) {
      if (c.t < 0) continue;
      if (!paused) c.t += dt;
      const out = Math.min(1, c.t / 1.2);
      if (c.t < 1.2) {
        c.g.position.lerpVectors(c.home, c.to, out);
        c.g.position.y = Math.sin(out * Math.PI) * (c.t < 0.5 ? 1.0 : 0.3);
        c.g.rotation.y = Math.atan2(-(c.to.x - c.home.x), -(c.to.z - c.home.z));
      } else if (c.t > 20 && c.t < 22) {
        const u = (c.t - 20) / 2;
        c.g.position.lerpVectors(c.to, c.home, u);
        c.g.rotation.y = Math.atan2(-(c.home.x - c.to.x), -(c.home.z - c.to.z));
      } else if (c.t >= 22) {
        c.g.position.copy(c.home);
        c.g.rotation.y = -Math.PI / 2;
        c.t = -1;
      } else c.g.position.y = 0;
      const tail = c.g.getObjectByName('tail');
      if (tail) tail.rotation.z = Math.sin(this.t * 3) * 0.4;
    }
    // the thief runs along his way (legs swinging)
    if (this.run && !paused) {
      const g = this.thief.group;
      const to = this.run.pts[this.run.i];
      const dx = to.x - g.position.x;
      const dz = to.z - g.position.z;
      const d = Math.hypot(dx, dz);
      const step = 5.2 * dt;
      if (d <= step) {
        g.position.set(to.x, 0, to.z);
        this.run.i++;
        if (this.run.i >= this.run.pts.length) {
          const then = this.run.then;
          this.run = null;
          this.thief.legs.forEach((l) => (l.rotation.x = 0));
          then();
        }
      } else {
        g.position.x += (dx / d) * step;
        g.position.z += (dz / d) * step;
        g.rotation.y = Math.atan2(-dx, -dz);
        const sw = Math.sin(this.t * 14) * 0.8;
        this.thief.legs[0].rotation.x = sw;
        this.thief.legs[1].rotation.x = -sw;
        this.thief.body.position.y = 1.0 + Math.abs(sw) * 0.06;
      }
    }
    if (this.thiefFade > 0) {
      this.thiefFade -= dt;
      this.thief.group.scale.setScalar(Math.max(0.01, this.thiefFade));
      if (this.thiefFade <= 0) {
        this.thief.group.visible = false;
        this.thief.group.scale.setScalar(1);
      }
    }
    // behind his carpet he peeps out now and then
    if (s < Lamp.Fled && !this.run) this.thief.helm.rotation.y = Math.sin(this.t * 0.9) * 0.5;
    // the stone door rolls
    if (this.doorOpen !== this.doorWant && !paused) {
      this.doorOpen = this.doorWant > this.doorOpen ? Math.min(1, this.doorOpen + dt / 1.2) : Math.max(0, this.doorOpen - dt / 1.2);
      this.placeDoor();
      this.setDoorBlock(this.doorOpen > 0.5);
      if (this.doorOpen === 1 && this.stage() === Lamp.Open) this.onceNow('lampsee', ['Lá dentro brilha uma coisa… É a lâmpada!']);
    }
    // she's near the rocks after the thief went in
    if (s === Lamp.Fled && !this.run && this.near(DOOR.x, DOOR.z - 3, 9)) this.onceNow('door-near', ['A porta de pedra! Toca nela.']);
    if (this.lamp.visible) {
      this.lamp.rotation.y += dt * 0.8;
      this.lamp.position.y = 0.6 + Math.abs(Math.sin(this.t * 2)) * 0.06;
      spinGlints(this.lampGlint, this.t);
    }
  }
  /** Inside the cave the camera stays under its rock roof (main.ts). */
  cameraBox(): { minX: number; maxX: number; minZ: number; maxZ: number; maxY: number } | null {
    const p = this.ctx.player;
    if (p.x < CAVE.x0 || p.x > CAVE.x1 || p.z < ROCK.z0 - 0.3 || p.z > CAVE.z1) return null;
    return { minX: CAVE.x0 + 0.4, maxX: CAVE.x1 - 0.4, minZ: ROCK.z0 - 5, maxZ: CAVE.z1 - 0.4, maxY: CAVE.h - 0.5 };
  }
  private inCave(x: number, z: number): boolean {
    return x > ROCK.x0 - 0.5 && x < ROCK.x1 + 0.5 && z > ROCK.z0 - 0.5 && z < ROCK.z1;
  }

  // ------------------------------------------------------------------ the flying carpet
  /** Where she can come down near (x, z): free ground, not in the cave's rock, not in the river. */
  landingSpot(x: number, z: number): THREE.Vector3 {
    const ok = (px: number, pz: number) =>
      Math.abs(px) < BGD_HALF - 3 && Math.abs(pz) < BGD_HALF - 3 && px < EAST - 2 && !this.inCave(px, pz) && isFree(px, pz, 0.7, this.world.obstacles) && !this.world.tall.some((o) => px > o.minX && px < o.maxX && pz > o.minZ && pz < o.maxZ);
    if (ok(x, z)) return new THREE.Vector3(x, 0, z);
    for (let r = 0.8; r < 24; r += 0.8)
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const px = x + Math.cos(a) * r;
        const pz = z + Math.sin(a) * r;
        if (ok(px, pz)) return new THREE.Vector3(px, 0, pz);
      }
    return new THREE.Vector3(BGD_MACHINE.x + 4, 0, BGD_MACHINE.z + 3);
  }
  carpetUp(): void {
    this.flyCarpet.g.visible = true;
    this.tiredSaid = false;
    this.wind.start();
    feel('play');
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.08, 0.2, 'sine', 0.04));
    this.tell(this.flag('bgd:flew')
      ? ['Lá vamos nós!']
      : ['O tapete voador está a subir!', 'Usa as setas ou toca no chão para voares para lá. Para aterrar, carrega no espaço ou toca em ti.']);
    this.ctx.setFlag('bgd:flew', 1);
  }
  carpetLanding(): void {
    tone(784, 0, 0.15, 'sine', 0.04);
    tone(523, 0.15, 0.2, 'sine', 0.04);
  }
  carpetDown(): void {
    this.flyCarpet.g.visible = false;
    this.wind.stop();
  }
  /** One frame of flight (called by main.ts through the seat, only when the game isn't paused). */
  fly(c: CarpetSeat, dt: number, throttle: number, turn: number): void {
    if (c.state === 'up') {
      c.h += turn * 1.6 * dt;
      c.y = Math.min(CRUISE, c.y + 3.2 * dt);
      if (c.y >= CRUISE) c.state = 'fly';
    } else if (c.state === 'fly') {
      c.t += dt;
      c.h += turn * 1.7 * dt;
      const want = throttle > 0 ? FLY_SPEED * throttle : throttle < 0 ? -3 : 0;
      c.v += (want - c.v) * Math.min(1, dt * 2.2);
      const nx = c.x - Math.sin(c.h) * c.v * dt;
      const nz = c.z - Math.cos(c.h) * c.v * dt;
      const lim = BGD_HALF - 2;
      const blocked = (x: number, z: number) => Math.abs(x) > lim || Math.abs(z) > lim || x > EAST + 12 || this.world.tall.some((o) => c.y < o.height && x > o.minX - 1 && x < o.maxX + 1 && z > o.minZ - 1 && z < o.maxZ + 1);
      if (!blocked(nx, c.z)) c.x = nx;
      if (!blocked(c.x, nz)) c.z = nz;
      c.y = CRUISE + Math.sin(c.t * 1.6) * 0.25;
      if (c.t > FLY_TIME && !this.tiredSaid) {
        this.tiredSaid = true;
        this.tell(['O tapete está cansado! Vamos aterrar.']);
        c.land();
      }
    } else if (c.state === 'glide') {
      const dx = c.land0.x - c.x;
      const dz = c.land0.z - c.z;
      const d = Math.hypot(dx, dz);
      const step = 6 * dt;
      if (d > 0.05) {
        c.h += Math.atan2(Math.sin(Math.atan2(-dx, -dz) - c.h), Math.cos(Math.atan2(-dx, -dz) - c.h)) * Math.min(1, dt * 3);
        c.x += (dx / d) * Math.min(step, d);
        c.z += (dz / d) * Math.min(step, d);
      }
      c.y += (CRUISE - c.y) * Math.min(1, dt * 2);
      if (d <= step) {
        c.x = c.land0.x;
        c.z = c.land0.z;
        c.state = 'down';
      }
    } else if (c.state === 'down') {
      c.y = Math.max(0, c.y - Math.max(1.2, c.y * 0.9) * dt);
      if (c.y <= 0.02) {
        c.y = 0;
        c.state = 'done';
        noise(0.3, 600, 0.05, 0.6);
        this.burst(new THREE.Vector3(c.x, 0.2, c.z), 8, 0xe8d2a8, 1.2, 0.4, 2, 0.6);
      }
    }
  }
  private updateCarpet(dt: number, paused: boolean): void {
    const c = this.carpet;
    // the carpet in her hand (bought, or tapped in her bag) = take off
    if (!paused && !c.active && this.ctx.carried() === CARPET_ITEM) {
      const p = this.ctx.player;
      this.ctx.stowCarried();
      if (this.inCave(p.x, p.z) || this.cameraBox()) this.tell(['Aqui dentro não dá para voar! Sai para a rua.']);
      else if (!this.ctx.ride?.(c)) this.tell(['Agora não dá para voar.']);
    }
    // the carpet under her: it follows the seat, ripples, tassels swing; a few golden sparkles behind
    const g = this.flyCarpet.g;
    if (c.active) {
      g.position.set(c.x, c.y, c.z);
      g.rotation.y = c.h;
      g.rotation.z = Math.sin(this.t * 1.3) * 0.03;
      const geo = this.flyCarpet.cloth.geometry;
      const pos = geo.attributes.position as THREE.BufferAttribute;
      const base = this.flyCarpet.cloth.userData.base as Float32Array;
      for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3];
        const z = base[i * 3 + 2];
        const edge = Math.min(1, Math.abs(z) / 0.97) * 0.7 + Math.abs(x) * 0.25;
        pos.setY(i, Math.sin(this.t * 5 + z * 3.5) * 0.05 * edge + (Math.abs(z) > 0.6 ? 0.03 : 0));
      }
      pos.needsUpdate = true;
      if (!paused && c.state === 'fly' && Math.abs(c.v) > 1 && Math.random() < dt * 8) {
        const back = new THREE.Vector3(Math.sin(c.h) * 1.1, 0, Math.cos(c.h) * 1.1);
        this.burst(new THREE.Vector3(c.x + back.x, c.y, c.z + back.z), 1, 0xffe066, 0.4, 0.2, 0.5, 0.6);
      }
      this.wind.level(paused ? 0.0001 : 0.012 + Math.min(1, Math.abs(c.v) / FLY_SPEED) * 0.05);
      if (c.state === 'fly') this.onceNow('flyview', ['Que vista! Lá em baixo é Bagdade.']);
    }
    // the little demo carpet over the stall bobs
    const demo = this.root.getObjectByName('demoCarpet');
    if (demo) {
      demo.position.y = 2.2 + Math.sin(this.t * 1.6) * 0.12;
      demo.rotation.z = Math.sin(this.t * 1.1) * 0.06;
    }
  }

  // ------------------------------------------------------------------ the camel
  private buildCamel(obstacles: Obstacle[]): void {
    const C = this.camel;
    const fur = mat(0xc9a06b, { flatShading: true });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), fur);
    body.scale.set(0.8, 0.75, 1.5);
    body.position.y = 1.6;
    C.add(body);
    const hump = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), fur);
    hump.scale.set(0.9, 0.8, 1.1);
    hump.position.set(0, 2.0, 0.05);
    C.add(hump);
    // the saddle blanket (striped) and a little saddle where she sits
    const blanket = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.05, 0.9), new THREE.MeshStandardMaterial({ map: carpetTex(1) }));
    blanket.position.set(0, 2.32, 0.05);
    C.add(blanket);
    for (const s of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.55, 0.9), new THREE.MeshStandardMaterial({ map: carpetTex(1) }));
      side.position.set(s * 0.48, 2.05, 0.05);
      C.add(side);
    }
    this.camelNeck.position.set(0, 1.75, -0.65);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.0, 8), fur);
    neck.position.set(0, 0.35, -0.25);
    neck.rotation.x = -0.55;
    this.camelNeck.add(neck);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.5), fur);
    head.position.set(0, 0.85, -0.6);
    this.camelNeck.add(head);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.2), mat(0xb08a5e));
    snout.position.set(0, 0.8, -0.9);
    this.camelNeck.add(snout);
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), mat(0x111111));
      eye.position.set(s * 0.13, 0.92, -0.62);
      this.camelNeck.add(eye);
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 4), fur);
      ear.position.set(s * 0.1, 1.02, -0.42);
      this.camelNeck.add(ear);
    }
    // a red bridle with a little tassel
    const bridle = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.02, 4, 10), mat(0xc92a2a));
    bridle.position.set(0, 0.82, -0.78);
    this.camelNeck.add(bridle);
    C.add(this.camelNeck);
    for (const [x, z] of [[-0.25, -0.55], [0.25, -0.55], [-0.25, 0.55], [0.25, 0.55]] as const) {
      const hip = new THREE.Group();
      hip.position.set(x, 1.4, z);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 1.35, 6), fur);
      leg.position.y = -0.68;
      hip.add(leg);
      const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.08, 6), mat(0x5c4630));
      hoof.position.y = -1.36;
      hip.add(hoof);
      C.add(hip);
      this.camelLegs.push(hip);
    }
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.015, 0.6, 4), fur);
    tail.position.set(0, 1.4, 0.82);
    tail.rotation.x = 0.3;
    C.add(tail);
    C.traverse((o) => (o.castShadow = true));
    this.root.add(C);
    this.placeCamel(0);
    // the handler beside the station, with a stick
    const hx = CAMEL.x + 1.6;
    const hz = CAMEL.z - 1.6;
    this.place(this.handler, hx, hz, BaghdadPlay.face(hx, hz, CAMEL.x + 4, CAMEL.z), obstacles, 0.45);
    // getting on: tap the camel (or the handler) / Enter beside it — 2 coins
    const ride = (): boolean => {
      if (this.camelA >= 0) {
        this.tell(['O camelo está a dar uma volta. Espera um bocadinho!']);
        return false;
      }
      if (this.ctx.coins() < CAMEL_COST) {
        nope();
        this.shakeHead(this.handler);
        this.tell(['Um passeio de camelo custa duas moedas.']);
        return false;
      }
      this.ctx.addCoins(-CAMEL_COST);
      feel('play');
      this.wave(this.handler);
      this.tell(this.flag('bgd:camel') ? ['Lá vamos nós!'] : ['Um passeio de camelo! Os camelos atravessam o deserto sem beber água muitos dias.']);
      this.ctx.setFlag('bgd:camel', 1);
      return true;
    };
    this.things.push(
      { object: C, position: new THREE.Vector3(CAMEL.x + 1.4, 0, CAMEL.z + 0.6), radius: 2.2, requiresClick: true, seat: this.camelSeat, interact: ride },
      { object: this.handler.group, position: new THREE.Vector3(CAMEL.x + 1.4, 0, CAMEL.z + 0.6), radius: 2.2, requiresClick: true, keepClear: 1.2, seat: this.camelSeat, interact: ride },
    );
    // the camel at its station is solid (not while it walks: it has its own way round the loop)
    this.camelBlock = { minX: CAMEL.x - 0.5, maxX: CAMEL.x + 0.5, minZ: CAMEL.z - 1.1, maxZ: CAMEL.z + 1.1 };
    obstacles.push(this.camelBlock);
    addNoSpawnZone({ minX: CAMEL.x - 3, maxX: CAMEL.x + 4, minZ: CAMEL.z - 4, maxZ: CAMEL.z + 4 });
  }
  private camelBlock: Obstacle | null = null;
  private camelPos(a: number): { x: number; z: number; h: number } {
    const x = CAMEL.cx + CAMEL.rx * Math.cos(a);
    const z = CAMEL.cz + CAMEL.rz * Math.sin(a);
    const dx = -CAMEL.rx * Math.sin(a);
    const dz = CAMEL.rz * Math.cos(a);
    return { x, z, h: Math.atan2(-dx, -dz) };
  }
  private placeCamel(a: number): void {
    const p = this.camelPos(Math.max(0, a));
    this.camel.position.set(p.x, 0, p.z);
    this.camel.rotation.y = p.h;
  }
  camelGo(): void {
    this.camelA = 0;
    const k = this.camelBlock ? this.world.obstacles.indexOf(this.camelBlock) : -1;
    if (k >= 0) this.world.obstacles.splice(k, 1);
  }
  camelPose(): { pos: THREE.Vector3; heading: number; tilt: number } {
    const a = Math.max(0, this.camelA);
    const p = this.camelPos(a);
    const bob = this.camelA >= 0 ? Math.abs(Math.sin(this.t * 4)) * 0.06 : 0;
    // (seen from the side, a camel's heading = the group's rotation; she faces where it walks)
    return { pos: new THREE.Vector3(p.x, 2.35 + bob, p.z + 0), heading: p.h, tilt: 0 };
  }
  camelHome(): boolean {
    return this.camelA < 0;
  }
  camelOff(): THREE.Vector3 {
    const a = Math.max(0, this.camelA);
    const p = this.camelPos(a);
    // she slides down on the inner side of the loop (open sand)
    const ix = CAMEL.cx - p.x;
    const iz = CAMEL.cz - p.z;
    const d = Math.hypot(ix, iz) || 1;
    if (this.camelA < 0) return new THREE.Vector3(CAMEL.x + 1.6, 0, CAMEL.z + 1.4);
    return new THREE.Vector3(p.x + (ix / d) * 1.8, 0, p.z + (iz / d) * 1.8);
  }
  private updateCamel(dt: number, paused: boolean): void {
    if (this.camelA >= 0 && !paused) {
      this.camelA += (CAMEL_SPEED / ((CAMEL.rx + CAMEL.rz) / 2)) * dt;
      if (this.camelA >= Math.PI * 2) {
        this.camelA = -1;
        if (this.camelBlock && this.world.obstacles.indexOf(this.camelBlock) < 0) this.world.obstacles.push(this.camelBlock);
        if (this.camelSeat.active) this.tell(['Chegámos! Gostaste do passeio?']);
      }
      this.placeCamel(this.camelA);
      const sw = Math.sin(this.t * 4) * 0.45;
      this.camelLegs.forEach((l, i) => (l.rotation.x = i === 0 || i === 3 ? sw : -sw));
      this.camelNeck.rotation.x = Math.sin(this.t * 4) * 0.06;
    } else if (this.camelA < 0) {
      this.placeCamel(0);
      this.camelLegs.forEach((l) => (l.rotation.x = 0));
      this.camelNeck.rotation.x = Math.sin(this.t * 0.7) * 0.08; // chewing, looking about
    }
    if (this.near(CAMEL.x, CAMEL.z, 7)) this.once('bgd:camelsee', ['Um camelo! Queres dar um passeio? Custa duas moedas.']);
  }

  // ------------------------------------------------------------------ other people
  private buildPeople(obstacles: Obstacle[]): void {
    // the doctor at his little table of jars and herbs
    const doc = arab({ skin: 0xd9a77c, hair: 0x3b3b3b, robe: 0xf8f9fa, trim: 0x1c5fb3, head: 'turban', headColor: 0x1c5fb3, beard: 0x3b3b3b });
    this.place(doc, DOCTOR.x, DOCTOR.z, BaghdadPlay.face(DOCTOR.x, DOCTOR.z, DOCTOR.x, DOCTOR.z - 4), obstacles, 0.45);
    const table = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.8, 0.7), mat(0x7a4f2a));
    table.position.set(DOCTOR.x, 0.4, DOCTOR.z - 1.0);
    this.root.add(table);
    obstacles.push({ minX: DOCTOR.x - 0.8, maxX: DOCTOR.x + 0.8, minZ: DOCTOR.z - 1.35, maxZ: DOCTOR.z - 0.65 });
    for (let k = 0; k < 4; k++) {
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.26, 10), mat([0x1c5fb3, 0x2b8a3e, 0xc2410c, 0x5c3d7a][k], { roughness: 0.4 }));
      jar.position.set(DOCTOR.x - 0.6 + k * 0.4, 0.93, DOCTOR.z - 1.0);
      this.root.add(jar);
    }
    this.things.push(this.personTap(doc, () => ['Sou médico. Em Bagdade havia hospitais para tratar os doentes!', 'Lembra-te: lava sempre as mãos antes de comer!'], 2.6));
    // a child on a little rug, pretending it flies
    const kid = arab({ skin: 0xc68b5e, hair: 0x1b1210, robe: 0x4dabf7, trim: 0xf2c94c, head: 'cap', headColor: 0xffffff, scale: 0.6 });
    const rug = carpetMesh(3, 0.9, 1.3).g;
    rug.position.set(RUG_KID.x, 0.03, RUG_KID.z);
    this.root.add(rug);
    this.sit(kid, RUG_KID.x, RUG_KID.z, 0, 0.05);
    kid.armL.rotation.x = kid.armR.rotation.x = 2.6;
    kid.armL.rotation.z = -0.6;
    kid.armR.rotation.z = 0.6;
    obstacles.push(box(RUG_KID.x, RUG_KID.z, 0.6));
    this.listeners.push(kid);
    this.things.push(this.personTap(kid, () => ['Este é o meu tapete. Um dia ainda vai voar!', 'No mercado vendem tapetes voadores, sabias?'], 2.2));
  }

  /** The guide keeps quiet (no questions, no hints) while she chases the thief, flies, rides or hears the story. */
  busy(): boolean {
    return !!this.run || this.carpet.active || this.camelSeat.active || this.cushion.active || (this.stage() === Lamp.Fled && this.near(DOOR.x, DOOR.z, 12)) || this.inCave(this.ctx.player.x, this.ctx.player.z);
  }
  /** Sitting listening to the story (main.ts: no idle pause then). */
  watching(): boolean {
    return this.cushion.active && this.storyI >= 0 && this.storyI <= STORY_LINES.length;
  }

  // ------------------------------------------------------------------ Zahra's hints (eraguide asks)
  hint(): string | null {
    const s = this.stage();
    const lamp = s < Lamp.Fled ? 'O contador de histórias está triste: roubaram-lhe a lâmpada! Segue as pegadas coloridas no mercado.'
      : s === Lamp.Fled ? 'O ladrão escondeu-se numa gruta nas rochas! Toca na porta de pedra.'
        : s === Lamp.Open ? 'A lâmpada está dentro da gruta!'
          : 'Leva a lâmpada ao contador de histórias, ao fundo do mercado!';
    const where: Record<ArtId, string> = {
      astrolabio: 'O astrolábio está no observatório, ao pé do sábio que olha para as estrelas!',
      livro: 'Na Casa da Sabedoria há um livro com os algarismos e o zero, ao pé das estantes!',
      lampada: lamp,
    };
    const missing = BGD_ARTEFACTS.filter((a) => !this.hasArt(a));
    if (missing.length && !this.ready() && Math.random() < 0.7) return where[missing[Math.floor(Math.random() * missing.length)]];
    if (this.ready()) return 'Já tens tudo! Vamos à máquina do tempo!';
    const opts: string[] = ['No mercado vendem tapetes voadores! Custam duas moedas.', 'Queres andar de camelo? Custa duas moedas.', 'Há chá de menta e tâmaras no mercado.'];
    if (!this.flag('bgd:books')) opts.push('O bibliotecário da Casa da Sabedoria precisa de ajuda com os livros!');
    opts.push('O sábio da Casa da Sabedoria faz contas contigo!');
    return opts[Math.floor(Math.random() * opts.length)];
  }

  // ------------------------------------------------------------------ frame
  update(dt: number, paused: boolean): void {
    this.t += dt;
    this.born += dt;
    this.flushTell(paused);
    this.machine.update(dt, paused);
    this.snack.update(dt);

    if (this.born > 2.5) this.once('bgd:arrived', ['Há cerca de mil e duzentos anos!', 'Bagdade era a cidade dos sábios, com uma biblioteca enorme: a Casa da Sabedoria.']);
    if (this.born > 4) this.once('bgd:goal', ['Aqui a máquina do tempo também precisa de cem moedas e de três tesouros:', 'um astrolábio, o livro dos algarismos e a lâmpada mágica.']);
    if (this.near(OBS.x, OBS.z, OBS.r + 2)) this.once('bgd:obs', ['O observatório! Aqui os sábios estudavam as estrelas.']);
    if (this.near(0, SOUK_Z, 14)) this.once('bgd:souk', ['O mercado das especiarias! Cheira a canela e a açafrão.']);
    if (this.near(STORY.x - 2, STORY.z, 7) && this.stage() === Lamp.None) this.meetStoryteller();

    this.updateCasa(dt, paused);
    this.updateStory(paused);
    this.updateHunt(dt, paused);
    this.updateCarpet(dt, paused);
    this.updateCamel(dt, paused);

    // the armillary sphere turns (fast when tapped), lanterns sway, boats sail on the Tigris, sellers look round
    this.armSpin = Math.max(0, this.armSpin - dt);
    this.world.armillary.rotation.y += dt * (0.15 + this.armSpin * 1.5);
    this.world.lanterns.forEach((l, i) => (l.rotation.z = Math.sin(this.t * 1.3 + i) * 0.08));
    if (!paused)
      for (const b of this.world.boats) {
        b.position.z += (b.userData.speed as number) * dt;
        if (b.position.z > 140) b.position.z = -140;
      }
    if (!paused) (this.world.river.material as THREE.MeshStandardMaterial).map!.offset.y -= dt * 0.03;
    this.sellers.forEach((s, i) => (s.head.rotation.y = Math.sin(this.t * 0.6 + i) * 0.3));

    // --- treasures bob and sparkle
    const p = this.ctx.player;
    for (const tr of this.treasures) {
      if (this.hasArt(tr.id)) continue;
      tr.g.position.y = tr.y + 0.05 + Math.abs(Math.sin(this.t * 2)) * 0.08;
      tr.g.rotation.y += dt * 0.8;
      spinGlints(tr.glint, this.t);
    }
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const f = this.flying[i];
      f.t += dt / 1.1;
      const to = p.clone().setY(p.y + 1.3);
      const u = Math.min(1, f.t);
      f.g.position.lerpVectors(f.from, to, u);
      f.g.position.y += Math.sin(u * Math.PI) * 1.2;
      f.g.rotation.y += dt * 8;
      if (u >= 1) {
        this.flying.splice(i, 1);
        f.done();
      }
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const q = this.particles[i];
      q.life += dt;
      q.v.y -= q.g * dt;
      q.v.multiplyScalar(Math.max(0, 1 - dt * 0.8));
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
    return BGD_ARTEFACTS.map((a) => ({ icon: ART_ICON[a], have: this.hasArt(a) }));
  }

  debug(): Record<string, unknown> {
    const c = this.carpet;
    return {
      snack: this.snack.debug(),
      ...this.machine.debug(),
      lamp: this.stage(),
      thief: this.run ? 'running' : this.thief.group.visible ? `${this.thief.group.position.x.toFixed(1)},${this.thief.group.position.z.toFixed(1)}` : 'gone',
      door: +this.doorOpen.toFixed(2),
      carpet: { state: c.state, active: c.active, x: +c.x.toFixed(1), z: +c.z.toFixed(1), y: +c.y.toFixed(1), t: +c.t.toFixed(1), owned: this.ctx.bagCount(CARPET_ITEM) },
      camel: +this.camelA.toFixed(2),
      books: this.flag('bgd:books') > 0,
      story: this.storyI,
      cushion: this.cushion.active,
      busy: this.busy(),
    };
  }

  dispose(): void {
    this.wind.stop();
    this.machine.dispose();
    this.snack.dispose();
    this.root.removeFromParent();
    this.puff.dispose();
  }
}

/** A cat (sitting, tail up). Faces −Z. */
function catModel(color: number): THREE.Group {
  const g = new THREE.Group();
  const fur = mat(color);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), fur);
  body.scale.set(0.8, 0.9, 1.4);
  body.position.y = 0.2;
  g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), fur);
  head.position.set(0, 0.38, -0.2);
  g.add(head);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.1, 4), fur);
    ear.position.set(s * 0.07, 0.5, -0.2);
    g.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 4), mat(0x2b8a3e));
    eye.position.set(s * 0.05, 0.4, -0.31);
    g.add(eye);
  }
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.4, 5), fur);
  tail.name = 'tail';
  tail.position.set(0, 0.35, 0.25);
  tail.rotation.x = -0.4;
  g.add(tail);
  return g;
}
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
function box(x: number, z: number, h: number, height?: number): Obstacle {
  return { minX: x - h, maxX: x + h, minZ: z - h, maxZ: z + h, ...(height !== undefined ? { height } : {}) };
}
