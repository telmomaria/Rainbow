import * as THREE from 'three';
import { audioContext, tone } from './audio';
import { flagTexture } from './flags';
import type { GameCtx } from './gamectx';
import { clearCityLamps, gemMesh, mat } from './places';
import { towerClimb } from './landmarks';
import { setGroundHeight } from './spawn';
import type { Interactable, Obstacle, World } from './world';

/**
 * Estados Unidos landmarks (original names — never ship real brand names):
 *  - Estátua da Liberdade — pedestal + figura verde com coroa e tocha (US1)
 *  - Ponte do Pacífico — ponte suspensa laranja sobre um rio, entre dois montes; passa-se a pé ou de carro (US2)
 *  - Niagara Falls — Horseshoe Falls (ferradura) + American Falls, névoa, arco-íris, barco de passeio, miradouro (US3)
 *  - Hotel das Fontes — lago + fontes dançantes + fachada de hotel (US4)
 *    Inspired by Bellagio fountains (Las Vegas) but original IP — not Caesars / Bellagio brands.
 *
 * Fixed spots so a child (and QA) can find them; clearArea removes placeholder buildings.
 */

/** World centres of each attraction (meters). */
/** Off the road grid (roads at x∈{-80,0}, z∈{-70,0,75}) so silhouettes aren't buried in asphalt. */
export const USA_SPOTS = {
  statue: { x: 50, z: -115 },
  bridge: { x: -115, z: 36 },
  niagara: { x: 112, z: -104 }, // the overlook (the falls stand on the north edge of the map, behind it)
  palace: { x: -45, z: -120 },
} as const;

/**
 * Valley of the Ponte do Pacífico (Telmo 2026-11-28): the river runs west along z = riverZ from a spring pond at
 * x = springX to the map edge; two hills face each other across it and the deck (top at deckY) joins their tops.
 * The road up each hill is the bridge axis x (half-width BRIDGE.half, rails just outside), joining the z = 0 / z = 75 roads.
 */
export const BRIDGE = { x: -115, riverZ: 36, deckY: 4, half: 3.75, springX: -98 } as const;
/** Hill profile (m): water half-width, top of the bank, plateau end, foot (distances from the river centre line);
 *  plateau half-width and foot half-width across the road. */
const VALLEY = { river: 6.5, bankTop: 11, ridge: 19, foot: 32, plateauHalf: 9, footHalf: 27 } as const;

const smooth01 = (t: number): number => {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
};

/** Height of the two hills at (x, z) — 0 in the river and off the hills. */
function hillHeight(x: number, z: number): number {
  const ax = Math.abs(x - BRIDGE.x);
  const d = Math.abs(z - BRIDGE.riverZ);
  if (ax >= VALLEY.footHalf || d >= VALLEY.foot || d <= VALLEY.river) return 0;
  const a = ax <= VALLEY.plateauHalf ? 1 : smooth01(1 - (ax - VALLEY.plateauHalf) / (VALLEY.footHalf - VALLEY.plateauHalf));
  let b: number;
  if (d < VALLEY.bankTop) b = smooth01((d - VALLEY.river) / (VALLEY.bankTop - VALLEY.river)); // steep bank (behind the blockers)
  else if (d <= VALLEY.ridge) b = 1; // flat hilltop
  else {
    // the road ramp: mostly straight (gentle, ~26 %), eased at both ends
    const t = (VALLEY.foot - d) / (VALLEY.foot - VALLEY.ridge);
    b = 0.5 * t + 0.5 * smooth01(t);
  }
  // rounder hills: a crown rises on both sides of the road (the road runs through the saddle between them)
  const crown = 1.8 * smooth01((ax - 4.5) / 5) * (1 - smooth01((ax - 11) / (VALLEY.footHalf - 11)));
  return (BRIDGE.deckY * a + crown) * b;
}

/** Walking / driving height in the valley (hills + bridge deck); null = outside it (flat city ground). */
export function valleyHeight(x: number, z: number): number | null {
  const ax = Math.abs(x - BRIDGE.x);
  const d = Math.abs(z - BRIDGE.riverZ);
  if (ax >= VALLEY.footHalf || d >= VALLEY.foot) return null;
  if (ax < BRIDGE.half + 0.3 && d < VALLEY.bankTop + 0.5) return BRIDGE.deckY; // on the deck
  return hillHeight(x, z);
}

/** Soft ripples for the river (scrolled every frame so the water flows). */
function waterTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 64, 64);
  g.strokeStyle = 'rgba(150,200,255,0.9)';
  g.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    const y = 6 + i * 13;
    g.beginPath();
    for (let x = 0; x <= 64; x += 4) g.lineTo(x, y + Math.sin((x / 64) * Math.PI * 2 + i) * 3);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Round soft-edged white blob (alpha falls off to 0 at the rim) — fog patches without hard edges. */
function softBlobTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/**
 * Niagara Falls (US3) on the north edge, east of the statue: lips at z = lipZ (American Falls x amX0..amX1, Horseshoe =
 * U of radius hsR round (hsX, hsZ)); the plateau behind is `top` m high; the river below runs to the bank at bankZ;
 * the overlook deck juts out over the water; nothing is built / spawns between the edge and plazaZ.
 */
const NIAGARA = {
  x0: 78,
  x1: 150,
  top: 12,
  lipZ: -124,
  amX0: 90,
  amX1: 106,
  hsX: 124,
  hsZ: -131,
  hsR: 9,
  bankZ: -100,
  plazaZ: -93,
  deck: { minX: 107, maxX: 117, minZ: -108, maxZ: -100 },
  overlook: { x: 112, z: -104 },
  boatA: { x: 141, z: -108.5 },
  boatB: { x: 126, z: -118.5 },
} as const;
const NIAGARA_GEM = 'gem:usa:niagara';

type V2 = { x: number; z: number };

/** Unit normal of a lip polyline at point i, pointing to the right of the walking direction (into the basin). */
function lipNormal(pts: V2[], i: number): V2 {
  const a = pts[Math.max(0, i - 1)];
  const b = pts[Math.min(pts.length - 1, i + 1)];
  const nx = -(b.z - a.z);
  const nz = b.x - a.x;
  const l = Math.hypot(nx, nz) || 1;
  return { x: nx / l, z: nz / l };
}

/** A curtain of falling water hanging from a lip: rolls over the brink, bulges out a little, lands in the river. */
function curtainGeometry(pts: V2[], top: number): THREE.BufferGeometry {
  const rows = [
    { y: top + 0.08, o: 0.1, v: 1 },
    { y: top - 0.9, o: 0.8, v: 0.92 },
    { y: top * 0.5, o: 1.4, v: 0.5 },
    { y: 0.15, o: 1.8, v: 0 },
  ];
  const pos: number[] = [];
  const uv: number[] = [];
  let u = 0;
  pts.forEach((p, i) => {
    if (i > 0) u += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
    const n = lipNormal(pts, i);
    for (const r of rows) {
      pos.push(p.x + n.x * r.o, r.y, p.z + n.z * r.o);
      uv.push(u / 5, (r.v * top) / 6);
    }
  });
  const idx: number[] = [];
  const R = rows.length;
  for (let i = 0; i < pts.length - 1; i++) {
    for (let r = 0; r < R - 1; r++) {
      const a = i * R + r;
      const b = (i + 1) * R + r;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** A flat band of foam on the river along a lip, from d0 to d1 m out from it. */
function foamGeometry(pts: V2[], d0: number, d1: number, y: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  let u = 0;
  pts.forEach((p, i) => {
    if (i > 0) u += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
    const n = lipNormal(pts, i);
    pos.push(p.x + n.x * d0, y, p.z + n.z * d0, p.x + n.x * d1, y, p.z + n.z * d1);
    uv.push(u / 4, 0, u / 4, (d1 - d0) / 4);
  });
  const idx: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = i * 2;
    idx.push(a, a + 2, a + 1, a + 2, a + 3, a + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Vertical white / pale-blue streaks (scrolled down every frame). */
function fallingTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(200,236,255,0.92)';
  g.fillRect(0, 0, 64, 128);
  for (let i = 0; i < 46; i++) {
    const x = (i * 37) % 64;
    const w = 1 + (i % 3);
    const y = (i * 53) % 128;
    const h = 30 + ((i * 29) % 70);
    g.fillStyle = i % 3 === 0 ? 'rgba(130,200,240,0.85)' : 'rgba(255,255,255,0.95)';
    g.fillRect(x, y, w, h);
    if (y + h > 128) g.fillRect(x, y - 128, w, h);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Bubbly white foam with see-through gaps. */
function foamTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(255,255,255,${0.55 + (i % 4) * 0.1})`;
    g.beginPath();
    g.arc((i * 23) % 64, (i * 41) % 64, 2 + (i % 5), 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Canada's flag (red–white–red, simplified red maple leaf) — only used at the falls. */
function canadaFlag(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 300;
  c.height = 150;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 300, 150);
  g.fillStyle = '#d52b1e';
  g.fillRect(0, 0, 75, 150);
  g.fillRect(225, 0, 75, 150);
  // maple leaf: 11 points (simplified), centred at (150, 75)
  const leaf = [
    [0, -52], [10, -32], [24, -38], [20, -12], [40, -22], [34, -6], [48, 2], [22, 14], [26, 30], [4, 24], [4, 50],
    [-4, 50], [-4, 24], [-26, 30], [-22, 14], [-48, 2], [-34, -6], [-40, -22], [-20, -12], [-24, -38], [-10, -32],
  ];
  g.beginPath();
  leaf.forEach(([x, y], i) => (i ? g.lineTo(150 + x, 75 + y) : g.moveTo(150 + x, 75 + y)));
  g.closePath();
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function addBox(
  g: THREE.Object3D,
  m: THREE.Material,
  sx: number,
  sy: number,
  sz: number,
  x: number,
  y: number,
  z: number,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}

function addCyl(
  g: THREE.Object3D,
  m: THREE.Material,
  rTop: number,
  rBot: number,
  h: number,
  x: number,
  y: number,
  z: number,
  seg = 12,
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  g.add(mesh);
  return mesh;
}

function addCone(g: THREE.Object3D, m: THREE.Material, r: number, h: number, x: number, y: number, z: number, seg = 12): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  g.add(mesh);
  return mesh;
}

function diamondPickup(ctx: GameCtx, key: string, at: THREE.Vector3, mesh: THREE.Object3D): Interactable {
  const taken = () => ctx.flag(key) > 0;
  if (taken()) mesh.visible = false;
  return {
    object: mesh,
    position: at.clone(),
    radius: 2.4,
    interact() {
      if (taken()) return;
      ctx.setFlag(key, 1);
      mesh.visible = false;
      ctx.addDiamond();
      [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, i * 0.07, 0.22, 'triangle', 0.07));
      ctx.say(['Três joias especiais! Guarda-as bem!']);
    },
  };
}

export class UsaLandmarks {
  readonly things: Interactable[] = [];
  readonly spots = { ...USA_SPOTS };
  private time = 0;
  private readonly fountainJets: THREE.Mesh[] = [];
  // Niagara Falls (buildNiagara / updateNiagara)
  private readonly niagaraTex: { fall?: THREE.Texture; foam?: THREE.Texture; upper?: THREE.Texture; lower?: THREE.Texture } = {};
  private readonly mist: { s: THREE.Sprite; base: THREE.Vector3; ph: number; rate: number; big: number }[] = [];
  private readonly rainbowMats: THREE.MeshBasicMaterial[] = [];
  private rainbow: THREE.Group | null = null;
  private boat: THREE.Group | null = null;
  private boatHeading = Math.atan2(-(NIAGARA.boatB.x - NIAGARA.boatA.x), -(NIAGARA.boatB.z - NIAGARA.boatA.z));
  private mistBurst = 0;
  private roar: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private niagaraGem = { x: 0, z: 0 };
  private fogSheets: THREE.Mesh[] = [];
  private bridgeGroup: THREE.Group | null = null;
  private waterTex: THREE.Texture | null = null;
  private pondTex: THREE.Texture | null = null;
  /** Keeps every later plot (fair, shops, props, stops…) off the valley while the city is built; main drops it after. */
  readonly guard: Obstacle = { minX: -152, maxX: -86, minZ: 4.5, maxZ: 70.5 };
  /** No-spawn zone: no coins / question people / cats walk on the hills or the river (only the deck coins). */
  readonly zone: Obstacle = { minX: -152, maxX: -86, minZ: 4, maxZ: 68 };
  /** Niagara Falls: keeps later plots off the falls, the river and the plaza in front of the overlook (main drops it after). */
  readonly niagaraGuard: Obstacle = { minX: NIAGARA.x0 - 2, maxX: 152, minZ: -152, maxZ: NIAGARA.plazaZ };
  /** No-spawn zone over the falls, the river and the overlook deck. */
  readonly niagaraZone: Obstacle = { minX: NIAGARA.x0 - 2, maxX: 152, minZ: -152, maxZ: NIAGARA.bankZ + 1 };
  /** A few coins along the bridge deck (placed by main once the coins exist). */
  readonly deckCoins = [-6, -3, 0, 3, 6].map((dz) => ({ x: BRIDGE.x, z: BRIDGE.riverZ + dz }));

  constructor(
    scene: THREE.Scene,
    _obstacles: Obstacle[],
    world: World,
    private readonly ctx: GameCtx,
    private readonly daylight: () => number,
  ) {
    this.buildStatue(scene, world);
    this.buildBridge(scene, world);
    this.buildNiagara(scene, world);
    this.buildPalace(scene, world);
  }

  /** Estátua da Liberdade: pedestal em degraus + figura verde coerente (coroa, tocha e tábua ligadas). */
  private buildStatue(scene: THREE.Scene, world: World): void {
    const at = USA_SPOTS.statue;
    // clear the whole island, but only the pedestal + the stairs block her (the foot of the stairs must be reachable)
    world.clearArea({ minX: at.x - 10, maxX: at.x + 10, minZ: at.z - 12, maxZ: at.z + 12 }, 2.5);
    world.obstacles.push({ minX: at.x - 4.1, maxX: at.x + 4.1, minZ: at.z - 4.1, maxZ: at.z + 4.1, height: 5.3 });
    world.obstacles.push({ minX: at.x - 1.9, maxX: at.x + 1.9, minZ: at.z + 4, maxZ: at.z + 10.5, height: 5.3 });
    const g = new THREE.Group();
    g.position.set(at.x, 0, at.z);
    g.userData.landmark = 'statue';
    scene.add(g);

    const stone = mat(0xd0d4dc);
    const stoneDark = mat(0xa8aeb8);
    // island (water ring + grass) — flat discs, not a slanted ramp
    addCyl(g, mat(0x4dabf7), 10.5, 10.5, 0.2, 0, 0.08, 0, 28);
    addCyl(g, mat(0x8ce99a), 9.2, 9.2, 0.22, 0, 0.22, 0, 28);
    // stepped pedestal
    addBox(g, stoneDark, 8.0, 1.0, 8.0, 0, 0.75, 0);
    addBox(g, stone, 6.6, 2.2, 6.6, 0, 2.35, 0);
    addBox(g, stoneDark, 5.2, 1.8, 5.2, 0, 4.35, 0);
    // front stairs: lowest tread out on the grass (+z, the side she arrives from), top tread level with the terrace
    // (y 5.25) at the pedestal's edge. Solid treads from the ground + stepped side walls.
    const TERRACE_Y = 5.25;
    const STEPS = 12;
    const RUN = 0.65;
    const STAIR_OUT = 10.4; // outer edge of the lowest tread
    const climbSteps: THREE.Vector3[] = [];
    for (let i = 0; i < STEPS; i++) {
      const yTop = ((i + 1) / STEPS) * TERRACE_Y;
      const zc = STAIR_OUT - i * RUN - RUN / 2;
      addBox(g, stone, 3.2, yTop, RUN, 0, yTop / 2, zc);
      addBox(g, stoneDark, 0.25, yTop + 0.55, RUN, -1.72, (yTop + 0.55) / 2, zc);
      addBox(g, stoneDark, 0.25, yTop + 0.55, RUN, 1.72, (yTop + 0.55) / 2, zc);
      climbSteps.push(new THREE.Vector3(at.x, yTop, at.z + zc));
    }
    // terrace railing (gap in the front rail where the stairs arrive)
    for (const dx of [-2.3, 2.3]) addBox(g, stoneDark, 0.18, 0.75, 4.4, dx, 5.7, 0);
    addBox(g, stoneDark, 4.4, 0.75, 0.18, 0, 5.7, -2.3);
    for (const dx of [-1.95, 1.95]) addBox(g, stoneDark, 0.7, 0.75, 0.18, dx, 5.7, 2.3);

    // —— figura verde (hierarquia: corpo → braços → tocha/tábua → cabeça → coroa) ——
    const copper = mat(0x40c057);
    const copperDark = mat(0x2f9e44);
    const copperLight = mat(0x51cf66);
    const gold = mat(0xffe066);
    const figure = new THREE.Group();
    figure.position.set(0, 5.25, 0); // feet on terrace
    g.add(figure);

    // robe hem + draped body (reads as a person, not a lone cylinder)
    addCyl(figure, copperDark, 1.55, 1.85, 0.55, 0, 0.28, 0.08, 14);
    addCyl(figure, copper, 1.05, 1.65, 4.8, 0, 2.85, 0.05, 14);
    for (const [fx, fz] of [
      [-0.55, 0.55],
      [0.55, 0.5],
      [-0.35, -0.55],
      [0.4, -0.5],
    ] as const) {
      addBox(figure, copperDark, 0.35, 3.6, 0.22, fx, 2.6, fz);
    }
    // torso / shoulders
    addCyl(figure, copperLight, 0.9, 1.1, 1.7, 0, 5.85, 0, 12);
    addBox(figure, copper, 2.35, 0.55, 1.05, 0, 6.65, 0);

    // left arm cradles tablet against the front of the torso
    const leftArm = new THREE.Group();
    leftArm.position.set(-1.15, 6.45, 0.35);
    figure.add(leftArm);
    addCyl(leftArm, copper, 0.3, 0.36, 1.5, 0, -0.55, 0.1, 8); // upper arm down
    const leftFore = addCyl(leftArm, copper, 0.26, 0.3, 1.4, 0.15, -1.5, 0.55, 8);
    leftFore.rotation.x = 1.05;
    addCyl(leftArm, copper, 0.34, 0.36, 0.42, 0.2, -1.85, 1.15, 8); // hand
    const tablet = addBox(leftArm, mat(0xe9fac8), 0.2, 1.95, 1.3, 0.45, -1.55, 1.25);
    tablet.rotation.y = 0.25;
    for (const ly of [-0.5, -0.15, 0.2, 0.5] as const) {
      addBox(tablet, mat(0x82c91e), 0.05, 0.08, 0.95, 0.11, ly, 0);
    }

    // right arm raised high (almost vertical, a little out to the side) — torch is a continuous child of the arm
    const rightArm = new THREE.Group();
    rightArm.position.set(1.1, 6.6, 0.1);
    rightArm.rotation.z = -0.28;
    figure.add(rightArm);
    addCyl(rightArm, copper, 0.28, 0.34, 3.8, 0, 1.9, 0, 8);
    addCyl(rightArm, copper, 0.4, 0.42, 0.55, 0, 3.9, 0, 8); // fist
    // torch: handle → cup → flame (no gaps)
    addCyl(rightArm, copperDark, 0.14, 0.14, 0.5, 0, 4.3, 0, 6);
    addCyl(rightArm, copper, 0.58, 0.42, 0.6, 0, 4.8, 0, 8);
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.62, 1.4, 8),
      new THREE.MeshStandardMaterial({ color: 0xffe066, emissive: 0xff922b, emissiveIntensity: 1.7 }),
    );
    flame.position.set(0, 5.55, 0);
    flame.castShadow = true;
    rightArm.add(flame);

    // neck + head + 7-ray crown seated on the head (band overlaps the skull)
    addCyl(figure, copper, 0.42, 0.52, 0.65, 0, 7.2, 0, 10);
    const head = new THREE.Group();
    head.position.set(0, 8.05, 0);
    figure.add(head);
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.8, 14, 12), copper);
    headMesh.castShadow = true;
    head.add(headMesh);
    addCyl(head, copperDark, 0.65, 0.7, 0.4, 0, 0.1, -0.3, 10); // hair bun
    addCone(head, copperDark, 0.12, 0.28, 0, 0.05, 0.72, 6).rotation.x = Math.PI / 2;
    for (const ex of [-0.22, 0.22] as const) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), mat(0x212529));
      eye.position.set(ex, 0.12, 0.68);
      head.add(eye);
    }
    const crown = new THREE.Group();
    crown.position.set(0, 0.38, 0); // band sits into the top of the head
    head.add(crown);
    addCyl(crown, gold, 0.78, 0.85, 0.28, 0, 0, 0, 14);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 - Math.PI / 2;
      const spike = addCone(crown, gold, 0.14, 1.35, Math.cos(a) * 0.78, 0.75, Math.sin(a) * 0.78, 6);
      spike.rotation.x = Math.sin(a) * 0.35;
      spike.rotation.z = -Math.cos(a) * 0.35;
    }

    // jewel on a little pedestal on the terrace, beside where she stands
    addBox(g, stone, 0.6, 0.5, 0.6, 1.4, TERRACE_Y + 0.25, 1.9);
    const gem = gemMesh(0x3bc9ff, 1.4);
    gem.position.set(1.4, TERRACE_Y + 0.95, 1.9);
    g.add(gem);

    // climb the front stairs to the terrace at the statue's feet (same as the other ex-líbris: towerClimb —
    // on the terrace drag / ←→ turns the view, trying to walk = jewel first, then down the stairs)
    const foot = new THREE.Vector3(at.x, 0, at.z + STAIR_OUT + 0.9);
    const top = new THREE.Vector3(at.x - 1.4, TERRACE_Y, at.z + 1.9);
    climbSteps.push(new THREE.Vector3(at.x, TERRACE_Y, at.z + 2.1));
    this.things.push(
      towerClimb({
        ctx: this.ctx,
        object: g,
        foot,
        top,
        steps: climbSteps,
        gem,
        gemKey: 'gem:usa:liberdade',
        sayTop: ['Aos pés da Estátua da Liberdade!'],
        sayGem: ['Três joias especiais! Guarda-as bem!'],
        interactAt: foot,
        radius: 5,
        vista: { fromX: top.x, fromZ: top.z + 0.6, h: TERRACE_Y + 2.6, x: at.x, z: at.z + 75, lookY: 2 },
      }),
    );
  }

  /**
   * Ponte do Pacífico (Telmo 2026-11-28): dois montes relvados frente a frente, um rio a correr entre eles e a ponte
   * suspensa laranja de cimo a cimo. Uma estrada sobe cada monte desde as ruas z = 0 e z = 75, por isso ela passa a
   * pé ou de carro. O rio não se pode pisar (blocos baixos nas margens); só se atravessa pela ponte.
   */
  private buildBridge(scene: THREE.Scene, world: World): void {
    const B = BRIDGE;
    const H = B.deckY;
    // the whole block west of the x = -80 road, between the z = 0 and z = 75 roads, becomes the valley
    world.clearArea({ minX: -152, maxX: -86, minZ: 4, maxZ: 71 }, 1);
    clearCityLamps({ minX: B.x - 11, maxX: B.x + 11, minZ: 3, maxZ: 72 }, world.obstacles);
    world.obstacles.push(this.guard);

    // --- the two hills (one displaced grid each), coloured from the city grass up to a greener top + earthy banks ---
    const groundCol = ((world.ground.material as THREE.MeshStandardMaterial).color ?? new THREE.Color(0x86cf6a)).clone();
    const green = new THREE.Color(0x5fb84f);
    const earth = new THREE.Color(0xa8865a);
    const hillMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
    const walk: THREE.Object3D[] = [];
    for (const side of [-1, 1]) {
      const len = VALLEY.foot;
      const geo = new THREE.PlaneGeometry(VALLEY.footHalf * 2, len, 36, 32);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position as THREE.BufferAttribute;
      const cols = new Float32Array(pos.count * 3);
      const c = new THREE.Color();
      for (let i = 0; i < pos.count; i++) {
        const x = B.x + pos.getX(i);
        const z = B.riverZ + side * (len / 2 + pos.getZ(i));
        const h = hillHeight(x, z);
        pos.setXYZ(i, x, h + 0.05, z);
        const d = Math.abs(z - B.riverZ);
        c.copy(groundCol).lerp(green, Math.min(1, (h / H) * 1.4));
        if (d < VALLEY.bankTop) c.lerp(earth, THREE.MathUtils.clamp((VALLEY.bankTop - d) / 3, 0, 0.85));
        cols.set([c.r, c.g, c.b], i * 3);
      }
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      // the S grid is mirrored in z: flip its winding so it faces up
      if (side < 0) {
        const idx = geo.index!;
        for (let i = 0; i < idx.count; i += 3) {
          const a = idx.getX(i + 1);
          idx.setX(i + 1, idx.getX(i + 2));
          idx.setX(i + 2, a);
        }
      }
      geo.computeVertexNormals();
      const hill = new THREE.Mesh(geo, hillMat);
      hill.receiveShadow = true;
      scene.add(hill);
      walk.push(hill);

      // road up the hill: from the street kerb to the deck, following the slope (+ a dashed centre line)
      const z0 = side < 0 ? 4 : B.riverZ + VALLEY.bankTop - 0.5;
      const z1 = side < 0 ? B.riverZ - VALLEY.bankTop + 0.5 : 71;
      const road = new THREE.PlaneGeometry(B.half * 2 - 0.2, z1 - z0, 1, 40);
      road.rotateX(-Math.PI / 2);
      const rp = road.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < rp.count; i++) {
        const x = B.x + rp.getX(i);
        const z = (z0 + z1) / 2 + rp.getZ(i);
        rp.setXYZ(i, x, hillHeight(B.x, z) + 0.09, z);
      }
      road.computeVertexNormals();
      const roadMesh = new THREE.Mesh(road, new THREE.MeshStandardMaterial({ color: 0x6c6f78 }));
      roadMesh.receiveShadow = true;
      scene.add(roadMesh);
      walk.push(roadMesh);
      const dash = mat(0xffe066);
      for (let z = z0 + 1.5; z < z1 - 2; z += 4) {
        const zc = z + 0.75;
        const slope = (hillHeight(B.x, z + 1.5) - hillHeight(B.x, z)) / 1.5;
        const m = addBox(scene, dash, 0.22, 0.02, 1.5, B.x, hillHeight(B.x, zc) + 0.11, zc);
        m.rotation.x = -Math.atan(slope);
        m.castShadow = false;
      }
      // a few round trees on the slopes (off the road), each a small solid
      for (const [dx, dd] of [
        [-15, 22],
        [13, 25],
        [-19, 15],
        [18, 17],
      ] as const) {
        const x = B.x + dx * (side < 0 ? 1 : -1);
        const z = B.riverZ + side * dd;
        const y = hillHeight(x, z);
        addCyl(scene, mat(0x8b5a2b), 0.22, 0.3, 1.6, x, y + 0.8, z, 7);
        const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6, 0), mat(0x3f9a3a));
        crown.position.set(x, y + 2.6, z);
        crown.castShadow = true;
        scene.add(crown);
        world.obstacles.push({ minX: x - 0.4, maxX: x + 0.4, minZ: z - 0.4, maxZ: z + 0.4 });
      }
    }

    // --- the river: flowing water from a little spring pond (east) to the edge of the map (west) ---
    const riverLen = B.springX + 160;
    const tex = waterTexture();
    tex.repeat.set(riverLen / 7, 2);
    this.waterTex = tex;
    const river = new THREE.Mesh(
      new THREE.PlaneGeometry(riverLen, VALLEY.river * 2 + 1),
      new THREE.MeshStandardMaterial({ color: 0x4dabf7, map: tex, roughness: 0.35, metalness: 0.1 }),
    );
    river.rotation.x = -Math.PI / 2;
    river.position.set(-160 + riverLen / 2, 0.12, B.riverZ);
    scene.add(river);
    const pondTex = tex.clone();
    pondTex.repeat.set(2, 2);
    this.pondTex = pondTex;
    const pond = new THREE.Mesh(new THREE.CircleGeometry(7.5, 28), new THREE.MeshStandardMaterial({ color: 0x4dabf7, map: pondTex, roughness: 0.35 }));
    pond.rotation.x = -Math.PI / 2;
    pond.position.set(B.springX, 0.13, B.riverZ);
    scene.add(pond);
    // stones round the spring, sandy edges along the flat banks west of the hills
    const stone = mat(0xb7b2a8);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      if (Math.cos(a) < -0.8) continue; // the river leaves the pond westwards
      const rr = 7.6 + (i % 3) * 0.3;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55 + (i % 4) * 0.15, 0), stone);
      rock.position.set(B.springX + Math.cos(a) * rr, 0.2, B.riverZ + Math.sin(a) * rr);
      rock.rotation.set(i, i * 2, 0);
      scene.add(rock);
    }
    for (const zs of [-1, 1]) {
      const x0 = -160;
      const x1 = B.x - VALLEY.footHalf + 2;
      addBox(scene, mat(0xd8c49a), x1 - x0, 0.22, 1.1, (x0 + x1) / 2, 0.11, B.riverZ + zs * (VALLEY.river + 0.4)).castShadow = false;
    }

    // the river can't be entered: low blocks along both banks (the camera passes over them); the deck is the gap
    const r = VALLEY.river + 0.6;
    const bank = VALLEY.bankTop - 1;
    const low = 0.3;
    world.obstacles.push(
      { minX: -170, maxX: B.x - VALLEY.footHalf, minZ: B.riverZ - r, maxZ: B.riverZ + r, height: low },
      { minX: B.x - VALLEY.footHalf, maxX: B.x - B.half, minZ: B.riverZ - bank, maxZ: B.riverZ + bank, height: low },
      { minX: B.x + B.half, maxX: B.springX + 8, minZ: B.riverZ - bank, maxZ: B.riverZ + bank, height: low },
    );

    // --- the bridge itself (built along local X, turned so it runs north–south over the river) ---
    const g = new THREE.Group();
    g.position.set(B.x, 0, B.riverZ);
    g.rotation.y = -Math.PI / 2; // local +X → world +Z
    g.userData.landmark = 'bridge';
    scene.add(g);
    this.bridgeGroup = g;
    const rust = mat(0xe8590c);
    const rustDark = mat(0xd9480f);
    const steel = mat(0x868e96);
    const span = VALLEY.bankTop + 0.5; // half-length of the deck: it rests on both hilltops
    const deck = addBox(g, steel, span * 2, 0.5, B.half * 2 + 0.7, 0, H - 0.23, 0);
    addBox(g, mat(0x5c5f66), span * 2, 0.04, B.half * 2 - 0.2, 0, H + 0.03, 0).castShadow = false; // asphalt
    walk.push(deck);
    for (let i = -Math.floor(span / 2); i <= Math.floor(span / 2); i++) addBox(g, mat(0xffe066), 1.2, 0.02, 0.22, i * 2, H + 0.06, 0).castShadow = false;
    for (const z of [-1, 1]) addBox(g, rust, span * 2, 1.0, 0.2, 0, H + 0.5, z * (B.half + 0.2));
    // piers in the water and the two Art-Deco towers on them
    const towerX = VALLEY.river + 0.5;
    const legZ = B.half + 0.9;
    const topY = H + 12;
    let firstTower: THREE.Object3D | null = null;
    for (const tx of [-towerX, towerX]) {
      addBox(g, mat(0x9aa0a8), 2.6, H + 0.3, legZ * 2 + 2, tx, (H - 0.3) / 2, 0);
      const tower = new THREE.Group();
      tower.position.set(tx, 0, 0);
      g.add(tower);
      firstTower ??= tower;
      for (const z of [-legZ, legZ]) addBox(tower, rust, 1.0, topY - H + 0.6, 1.0, 0, (topY + H - 0.6) / 2, z);
      for (const y of [H + 9.3, topY]) addBox(tower, rustDark, 0.9, 0.8, legZ * 2 + 0.8, 0, y, 0);
      addBox(tower, rust, 1.3, 0.9, legZ * 2 + 1.2, 0, topY + 0.8, 0);
    }
    // main cables: anchor on the hilltop → tower top → sag to the middle → tower top → anchor (one tube each)
    const anchorX = span + 4;
    const cableY = (x: number): number => {
      const ax = Math.abs(x);
      if (ax >= towerX) return topY - ((ax - towerX) / (anchorX - towerX)) * (topY - (H + 0.8));
      return H + 1.6 + (topY - H - 1.6) * (ax / towerX) ** 2;
    };
    for (const z of [-legZ, legZ]) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 40; i++) {
        const x = -anchorX + (i / 40) * anchorX * 2;
        pts.push(new THREE.Vector3(x, cableY(x), z));
      }
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.11, 5), rust));
      for (let x = -span + 1; x <= span - 1; x += 1.5) {
        const hh = cableY(x) - (H + 1.0);
        if (hh > 0.3) addCyl(g, rustDark, 0.035, 0.035, hh, x, H + 1.0 + hh / 2, z, 4).castShadow = false;
      }
      for (const x of [-anchorX, anchorX]) addBox(g, mat(0x9aa0a8), 1.8, 1.6, 1.4, x, H + 0.6, z);
    }
    // anchor blocks are solid (beside the road, on the hilltops)
    for (const lx of [-anchorX, anchorX]) {
      for (const lz of [-legZ, legZ]) {
        const wx = B.x - lz;
        const wz = B.riverZ + lx;
        world.obstacles.push({ minX: wx - 0.8, maxX: wx + 0.8, minZ: wz - 1, maxZ: wz + 1, height: H + 1.4 });
      }
    }

    // soft fog banks over the water that thin when she is on the bridge (US2)
    this.fogSheets = [];
    const fogTex = softBlobTexture();
    for (const [x, z] of [
      [-3, -9],
      [3, 9],
    ] as const) {
      const fog = new THREE.Mesh(
        new THREE.PlaneGeometry(10, 3.5),
        new THREE.MeshBasicMaterial({ color: 0xf1f3f5, map: fogTex, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }),
      );
      fog.position.set(x, H - 1.2, z);
      fog.rotation.x = -0.4;
      g.add(fog);
      this.fogSheets.push(fog);
    }

    // her feet / the car / coins / creatures follow the hills and the deck (only here; flat elsewhere)
    const h0 = world.heightAt;
    world.heightAt = (x, z) => valleyHeight(x, z) ?? h0?.(x, z) ?? 0;
    setGroundHeight((x, z) => valleyHeight(x, z) ?? 0);
    world.walkable = world.walkable ?? [];
    world.walkable.push(...walk);

    this.things.push({
      object: firstTower ?? g,
      position: new THREE.Vector3(B.x, 0, B.riverZ),
      radius: 4,
      interact: () => {
        this.ctx.say(['Estás na Ponte Golden Gate! Lá em baixo passa o rio.']);
      },
    });
  }

  /**
   * Niagara Falls (Telmo 2026-12-07, no lugar do antigo parque do castelo): na borda norte do mapa, um planalto de
   * rocha com o rio de cima a correr para a frente; a água cai pela Horseshoe Falls (ferradura larga) e pela American
   * Falls (queda reta, com rochedos em baixo), separadas pela Goat Island. Em baixo: espuma, névoa a subir, arco-íris
   * de dia e o rio verde-esmeralda a correr para leste. Um barco de passeio com passageiros de capas azuis vai e vem
   * até perto da ferradura. Miradouro com gradeamento sobre a água: chegar lá = narradora + a névoa sobe. A água é
   * obstáculo (nunca cai lá dentro). Joia no miradouro.
   */
  private buildNiagara(scene: THREE.Scene, world: World): void {
    const N = NIAGARA;
    const top = N.top;
    world.clearArea({ minX: N.x0 - 2, maxX: N.x1, minZ: -150, maxZ: N.plazaZ + 7 }, 2);
    clearCityLamps({ minX: N.x0 - 2, maxX: N.x1, minZ: -150, maxZ: N.plazaZ + 2 }, world.obstacles);
    world.obstacles.push(this.niagaraGuard);
    const g = new THREE.Group();
    g.userData.landmark = 'niagara';
    scene.add(g);
    const falls = new THREE.Group(); // tapping the falls / cliffs walks her to the overlook
    g.add(falls);

    // —— lips (world x, z): the straight American Falls and the U of the Horseshoe Falls ——
    const american: V2[] = [];
    for (let x = N.amX0; x <= N.amX1 + 0.01; x += 2) american.push({ x, z: N.lipZ });
    const horseshoe: V2[] = [{ x: N.hsX - N.hsR, z: N.lipZ }];
    for (let k = 0; k <= 18; k++) {
      const a = Math.PI - (k / 18) * Math.PI;
      horseshoe.push({ x: N.hsX + Math.cos(a) * N.hsR, z: N.hsZ - Math.sin(a) * N.hsR });
    }
    horseshoe.push({ x: N.hsX + N.hsR, z: N.lipZ });

    // —— the rock plateau (extruded outline, the U cut into its front) + the upper river on top ——
    const outline: V2[] = [{ x: N.x0, z: -150 }, { x: N.x0, z: N.lipZ }, ...horseshoe, { x: N.x1, z: N.lipZ }, { x: N.x1, z: -150 }];
    const shape = new THREE.Shape(outline.map((p) => new THREE.Vector2(p.x, -p.z)));
    const rockGeo = new THREE.ExtrudeGeometry(shape, { depth: top, bevelEnabled: false });
    rockGeo.rotateX(-Math.PI / 2);
    const rock = new THREE.Mesh(rockGeo, mat(0x8a7f72));
    rock.receiveShadow = true;
    falls.add(rock);
    const upperTex = waterTexture();
    upperTex.repeat.set(1 / 7, 1 / 7);
    this.niagaraTex.upper = upperTex;
    const upperGeo = new THREE.ShapeGeometry(shape);
    upperGeo.rotateX(-Math.PI / 2);
    const upper = new THREE.Mesh(upperGeo, new THREE.MeshStandardMaterial({ color: 0x4fb8c9, map: upperTex, roughness: 0.3, metalness: 0.1 }));
    upper.position.y = top + 0.03;
    falls.add(upper);
    // land on top: the US side (west), Goat Island between the two falls, the Canadian side (east) — with trees
    const grass = mat(0x6fbf5a);
    const land = (x0: number, x1: number, z0: number, z1: number) => addBox(falls, grass, x1 - x0, 0.5, z1 - z0, (x0 + x1) / 2, top + 0.25, (z0 + z1) / 2);
    land(N.x0, N.amX0 - 0.4, -150, N.lipZ);
    land(N.amX1 + 0.4, N.hsX - N.hsR - 0.5, -147, N.lipZ - 0.2);
    land(N.hsX + N.hsR + 0.6, N.x1, -150, N.lipZ);
    const leaf = mat(0x2f8f3a);
    const trunk = mat(0x8b5a2b);
    for (const [x, z] of [[81, -130], [85, -140], [80, -146], [108, -129], [112, -136], [109, -143], [137, -129], [144, -134], [139, -144], [147, -127]] as const) {
      addCyl(falls, trunk, 0.2, 0.28, 1.2, x, top + 1.1, z, 6);
      addCone(falls, leaf, 1.4, 3.4, x, top + 3.3, z, 7);
    }
    // the border: the US flag on the west bank, the Canadian flag on the east bank (the falls are between them)
    const flagPole = (x: number, z: number, tex: THREE.Texture | null) => {
      addCyl(falls, mat(0xdee2e6), 0.08, 0.1, 6, x, top + 3.5, z, 6);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.8), new THREE.MeshStandardMaterial({ map: tex ?? undefined, color: tex ? 0xffffff : 0xe03131, side: THREE.DoubleSide }));
      f.position.set(x + 1.4, top + 5.5, z);
      falls.add(f);
    };
    flagPole(86, -125.5, flagTexture('Estados Unidos'));
    flagPole(136, -125.5, canadaFlag());

    // —— the falling water: a curtain along each lip, streaks sliding down ——
    const fallTex = fallingTexture();
    this.niagaraTex.fall = fallTex;
    const fallMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: fallTex,
      emissive: 0x8fd3ff,
      emissiveIntensity: 0.25,
      roughness: 0.55,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    falls.add(new THREE.Mesh(curtainGeometry(american, top), fallMat));
    falls.add(new THREE.Mesh(curtainGeometry(horseshoe, top), fallMat));
    // foam where the water lands
    const foamTex = foamTexture();
    this.niagaraTex.foam = foamTex;
    const foamMat = new THREE.MeshBasicMaterial({ map: foamTex, transparent: true, opacity: 0.85, depthWrite: false });
    g.add(new THREE.Mesh(foamGeometry(american, 1.2, 4.5, 0.2), foamMat));
    g.add(new THREE.Mesh(foamGeometry(horseshoe, 1.2, 6, 0.21), foamMat));
    // talus boulders at the foot of the American Falls (as the real one)
    const boulder = mat(0x9c958a);
    for (let i = 0; i < 10; i++) {
      const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9 + (i % 3) * 0.45, 0), boulder);
      r.position.set(N.amX0 + 0.8 + i * 1.65, 0.3, N.lipZ + 2.2 + (i % 2) * 1.1);
      r.rotation.set(i, i * 1.7, 0);
      r.castShadow = true;
      g.add(r);
    }

    // —— the river below (emerald green), flowing east off the map ——
    const lowerTex = waterTexture();
    const lw = N.x1 - N.x0;
    const ld = N.bankZ - (N.hsZ - N.hsR - 1);
    lowerTex.repeat.set(lw / 7, ld / 7);
    this.niagaraTex.lower = lowerTex;
    const lower = new THREE.Mesh(new THREE.PlaneGeometry(lw, ld), new THREE.MeshStandardMaterial({ color: 0x2fa58f, map: lowerTex, roughness: 0.3, metalness: 0.1 }));
    lower.rotation.x = -Math.PI / 2;
    lower.position.set((N.x0 + N.x1) / 2, 0.06, N.bankZ - ld / 2);
    lower.receiveShadow = true;
    g.add(lower);
    // stone parapet along the bank (both sides of the overlook) + rocks at the west end
    const stone = mat(0xb9b2a6);
    const D = N.deck;
    addBox(g, stone, D.minX - N.x0, 0.7, 0.5, (N.x0 + D.minX) / 2, 0.35, N.bankZ);
    addBox(g, stone, N.x1 - D.maxX, 0.7, 0.5, (D.maxX + N.x1) / 2, 0.35, N.bankZ);
    addBox(g, stone, 0.5, 0.7, N.bankZ - N.lipZ, N.x0 - 0.25, 0.35, (N.bankZ + N.lipZ) / 2);
    for (let i = 0; i < 6; i++) {
      const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.8 + (i % 2) * 0.5, 0), boulder);
      r.position.set(N.x0 + 1, 0.2, N.lipZ + 3 + i * 3.6);
      r.rotation.set(i * 2, i, 0);
      g.add(r);
    }

    // —— the overlook: a deck over the water with a dark railing, a paved plaza on the bank ——
    const deckMat = mat(0xa0a7b0);
    addBox(g, deckMat, D.maxX - D.minX, 0.64, D.maxZ - D.minZ, (D.minX + D.maxX) / 2, -0.2, (D.minZ + D.maxZ) / 2).castShadow = false; // top at 0.12, above the river
    addBox(g, mat(0xced4da), 18, 0.06, N.plazaZ - N.bankZ, (D.minX + D.maxX) / 2, 0.03, (N.bankZ + N.plazaZ) / 2).castShadow = false;
    const rail = mat(0x34403a);
    const railRun = (x0: number, z0: number, x1: number, z1: number) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const n = Math.max(2, Math.round(len / 1.2));
      for (let i = 0; i <= n; i++) addCyl(g, rail, 0.05, 0.05, 1.05, x0 + ((x1 - x0) * i) / n, 0.55, z0 + ((z1 - z0) * i) / n, 5).castShadow = false;
      for (const y of [0.5, 1.05]) {
        const b = addBox(g, rail, Math.abs(x1 - x0) + 0.1, 0.07, Math.abs(z1 - z0) + 0.1, (x0 + x1) / 2, y, (z0 + z1) / 2);
        b.castShadow = false;
      }
    };
    railRun(D.minX + 0.1, D.minZ + 0.1, D.maxX - 0.1, D.minZ + 0.1);
    railRun(D.minX + 0.1, D.minZ + 0.1, D.minX + 0.1, D.maxZ);
    railRun(D.maxX - 0.1, D.minZ + 0.1, D.maxX - 0.1, D.maxZ);

    // the water (and the parapet) can't be entered — only the deck juts out over it; the cliffs are solid
    const low = 0.3;
    world.obstacles.push(
      { minX: N.x0 - 0.5, maxX: N.x1 + 5, minZ: -160, maxZ: N.lipZ }, // plateau
      { minX: N.x0 - 0.5, maxX: D.minX, minZ: N.lipZ, maxZ: N.bankZ + 0.25, height: low },
      { minX: D.maxX, maxX: N.x1 + 5, minZ: N.lipZ, maxZ: N.bankZ + 0.25, height: low },
      { minX: D.minX, maxX: D.maxX, minZ: N.lipZ, maxZ: D.minZ, height: low },
    );

    // —— jewel on a little plinth on the open plaza beside the deck (Telmo, 2026-12-07: in the deck corner it was
    // jammed against the railing and she could hardly move round it) — ≥3 m free on every side ——
    const gx = (D.minX + D.maxX) / 2 + 5.5;
    const gz = (N.bankZ + N.plazaZ) / 2;
    addBox(g, stone, 0.7, 0.8, 0.7, gx, 0.4, gz);
    world.obstacles.push({ minX: gx - 0.35, maxX: gx + 0.35, minZ: gz - 0.35, maxZ: gz + 0.35, height: 0.8 });
    const gem = gemMesh(0x63e6be, 1.4);
    gem.position.set(gx, 1.35, gz);
    g.add(gem);
    this.things.push(diamondPickup(this.ctx, NIAGARA_GEM, new THREE.Vector3(gx, 0, gz), gem));
    this.niagaraGem = { x: gx, z: gz };

    // —— mist rising at the foot of both falls ——
    const blob = softBlobTexture();
    const along = (pts: V2[], f: number, off: number): THREE.Vector3 => {
      const i = Math.min(pts.length - 2, Math.floor(f * (pts.length - 1)));
      const a = pts[i];
      const b = pts[i + 1];
      const t = f * (pts.length - 1) - i;
      const nx = -(b.z - a.z);
      const nz = b.x - a.x;
      const l = Math.hypot(nx, nz) || 1;
      return new THREE.Vector3(a.x + (b.x - a.x) * t + (nx / l) * off, 0.4, a.z + (b.z - a.z) * t + (nz / l) * off);
    };
    for (let i = 0; i < 28; i++) {
      const hs = i < 20;
      const pts = hs ? horseshoe : american;
      const base = along(pts, ((i * 0.618) % 1) * 0.96 + 0.02, 2 + (i % 3) * 1.3);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: blob, color: 0xf8fbff, transparent: true, opacity: 0, depthWrite: false }));
      s.position.copy(base);
      g.add(s);
      this.mist.push({ s, base, ph: (i * 0.37) % 1, rate: 0.09 + (i % 4) * 0.02, big: hs ? 1.25 : 0.9 });
    }

    // —— rainbow in the mist (daytime), facing the overlook ——
    const bow = new THREE.Group();
    bow.position.set(N.hsX - 2, -1.2, N.lipZ + 7);
    bow.rotation.y = Math.atan2(N.overlook.x - bow.position.x, N.overlook.z - bow.position.z);
    [0xff6b6b, 0xffa94d, 0xffe066, 0x69db7c, 0x4dabf7, 0x9775fa].forEach((c, i) => {
      const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
      bow.add(new THREE.Mesh(new THREE.TorusGeometry(8.2 - i * 0.3, 0.15, 4, 40, Math.PI), m));
      this.rainbowMats.push(m);
    });
    bow.visible = false;
    g.add(bow);
    this.rainbow = bow;

    // —— the sightseeing boat (no brand name): white double hull, passengers in blue rain capes ——
    const boat = new THREE.Group();
    const hullShape = new THREE.Shape([new THREE.Vector2(-1.5, -3.3), new THREE.Vector2(1.5, -3.3), new THREE.Vector2(1.5, 1.9), new THREE.Vector2(0, 3.7), new THREE.Vector2(-1.5, 1.9)]);
    const hull = (y: number, h: number, color: number) => {
      const geo = new THREE.ExtrudeGeometry(hullShape, { depth: h, bevelEnabled: false });
      geo.rotateX(-Math.PI / 2); // shape +y → local −Z (the bow points to −Z)
      const m = new THREE.Mesh(geo, mat(color));
      m.position.y = y;
      m.castShadow = true;
      boat.add(m);
    };
    hull(-0.35, 0.55, 0x1c5fa8);
    hull(0.2, 0.6, 0xf8f9fa);
    addBox(boat, mat(0xf1f3f5), 2.6, 1.3, 2.4, 0, 1.45, 2.0); // cabin at the stern
    addBox(boat, mat(0x74c0fc), 2.62, 0.45, 1.6, 0, 1.6, 2.0).castShadow = false; // its windows
    addBox(boat, mat(0x1c5fa8), 2.9, 0.12, 2.8, 0, 2.15, 2.0);
    for (const x of [-1.45, 1.45]) addBox(boat, mat(0xdee2e6), 0.06, 0.45, 4.6, x, 1.05, -0.9).castShadow = false;
    const cape = mat(0x339af0);
    const skin = [0xf5d0b0, 0xc68e64, 0x8d5a3b, 0xf0c8a0];
    for (let i = 0; i < 10; i++) {
      const x = (i % 2 === 0 ? -0.85 : 0.85) + (i % 3 === 0 ? 0.15 : 0);
      const z = -2.6 + Math.floor(i / 2) * 0.95;
      addCone(boat, cape, 0.36, 1.15, x, 1.38, z, 7);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), mat(skin[i % skin.length]));
      head.position.set(x, 2.05, z - 0.04);
      boat.add(head);
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.23, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), cape);
      hood.position.set(x, 2.08, z + 0.03);
      boat.add(hood);
    }
    boat.position.set(N.boatA.x, 0.1, N.boatA.z);
    g.add(boat);
    this.boat = boat;
    // a small landing stage on the east bank where the boat waits
    addBox(g, mat(0x9c7a54), 3, 0.3, 5.5, N.boatA.x + 2.6, 0.2, N.bankZ - 2.6).castShadow = false;

    // arriving at the overlook (or tapping the falls) — the narrator, and the mist puffs up
    this.things.push({
      object: falls,
      position: new THREE.Vector3(N.overlook.x, 0, N.overlook.z),
      radius: 3.6,
      interact: () => {
        this.mistBurst = 3.5;
        const lines = ['São as Niagara Falls! Ficam entre os Estados Unidos e o Canadá.'];
        if (this.daylight() > 0.45) lines.push('Olha o arco-íris na névoa!');
        this.ctx.say(lines);
      },
    });
  }

  private updateNiagara(dt: number): void {
    const N = NIAGARA;
    const T = this.niagaraTex;
    if (T.fall) T.fall.offset.y += dt * 1.1;
    if (T.foam) T.foam.offset.y -= dt * 0.25;
    if (T.upper) T.upper.offset.y += dt * 0.35;
    if (T.lower) T.lower.offset.x -= dt * 0.12;
    if (this.mistBurst > 0) this.mistBurst = Math.max(0, this.mistBurst - dt);
    const burst = Math.min(1, this.mistBurst / 1.5);
    for (const q of this.mist) {
      const k = (this.time * q.rate * (1 + burst) + q.ph) % 1;
      q.s.position.set(q.base.x + Math.sin(this.time * 0.6 + q.ph * 6) * 0.6, q.base.y + k * (7 + burst * 4) * q.big, q.base.z + k * 2);
      q.s.scale.setScalar((3 + k * 6) * q.big * (1 + burst * 0.4));
      (q.s.material as THREE.SpriteMaterial).opacity = Math.sin(k * Math.PI) * (0.42 + burst * 0.3);
    }
    if (this.rainbow) {
      const a = THREE.MathUtils.clamp((this.daylight() - 0.45) / 0.25, 0, 1) * (0.32 + burst * 0.25);
      this.rainbow.visible = a > 0.01;
      for (const m of this.rainbowMats) m.opacity = a;
    }
    // the boat: waits at the landing, goes to the foot of the Horseshoe, lingers in the spray, comes back
    if (this.boat) {
      const c = this.time % 64;
      const ease = (t: number) => t * t * (3 - 2 * t);
      const s = c < 6 ? 0 : c < 24 ? ease((c - 6) / 18) : c < 34 ? 1 : c < 52 ? 1 - ease((c - 34) / 18) : 0;
      const x = N.boatA.x + (N.boatB.x - N.boatA.x) * s;
      const z = N.boatA.z + (N.boatB.z - N.boatA.z) * s;
      const out = c < 28 || c >= 58; // facing the falls (turns round in the spray and at the landing)
      const tx = out ? N.boatB.x - N.boatA.x : N.boatA.x - N.boatB.x;
      const tz = out ? N.boatB.z - N.boatA.z : N.boatA.z - N.boatB.z;
      const want = Math.atan2(-tx, -tz);
      let d = want - this.boatHeading;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.boatHeading += d * Math.min(1, dt * 0.8);
      this.boat.position.set(x, 0.1 + Math.sin(this.time * 1.6) * 0.07, z);
      this.boat.rotation.set(Math.sin(this.time * 1.1) * 0.025, this.boatHeading, Math.sin(this.time * 1.4) * 0.04);
    }
    // the roar of the water, louder as she comes closer (filtered noise, looping)
    const ac = audioContext();
    if (ac && !this.roar) {
      const n = ac.sampleRate * 2;
      const buf = ac.createBuffer(1, n, ac.sampleRate);
      const d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < n; i++) {
        last = last * 0.6 + (Math.random() * 2 - 1) * 0.4; // a little brown → deeper rumble
        d[i] = last * 1.6;
      }
      const src = ac.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const f = ac.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 900;
      const gain = ac.createGain();
      gain.gain.value = 0;
      src.connect(f).connect(gain).connect(ac.destination);
      src.start();
      this.roar = { src, gain };
    }
    if (this.roar && ac) {
      const p = this.ctx.player;
      const dist = Math.hypot(p.x - N.hsX + 6, p.z - N.lipZ);
      const near = THREE.MathUtils.clamp(1 - (dist - 14) / 75, 0, 1);
      const target = this.ctx.isPaused() || document.hidden ? 0 : 0.2 * near * near + burst * 0.05;
      this.roar.gain.gain.setTargetAtTime(target, ac.currentTime, 0.4);
    }
  }

  private stopRoar(): void {
    if (!this.roar) return;
    try {
      this.roar.src.stop();
    } catch {
      /* already stopped */
    }
    this.roar.src.disconnect();
    this.roar.gain.disconnect();
    this.roar = null;
  }

  /**
   * Hotel das Fontes: torre larga em curva + lago grande + fontes em arcos/filas.
   * Inspired by Bellagio fountains (Las Vegas) but original IP — not a real brand.
   * Kids only look / walk / splash-feel — no casino gambling.
   * Deliberately NOT a Roman temple (no colonnade / pediment / dome).
   */
  private buildPalace(scene: THREE.Scene, world: World): void {
    const at = USA_SPOTS.palace;
    // clear the whole site, but only the hotel, the lobby and the lake block her — the plaza and the wide
    // promenade in front of the lake stay walkable (one big block used to wall the lake off)
    world.clearArea({ minX: at.x - 30, maxX: at.x + 30, minZ: at.z - 28, maxZ: at.z + 28 }, 2.5);
    const block = (minX: number, maxX: number, minZ: number, maxZ: number) =>
      world.obstacles.push({ minX: at.x + minX, maxX: at.x + maxX, minZ: at.z + minZ, maxZ: at.z + maxZ });
    block(-12, 12, -15.5, -5); // curved tower
    block(-4.8, 4.8, -3.6, 1.6); // lobby + canopy posts
    block(-16.8, 16.8, 4.3, 19.7); // lake + rim
    const g = new THREE.Group();
    g.position.set(at.x, 0, at.z);
    g.userData.landmark = 'hotel-das-fontes';
    scene.add(g);

    const cream = mat(0xf3e8d8);
    const creamDeep = mat(0xe8d5b8);
    const trim = mat(0xc9a227);
    const glass = new THREE.MeshStandardMaterial({
      color: 0x7ec8ff,
      metalness: 0.45,
      roughness: 0.25,
      emissive: 0x3b82c4,
      emissiveIntensity: 0.22,
    });
    const glassBright = new THREE.MeshStandardMaterial({
      color: 0xbde0fe,
      metalness: 0.35,
      roughness: 0.2,
      emissive: 0x74c0fc,
      emissiveIntensity: 0.35,
    });
    const gold = mat(0xffd43b);
    const stone = mat(0xe9ecef);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x339af0,
      metalness: 0.4,
      roughness: 0.12,
      transparent: true,
      opacity: 0.88,
    });
    const jetMat = mat(0xf8f9fa);
    const jetSoft = mat(0xa5d8ff);

    // plaza (walkway between lobby and lake)
    addBox(g, stone, 36, 0.22, 8, 0, 0.1, 1.5);

    // ——— Wide curved hotel tower (low-poly arc of facade segments) ———
    // Bellagio silhouette: long horizontal curve facing the lake, dense window grid.
    const SEG = 7;
    const ARC = 0.72; // radians — readable low-poly curve wrapping the lake
    const RADIUS = 24;
    const HEIGHT = 16;
    const SEG_W = 5.4;
    const SEG_D = 7.5;
    for (let i = 0; i < SEG; i++) {
      const t = (i / (SEG - 1)) * 2 - 1; // -1 … +1
      const ang = t * (ARC / 2);
      const x = Math.sin(ang) * RADIUS;
      // centre farthest back; wings step forward around the lake (Bellagio wrap)
      const z = -Math.cos(ang) * RADIUS + RADIUS - 11;
      const h = HEIGHT - Math.abs(t) * 1.8; // slight step-down at wings
      const body = addBox(g, i % 2 === 0 ? cream : creamDeep, SEG_W, h, SEG_D, x, h / 2 + 0.2, z);
      body.rotation.y = -ang;
      // cornice
      const corn = addBox(g, trim, SEG_W + 0.3, 0.4, SEG_D + 0.35, x, h + 0.35, z);
      corn.rotation.y = -ang;
      // dense window grid on the lake-facing side of each segment
      const rows = Math.floor((h - 2.5) / 1.55);
      const cols = 3;
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const lx = (col - 1) * 1.5;
          const ly = 2.0 + row * 1.55;
          const lz = SEG_D / 2 + 0.08;
          // local (lx,lz) with rot.y = -ang → world offset
          const wx = x + Math.cos(ang) * lx - Math.sin(ang) * lz;
          const wz = z - Math.sin(ang) * lx + Math.cos(ang) * lz;
          const win = addBox(g, row % 2 === 0 ? glass : glassBright, 1.2, 1.2, 0.1, wx, ly, wz);
          win.rotation.y = -ang;
          win.castShadow = false;
        }
      }
    }
    // soft roof lanterns along the curve (Italianate, not a dome)
    for (const t of [-0.7, -0.35, 0, 0.35, 0.7]) {
      const ang = t * (ARC / 2);
      const x = Math.sin(ang) * RADIUS;
      const z = -Math.cos(ang) * RADIUS + RADIUS - 10;
      const y = HEIGHT - Math.abs(t) * 1.8 + 0.6;
      addBox(g, trim, 1.4, 0.9, 1.4, x, y, z);
      addCyl(g, gold, 0.1, 0.1, 0.9, x, y + 0.7, z, 6);
    }

    // glass lobby / porte-cochère (NO classical columns — canopy + glass doors)
    addBox(g, cream, 9, 4.0, 4.5, 0, 2.1, -1.2);
    addBox(g, glassBright, 8.2, 2.6, 0.12, 0, 2.0, 1.05);
    addBox(g, trim, 9.4, 0.28, 5.0, 0, 4.2, -0.9); // canopy slab
    addBox(g, trim, 0.25, 1.6, 0.25, -4.2, 3.3, 1.4);
    addBox(g, trim, 0.25, 1.6, 0.25, 4.2, 3.3, 1.4);
    addBox(g, glass, 2.0, 2.6, 0.12, -1.2, 1.5, 1.1);
    addBox(g, glass, 2.0, 2.6, 0.12, 1.2, 1.5, 1.1);
    addBox(g, trim, 0.18, 2.6, 0.15, 0, 1.5, 1.12);

    // ——— Large lake in front of the curved facade ———
    const lakeZ = 12;
    const lakeW = 32;
    const lakeD = 14;
    const lakeRim = addBox(g, stone, lakeW + 1.6, 0.32, lakeD + 1.4, 0, 0.22, lakeZ);
    lakeRim.receiveShadow = true;
    const lake = new THREE.Mesh(new THREE.BoxGeometry(lakeW, 0.2, lakeD), waterMat);
    lake.position.set(0, 0.38, lakeZ);
    lake.receiveShadow = true;
    g.add(lake);
    // rim walks
    addBox(g, stone, lakeW + 1.6, 0.4, 0.7, 0, 0.35, lakeZ - lakeD / 2 - 0.2);
    addBox(g, stone, lakeW + 1.6, 0.4, 0.7, 0, 0.35, lakeZ + lakeD / 2 + 0.2);
    // promenade in front of the lake (flat, ~5 m wide): she walks along it to watch the fountains
    addBox(g, stone, lakeW + 6, 0.06, 5, 0, 0.03, lakeZ + lakeD / 2 + 0.7 + 2.5);

    // dancing fountain jets — rows + outward arcs (choreographed in update)
    type JetSpec = { x: number; z: number; h: number; tiltX?: number; tiltZ?: number; soft?: boolean };
    const jets: JetSpec[] = [];
    // 4 long rows across the lake
    for (let row = 0; row < 4; row++) {
      const z = lakeZ - 5.2 + row * 2.6;
      const count = row === 1 || row === 2 ? 11 : 9;
      for (let i = 0; i < count; i++) {
        const x = -((count - 1) * 2.2) / 2 + i * 2.2;
        const tall = row === 1 && i === Math.floor(count / 2);
        jets.push({ x, z, h: tall ? 4.2 : 1.8 + (row % 2) * 0.4, soft: !tall });
      }
    }
    // side arcs — tilted jets that read as water fans
    for (const side of [-1, 1]) {
      for (let k = 0; k < 5; k++) {
        const x = side * (8 + k * 1.6);
        const z = lakeZ - 1.5 + k * 0.35;
        jets.push({
          x,
          z,
          h: 2.4 + k * 0.35,
          tiltZ: side * (0.55 + k * 0.08),
          soft: true,
        });
      }
    }
    // centre fan arcs (lean left/right)
    for (let k = 0; k < 4; k++) {
      const spread = 0.35 + k * 0.12;
      jets.push({ x: -1.2 - k * 0.4, z: lakeZ + 0.5, h: 3.2, tiltZ: -spread });
      jets.push({ x: 1.2 + k * 0.4, z: lakeZ + 0.5, h: 3.2, tiltZ: spread });
    }
    for (const j of jets) {
      const jet = addCyl(
        g,
        j.soft ? jetSoft : jetMat,
        j.soft ? 0.09 : 0.14,
        j.soft ? 0.13 : 0.2,
        j.h,
        j.x,
        0.5 + j.h / 2,
        j.z,
        7,
      );
      if (j.tiltX) jet.rotation.x = j.tiltX;
      if (j.tiltZ) jet.rotation.z = j.tiltZ;
      jet.castShadow = false;
      this.fountainJets.push(jet);
    }

    // diamond on the plaza between lobby and lake
    const gem = gemMesh(0xffd43b, 1.5);
    gem.position.set(0, 1.2, 4.5);
    g.add(gem);
    this.things.push(diamondPickup(this.ctx, 'gem:usa:palace', new THREE.Vector3(at.x, 0, at.z + 4.5), gem));

    this.things.push({
      object: g,
      position: new THREE.Vector3(at.x, 0, at.z + lakeZ),
      radius: 12,
      interact: () => {
        [523, 659, 784, 880, 988].forEach((f, i) => tone(f, i * 0.16, 0.25, 'sine', 0.05));
        this.ctx.say(['Hotel das Fontes! As fontes dançam no lago!']);
      },
    });
  }

  update(dt: number): void {
    this.time += dt;
    this.updateNiagara(dt);
    // fountain dance — wave across the lake (Hotel das Fontes)
    for (let i = 0; i < this.fountainJets.length; i++) {
      const jet = this.fountainJets[i];
      const phase = this.time * 2.2 + i * 0.55;
      const wave = 0.55 + Math.sin(phase) * 0.5 + Math.sin(phase * 0.5 + 1.1) * 0.2;
      jet.scale.y = wave;
      // keep base near the water surface while the jet stretches up
      jet.position.y = 0.55 + wave * (jet.geometry as THREE.CylinderGeometry).parameters.height * 0.5;
    }
    // the river flows west (the spring pond just ripples)
    if (this.waterTex) this.waterTex.offset.x = (this.time * 0.18) % 1;
    if (this.pondTex) this.pondTex.offset.y = (this.time * 0.05) % 1;
    // fog thins when she is near the bridge
    if (this.bridgeGroup && this.fogSheets.length) {
      const p = this.ctx.player;
      const d = Math.hypot(p.x - USA_SPOTS.bridge.x, p.z - USA_SPOTS.bridge.z);
      const op = THREE.MathUtils.clamp(0.15 + (d - 8) * 0.02, 0.08, 0.5);
      for (const fog of this.fogSheets) {
        const m = fog.material as THREE.MeshBasicMaterial;
        m.opacity = op;
      }
    }
  }

  debug(): Record<string, unknown> {
    const p = this.ctx.player;
    return {
      spots: this.spots,
      niagara: {
        overlook: [NIAGARA.overlook.x, NIAGARA.overlook.z],
        deck: NIAGARA.deck,
        gem: [this.niagaraGem.x, this.niagaraGem.z],
        gemTaken: this.ctx.flag(NIAGARA_GEM) > 0,
        boat: this.boat ? [+this.boat.position.x.toFixed(1), +this.boat.position.z.toFixed(1)] : null,
        rainbow: this.rainbow?.visible ?? false,
        roar: this.roar ? +this.roar.gain.gain.value.toFixed(3) : null,
        onDeck: p.x > NIAGARA.deck.minX && p.x < NIAGARA.deck.maxX && p.z > NIAGARA.deck.minZ && p.z < NIAGARA.deck.maxZ,
      },
    };
  }

  dispose(): void {
    this.stopRoar();
    setGroundHeight(null);
  }
}
