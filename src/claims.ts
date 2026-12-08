import * as THREE from 'three';
import { reserveGround } from './places';
import type { Obstacle } from './world';

/**
 * «As atrações nunca se sobrepõem» (Telmo, 2026-12-08) — the systematic version.
 *
 * While the city is built (main.ts addCityExtras), every thing a step adds to the scene has its ground footprint
 * (world AABB of its meshes) claimed as reserved ground the moment the step returns. With the ground guards on
 * (places.ts guardReservedGround), reserved ground also stands in the obstacle list, so EVERY later placer — the
 * shared helpers (roadsideSite / openSpot / parkSite…) and the custom ones (hospital, landmark plots, folk…) —
 * keeps off it, walkable things included (macaca, xilofone, canteiros, pistas…). The guards come out of the
 * obstacle list when the city is finished, so nothing blocks her.
 */

const seen = new WeakSet<THREE.Object3D>();
const tmp = new THREE.Box3();

function boxOf(o: THREE.Object3D): THREE.Box3 | null {
  tmp.makeEmpty();
  // instanced crowds (umbrellas, towels…): a box cached before their instances were set would sit at the origin
  o.traverse((c) => {
    if ((c as THREE.InstancedMesh).isInstancedMesh) (c as THREE.InstancedMesh).computeBoundingBox();
  });
  tmp.setFromObject(o);
  if (tmp.isEmpty() || !Number.isFinite(tmp.min.x)) return null;
  return tmp.clone();
}

/**
 * Ground footprints (world AABBs) of one top-level object. A big group whose children are things scattered over
 * the city (street animals, flocks…) — its children cover < 25 % of its box — gives one footprint per child.
 * Sky things, whole-city meshes and empty holders give none.
 */
export function footprintsOf(o: THREE.Object3D): THREE.Box3[] {
  if (!o.visible || (o as THREE.Light).isLight) return [];
  const b = boxOf(o);
  if (!b || b.min.y > 2.5) return [];
  const w = b.max.x - b.min.x;
  const d = b.max.z - b.min.z;
  if (w < 0.05 && d < 0.05) return [];
  if ((w > 25 || d > 25) && o.children.length > 1) {
    const kids = o.children.flatMap((c) => footprintsOf(c));
    const area = kids.reduce((s, k) => s + (k.max.x - k.min.x) * (k.max.z - k.min.z), 0);
    if (area < w * d * 0.25) return kids;
  }
  if (w > 75 || d > 75) return []; // ground, roads, beach…
  return [b];
}

/** Everything already in the scene (ground, roads, buildings, airport, street lamps…) is not claimed. */
export function markPlaced(scene: THREE.Object3D): void {
  for (const o of scene.children) seen.add(o);
}

/** Claim the footprint (+ gap) of each top-level object added since the last call. */
export function claimPlaced(scene: THREE.Object3D, obstacles: Obstacle[], gap = 1.5): void {
  scene.updateMatrixWorld(true);
  for (const o of scene.children) {
    if (seen.has(o)) continue;
    seen.add(o);
    for (const b of footprintsOf(o)) reserveGround(obstacles, { minX: b.min.x, maxX: b.max.x, minZ: b.min.z, maxZ: b.max.z }, gap);
  }
}
