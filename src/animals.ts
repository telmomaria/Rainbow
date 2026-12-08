/**
 * Animais de rua por cidade (Telmo, 2026-11-29 — aprovou a lista toda).
 *
 * Porto gaivotas num muro/banco + cão rafeiro · Roma gatos à volta da Fonte de Trevi · Madrid cão com o dono ·
 * Londres esquilos (sobem à árvore) + patos num lago · Paris cãozinho com laço e a dona · Varsóvia/Vilnius cegonhas
 * num ninho num poste + patos · Moscovo corvos na praça + cão grande peludo · Pequim pássaro numa gaiola pendurada
 * numa árvore + gato · Tóquio veados que fazem vénia + lago com carpas · Rio saguis nas árvores + papagaios ·
 * Cidade do México burro de chapéu de palha + cão · Reiquiavique cavalos islandeses num cercado + papagaios-do-mar
 * nas rochas · Nuuk cães de trenó + foca no gelo · Estados Unidos esquilos + cavalo junto ao rodeo. Lua: nenhum.
 *
 * Sem UI: cada um reage ao toque/aproximação com som sintetizado (tone) e animação. Os que andam nunca vão para a
 * estrada, andam devagar e param a olhar para ela quando está a < ~6 m. Pássaros que voam no céu: birds.ts.
 *
 * Custo: cada bicho é um "rig" de poucas peças low-poly fundidas por articulação (cabeça, cauda, pernas…) com cores
 * por vértice e UM material partilhado; os moldes ficam em cache e cada exemplar é um clone (geometria partilhada).
 * Construído depois dos ex-líbris e antes das moedas (main.ts addCityExtras). `dispose()` na troca de cidade.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AIRPORT_ZONE, onRunway } from './airport';
import { tone } from './audio';
import { feel } from './bus';
import type { GameCtx } from './gamectx';
import { meow } from './cattree';
import { onReservedGround, openSpot } from './places';
import { inNoSpawn, isFree, randomFreeSpot } from './spawn';
import { buildFolk, HAIRS, pick, SKINS, type Folk } from './venue';
import { ROADS, SPAWN, mulberry32, onRoad, type Interactable, type Obstacle, type World } from './world';

const TAU = Math.PI * 2;
/** She is this close: walkers stop and look at her. */
const NOTICE = 6;

/* ------------------------------------------------------------------ rig kit (merged low-poly parts) */

type Prim = 'box' | 'ball' | 'cone' | 'cyl';
function prim(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const n = g.toNonIndexed();
  n.deleteAttribute('uv');
  g.dispose();
  return n;
}
const PRIM: Record<Prim, THREE.BufferGeometry> = {
  box: prim(new THREE.BoxGeometry(1, 1, 1)),
  ball: prim(new THREE.SphereGeometry(0.5, 8, 6)),
  cone: prim(new THREE.ConeGeometry(0.5, 1, 6)),
  cyl: prim(new THREE.CylinderGeometry(0.5, 0.5, 1, 7)),
};
const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true });
const WATER = new THREE.MeshStandardMaterial({ color: 0x4aa8e0, transparent: true, opacity: 0.5, roughness: 0.12, metalness: 0.25 });
const RIPPLE = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false });
const RIPPLE_GEO = new THREE.RingGeometry(0.16, 0.22, 16).rotateX(-Math.PI / 2);
const LEASH = new THREE.LineBasicMaterial({ color: 0xd6336c });
/** A pink heart (canvas texture, made once): rises from the dog while she pets it (Paris). */
let HEART: THREE.SpriteMaterial | null = null;
function heartMat(): THREE.SpriteMaterial {
  if (HEART) return HEART;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ff4d8d';
  g.strokeStyle = '#ffffff';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(32, 56);
  g.bezierCurveTo(4, 36, 4, 10, 20, 10);
  g.bezierCurveTo(28, 10, 32, 16, 32, 22);
  g.bezierCurveTo(32, 16, 36, 10, 44, 10);
  g.bezierCurveTo(60, 10, 60, 36, 32, 56);
  g.closePath();
  g.fill();
  g.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  HEART = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  return HEART;
}

type V3 = [number, number, number];
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

/** Collects coloured primitives per articulation ("node") and merges each node into one mesh. */
class RigBuilder {
  private nodes = new Map<string, { pivot: V3; parent: string | null; geos: THREE.BufferGeometry[] }>([['root', { pivot: [0, 0, 0], parent: null, geos: [] }]]);
  node(name: string, parent: string, x: number, y: number, z: number): this {
    this.nodes.set(name, { pivot: [x, y, z], parent, geos: [] });
    return this;
  }
  p(node: string, kind: Prim, color: number, s: V3, at: V3, r: V3 = [0, 0, 0]): this {
    const g = PRIM[kind].clone();
    _m.compose(_v.set(...at), _q.setFromEuler(_e.set(...r)), _s.set(...s));
    g.applyMatrix4(_m);
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    _c.setHex(color);
    for (let i = 0; i < n; i++) col.set([_c.r, _c.g, _c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.nodes.get(node)!.geos.push(g);
    return this;
  }
  build(shadow: boolean): THREE.Group {
    const objs = new Map<string, THREE.Object3D>();
    const root = new THREE.Group();
    for (const [name, n] of this.nodes) {
      const o = name === 'root' ? root : new THREE.Group();
      o.name = name;
      if (name !== 'root') o.position.set(...n.pivot);
      if (n.geos.length) {
        const mesh = new THREE.Mesh(mergeGeometries(n.geos), MAT);
        mesh.castShadow = shadow && (name === 'root' || name === 'body');
        mesh.receiveShadow = name === 'root';
        o.add(mesh);
        for (const g of n.geos) g.dispose();
      }
      objs.set(name, o);
    }
    for (const [name, n] of this.nodes) if (n.parent) objs.get(n.parent)!.add(objs.get(name)!);
    return root;
  }
}

const TEMPLATES = new Map<string, THREE.Group>();
/** A clone of the cached template `key` (geometry shared between every copy, in every city). */
function rig(key: string, build: (r: RigBuilder) => void, shadow = true): THREE.Group {
  let t = TEMPLATES.get(key);
  if (!t) {
    const b = new RigBuilder();
    build(b);
    t = b.build(shadow);
    TEMPLATES.set(key, t);
  }
  return t.clone(true);
}
const nodeOf = (g: THREE.Object3D, name: string): THREE.Object3D => g.getObjectByName(name) ?? new THREE.Object3D();

/* ------------------------------------------------------------------ animal moulds (all face -Z) */

interface DogLook {
  fur: number;
  fur2: number;
  ear: number;
  fluffy?: boolean;
  prick?: boolean; // pointed ears (husky)
  curl?: boolean; // curled tail (husky)
  bow?: number;
}
function dogRig(key: string, o: DogLook): THREE.Group {
  return rig(`dog:${key}`, (r) => {
    r.node('body', 'root', 0, 0.42, 0);
    if (o.fluffy) r.p('body', 'ball', o.fur, [0.5, 0.44, 0.9], [0, 0.02, 0]);
    else r.p('body', 'box', o.fur, [0.34, 0.3, 0.72], [0, 0, 0]);
    r.p('body', 'box', o.fur2, [0.26, 0.06, 0.5], [0, -0.15, -0.02]);
    r.node('head', 'body', 0, 0.2, -0.38);
    r.p('head', o.fluffy ? 'ball' : 'box', o.fur, o.fluffy ? [0.4, 0.36, 0.36] : [0.3, 0.28, 0.3], [0, 0.04, 0]);
    r.p('head', 'box', o.fur2, [0.18, 0.14, 0.18], [0, -0.03, -0.2]);
    r.p('head', 'ball', 0x1a1a1a, [0.08, 0.06, 0.06], [0, 0.03, -0.3]);
    for (const s of [-1, 1]) {
      r.p('head', 'ball', 0x1a1a1a, [0.05, 0.06, 0.03], [s * 0.08, 0.1, -0.15]);
      if (o.prick) r.p('head', 'cone', o.ear, [0.11, 0.17, 0.07], [s * 0.1, 0.25, 0.02]);
      else r.p('head', 'box', o.ear, [0.07, 0.2, 0.13], [s * 0.17, 0.03, 0.02], [0, 0, s * 0.25]);
    }
    if (o.bow !== undefined) {
      for (const s of [-1, 1]) r.p('head', 'cone', o.bow, [0.1, 0.13, 0.08], [s * 0.07, 0.22, 0.04], [0, 0, s * 1.57]);
      r.p('head', 'ball', o.bow, [0.06, 0.06, 0.06], [0, 0.22, 0.04]);
    }
    r.node('tail', 'body', 0, 0.08, 0.36);
    if (o.curl) r.p('tail', 'ball', o.fur2, [0.14, 0.14, 0.28], [0, 0.12, 0.04], [-0.9, 0, 0]);
    else r.p('tail', 'cone', o.fur, [0.08, 0.32, 0.08], [0, 0.12, 0.07], [0.6, 0, 0]);
    let i = 0;
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        r.node(`leg${i}`, 'body', sx * 0.11, -0.12, sz * 0.24);
        r.p(`leg${i++}`, 'box', o.fur, [0.1, 0.32, 0.1], [0, -0.15, 0]);
      }
  });
}

/** Big four-legged mould: donkey (long ears + straw hat), horse (mane), deer (spots, white tail). */
function hoofRig(kind: 'donkey' | 'horse' | 'deer', coat: number, mane: number, key = ''): THREE.Group {
  return rig(`${kind}:${key}${coat}:${mane}`, (r) => {
    const deer = kind === 'deer';
    const horse = kind === 'horse';
    const legH = deer ? 0.72 : horse ? 0.62 : 0.66;
    const bw = deer ? 0.4 : 0.52;
    const bh = deer ? 0.4 : 0.52;
    const bl = deer ? 0.95 : 1.1;
    const light = deer ? 0xfff4e0 : horse ? coat : 0xd9d4cc;
    r.node('body', 'root', 0, legH + bh / 2 - 0.02, 0);
    r.p('body', 'box', coat, [bw, bh, bl], [0, 0, 0]);
    r.p('body', 'box', light, [bw * 0.8, 0.06, bl * 0.7], [0, -bh / 2, 0]);
    if (deer) for (const [x, z] of [[-0.12, -0.2], [0.1, 0.05], [-0.06, 0.25], [0.12, -0.32], [0.02, -0.05]]) r.p('body', 'ball', 0xfff4e0, [0.09, 0.03, 0.09], [x, bh / 2 + 0.005, z]);
    r.node('neck', 'body', 0, bh * 0.35, -bl * 0.42);
    r.p('neck', 'box', coat, [bw * 0.5, 0.55, 0.3], [0, 0.18, -0.06], [-0.4, 0, 0]);
    if (horse) {
      r.p('neck', 'box', mane, [0.1, 0.58, 0.3], [0, 0.26, 0.06], [-0.4, 0, 0]);
    }
    r.node('head', 'neck', 0, 0.45, -0.2);
    r.p('head', 'box', coat, [deer ? 0.22 : 0.28, deer ? 0.22 : 0.28, 0.48], [0, 0, -0.14]);
    r.p('head', 'box', kind === 'donkey' ? 0xd9d4cc : deer ? 0x6b4a2b : light, [0.24, 0.2, 0.16], [0, -0.05, -0.38]);
    r.p('head', 'ball', 0x1a1a1a, [0.07, 0.05, 0.03], [0, -0.03, -0.47]);
    for (const s of [-1, 1]) r.p('head', 'ball', 0x1a1a1a, [0.06, 0.07, 0.05], [s * 0.13, 0.06, -0.12]);
    if (horse) r.p('head', 'box', mane, [0.16, 0.08, 0.16], [0, 0.17, -0.02]);
    // ears: own nodes so they can waggle
    for (const [s, n] of [[-1, 'earL'], [1, 'earR']] as const) {
      r.node(n, 'head', s * 0.09, 0.13, 0.04);
      if (kind === 'donkey') r.p(n, 'box', coat, [0.08, 0.4, 0.1], [0, 0.2, 0], [0, 0, s * 0.15]);
      else r.p(n, 'cone', coat, deer ? [0.16, 0.18, 0.06] : [0.08, 0.14, 0.06], [s * 0.04, 0.06, 0], [0, 0, s * (deer ? 1.2 : 0.2)]);
    }
    if (kind === 'donkey') {
      // straw hat with a red band (the ears poke through)
      r.p('head', 'cyl', 0xe8c25a, [0.62, 0.03, 0.62], [0, 0.3, 0.02]);
      r.p('head', 'cyl', 0xe8c25a, [0.3, 0.2, 0.3], [0, 0.4, 0.02]);
      r.p('head', 'cyl', 0xd6336c, [0.31, 0.05, 0.31], [0, 0.33, 0.02]);
    }
    r.node('tail', 'body', 0, bh * 0.3, bl / 2);
    if (deer) r.p('tail', 'ball', 0xffffff, [0.12, 0.14, 0.08], [0, 0, 0.03]);
    else {
      r.p('tail', 'cyl', horse ? mane : coat, horse ? [0.12, 0.6, 0.1] : [0.05, 0.42, 0.05], [0, -0.26, 0.06], [0.2, 0, 0]);
      if (!horse) r.p('tail', 'ball', 0x3a3530, [0.1, 0.14, 0.1], [0, -0.48, 0.1]);
    }
    let i = 0;
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        r.node(`leg${i}`, 'body', sx * (bw / 2 - 0.08), -bh / 2 + 0.02, sz * (bl / 2 - 0.12));
        r.p(`leg${i}`, 'box', coat, [0.11, legH, 0.11], [0, -legH / 2, 0]);
        r.p(`leg${i++}`, 'box', deer ? 0x3a2a1a : 0x2a2420, [0.12, 0.08, 0.12], [0, -legH + 0.04, 0]);
      }
  });
}

function catRig(fur: number, fur2: number): THREE.Group {
  return rig(`cat:${fur}:${fur2}`, (r) => {
    r.node('body', 'root', 0, 0.17, 0);
    r.p('body', 'ball', fur, [0.36, 0.3, 0.62], [0, 0, 0]);
    r.p('body', 'ball', fur2, [0.26, 0.2, 0.4], [0, -0.05, -0.08]);
    r.p('body', 'ball', fur2, [0.1, 0.08, 0.14], [-0.08, -0.13, -0.27]);
    r.node('paw', 'body', 0.08, -0.13, -0.27);
    r.p('paw', 'ball', fur2, [0.1, 0.08, 0.14], [0, 0, 0]);
    r.node('head', 'body', 0, 0.12, -0.3);
    r.p('head', 'ball', fur, [0.3, 0.26, 0.26], [0, 0, 0]);
    r.p('head', 'ball', fur2, [0.14, 0.08, 0.08], [0, -0.05, -0.11]);
    r.p('head', 'ball', 0xff8fab, [0.04, 0.03, 0.03], [0, -0.02, -0.14]);
    for (const s of [-1, 1]) {
      r.p('head', 'cone', fur, [0.1, 0.13, 0.07], [s * 0.08, 0.15, 0]);
      r.p('head', 'ball', 0x1a1a1a, [0.04, 0.05, 0.03], [s * 0.065, 0.03, -0.115]);
    }
    r.node('tail', 'body', 0, 0.0, 0.28);
    r.p('tail', 'cyl', fur, [0.06, 0.42, 0.06], [0, 0, 0.2], [1.45, 0, 0]);
  });
}

interface BirdLook {
  body: number;
  belly: number;
  wing: number;
  head: number;
  beak: number;
  bigBeak?: boolean;
}
function birdRig(key: string, o: BirdLook): THREE.Group {
  return rig(`bird:${key}`, (r) => {
    r.node('body', 'root', 0, 0.2, 0);
    r.p('body', 'ball', o.body, [0.22, 0.2, 0.34], [0, 0, 0]);
    r.p('body', 'ball', o.belly, [0.18, 0.16, 0.26], [0, -0.03, -0.03]);
    r.p('body', 'box', o.wing, [0.12, 0.03, 0.16], [0, 0.02, 0.2], [-0.3, 0, 0]);
    r.node('head', 'body', 0, 0.12, -0.14);
    r.p('head', 'ball', o.head, [0.16, 0.16, 0.16], [0, 0, 0]);
    r.p('head', 'cone', o.beak, o.bigBeak ? [0.08, 0.13, 0.1] : [0.05, 0.12, 0.05], [0, -0.01, -0.12], [-Math.PI / 2, 0, 0]);
    for (const s of [-1, 1]) r.p('head', 'ball', 0x111111, [0.035, 0.035, 0.03], [s * 0.06, 0.03, -0.05]);
    for (const [s, n] of [[-1, 'wingL'], [1, 'wingR']] as const) {
      r.node(n, 'body', s * 0.09, 0.03, -0.02);
      r.p(n, 'box', o.wing, [0.32, 0.025, 0.16], [s * 0.16, 0, 0.02]);
    }
    for (const s of [-1, 1]) r.p('root', 'cyl', 0xf08c00, [0.016, 0.12, 0.016], [s * 0.04, 0.06, 0]);
  }, false);
}

function storkRig(): THREE.Group {
  return rig('stork', (r) => {
    for (const s of [-1, 1]) r.p('root', 'cyl', 0xe8590c, [0.035, 0.62, 0.035], [s * 0.07, 0.31, 0]);
    r.node('body', 'root', 0, 0.78, 0);
    r.p('body', 'ball', 0xffffff, [0.36, 0.32, 0.62], [0, 0, 0]);
    r.p('body', 'box', 0x1a1a1a, [0.38, 0.1, 0.34], [0, 0.06, 0.16]);
    r.p('body', 'cyl', 0xffffff, [0.08, 0.44, 0.08], [0, 0.22, -0.24], [-0.35, 0, 0]);
    r.node('head', 'body', 0, 0.45, -0.32);
    r.p('head', 'ball', 0xffffff, [0.14, 0.14, 0.16], [0, 0, 0]);
    r.p('head', 'cone', 0xe8590c, [0.06, 0.34, 0.05], [0, 0.0, -0.22], [-Math.PI / 2, 0, 0]);
    for (const s of [-1, 1]) r.p('head', 'ball', 0x111111, [0.03, 0.03, 0.03], [s * 0.055, 0.03, -0.04]);
    r.node('jaw', 'head', 0, -0.025, -0.05);
    r.p('jaw', 'cone', 0xd9480f, [0.045, 0.3, 0.03], [0, 0, -0.16], [-Math.PI / 2, 0, 0]);
  });
}

function carpRig(c1: number, c2: number): THREE.Group {
  return rig(`carp:${c1}:${c2}`, (r) => {
    r.p('root', 'ball', c1, [0.17, 0.12, 0.52], [0, 0, 0]);
    r.p('root', 'ball', c2, [0.12, 0.05, 0.2], [0, 0.05, -0.05]);
    r.node('tail', 'root', 0, 0, 0.24);
    r.p('tail', 'box', c2, [0.02, 0.16, 0.18], [0, 0, 0.08]);
  }, false);
}

function duckRig(body: number, head: number): THREE.Group {
  return rig(`duck:${body}:${head}`, (r) => {
    r.node('body', 'root', 0, 0.12, 0);
    r.p('body', 'ball', body, [0.3, 0.24, 0.46], [0, 0, 0]);
    r.p('body', 'cone', body, [0.14, 0.16, 0.1], [0, 0.06, 0.24], [1.9, 0, 0]);
    r.node('head', 'body', 0, 0.16, -0.17);
    r.p('head', 'ball', head, [0.17, 0.17, 0.17], [0, 0, 0]);
    r.p('head', 'box', 0xffa94d, [0.08, 0.03, 0.12], [0, -0.02, -0.12]);
    for (const s of [-1, 1]) r.p('head', 'ball', 0x111111, [0.03, 0.03, 0.03], [s * 0.065, 0.03, -0.05]);
  }, false);
}

function squirrelRig(fur: number, belly: number): THREE.Group {
  return rig(`squirrel:${fur}`, (r) => {
    r.node('body', 'root', 0, 0.14, 0);
    r.p('body', 'ball', fur, [0.16, 0.19, 0.26], [0, 0, 0]);
    r.p('body', 'ball', belly, [0.11, 0.13, 0.14], [0, -0.01, -0.07]);
    r.node('head', 'body', 0, 0.1, -0.13);
    r.p('head', 'ball', fur, [0.13, 0.13, 0.15], [0, 0, 0]);
    for (const s of [-1, 1]) {
      r.p('head', 'cone', fur, [0.05, 0.08, 0.04], [s * 0.04, 0.08, 0.02]);
      r.p('head', 'ball', 0x111111, [0.03, 0.03, 0.03], [s * 0.045, 0.02, -0.06]);
    }
    r.node('tail', 'body', 0, 0.0, 0.12);
    r.p('tail', 'ball', fur, [0.12, 0.32, 0.14], [0, 0.15, 0.06], [0.35, 0, 0]);
  }, false);
}

function saguiRig(): THREE.Group {
  return rig('sagui', (r) => {
    r.node('body', 'root', 0, 0.16, 0);
    r.p('body', 'ball', 0x8a7d6b, [0.17, 0.22, 0.18], [0, 0, 0]);
    for (const s of [-1, 1]) {
      r.p('body', 'box', 0x5c5246, [0.05, 0.14, 0.05], [s * 0.07, -0.12, -0.04]);
      r.p('body', 'box', 0x5c5246, [0.04, 0.12, 0.04], [s * 0.09, 0.0, -0.08], [0.6, 0, 0]);
    }
    r.node('head', 'body', 0, 0.15, -0.02);
    r.p('head', 'ball', 0x3a332b, [0.14, 0.14, 0.13], [0, 0, 0]);
    r.p('head', 'ball', 0xd8c6a6, [0.08, 0.07, 0.04], [0, -0.01, -0.055]);
    for (const s of [-1, 1]) {
      r.p('head', 'ball', 0xffffff, [0.07, 0.1, 0.03], [s * 0.09, 0.03, 0]);
      r.p('head', 'ball', 0x111111, [0.025, 0.025, 0.02], [s * 0.03, 0.02, -0.065]);
    }
    r.node('tail', 'body', 0, -0.08, 0.08);
    for (let i = 0; i < 5; i++) r.p('tail', 'cyl', i % 2 ? 0xd8cdb8 : 0x4a4238, [0.04, 0.11, 0.04], [0, -0.05 - i * 0.1, 0.02]);
  }, false);
}

function sealRig(): THREE.Group {
  return rig('seal', (r) => {
    r.node('body', 'root', 0, 0.22, 0);
    r.p('body', 'ball', 0x8a96a3, [0.5, 0.42, 1.0], [0, 0, 0.02]);
    r.p('body', 'ball', 0xb8c2cc, [0.36, 0.2, 0.7], [0, -0.12, 0]);
    r.p('body', 'box', 0x6e7a87, [0.36, 0.04, 0.16], [0, -0.14, 0.52]);
    r.node('head', 'body', 0, 0.2, -0.42);
    r.p('head', 'ball', 0x8a96a3, [0.32, 0.3, 0.32], [0, 0, 0]);
    r.p('head', 'ball', 0xc9d1d9, [0.16, 0.12, 0.12], [0, -0.05, -0.14]);
    r.p('head', 'ball', 0x1a1a1a, [0.05, 0.04, 0.04], [0, -0.01, -0.2]);
    for (const s of [-1, 1]) r.p('head', 'ball', 0x111111, [0.07, 0.08, 0.05], [s * 0.08, 0.05, -0.12]);
    for (const [s, n] of [[-1, 'finL'], [1, 'finR']] as const) {
      r.node(n, 'body', s * 0.2, -0.06, -0.18);
      r.p(n, 'box', 0x6e7a87, [0.26, 0.04, 0.14], [s * 0.12, 0, 0]);
    }
  });
}

/* ------------------------------------------------------------------ sounds (synthesized, no samples) */

const SOUND = {
  bark(p = 1): void {
    tone(330 * p, 0, 0.08, 'square', 0.05);
    tone(270 * p, 0.09, 0.11, 'square', 0.045);
  },
  bigBark(): void {
    tone(170, 0, 0.14, 'square', 0.06);
    tone(140, 0.16, 0.18, 'square', 0.05);
  },
  gull(): void {
    for (let i = 0; i < 3; i++) {
      tone(1500 - i * 80, i * 0.22, 0.1, 'triangle', 0.045);
      tone(1150 - i * 60, i * 0.22 + 0.08, 0.14, 'triangle', 0.04);
    }
  },
  caw(): void {
    tone(520, 0, 0.16, 'sawtooth', 0.035);
    tone(470, 0.22, 0.18, 'sawtooth', 0.03);
  },
  puffin(): void {
    tone(240, 0, 0.22, 'sawtooth', 0.03);
    tone(200, 0.2, 0.26, 'sawtooth', 0.025);
  },
  squawk(): void {
    tone(1800, 0, 0.08, 'square', 0.035);
    tone(1300, 0.08, 0.12, 'square', 0.035);
  },
  clack(): void {
    for (let i = 0; i < 12; i++) tone(1500 + (i % 2) * 300, i * 0.075, 0.03, 'square', 0.04);
  },
  song(): void {
    const notes = [2093, 2637, 2349, 3136, 2794, 2637, 3136, 3520, 3136, 2637, 2349, 2093];
    notes.forEach((f, i) => tone(f, i * 0.09, 0.08, 'triangle', 0.035));
  },
  tweet(): void {
    tone(2800, 0, 0.06, 'triangle', 0.03);
    tone(3300, 0.08, 0.07, 'triangle', 0.03);
  },
  deer(): void {
    tone(640, 0, 0.18, 'sine', 0.05);
    tone(560, 0.16, 0.22, 'sine', 0.04);
  },
  plop(): void {
    tone(320, 0, 0.06, 'sine', 0.07);
    tone(520, 0.03, 0.05, 'sine', 0.04);
  },
  quack(): void {
    for (let i = 0; i < 3; i++) tone(430 - i * 15, i * 0.16, 0.09, 'sawtooth', 0.04);
  },
  chitter(): void {
    for (let i = 0; i < 7; i++) tone(2600 + (i % 2) * 400, i * 0.05, 0.03, 'square', 0.02);
  },
  squeak(): void {
    for (let i = 0; i < 3; i++) tone(3000 + i * 250, i * 0.09, 0.05, 'sine', 0.04);
  },
  bray(): void {
    for (let i = 0; i < 4; i++) tone(i % 2 ? 330 : 820, i * 0.28, 0.26, 'sawtooth', 0.04);
  },
  neigh(): void {
    for (let i = 0; i < 10; i++) tone(950 - i * 45 + (i % 2) * 60, i * 0.06, 0.07, 'sawtooth', 0.03);
    tone(260, 0.65, 0.2, 'sawtooth', 0.03);
  },
  howl(delay = 0): void {
    [400, 450, 500, 560, 610, 600, 570, 520].forEach((f, i) => tone(f, delay + i * 0.13, 0.16, 'sine', 0.05));
  },
  arf(): void {
    tone(360, 0, 0.1, 'square', 0.045);
    tone(310, 0.16, 0.1, 'square', 0.04);
  },
  clap(): void {
    tone(160, 0, 0.04, 'square', 0.04);
  },
  stamp(): void {
    tone(90, 0, 0.08, 'triangle', 0.08);
  },
};

/* ------------------------------------------------------------------ helpers */

/** Turn something (whose face looks at -Z) smoothly towards the direction (dx, dz). */
function turnTo(g: THREE.Object3D, dx: number, dz: number, k: number): void {
  if (dx * dx + dz * dz < 1e-6) return;
  const target = Math.atan2(dx, dz) + Math.PI;
  let diff = target - g.rotation.y;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  g.rotation.y += diff * Math.min(1, k);
}
/** Head yaw (local) that looks at a world point, clamped. */
function lookYaw(owner: THREE.Object3D, x: number, z: number, max = 0.9): number {
  const want = Math.atan2(x - owner.position.x, z - owner.position.z) + Math.PI;
  const d = Math.atan2(Math.sin(want - owner.rotation.y), Math.cos(want - owner.rotation.y));
  return Math.max(-max, Math.min(max, d));
}
const flat = (a: THREE.Vector3, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);
const ease = (k: number): number => Math.sin(Math.PI * Math.max(0, Math.min(1, k)));

interface Beast {
  kind: string;
  root: THREE.Object3D;
  /** Where the touch happens (world, on the ground). Moving animals keep it updated. */
  spot: THREE.Vector3;
  state: string;
  update(dt: number, her: THREE.Vector3, paused: boolean): void;
  poke(): void;
}

/** Ripples on a pond: a small pool of rings that grow and fade. */
class Ripples {
  private rings: { m: THREE.Mesh; t: number }[] = [];
  private next = 0;
  constructor(parent: THREE.Object3D, n = 6) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(RIPPLE_GEO, RIPPLE.clone());
      m.visible = false;
      parent.add(m);
      this.rings.push({ m, t: 1 });
    }
  }
  at(x: number, y: number, z: number): void {
    const r = this.rings[this.next++ % this.rings.length];
    r.m.position.set(x, y + 0.01, z);
    r.t = 0;
    r.m.visible = true;
  }
  update(dt: number): void {
    for (const r of this.rings) {
      if (r.t >= 1) continue;
      r.t = Math.min(1, r.t + dt / 1.2);
      r.m.scale.setScalar(1 + r.t * 4);
      (r.m.material as THREE.MeshBasicMaterial).opacity = 0.6 * (1 - r.t);
      if (r.t >= 1) r.m.visible = false;
    }
  }
}

/* ------------------------------------------------------------------ the zoo */

interface ZooOpts {
  /** Roma: the Trevi fountain centre (landmarksDebug().spots.trevi). Moscovo: the square (spots.main). */
  anchor?: { x: number; z: number } | null;
  /** USA: the rodeo arena (concert.interior). */
  rodeo?: Obstacle | null;
  /** The game (Paris: she pets the little dog — hold, her arms, the narrator, mood). */
  ctx?: GameCtx;
}

type CityBuild = (z: StreetAnimals) => void;
const CITY_ANIMALS: Record<string, CityBuild> = {
  Porto: (z) => {
    z.gullWall();
    z.walker('rafeiro', dogRig('rafeiro', { fur: 0xa0673a, fur2: 0xf1dcc0, ear: 0x6b4226 }), { size: 1.15, bark: () => SOUND.bark() });
  },
  Roma: (z) => z.treviCats(),
  Madrid: (z) => z.walker('cão-e-dono', dogRig('madrid', { fur: 0xe6c79c, fur2: 0xfff4e0, ear: 0xb88a5a }), { size: 1.1, bark: () => SOUND.bark(1.05), owner: 'man' }),
  Londres: (z) => {
    z.squirrelTree(0x8f8f94, 0xe9e9ea);
    z.duckPond();
  },
  Paris: (z) => z.walker('cãozinho-e-dona', dogRig('paris', { fur: 0xffffff, fur2: 0xf3f0ea, ear: 0xf1e4d4, fluffy: true, bow: 0xff5c9a }), { size: 0.75, bark: () => SOUND.bark(1.5), owner: 'lady', pet: true }),
  Varsóvia: (z) => {
    z.storkNest();
    z.duckPond();
  },
  Vilnius: (z) => {
    z.storkNest();
    z.duckPond();
  },
  Moscovo: (z) => {
    z.crows();
    z.walker('cão-grande', dogRig('moscovo', { fur: 0x8d7b68, fur2: 0xd8cbb8, ear: 0x5f5244, fluffy: true }), { size: 1.6, bark: () => SOUND.bigBark(), speed: 0.9 });
  },
  Pequim: (z) => z.cageTree(),
  Tóquio: (z) => {
    z.deerPark();
    z.carpPond();
  },
  'Rio de Janeiro': (z) => z.saguiTrees(),
  'Cidade do México': (z) => {
    z.donkey();
    z.walker('cão', dogRig('mexico', { fur: 0x2b2420, fur2: 0xc68a4a, ear: 0x2b2420 }), { size: 1.05, bark: () => SOUND.bark(1.1) });
  },
  Reiquiavique: (z) => {
    z.paddock();
    z.puffinRocks();
  },
  Nuuk: (z) => {
    z.sledDogs();
    z.sealHole();
  },
  'Estados Unidos': (z) => {
    z.squirrelTree(0xa0673a, 0xf1dcc0);
    z.rodeoHorse();
  },
};

/** `?noanimals` turns them off (QA: fps with/without). */
export const hasAnimals = (city: string): boolean => !!CITY_ANIMALS[city] && !new URLSearchParams(location.search).has('noanimals');

export class StreetAnimals {
  readonly things: Interactable[] = [];
  private readonly beasts: Beast[] = [];
  private readonly extraUpdates: ((dt: number, her: THREE.Vector3, paused: boolean) => void)[] = [];
  private readonly group = new THREE.Group();
  private readonly rng: () => number;
  private readonly failed: string[] = [];
  /** Undo anything half-done when the city changes (Paris: petting the dog holds her). */
  private readonly cleanups: (() => void)[] = [];
  private readonly onPoke = (e: Event): void => {
    const kind = (e as CustomEvent<{ kind?: string } | undefined>).detail?.kind;
    for (const b of this.beasts) if (!kind || b.kind.includes(kind)) b.poke();
  };

  constructor(
    private readonly scene: THREE.Scene,
    private readonly obstacles: Obstacle[],
    private readonly world: World,
    readonly city: string,
    seed: number,
    readonly opts: ZooOpts = {},
  ) {
    this.rng = mulberry32(seed * 131 + 77);
    this.group.name = 'street-animals';
    scene.add(this.group);
    CITY_ANIMALS[city]?.(this);
    // QA only (?debug): window.dispatchEvent(new CustomEvent('rainbow-animals-poke', { detail: { kind: 'gato' } }))
    if (new URLSearchParams(location.search).has('debug')) window.addEventListener('rainbow-animals-poke', this.onPoke);
  }

  private gy(x: number, z: number): number {
    return this.world.heightAt?.(x, z) ?? 0;
  }

  /** A free patch of open ground (radius r) with walking room round it, off roads / venues / airport / start point. */
  private find(r: number, o: { near?: { x: number; z: number }; minD?: number; maxD?: number; zMin?: number; zMax?: number; noSpawnOk?: boolean } = {}): THREE.Vector3 | null {
    const A = AIRPORT_ZONE;
    const lim = ROADS.extent - 14;
    const ok = (x: number, z: number): boolean => {
      if (Math.abs(x) > lim - r || Math.abs(z) > lim - r) return false;
      if (onRoad(x, z, r + 2.5) || onRunway(x, z, r + 2)) return false;
      if (!o.noSpawnOk && inNoSpawn(x, z, r + 1)) return false;
      if (x + r + 3 > A.minX && x - r - 3 < A.maxX && z + r + 3 > A.minZ && z - r - 3 < A.maxZ) return false;
      if (Math.hypot(x - SPAWN.x, z - SPAWN.z) < r + 12) return false;
      if (!isFree(x, z, r + 2.2, this.obstacles)) return false;
      return !onReservedGround(this.obstacles, { minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r });
    };
    if (o.near || o.zMin !== undefined) {
      for (let i = 0; i < 600; i++) {
        let x: number;
        let z: number;
        if (o.near) {
          const a = this.rng() * TAU;
          const d = (o.minD ?? 0) + this.rng() * ((o.maxD ?? 20) - (o.minD ?? 0));
          x = o.near.x + Math.cos(a) * d;
          z = o.near.z + Math.sin(a) * d;
        } else {
          x = (this.rng() * 2 - 1) * lim;
          z = o.zMin! + this.rng() * (o.zMax! - o.zMin!);
        }
        if (ok(x, z)) return new THREE.Vector3(x, 0, z);
      }
    }
    for (let i = 0; i < 4; i++) {
      const p = openSpot(this.obstacles, this.rng, r, { minD: 25, roadGap: 3 });
      if (p && Math.hypot(p.x - SPAWN.x, p.z - SPAWN.z) > r + 12) return p;
    }
    return null;
  }

  private block(x0: number, x1: number, z0: number, z1: number, height?: number): void {
    const o: Obstacle = { minX: Math.min(x0, x1), maxX: Math.max(x0, x1), minZ: Math.min(z0, z1), maxZ: Math.max(z0, z1) };
    if (height !== undefined) o.height = height;
    this.obstacles.push(o);
  }

  private add(b: Beast, radius: number, keepClear?: number): Beast {
    this.beasts.push(b);
    if (radius > 0) {
      const it: Interactable = { object: b.root, position: b.spot, radius, interact: () => b.poke() };
      if (keepClear) it.keepClear = keepClear;
      this.things.push(it);
    }
    return b;
  }

  /** A touch spot that is not an animal (a tree trunk, a pond rim): pokes `fn`. */
  private touch(object: THREE.Object3D, at: THREE.Vector3, radius: number, fn: () => void): void {
    this.things.push({ object, position: at, radius, interact: fn });
  }

  private place(obj: THREE.Object3D, x: number, z: number, y = 0): THREE.Object3D {
    obj.position.set(x, this.gy(x, z) + y, z);
    this.group.add(obj);
    return obj;
  }

  /* ---------------------------------------------------------------- scenery bits */

  private tree(x: number, z: number, h = 3.2, branches = false): THREE.Object3D {
    const t = rig(`tree:${h}:${branches}`, (r) => {
      r.p('root', 'cyl', 0x7a5232, [0.34, h, 0.34], [0, h / 2, 0]);
      r.p('root', 'ball', 0x3f9b46, [2.6, 2.0, 2.6], [0, h + 0.7, 0]);
      r.p('root', 'ball', 0x4fb153, [1.8, 1.5, 1.8], [0.8, h + 1.3, 0.3]);
      r.p('root', 'ball', 0x379140, [1.7, 1.4, 1.7], [-0.7, h + 1.1, -0.4]);
      if (branches) {
        r.p('root', 'box', 0x7a5232, [1.7, 0.12, 0.12], [0.85, h * 0.68, 0]);
        r.p('root', 'box', 0x7a5232, [0.12, 0.12, 1.4], [0, h * 0.5, -0.7]);
      }
    });
    this.place(t, x, z);
    this.block(x - 0.3, x + 0.3, z - 0.3, z + 0.3);
    return t;
  }

  /** Round pond with a stone rim and see-through water. Blocks the water (low: the camera passes over). */
  private pond(c: THREE.Vector3, R: number): { group: THREE.Group; ripples: Ripples; water: number } {
    const g = new THREE.Group();
    g.position.set(c.x, this.gy(c.x, c.z), c.z);
    this.group.add(g);
    const base = rig(`pond:${R}`, (r) => {
      r.p('root', 'cyl', 0x2f5d50, [R * 2, 0.04, R * 2], [0, 0.03, 0]);
      const n = Math.round(R * 5);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        r.p('root', 'box', i % 2 ? 0xa9a39a : 0x948e85, [0.55, 0.3, (TAU * R) / n + 0.08], [Math.cos(a) * (R + 0.15), 0.15, Math.sin(a) * (R + 0.15)], [0, -a, 0]);
      }
    });
    g.add(base);
    const water = new THREE.Mesh(new THREE.CircleGeometry(R, 24).rotateX(-Math.PI / 2), WATER);
    water.position.y = 0.24;
    g.add(water);
    this.block(c.x - R - 0.2, c.x + R + 0.2, c.z - R - 0.2, c.z + R + 0.2, 0.4);
    const ripples = new Ripples(g);
    this.extraUpdates.push((dt) => ripples.update(dt));
    return { group: g, ripples, water: 0.24 };
  }

  /* ---------------------------------------------------------------- walkers (dogs, with or without an owner) */

  walker(kind: string, dog: THREE.Group, o: { size: number; bark: () => void; owner?: 'man' | 'lady'; speed?: number; pet?: boolean }): void {
    const home = this.find(1.5);
    if (!home) return void this.failed.push(kind);
    const rng = this.rng;
    const speed = o.speed ?? 1.15;
    dog.scale.setScalar(o.size);
    const n = { body: nodeOf(dog, 'body'), head: nodeOf(dog, 'head'), tail: nodeOf(dog, 'tail'), legs: [0, 1, 2, 3].map((i) => nodeOf(dog, `leg${i}`)) };
    let owner: Folk | null = null;
    if (o.owner) {
      const lady = o.owner === 'lady';
      owner = buildFolk({ shirt: lady ? 0x9c36b5 : 0x1971c2, pants: lady ? 0x343a40 : 0x5c3d2e, skin: pick(rng, SKINS), hair: pick(rng, HAIRS), dress: lady, longHair: lady });
      this.place(owner.group, home.x, home.z);
      owner.group.rotation.y = rng() * TAU;
    }
    this.place(dog, home.x + (owner ? 0.9 : 0), home.z);
    dog.rotation.y = owner ? owner.group.rotation.y : rng() * TAU;
    const lead = owner ? owner.group : dog;
    // leash from her hand to the collar
    let leash: THREE.Line | null = null;
    const pts = new Float32Array(6);
    if (owner) {
      const lg = new THREE.BufferGeometry();
      lg.setAttribute('position', new THREE.BufferAttribute(pts, 3));
      leash = new THREE.Line(lg, LEASH);
      leash.frustumCulled = false;
      this.group.add(leash);
    }
    const OFF = new THREE.Vector3(0.95, 0, -0.45); // dog beside the owner, a bit ahead (owner-local)
    const dogAt = (lx: number, lz: number, rot: number, out: THREE.Vector3): THREE.Vector3 => {
      const c = Math.cos(rot);
      const s = Math.sin(rot);
      return out.set(lx + OFF.x * c + OFF.z * s, 0, lz - OFF.x * s + OFF.z * c);
    };
    const tmp = new THREE.Vector3();
    const okAt = (x: number, z: number, r: number): boolean => isFree(x, z, r, this.obstacles) && !onRoad(x, z, 0.6) && !onRunway(x, z, 1) && !inNoSpawn(x, z, r);
    let target: THREE.Vector3 | null = null;
    let wait = 1 + rng() * 2;
    let step = 0;
    let t = 0;
    let greeted = false;
    let wag = 0;
    let hop = 0;
    const spot = new THREE.Vector3().copy(dog.position);
    const pickTarget = (): THREE.Vector3 | null => {
      for (let i = 0; i < 10; i++) {
        const p = randomFreeSpot(this.obstacles, { center: home, range: 24, radius: 1.2 });
        if (!onRoad(p.x, p.z, 1.6) && !inNoSpawn(p.x, p.z, 1.2) && !onRunway(p.x, p.z, 2) && flat(p, lead.position) > 3) return p;
      }
      return null;
    };
    /* -- Paris: she pets the little dog (click / tap it, or Enter next to it) — Telmo 2026-12-08 --
     * She steps up to ~0.85 m from it (on her side, away from the owner), crouches and strokes its head; the dog wags
     * fast, lifts its head into her hand, hops and hearts rise; the owner turns her head and waves. ~2.6 s, then she
     * stands up and the two walk on. First time in the city: the narrator + mood. Everything held with ctx.hold(). */
    const ctx = o.pet && owner ? this.opts.ctx : undefined;
    const PET_D = 0.85;
    const PET_LEN = 2.6; // crouched, petting (s)
    let petT = -1; // time since she started (−1 = not petting)
    let walkT = 0; // how long her step up to the dog takes
    let petCool = 0;
    let walkOn = false; // after the pets: they walk on even though she is still near
    let petHop = false;
    let petBark = 0;
    let nextHeart = 0;
    const petFrom = new THREE.Vector3();
    const petAt = new THREE.Vector3();
    const armLz = owner ? owner.armL.rotation.z : 0;
    let pose: { body: THREE.Object3D; arms: THREE.Object3D[]; pos: THREE.Vector3; rot: THREE.Euler; armRot: THREE.Euler[] } | null = null;
    const hearts: { s: THREE.Sprite; t: number; vx: number }[] = [];
    if (ctx) {
      for (let i = 0; i < 5; i++) {
        const s = new THREE.Sprite(heartMat());
        s.visible = false;
        this.group.add(s);
        hearts.push({ s, t: 1, vx: 0 });
      }
    }
    const unpose = (): void => {
      if (!pose) return;
      pose.body.position.copy(pose.pos);
      pose.body.rotation.copy(pose.rot);
      pose.arms.forEach((a, i) => a.rotation.copy(pose!.armRot[i]));
      pose = null;
    };
    const endPet = (): void => {
      unpose();
      if (owner) owner.armL.rotation.z = armLz;
      petT = -1;
      petCool = 1;
      walkOn = true; // the dog and the lady walk on
      target = null;
      wait = 0; // (no pause: a pause turns the lady to her and swings the dog round)
      ctx?.walkAnim(0);
      ctx?.hold(false);
    };
    if (ctx) this.cleanups.push(() => petT >= 0 && endPet());
    const startPet = (): boolean => {
      if (!ctx || !owner || petT >= 0 || petCool > 0 || ctx.isPaused() || ctx.isDriving()) return false;
      const her = ctx.player;
      const ow = owner.group.position;
      // a spot PET_D from the dog, free ground, not too near the owner. Beside it as seen from where she came (the
      // camera is behind her): she and the dog side by side on screen, not the dog hidden behind her back.
      const base = Math.atan2(her.x - dog.position.x, her.z - dog.position.z);
      const side = Math.sin(base + Math.PI / 2) * (ow.x - dog.position.x) + Math.cos(base + Math.PI / 2) * (ow.z - dog.position.z) > 0 ? -1 : 1;
      let found = false;
      for (let i = 0; i < 24 && !found; i++) {
        // the side away from the owner (±90°) first, then the other side, then all round
        const a = base + side * (Math.PI / 2) * 0.8 + (((i % 2 ? 1 : -1) * Math.ceil(i / 2)) * TAU) / 24;
        const x = dog.position.x + Math.sin(a) * PET_D;
        const z = dog.position.z + Math.cos(a) * PET_D;
        if (Math.hypot(x - ow.x, z - ow.z) < 1.35 || !isFree(x, z, 0.35, this.obstacles) || onRoad(x, z, 0.3)) continue;
        petAt.set(x, 0, z);
        found = true;
      }
      if (!found) {
        if (flat(dog.position, her) > 1.4) return false;
        petAt.set(her.x, 0, her.z); // no room round it: she pets it from where she is
      }
      ctx.hold(true);
      petFrom.set(her.x, 0, her.z);
      walkT = Math.max(0.12, flat(petFrom, petAt) / 2.4);
      petT = 0;
      petHop = false;
      petBark = 0;
      nextHeart = 0;
      walkOn = false;
      target = null;
      wag = 2.5;
      const key = `pet:${this.city}`;
      if (ctx.flag(key) <= 0) {
        ctx.setFlag(key, 1);
        feel('play'); // mood +1, the first time in the city
        ctx.say([ctx.isBoy() ? 'Que cão tão fofinho! Ele gosta de ti.' : 'Que cão tão fofinho!']);
      }
      return true;
    };
    /** Her step up to the dog, the sounds and the hearts (before the dog's own animation). */
    const petStep = (dt: number): void => {
      if (!ctx) return;
      petT += dt;
      if (petT < walkT) {
        const k = petT / walkT;
        const x = THREE.MathUtils.lerp(petFrom.x, petAt.x, k);
        const z = THREE.MathUtils.lerp(petFrom.z, petAt.z, k);
        ctx.player.set(x, this.gy(x, z), z);
        ctx.walkAnim(2.4, dog.position.x, dog.position.z);
        return;
      }
      const p = petT - walkT; // time crouched
      if (ctx.player.x !== petAt.x || ctx.player.z !== petAt.z) {
        ctx.player.set(petAt.x, this.gy(petAt.x, petAt.z), petAt.z);
        ctx.walkAnim(0, dog.position.x, dog.position.z); // stop, facing the dog
      }
      if (petBark === 0 && p > 0.35) {
        petBark = 1;
        o.bark();
        tone(880, 0.14, 0.07, 'square', 0.035); // a happy little yip
      }
      if (petBark === 1 && p > 1.5) {
        petBark = 2;
        tone(760, 0, 0.06, 'square', 0.035);
        tone(980, 0.09, 0.08, 'square', 0.035);
        [784, 988, 1175].forEach((f, i) => tone(f, 0.2 + i * 0.07, 0.12, 'sine', 0.025)); // a soft happy chime
      }
      if (!petHop && p > 1.1) {
        petHop = true;
        hop = 0.001;
      }
      if (p > 0.45 && p < PET_LEN - 0.4 && p >= nextHeart) {
        nextHeart = p + 0.42;
        const h = hearts.find((x) => x.t >= 1);
        if (h) {
          n.head.getWorldPosition(_v);
          h.s.position.set(_v.x + (Math.random() - 0.5) * 0.3, _v.y + 0.25, _v.z + (Math.random() - 0.5) * 0.3);
          h.t = 0;
          h.vx = (Math.random() - 0.5) * 0.3;
          h.s.visible = true;
        }
      }
      if (p >= PET_LEN) endPet();
    };
    /** Her crouch + stroking hand, the dog's happy head and tail, the owner's wave (after everything else). */
    const petPose = (her: THREE.Vector3): void => {
      if (!ctx || !owner) return;
      const p = petT - walkT;
      // the dog: head up into her hand, nuzzling; tail a blur
      n.tail.rotation.y = Math.sin(t * 34) * 0.7;
      if (p > 0) {
        n.head.rotation.x = 0.5 + Math.sin(t * 7) * 0.1;
        n.head.rotation.y = Math.sin(t * 5) * 0.15;
      }
      // the lady: looks at her, smiles, waves (first half)
      owner.head.rotation.y = lookYaw(owner.group, her.x, her.z, 0.9);
      owner.armL.rotation.z = p > 0 && p < 1.6 ? -2.5 + Math.sin(t * 9) * 0.4 : armLz;
      // her: lean down and stroke its head (bipeds; the unicorn just stands with it)
      const arms = ctx.herArms?.() ?? [];
      if (!arms.length || !arms[0].parent) return;
      if (pose && pose.arms[0] !== arms[0]) pose = null; // her model was rebuilt
      if (!pose) {
        const body = arms[0].parent;
        pose = { body, arms: arms.slice(), pos: body.position.clone(), rot: body.rotation.clone(), armRot: arms.map((a) => a.rotation.clone()) };
      }
      const k = p <= 0 ? 0 : Math.min(1, p / 0.3, (PET_LEN - p) / 0.3);
      const lean = -0.5 * k;
      const HIP_Y = 0.75;
      pose.body.rotation.set(pose.rot.x + lean, pose.rot.y, pose.rot.z);
      // turn about the hips (not the feet) and sink a little: bent knees
      pose.body.position.set(pose.pos.x, pose.pos.y + HIP_Y - 0.2 * k - HIP_Y * Math.cos(lean), pose.pos.z - HIP_Y * Math.sin(lean));
      const stroke = Math.sin(p * 10);
      arms.forEach((a, i) => {
        const r = pose!.armRot[i];
        if (i === 1) a.rotation.set(r.x + k * (0.75 + stroke * 0.12), r.y + k * stroke * 0.18, r.z * (1 - k * 0.8)); // right hand on its head
        else a.rotation.set(r.x + k * 0.3, r.y, r.z * (1 - k * 0.3));
      });
    };
    const b: Beast = {
      kind,
      root: dog,
      spot,
      state: 'walk',
      update: (dt, her, paused) => {
        t += dt;
        if (petCool > 0) petCool -= dt;
        if (petT >= 0) petStep(dt);
        for (const h of hearts) {
          if (h.t >= 1) continue;
          h.t = Math.min(1, h.t + dt / 1.2);
          h.s.position.y += dt * 0.7;
          h.s.position.x += h.vx * dt;
          h.s.scale.setScalar(0.34 * Math.min(1, h.t * 5) * (1 - Math.max(0, h.t - 0.7) / 0.3));
          if (h.t >= 1) h.s.visible = false;
        }
        const d = flat(dog.position, her);
        if (!paused && d < NOTICE && !greeted) {
          greeted = true;
          target = null;
          wait = 3;
          wag = 1.5;
        }
        if (d > NOTICE + 3) {
          greeted = false;
          walkOn = false;
        }
        let walking = false;
        if (!paused) {
          if (greeted && d < NOTICE && !walkOn) wait = Math.max(wait, 0.6); // stays to look at her while she is near
          if (wait > 0) {
            wait -= dt;
            turnTo(lead, her.x - lead.position.x, her.z - lead.position.z, d < NOTICE ? dt * 4 : 0);
          } else {
            if (!target) {
              target = pickTarget();
              if (!target) wait = 1;
            }
            if (target) {
              const dx = target.x - lead.position.x;
              const dz = target.z - lead.position.z;
              const dist = Math.hypot(dx, dz);
              if (dist < 0.4) {
                target = null;
                wait = 1.5 + rng() * 3; // a sniff, then off again
              } else {
                const s = Math.min(speed * dt, dist);
                const nx = lead.position.x + (dx / dist) * s;
                const nz = lead.position.z + (dz / dist) * s;
                const rot = Math.atan2(dx, dz) + Math.PI;
                const dogOk = !owner || okAt(dogAt(nx, nz, rot, tmp).x, tmp.z, 0.35);
                if (!okAt(nx, nz, 0.4) || !dogOk) {
                  target = null;
                  wait = 0.4;
                } else {
                  lead.position.x = nx;
                  lead.position.z = nz;
                  turnTo(lead, dx, dz, dt * 6);
                  walking = true;
                }
              }
            }
          }
        }
        if (owner) {
          dogAt(lead.position.x, lead.position.z, lead.rotation.y, tmp);
          dog.position.x = tmp.x;
          dog.position.z = tmp.z;
          if (walking) dog.rotation.y = lead.rotation.y;
          else if (d < NOTICE) turnTo(dog, her.x - dog.position.x, her.z - dog.position.z, dt * 5);
          // owner walk cycle
          const sw = walking ? Math.sin(step) * 0.5 : 0;
          owner.legL.rotation.x = sw;
          owner.legR.rotation.x = -sw;
          owner.armL.rotation.x = -sw * 0.7;
          owner.armR.rotation.x = -0.5;
          owner.head.rotation.y = !walking && d < NOTICE ? 0 : lookYaw(owner.group, dog.position.x, dog.position.z, 0.4) * 0.5;
          owner.group.position.y = this.gy(owner.group.position.x, owner.group.position.z);
          owner.group.updateMatrixWorld();
          _v.set(0.42, 0.95, -0.35).applyMatrix4(owner.group.matrixWorld);
          pts.set([_v.x, _v.y, _v.z], 0);
          dog.updateMatrixWorld();
          _v.set(0, 0.62, -0.32).applyMatrix4(dog.matrixWorld);
          pts.set([_v.x, _v.y, _v.z], 3);
          leash!.geometry.attributes.position.needsUpdate = true;
        }
        step = walking ? step + dt * 7 : step;
        // legs: diagonal pairs swing; tail wags (fast when happy)
        const leg = walking ? Math.sin(step * 1.6) * 0.5 : 0;
        n.legs[0].rotation.x = leg;
        n.legs[3].rotation.x = leg;
        n.legs[1].rotation.x = -leg;
        n.legs[2].rotation.x = -leg;
        wag = Math.max(0, wag - dt * 0.3);
        n.tail.rotation.y = Math.sin(t * (6 + wag * 12)) * (0.25 + wag * 0.35);
        n.head.rotation.y = !walking && d < NOTICE ? lookYaw(dog, her.x, her.z, 0.6) : Math.sin(t * 0.7) * 0.2;
        n.head.rotation.x = walking ? Math.sin(step * 1.6) * 0.05 : 0;
        let y = walking ? Math.abs(Math.sin(step * 1.6)) * 0.03 : 0;
        if (hop > 0) {
          hop += dt * 2.4;
          if (hop >= 1) hop = 0;
          else y += Math.sin(hop * Math.PI) * 0.3;
        }
        dog.position.y = this.gy(dog.position.x, dog.position.z) + y;
        spot.set(dog.position.x, 0, dog.position.z);
        b.state = walking ? 'walk' : greeted ? 'looking' : 'sniff';
        if (petT >= 0) {
          petPose(her);
          b.state = 'pet';
        }
      },
      poke: () => {
        o.bark();
        setTimeout(() => o.bark(), 380);
        wag = 2;
        hop = 0.001;
        greeted = true;
        wait = 3;
        target = null;
      },
    };
    if (ctx) {
      // pets only when she asks for it (click / tap on the dog, or Enter next to it): not just by walking past.
      // radius > PERSON_CLEAR + ARRIVE_DIST (main.ts: where a click walks her to) so arriving starts it; keepClear < PET_D.
      this.beasts.push(b);
      this.things.push({
        object: dog,
        position: spot,
        radius: 2.6, // she stops PERSON_CLEAR (1.7) + up to ARRIVE_DIST (0.6) short of it, and it may shift a little
        requiresClick: true,
        keepClear: 0.7,
        interact: () => {
          if (!startPet() && petT < 0 && petCool <= 0) b.poke();
        },
      });
    } else this.add(b, 1.5, 0.9);
    if (owner) {
      const ow = owner;
      this.beasts.push({ kind: `${kind}:dono`, root: ow.group, spot: ow.group.position, state: 'walk', update() {}, poke() {} });
      // the owner is a person: never walk through her
      this.things.push({ object: ow.group, position: ow.group.position, radius: 0.1, interact() {}, keepClear: 1.2 });
    }
  }

  /* ---------------------------------------------------------------- perching birds that fly a short loop */

  private percher(kind: string, bird: THREE.Group, perch: THREE.Vector3, o: { size: number; cry: () => void; scare: number; flyR: number; flyH: number; ground?: boolean; touchR?: number; pitch?: number }): Beast {
    bird.scale.setScalar(o.size);
    this.place(bird, perch.x, perch.z, perch.y);
    bird.rotation.y = this.rng() * TAU;
    const body = nodeOf(bird, 'body');
    const head = nodeOf(bird, 'head');
    const wings = [nodeOf(bird, 'wingL'), nodeOf(bird, 'wingR')];
    const base = new THREE.Vector3(perch.x, bird.position.y, perch.z);
    const home = base.clone();
    let mode: 'perch' | 'fly' = 'perch';
    let ft = 0;
    let dur = 6;
    let a0 = 0;
    let armed = true;
    let t = this.rng() * 10;
    let hop = 0;
    let hopFrom = new THREE.Vector3();
    let hopTo = new THREE.Vector3();
    let nextHop = 2 + this.rng() * 4;
    let flutter = 0;
    const spot = new THREE.Vector3(perch.x, 0, perch.z);
    const prev = new THREE.Vector3();
    const fly = (): void => {
      if (mode === 'fly') return;
      mode = 'fly';
      ft = 0;
      dur = 5 + this.rng() * 2.5;
      a0 = this.rng() * TAU;
      o.cry();
    };
    const setWings = (fold: number, flap: number): void => {
      wings[0].rotation.set(0, fold * 1.45, flap * (1 - fold));
      wings[1].rotation.set(0, -fold * 1.45, -flap * (1 - fold));
    };
    const b: Beast = {
      kind,
      root: bird,
      spot,
      state: 'perch',
      update: (dt, her, paused) => {
        if (paused) return;
        t += dt;
        const d = flat(base, her);
        if (mode === 'perch') {
          if (armed && d < o.scare) {
            armed = false;
            fly();
          }
          if (d > o.scare + 3) armed = true;
          // pecks, looks round; ground birds hop about a little
          head.rotation.x = Math.sin(t * 0.9) > 0.85 ? -0.6 : 0;
          head.rotation.y = Math.sin(t * 0.6) * 0.6;
          flutter = Math.max(0, flutter - dt);
          setWings(flutter > 0 ? 0 : 1, flutter > 0 ? Math.sin(t * 30) * 0.7 : 0);
          let y = flutter > 0 ? Math.sin((flutter / 1.2) * Math.PI) * 0.25 : 0;
          if (o.ground) {
            nextHop -= dt;
            if (nextHop <= 0 && hop === 0) {
              nextHop = 1.5 + this.rng() * 3;
              const a = this.rng() * TAU;
              const nx = home.x + Math.cos(a) * this.rng() * 2.2;
              const nz = home.z + Math.sin(a) * this.rng() * 2.2;
              if (isFree(nx, nz, 0.2, this.obstacles) && !onRoad(nx, nz, 0.5)) {
                hopFrom = base.clone();
                hopTo = new THREE.Vector3(nx, base.y, nz);
                hop = 0.001;
              }
            }
            if (hop > 0) {
              hop = Math.min(1, hop + dt * 2.5);
              base.lerpVectors(hopFrom, hopTo, hop);
              y += Math.sin(hop * Math.PI) * 0.18;
              turnTo(bird, hopTo.x - hopFrom.x, hopTo.z - hopFrom.z, 0.5);
              if (hop >= 1) hop = 0;
            }
          }
          bird.position.set(base.x, base.y + y, base.z);
          body.rotation.x = o.pitch ?? 0;
        } else {
          ft += dt;
          const u = Math.min(1, ft / dur);
          prev.copy(bird.position);
          const r = o.flyR * Math.sqrt(Math.sin(Math.PI * u));
          const a = a0 + u * TAU * 1.2;
          bird.position.set(base.x + Math.cos(a) * r, base.y + o.flyH * Math.sin(Math.PI * u), base.z + Math.sin(a) * r);
          turnTo(bird, bird.position.x - prev.x, bird.position.z - prev.z, dt * 8);
          const landing = u > 0.9 ? (u - 0.9) / 0.1 : 0;
          setWings(landing, Math.sin(t * 16) * 0.75);
          body.rotation.x = 0.15;
          if (u >= 1) {
            mode = 'perch';
            bird.position.copy(base);
          }
        }
        spot.set(base.x, 0, base.z);
        b.state = mode;
      },
      poke: () => {
        if (o.flyR > 0) fly();
        else {
          flutter = 1.2;
          o.cry();
        }
      },
    };
    return this.add(b, o.touchR ?? 1.3);
  }

  /* ---------------------------------------------------------------- Porto: gulls on a granite wall + bench */

  gullWall(): void {
    const c = this.find(3.2);
    if (!c) return void this.failed.push('gaivotas');
    const wall = rig('gullwall', (r) => {
      r.p('root', 'box', 0xa9a39a, [4, 0.7, 0.5], [0, 0.35, 0]);
      r.p('root', 'box', 0xbdb7ae, [4.1, 0.08, 0.6], [0, 0.72, 0]);
      // bench in front, facing the wall's other side
      r.p('root', 'box', 0x9c6b3e, [1.8, 0.08, 0.45], [0, 0.45, 2.2]);
      r.p('root', 'box', 0x9c6b3e, [1.8, 0.4, 0.07], [0, 0.75, 2.42]);
      for (const s of [-1, 1]) r.p('root', 'box', 0x343a40, [0.08, 0.45, 0.4], [s * 0.8, 0.22, 2.25]);
    });
    this.place(wall, c.x, c.z);
    this.block(c.x - 2.05, c.x + 2.05, c.z - 0.3, c.z + 0.3, 0.8);
    this.block(c.x - 0.92, c.x + 0.92, c.z + 1.95, c.z + 2.48, 0.95);
    const look = { body: 0xf4f6f8, belly: 0xffffff, wing: 0xaab4be, head: 0xffffff, beak: 0xf2c230 };
    for (const [x, y, z] of [[-1.4, 0.76, 0], [0.1, 0.76, 0.05], [1.35, 0.76, -0.05], [0.45, 0.97, 2.42]] as V3[]) {
      this.percher('gaivota', birdRig('gaivota', look), new THREE.Vector3(c.x + x, y, c.z + z), { size: 1.4, cry: SOUND.gull, scare: 2.4, flyR: 6, flyH: 6 });
    }
  }

  /* ---------------------------------------------------------------- Roma: cats round the Trevi fountain */

  treviCats(): void {
    const a = this.opts.anchor;
    const looks: [number, number][] = [[0xf08c3a, 0xfff1dc], [0x6c6c72, 0xe9e9ea], [0x2b2b2e, 0xffffff], [0xf5efe4, 0xf5efe4]];
    const rel: [number, number][] = [[-10, -1.5], [10.2, -2.5], [-7.8, 8.6], [8.2, 8.2]];
    looks.forEach((look, i) => {
      let p: THREE.Vector3 | null = null;
      if (a) {
        const want = { x: a.x + rel[i][0], z: a.z + rel[i][1] };
        if (isFree(want.x, want.z, 0.9, this.obstacles) && !onRoad(want.x, want.z, 1) && !inNoSpawn(want.x, want.z, 0.6)) p = new THREE.Vector3(want.x, 0, want.z);
        else p = this.find(0.6, { near: a, minD: 9, maxD: 16 });
      } else p = this.find(0.6);
      if (!p) return void this.failed.push('gato');
      this.cat(p, look[0], look[1], i % 2 ? 'wash' : 'sleep');
    });
  }

  private cat(p: THREE.Vector3, fur: number, fur2: number, start: 'sleep' | 'wash'): void {
    const g = catRig(fur, fur2);
    g.scale.setScalar(1.35);
    this.place(g, p.x, p.z);
    g.rotation.y = this.rng() * TAU;
    this.block(p.x - 0.3, p.x + 0.3, p.z - 0.3, p.z + 0.3, 0.4);
    const body = nodeOf(g, 'body');
    const head = nodeOf(g, 'head');
    const tail = nodeOf(g, 'tail');
    const paw = nodeOf(g, 'paw');
    let mode: 'sleep' | 'wash' | 'stretch' = start;
    let t = this.rng() * 20;
    let st = 0;
    let swap = 20 + this.rng() * 20;
    let meowed = false;
    const b: Beast = {
      kind: 'gato',
      root: g,
      spot: new THREE.Vector3(p.x, 0, p.z),
      state: mode,
      update: (dt, her, paused) => {
        if (paused) return;
        t += dt;
        const d = flat(g.position, her);
        body.rotation.set(0, 0, 0);
        body.scale.set(1, 1, 1);
        head.position.set(0, 0.12, -0.3);
        head.rotation.set(0, 0, 0);
        paw.position.set(0.08, -0.13, -0.27);
        tail.rotation.set(0, 0.9 + Math.sin(t * 0.5) * 0.15, 0);
        if (mode === 'stretch') {
          st += dt / 2;
          const s = ease(st);
          body.scale.z = 1 + 0.3 * s;
          body.rotation.x = -0.28 * s;
          head.rotation.x = 0.35 * s;
          tail.rotation.set(-1.1 * s, 0, 0);
          if (!meowed && st > 0.35) {
            meowed = true;
            meow(0.08);
          }
          if (st >= 1) mode = 'wash';
        } else if (mode === 'sleep') {
          body.scale.y = 1 + Math.sin(t * 1.6) * 0.04;
          head.position.y = 0.03;
          head.rotation.x = -0.25;
          if (d < 3) {
            head.position.y = 0.1;
            head.rotation.x = 0;
            head.rotation.y = lookYaw(g, her.x, her.z, 0.8);
          }
        } else {
          head.rotation.z = Math.sin(t * 3) * 0.25;
          head.rotation.x = -0.3 + Math.sin(t * 6) * 0.1;
          paw.position.y = -0.13 + 0.12 * (0.5 + 0.5 * Math.sin(t * 6));
          paw.position.z = -0.32;
          tail.rotation.y = Math.sin(t * 1.4) * 0.5;
          if (d < 3) {
            head.rotation.set(0, lookYaw(g, her.x, her.z, 0.8), 0);
            paw.position.set(0.08, -0.13, -0.27);
          }
        }
        swap -= dt;
        if (swap <= 0 && mode !== 'stretch') {
          swap = 20 + this.rng() * 25;
          mode = mode === 'sleep' ? 'wash' : 'sleep';
        }
        b.state = mode;
      },
      poke: () => {
        if (mode === 'stretch') return;
        mode = 'stretch';
        st = 0;
        meowed = false;
      },
    };
    this.add(b, 1.2);
  }

  /* ---------------------------------------------------------------- Londres / EUA: squirrels that run up a tree */

  squirrelTree(fur: number, belly: number): void {
    const c = this.find(4);
    if (!c) return void this.failed.push('esquilos');
    this.tree(c.x, c.z, 3.4);
    for (let i = 0; i < 2; i++) this.squirrel(c, fur, belly, i);
  }

  private squirrel(trunk: THREE.Vector3, fur: number, belly: number, i: number): void {
    const g = squirrelRig(fur, belly);
    g.scale.setScalar(2);
    g.rotation.order = 'YXZ';
    const ground = this.gy(trunk.x, trunk.z);
    const a0 = i * Math.PI + 0.6;
    this.place(g, trunk.x + Math.cos(a0) * 2, trunk.z + Math.sin(a0) * 2);
    const body = nodeOf(g, 'body');
    const tail = nodeOf(g, 'tail');
    type Mode = 'ground' | 'run' | 'climb' | 'up' | 'down';
    let mode: Mode = 'ground';
    let t = this.rng() * 5;
    let hop = 0;
    let hopFrom = new THREE.Vector3();
    let hopTo = new THREE.Vector3();
    let nextHop = 1;
    let side = a0; // which side of the trunk it climbs
    let calm = 0;
    let flick = 0;
    const TOP = 2.4 + i * 0.4;
    const spot = new THREE.Vector3();
    const b: Beast = {
      kind: 'esquilo',
      root: g,
      spot,
      state: mode,
      update: (dt, her, paused) => {
        if (paused) return;
        t += dt;
        const d = flat(trunk, her);
        const tx = trunk.x + Math.cos(side) * 0.3;
        const tz = trunk.z + Math.sin(side) * 0.3;
        if ((mode === 'ground' || mode === 'down') && flat(g.position, her) < NOTICE) {
          mode = 'run';
          side = Math.atan2(trunk.z - her.z, trunk.x - her.x); // climb on the far side from her
        }
        if (mode === 'ground') {
          g.rotation.x = 0;
          nextHop -= dt;
          if (nextHop <= 0 && hop === 0) {
            nextHop = 0.8 + this.rng() * 1.8;
            const a = this.rng() * TAU;
            const r = 1.2 + this.rng() * 2.4;
            hopFrom = g.position.clone();
            hopTo = new THREE.Vector3(trunk.x + Math.cos(a) * r, ground, trunk.z + Math.sin(a) * r);
            if (!isFree(hopTo.x, hopTo.z, 0.2, this.obstacles) || onRoad(hopTo.x, hopTo.z, 0.5)) hopTo.copy(hopFrom);
            hop = 0.001;
          }
          if (hop > 0) {
            hop = Math.min(1, hop + dt * 1.4);
            g.position.lerpVectors(hopFrom, hopTo, hop);
            g.position.y = ground + Math.abs(Math.sin(hop * Math.PI * 3)) * 0.12;
            turnTo(g, hopTo.x - hopFrom.x, hopTo.z - hopFrom.z, 0.4);
            if (hop >= 1) hop = 0;
          }
        } else if (mode === 'run') {
          const dx = tx - g.position.x;
          const dz = tz - g.position.z;
          const dist = Math.hypot(dx, dz);
          const s = Math.min(dist, 3.6 * dt);
          if (dist > 0.05) {
            g.position.x += (dx / dist) * s;
            g.position.z += (dz / dist) * s;
            turnTo(g, dx, dz, 0.6);
          }
          g.position.y = ground + Math.abs(Math.sin(t * 14)) * 0.08;
          if (dist < 0.08) {
            mode = 'climb';
            SOUND.chitter();
          }
        } else if (mode === 'climb' || mode === 'down') {
          // face the trunk, belly against it, head up (climb) / down (down)
          g.position.x = tx;
          g.position.z = tz;
          g.rotation.y = Math.atan2(-Math.cos(side), -Math.sin(side)) + Math.PI;
          g.rotation.x = mode === 'climb' ? Math.PI / 2 : -Math.PI / 2;
          g.position.y += (mode === 'climb' ? 1 : -1) * 1.8 * dt;
          if (mode === 'climb' && g.position.y >= ground + TOP) {
            g.position.y = ground + TOP;
            mode = 'up';
            calm = 0;
          }
          if (mode === 'down' && g.position.y <= ground) {
            g.position.y = ground;
            g.rotation.x = 0;
            // step away from the trunk again
            g.position.x = trunk.x + Math.cos(side) * 0.9;
            g.position.z = trunk.z + Math.sin(side) * 0.9;
            mode = 'ground';
          }
        } else if (mode === 'up') {
          g.rotation.x = Math.PI / 2;
          calm = d > NOTICE + 3 ? calm + dt : 0;
          if (calm > 3) mode = 'down';
        }
        flick = Math.max(0, flick - dt);
        tail.rotation.x = Math.sin(t * (flick > 0 ? 20 : 3)) * (flick > 0 ? 0.5 : 0.12);
        body.rotation.y = 0;
        spot.set(g.position.x, 0, g.position.z);
        b.state = mode;
      },
      poke: () => {
        SOUND.chitter();
        flick = 1.2;
      },
    };
    this.add(b, 1.2);
  }

  /* ---------------------------------------------------------------- ducks / carp in a pond */

  duckPond(): void {
    const c = this.find(4.2);
    if (!c) return void this.failed.push('patos');
    const R = 3;
    const pond = this.pond(c, R);
    const looks: [number, number][] = [[0x8a6a4a, 0x2f9e44], [0xa98d6a, 0xa98d6a], [0xffffff, 0xffffff]];
    looks.forEach(([bd, hd], i) => {
      const g = duckRig(bd, hd);
      g.scale.setScalar(1.4);
      pond.group.add(g);
      const head = nodeOf(g, 'head');
      let ang = (i / looks.length) * TAU;
      const rad = 1.1 + i * 0.5;
      let t = this.rng() * 5;
      let excited = 0;
      let quackT = -1;
      const want = new THREE.Vector3();
      const spot = new THREE.Vector3(c.x, 0, c.z);
      let her: THREE.Vector3 | null = null;
      const b: Beast = {
        kind: 'pato',
        root: g,
        spot,
        state: 'swim',
        update: (dt, h, paused) => {
          if (paused) return;
          her = h;
          t += dt;
          excited = Math.max(0, excited - dt);
          if (excited > 0) {
            // paddle to her side of the pond
            const a = Math.atan2(h.z - c.z, h.x - c.x) + (i - 1) * 0.35;
            want.set(Math.cos(a) * (R - 0.7), 0, Math.sin(a) * (R - 0.7));
          } else {
            ang += dt * (0.18 + i * 0.05) * (i % 2 ? -1 : 1);
            want.set(Math.cos(ang) * rad, 0, Math.sin(ang) * rad);
          }
          const dx = want.x - g.position.x;
          const dz = want.z - g.position.z;
          const dist = Math.hypot(dx, dz);
          const sp = (excited > 0 ? 0.9 : 0.4) * dt;
          if (dist > 0.05) {
            g.position.x += (dx / dist) * Math.min(sp, dist);
            g.position.z += (dz / dist) * Math.min(sp, dist);
            turnTo(g, dx, dz, dt * 3);
          } else if (her) turnTo(g, h.x - c.x - g.position.x, h.z - c.z - g.position.z, dt * 3);
          g.position.y = pond.water - 0.1 + Math.sin(t * 2 + i) * 0.015;
          head.rotation.x = quackT >= 0 ? Math.sin(quackT * 20) * 0.3 : Math.sin(t * 1.2 + i) * 0.1;
          if (quackT >= 0) {
            quackT += dt;
            if (quackT > 0.6) quackT = -1;
          }
          if (Math.random() < dt * 0.15) pond.ripples.at(g.position.x, pond.water, g.position.z);
          b.state = excited > 0 ? 'come' : 'swim';
        },
        poke: () => {
          excited = 6;
          quackT = 0;
          setTimeout(SOUND.quack, i * 220);
          pond.ripples.at(g.position.x, pond.water, g.position.z);
        },
      };
      g.position.set(Math.cos(ang) * rad, pond.water - 0.1, Math.sin(ang) * rad);
      this.beasts.push(b);
    });
    const ducks = this.beasts.filter((b) => b.kind === 'pato' && b.root.parent === pond.group);
    this.touch(pond.group, new THREE.Vector3(c.x, 0, c.z), R + 1.2, () => ducks.forEach((d) => d.poke()));
  }

  carpPond(): void {
    const c = this.find(3.6);
    if (!c) return void this.failed.push('carpas');
    const R = 2.5;
    const pond = this.pond(c, R);
    const looks: [number, number][] = [[0xff7a1a, 0xffffff], [0xffffff, 0xe03131], [0xffd43b, 0xff922b], [0xff7a1a, 0x1a1a1a], [0xffffff, 0xff7a1a]];
    const carp: Beast[] = [];
    looks.forEach(([c1, c2], i) => {
      const g = carpRig(c1, c2);
      g.scale.setScalar(1.7);
      pond.group.add(g);
      const tail = nodeOf(g, 'tail');
      let ang = (i / looks.length) * TAU;
      const rad = 0.8 + (i % 3) * 0.45;
      const dir = i % 2 ? 1 : -1;
      let t = this.rng() * 5;
      let hungry = 0;
      let plopIn = 0;
      const want = new THREE.Vector3();
      const b: Beast = {
        kind: 'carpa',
        root: g,
        spot: new THREE.Vector3(c.x, 0, c.z),
        state: 'swim',
        update: (dt, her, paused) => {
          if (paused) return;
          t += dt;
          hungry = Math.max(0, hungry - dt);
          if (hungry > 0) {
            const a = Math.atan2(her.z - c.z, her.x - c.x) + Math.sin(i * 2.1) * 0.5;
            want.set(Math.cos(a) * (R - 0.6), 0, Math.sin(a) * (R - 0.6));
          } else {
            ang += dt * (0.35 + i * 0.06) * dir;
            want.set(Math.cos(ang) * rad, 0, Math.sin(ang) * rad);
          }
          const dx = want.x - g.position.x;
          const dz = want.z - g.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.03) {
            const s = Math.min(dist, (hungry > 0 ? 1.2 : 0.55) * dt);
            g.position.x += (dx / dist) * s;
            g.position.z += (dz / dist) * s;
            turnTo(g, dx, dz, dt * 4);
          }
          g.position.y = hungry > 0 && dist < 0.3 ? pond.water - 0.06 : pond.water - 0.16;
          tail.rotation.y = Math.sin(t * (hungry > 0 ? 14 : 7)) * 0.4;
          if (hungry > 0 && dist < 0.3) {
            plopIn -= dt;
            if (plopIn <= 0) {
              plopIn = 0.6 + Math.random() * 0.8;
              SOUND.plop();
              pond.ripples.at(g.position.x, pond.water, g.position.z);
            }
          }
          b.state = hungry > 0 ? 'come' : 'swim';
        },
        poke: () => {
          hungry = 5;
          plopIn = 0.3 + i * 0.15;
        },
      };
      g.position.set(Math.cos(ang) * rad, pond.water - 0.16, Math.sin(ang) * rad);
      this.beasts.push(b);
      carp.push(b);
    });
    this.touch(pond.group, new THREE.Vector3(c.x, 0, c.z), R + 1.2, () => carp.forEach((b) => b.poke()));
  }

  /* ---------------------------------------------------------------- Varsóvia / Vilnius: storks on a nest pole */

  storkNest(): void {
    const c = this.find(1.5);
    if (!c) return void this.failed.push('cegonhas');
    const pole = rig('nestpole', (r) => {
      r.p('root', 'cyl', 0x8a8580, [0.2, 5, 0.2], [0, 2.5, 0]);
      r.p('root', 'box', 0x6b6560, [1.2, 0.08, 1.2], [0, 5.0, 0]);
      r.p('root', 'cyl', 0x8b6a43, [1.5, 0.32, 1.5], [0, 5.18, 0]);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        r.p('root', 'box', i % 2 ? 0x6e5232 : 0xa07c50, [0.9, 0.06, 0.06], [Math.cos(a) * 0.6, 5.3, Math.sin(a) * 0.6], [0, a + 0.5, 0.2]);
      }
    });
    this.place(pole, c.x, c.z);
    this.block(c.x - 0.2, c.x + 0.2, c.z - 0.2, c.z + 0.2);
    const storks: { g: THREE.Group; head: THREE.Object3D; jaw: THREE.Object3D; body: THREE.Object3D }[] = [];
    for (let i = 0; i < 2; i++) {
      const g = storkRig();
      g.scale.setScalar(1.3);
      this.place(g, c.x + (i ? 0.28 : -0.22), c.z + (i ? 0.2 : -0.1), 5.3 - (i ? 0.55 : 0));
      g.rotation.y = this.rng() * TAU;
      storks.push({ g, head: nodeOf(g, 'head'), jaw: nodeOf(g, 'jaw'), body: nodeOf(g, 'body') });
    }
    let clack = -1;
    let armed = true;
    let t = 0;
    const b: Beast = {
      kind: 'cegonha',
      root: storks[0].g,
      spot: new THREE.Vector3(c.x, 0, c.z),
      state: 'idle',
      update: (dt, her, paused) => {
        if (paused) return;
        t += dt;
        const d = flat(storks[0].g.position, her);
        if (armed && d < 7) {
          armed = false;
          b.poke();
        }
        if (d > 12) armed = true;
        if (clack >= 0) clack += dt;
        storks.forEach((s, i) => {
          const k = clack >= 0 ? ease(Math.min(1, (clack - i * 0.25) / 2.2)) : 0;
          s.head.rotation.x = 1.3 * k + (k === 0 ? Math.sin(t * 0.5 + i) * 0.1 : 0);
          s.head.rotation.y = k === 0 ? Math.sin(t * 0.4 + i * 2) * 0.6 : 0;
          s.jaw.rotation.x = k > 0.2 ? -0.35 * Math.abs(Math.sin(t * 26)) : 0;
          s.body.rotation.x = -0.15 * k;
        });
        if (clack > 2.8) clack = -1;
        b.state = clack >= 0 ? 'clac-clac' : 'idle';
      },
      poke: () => {
        if (clack >= 0) return;
        clack = 0;
        SOUND.clack();
        setTimeout(SOUND.clack, 300);
      },
    };
    this.add(b, 0);
    this.touch(pole, new THREE.Vector3(c.x, 0, c.z), 1.4, () => b.poke());
  }

  /* ---------------------------------------------------------------- Moscovo: crows hopping on the square */

  crows(): void {
    const a = this.opts.anchor;
    const c = (a && this.find(3, { near: a, minD: 14, maxD: 32 })) || this.find(3);
    if (!c) return void this.failed.push('corvos');
    const look = { body: 0x1f2026, belly: 0x2a2c33, wing: 0x16171c, head: 0x1f2026, beak: 0x2c2e34 };
    for (let i = 0; i < 5; i++) {
      const a2 = (i / 5) * TAU + this.rng();
      const r = 0.6 + this.rng() * 1.8;
      const x = c.x + Math.cos(a2) * r;
      const z = c.z + Math.sin(a2) * r;
      this.percher('corvo', birdRig('corvo', look), new THREE.Vector3(x, 0, z), { size: 1.25, cry: SOUND.caw, scare: 3, flyR: 7, flyH: 5, ground: true, touchR: 1.1 });
    }
  }

  /* ---------------------------------------------------------------- Pequim: songbird in a cage hanging from a tree + a cat */

  cageTree(): void {
    const c = this.find(3.5);
    if (!c) return void this.failed.push('gaiola');
    const h = 3;
    const tr = this.tree(c.x, c.z, h, true);
    const hang = new THREE.Group();
    hang.position.set(1.45, h * 0.68, 0);
    tr.add(hang);
    const cage = rig('cage', (r) => {
      r.p('root', 'cyl', 0xddd6c8, [0.012, 0.5, 0.012], [0, -0.25, 0]);
      r.p('root', 'cone', 0xc92a2a, [0.56, 0.28, 0.56], [0, -0.62, 0]);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU;
        r.p('root', 'cyl', 0xd4a017, [0.014, 0.6, 0.014], [Math.cos(a) * 0.25, -1.05, Math.sin(a) * 0.25]);
      }
      r.p('root', 'cyl', 0xc92a2a, [0.56, 0.05, 0.56], [0, -1.36, 0]);
      r.p('root', 'cyl', 0x8b5a2b, [0.02, 0.4, 0.02], [0, -1.12, 0], [0, 0, Math.PI / 2]);
    }, false);
    hang.add(cage);
    const bird = birdRig('canario', { body: 0xffd43b, belly: 0xfff3a0, wing: 0xf2b705, head: 0xffd43b, beak: 0xff922b });
    bird.scale.setScalar(0.65);
    bird.position.set(0, -1.12, 0);
    hang.add(bird);
    const wings = [nodeOf(bird, 'wingL'), nodeOf(bird, 'wingR')];
    const head = nodeOf(bird, 'head');
    let sing = -1;
    let t = 0;
    let tweetIn = 8;
    const ground = new THREE.Vector3();
    tr.updateMatrixWorld(true);
    hang.getWorldPosition(ground);
    ground.y = 0;
    const b: Beast = {
      kind: 'pássaro-gaiola',
      root: bird,
      spot: ground,
      state: 'idle',
      update: (dt, her, paused) => {
        if (paused) return;
        t += dt;
        if (flat(ground, her) < 10) {
          tweetIn -= dt;
          if (tweetIn <= 0 && sing < 0) {
            tweetIn = 10 + Math.random() * 8;
            SOUND.tweet();
          }
        }
        let flap = 0;
        if (sing >= 0) {
          sing += dt;
          head.rotation.x = 0.5 + Math.sin(sing * 18) * 0.15;
          bird.position.y = -1.12 + Math.abs(Math.sin(sing * 5)) * 0.08;
          flap = Math.sin(sing * 30) * 0.6;
          if (sing > 1.4) sing = -1;
        } else {
          head.rotation.x = 0;
          head.rotation.y = Math.sin(t * 1.3) * 0.8;
          bird.position.y = -1.12;
        }
        wings[0].rotation.set(0, flap ? 0 : 1.45, flap);
        wings[1].rotation.set(0, flap ? 0 : -1.45, -flap);
        hang.rotation.z = Math.sin(t * 1.2) * (sing >= 0 ? 0.08 : 0.02);
        b.state = sing >= 0 ? 'canta' : 'idle';
      },
      poke: () => {
        if (sing >= 0) return;
        sing = 0;
        SOUND.song();
      },
    };
    this.add(b, 1.6);
    this.touch(tr, new THREE.Vector3(c.x, 0, c.z), 1.3, () => b.poke());
    // a cat dozing near the tree
    const a = this.rng() * TAU;
    const px = c.x + Math.cos(a) * 2.2;
    const pz = c.z + Math.sin(a) * 2.2;
    if (isFree(px, pz, 0.5, this.obstacles) && !onRoad(px, pz, 1)) this.cat(new THREE.Vector3(px, 0, pz), 0xe8a25a, 0xfff4e0, 'sleep');
    else {
      const p = this.find(0.6);
      if (p) this.cat(p, 0xe8a25a, 0xfff4e0, 'sleep');
    }
  }

  /* ---------------------------------------------------------------- Tóquio: deer that bow */

  deerPark(): void {
    const c = this.find(4.5);
    if (!c) return void this.failed.push('veados');
    for (let i = 0; i < 3; i++) {
      const g = hoofRig('deer', 0xb7814a, 0, '');
      g.scale.setScalar(1.05 - i * 0.12);
      const a = (i / 3) * TAU;
      this.place(g, c.x + Math.cos(a) * 2, c.z + Math.sin(a) * 2);
      g.rotation.y = this.rng() * TAU;
      const body = nodeOf(g, 'body');
      const neck = nodeOf(g, 'neck');
      const ears = [nodeOf(g, 'earL'), nodeOf(g, 'earR')];
      const legs = [0, 1, 2, 3].map((k) => nodeOf(g, `leg${k}`));
      let target: THREE.Vector3 | null = null;
      let wait = 1 + this.rng() * 3;
      let bow = -1;
      let armed = true;
      let t = this.rng() * 9;
      let step = 0;
      const spot = new THREE.Vector3();
      const b: Beast = {
        kind: 'veado',
        root: g,
        spot,
        state: 'graze',
        update: (dt, her, paused) => {
          if (paused) return;
          t += dt;
          const d = flat(g.position, her);
          if (armed && d < 4.5) {
            armed = false;
            b.poke();
          }
          if (d > 8) armed = true;
          let walking = false;
          if (bow >= 0) {
            bow += dt / 2.2;
            turnTo(g, her.x - g.position.x, her.z - g.position.z, dt * 5);
            if (bow >= 1) bow = -1;
          } else if (d < NOTICE) {
            turnTo(g, her.x - g.position.x, her.z - g.position.z, dt * 3);
          } else if (wait > 0) wait -= dt;
          else {
            if (!target) {
              const a2 = this.rng() * TAU;
              const r = this.rng() * 4;
              const tx = c.x + Math.cos(a2) * r;
              const tz = c.z + Math.sin(a2) * r;
              target = isFree(tx, tz, 0.6, this.obstacles) && !onRoad(tx, tz, 1) ? new THREE.Vector3(tx, 0, tz) : null;
              if (!target) wait = 1;
            }
            if (target) {
              const dx = target.x - g.position.x;
              const dz = target.z - g.position.z;
              const dist = Math.hypot(dx, dz);
              if (dist < 0.2) {
                target = null;
                wait = 3 + this.rng() * 5;
              } else {
                const s = Math.min(dist, 0.55 * dt);
                g.position.x += (dx / dist) * s;
                g.position.z += (dz / dist) * s;
                turnTo(g, dx, dz, dt * 3);
                walking = true;
              }
            }
          }
          step = walking ? step + dt * 6 : step;
          const sw = walking ? Math.sin(step) * 0.35 : 0;
          legs[0].rotation.x = sw;
          legs[3].rotation.x = sw;
          legs[1].rotation.x = -sw;
          legs[2].rotation.x = -sw;
          const k = bow >= 0 ? ease(bow) : 0;
          const grazing = bow < 0 && !walking && d >= NOTICE;
          body.rotation.x = -0.28 * k;
          neck.rotation.x = bow >= 0 ? -0.7 * k : grazing ? -1.0 : 0;
          for (const [j, e] of ears.entries()) e.rotation.x = Math.sin(t * 2 + j) > 0.95 ? 0.4 : 0;
          g.position.y = this.gy(g.position.x, g.position.z);
          spot.set(g.position.x, 0, g.position.z);
          b.state = bow >= 0 ? 'vénia' : walking ? 'walk' : grazing ? 'graze' : 'look';
        },
        poke: () => {
          if (bow >= 0) return;
          bow = 0;
          target = null;
          wait = 2;
          setTimeout(SOUND.deer, 300 + i * 200);
        },
      };
      this.add(b, 1.7, 1.0);
    }
  }

  /* ---------------------------------------------------------------- Rio: marmosets jumping between branches + parrots */

  saguiTrees(): void {
    const c = this.find(4.5, { zMin: 88, zMax: 104 }) ?? this.find(4.5);
    if (!c) return void this.failed.push('saguis');
    const h = 3.2;
    const trees = [new THREE.Vector3(c.x - 1.9, 0, c.z), new THREE.Vector3(c.x + 1.9, 0, c.z)];
    const objs = trees.map((p, i) => {
      const t = this.tree(p.x, p.z, h, true);
      t.rotation.y = i ? Math.PI : 0;
      return t;
    });
    // branch tips (world): end of the long branch, middle of the short one, top of the foliage
    const tips: THREE.Vector3[] = [];
    objs.forEach((_o, i) => {
      const s = i ? -1 : 1;
      const base = trees[i];
      const gy = this.gy(base.x, base.z);
      tips.push(new THREE.Vector3(base.x + s * 1.5, gy + h * 0.68 + 0.07, base.z));
      tips.push(new THREE.Vector3(base.x + s * 0.7, gy + h * 0.68 + 0.07, base.z));
      tips.push(new THREE.Vector3(base.x, gy + h * 0.5 + 0.07, base.z - s * 1.2));
    });
    const taken = new Set<number>();
    const saguis: Beast[] = [];
    for (let i = 0; i < 3; i++) {
      const g = saguiRig();
      g.scale.setScalar(1.6);
      let at = i * 2;
      taken.add(at);
      g.position.copy(tips[at]);
      this.group.add(g);
      const head = nodeOf(g, 'head');
      const tail = nodeOf(g, 'tail');
      let jump = -1;
      let from = new THREE.Vector3();
      let to = new THREE.Vector3();
      let next = 2 + this.rng() * 4;
      let t = this.rng() * 5;
      const spot = new THREE.Vector3();
      const go = (): void => {
        if (jump >= 0) return;
        const free = tips.map((_, k) => k).filter((k) => !taken.has(k));
        if (!free.length) return;
        const k = free[Math.floor(this.rng() * free.length)];
        taken.delete(at);
        taken.add(k);
        from = g.position.clone();
        to = tips[k].clone();
        at = k;
        jump = 0;
      };
      const b: Beast = {
        kind: 'sagui',
        root: g,
        spot,
        state: 'sit',
        update: (dt, her, paused) => {
          if (paused) return;
          t += dt;
          next -= dt;
          if (next <= 0) {
            next = 2.5 + this.rng() * 4;
            go();
          }
          if (jump >= 0) {
            jump = Math.min(1, jump + dt / 0.7);
            g.position.lerpVectors(from, to, jump);
            g.position.y += Math.sin(jump * Math.PI) * 0.9;
            turnTo(g, to.x - from.x, to.z - from.z, 0.5);
            if (jump >= 1) jump = -1;
          } else g.position.y = tips[at].y + Math.abs(Math.sin(t * 4)) * 0.02;
          head.rotation.y = flat(g.position, her) < 8 ? lookYaw(g, her.x, her.z, 1.1) : Math.sin(t * 1.7) * 0.7;
          tail.rotation.x = Math.sin(t * 1.3 + i) * 0.25;
          spot.set(g.position.x, 0, g.position.z);
          b.state = jump >= 0 ? 'salta' : 'sit';
        },
        poke: () => {
          next = 0;
          setTimeout(SOUND.squeak, i * 150);
        },
      };
      this.beasts.push(b);
      saguis.push(b);
    }
    // parrots on the other tips (they flutter and squawk, they don't fly off)
    const free = tips.map((_, k) => k).filter((k) => !taken.has(k));
    const parrots: Beast[] = [];
    [{ body: 0xe03131, belly: 0xff6b6b, wing: 0x1c7ed6, head: 0xe03131, beak: 0xf1f3f5 }, { body: 0x2f9e44, belly: 0x8ce99a, wing: 0x1971c2, head: 0xffd43b, beak: 0x343a40 }].forEach((look, i) => {
      const k = free.splice(free.length - 1, 1)[0];
      taken.add(k);
      const p = tips[k];
      parrots.push(this.percher('papagaio', birdRig(`papagaio${i}`, { ...look, bigBeak: true }), p.clone(), { size: 1.5, cry: SOUND.squawk, scare: 0, flyR: 0, flyH: 0, touchR: 0 }));
    });
    objs.forEach((o, i) =>
      this.touch(o, trees[i], 1.4, () => {
        saguis.forEach((s) => s.poke());
        parrots.forEach((p, j) => setTimeout(() => p.poke(), j * 300));
      }),
    );
  }

  /* ---------------------------------------------------------------- México: donkey with a straw hat */

  donkey(): void {
    const c = this.find(2.5);
    if (!c) return void this.failed.push('burro');
    const post = rig('hitch', (r) => {
      for (const s of [-1, 1]) r.p('root', 'box', 0x7a5232, [0.14, 1.1, 0.14], [s * 0.9, 0.55, -1.0]);
      r.p('root', 'box', 0x8b5e34, [2.0, 0.1, 0.1], [0, 1.0, -1.0]);
      r.p('root', 'box', 0x6c757d, [1.0, 0.35, 0.45], [1.4, 0.18, -0.3]);
      r.p('root', 'box', 0x4dabf7, [0.85, 0.04, 0.32], [1.4, 0.34, -0.3]);
    });
    this.place(post, c.x, c.z);
    post.rotation.y = 0;
    this.block(c.x - 1.0, c.x + 1.0, c.z - 1.1, c.z - 0.9, 1.1);
    this.block(c.x + 0.9, c.x + 1.9, c.z - 0.55, c.z - 0.05, 0.4);
    const g = hoofRig('donkey', 0x9a948c, 0);
    this.place(g, c.x - 0.1, c.z + 0.2);
    g.rotation.y = Math.PI / 2; // side-on to the rail
    this.block(c.x - 0.75, c.x + 0.55, c.z - 0.15, c.z + 0.55, 1.2);
    const n = { head: nodeOf(g, 'head'), neck: nodeOf(g, 'neck'), earL: nodeOf(g, 'earL'), earR: nodeOf(g, 'earR'), tail: nodeOf(g, 'tail'), body: nodeOf(g, 'body') };
    let bray = -1;
    let t = 0;
    const b: Beast = {
      kind: 'burro',
      root: g,
      spot: new THREE.Vector3(c.x - 0.1, 0, c.z + 0.2),
      state: 'idle',
      update: (dt, her, paused) => {
        if (paused) return;
        t += dt;
        const d = flat(g.position, her);
        n.tail.rotation.z = Math.sin(t * 2.2) * 0.3;
        if (bray >= 0) {
          bray += dt / 1.8;
          const k = ease(bray);
          n.neck.rotation.x = 0.4 * k;
          n.head.rotation.x = 0.35 * k;
          n.earL.rotation.z = Math.sin(bray * 30) * 0.5;
          n.earR.rotation.z = -Math.sin(bray * 30) * 0.5;
          n.body.position.y = n.body.userData.y0 + Math.abs(Math.sin(bray * 12)) * 0.03 * k;
          if (bray >= 1) bray = -1;
        } else {
          n.neck.rotation.x = d < NOTICE ? 0 : -0.25;
          n.neck.rotation.y = d < NOTICE ? lookYaw(g, her.x, her.z, 0.7) : Math.sin(t * 0.3) * 0.2;
          const flick = Math.sin(t * 1.7) > 0.96 ? 0.4 : 0;
          n.earL.rotation.z = flick;
          n.earR.rotation.z = -flick * 0.5;
        }
        b.state = bray >= 0 ? 'zurra' : 'idle';
      },
      poke: () => {
        if (bray >= 0) return;
        bray = 0;
        SOUND.bray();
      },
    };
    n.body.userData.y0 = n.body.position.y;
    this.add(b, 1.9);
  }

  /* ---------------------------------------------------------------- Reiquiavique: Icelandic horses in a paddock */

  paddock(): void {
    const HW = 6;
    const HD = 4.5;
    const c = this.find(Math.hypot(HW, HD) + 0.5);
    if (!c) return void this.failed.push('cavalos');
    const fence = rig(`paddock:${HW}:${HD}`, (r) => {
      r.p('root', 'box', 0x86c26a, [HW * 2, 0.03, HD * 2], [0, 0.015, 0]);
      const post = (x: number, z: number) => r.p('root', 'box', 0x7a5232, [0.14, 1.1, 0.14], [x, 0.55, z]);
      for (let x = -HW; x <= HW + 0.01; x += 2) {
        post(x, -HD);
        post(x, HD);
      }
      for (let z = -HD + 1.5; z < HD; z += 1.5) {
        post(-HW, z);
        post(HW, z);
      }
      for (const y of [0.45, 0.9]) {
        for (const s of [-1, 1]) {
          r.p('root', 'box', 0xf1e4d0, [HW * 2, 0.08, 0.06], [0, y, s * HD]);
          r.p('root', 'box', 0xf1e4d0, [0.06, 0.08, HD * 2], [s * HW, y, 0]);
        }
      }
    });
    this.place(fence, c.x, c.z);
    for (const s of [-1, 1]) {
      this.block(c.x - HW - 0.1, c.x + HW + 0.1, c.z + s * HD - 0.1, c.z + s * HD + 0.1, 1.2);
      this.block(c.x + s * HW - 0.1, c.x + s * HW + 0.1, c.z - HD - 0.1, c.z + HD + 0.1, 1.2);
    }
    const coats: [number, number][] = [[0x8b4a22, 0xf1e4d0], [0xf3efe6, 0xc9c2b4], [0x2b2420, 0x2b2420]];
    const horses: { x: number; z: number }[] = [];
    coats.forEach(([coat, mane], i) => {
      const g = hoofRig('horse', coat, mane);
      const p = { x: c.x - 3 + i * 3, z: c.z + (i % 2 ? 1 : -1) };
      this.place(g, p.x, p.z);
      g.rotation.y = this.rng() * TAU;
      horses.push(g.position);
      this.hoofer('cavalo', g, { minX: c.x - HW + 1.1, maxX: c.x + HW - 1.1, minZ: c.z - HD + 1.1, maxZ: c.z + HD - 1.1 }, horses, i);
    });
  }

  /** A horse that grazes and ambles inside `pen` (or stands still if pen is null); comes to the fence to see her. */
  private hoofer(kind: string, g: THREE.Group, pen: Obstacle | null, herd: { x: number; z: number }[], i: number): void {
    const body = nodeOf(g, 'body');
    const neck = nodeOf(g, 'neck');
    const head = nodeOf(g, 'head');
    const tail = nodeOf(g, 'tail');
    const legs = [0, 1, 2, 3].map((k) => nodeOf(g, `leg${k}`));
    let target: THREE.Vector3 | null = null;
    let wait = 1 + this.rng() * 4;
    let neigh = -1;
    let t = this.rng() * 9;
    let step = 0;
    const spot = new THREE.Vector3();
    const clampPen = (x: number, z: number): THREE.Vector3 =>
      pen ? new THREE.Vector3(Math.max(pen.minX, Math.min(pen.maxX, x)), 0, Math.max(pen.minZ, Math.min(pen.maxZ, z))) : new THREE.Vector3(x, 0, z);
    const crowded = (x: number, z: number): boolean => herd.some((h, j) => j !== i && Math.hypot(h.x - x, h.z - z) < 1.9);
    const b: Beast = {
      kind,
      root: g,
      spot,
      state: 'graze',
      update: (dt, her, paused) => {
        if (paused) return;
        t += dt;
        const d = flat(g.position, her);
        let walking = false;
        if (pen && neigh < 0) {
          if (d < NOTICE + 2 && !target) {
            const p = clampPen(her.x, her.z);
            if (!crowded(p.x, p.z) && flat(p, g.position) > 0.6) target = p; // come to the fence to see her
          }
          if (wait > 0 && !target) wait -= dt;
          else {
            if (!target) {
              target = clampPen(pen.minX + this.rng() * (pen.maxX - pen.minX), pen.minZ + this.rng() * (pen.maxZ - pen.minZ));
              if (crowded(target.x, target.z)) target = null;
            }
            if (target) {
              const dx = target.x - g.position.x;
              const dz = target.z - g.position.z;
              const dist = Math.hypot(dx, dz);
              const nx = g.position.x + (dx / Math.max(dist, 1e-6)) * Math.min(dist, 0.7 * dt);
              const nz = g.position.z + (dz / Math.max(dist, 1e-6)) * Math.min(dist, 0.7 * dt);
              if (dist < 0.25 || crowded(nx, nz)) {
                target = null;
                wait = 3 + this.rng() * 6;
              } else {
                g.position.x = nx;
                g.position.z = nz;
                turnTo(g, dx, dz, dt * 2.5);
                walking = true;
              }
            }
          }
        }
        if (!walking && d < NOTICE + 2) turnTo(g, her.x - g.position.x, her.z - g.position.z, dt * 2);
        step = walking ? step + dt * 6 : step;
        const sw = walking ? Math.sin(step) * 0.3 : 0;
        legs[0].rotation.x = sw;
        legs[3].rotation.x = sw;
        legs[1].rotation.x = -sw;
        legs[2].rotation.x = -sw;
        tail.rotation.z = Math.sin(t * 1.8) * 0.25;
        if (neigh >= 0) {
          neigh += dt / 1.6;
          const k = ease(neigh);
          neck.rotation.x = 0.45 * k;
          neck.rotation.z = Math.sin(neigh * 28) * 0.22 * k; // mane shake
          head.rotation.y = Math.sin(neigh * 22) * 0.3 * k;
          legs[0].rotation.x = -0.9 * ease(neigh * 2); // a stamp
          if (neigh >= 1) neigh = -1;
        } else {
          const grazing = !walking && d >= NOTICE + 2;
          neck.rotation.x = grazing ? -0.95 : 0;
          neck.rotation.z = 0;
          head.rotation.y = 0;
        }
        body.rotation.x = 0;
        g.position.y = this.gy(g.position.x, g.position.z);
        spot.set(g.position.x, 0, g.position.z);
        b.state = neigh >= 0 ? 'relincha' : walking ? 'walk' : 'graze';
      },
      poke: () => {
        if (neigh >= 0) return;
        neigh = 0;
        target = null;
        wait = 2;
        SOUND.neigh();
        setTimeout(SOUND.stamp, 500);
      },
    };
    this.add(b, pen ? 2.4 : 2.0);
  }

  /* ---------------------------------------------------------------- Reiquiavique: puffins on rocks */

  puffinRocks(): void {
    const c = this.find(2.4);
    if (!c) return void this.failed.push('papagaios-do-mar');
    const rocks = rig('rocks', (r) => {
      r.p('root', 'ball', 0x868e96, [2.6, 1.0, 2.0], [0, 0.3, 0]);
      r.p('root', 'ball', 0x6c757d, [1.6, 1.3, 1.4], [-0.6, 0.55, -0.2]);
      r.p('root', 'ball', 0x7b838b, [1.3, 0.9, 1.2], [0.8, 0.4, 0.3]);
      r.p('root', 'cyl', 0x5c940d, [0.5, 0.06, 0.5], [0.3, 0.78, 0.0]);
    });
    this.place(rocks, c.x, c.z);
    this.block(c.x - 1.3, c.x + 1.3, c.z - 1.0, c.z + 1.0, 1.1);
    const look = { body: 0x15161a, belly: 0xffffff, wing: 0x1c1d22, head: 0x15161a, beak: 0xff6a1a, bigBeak: true };
    for (const [x, y, z] of [[-0.6, 1.18, -0.2], [0.85, 0.83, 0.3], [0.1, 0.78, 0.55], [-1.05, 0.62, 0.45]] as V3[]) {
      this.percher('papagaio-do-mar', birdRig('puffin', look), new THREE.Vector3(c.x + x, y, c.z + z), { size: 1.25, cry: SOUND.puffin, scare: 2.5, flyR: 6, flyH: 5, touchR: 1.8, pitch: -0.4 });
    }
  }

  /* ---------------------------------------------------------------- Nuuk: sled dogs + a seal on the ice */

  sledDogs(): void {
    const c = this.find(4);
    if (!c) return void this.failed.push('cães de trenó');
    const sled = rig('sled', (r) => {
      r.p('root', 'cyl', 0xffffff, [7.5, 0.04, 5], [0, 0.02, 0]);
      for (const s of [-1, 1]) r.p('root', 'box', 0x5c3d2e, [0.06, 0.06, 2.0], [-2.8 + s * 0.35, 0.05, 0], [0, 0, 0]);
      r.p('root', 'box', 0x9c6b3e, [0.8, 0.08, 1.6], [-2.8, 0.3, 0.1]);
      for (const s of [-1, 1]) r.p('root', 'box', 0x9c6b3e, [0.06, 0.7, 0.06], [-2.8 + s * 0.35, 0.55, 0.85]);
      r.p('root', 'box', 0x9c6b3e, [0.76, 0.06, 0.06], [-2.8, 0.88, 0.85]);
      r.p('root', 'box', 0xc92a2a, [3.6, 0.02, 0.03], [-0.6, 0.05, 0]);
    });
    this.place(sled, c.x, c.z);
    this.block(c.x - 3.3, c.x - 2.3, c.z - 1.0, c.z + 1.0, 0.9);
    const dogs: { g: THREE.Group; head: THREE.Object3D; tail: THREE.Object3D; body: THREE.Object3D; legs: THREE.Object3D[] }[] = [];
    const looks: DogLook[] = [
      { fur: 0x6c757d, fur2: 0xf8f9fa, ear: 0x495057, prick: true, curl: true },
      { fur: 0x343a40, fur2: 0xf1f3f5, ear: 0x212529, prick: true, curl: true },
      { fur: 0xb08968, fur2: 0xfaf3e8, ear: 0x7f5539, prick: true, curl: true },
      { fur: 0xadb5bd, fur2: 0xffffff, ear: 0x868e96, prick: true, curl: true },
    ];
    looks.forEach((look, i) => {
      const g = dogRig(`husky${i}`, look);
      g.scale.setScalar(1.25);
      const x = c.x - 1.4 + (i >> 1) * 1.6;
      const z = c.z + (i % 2 ? 0.55 : -0.55);
      this.place(g, x, z);
      g.rotation.y = -Math.PI / 2; // facing +X (away from the sled), they pull that way
      dogs.push({ g, head: nodeOf(g, 'head'), tail: nodeOf(g, 'tail'), body: nodeOf(g, 'body'), legs: [0, 1, 2, 3].map((k) => nodeOf(g, `leg${k}`)) });
    });
    this.block(c.x - 2.0, c.x + 1.0, c.z - 1.1, c.z + 1.1, 0.7);
    let stand = 0; // 0 lying … 1 standing
    let near = false;
    let calm = 0;
    let howl = -1;
    let t = 0;
    const b: Beast = {
      kind: 'cão-de-trenó',
      root: dogs[0].g,
      spot: new THREE.Vector3(c.x - 0.5, 0, c.z),
      state: 'lying',
      update: (dt, her, paused) => {
        if (paused) return;
        t += dt;
        const d = flat(b.spot, her);
        if (d < NOTICE + 1) {
          if (!near) {
            near = true;
            howl = 0;
            SOUND.howl();
          }
          calm = 0;
        } else {
          calm += dt;
          if (calm > 5) near = false;
        }
        stand = Math.max(0, Math.min(1, stand + (near ? 1.5 : -0.7) * dt));
        if (howl >= 0) {
          howl += dt;
          if (howl > 3.5) howl = -1;
        }
        dogs.forEach((dg, i) => {
          const lie = 1 - stand;
          dg.body.position.y = 0.42 - 0.24 * lie;
          dg.legs[0].rotation.x = 1.4 * lie;
          dg.legs[2].rotation.x = 1.4 * lie;
          dg.legs[1].rotation.x = -1.4 * lie;
          dg.legs[3].rotation.x = -1.4 * lie;
          const hk = howl >= 0 ? ease((howl - i * 0.3) / 2.4) : 0;
          dg.head.rotation.x = 0.9 * hk - 0.15 * lie;
          dg.head.rotation.y = hk === 0 && near ? lookYaw(dg.g, her.x, her.z, 0.7) : 0;
          dg.tail.rotation.y = near ? Math.sin(t * 16 + i) * 0.5 : Math.sin(t * 2 + i) * 0.1;
          dg.g.position.y = near ? Math.abs(Math.sin(t * 8 + i * 1.3)) * 0.02 * stand : 0;
        });
        b.state = howl >= 0 ? 'uiva' : stand > 0.5 ? 'de pé' : 'deitados';
      },
      poke: () => {
        near = true;
        calm = 0;
        if (howl >= 0) return;
        howl = 0;
        dogs.forEach((_, i) => SOUND.howl(i * 0.3));
      },
    };
    this.add(b, 3.2);
  }

  sealHole(): void {
    const c = this.find(3);
    if (!c) return void this.failed.push('foca');
    const R = 2.4;
    const ice = rig(`icehole:${R}`, (r) => {
      r.p('root', 'cyl', 0x1c4f7a, [R * 2, 0.03, R * 2], [0, 0.02, 0]);
      r.p('root', 'cyl', 0xe7f5ff, [R * 2 + 0.6, 0.02, R * 2 + 0.6], [0, 0.01, 0]);
      r.p('root', 'cyl', 0xf8fbff, [2.4, 0.22, 1.9], [0.2, 0.11, 0]);
    });
    this.place(ice, c.x, c.z);
    const water = new THREE.Mesh(new THREE.CircleGeometry(R, 24).rotateX(-Math.PI / 2), WATER);
    water.position.set(c.x, this.gy(c.x, c.z) + 0.05, c.z);
    this.group.add(water);
    this.block(c.x - R, c.x + R, c.z - R, c.z + R, 0.4);
    const g = sealRig();
    g.scale.setScalar(1.1);
    this.place(g, c.x + 0.2, c.z, 0.22);
    g.rotation.y = this.rng() * TAU;
    const body = nodeOf(g, 'body');
    const head = nodeOf(g, 'head');
    const fins = [nodeOf(g, 'finL'), nodeOf(g, 'finR')];
    let clap = -1;
    let armed = true;
    let lastClap = 0;
    let t = 0;
    const b: Beast = {
      kind: 'foca',
      root: g,
      spot: new THREE.Vector3(c.x, 0, c.z),
      state: 'idle',
      update: (dt, her, paused) => {
        if (paused) return;
        t += dt;
        const d = flat(g.position, her);
        if (armed && d < 4.5) {
          armed = false;
          b.poke();
        }
        if (d > 8) armed = true;
        if (d < NOTICE + 2) turnTo(g, her.x - g.position.x, her.z - g.position.z, dt * 1.5);
        if (clap >= 0) {
          clap += dt / 2.4;
          const k = ease(clap);
          body.rotation.x = 0.45 * k;
          head.rotation.x = -0.3 * k;
          const sw = Math.abs(Math.sin(clap * 28));
          fins[0].rotation.set(0, -0.9 * sw * k, 0.5 * k);
          fins[1].rotation.set(0, 0.9 * sw * k, -0.5 * k);
          const n = Math.floor(clap * 28 / Math.PI);
          if (n !== lastClap && k > 0.3) {
            lastClap = n;
            SOUND.clap();
          }
          if (clap >= 1) clap = -1;
        } else {
          body.rotation.x = 0;
          head.rotation.set(Math.sin(t * 0.8) * 0.1, Math.sin(t * 0.5) * 0.4, 0);
          fins[0].rotation.set(0, 0, Math.sin(t * 1.1) * 0.1);
          fins[1].rotation.set(0, 0, -Math.sin(t * 1.1) * 0.1);
        }
        b.state = clap >= 0 ? 'palmas' : 'idle';
      },
      poke: () => {
        if (clap >= 0) return;
        clap = 0;
        lastClap = 0;
        SOUND.arf();
      },
    };
    this.add(b, R + 1.1);
  }

  /* ---------------------------------------------------------------- EUA: a horse tied up beside the rodeo */

  rodeoHorse(): void {
    const ro = this.opts.rodeo;
    let c: THREE.Vector3 | null = null;
    if (ro) {
      const cx = (ro.minX + ro.maxX) / 2;
      const cz = (ro.minZ + ro.maxZ) / 2;
      const half = Math.max(ro.maxX - ro.minX, ro.maxZ - ro.minZ) / 2;
      for (let i = 0; i < 400 && !c; i++) {
        const a = this.rng() * TAU;
        const x = cx + Math.cos(a) * (half + 6 + this.rng() * 6);
        const z = cz + Math.sin(a) * (half + 6 + this.rng() * 6);
        // outside the arena with room, never on the road side (the ticket booth / gate face the road)
        const out = x < ro.minX - 4.5 || x > ro.maxX + 4.5 || z < ro.minZ - 4.5 || z > ro.maxZ + 4.5;
        if (!out || onRoad(x, z, 9) || Math.abs(x) > 120 || Math.abs(z) > 120) continue;
        if (!isFree(x, z, 3.5, this.obstacles) || onRunway(x, z, 3)) continue;
        if (this.world.heightAt && Math.abs(this.gy(x, z)) > 0.05) continue;
        c = new THREE.Vector3(x, 0, z);
      }
    }
    c ??= this.find(2.5);
    if (!c) return void this.failed.push('cavalo-rodeo');
    const post = rig('hitch1', (r) => {
      for (const s of [-1, 1]) r.p('root', 'box', 0x7a5232, [0.14, 1.1, 0.14], [s * 1.0, 0.55, -0.9]);
      r.p('root', 'box', 0x8b5e34, [2.2, 0.1, 0.1], [0, 1.0, -0.9]);
      r.p('root', 'box', 0xe8c25a, [0.9, 0.6, 0.6], [1.7, 0.3, 0.2]); // a hay bale
    });
    this.place(post, c.x, c.z);
    this.block(c.x - 1.1, c.x + 1.1, c.z - 1.0, c.z - 0.8, 1.1);
    this.block(c.x + 1.25, c.x + 2.15, c.z - 0.1, c.z + 0.5, 0.6);
    const g = hoofRig('horse', 0x7f4f24, 0x2b2420, 'usa');
    g.scale.setScalar(1.15);
    this.place(g, c.x, c.z + 0.1);
    g.rotation.y = Math.PI / 2;
    this.block(c.x - 0.75, c.x + 0.75, c.z - 0.25, c.z + 0.45, 1.3);
    this.hoofer('cavalo-rodeo', g, null, [g.position], 0);
  }

  /* ---------------------------------------------------------------- frame loop */

  update(dt: number, her: THREE.Vector3, paused: boolean): void {
    for (const b of this.beasts) b.update(dt, her, paused);
    for (const u of this.extraUpdates) u(dt, her, paused);
  }

  dispose(): void {
    for (const c of this.cleanups) c();
    window.removeEventListener('rainbow-animals-poke', this.onPoke);
    this.group.removeFromParent();
    this.group.traverse((o) => {
      if (o instanceof THREE.Line) o.geometry.dispose();
      if (!(o instanceof THREE.Mesh) || o.material === MAT) return; // template geometry: shared by every city
      if (o.geometry === RIPPLE_GEO) (o.material as THREE.Material).dispose();
      else o.geometry.dispose(); // pond water discs, the owners' bodies
    });
    this.scene.remove(this.group);
  }

  /** For the ?debug bridge: every animal's position and state. */
  debug(): { city: string; count: number; failed: string[]; list: { kind: string; x: number; z: number; y: number; h: number; state: string }[] } {
    const list = this.beasts.map((b) => {
      b.root.getWorldPosition(_v);
      return { kind: b.kind, x: +_v.x.toFixed(1), z: +_v.z.toFixed(1), y: +_v.y.toFixed(2), h: +b.root.rotation.y.toFixed(2), state: b.state };
    });
    return { city: this.city, count: list.length, failed: this.failed, list };
  }
}
