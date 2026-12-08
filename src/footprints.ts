import * as THREE from 'three';
import { footprintsOf } from './claims';

/**
 * QA (?debug only): the ground footprint (world AABB on x/z) of everything placed in the city, so a script can list
 * attractions that overlap or sit glued to each other (Telmo, 2026-12-08: «as coisas continuam sobrepostas»).
 *
 *  - `tagSceneAdds(scene)` wraps scene.add so each top-level object remembers who added it (function@file from the
 *    stack — e.g. `createFlowerBed@props`);
 *  - `recordFootprints(scene, skip)` (after the city is built, before coins/creatures) writes
 *    `document.body.dataset.footprints` = [[name, minX, maxX, minZ, maxZ], …].
 */

const frameRe = /at (?:((?:new )?[\w$.<>]+) )?\(?[^()]*\/src\/([\w/-]+)\.ts[^()]*\)?/;

function source(): string {
  const lines = (new Error().stack ?? '').split('\n').slice(3);
  const out: string[] = [];
  for (const l of lines) {
    const m = frameRe.exec(l);
    if (!m) continue;
    const fn = (m[1] ?? 'anon').replace(/^Object\./, '').replace(/^new /, 'new ');
    out.push(`${fn}@${m[2].replace(/^.*\//, '')}`);
    if (out.length >= 3) break;
  }
  return out.join('<');
}

export function tagSceneAdds(scene: THREE.Scene): void {
  const orig = scene.add.bind(scene);
  scene.add = ((...objs: THREE.Object3D[]) => {
    const src = source();
    for (const o of objs) if (o && !o.userData.fpSrc) o.userData.fpSrc = src;
    return orig(...objs);
  }) as typeof scene.add;
}

export function recordFootprints(scene: THREE.Scene, skip: THREE.Object3D[]): void {
  const out: [string, number, number, number, number][] = [];
  const r = (v: number) => Math.round(v * 10) / 10;
  scene.updateMatrixWorld(true);
  for (const o of scene.children) {
    if (skip.includes(o)) continue;
    for (const b of footprintsOf(o)) out.push([String(o.userData.fpSrc ?? o.name ?? o.type), r(b.min.x), r(b.max.x), r(b.min.z), r(b.max.z)]);
  }
  document.body.dataset.footprints = JSON.stringify(out);
  document.body.dataset.fpSeq = String(Number(document.body.dataset.fpSeq ?? 0) + 1);
}
