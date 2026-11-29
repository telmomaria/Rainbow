import * as THREE from 'three';
import { tone } from './audio';
import type { GameCtx } from './gamectx';
import {
  bells,
  frame,
  paving,
  Painter,
  pickEdgePlot,
  pickPlot,
  plotGuards,
  plotRoot,
  sayEvery,
  splash,
  xz,
  type CityKit,
  type Plot,
} from './landmarks-kit';
import { gemMesh } from './places';
import type { Interactable, Obstacle, World } from './world';

/**
 * Nuuk — ex-líbris (Telmo, 2026-11-28). Tudo só nesta cidade (BY_CITY em landmarks.ts).
 *
 *  - Glaciar (inspirado no glaciar de Jakobshavn / fiorde gelado de Ilulissat): numa ponta do mapa (a parte de trás do
 *    terreno encostada à borda), uma grande parede de gelo branco-azulado com fendas e o manto de gelo a subir atrás;
 *    à frente, água escura do fiorde com icebergues a balançar. Na margem (neve, rochas, uma vedação baixa) ela vê
 *    tudo; não se entra na água. Chegar à margem / tocar no glaciar = um pedaço de gelo cai ao mar (estrondo +
 *    salpicos); quando ela anda por perto também cai um de vez em quando. Joia num bloco de gelo na margem.
 *  - Catedral de Nuuk (Igreja do Nosso Salvador): igrejinha de madeira vermelha com frisos brancos, telhado muito
 *    inclinado e uma torre branca com coruchéu. Chegar à porta = o sino toca e balança. Joia junto aos degraus.
 *
 * Fica longe do campo de neve (snowplay.ts: zona no-spawn, que pickPlot/pickEdgePlot evitam).
 * Sem UI; uma malha (cores por vértice) por monumento; partes animadas à parte.
 */

/* ------------------------------------------------------------------ Glaciar */

const GL_HW = 26;
const GL_HD = 15;
const SHORE_Z = 10; // water from -GL_HD to SHORE_Z (local), shore beyond
const CLIFF_Z = -12.5; // the ice front (in the water)
const ICE = 0xeef6fb;
const ICE_B = 0xbfe0f2;
const ICE_D = 0x6fa8cf;

function buildGlacier(scene: THREE.Scene, obstacles: Obstacle[], plot: Plot, ctx: GameCtx, kit: CityKit, rng: () => number) {
  const root = plotRoot(scene, plot);
  const F = frame(plot, obstacles);
  // fjord water (dark blue), extends under the ice and past the map edge
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(GL_HW * 2, SHORE_Z + GL_HD + 20),
    new THREE.MeshStandardMaterial({ color: 0x1b4a6e, roughness: 0.25, metalness: 0.15 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, 0.04, (SHORE_Z - GL_HD - 20) / 2);
  water.receiveShadow = true;
  root.add(water);
  const p = new Painter();
  // the ice front: a row of tall blocks of different heights and depths (seracs), with dark crevasses
  for (let x = -GL_HW + 1; x < GL_HW; x += 2.6) {
    const h = 10 + rng() * 5;
    const d = 3 + rng() * 2;
    const zf = CLIFF_Z - rng() * 1.6;
    p.box(rng() < 0.3 ? ICE_B : ICE, 2.8, h + 1, d, x, (h - 1) / 2, zf - d / 2, (rng() - 0.5) * 0.12);
    p.box(ICE, 2.5, 0.8, d * 0.8, x + (rng() - 0.5) * 0.5, h + 0.2, zf - d / 2, rng() * 0.6, 0.15, 0.1); // jagged top
    if (rng() < 0.7) p.box(ICE_D, 0.25, h * 0.7, 0.2, x + 1.3, h * 0.45, zf + 0.02); // crevasse
    if (rng() < 0.5) p.box(ICE_D, 0.18, h * 0.45, 0.2, x - 0.4, h * 0.6, zf + 0.02);
  }
  // the ice sheet climbing behind (wide slabs going up and back), with long blue crevasses
  for (let i = 0; i < 4; i++) {
    const z = CLIFF_Z - 6 - i * 6;
    const y = 13 + i * 3;
    p.box(i % 2 ? ICE : 0xf6fafc, GL_HW * 2 + 6 + i * 6, 3, 7, 0, y - 1.5, z, 0, -0.12);
    for (let k = 0; k < 5; k++) p.box(ICE_D, 0.3, 0.1, 5, -GL_HW + 6 + k * 10 + rng() * 4, y + 0.02, z, rng() * 0.4 - 0.2);
  }
  // rocky banks on both sides of the fjord (dark rock with snow caps), shore rocks
  for (const s of [-1, 1]) {
    for (let z = -GL_HD - 6; z <= SHORE_Z; z += 3.2) {
      const h = 2 + rng() * 3 + (z < -GL_HD ? 4 : 0);
      p.ball(0x4a4f57, 2.2, s * (GL_HW - 0.8), h * 0.4, z, h / 2.6);
      p.ball(0xffffff, 1.4, s * (GL_HW - 0.8), h * 0.4 + h * 0.62, z, 0.45);
    }
  }
  for (let i = 0; i < 9; i++) p.ball(0x5c636d, 0.5 + rng() * 0.5, -20 + i * 5 + rng() * 2, 0.25, SHORE_Z + 1.2 + rng() * 2, 0.6);
  // low wooden fence along the shore (the water starts right behind it)
  for (let x = -GL_HW + 2.5; x <= GL_HW - 2.5; x += 2.5) p.box(0x6b4a2b, 0.14, 1.0, 0.14, x, 0.5, SHORE_Z + 0.1);
  p.box(0x7a5c3a, GL_HW * 2 - 5, 0.1, 0.1, 0, 0.95, SHORE_Z + 0.1);
  p.box(0x7a5c3a, GL_HW * 2 - 5, 0.08, 0.08, 0, 0.55, SHORE_Z + 0.1);
  // ice block for the jewel, on the shore
  p.box(ICE_B, 0.9, 0.9, 0.9, 8, 0.45, SHORE_Z + 2.6, 0.3);
  const glacier = p.mesh();
  root.add(glacier);
  // solids: the fjord water + the ice behind it (never walked on), the ice block of the jewel
  F.solid(-GL_HW, GL_HW, -GL_HD - 20, SHORE_Z);
  F.solid(7.5, 8.5, SHORE_Z + 2.1, SHORE_Z + 3.1, 0.9);

  // icebergs floating in the fjord (gentle bobbing)
  const bergMat = new THREE.MeshStandardMaterial({ color: 0xf2f9fd, flatShading: true, roughness: 0.6 });
  const bergGeo = new THREE.IcosahedronGeometry(1, 0);
  const bergs: { m: THREE.Mesh; y: number; ph: number }[] = [];
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(bergGeo, bergMat);
    const s = 1 + rng() * 2;
    m.scale.set(s * (1 + rng() * 0.6), s * (0.6 + rng() * 0.6), s * (1 + rng() * 0.4));
    const x = -20 + (i / 7) * 40 + (rng() - 0.5) * 3;
    const z = -7 + rng() * 13;
    m.position.set(x, s * 0.25, z);
    m.rotation.y = rng() * Math.PI;
    m.castShadow = true;
    root.add(m);
    bergs.push({ m, y: s * 0.25, ph: rng() * 6 });
  }

  // calving: a chunk breaks off the ice front, falls, splashes, then drifts and melts away
  const chunkMat = new THREE.MeshStandardMaterial({ color: 0xe3f2fb, flatShading: true });
  const chunk = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.8, 2.0), chunkMat);
  chunk.visible = false;
  root.add(chunk);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.2, 24), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;
  root.add(ring);
  const sprayMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
  const sprayGeo = new THREE.IcosahedronGeometry(0.25, 0);
  const spray: { m: THREE.Mesh; v: THREE.Vector3 }[] = [];
  for (let i = 0; i < 12; i++) {
    const m = new THREE.Mesh(sprayGeo, sprayMat);
    m.visible = false;
    root.add(m);
    spray.push({ m, v: new THREE.Vector3() });
  }
  let phase: 'idle' | 'fall' | 'float' = 'idle';
  let vy = 0;
  let pt = 0;
  let autoT = 12;
  let calves = 0;
  const calve = (): boolean => {
    if (phase !== 'idle') return false;
    phase = 'fall';
    vy = 0;
    pt = 0;
    calves++;
    chunk.position.set(-14 + Math.random() * 28, 11, CLIFF_Z + 0.6);
    chunk.rotation.set(0, Math.random(), 0);
    chunk.scale.setScalar(1);
    chunk.visible = true;
    // the crack: a low rumble
    tone(55, 0, 0.9, 'sawtooth', 0.06);
    tone(80, 0.1, 0.6, 'triangle', 0.08);
    return true;
  };
  const say = sayEvery(ctx, 30);
  const shore = F.W(0, SHORE_Z + 2.2);
  const t0 = { t: 0 };
  const dbg: Record<string, unknown> = { at: [plot.x, plot.z], yaw: +plot.yaw.toFixed(2), shore: xz(shore), gem: xz(F.W(8, SHORE_Z + 2.6)), water: xz(F.W(0, 0)), removed: plot.removed, calves: 0 };
  return {
    things: [
      kit.diamondAt(ctx, `gem:${ctx.city()}:glaciar`, F.W(8, SHORE_Z + 2.6), (() => {
        const gem = gemMesh(0x99e9f2, 1.3);
        gem.position.set(8, 1.45, SHORE_Z + 2.6);
        root.add(gem);
        return gem;
      })()),
      {
        object: glacier,
        position: shore,
        radius: 3.2,
        interact() {
          calve();
          say(['É o glaciar de Ilulissat! Olha o gelo a cair no mar!']);
        },
        update(dt) {
          t0.t += dt;
          const t = t0.t;
          for (const b of bergs) {
            b.m.position.y = b.y + Math.sin(t * 0.8 + b.ph) * 0.12;
            b.m.rotation.z = Math.sin(t * 0.6 + b.ph) * 0.04;
          }
          // she's near the shore: now and then a piece falls by itself
          const d = Math.hypot(ctx.player.x - shore.x, ctx.player.z - shore.z);
          if (d < 40 && !ctx.isPaused()) {
            autoT -= dt;
            if (autoT <= 0) {
              autoT = 16 + Math.random() * 10;
              calve();
            }
          }
          if (phase === 'fall') {
            vy -= 9.8 * dt;
            chunk.position.y += vy * dt;
            chunk.position.z += dt * 1.2;
            chunk.rotation.x += dt * 1.4;
            if (chunk.position.y <= 0.6) {
              phase = 'float';
              pt = 0;
              splash(true);
              ring.position.set(chunk.position.x, 0.08, chunk.position.z);
              ring.visible = true;
              for (const s of spray) {
                s.m.position.set(chunk.position.x, 0.5, chunk.position.z);
                s.v.set((Math.random() - 0.5) * 5, 4 + Math.random() * 4, (Math.random() - 0.2) * 4);
                s.m.visible = true;
              }
            }
          } else if (phase === 'float') {
            pt += dt;
            chunk.position.y = 0.6 + Math.sin(pt * 2.5) * 0.25 * Math.max(0, 1 - pt / 3) - pt * 0.12;
            chunk.position.z += dt * 0.5;
            chunk.rotation.x *= 0.97;
            const rs = 1 + pt * 6;
            ring.scale.set(rs, rs, rs);
            ringMat.opacity = Math.max(0, 0.8 - pt * 0.4);
            for (const s of spray) {
              if (!s.m.visible) continue;
              s.v.y -= 9.8 * dt;
              s.m.position.addScaledVector(s.v, dt);
              if (s.m.position.y < 0) s.m.visible = false;
            }
            if (pt > 2) chunk.scale.setScalar(Math.max(0.01, 1 - (pt - 2) / 4));
            if (pt > 6) {
              phase = 'idle';
              chunk.visible = false;
              ring.visible = false;
            }
          }
        },
      } satisfies Interactable,
      {
        // QA hook: lets ?debug count the calvings (no mesh to tap, far outside the map)
        object: new THREE.Object3D(),
        position: new THREE.Vector3(1e5, 0, 1e5),
        radius: 0,
        interact() {},
        update() {
          dbg.calves = calves;
        },
      },
    ],
    debug: dbg,
  };
}

/* ------------------------------------------------------------------ Catedral de Nuuk */

const CA_HW = 7;
const CA_HD = 9.5;

function buildCathedral(scene: THREE.Scene, obstacles: Obstacle[], plot: Plot, ctx: GameCtx, kit: CityKit) {
  const root = plotRoot(scene, plot);
  const F = frame(plot, obstacles);
  paving(root, CA_HW * 2, CA_HD * 2, 0xdfe5ea);
  const RED = 0xb3262e;
  const RED_D = 0x8f1d24;
  const WHITE = 0xffffff;
  const ROOF = 0x33373d;
  const p = new Painter();
  const FZ = 4.5; // front wall (local z)
  const L = 11; // nave length
  const W = 6;
  const H = 4.6;
  const cz = FZ - L / 2;
  p.box(RED, W, H, L, 0, H / 2, cz);
  // vertical boards (wooden siding) on the long sides, white corner boards and eaves
  for (const s of [-1, 1]) for (let z = FZ - L + 0.5; z < FZ; z += 0.7) p.box(RED_D, 0.04, H - 0.2, 0.06, s * (W / 2 + 0.02), H / 2, z);
  for (const [x, z] of [[-W / 2, FZ], [W / 2, FZ], [-W / 2, FZ - L], [W / 2, FZ - L]] as const) p.box(WHITE, 0.22, H, 0.22, x, H / 2, z);
  p.box(WHITE, W + 0.4, 0.2, L + 0.4, 0, H, cz);
  p.box(0x6d6a66, W + 0.2, 0.4, L + 0.2, 0, 0.2, cz); // stone footing
  // steep roof (gable along the nave) and the front/back gable triangles in red with white edging
  p.gable(ROOF, L + 0.6, W + 1.0, 4.6, 0, H + 0.1, cz, Math.PI / 2);
  for (const z of [FZ + 0.01, FZ - L - 0.01]) p.gable(RED, 0.1, W, 4.2, 0, H + 0.1, z, Math.PI / 2);
  // tall windows with white frames along the sides, round window in the front gable
  for (const s of [-1, 1]) {
    for (let z = FZ - 2; z > FZ - L + 1; z -= 2.6) {
      p.box(WHITE, 0.1, 2.5, 1.1, s * (W / 2 + 0.05), 2.4, z);
      p.box(0x2c4a63, 0.12, 2.1, 0.75, s * (W / 2 + 0.06), 2.4, z);
    }
  }
  p.cyl(WHITE, 0.6, 0.6, 0.1, 0, H + 1.6, FZ + 0.05, 12, 0, Math.PI / 2);
  p.cyl(0x2c4a63, 0.42, 0.42, 0.12, 0, H + 1.6, FZ + 0.06, 12, 0, Math.PI / 2);
  // front door with a white frame, little porch roof, steps
  p.box(WHITE, 1.9, 2.9, 0.12, 0, 1.45, FZ + 0.06);
  p.box(0x5a3d2b, 1.5, 2.6, 0.14, 0, 1.3, FZ + 0.08);
  p.gable(WHITE, 1.2, 2.4, 0.6, 0, 3.0, FZ + 0.6, Math.PI / 2);
  for (let i = 0; i < 2; i++) p.box(0x9aa3ab, 2.6 - i * 0.5, 0.18, 0.6, 0, 0.09 + i * 0.18, FZ + 0.9 - i * 0.4);
  // the white bell tower on the front of the roof: square base, open belfry, slender spire with a ball
  const TZ = FZ - 1.2;
  const TB = H + 3.0; // where the tower comes out of the roof
  p.box(WHITE, 1.7, 3.4, 1.7, 0, TB + 0.4, TZ);
  p.box(0xe9ecef, 1.9, 0.2, 1.9, 0, TB + 2.2, TZ);
  for (const [x, z] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]] as const) p.box(WHITE, 0.25, 1.4, 0.25, x, TB + 3.0, TZ + z);
  p.box(0xe9ecef, 1.9, 0.2, 1.9, 0, TB + 3.8, TZ);
  p.cone(WHITE, 1.05, 3.6, 0, TB + 5.7, TZ, 8);
  p.ball(0xd4af37, 0.16, 0, TB + 7.6, TZ);
  p.cyl(0xd4af37, 0.03, 0.03, 0.8, 0, TB + 8.0, TZ, 4);
  p.box(0xd4af37, 0.4, 0.04, 0.04, 0, TB + 8.15, TZ);
  // jewel pedestal by the steps (left)
  p.box(0x9aa3ab, 0.8, 0.85, 0.8, -2.2, 0.42, FZ + 1.4);
  const church = p.mesh();
  root.add(church);

  // the bell in the belfry
  const bell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.38, 0.6, 10).translate(0, -0.3, 0),
    new THREE.MeshStandardMaterial({ color: 0xd4a73a, metalness: 0.6, roughness: 0.35 }),
  );
  bell.position.set(0, TB + 3.6, TZ);
  root.add(bell);

  const gem = gemMesh(0xff6b6b, 1.2);
  gem.position.set(-2.2, 1.4, FZ + 1.4);
  root.add(gem);

  F.solid(-W / 2 - 0.2, W / 2 + 0.2, FZ - L - 0.2, FZ + 0.2, 16);
  F.solid(-2.6, -1.8, FZ + 1.0, FZ + 1.8, 0.85);

  let ring = 0;
  let t = 0;
  const say = sayEvery(ctx, 25);
  const door = F.W(0.6, FZ + 2.0);
  return {
    things: [
      kit.diamondAt(ctx, `gem:${ctx.city()}:catedral`, F.W(-2.2, FZ + 1.4), gem),
      {
        object: church,
        position: door,
        radius: 1.9,
        interact() {
          if (ring < 1) {
            ring = 4;
            bells(4, 440);
          }
          say(['É a Catedral de Nuuk, a Igreja do Nosso Salvador!']);
        },
        update(dt) {
          t += dt;
          if (ring > 0) ring = Math.max(0, ring - dt);
          bell.rotation.x = Math.sin(t * 5.7) * 0.6 * Math.min(1, ring);
        },
      } satisfies Interactable,
    ],
    debug: { at: [plot.x, plot.z], yaw: +plot.yaw.toFixed(2), door: xz(door), removed: plot.removed },
  };
}

/* ------------------------------------------------------------------ builder */

export function buildNuuk(scene: THREE.Scene, obstacles: Obstacle[], rng: () => number, ctx: GameCtx, world: World, kit: CityKit): Interactable[] {
  const things: Interactable[] = [];
  const debug: Record<string, unknown> = {};
  const spots: Record<string, { x: number; z: number }> = {};
  const failed: string[] = [];
  const G = plotGuards(world, obstacles);
  const away: { x: number; z: number; d: number }[] = [];

  const gl =
    pickEdgePlot(world, obstacles, rng, GL_HW, GL_HD, { ideal: 120, away }) ??
    pickEdgePlot(world, obstacles, rng, GL_HW - 6, GL_HD, { ideal: 120, away, margin: 1.5 });
  if (gl) {
    G.guard(gl, GL_HW, GL_HD);
    const r = buildGlacier(scene, obstacles, gl, ctx, kit, rng);
    things.push(...r.things);
    debug.glaciar = r.debug;
    spots.glaciar = spots.main = { x: gl.x, z: gl.z };
    away.push({ x: gl.x, z: gl.z, d: 45 });
  } else failed.push('glaciar');

  const ca = pickPlot(world, obstacles, rng, CA_HW, CA_HD, { ideal: 50, away });
  if (ca) {
    G.guard(ca, CA_HW, CA_HD);
    const r = buildCathedral(scene, obstacles, ca, ctx, kit);
    things.push(...r.things);
    debug.catedral = r.debug;
    spots.catedral = { x: ca.x, z: ca.z };
  } else failed.push('catedral');

  G.release();
  if (failed.length) debug.failed = failed;
  kit.setDebug({ ...debug, spots, count: Object.keys(spots).filter((k) => k !== 'main').length });
  return things;
}
