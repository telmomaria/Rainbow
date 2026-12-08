import * as THREE from 'three';
import { tone } from '../audio';
import { giftable, greetSpot, personClick } from './common';
import { registerFolk } from './folk';
import { Puppet, Sparkles, ball, box, clickSpot, cyl, mat } from './kit';
import type { Folk } from './kit';

/**
 * Pintor de rua (Roma only, onlyIn + extra): a painter in a beret at his easel, with finished views of Rome on show
 * around him. He paints by himself: the brush goes to the canvas, dab after dab, and the picture grows (sky first,
 * then the ground, the building, the details). Walking up = he says hello. Tapping the easel / him = he finishes the
 * picture with quick strokes, turns the easel round for her to see, the narrator names it, and he starts a new one.
 */

const W = 256;
const H = 192;
const CELL = 16;
const EASEL = { x: -0.25, z: -1.95, yaw: 0.5 };
const CANVAS_W = 1.0;
const CANVAS_H = 0.75;
const CANVAS_Y = 1.45;

type Draw = (c: CanvasRenderingContext2D) => void;
interface Motif {
  name: string;
  line: string;
  layers: Draw[];
}

/* ------------------------------------------------------------------ the pictures (simple views of Rome) */

const grad = (c: CanvasRenderingContext2D, y0: number, y1: number, stops: string[]): CanvasGradient => {
  const gr = c.createLinearGradient(0, y0, 0, y1);
  stops.forEach((s, i) => gr.addColorStop(i / (stops.length - 1), s));
  return gr;
};
const rect = (c: CanvasRenderingContext2D, col: string | CanvasGradient, x: number, y: number, w: number, h: number): void => {
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
};
const disc = (c: CanvasRenderingContext2D, col: string, x: number, y: number, rx: number, ry = rx): void => {
  c.fillStyle = col;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
};
const poly = (c: CanvasRenderingContext2D, col: string, pts: number[]): void => {
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  c.fill();
};
const arch = (c: CanvasRenderingContext2D, col: string, x: number, y: number, w: number, h: number): void => {
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(x, y + h);
  c.lineTo(x, y + w / 2);
  c.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0);
  c.lineTo(x + w, y + h);
  c.closePath();
  c.fill();
};
const cloud = (c: CanvasRenderingContext2D, x: number, y: number, s: number): void => {
  for (const [dx, dy, r] of [[0, 0, 12], [13, -5, 14], [27, 0, 11], [13, 4, 12]]) disc(c, 'rgba(255,255,255,0.92)', x + dx * s, y + dy * s, r * s, r * s * 0.8);
};
/** Umbrella pine: thin trunk, flat wide crown. */
const pine = (c: CanvasRenderingContext2D, x: number, base: number, h: number, col = '#2b5d34'): void => {
  c.strokeStyle = '#5b3a24';
  c.lineWidth = Math.max(2, h * 0.07);
  c.beginPath();
  c.moveTo(x, base);
  c.lineTo(x + h * 0.08, base - h * 0.85);
  c.stroke();
  disc(c, col, x + h * 0.08, base - h * 0.9, h * 0.42, h * 0.16);
  disc(c, col, x - h * 0.12, base - h * 0.84, h * 0.24, h * 0.11);
};
const cypress = (c: CanvasRenderingContext2D, x: number, base: number, h: number): void => disc(c, '#1f4d2b', x, base - h / 2, h * 0.13, h / 2);

const MOTIFS: Motif[] = [
  {
    name: 'coliseu',
    line: 'Pronto! É o Coliseu!',
    layers: [
      (c) => rect(c, grad(c, 0, H * 0.7, ['#6fb3e8', '#cfe8f7']), 0, 0, W, H),
      (c) => {
        rect(c, grad(c, H * 0.68, H, ['#c9b37a', '#a8915a']), 0, H * 0.68, W, H * 0.32);
        disc(c, '#fff3b0', 210, 34, 16);
      },
      (c) => {
        // the round wall, higher on the left, broken on the right
        poly(c, '#d9a066', [28, 140, 28, 52, 150, 46, 168, 52, 178, 70, 196, 80, 212, 100, 228, 112, 228, 140]);
        rect(c, '#c48a52', 28, 128, 200, 12);
      },
      (c) => {
        for (let row = 0; row < 3; row++) {
          const y = 60 + row * 24;
          for (let x = 36; x < 220; x += 18) {
            const top = row === 0 ? (x < 150 ? 0 : x < 180 ? 18 : 99) : row === 1 ? (x < 200 ? 0 : 99) : 0;
            if (top > 20) continue;
            arch(c, '#7a4a2a', x + top * 0.0, y + top, 10, 16 - top * 0.5);
          }
        }
        rect(c, '#e8b97f', 28, 52, 122, 4);
      },
      (c) => {
        cloud(c, 60, 24, 1);
        cloud(c, 150, 18, 0.7);
        cypress(c, 14, 150, 44);
        cypress(c, 244, 152, 38);
        for (const x of [80, 120, 160]) disc(c, '#3d5a80', x, 160, 2.5, 5);
      },
    ],
  },
  {
    name: 'cupula',
    line: 'Pronto! É a grande cúpula de São Pedro!',
    layers: [
      (c) => rect(c, grad(c, 0, H, ['#f4a261', '#f7c59f', '#ffd6e0']), 0, 0, W, H),
      (c) => {
        // rooftops
        for (let i = 0; i < 9; i++) {
          const x = i * 30 - 6;
          const h = 34 + ((i * 37) % 22);
          rect(c, i % 2 ? '#c8553d' : '#e07a5f', x, H - h, 32, h);
          rect(c, '#9b2c1e', x, H - h, 32, 4);
        }
      },
      (c) => {
        // drum + dome
        rect(c, '#e9dcc9', 88, 96, 80, 40);
        c.fillStyle = '#b8c4cf';
        c.beginPath();
        c.ellipse(128, 98, 44, 52, 0, Math.PI, 0);
        c.fill();
        rect(c, '#e9dcc9', 70, 132, 116, 24);
      },
      (c) => {
        for (let x = 92; x < 166; x += 10) rect(c, '#a89f91', x, 100, 3, 32);
        c.strokeStyle = '#8f9ba8';
        c.lineWidth = 2;
        for (const a of [-0.6, -0.3, 0, 0.3, 0.6]) {
          c.beginPath();
          c.moveTo(128 + Math.sin(a) * 44, 98);
          c.quadraticCurveTo(128 + Math.sin(a) * 36, 60, 128, 46);
          c.stroke();
        }
        rect(c, '#e9dcc9', 121, 30, 14, 18);
        disc(c, '#d4a017', 128, 26, 5);
      },
      (c) => {
        pine(c, 30, H - 30, 70);
        for (const [x, y] of [[180, 30], [196, 38], [70, 22]]) {
          c.strokeStyle = '#4a3b5c';
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(x - 6, y - 3);
          c.lineTo(x, y);
          c.lineTo(x + 6, y - 3);
          c.stroke();
        }
      },
    ],
  },
  {
    name: 'tibre',
    line: 'Pronto! Um pôr do sol no rio Tibre!',
    layers: [
      (c) => rect(c, grad(c, 0, H * 0.62, ['#5e3c99', '#e76f51', '#f4a261']), 0, 0, W, H * 0.62),
      (c) => {
        rect(c, grad(c, H * 0.62, H, ['#7d5ba6', '#3d3a7a']), 0, H * 0.62, W, H * 0.38);
        disc(c, '#ffd166', 150, 104, 22);
      },
      (c) => {
        // the round castle and the bridge, dark against the sky
        rect(c, '#3b2c4a', 168, 66, 58, 54);
        rect(c, '#3b2c4a', 182, 54, 30, 14);
        rect(c, '#3b2c4a', 0, 104, W, 10);
        for (let x = 6; x < W; x += 42) arch(c, '#3b2c4a', x, 112, 30, 8);
        for (let x = 0; x < W; x += 42) rect(c, '#3b2c4a', x, 112, 12, 16);
      },
      (c) => {
        pine(c, 40, 104, 58, '#2a2238');
        pine(c, 96, 104, 44, '#2a2238');
        pine(c, 236, 70, 40, '#2a2238');
      },
      (c) => {
        for (let i = 0; i < 6; i++) rect(c, 'rgba(255,209,102,0.85)', 136 + ((i * 7) % 12) - 6, 132 + i * 9, 24 - i * 3, 3);
      },
    ],
  },
  {
    name: 'forum',
    line: 'Pronto! São as colunas do Fórum Romano!',
    layers: [
      (c) => rect(c, grad(c, 0, H * 0.66, ['#4dabf7', '#d0ebff']), 0, 0, W, H * 0.66),
      (c) => {
        poly(c, '#8fae6b', [0, 120, 60, 104, 130, 116, 200, 100, 256, 112, 256, 192, 0, 192]);
        rect(c, grad(c, 140, H, ['#a3b86c', '#7c9a4a']), 0, 140, W, 52);
      },
      (c) => {
        for (const x of [70, 112, 154]) {
          rect(c, '#f1e3c6', x, 56, 16, 100);
          rect(c, '#e0cfa8', x - 4, 150, 24, 8);
          rect(c, '#e0cfa8', x - 4, 50, 24, 8);
        }
        rect(c, '#eadbb8', 62, 40, 116, 12);
      },
      (c) => {
        for (const x of [70, 112, 154]) for (let k = 3; k < 16; k += 5) rect(c, '#cdbb92', x + k, 60, 2, 90);
        rect(c, '#d8c79c', 190, 150, 30, 12);
        rect(c, '#d8c79c', 30, 156, 22, 9);
      },
      (c) => {
        cloud(c, 190, 26, 1);
        cloud(c, 30, 34, 0.7);
        pine(c, 222, 148, 64);
        pine(c, 24, 140, 46);
      },
    ],
  },
];

/** One picture being painted: the cumulative image after each layer, and the brush strokes still to do. */
interface Work {
  motif: Motif;
  stages: HTMLCanvasElement[];
  data: ImageData[];
  strokes: { layer: number; x: number; y: number; n: number }[];
  done: number;
}

function blankCanvas(): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  return cv;
}

function prepare(motif: Motif): Work {
  const stages: HTMLCanvasElement[] = [];
  const data: ImageData[] = [];
  const strokes: Work['strokes'] = [];
  let prev: ImageData | null = null;
  const acc = blankCanvas();
  const ac = acc.getContext('2d', { willReadFrequently: true })!;
  rect(ac, '#fbf8f1', 0, 0, W, H); // the white canvas
  prev = ac.getImageData(0, 0, W, H);
  motif.layers.forEach((draw, li) => {
    draw(ac);
    const cur = ac.getImageData(0, 0, W, H);
    const snap = blankCanvas();
    snap.getContext('2d')!.drawImage(acc, 0, 0);
    stages.push(snap);
    data.push(cur);
    // which cells changed in this layer → runs of up to 3 cells in a row = one brush stroke
    const cols = W / CELL;
    const rows = H / CELL;
    for (let r = 0; r < rows; r++) {
      let run: number[] = [];
      const flush = (): void => {
        if (run.length) strokes.push({ layer: li, x: run[0], y: r, n: run.length });
        run = [];
      };
      for (let col = 0; col < cols; col++) {
        let diff = false;
        for (let y = r * CELL; y < (r + 1) * CELL && !diff; y += 2) {
          for (let x = col * CELL; x < (col + 1) * CELL; x += 2) {
            const i = (y * W + x) * 4;
            if (Math.abs(cur.data[i] - prev!.data[i]) + Math.abs(cur.data[i + 1] - prev!.data[i + 1]) + Math.abs(cur.data[i + 2] - prev!.data[i + 2]) > 12) {
              diff = true;
              break;
            }
          }
        }
        if (diff) {
          run.push(col);
          if (run.length === 3) flush();
        } else flush();
      }
      flush();
    }
    prev = cur;
  });
  // within a layer: top to bottom, a little shuffled (like a painter's hand)
  strokes.sort((a, b) => a.layer - b.layer || a.y + Math.random() * 2.5 - (b.y + Math.random() * 2.5));
  return { motif, stages, data, strokes, done: 0 };
}

/** Wooden frame + picture plane (front = +Z of the group). */
function framed(tex: THREE.Texture, w: number, h: number): THREE.Group {
  const g = new THREE.Group();
  const frame = mat(0xb08d57);
  box(g, frame, w + 0.08, h + 0.08, 0.03, 0, 0, -0.016);
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
  pic.position.z = 0.001;
  g.add(pic);
  return g;
}

function finishedTexture(m: Motif): THREE.CanvasTexture {
  const cv = blankCanvas();
  const c = cv.getContext('2d')!;
  rect(c, '#fbf8f1', 0, 0, W, H);
  for (const d of m.layers) d(c);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Point an arm (pivot in `body`) at a body-local point. */
function aimArm(arm: THREE.Group, target: THREE.Vector3): void {
  const d = target.clone().sub(arm.position).normalize();
  arm.rotation.set(Math.atan2(-d.z, -d.y), 0, Math.asin(THREE.MathUtils.clamp(d.x, -1, 1)));
}

type State = 'paint' | 'admire' | 'rush' | 'show' | 'swap';

registerFolk({
  id: 'pintor',
  ref: 'M02',
  group: 'profissao',
  onlyIn: ['Roma'],
  extra: true,
  hw: 2.8,
  depth: 3.6,
  where: 'street',
  build(ctx) {
    const g = ctx.root;
    const wood = mat(0x8b5a2b);

    // --- the easel (front of the picture = +Z of the group), turned a little towards the painter
    const easel = new THREE.Group();
    easel.position.set(EASEL.x, 0, EASEL.z);
    easel.rotation.y = EASEL.yaw;
    g.add(easel);
    for (const s of [-1, 1]) {
      const leg = box(easel, wood, 0.05, 1.95, 0.05, s * 0.4, 0.95, 0.05);
      leg.rotation.z = -s * 0.13;
    }
    const back = box(easel, wood, 0.05, 1.9, 0.05, 0, 0.93, -0.4);
    back.rotation.x = 0.22;
    box(easel, wood, 1.05, 0.05, 0.12, 0, CANVAS_Y - CANVAS_H / 2 - 0.03, 0.06); // ledge
    const cv = blankCanvas();
    const cctx = cv.getContext('2d')!;
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const canvasG = new THREE.Group();
    canvasG.position.set(0, CANVAS_Y, 0.1);
    canvasG.rotation.x = -0.1;
    easel.add(canvasG);
    box(canvasG, mat(0xe9e2d0), CANVAS_W, CANVAS_H, 0.03, 0, 0, -0.016);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(CANVAS_W, CANVAS_H), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
    pic.position.z = 0.001;
    canvasG.add(pic);
    ctx.block(EASEL.x - 0.55, EASEL.x + 0.55, EASEL.z - 0.5, EASEL.z + 0.35, 1.9);

    // --- finished pictures on show: two on a board at the back left, one leaning on a crate at the front left
    const shown: THREE.Mesh[] = [];
    const slot = (grp: THREE.Group): void => {
      shown.push(grp.children[1] as THREE.Mesh);
    };
    const board = new THREE.Group();
    board.position.set(-1.75, 0, -3.05);
    board.rotation.y = 0.35;
    g.add(board);
    for (const s of [-1, 1]) box(board, wood, 0.07, 1.75, 0.07, s * 0.78, 0.875, -0.05);
    box(board, mat(0x6b4423), 1.65, 0.07, 0.1, 0, 1.75, -0.05);
    const p1 = framed(finishedTexture(MOTIFS[0]), 0.66, 0.5);
    p1.position.set(-0.38, 1.33, 0);
    board.add(p1);
    slot(p1);
    const p2 = framed(finishedTexture(MOTIFS[1]), 0.66, 0.5);
    p2.position.set(0.38, 1.33, 0);
    board.add(p2);
    slot(p2);
    ctx.block(-2.6, -0.9, -3.4, -2.75, 1.8);
    const crate = new THREE.Group();
    crate.position.set(-2.05, 0, -1.2);
    crate.rotation.y = 0.45;
    g.add(crate);
    box(crate, mat(0xa47148), 0.7, 0.4, 0.4, 0, 0.2, -0.25);
    const p3 = framed(finishedTexture(MOTIFS[2]), 0.62, 0.46);
    p3.position.set(0, 0.68, -0.06);
    p3.rotation.x = -0.22;
    crate.add(p3);
    slot(p3);
    ctx.block(-2.5, -1.6, -1.6, -0.85, 1.0);

    // --- a little table with paint pots on his right
    box(g, wood, 0.6, 0.05, 0.45, 1.75, 0.72, -2.2);
    for (const [x, z] of [[1.5, -2.38], [2.0, -2.38], [1.5, -2.02], [2.0, -2.02]]) box(g, wood, 0.04, 0.7, 0.04, x, 0.35, z);
    const pots = [0xe03131, 0xfab005, 0x1c7ed6, 0x2f9e44, 0xffffff];
    pots.forEach((c, i) => {
      cyl(g, mat(0xdee2e6), 0.06, 0.1, 1.55 + (i % 3) * 0.17, 0.8, -2.3 + Math.floor(i / 3) * 0.2);
      cyl(g, mat(c), 0.052, 0.012, 1.55 + (i % 3) * 0.17, 0.85, -2.3 + Math.floor(i / 3) * 0.2);
    });
    ctx.block(1.4, 2.1, -2.5, -1.9, 0.9);

    // --- the painter: striped top, beret, little moustache; stands at the front-right of the easel, facing it
    const n = new THREE.Vector3(Math.sin(EASEL.yaw), 0, Math.cos(EASEL.yaw));
    const side = new THREE.Vector3(Math.cos(EASEL.yaw), 0, -Math.sin(EASEL.yaw));
    const P = new THREE.Vector3(EASEL.x, 0, EASEL.z).addScaledVector(n, 1.0).addScaledVector(side, 0.55);
    const toEasel = new THREE.Vector3(EASEL.x - P.x, 0, EASEL.z - P.z);
    const faceA = Math.atan2(-toEasel.x, -toEasel.z);
    const man = new Puppet(ctx, { shirt: 0xf8f9fa, pants: 0x343a40, skin: 0xe8b98f, hair: 0x2b2b2b }, P.x, P.z, faceA);
    const f: Folk = man.folk;
    for (let i = 0; i < 4; i++) {
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.352, 0.352, 0.05, 16, 1, true), mat(0x1c3d7a));
      stripe.position.y = 1.0 + i * 0.13;
      f.body.add(stripe);
    }
    box(f.body, mat(0xc92a2a), 0.34, 0.08, 0.1, 0, 1.73, -0.22); // scarf
    const beret = new THREE.Mesh(new THREE.SphereGeometry(0.33, 16, 8), mat(0x7b1e3a));
    beret.scale.set(1.05, 0.32, 1.05);
    beret.position.set(0.05, 0.24, 0.02);
    beret.rotation.z = -0.25;
    f.head.add(beret);
    cyl(f.head, mat(0x7b1e3a), 0.025, 0.06, 0.06, 0.36, 0.02);
    box(f.head, mat(0x2b2b2b), 0.2, 0.04, 0.04, 0, -0.06, -0.28); // moustache
    // brush in the right hand (continues the arm), palette in the left
    const brushTip = new THREE.MeshStandardMaterial({ color: 0x1c7ed6, roughness: 0.6 });
    cyl(f.armR, mat(0xd4a373), 0.012, 0.3, 0, -0.72, 0);
    const tipM = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.06, 6), brushTip);
    tipM.rotation.x = Math.PI;
    tipM.position.y = -0.89;
    f.armR.add(tipM);
    f.armL.rotation.set(0.95, 0, 0.3);
    f.armL.updateMatrix();
    const palette = new THREE.Group();
    palette.position.copy(new THREE.Vector3(0, -0.6, 0).applyMatrix4(f.armL.matrix));
    f.body.add(palette);
    const pal = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 18), mat(0xd4a373));
    pal.scale.z = 0.7;
    palette.add(pal);
    pots.forEach((c, i) => ball(palette, mat(c), 0.03, Math.cos(i * 1.1 + 0.3) * 0.13, 0.015, Math.sin(i * 1.1 + 0.3) * 0.08));

    // --- painting
    let motifI = 3; // the board shows 0, 1, 2: the easel starts with the next one
    let work = prepare(MOTIFS[motifI]);
    const clearCanvas = (): void => {
      rect(cctx, '#fbf8f1', 0, 0, W, H);
      tex.needsUpdate = true;
    };
    clearCanvas();
    const sparks = new Sparkles(ctx.scene);
    let state: State = 'paint';
    let t = 0;
    let dab = 0; // seconds until the next brush stroke
    let dabT = 0;
    const strokeAt = new THREE.Vector2(W / 2, H / 2);
    let finished = 0;
    let shownTo = 0;
    let turnT = 0; // easel turning towards her (0..1)
    let nextSlot = 0;
    const go = (s: State): void => {
      state = s;
      t = 0;
    };

    const doStroke = (): void => {
      const s = work.strokes[work.done++];
      const x = s.x * CELL;
      const y = s.y * CELL;
      const w = s.n * CELL;
      const cx = x + w / 2 + (Math.random() - 0.5) * 3;
      const cy = y + CELL / 2 + (Math.random() - 0.5) * 3;
      cctx.save();
      cctx.beginPath();
      cctx.ellipse(cx, cy, w / 2 + 7, CELL / 2 + 4, (Math.random() - 0.5) * 0.15, 0, Math.PI * 2);
      cctx.clip();
      cctx.drawImage(work.stages[s.layer], 0, 0);
      cctx.restore();
      // a layer is done: lay it down exactly (hides the stroke edges)
      const next = work.strokes[work.done];
      if (!next || next.layer !== s.layer) cctx.drawImage(work.stages[s.layer], 0, 0);
      tex.needsUpdate = true;
      strokeAt.set(cx, cy);
      const d = work.data[s.layer].data;
      const i = ((Math.min(H - 1, Math.round(cy)) * W + Math.min(W - 1, Math.round(cx))) * 4) | 0;
      brushTip.color.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace);
      dabT = 0;
    };
    const complete = (): boolean => work.done >= work.strokes.length;

    const toDisplay = (): void => {
      // the finished picture replaces the oldest one on show
      const m = shown[nextSlot++ % shown.length];
      const old = (m.material as THREE.MeshStandardMaterial).map;
      const copy = blankCanvas();
      copy.getContext('2d')!.drawImage(cv, 0, 0);
      const t2 = new THREE.CanvasTexture(copy);
      t2.colorSpace = THREE.SRGBColorSpace;
      (m.material as THREE.MeshStandardMaterial).map = t2;
      (m.material as THREE.MeshStandardMaterial).needsUpdate = true;
      old?.dispose();
      motifI = (motifI + 1) % MOTIFS.length;
      work = prepare(MOTIFS[motifI]);
      clearCanvas();
    };

    const finishForHer = (): boolean => {
      if (!ctx.free()) return false;
      if (state === 'rush' || state === 'show') return true;
      man.lookAt(new THREE.Vector3(ctx.game.player.x, 0, ctx.game.player.z));
      man.nod(0.8);
      tone(660, 0, 0.1, 'triangle', 0.05);
      go('rush');
      return true;
    };

    // hello when she walks up; a moment later he goes back to his picture
    let lookBack = 0;
    const greet = greetSpot(ctx, man, P.x + 0.3, 0.2, 'Eu pinto Roma! Queres ver?', 3.4);
    const hello = greet.interact.bind(greet);
    greet.interact = (c) => {
      hello(c);
      lookBack = 2.6;
    };

    const tmp = new THREE.Vector3();
    const canvasPoint = (u: number, v: number): THREE.Vector3 =>
      pic.localToWorld(tmp.set((u / W - 0.5) * CANVAS_W, (0.5 - v / H) * CANVAS_H, 0.02));

    return {
      things: [
        greet,
        personClick(ctx, man, P.x + 0.3, 0.3, finishForHer, 2.6, 6),
        clickSpot(ctx, easel, EASEL.x + 0.2, 0.3, 2.6, finishForHer, 6),
      ],
      people: [giftable(man, P.x, P.z, ctx)],
      update(dt) {
        const paused = ctx.game.isPaused();
        if (!paused) t += dt;
        man.update(dt);
        sparks.update(dt);
        dabT += dt;
        if (lookBack > 0 && (lookBack -= dt) <= 0 && state !== 'rush' && state !== 'show') man.lookAt(null);

        let painting = false;
        if (!paused) {
          if (state === 'paint') {
            painting = true;
            dab -= dt;
            if (dab <= 0 && !complete()) {
              doStroke();
              dab = 0.16 + Math.random() * 0.12;
            }
            if (complete()) {
              go('admire');
              man.nod(1);
            }
          } else if (state === 'admire') {
            // steps back in his mind: looks at it, nods, then off to the board and a new canvas
            if (t >= 5) {
              finished++;
              toDisplay();
              go('paint');
              dab = 1.2;
            }
          } else if (state === 'rush') {
            painting = true;
            dab -= dt;
            let k = 0;
            while (dab <= 0 && !complete() && k++ < 6) {
              doStroke();
              dab += 0.022;
              if (Math.random() < 0.3) tone(900 + Math.random() * 500, 0, 0.03, 'sine', 0.02); // swish
            }
            if (complete() || t > 4) {
              while (!complete()) doStroke();
              go('show');
              shownTo++;
              finished++;
              man.cheer(1.2);
              [784, 988, 1175, 1568].forEach((fq, i) => tone(fq, i * 0.09, 0.16, 'triangle', 0.06));
              sparks.burst(canvasPoint(W / 2, 10).clone(), 12);
              ctx.say([work.motif.line]);
            }
          } else if (state === 'show') {
            turnT = Math.min(1, turnT + dt * 1.6);
            if (t >= 4.5) go('swap');
          } else if (state === 'swap') {
            turnT = Math.max(0, turnT - dt * 1.6);
            if (turnT <= 0) {
              man.lookAt(null);
              toDisplay();
              go('paint');
              dab = 1.5;
            }
          }
        }

        // the easel turns towards her while she looks at the picture
        let yaw = EASEL.yaw;
        if (turnT > 0) {
          const p = ctx.game.player;
          const lp = g.worldToLocal(new THREE.Vector3(p.x, 0, p.z));
          const want = Math.atan2(lp.x - EASEL.x, lp.z - EASEL.z); // easel front (+Z) towards her
          const k = turnT * turnT * (3 - 2 * turnT);
          let d = want - EASEL.yaw;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          yaw = EASEL.yaw + d * k;
        }
        easel.rotation.y = yaw;

        // --- his arms (after the puppet)
        if (painting && !man.busy) {
          easel.updateMatrixWorld(true);
          const wp = canvasPoint(strokeAt.x, strokeAt.y);
          // a dab: in, a little wiggle along the stroke, out
          const k = Math.min(1, dabT / 0.14);
          const local = f.body.worldToLocal(wp.clone());
          const back = new THREE.Vector3().subVectors(local, f.armR.position).normalize().multiplyScalar(0.12 * (1 - Math.sin(k * Math.PI)));
          local.sub(back);
          local.x += Math.sin(dabT * 30) * 0.015;
          aimArm(f.armR, local);
          // the arm + brush reach ~0.92 m: lean in a little if the point is further
          const reach = local.distanceTo(f.armR.position);
          f.body.rotation.x = -Math.max(0, Math.min(0.25, (reach - 0.85) * 0.8));
        } else if (state === 'admire' && !man.busy) {
          f.armR.rotation.set(0.2, 0, 0.1);
          f.head.rotation.z = Math.sin(t * 1.3) * 0.12; // tilts his head, looking at it
        } else if (state === 'show' && !man.busy) {
          f.armR.rotation.set(0.6, 0, -0.4); // presenting it with an open arm
        }
        if (!(state === 'admire')) f.head.rotation.z *= 0.9;
        f.armL.rotation.set(0.95, 0, 0.3); // the palette hand stays put
      },
      dispose() {
        sparks.clear();
      },
      debug: () => ({ state, motif: work.motif.name, stroke: work.done, of: work.strokes.length, finished, shownTo, painter: [+ctx.at(P.x, P.z).x.toFixed(1), +ctx.at(P.x, P.z).z.toFixed(1)] }),
    };
  },
});
