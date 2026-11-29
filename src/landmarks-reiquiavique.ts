import * as THREE from 'three';
import { audioContext, tone } from './audio';
import type { GameCtx } from './gamectx';
import { bells, frame, paving, Painter, pickPlot, profileGeo, plotGuards, plotRoot, sayEvery, xz, type CityKit, type Plot } from './landmarks-kit';
import { gemMesh } from './places';
import type { Interactable, Obstacle, World } from './world';

/**
 * Reiquiavique — ex-líbris (Telmo, 2026-11-29). Tudo só nesta cidade (BY_CITY em landmarks.ts), uma joia em cada.
 *
 *  - Hallgrímskirkja: igreja de betão branco-acinzentado, torre central alta (~32 m, visível de longe) com as
 *    "colunas de basalto" em degraus dos dois lados, nave atrás com telhado inclinado, estátua à frente.
 *    Chegar à porta = os sinos tocam (o sino balança na torre) + narradora.
 *  - Sólfar (Viajante do Sol): barco-esqueleto em aço polido numa base de granito, à beira de um pequeno espelho de
 *    água (a cidade não tem mar). Chegar à frente = o aço brilha, faíscas, um reflexo dourado na água + narradora.
 *  - Gullfoss: cascata em dois degraus num desfiladeiro de rocha (água animada, névoa); mirante de madeira com
 *    vedação à frente. Chegar ao mirante = barulho de água + arco-íris na névoa + narradora. A água não se pisa.
 *  - Harpa: sala de concertos com a fachada de vidro em favo (hexágonos de vidro colorido, reflexos); à noite os
 *    vidros acendem-se em cores (emissivo, sem luzes reais). Chegar à porta = acordes + os vidros piscam em onda.
 *
 * Colocação: pickPlot (fora das ruas, recintos, aeroporto e ponto de partida; só edifícios provisórios saem do
 * caminho). O Sólfar pede margem maior para nunca encostar ao lago do pescador (src/folk/pescador.ts).
 * Sem UI; uma malha (cores por vértice) por monumento; partes animadas à parte.
 */

const smooth = (e0: number, e1: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/** 0 day … 1 night, read from the sky colour the weather paints (landmarks get no daylight hook). */
function nightness(scene: THREE.Scene): number {
  const bg = scene.background;
  if (!(bg instanceof THREE.Color)) return 0;
  const lum = 0.2126 * bg.r + 0.7152 * bg.g + 0.0722 * bg.b;
  return 1 - smooth(0.1, 0.3, lum);
}

/** Rushing water: a couple of seconds of filtered noise (swells and fades). */
function waterRush(secs = 3): void {
  const ac = audioContext();
  if (!ac || ac.state !== 'running') return;
  const n = Math.floor(ac.sampleRate * secs);
  const buf = ac.createBuffer(1, n, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buf;
  const f = ac.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 1100;
  const g = ac.createGain();
  const t = ac.currentTime;
  g.gain.setValueAtTime(0.001, t);
  g.gain.exponentialRampToValueAtTime(0.16, t + 0.5);
  g.gain.setValueAtTime(0.16, t + secs - 1);
  g.gain.exponentialRampToValueAtTime(0.001, t + secs);
  src.connect(f).connect(g).connect(ac.destination);
  src.start(t);
  src.stop(t + secs);
}

/** A thin bar (4-sided) from a to b, for the steel ribs of the Sun Voyager. */
function bar(p: Painter, color: number, a: THREE.Vector3, b: THREE.Vector3, r: number): void {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(r * 0.7, r, len, 4);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  geo.applyMatrix4(new THREE.Matrix4().compose(a.clone().lerp(b, 0.5), q, new THREE.Vector3(1, 1, 1)));
  p.add(geo, color, 0, 0, 0);
}

/** Plinth + jewel at local (x, z) of a landmark root. */
function gemOnPlinth(root: THREE.Object3D, F: ReturnType<typeof frame>, p: Painter, x: number, z: number, color: number, plinth = 0x8d9399, size = 1.2): THREE.Mesh {
  p.box(plinth, 0.8, 0.85, 0.8, x, 0.42, z);
  F.solid(x - 0.4, x + 0.4, z - 0.4, z + 0.4, 0.85);
  const gem = gemMesh(color, size);
  gem.position.set(x, 1.4, z);
  root.add(gem);
  return gem;
}

/* ------------------------------------------------------------------ Hallgrímskirkja */

const HK_HW = 9;
const HK_HD = 13;

function buildHallgrimskirkja(scene: THREE.Scene, obstacles: Obstacle[], plot: Plot, ctx: GameCtx, kit: CityKit) {
  const root = plotRoot(scene, plot);
  const F = frame(plot, obstacles);
  paving(root, HK_HW * 2, HK_HD * 2, 0xc9ccce);
  const C = 0xe4e5e1; // concrete
  const C2 = 0xd3d5d1;
  const C3 = 0xc2c5c1;
  const DARK = 0x3b4148;
  const ROOF = 0x56606a;
  const p = new Painter();
  const FZ = 7.5; // front of the tower/wings
  const WD = 3.4; // wings depth
  // —— stepped "basalt column" wings on both sides of the tower
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const x = s * (2.2 + 0.475 + i * 0.95);
      const h = 21 - i * 2.4;
      p.box(i % 2 ? C2 : C, 0.95, h, WD, x, h / 2, FZ - WD / 2);
      p.box(C3, 0.98, 0.25, WD + 0.05, x, h - 0.1, FZ - WD / 2); // top lip
      for (const o of [-0.24, 0.24]) p.box(i % 2 ? C : C2, 0.2, h - 0.4, 0.14, x + o, (h - 0.4) / 2, FZ + 0.05); // column ribs
    }
  }
  // —— the tall central tower
  const TW = 4.4;
  const TD = 4.0;
  const TZ = FZ - TD / 2;
  const TH = 27;
  p.box(C, TW, TH, TD, 0, TH / 2, TZ);
  for (const o of [-1.2, 0, 1.2]) p.box(C3, 0.22, 14, 0.1, o, 11, FZ + 0.03); // narrow vertical slits
  // belfry openings on 3 faces + clock faces above
  p.box(DARK, 2.6, 2.2, 0.1, 0, 21.6, FZ + 0.03);
  for (const s of [-1, 1]) p.box(DARK, 0.1, 2.2, 2.4, s * (TW / 2 + 0.03), 21.6, TZ);
  p.cyl(0xf8f9fa, 0.9, 0.9, 0.1, 0, 24.6, FZ + 0.05, 14, 0, Math.PI / 2);
  p.box(DARK, 0.08, 0.7, 0.05, 0, 24.85, FZ + 0.12);
  p.box(DARK, 0.5, 0.08, 0.05, 0.2, 24.6, FZ + 0.12);
  for (const s of [-1, 1]) p.cyl(0xf8f9fa, 0.9, 0.9, 0.1, s * (TW / 2 + 0.05), 24.6, TZ, 14, 0, 0, Math.PI / 2);
  p.box(C2, TW + 0.3, 0.3, TD + 0.3, 0, TH, TZ);
  // spire: steep frustum, then a needle with a cross
  p.frustum(C, 2.0, 0.55, TH, TH + 4.5, 0, TZ);
  p.cone(C2, 0.55, 2.2, 0, TH + 5.6, TZ, 4);
  p.box(DARK, 0.1, 1.2, 0.1, 0, TH + 7.2, TZ);
  p.box(DARK, 0.6, 0.1, 0.1, 0, TH + 7.4, TZ);
  // porch + door at the foot of the tower
  p.box(C2, 3.2, 4.2, 0.6, 0, 2.1, FZ + 0.3);
  p.box(DARK, 1.6, 3.0, 0.1, 0, 1.5, FZ + 0.62);
  for (let i = 0; i < 2; i++) p.box(0xa9adb1, 4.2 - i * 0.6, 0.16, 0.6, 0, 0.08 + i * 0.16, FZ + 1.0 - i * 0.35);
  // —— nave behind with a steep gable roof, round apse at the back
  const NZ0 = -8.5;
  const NZ1 = FZ - WD;
  const NL = NZ1 - NZ0;
  const ncz = (NZ0 + NZ1) / 2;
  p.box(C2, 9, 10, NL, 0, 5, ncz);
  p.gable(ROOF, NL + 0.4, 9.8, 5, 0, 10, ncz, Math.PI / 2);
  for (const s of [-1, 1]) for (let z = NZ1 - 1.5; z > NZ0 + 1; z -= 2.4) p.box(DARK, 0.1, 6, 0.7, s * 4.53, 5, z);
  p.cyl(C, 3.8, 3.8, 9, 0, 4.5, NZ0, 12);
  p.cone(ROOF, 4.1, 3.2, 0, 10.6, NZ0, 12);
  // —— statue of the explorer in front (bronze-green on a granite plinth)
  const SZ = 11.5;
  p.box(0x8b8f93, 1.6, 2.2, 1.6, 0, 1.1, SZ);
  p.cyl(0x5f7d6e, 0.32, 0.4, 1.4, 0, 2.9, SZ, 8);
  p.ball(0x5f7d6e, 0.25, 0, 3.85, SZ);
  p.box(0x5f7d6e, 0.08, 1.6, 0.08, 0.45, 3.0, SZ + 0.1, 0, 0, 0.15);
  p.cyl(0x5f7d6e, 0.35, 0.35, 0.08, -0.42, 2.9, SZ + 0.05, 10, 0, 0, Math.PI / 2);
  F.solid(-0.85, 0.85, SZ - 0.85, SZ + 0.85, 4);
  const gem = gemOnPlinth(root, F, p, -4.2, FZ + 2.6, 0xb197fc);
  const church = p.mesh();
  root.add(church);

  // the bell in the belfry (swings when the bells ring)
  const bell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.6, 1.0, 10).translate(0, -0.5, 0),
    new THREE.MeshStandardMaterial({ color: 0xd4a73a, metalness: 0.5, roughness: 0.35 }),
  );
  bell.position.set(0, 22.6, FZ + 0.25);
  root.add(bell);

  F.solid(-8.9, 8.9, FZ - WD - 0.2, FZ + 0.7, 34);
  F.solid(-4.7, 4.7, NZ0 - 3.9, NZ1, 15);

  let ring = 0;
  let t = 0;
  const say = sayEvery(ctx, 25);
  const door = F.W(0, FZ + 2.0);
  return {
    things: [
      kit.diamondAt(ctx, `gem:${ctx.city()}:hallgrimskirkja`, F.W(-4.2, FZ + 2.6), gem),
      {
        object: church,
        position: door,
        radius: 2.0,
        interact() {
          if (ring < 1) {
            ring = 5;
            bells(5, 262);
          }
          say(['É a igreja Hallgrímskirkja!', 'A torre parece feita de colunas de pedra.']);
        },
        update(dt) {
          t += dt;
          if (ring > 0) ring = Math.max(0, ring - dt);
          bell.rotation.x = Math.sin(t * 4.5) * 0.55 * Math.min(1, ring);
        },
      } satisfies Interactable,
    ],
    debug: { at: [plot.x, plot.z], yaw: +plot.yaw.toFixed(2), door: xz(door), gem: xz(F.W(-4.2, FZ + 2.6)), removed: plot.removed },
  };
}

/* ------------------------------------------------------------------ Sólfar (Viajante do Sol) */

const SV_HW = 10;
const SV_HD = 9;

function buildSunVoyager(scene: THREE.Scene, obstacles: Obstacle[], plot: Plot, ctx: GameCtx, kit: CityKit) {
  const root = plotRoot(scene, plot);
  const F = frame(plot, obstacles);
  const WZ0 = -SV_HD;
  const WZ1 = -0.6; // the water edge (local z)
  paving(root, SV_HW * 2, SV_HD - WZ1, 0x9ea3a8, (SV_HD + WZ1) / 2);
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(SV_HW * 2 - 0.6, WZ1 - WZ0 - 0.3),
    new THREE.MeshStandardMaterial({ color: 0x2c6f9a, roughness: 0.12, metalness: 0.25 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, 0.05, (WZ0 + WZ1) / 2 - 0.15);
  water.receiveShadow = true;
  root.add(water);
  const p = new Painter();
  const GR = 0x6a6e73;
  // stone rim round the water
  p.box(GR, SV_HW * 2, 0.22, 0.3, 0, 0.11, WZ0 + 0.15);
  for (const s of [-1, 1]) p.box(GR, 0.3, 0.22, WZ1 - WZ0, s * (SV_HW - 0.15), 0.11, (WZ0 + WZ1) / 2);
  p.box(GR, SV_HW * 2, 0.22, 0.3, 0, 0.11, WZ1 - 0.15);
  // granite base for the sculpture, half over the water like a little jetty
  const BZ = -0.9;
  p.box(0x55595e, 7.4, 0.5, 2.8, 0, 0.25, BZ);
  p.box(0x6c7075, 7.0, 0.08, 2.4, 0, 0.53, BZ);
  // a couple of benches facing the water
  for (const x of [-6.5, 6.5]) {
    p.box(0x6b4a2b, 2.0, 0.08, 0.5, x, 0.45, 4.2);
    for (const o of [-0.8, 0.8]) p.box(0x495057, 0.08, 0.45, 0.45, x + o, 0.22, 4.2);
  }
  const gem = gemOnPlinth(root, F, p, -5.2, 1.6, 0x74c0fc, 0x6a6e73);
  const stone = p.mesh();
  root.add(stone);

  // —— the steel skeleton boat (one merged mesh, polished-steel material)
  const s = new Painter();
  const STEEL = 0xf1f4f7;
  const keelY = (x: number): number => 1.05 + 0.055 * x * x;
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const xs = [-3.2, -2.4, -1.6, -0.8, 0, 0.8, 1.6, 2.4, 3.2];
  for (let i = 0; i < xs.length - 1; i++) bar(s, STEEL, V(xs[i], keelY(xs[i]), 0), V(xs[i + 1], keelY(xs[i + 1]), 0), 0.09);
  for (const x of [-2, 0, 2]) bar(s, 0x9aa1a8, V(x, 0.55, 0), V(x, keelY(x), 0), 0.07); // legs onto the base
  // ribs: pairs of tines rising out and up from the keel; their tips joined by two side rails
  const ribX = [-2.4, -1.4, -0.4, 0.6, 1.6, 2.5];
  const tops: THREE.Vector3[][] = [[], []];
  ribX.forEach((x, i) => {
    const k = V(x, keelY(x), 0);
    const h = 1.4 + Math.abs(i - 2.5) * 0.3;
    for (const [j, sd] of [[0, -1], [1, 1]] as const) {
      const mid = V(x - 0.1, k.y + h * 0.5, sd * 0.34);
      const top = V(x - 0.35, k.y + h, sd * 0.22);
      bar(s, STEEL, k, mid, 0.06);
      bar(s, STEEL, mid, top, 0.05);
      tops[j].push(top);
    }
  });
  for (const side of tops) for (let i = 0; i < side.length - 1; i++) bar(s, STEEL, side[i], side[i + 1], 0.045);
  // the long prow spike and the two stern spikes
  bar(s, STEEL, V(3.2, keelY(3.2), 0), V(4.9, 3.0, 0), 0.08);
  bar(s, STEEL, V(2.6, keelY(2.6) + 0.6, 0), V(4.3, 2.9, 0), 0.05);
  for (const sd of [-1, 1]) bar(s, STEEL, V(-3.2, keelY(-3.2), 0), V(-4.4, 3.2, sd * 0.3), 0.07);
  const steelMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, metalness: 0.7, roughness: 0.2, emissive: 0x9aa3ab, emissiveIntensity: 0.35 });
  const boat = s.mesh(steelMat);
  boat.position.set(0, 0, BZ);
  boat.rotation.y = 0.12;
  root.add(boat);

  // sparkles (little white stars) + a golden glint on the water while she shines
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 });
  const sparkGeo = new THREE.OctahedronGeometry(0.16, 0);
  const sparks: THREE.Mesh[] = [];
  const sparkAt = [...tops[0], ...tops[1], V(4.9, 3.0, 0), V(-4.4, 3.2, 0.3)];
  for (const v of sparkAt) {
    const m = new THREE.Mesh(sparkGeo, sparkMat);
    m.position.copy(v);
    m.visible = false;
    boat.add(m);
    sparks.push(m);
  }
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffe8a3, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const glint = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 6), glintMat);
  glint.rotation.x = -Math.PI / 2;
  glint.position.set(0.5, 0.07, -5);
  glint.visible = false;
  root.add(glint);

  F.solid(-SV_HW, SV_HW, WZ0, WZ1, 0.3); // the water: she can't walk in
  F.solid(-3.8, 3.8, BZ - 1.5, BZ + 1.5, 3.5);
  for (const x of [-6.5, 6.5]) F.solid(x - 1.0, x + 1.0, 3.95, 4.45, 0.5);

  let shine = 0;
  let t = 0;
  let shines = 0;
  const say = sayEvery(ctx, 25);
  const front = F.W(0, 1.7);
  const dbg: Record<string, unknown> = { at: [plot.x, plot.z], yaw: +plot.yaw.toFixed(2), front: xz(front), gem: xz(F.W(-5.2, 1.6)), removed: plot.removed, shines: 0 };
  return {
    things: [
      kit.diamondAt(ctx, `gem:${ctx.city()}:solfar`, F.W(-5.2, 1.6), gem),
      {
        object: boat,
        position: front,
        radius: 2.0,
        interact() {
          if (shine < 1) {
            shine = 3.5;
            shines++;
            dbg.shines = shines;
            [1568, 2093, 2637, 3136, 4186].forEach((f, i) => tone(f, i * 0.12, 0.6, 'sine', 0.05));
          }
          say(['É o Viajante do Sol!', 'Um barco feito de aço que brilha ao sol.']);
        },
        update(dt) {
          t += dt;
          if (shine > 0) shine = Math.max(0, shine - dt);
          const k = Math.min(1, shine) * (0.6 + 0.4 * Math.sin(t * 6));
          steelMat.emissiveIntensity = 0.35 + k * 0.9;
          sparkMat.opacity = k;
          glintMat.opacity = k * 0.55;
          glint.visible = shine > 0;
          sparks.forEach((m, i) => {
            m.visible = shine > 0;
            const sc = 0.6 + 0.6 * Math.max(0, Math.sin(t * 7 + i * 1.7));
            m.scale.setScalar(sc);
            m.rotation.y = t * 3;
          });
        },
      } satisfies Interactable,
    ],
    debug: dbg,
  };
}

/* ------------------------------------------------------------------ Gullfoss */

const GF_HW = 14;
const GF_HD = 11;

function waterTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#5fa8cf';
  g.fillRect(0, 0, 64, 128);
  for (let i = 0; i < 70; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.55)' : 'rgba(200,232,248,0.6)';
    g.fillRect(Math.random() * 64, Math.random() * 128, 1 + Math.random() * 3, 8 + Math.random() * 30);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function buildGullfoss(scene: THREE.Scene, obstacles: Obstacle[], plot: Plot, ctx: GameCtx, kit: CityKit, rng: () => number) {
  const root = plotRoot(scene, plot);
  const F = frame(plot, obstacles);
  const Z0 = -GF_HD; // back
  const Z1 = -7; // first fall
  const Z2 = -4; // second fall
  const Z3 = -0.6; // front of the gorge
  const Y1 = 6;
  const Y2 = 3.5;
  const ROCK = 0x5a5550;
  const ROCK_D = 0x47433f;
  const MOSS = 0x6f8f4e;
  const p = new Painter();
  // tiers (the falls drop over their front faces)
  p.box(ROCK, GF_HW * 2, Y1, Z1 - Z0, 0, Y1 / 2, (Z0 + Z1) / 2);
  p.box(ROCK_D, GF_HW * 2, Y2, Z2 - Z1, 0, Y2 / 2, (Z1 + Z2) / 2);
  // high cliffs on both sides of the falls, mossy tops and boulders
  for (const s of [-1, 1]) {
    p.box(ROCK, 6, 8.5, Z2 - Z0, s * 11, 4.25, (Z0 + Z2) / 2);
    p.box(MOSS, 6.2, 0.3, Z2 - Z0 + 0.2, s * 11, 8.6, (Z0 + Z2) / 2);
    for (let i = 0; i < 4; i++) p.ball(i % 2 ? ROCK_D : ROCK, 1.2 + rng() * 0.8, s * (9.5 + rng() * 3), 8.8, Z0 + 1.5 + i * 1.8, 0.7);
  }
  // left wall of the gorge (the gorge water runs out to the right); low rocky rim in front
  p.box(ROCK_D, 6, 4, Z3 - Z2, -11, 2, (Z2 + Z3) / 2);
  p.box(MOSS, 6.2, 0.25, Z3 - Z2 + 0.1, -11, 4.05, (Z2 + Z3) / 2);
  p.box(ROCK, GF_HW * 2, 0.9, 1.2, 0, 0.45, Z3 + 0.6);
  for (let i = 0; i < 10; i++) p.ball(rng() < 0.5 ? ROCK : ROCK_D, 0.5 + rng() * 0.4, -13 + i * 2.9, 0.9, Z3 + 0.6 + (rng() - 0.5) * 0.6, 0.6);
  // rocks breaking the falls' lips
  for (let i = 0; i < 5; i++) p.ball(ROCK_D, 0.5 + rng() * 0.3, -7 + i * 3.4, Y1 + 0.1, Z1 + 0.2, 0.5);
  for (let i = 0; i < 4; i++) p.ball(ROCK_D, 0.45, -5 + i * 2.8 + rng(), Y2 + 0.1, Z2 + 0.2, 0.5);
  // the mirante: wooden deck (painted on the ground), railing, a rock for the jewel
  const WOOD = 0x8a6440;
  p.box(WOOD, 18, 0.04, 5, 0, 0.03, 3.7);
  for (let z = 1.5; z < 6.2; z += 0.6) p.box(0x6e4f32, 18, 0.05, 0.05, 0, 0.04, z);
  for (let x = -9; x <= 9.01; x += 1.5) p.box(0x6b4a2b, 0.14, 1.1, 0.14, x, 0.55, 1.05);
  p.box(0x7a5c3a, 18.2, 0.1, 0.12, 0, 1.08, 1.05);
  p.box(0x7a5c3a, 18.2, 0.08, 0.08, 0, 0.6, 1.05);
  const gem = gemOnPlinth(root, F, p, 10.5, 4, 0x63e6be, 0x5a5550);
  const canyon = p.mesh();
  root.add(canyon);

  // —— water: flat runs scroll forward, the falls scroll down
  const texFlat = waterTexture();
  const texFall = waterTexture();
  texFall.repeat.set(4, 1);
  texFlat.repeat.set(4, 1);
  const flatMat = new THREE.MeshStandardMaterial({ map: texFlat, roughness: 0.2, metalness: 0.1 });
  const fallMat = new THREE.MeshStandardMaterial({ map: texFall, roughness: 0.4, emissive: 0x2a4a5c, emissiveIntensity: 0.4 });
  const plane = (w: number, h: number, mt: THREE.Material, x: number, y: number, z: number, flat: boolean, tilt = 0): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mt);
    m.position.set(x, y, z);
    if (flat) m.rotation.x = -Math.PI / 2;
    else m.rotation.x = tilt;
    root.add(m);
    return m;
  };
  plane(16, Z1 - Z0, flatMat, 0, Y1 + 0.03, (Z0 + Z1) / 2, true);
  plane(16, Y1 - Y2 + 0.1, fallMat, 0, (Y1 + Y2) / 2, Z1 + 0.15, false, -0.1);
  plane(16, Z2 - Z1, flatMat, 0, Y2 + 0.03, (Z1 + Z2) / 2, true);
  plane(11, Y2 + 0.05, fallMat, -1.5, Y2 / 2, Z2 + 0.15, false, -0.08);
  plane(GF_HW + 8, Z3 - Z2, flatMat, 3, 0.06, (Z2 + Z3) / 2, true); // x −8…14: runs out to the right

  // —— mist at the foot of each fall
  const mistMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.24, depthWrite: false });
  const mistGeo = new THREE.IcosahedronGeometry(1, 1);
  const mist: { m: THREE.Mesh; base: THREE.Vector3; ph: number }[] = [];
  for (let i = 0; i < 12; i++) {
    const low = i < 7;
    const base = low ? new THREE.Vector3(-6.5 + i * 1.7, 0.5, Z2 + 0.9) : new THREE.Vector3(-7 + (i - 7) * 3.5, Y2 + 0.5, Z1 + 0.9);
    const m = new THREE.Mesh(mistGeo, mistMat);
    m.position.copy(base);
    m.scale.setScalar(low ? 1.3 : 1.0);
    root.add(m);
    mist.push({ m, base, ph: rng() * 6 });
  }
  // —— the rainbow in the mist (shown when she comes to the mirante)
  const rainbow = new THREE.Group();
  const rbMats: THREE.MeshBasicMaterial[] = [];
  [0xff4d4d, 0xff9f40, 0xffe14d, 0x5fd35f, 0x4da6ff, 0x9b6bff].forEach((c, i) => {
    const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    rbMats.push(m);
    rainbow.add(new THREE.Mesh(new THREE.TorusGeometry(6 - i * 0.22, 0.11, 4, 32, Math.PI), m));
  });
  rainbow.position.set(-1, 0.3, Z2 + 1.4);
  rainbow.visible = false;
  root.add(rainbow);

  F.solid(-GF_HW, GF_HW, Z0, Z3 + 1.6, 9); // canyon + rim + railing: no walking in
  let bow = 0;
  let t = 0;
  let bows = 0;
  const say = sayEvery(ctx, 25);
  const view = F.W(0, 2.6);
  const dbg: Record<string, unknown> = { at: [plot.x, plot.z], yaw: +plot.yaw.toFixed(2), view: xz(view), gem: xz(F.W(10.5, 4)), removed: plot.removed, rainbows: 0 };
  return {
    things: [
      kit.diamondAt(ctx, `gem:${ctx.city()}:gullfoss`, F.W(10.5, 4), gem),
      {
        object: canyon,
        position: view,
        radius: 3.0,
        interact() {
          if (bow < 2) {
            bow = 9;
            bows++;
            dbg.rainbows = bows;
            waterRush(3.2);
          }
          say(['É a cascata de Gullfoss!', 'Olha, um arco-íris na água!']);
        },
        update(dt) {
          t += dt;
          texFall.offset.y += dt * 1.6;
          texFlat.offset.y -= dt * 0.5;
          for (const q of mist) {
            const k = (t * 0.3 + q.ph) % 1;
            q.m.position.set(q.base.x + Math.sin(t * 0.7 + q.ph) * 0.4, q.base.y + k * 1.4, q.base.z + k * 0.6);
            q.m.scale.setScalar((q.base.y < 1 ? 1.3 : 1) * (0.8 + k * 0.7));
          }
          mistMat.opacity = 0.2 + 0.05 * Math.sin(t * 1.3);
          if (bow > 0) bow = Math.max(0, bow - dt);
          const a = Math.min(1, bow / 1.5) * Math.min(1, (9 - bow) / 1.2);
          rainbow.visible = bow > 0;
          for (const m of rbMats) m.opacity = a * 0.6;
        },
      } satisfies Interactable,
    ],
    debug: dbg,
  };
}

/* ------------------------------------------------------------------ Harpa */

const HP_HW = 12;
const HP_HD = 10;

function buildHarpa(scene: THREE.Scene, obstacles: Obstacle[], plot: Plot, ctx: GameCtx, kit: CityKit, rng: () => number) {
  const root = plotRoot(scene, plot);
  const F = frame(plot, obstacles);
  paving(root, HP_HW * 2, HP_HD * 2, 0x6c737a);
  const FZ = 2.5; // the front facade
  const BZ = -8; // back
  const BX = 10;
  const H = 11;
  const CORE = 0x2b3038;
  const p = new Painter();
  p.box(CORE, BX * 2, H, FZ - BZ, 0, H / 2, (FZ + BZ) / 2);
  p.box(CORE, 11, 15, 5, -3.5, 7.5, BZ + 2.5); // taller hall at the back
  p.add(profileGeo([[FZ, H], [FZ - 2.5, H + 1.6], [BZ + 5, H + 1.6], [BZ + 5, H]], BX * 2), CORE, 0, 0, 0); // chamfered roof edge
  // the glass skin: hexagons of tinted glass (front + both sides + the tall hall front)
  const glass = new Painter();
  const glow: Painter[] = [new Painter(), new Painter(), new Painter()];
  const TINT = [0x2f6f80, 0x3c8ea0, 0x7fb7c4, 0xc9a646, 0x55a37a, 0x9ec9d6, 0x3c8ea0];
  const LIT = [0xff5e7e, 0xffa94d, 0xffe066, 0x69db7c, 0x4dd4ff, 0x748ffc, 0xda77f2];
  const R = 0.75;
  const DX = R * Math.sqrt(3);
  const DY = R * 1.5;
  const hexAt = (x: number, y: number, z: number, ry: number, out: number): void => {
    const ox = Math.sin(ry) * out;
    const oz = Math.cos(ry) * out;
    glass.add(new THREE.CircleGeometry(R * 0.93, 6), TINT[Math.floor(rng() * TINT.length)], x + ox * 0.04, y, z + oz * 0.04, ry, 0, Math.PI / 6);
    glow[Math.floor(rng() * 3)].add(new THREE.CircleGeometry(R * 0.85, 6), LIT[Math.floor(rng() * LIT.length)], x + ox * 0.09, y, z + oz * 0.09, ry, 0, Math.PI / 6);
  };
  for (let row = 0; row * DY + 0.8 < H - 0.4; row++) {
    const y = 0.8 + row * DY;
    const off = row % 2 ? DX / 2 : 0;
    for (let x = -BX + 0.7 + off; x < BX - 0.5; x += DX) {
      if (Math.abs(x) < 2.0 && y < 3.4) continue; // the doors
      hexAt(x, y, FZ, 0, 1);
    }
    for (const s of [-1, 1]) for (let z = BZ + 0.7 + off; z < FZ - 0.5; z += DX) hexAt(s * BX, y, z, s * (Math.PI / 2), 1);
  }
  for (let row = 0; row * DY + H + 0.9 < 14.6; row++) {
    const y = H + 0.9 + row * DY;
    const off = row % 2 ? DX / 2 : 0;
    for (let x = -8.4 + off; x < 1.5; x += DX) hexAt(x, y, BZ + 5, 0, 1);
  }
  // doors (glass, lighter) and a few steps
  p.box(0x9ec9d6, 3.6, 3.0, 0.08, 0, 1.5, FZ + 0.05);
  p.box(CORE, 0.1, 3.0, 0.1, 0, 1.5, FZ + 0.1);
  const gem = gemOnPlinth(root, F, p, 6, FZ + 3.6, 0xffa94d, 0x495057);
  const hall = p.mesh();
  root.add(hall);
  const glassMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, metalness: 0.55, roughness: 0.12, emissive: 0x1d4a5a, emissiveIntensity: 0.6 });
  const skin = glass.mesh(glassMat);
  skin.castShadow = false;
  root.add(skin);
  const glowMats = glow.map(() => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false }));
  glow.forEach((g, i) => {
    const m = g.mesh(glowMats[i]);
    m.castShadow = false;
    m.receiveShadow = false;
    root.add(m);
  });

  F.solid(-BX - 0.2, BX + 0.2, BZ - 0.2, FZ + 0.25, 16);

  let burst = 0;
  let t = 0;
  let plays = 0;
  const say = sayEvery(ctx, 25);
  const door = F.W(0, FZ + 1.8);
  const dbg: Record<string, unknown> = { at: [plot.x, plot.z], yaw: +plot.yaw.toFixed(2), door: xz(door), gem: xz(F.W(6, FZ + 3.6)), removed: plot.removed, plays: 0, night: 0 };
  return {
    things: [
      kit.diamondAt(ctx, `gem:${ctx.city()}:harpa`, F.W(6, FZ + 3.6), gem),
      {
        object: hall,
        position: door,
        radius: 2.0,
        interact() {
          if (burst < 1) {
            burst = 4.5;
            plays++;
            dbg.plays = plays;
            const chords = [
              [262, 330, 392],
              [349, 440, 523],
              [392, 494, 587],
              [523, 659, 784],
            ];
            chords.forEach((c, i) => {
              c.forEach((f, j) => tone(f, i * 0.55 + j * 0.06, 1.3, 'triangle', 0.05));
              tone(c[0] / 2, i * 0.55, 1.2, 'sine', 0.05);
            });
          }
          say(['É a Harpa, a sala de concertos!', 'Os vidros parecem favos de mel.']);
        },
        update(dt) {
          t += dt;
          if (burst > 0) burst = Math.max(0, burst - dt);
          const night = nightness(scene);
          dbg.night = +night.toFixed(2);
          const b = Math.min(1, burst);
          glowMats.forEach((m, i) => {
            const wave = 0.5 + 0.5 * Math.sin(t * 0.8 + i * 2.1);
            const fast = 0.5 + 0.5 * Math.sin(t * 7 + i * 2.1);
            const base = night * (0.45 + 0.5 * wave) + (1 - night) * 0.1 * wave;
            m.opacity = Math.max(base, b * (0.4 + 0.6 * fast));
          });
        },
      } satisfies Interactable,
    ],
    debug: dbg,
  };
}

/* ------------------------------------------------------------------ builder */

export function buildReiquiavique(scene: THREE.Scene, obstacles: Obstacle[], rng: () => number, ctx: GameCtx, world: World, kit: CityKit): Interactable[] {
  const things: Interactable[] = [];
  const debug: Record<string, unknown> = {};
  const spots: Record<string, { x: number; z: number }> = {};
  const failed: string[] = [];
  const G = plotGuards(world, obstacles);
  const away: { x: number; z: number; d: number }[] = [];
  const put = (id: string, hw: number, hd: number, ideal: number, build: (plot: Plot) => { things: Interactable[]; debug: Record<string, unknown> }, margin = 3): void => {
    const plot = pickPlot(world, obstacles, rng, hw, hd, { ideal, away, margin }) ?? pickPlot(world, obstacles, rng, hw, hd, { ideal, away: away.map((a) => ({ ...a, d: a.d * 0.6 })), margin: Math.min(margin, 2) });
    if (!plot) {
      failed.push(id);
      return;
    }
    G.guard(plot, hw, hd);
    const r = build(plot);
    things.push(...r.things);
    debug[id] = r.debug;
    spots[id] = { x: plot.x, z: plot.z };
    if (!spots.main) spots.main = spots[id];
    away.push({ x: plot.x, z: plot.z, d: 40 });
  };
  put('gullfoss', GF_HW, GF_HD, 100, (pl) => buildGullfoss(scene, obstacles, pl, ctx, kit, rng));
  put('hallgrimskirkja', HK_HW, HK_HD, 55, (pl) => buildHallgrimskirkja(scene, obstacles, pl, ctx, kit));
  put('harpa', HP_HW, HP_HD, 80, (pl) => buildHarpa(scene, obstacles, pl, ctx, kit, rng));
  put('solfar', SV_HW, SV_HD, 70, (pl) => buildSunVoyager(scene, obstacles, pl, ctx, kit), 6); // wide berth: the fisherman's pond
  G.release();
  if (failed.length) debug.failed = failed;
  kit.setDebug({ ...debug, spots, count: Object.keys(spots).filter((k) => k !== 'main').length });
  return things;
}
