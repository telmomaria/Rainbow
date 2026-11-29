import * as THREE from 'three';
import { tone } from './audio';
import { flagTexture } from './flags';
import type { GameCtx } from './gamectx';
import {
  bells,
  frame,
  paving,
  Painter,
  pickPlot,
  plotGuards,
  plotRoot,
  sayEvery,
  xz,
  type CityKit,
  type Plot,
} from './landmarks-kit';
import { gemMesh } from './places';
import type { Interactable, Obstacle, World } from './world';

/**
 * Vilnius — ex-líbris (Telmo, 2026-11-28). Tudo só nesta cidade (BY_CITY em landmarks.ts).
 *
 *  - Torre de Gediminas: torre octogonal de tijolo vermelho no cimo de uma colina verde. Sobe-se (towerClimb:
 *    clicar/Enter ao pé da escadaria): escadas pela encosta, depois uma escada em caracol à volta da torre até ao
 *    terraço aberto com a bandeira da Lituânia e a joia num pedestal ao lado dela.
 *  - Castelo de Trakai: castelo de tijolo vermelho com torres e telhados vermelhos numa ilha no meio de um lago;
 *    chega-se pela ponte de madeira (anda-se por cima dela). O lago não se pisa. Na ilha, à porta do castelo: joia,
 *    fanfarra, bandeiras a abanar e a narradora diz o nome. Dois cisnes nadam no lago.
 *  - Igreja de Santa Catarina: igreja barroca de fachada rosa-pêssego com duas torres brancas gémeas; chegar aos
 *    degraus = os sinos tocam (e balançam). Joia nos degraus.
 *
 * Sem UI; uma malha (cores por vértice) por monumento; partes animadas à parte.
 */

const BRICK = 0xa8432f;
const BRICK_D = 0x8c3424;
const BRICK_L = 0xc0583f;
const ROOF = 0xc24a2c;

/* ------------------------------------------------------------------ Torre de Gediminas */

const GE_HW = 15;
const GE_HD = 16;
const HILL_Z = -1; // hill centre (local z)
const HILL_H = 7;
const HILL_RB = 14;
const HILL_RT = 5.5;
const TW_R = 3.2; // tower (octagon) radius
const TW_H = 9;
const TOP_Y = HILL_H + TW_H;
const HELIX_R = 4.1;
const HELIX_N = 26;
const HELIX_TURN = Math.PI * 2.5; // 1¼ turns: ends on the +X side

function buildGediminas(scene: THREE.Scene, obstacles: Obstacle[], plot: Plot, ctx: GameCtx, kit: CityKit) {
  const root = plotRoot(scene, plot);
  const F = frame(plot, obstacles);
  const g = new THREE.Group();
  g.position.z = HILL_Z;
  root.add(g);
  const p = new Painter();
  // the hill (green, a darker band near the top), a few trees on the slopes
  p.cyl(0x5f9e48, HILL_RT, HILL_RB, HILL_H, 0, HILL_H / 2, 0, 14);
  p.cyl(0x6aa84f, HILL_RT, HILL_RT, 0.06, 0, HILL_H + 0.01, 0, 14);
  for (const a of [0.9, 1.7, 2.6, 3.3, 4.2, 5.0, 5.6]) {
    const r = 10.5;
    const y = (HILL_H * (HILL_RB - r)) / (HILL_RB - HILL_RT);
    p.cyl(0x6b4a2b, 0.15, 0.2, 1.2, Math.sin(a) * r, y + 0.4, Math.cos(a) * r, 5);
    p.cone(0x2f7a3a, 1.0, 2.4, Math.sin(a) * r, y + 1.9, Math.cos(a) * r, 7);
  }
  // stairs up the slope (front, +Z): stepped profile from the foot to the hilltop
  const N = 14;
  const zf = HILL_RB - 0.2;
  const zt = HILL_RT - 0.3;
  const tread = (zf - zt) / N;
  const rise = HILL_H / N;
  const prof: [number, number][] = [[zf, 0]];
  for (let i = 1; i <= N; i++) {
    prof.push([zf - (i - 1) * tread, i * rise]);
    prof.push([zf - i * tread, i * rise]);
  }
  prof.push([zt, 0]);
  p.add(
    new THREE.ExtrudeGeometry(new THREE.Shape(prof.map(([z, y]) => new THREE.Vector2(z, y))), { depth: 2.4, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(1.2, 0, 0),
    0xb5aa98,
    0,
    0,
    0,
  );
  for (const s of [-1, 1]) {
    for (let i = 0; i <= N; i += 2) {
      const z = zf - i * tread;
      p.cyl(0x6b4a2b, 0.05, 0.05, 1.0, s * 1.3, i * rise + 0.5, z, 4);
    }
    // handrail along the slope
    const len = Math.hypot(zf - zt, HILL_H);
    p.box(0x6b4a2b, 0.08, 0.08, len, s * 1.3, HILL_H / 2 + 1.0, (zf + zt) / 2, 0, Math.atan2(HILL_H, zf - zt));
  }
  // the tower: octagonal red brick, lighter bands, arched windows, stepped cornice and crenellated parapet
  p.cyl(BRICK, TW_R, TW_R + 0.15, TW_H, 0, HILL_H + TW_H / 2, 0, 8, Math.PI / 8);
  for (const y of [3.0, 6.0]) p.cyl(BRICK_L, TW_R + 0.12, TW_R + 0.12, 0.3, 0, HILL_H + y, 0, 8, Math.PI / 8);
  p.cyl(BRICK_D, TW_R + 0.35, TW_R + 0.1, 0.5, 0, TOP_Y - 0.25, 0, 8, Math.PI / 8);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    for (const y of [1.6, 4.6, 7.3]) {
      const r = TW_R * Math.cos(Math.PI / 8) + 0.02;
      p.box(0x2b2622, 0.6, 1.1, 0.1, Math.sin(a) * r, HILL_H + y, Math.cos(a) * r, a);
      p.cyl(0x2b2622, 0.3, 0.3, 0.1, Math.sin(a) * r, HILL_H + y + 0.55, Math.cos(a) * r, 8, a, Math.PI / 2);
    }
  }
  // door at the foot of the tower (front)
  p.box(0x4a3020, 1.2, 2.0, 0.1, 0, HILL_H + 1.0, TW_R * Math.cos(Math.PI / 8) + 0.03);
  // terrace floor and parapet (merlons), a gap where the spiral stair arrives (+X)
  p.cyl(0xb59a7a, TW_R + 0.2, TW_R + 0.2, 0.12, 0, TOP_Y + 0.06, 0, 8, Math.PI / 8);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + Math.PI / 16;
    if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.45) continue;
    const r = TW_R + 0.1;
    p.box(i % 2 ? BRICK : BRICK_D, 1.0, i % 2 ? 0.7 : 1.1, 0.35, Math.sin(a) * r, TOP_Y + (i % 2 ? 0.35 : 0.55), Math.cos(a) * r, a);
  }
  // spiral stair round the tower: slabs (tucked into the wall), outer posts and a rail
  const helix = (i: number): { a: number; y: number } => ({ a: (i / HELIX_N) * HELIX_TURN, y: HILL_H + ((i + 1) / HELIX_N) * TW_H });
  for (let i = 0; i < HELIX_N; i++) {
    const { a, y } = helix(i);
    const rc = (TW_R - 0.2 + HELIX_R + 0.65) / 2;
    p.box(0x8a6a4a, 1.3, 0.16, HELIX_R + 0.65 - (TW_R - 0.2), Math.sin(a) * rc, y - 0.08, Math.cos(a) * rc, a);
    if (i % 2 === 0) p.cyl(0x5a4030, 0.05, 0.05, 1.0, Math.sin(a) * (HELIX_R + 0.6), y + 0.42, Math.cos(a) * (HELIX_R + 0.6), 4);
  }
  // jewel pedestal on the terrace and the flagpole
  p.box(0xd9c8a8, 0.7, 0.85, 0.7, -0.9, TOP_Y + 0.43, 1.2);
  p.cyl(0xdddddd, 0.06, 0.06, 4.2, -1.2, TOP_Y + 2.1, -1.4, 6);
  const tower = p.mesh();
  g.add(tower);

  // the Lithuanian flag on the terrace
  const flagPivot = new THREE.Group();
  flagPivot.position.set(-1.2, TOP_Y + 3.6, -1.4);
  const tex = flagTexture('Vilnius');
  const flag = new THREE.Mesh(
    new THREE.PlaneGeometry(1.8, 1.2).translate(0.9, -0.6, 0),
    new THREE.MeshStandardMaterial(tex ? { map: tex, side: THREE.DoubleSide } : { color: 0xfdb913, side: THREE.DoubleSide }),
  );
  flagPivot.add(flag);
  g.add(flagPivot);

  const gem = gemMesh(0x51cf66, 1.3);
  gem.position.set(-0.9, TOP_Y + 1.35, 1.2);
  g.add(gem);

  // solids: the hill (rounded with a few boxes), stair block in front
  const hz = HILL_Z;
  F.solid(-9.5, 9.5, hz - 9.5, hz + 9.5, HILL_H);
  F.solid(-13.5, 13.5, hz - 5, hz + 5, HILL_H);
  F.solid(-5, 5, hz - 13.5, hz + 13.5, HILL_H);
  F.solid(-1.6, 1.6, hz + 13.5, hz + zf + 0.2, HILL_H);

  // climb path (world): foot → slope steps → spiral → terrace
  const L = (x: number, z: number, y = 0) => F.W(x, z + HILL_Z, y);
  const foot = L(0, zf + 1.4);
  const steps: THREE.Vector3[] = [];
  for (let i = 1; i <= N; i++) steps.push(L(0, zf - (i - 0.5) * tread, i * rise + 0.02));
  steps.push(L(0, HELIX_R + 0.3, HILL_H));
  for (let i = 0; i < HELIX_N; i++) {
    const { a, y } = helix(i);
    steps.push(L(Math.sin(a) * HELIX_R, Math.cos(a) * HELIX_R, y + 0.02));
  }
  const top = L(0.9, 0.3, TOP_Y + 0.12);
  const toC = Math.hypot(top.x, top.z) > 1 ? new THREE.Vector2(-top.x, -top.z).normalize() : new THREE.Vector2(0, 1);
  const vista = { fromX: top.x + toC.x * 1.6, fromZ: top.z + toC.y * 1.6, h: TOP_Y + 2.6, x: top.x + toC.x * 80, z: top.z + toC.y * 80, lookY: 2 };
  const climb = kit.climb({
    ctx,
    object: tower,
    foot,
    top,
    steps,
    gem,
    gemKey: `gem:${ctx.city()}:gediminas`,
    flags: [flagPivot],
    sayTop: ['No cimo da Torre de Gediminas! Que alto!'],
    sayGem: ['Três joias do ex-líbris! Guarda-as bem!'],
    interactAt: foot,
    radius: 4.5,
    vista,
  });
  return {
    things: [climb],
    debug: { at: [plot.x, plot.z], yaw: +plot.yaw.toFixed(2), foot: xz(foot), top: [...xz(top), TOP_Y], removed: plot.removed },
  };
}

/* ------------------------------------------------------------------ Castelo de Trakai */

const TR_HW = 19;
const TR_HD = 17;
const LAKE_X = 17;
const LAKE_Z0 = -16;
const LAKE_Z1 = 11;
const ISL_Z = -4;
const ISL_R = 9;
const CAS_Z1 = 0.5; // castle front wall (local z)
const LAND_X = 3; // landing half width
const LAND_Z1 = 4; // island edge where the bridge lands
const BR_HW = 1.1; // bridge half width
const BR_Z1 = 14; // bridge foot on the shore

function roundedRect(hw: number, z0: number, z1: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-hw + r, z0);
  s.lineTo(hw - r, z0);
  s.quadraticCurveTo(hw, z0, hw, z0 + r);
  s.lineTo(hw, z1 - r);
  s.quadraticCurveTo(hw, z1, hw - r, z1);
  s.lineTo(-hw + r, z1);
  s.quadraticCurveTo(-hw, z1, -hw, z1 - r);
  s.lineTo(-hw, z0 + r);
  s.quadraticCurveTo(-hw, z0, -hw + r, z0);
  return s;
}

function buildTrakai(scene: THREE.Scene, obstacles: Obstacle[], plot: Plot, ctx: GameCtx, kit: CityKit, world: World) {
  const root = plotRoot(scene, plot);
  const F = frame(plot, obstacles);
  // lake (shape in x / -z, laid flat), island, shore reeds
  const lakeGeo = new THREE.ShapeGeometry(roundedRect(LAKE_X, -LAKE_Z1, -LAKE_Z0, 5), 6);
  lakeGeo.rotateX(-Math.PI / 2); // shape y → -z… so the shape was drawn with z negated
  const lake = new THREE.Mesh(lakeGeo, new THREE.MeshStandardMaterial({ color: 0x2f6f9f, roughness: 0.2, metalness: 0.1 }));
  lake.position.y = 0.03;
  lake.receiveShadow = true;
  root.add(lake);
  const isl = new THREE.Mesh(new THREE.CircleGeometry(ISL_R, 28), new THREE.MeshStandardMaterial({ color: 0x5f9e48, roughness: 1 }));
  isl.rotation.x = -Math.PI / 2;
  isl.position.set(0, 0.06, ISL_Z);
  root.add(isl);
  const p = new Painter();
  p.cyl(0x8a7a62, ISL_R, ISL_R + 0.3, 0.3, 0, 0.0, ISL_Z, 28); // island bank
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    const x = Math.cos(a) * (LAKE_X - 0.6);
    const z = (LAKE_Z0 + LAKE_Z1) / 2 + Math.sin(a) * ((LAKE_Z1 - LAKE_Z0) / 2 - 0.6);
    if (Math.abs(x) < 3 && z > 0) continue; // keep the bridge foot clear
    p.cone(0x6b8f3a, 0.25, 1.2, x, 0.6, z, 4);
  }
  // castle: curtain walls with red roofs, round corner towers with conical roofs, tall keep at the back, gate tower
  const CW = 5; // half width
  const CZ0 = -8.5;
  const WH = 5.5;
  const wall = (x0: number, x1: number, z0: number, z1: number) => {
    p.box(BRICK, x1 - x0, WH, z1 - z0, (x0 + x1) / 2, WH / 2 + 0.3, (z0 + z1) / 2);
    p.box(BRICK_L, x1 - x0 + 0.1, 0.25, z1 - z0 + 0.1, (x0 + x1) / 2, 1.3, (z0 + z1) / 2);
  };
  wall(-CW, CW, CAS_Z1 - 0.8, CAS_Z1);
  wall(-CW, CW, CZ0, CZ0 + 0.8);
  wall(-CW, -CW + 0.8, CZ0, CAS_Z1);
  wall(CW - 0.8, CW, CZ0, CAS_Z1);
  // lean-to roofs along the side walls (inside), the keep (donjon) at the back
  for (const s of [-1, 1]) p.box(ROOF, 2.0, 0.25, CAS_Z1 - CZ0 - 1.6, s * (CW - 1.4), WH + 0.4, (CZ0 + CAS_Z1) / 2, 0, 0, s * 0.45);
  p.box(BRICK, 4.6, 12, 3.8, 0, 6.3, CZ0 + 2.4);
  for (const y of [4, 8]) p.box(BRICK_L, 4.7, 0.25, 3.9, 0, y, CZ0 + 2.4);
  p.frustum(ROOF, 2.6, 0.2, 12.3, 15.6, 0, CZ0 + 2.4);
  for (const y of [5.5, 9.5]) for (const x of [-1.2, 1.2]) p.box(0x2b2622, 0.5, 1.0, 0.1, x, y, CZ0 + 4.35);
  for (const [x, z] of [[-CW, CZ0], [CW, CZ0], [-CW, CAS_Z1], [CW, CAS_Z1]] as const) {
    p.cyl(BRICK_D, 1.3, 1.4, 7.5, x, 3.75 + 0.3, z, 10);
    p.cone(ROOF, 1.6, 2.6, x, 7.8 + 1.3, z, 10);
    p.box(0x2b2622, 0.35, 0.7, 0.1, x, 5.5, z + (z === CAS_Z1 ? 1.32 : -1.32));
  }
  // gate tower over the entrance (front), dark doorway, wooden gate
  p.box(BRICK, 3.4, 8, 2.0, 0, 4.3, CAS_Z1 - 0.3);
  p.frustum(ROOF, 2.0, 0.2, 8.3, 10.6, 0, CAS_Z1 - 0.3);
  p.box(0x2b2622, 1.8, 2.8, 0.1, 0, 1.7, CAS_Z1 + 0.72);
  p.cyl(0x2b2622, 0.9, 0.9, 0.1, 0, 3.1, CAS_Z1 + 0.72, 10, 0, Math.PI / 2);
  p.box(0x6b4a2b, 1.6, 2.6, 0.08, 0, 1.6, CAS_Z1 + 0.78);
  for (const x of [-1.2, 1.2]) p.box(0x2b2622, 0.4, 0.8, 0.1, x, 6.0, CAS_Z1 + 0.72);
  // flagpoles on the corner towers / keep
  for (const [x, y, z] of [[0, 15.6, CZ0 + 2.4], [-CW, 10.4, CAS_Z1], [CW, 10.4, CAS_Z1]] as const) p.cyl(0xdddddd, 0.04, 0.04, 1.6, x, y + 0.8, z, 4);
  // the wooden footbridge: deck, posts in the water, rails
  const DECK_Y = 0.1;
  p.box(0x9c7a52, BR_HW * 2, 0.12, BR_Z1 - LAND_Z1 + 0.6, 0, DECK_Y - 0.06, (BR_Z1 + LAND_Z1) / 2);
  for (let z = LAND_Z1; z <= BR_Z1; z += 1.2) p.box(0x7a5c3a, BR_HW * 2 + 0.1, 0.03, 0.1, 0, DECK_Y + 0.005, z); // plank lines
  for (const s of [-1, 1]) {
    for (let z = LAND_Z1 + 0.3; z <= BR_Z1; z += 2) {
      p.box(0x6b4a2b, 0.14, 1.4, 0.14, s * (BR_HW + 0.07), 0.45, z);
    }
    p.box(0x6b4a2b, 0.1, 0.1, BR_Z1 - LAND_Z1, s * (BR_HW + 0.07), 1.05, (BR_Z1 + LAND_Z1) / 2);
  }
  // jewel pedestal on the island landing (beside the gate, off the walking line)
  p.box(0xcfc6b5, 0.8, 0.85, 0.8, 2.0, 0.42, 2.0);
  const castle = p.mesh();
  root.add(castle);
  // the deck as walkable ground for a tap (main.ts raycasts world.walkable)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(BR_HW * 2, 0.02, BR_Z1 - LAND_Z1), new THREE.MeshBasicMaterial({ visible: false }));
  deck.position.set(0, DECK_Y, (BR_Z1 + LAND_Z1) / 2);
  root.add(deck);
  deck.updateMatrixWorld(true);
  world.walkable = world.walkable ?? [];
  world.walkable.push(deck);

  // flags (Lithuania) on the three poles
  const tex = flagTexture('Vilnius');
  const flagMat = new THREE.MeshStandardMaterial(tex ? { map: tex, side: THREE.DoubleSide } : { color: 0xfdb913, side: THREE.DoubleSide });
  const flagGeo = new THREE.PlaneGeometry(1.2, 0.8).translate(0.6, -0.4, 0);
  const flags: THREE.Mesh[] = [];
  for (const [x, y, z] of [[0, 17.2, CZ0 + 2.4], [-CW, 12, CAS_Z1], [CW, 12, CAS_Z1]] as const) {
    const f = new THREE.Mesh(flagGeo, flagMat);
    f.position.set(x, y, z);
    root.add(f);
    flags.push(f);
  }

  // two swans gliding on the lake (behind / beside the island)
  const swanMat = new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xf08c00 });
  const swans: THREE.Group[] = [];
  for (let i = 0; i < 2; i++) {
    const s = new THREE.Group();
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), swanMat);
    b.scale.set(0.8, 0.6, 1.3);
    s.add(b);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.7, 6), swanMat);
    neck.position.set(0, 0.4, 0.3);
    neck.rotation.x = -0.25;
    s.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), swanMat);
    head.position.set(0, 0.75, 0.42);
    s.add(head);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.14, 5), beakMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.73, 0.56);
    s.add(beak);
    root.add(s);
    swans.push(s);
  }

  const gem = gemMesh(0xff922b, 1.2);
  gem.position.set(2.0, 1.4, 2.0);
  root.add(gem);

  // solids: water everywhere except the bridge and the landing; the castle
  F.solid(-LAKE_X, -LAND_X, LAKE_Z0, LAKE_Z1);
  F.solid(LAND_X, LAKE_X, LAKE_Z0, LAKE_Z1);
  F.solid(-LAND_X, -BR_HW, LAND_Z1, LAKE_Z1);
  F.solid(BR_HW, LAND_X, LAND_Z1, LAKE_Z1);
  F.solid(-LAND_X, LAND_X, LAKE_Z0, CAS_Z1 + 0.8);
  F.solid(1.6, 2.4, 1.6, 2.4, 0.85); // jewel pedestal

  let wave = 0;
  let t = 0;
  const say = sayEvery(ctx, 25);
  const gate = F.W(-1.2, CAS_Z1 + 2.0);
  return {
    things: [
      kit.diamondAt(ctx, `gem:${ctx.city()}:trakai`, F.W(2.0, 2.0), gem),
      {
        object: castle,
        position: gate,
        radius: 1.8,
        interact() {
          if (wave < 1) {
            wave = 5;
            [392, 523, 659, 784, 659, 784].forEach((f, i) => tone(f, i * 0.16, 0.28, 'square', 0.035)); // trumpets
          }
          say(['É o castelo de Trakai, numa ilha no meio do lago!']);
        },
        update(dt) {
          t += dt;
          if (wave > 0) wave = Math.max(0, wave - dt);
          const amp = 0.25 + Math.min(1, wave) * 0.45;
          flags.forEach((f, i) => (f.rotation.y = Math.sin(t * (3 + wave) + i) * amp));
          swans.forEach((s, i) => {
            const a = t * 0.12 * (i ? -1 : 1) + i * Math.PI;
            const x = Math.cos(a) * 12.5;
            const z = ISL_Z + Math.sin(a) * 9.5;
            const dx = -Math.sin(a) * (i ? -1 : 1);
            const dz = Math.cos(a) * (i ? -1 : 1);
            s.position.set(x, 0.12 + Math.sin(t * 2 + i) * 0.02, z);
            s.rotation.y = Math.atan2(dx, dz);
          });
        },
      } satisfies Interactable,
    ],
    debug: {
      at: [plot.x, plot.z],
      yaw: +plot.yaw.toFixed(2),
      bridgeFoot: xz(F.W(0, BR_Z1 + 1)),
      landing: xz(F.W(0, 2.2)),
      gate: xz(gate),
      lake: xz(F.W(-10, 0)),
      removed: plot.removed,
    },
  };
}

/* ------------------------------------------------------------------ Igreja de Santa Catarina */

const SC_HW = 9;
const SC_HD = 10;

function buildCatarina(scene: THREE.Scene, obstacles: Obstacle[], plot: Plot, ctx: GameCtx, kit: CityKit) {
  const root = plotRoot(scene, plot);
  const F = frame(plot, obstacles);
  paving(root, SC_HW * 2, SC_HD * 2, 0xd6cfc2);
  const PEACH = 0xf3c1ad;
  const PEACH_D = 0xe0a58f;
  const WHITE = 0xfbf8f2;
  const p = new Painter();
  const FZ = 3; // façade plane (local z)
  // nave behind the façade with a red-tile gable roof, apse at the back
  p.box(PEACH, 9, 9, 11, 0, 4.5, FZ - 5.5);
  p.gable(0xb55a3c, 11.4, 9.6, 3.2, 0, 9, FZ - 5.5, Math.PI / 2);
  p.cyl(PEACH, 3.5, 3.5, 8, 0, 4, FZ - 11, 10);
  p.cone(0xb55a3c, 3.8, 2.6, 0, 9.3, FZ - 11, 10);
  // façade: wide lower storey, curved gable in the middle, two white towers with tiered tops
  p.box(PEACH, 13, 10, 1.4, 0, 5, FZ - 0.7);
  p.box(WHITE, 13.4, 0.4, 1.6, 0, 5.2, FZ - 0.6);
  p.box(WHITE, 13.4, 0.5, 1.6, 0, 10.1, FZ - 0.6);
  // curved gable (an arch-shaped panel) between the towers, white volutes
  const gab = new THREE.Shape();
  gab.moveTo(-2.8, 0);
  gab.lineTo(2.8, 0);
  gab.quadraticCurveTo(2.8, 2.6, 0, 3.4);
  gab.quadraticCurveTo(-2.8, 2.6, -2.8, 0);
  p.add(new THREE.ExtrudeGeometry(gab, { depth: 1.0, bevelEnabled: false }).translate(0, 0, -1.0), PEACH, 0, 10.35, FZ);
  for (const s of [-1, 1]) p.ball(WHITE, 0.45, s * 2.9, 10.7, FZ - 0.3);
  p.cyl(WHITE, 0.05, 0.05, 1.3, 0, 14.4, FZ - 0.5, 4); // little cross
  p.box(WHITE, 0.7, 0.08, 0.08, 0, 14.6, FZ - 0.5);
  // pilasters, portal, windows
  for (const x of [-6, -2.6, 2.6, 6]) p.box(WHITE, 0.6, 9.8, 0.3, x, 4.9, FZ + 0.1);
  p.box(0x5a3d2b, 2.0, 3.2, 0.12, 0, 1.6, FZ + 0.06);
  p.cyl(0x5a3d2b, 1.0, 1.0, 0.12, 0, 3.2, FZ + 0.06, 10, 0, Math.PI / 2);
  p.box(WHITE, 2.8, 0.4, 0.3, 0, 4.4, FZ + 0.12);
  for (const x of [-4.3, 4.3]) {
    p.box(0x3b4a5c, 1.0, 2.0, 0.1, x, 3.0, FZ + 0.06);
    p.box(0x3b4a5c, 1.0, 1.6, 0.1, x, 7.4, FZ + 0.06);
  }
  p.cyl(0x3b4a5c, 0.8, 0.8, 0.1, 0, 7.5, FZ + 0.06, 12, 0, Math.PI / 2); // round window
  // twin towers: white tiers with openings for the bells, small domes and crosses
  const towerX = [-4.8, 4.8];
  for (const x of towerX) {
    p.box(WHITE, 3.2, 4.2, 2.6, x, 12.2, FZ - 1.0);
    p.box(PEACH_D, 3.4, 0.3, 2.8, x, 14.4, FZ - 1.0);
    p.box(WHITE, 2.4, 3.0, 2.0, x, 16.0, FZ - 1.0);
    p.box(0x3b3a40, 1.0, 1.6, 2.04, x, 12.4, FZ - 1.0); // bell opening (through)
    p.box(0x3b3a40, 0.8, 1.2, 2.04, x, 16.0, FZ - 1.0);
    p.cyl(WHITE, 0.9, 1.2, 0.6, x, 17.8, FZ - 1.0, 8);
    p.add(new THREE.SphereGeometry(0.85, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0x9fb3a8, x, 18.1, FZ - 1.0); // patina dome
    p.cyl(WHITE, 0.15, 0.25, 0.8, x, 19.3, FZ - 1.0, 6);
    p.cyl(0xd4af37, 0.04, 0.04, 1.0, x, 20.2, FZ - 1.0, 4);
    p.box(0xd4af37, 0.5, 0.06, 0.06, x, 20.4, FZ - 1.0);
  }
  // steps in front of the portal; jewel pedestal at the side of the steps
  for (let i = 0; i < 3; i++) p.box(0xcfc6b5, 5 - i * 0.6, 0.18, 0.5, 0, 0.09 + i * 0.18, FZ + 1.75 - i * 0.5);
  p.box(0xcfc6b5, 0.8, 0.85, 0.8, -3.6, 0.42, FZ + 1.6);
  const church = p.mesh();
  root.add(church);

  // bells (they swing when she comes to the steps)
  const bellMat = new THREE.MeshStandardMaterial({ color: 0xd4a73a, metalness: 0.6, roughness: 0.35 });
  const bellGeo = new THREE.CylinderGeometry(0.22, 0.42, 0.7, 10).translate(0, -0.35, 0);
  const bellObjs: THREE.Mesh[] = [];
  for (const x of towerX) {
    const b = new THREE.Mesh(bellGeo, bellMat);
    b.position.set(x, 13.0, FZ - 0.2);
    root.add(b);
    bellObjs.push(b);
  }

  const gem = gemMesh(0xf783ac, 1.2);
  gem.position.set(-3.6, 1.4, FZ + 1.6);
  root.add(gem);

  // solids: nave + apse + façade; the steps are walkable (low)
  F.solid(-6.7, 6.7, FZ - 1.6, FZ + 0.3, 20);
  F.solid(-4.6, 4.6, FZ - 14.6, FZ - 1.6, 12);
  F.solid(-4.0, -3.2, FZ + 1.2, FZ + 2.0, 0.85);

  let ring = 0;
  let t = 0;
  const say = sayEvery(ctx, 25);
  const steps = F.W(0, FZ + 2.6);
  return {
    things: [
      kit.diamondAt(ctx, `gem:${ctx.city()}:catarina`, F.W(-3.6, FZ + 1.6), gem),
      {
        object: church,
        position: steps,
        radius: 2.0,
        interact() {
          if (ring < 1) {
            ring = 4.5;
            bells(5, 392);
          }
          say(['É a Igreja de Santa Catarina! Ouve os sinos!']);
        },
        update(dt) {
          t += dt;
          if (ring > 0) ring = Math.max(0, ring - dt);
          const k = Math.min(1, ring);
          bellObjs.forEach((b, i) => (b.rotation.x = Math.sin(t * 5.7 + i * Math.PI) * 0.6 * k));
        },
      } satisfies Interactable,
    ],
    debug: { at: [plot.x, plot.z], yaw: +plot.yaw.toFixed(2), steps: xz(steps), removed: plot.removed },
  };
}

/* ------------------------------------------------------------------ builder */

export function buildVilnius(scene: THREE.Scene, obstacles: Obstacle[], rng: () => number, ctx: GameCtx, world: World, kit: CityKit): Interactable[] {
  const things: Interactable[] = [];
  const debug: Record<string, unknown> = {};
  const spots: Record<string, { x: number; z: number }> = {};
  const failed: string[] = [];
  const G = plotGuards(world, obstacles);
  const away: { x: number; z: number; d: number }[] = [];

  const ge = pickPlot(world, obstacles, rng, GE_HW, GE_HD, { ideal: 60, away }) ?? pickPlot(world, obstacles, rng, GE_HW, GE_HD, { ideal: 60, away, margin: 1.5 });
  if (ge) {
    G.guard(ge, GE_HW, GE_HD);
    const r = buildGediminas(scene, obstacles, ge, ctx, kit);
    things.push(...r.things);
    debug.gediminas = r.debug;
    spots.gediminas = spots.main = { x: ge.x, z: ge.z };
    away.push({ x: ge.x, z: ge.z, d: 45 });
  } else failed.push('gediminas');

  const tr = pickPlot(world, obstacles, rng, TR_HW, TR_HD, { ideal: 80, away }) ?? pickPlot(world, obstacles, rng, TR_HW, TR_HD, { ideal: 80, away, margin: 1.5 });
  if (tr) {
    G.guard(tr, TR_HW, TR_HD);
    const r = buildTrakai(scene, obstacles, tr, ctx, kit, world);
    things.push(...r.things);
    debug.trakai = r.debug;
    spots.trakai = { x: tr.x, z: tr.z };
    away.push({ x: tr.x, z: tr.z, d: 40 });
  } else failed.push('trakai');

  const sc = pickPlot(world, obstacles, rng, SC_HW, SC_HD, { ideal: 50, away });
  if (sc) {
    G.guard(sc, SC_HW, SC_HD);
    const r = buildCatarina(scene, obstacles, sc, ctx, kit);
    things.push(...r.things);
    debug.catarina = r.debug;
    spots.catarina = { x: sc.x, z: sc.z };
  } else failed.push('catarina');

  G.release();
  if (failed.length) debug.failed = failed;
  kit.setDebug({ ...debug, spots, count: Object.keys(spots).filter((k) => k !== 'main').length });
  return things;
}
