import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AIRPORT_ZONE } from './airport';
import { inNoSpawn, inPlayArea, isFree } from './spawn';
import { ROADS, SPAWN, onRoad, type Obstacle, type World } from './world';

/**
 * Nuuk coberta de neve (Telmo, 2026-12-08: "Em Nuuk coloca mais neve espalhada"). Só decoração, sem UI:
 *
 *  - neve nos telhados dos edifícios (camada branca que sobressai um pouco + um montinho por cima);
 *  - montes de neve baixos (≤ 0,4 m, sem colisão) ao longo das bermas das ruas, com falhas nos cruzamentos e à volta
 *    de tudo o que lá está (candeeiros, paragens, portas…);
 *  - montinhos espalhados pela relva e pelas praças;
 *  - pinheiros nevados (com tronco sólido) em sítios livres, longe das ruas;
 *  - as copas verdes das árvores que já existem ficam brancas por cima (cores por vértice: 0 draw calls a mais).
 *
 * Construído no fim de addCityExtras (depois de edifícios, recintos, ex-líbris e animais; antes de moedas, personagens
 * e monstros). Nada nasce dentro de obstáculos, de zonas sem nascimentos nem por cima de outras malhas (caixas de
 * todas as malhas da cena até 2,2 m de altura). 3 InstancedMeshes no total (telhados · montes · pinheiros).
 */

const SNOW = 0xffffff;
const BANK_OFF = 5.05; // centre of the roadside bank from the road centre line (road edge at 4)
const CROSS_CLEAR = 9; // no bank ± this around an intersection (crossings stay open)
const MOUNDS = 90;
const PINES = 16;

/** XZ boxes of everything already in the scene (near the ground), in a coarse grid for quick "is anything here?". */
class Occupancy {
  private cells = new Map<number, number[]>();
  private boxes: number[] = [];
  private static readonly C = 6;
  add(minX: number, maxX: number, minZ: number, maxZ: number): void {
    const id = this.boxes.length / 4;
    this.boxes.push(minX, maxX, minZ, maxZ);
    const C = Occupancy.C;
    for (let cx = Math.floor(minX / C); cx <= Math.floor(maxX / C); cx++)
      for (let cz = Math.floor(minZ / C); cz <= Math.floor(maxZ / C); cz++) {
        const k = cx * 1000 + cz;
        const list = this.cells.get(k);
        if (list) list.push(id);
        else this.cells.set(k, [id]);
      }
  }
  /** True if a circle (x, z, r) overlaps no recorded box. */
  free(x: number, z: number, r: number): boolean {
    const C = Occupancy.C;
    const b = this.boxes;
    for (let cx = Math.floor((x - r) / C); cx <= Math.floor((x + r) / C); cx++)
      for (let cz = Math.floor((z - r) / C); cz <= Math.floor((z + r) / C); cz++) {
        for (const id of this.cells.get(cx * 1000 + cz) ?? []) {
          const i = id * 4;
          const px = Math.max(b[i], Math.min(x, b[i + 1]));
          const pz = Math.max(b[i + 2], Math.min(z, b[i + 3]));
          if ((x - px) ** 2 + (z - pz) ** 2 < r * r) return false;
        }
      }
    return true;
  }
}

function sceneOccupancy(scene: THREE.Scene): Occupancy {
  const occ = new Occupancy();
  const box = new THREE.Box3();
  const m = new THREE.Matrix4();
  const im = new THREE.Matrix4();
  scene.updateMatrixWorld(true);
  const push = (): void => {
    if (box.isEmpty() || box.min.y > 2.2) return; // clouds, lamp heads, roofs: up in the air
    // ground, roads, big floors (flat and huge); a big tall thing (the glacier) still counts
    if ((box.max.x - box.min.x > 40 || box.max.z - box.min.z > 40) && box.max.y - box.min.y < 0.5) return;
    occ.add(box.min.x, box.max.x, box.min.z, box.max.z);
  };
  scene.traverseVisible((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const g = mesh.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    if (!g.boundingBox) return;
    const inst = o as THREE.InstancedMesh;
    if (inst.isInstancedMesh) {
      for (let i = 0; i < inst.count; i++) {
        inst.getMatrixAt(i, im);
        box.copy(g.boundingBox).applyMatrix4(m.multiplyMatrices(inst.matrixWorld, im));
        push();
      }
    } else {
      box.copy(g.boundingBox).applyMatrix4(mesh.matrixWorld);
      push();
    }
  });
  return occ;
}

const inAirport = (x: number, z: number, r: number): boolean => {
  const a = AIRPORT_ZONE;
  return x > a.minX - r && x < a.maxX + r && z > a.minZ - r && z < a.maxZ + r;
};

/** Green tree crowns already in the city: white on the up-facing faces (snow on the branches). */
function snowOnCrowns(scene: THREE.Scene): number {
  const n = new THREE.Vector3();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const nm = new THREE.Matrix3();
  const size = new THREE.Vector3();
  const box = new THREE.Box3();
  const found: THREE.Mesh[] = [];
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || (o as THREE.InstancedMesh).isInstancedMesh) return;
    const t = mesh.geometry?.type ?? '';
    if (!/Icosahedron|Sphere|Cone|Dodecahedron|Octahedron/.test(t)) return;
    const mat = mesh.material as THREE.MeshStandardMaterial;
    if (Array.isArray(mat) || !mat.color || mat.vertexColors) return;
    const { r, g, b: bl } = mat.color;
    if (!(g > 0.2 && g > r * 1.25 && g > bl * 1.1)) return; // green leaves only
    box.setFromObject(mesh);
    box.getSize(size);
    if (Math.min(size.x, size.z) < 0.8 || box.max.y < 1.6) return; // bushes / small green bits stay green
    found.push(mesh);
  });
  for (const mesh of found) {
    const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    const pos = geo.getAttribute('position');
    const col = new Float32Array(pos.count * 3);
    const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
    const leaf = mat.color.clone();
    mat.color.setHex(0xffffff);
    mat.vertexColors = true;
    nm.getNormalMatrix(mesh.matrixWorld);
    for (let i = 0; i + 2 < pos.count; i += 3) {
      a.fromBufferAttribute(pos, i);
      b.fromBufferAttribute(pos, i + 1);
      c.fromBufferAttribute(pos, i + 2);
      n.subVectors(c, b).cross(a.sub(b)).applyMatrix3(nm).normalize();
      const snowy = n.y > 0.42;
      for (let k = 0; k < 3; k++) {
        const j = (i + k) * 3;
        col[j] = snowy ? 0.97 : leaf.r;
        col[j + 1] = snowy ? 0.98 : leaf.g;
        col[j + 2] = snowy ? 1 : leaf.b;
      }
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    mesh.geometry = geo;
    mesh.material = mat;
  }
  return found.length;
}

/** One snowy pine: trunk + 3 green tiers, each with a white cap. Vertex colours, unit height ≈ 1. */
function pineGeometry(): THREE.BufferGeometry {
  const paint = (g: THREE.BufferGeometry, hex: number): THREE.BufferGeometry => {
    const gg = g.index ? g.toNonIndexed() : g;
    const c = new THREE.Color(hex);
    const arr = new Float32Array(gg.getAttribute('position').count * 3);
    for (let i = 0; i < arr.length; i += 3) arr.set([c.r, c.g, c.b], i);
    gg.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    gg.deleteAttribute('uv');
    return gg;
  };
  const parts: THREE.BufferGeometry[] = [paint(new THREE.CylinderGeometry(0.035, 0.05, 0.22, 6).translate(0, 0.11, 0), 0x6b4a32)];
  const tiers = [
    [0.36, 0.38, 0.17],
    [0.28, 0.32, 0.42],
    [0.19, 0.28, 0.64],
  ];
  for (const [r, h, y] of tiers) {
    parts.push(paint(new THREE.ConeGeometry(r, h, 8).translate(0, y + h / 2, 0), 0x2f7d4a));
    // white cap: the top 45 % of the tier, a hair wider so it sits on the green
    parts.push(paint(new THREE.ConeGeometry(r * 0.5, h * 0.48, 8).translate(0, y + h - h * 0.24 + 0.005, 0), SNOW));
  }
  const merged = mergeGeometries(parts)!;
  merged.computeVertexNormals();
  return merged;
}

export interface NuukWinterInfo {
  roofs: number;
  banks: number;
  mounds: number;
  pines: number;
  crowns: number;
  drawCalls: number;
}

/** Builds the snow cover of Nuuk. Call once per Nuuk build (scene.clear() on a city change removes it). */
export function buildNuukWinter(scene: THREE.Scene, world: World, rng: () => number): NuukWinterInfo {
  const occ = sceneOccupancy(scene);
  const crowns = snowOnCrowns(scene);
  // a faint blue-white glow so the shaded sides of the snow stay bright (like the white ground around it)
  const snowMat = new THREE.MeshStandardMaterial({ color: SNOW, roughness: 0.95, emissive: 0x1d2128 });
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const tint = new THREE.Color();
  const shade = (): THREE.Color => tint.setRGB(0.93 + rng() * 0.07, 0.95 + rng() * 0.05, 1); // snow is a little blue here and there

  // --- roofs: a white slab over every placeholder building (overhanging a little so it shows from the street)
  const roofs = [...world.buildings].filter((b) => b.roof !== undefined);
  const roofMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), snowMat, Math.max(1, roofs.length));
  roofMesh.count = roofs.length;
  roofMesh.receiveShadow = true;
  roofs.forEach((b, i) => {
    const w = b.maxX - b.minX + 0.3;
    const d = b.maxZ - b.minZ + 0.3;
    m.compose(p.set((b.minX + b.maxX) / 2, b.roof! + 0.16, (b.minZ + b.maxZ) / 2), q.identity(), s.set(w, 0.36, d));
    roofMesh.setMatrixAt(i, m);
  });
  roofMesh.name = 'nuuk-snow-roofs';
  scene.add(roofMesh);

  // --- domes: roadside banks, lumps on roofs and mounds on the open ground (one InstancedMesh)
  type Dome = { x: number; y: number; z: number; rx: number; h: number; rz: number; yaw: number };
  const domes: Dome[] = [];
  for (const b of roofs) {
    const w = b.maxX - b.minX;
    const d = b.maxZ - b.minZ;
    domes.push({
      x: (b.minX + b.maxX) / 2 + (rng() - 0.5) * w * 0.3,
      y: b.roof! + 0.3,
      z: (b.minZ + b.maxZ) / 2 + (rng() - 0.5) * d * 0.3,
      rx: w * (0.28 + rng() * 0.12),
      h: 0.35 + rng() * 0.3,
      rz: d * (0.28 + rng() * 0.12),
      yaw: 0,
    });
  }
  const roofLumps = domes.length;

  // roadside banks: both sides of every road, in overlapping pieces, with gaps
  const ok = (x: number, z: number, r: number): boolean =>
    inPlayArea(x, z, r) &&
    !inAirport(x, z, r + 1) &&
    isFree(x, z, r + 0.6, world.obstacles) &&
    !inNoSpawn(x, z, r + 0.5) &&
    occ.free(x, z, r + 0.6) &&
    Math.hypot(x - SPAWN.x, z - SPAWN.z) > r + 3.5;
  let banks = 0;
  const lim = ROADS.extent - 6;
  const crossings = (vertical: boolean): readonly number[] => (vertical ? ROADS.zs : ROADS.xs);
  for (const vertical of [true, false]) {
    for (const at of vertical ? ROADS.xs : ROADS.zs) {
      for (const side of [-1, 1]) {
        let t = -lim + rng() * 2;
        while (t < lim) {
          const len = 1.6 + rng() * 1.6; // half-length of this piece
          const step = len * 1.25;
          if (rng() < 0.12) {
            t += step * 1.6; // a natural gap
            continue;
          }
          if (crossings(vertical).some((c) => Math.abs(t - c) < CROSS_CLEAR + len)) {
            t += step;
            continue;
          }
          const across = 0.45 + rng() * 0.3;
          const off = side * (BANK_OFF + (rng() - 0.5) * 0.25);
          const x = vertical ? at + off : t;
          const z = vertical ? t : at + off;
          // the whole piece must be clear: test its two ends and its middle
          const ex = vertical ? 0 : len * 0.8;
          const ez = vertical ? len * 0.8 : 0;
          if (ok(x, z, across) && ok(x - ex, z - ez, across) && ok(x + ex, z + ez, across) && !onRoad(x, z, 0.1)) {
            domes.push({ x, y: 0, z, rx: vertical ? across : len, h: 0.22 + rng() * 0.16, rz: vertical ? len : across, yaw: (rng() - 0.5) * 0.08 });
            banks++;
          }
          t += step;
        }
      }
    }
  }

  // pines first (they are solid), then the mounds keep clear of them too
  const pines: { x: number; z: number; h: number; yaw: number }[] = [];
  for (let tries = 0; tries < 500 && pines.length < PINES; tries++) {
    const x = (rng() * 2 - 1) * (ROADS.extent - 12);
    const z = (rng() * 2 - 1) * (ROADS.extent - 12);
    if (onRoad(x, z, 6) || !ok(x, z, 3.2) || pines.some((o) => Math.hypot(o.x - x, o.z - z) < 7)) continue;
    pines.push({ x, z, h: 4.2 + rng() * 2.6, yaw: rng() * Math.PI * 2 });
  }
  const pineMesh = new THREE.InstancedMesh(pineGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }), Math.max(1, pines.length));
  pineMesh.count = pines.length;
  pineMesh.castShadow = true;
  pineMesh.receiveShadow = true;
  pines.forEach((o, i) => {
    m.compose(p.set(o.x, 0, o.z), q.setFromAxisAngle(up, o.yaw), s.set(o.h, o.h, o.h));
    pineMesh.setMatrixAt(i, m);
    const half = 0.9; // the low branches: she walks round the tree, never through it
    const ob: Obstacle = { minX: o.x - half, maxX: o.x + half, minZ: o.z - half, maxZ: o.z + half };
    world.obstacles.push(ob);
    occ.add(o.x - 1.6, o.x + 1.6, o.z - 1.6, o.z + 1.6); // the lowest branches: no mound under them
    // a little drift at the foot of the trunk
    domes.push({ x: o.x, y: 0, z: o.z, rx: 1.5, h: 0.2, rz: 1.5, yaw: 0 });
  });
  pineMesh.name = 'nuuk-snow-pines';
  pineMesh.computeBoundingSphere();
  scene.add(pineMesh);

  // mounds on the open ground (grass, squares) — off the roads and pavements
  let mounds = 0;
  for (let tries = 0; tries < 900 && mounds < MOUNDS; tries++) {
    const x = (rng() * 2 - 1) * (ROADS.extent - 6);
    const z = (rng() * 2 - 1) * (ROADS.extent - 6);
    const rx = 0.6 + rng() * 1.5;
    const rz = rx * (0.6 + rng() * 0.5);
    const r = Math.max(rx, rz);
    if (onRoad(x, z, 3 + r) || !ok(x, z, r)) continue;
    domes.push({ x, y: 0, z, rx, h: 0.15 + rng() * 0.25, rz, yaw: rng() * Math.PI });
    occ.add(x - r, x + r, z - r, z + r);
    mounds++;
  }

  const domeGeo = new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  const domeMesh = new THREE.InstancedMesh(domeGeo, snowMat, Math.max(1, domes.length));
  domeMesh.count = domes.length;
  domeMesh.receiveShadow = true;
  domes.forEach((d, i) => {
    // ground domes sink 2 cm so their rim never flickers against the white ground
    m.compose(p.set(d.x, d.y - (d.y === 0 ? 0.02 : 0), d.z), q.setFromAxisAngle(up, d.yaw), s.set(d.rx, Math.min(d.h, 0.4), d.rz));
    domeMesh.setMatrixAt(i, m);
    domeMesh.setColorAt(i, shade());
  });
  domeMesh.name = 'nuuk-snow-mounds';
  domeMesh.computeBoundingSphere();
  scene.add(domeMesh);

  return {
    roofs: roofs.length,
    banks,
    mounds: mounds + roofLumps,
    pines: pines.length,
    crowns,
    drawCalls: 3,
  };
}
