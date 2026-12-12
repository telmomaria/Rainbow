import * as THREE from 'three';
import type { City } from './cities';
import { mat, rng } from './dino-models';
import { datePalm } from './meso';
import { addNoSpawnZone, setNoSpawnZones, setPlayArea } from './spawn';
import { SPAWN, type Obstacle, type World } from './world';

/**
 * Season 2, level 4 — Antigo Egito (há cerca de 4500 anos, docs/season2.md): the desert by the Nile, the Great Pyramid
 * of Giza (a corridor into the burial chamber), a pyramid still being built (ramp, workers), the Sphinx, a town of
 * white mud-brick houses, palms and papyrus, a wooden dock with a sailing boat, crocodiles and hippos in the river.
 * This file builds the scenery; egyptplay.ts brings it to life.
 *
 * Layout (she arrives at SPAWN (7, 7) facing +X, the time machine right behind her):
 *   Great Pyramid NW (entrance on its +X face) · Sphinx NE · market E · scribe W · the pyramid being built SW ·
 *   the girl who lost her cats S · the Nile along +Z with the dock.
 */

export const EGY_HALF = 60;
export const EGY_MACHINE = { x: SPAWN.x - 8, z: SPAWN.z } as const;
/** The Great Pyramid: square base (half side), height; the entrance is in the middle of its +X face. */
export const PYR = { x: -34, z: -30, half: 15, h: 19 } as const;
/** The corridor from the entrance (+X face, x = PYR.x + half) to the chamber, and the burial chamber. */
export const CORRIDOR = { x0: PYR.x + PYR.half, x1: -29, half: 1.1, h: 3 } as const;
export const CHAMBER = { x0: -37, x1: -29, z0: -34, z1: -26, h: 4.4 } as const;
/** Where the stone block sits in the entrance, and where the workers' rope ends (she joins the pull there). */
export const BLOCK = { x: PYR.x + PYR.half - 1.15, z: PYR.z, outX: PYR.x + PYR.half + 3.6, asideZ: PYR.z - 5.2 } as const;
export const ROPE_END = { x: -6.5, z: PYR.z } as const;
export const SPHINX = { x: 24, z: -36 } as const;
/** The scarab treasure: on a low offering stone between the Sphinx's paws (top at y 0.55). */
export const SPHINX_SCARAB = { x: SPHINX.x, z: SPHINX.z + 4.3, y: 0.56 } as const;
export const MARKET = { x: 31, z: -6 } as const;
export const SCRIBE = { x: -24, z: 8 } as const;
/** The pyramid being built: a stepped core and a mud-brick ramp up its +X side. */
export const BUILD = { x: -38, z: 26, ramp0: -22, ramp1: -31, rampTop: 4 } as const;
export const CATGIRL = { x: 6, z: 26 } as const;
export const CATS = [
  { x: -6, z: -14 },
  { x: 44, z: 18 },
  { x: -46, z: 4 },
] as const;
/** River Nile: a band along +Z; the dock (a wooden pier) goes out into it. */
export const RIVER = { z0: 42, z1: 51 } as const;
export const DOCK = { x: 14, z0: 40, z1: 45.2, half: 1 } as const;
/** The sailing boat's round on the river (an ellipse); at angle π it is moored at the end of the dock. */
export const BOAT_LOOP = { x: 30, z: 46.6, rx: 16, rz: 2.2 } as const;
export const FISHER = { x: -12, z: 40.4 } as const;

const KEEP_CLEAR: { x: number; z: number; r: number }[] = [
  { x: SPAWN.x, z: SPAWN.z, r: 10 },
  { x: EGY_MACHINE.x, z: EGY_MACHINE.z, r: 5 },
  { x: MARKET.x, z: MARKET.z, r: 12 },
  { x: SCRIBE.x, z: SCRIBE.z, r: 9 },
  { x: SPHINX.x, z: SPHINX.z + 2, r: 13 },
  { x: CATGIRL.x, z: CATGIRL.z, r: 6 },
  ...CATS.map((c) => ({ x: c.x, z: c.z, r: 4 })),
  { x: DOCK.x, z: DOCK.z0 - 2, r: 6 },
  { x: FISHER.x, z: FISHER.z - 1, r: 4 },
  { x: (BLOCK.x + ROPE_END.x) / 2, z: PYR.z, r: 11 }, // the pulling crew in front of the entrance
];
const inPyr = (x: number, z: number, m: number) => Math.abs(x - PYR.x) < PYR.half + m && Math.abs(z - PYR.z) < PYR.half + m;
const inBuild = (x: number, z: number, m: number) => x > BUILD.x - 9 - m && x < BUILD.ramp0 + 2 + m && Math.abs(z - BUILD.z) < 9 + m;
const clearOf = (x: number, z: number, extra = 0) =>
  KEEP_CLEAR.every((c) => Math.hypot(x - c.x, z - c.z) > c.r + extra) && !inPyr(x, z, 3 + extra) && !inBuild(x, z, 2 + extra) && z < RIVER.z0 - 3;

function groundMesh(): THREE.Mesh {
  const g = new THREE.PlaneGeometry(520, 520, 130, 130);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const colors: number[] = [];
  const c = new THREE.Color();
  const r = rng(29);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const edge = Math.max(Math.abs(x), Math.abs(z));
    let y = 0;
    if (edge > EGY_HALF + 4) {
      // golden dunes all round (the desert)
      const k = Math.min(1, (edge - EGY_HALF - 4) / 70);
      const a = Math.atan2(z, x);
      y = k * k * (9 + 4 * Math.sin(a * 6) + 2.5 * Math.sin(a * 13 + 1));
    }
    if (z > RIVER.z0 - 1.5 && z < RIVER.z1 + 1.5 && Math.abs(x) < EGY_HALF + 60) {
      const m = Math.min(z - (RIVER.z0 - 1.5), RIVER.z1 + 1.5 - z) / 1.5;
      y -= 0.7 * Math.min(1, m);
    }
    pos.setY(i, y);
    const g0 = 0.92 + r() * 0.16;
    // desert sand; a green strip along the Nile; dark mud on the banks
    const green = Math.max(0, 1 - Math.abs(z - (RIVER.z0 - 5)) / 11);
    c.setRGB(0.93 * g0, 0.8 * g0, 0.55 * g0).lerp(new THREE.Color(0.5 * g0, 0.66 * g0, 0.32 * g0), green * 0.85);
    if (z > RIVER.z0 - 2.4 && z < RIVER.z1 + 2.4) c.setRGB(0.48 * g0, 0.4 * g0, 0.3 * g0);
    if (y > 1) c.lerp(new THREE.Color(0.98, 0.84, 0.56), Math.min(1, y / 6));
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
  m.receiveShadow = true;
  return m;
}

function desertSky(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(340, 32, 16);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vP;
      void main(){
        float h = clamp(vP.y, -0.2, 1.0);
        vec3 horizon = vec3(1.0, 0.9, 0.72);
        vec3 top = vec3(0.32, 0.6, 0.93);
        gl_FragColor = vec4(mix(horizon, top, smoothstep(0.0, 0.55, h)), 1.0);
      }`,
  });
  return new THREE.Mesh(geo, m);
}

// ---------------------------------------------------------------- canvas textures
function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}
/** Smooth white limestone casing with faint block joints (1 texture = 4 m × 2 m). */
function casingTex(): THREE.CanvasTexture {
  return canvasTex(256, 128, (g) => {
    const r = rng(3);
    for (let row = 0; row < 2; row++)
      for (let k = -1; k < 3; k++) {
        const x = k * 128 + (row % 2) * 64;
        const t = 0.9 + r() * 0.1;
        g.fillStyle = `rgb(${Math.round(236 * t)},${Math.round(219 * t)},${Math.round(175 * t)})`;
        g.fillRect(x, row * 64, 128, 64);
        g.strokeStyle = 'rgba(150,120,80,0.35)';
        g.lineWidth = 2;
        g.strokeRect(x + 1, row * 64 + 1, 126, 62);
      }
  });
}
/** A painted wall with rows of hieroglyphs and a coloured band (1 texture = 4 m × 3 m). */
export function hieroglyphTex(seed = 7): THREE.CanvasTexture {
  return canvasTex(512, 384, (g) => {
    g.fillStyle = '#e9d6a8';
    g.fillRect(0, 0, 512, 384);
    // coloured bands at the top and bottom
    const band = (y: number) => {
      ['#2f6fb3', '#e8a33d', '#b03a2e', '#2b8a3e'].forEach((c, i) => {
        g.fillStyle = c;
        for (let x = i * 16; x < 512; x += 64) g.fillRect(x, y, 16, 18);
      });
    };
    band(6);
    band(360);
    const r = rng(seed);
    // columns of signs, separated by thin lines
    for (let col = 0; col < 8; col++) {
      const cx = 32 + col * 64;
      g.strokeStyle = 'rgba(60,40,20,0.5)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(cx + 32, 34);
      g.lineTo(cx + 32, 350);
      g.stroke();
      for (let row = 0; row < 6; row++) drawGlyph(g, cx, 50 + row * 50, Math.floor(r() * 8), 0.9);
    }
  }, [0.25, 1 / 3]);
}
/** One hieroglyph-like sign (simple, readable shapes): 0 eye · 1 bird · 2 water · 3 ankh · 4 sun · 5 reed · 6 snake · 7 hand. */
export function drawGlyph(g: CanvasRenderingContext2D, x: number, y: number, kind: number, s = 1): void {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  const ink = ['#2b2b2b', '#2f6fb3', '#b03a2e', '#2b8a3e'][kind % 4];
  g.fillStyle = ink;
  g.strokeStyle = ink;
  g.lineWidth = 4;
  g.lineCap = 'round';
  switch (kind) {
    case 0: // eye
      g.beginPath();
      g.ellipse(0, 0, 16, 8, 0, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.arc(0, 0, 4, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.moveTo(-6, 8);
      g.lineTo(-10, 18);
      g.stroke();
      break;
    case 1: // bird
      g.beginPath();
      g.ellipse(0, 2, 12, 7, -0.2, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.arc(10, -8, 5, 0, Math.PI * 2);
      g.fill();
      g.fillRect(-3, 8, 3, 10);
      g.fillRect(3, 8, 3, 10);
      break;
    case 2: // water
      g.beginPath();
      for (let k = 0; k < 6; k++) g.lineTo(-16 + k * 6.4, k % 2 ? 6 : -4);
      g.stroke();
      break;
    case 3: // ankh
      g.beginPath();
      g.ellipse(0, -10, 6, 8, 0, 0, Math.PI * 2);
      g.stroke();
      g.fillRect(-12, -2, 24, 4);
      g.fillRect(-2, -2, 4, 22);
      break;
    case 4: // sun
      g.beginPath();
      g.arc(0, 0, 11, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.arc(0, 0, 3, 0, Math.PI * 2);
      g.fill();
      break;
    case 5: // reed
      g.beginPath();
      g.moveTo(0, 18);
      g.lineTo(0, -16);
      g.stroke();
      g.beginPath();
      g.ellipse(4, -12, 6, 3, -0.6, 0, Math.PI * 2);
      g.fill();
      break;
    case 6: // snake
      g.beginPath();
      g.moveTo(-16, 10);
      g.bezierCurveTo(-8, -8, 0, 18, 8, 0);
      g.lineTo(14, -10);
      g.stroke();
      break;
    default: // hand
      g.fillRect(-14, -4, 22, 9);
      for (let k = 0; k < 3; k++) g.fillRect(8, -4 + k * 3, 8, 2);
      g.fillRect(-4, -9, 6, 6);
  }
  g.restore();
}
/** A dark blue ceiling with yellow stars (Egyptian tomb ceilings). */
function starTex(): THREE.CanvasTexture {
  return canvasTex(256, 256, (g) => {
    g.fillStyle = '#1d2f6b';
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#f2c94c';
    for (let row = 0; row < 4; row++)
      for (let col = 0; col < 4; col++) {
        const cx = 32 + col * 64 + (row % 2) * 32;
        const cy = 32 + row * 64;
        g.beginPath();
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
          const rr = k % 2 ? 4 : 11;
          g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
        }
        g.fill();
      }
  }, [0.5, 0.5]);
}

// ---------------------------------------------------------------- the Great Pyramid
/**
 * One triangular face of a pyramid, from base corner `a` to `b` up to `apex`, with an optional doorway (half width,
 * height) in the middle of its base. Wound so it faces away from `centre`.
 */
function pyramidFace(a: THREE.Vector3, b: THREE.Vector3, apex: THREE.Vector3, centre: THREE.Vector3, material: THREE.Material, door?: { hw: number; h: number }): THREE.Mesh {
  const mid = a.clone().add(b).multiplyScalar(0.5);
  const uDir = b.clone().sub(a).normalize();
  const slant = apex.clone().sub(mid);
  const L = slant.length();
  const vDir = slant.normalize();
  const hw = a.distanceTo(b) / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  if (door) {
    const dv = door.h / vDir.y; // the doorway's height measured along the slope
    shape.lineTo(-door.hw, 0);
    shape.lineTo(-door.hw, dv);
    shape.lineTo(door.hw, dv);
    shape.lineTo(door.hw, 0);
  }
  shape.lineTo(hw, 0);
  shape.lineTo(0, L);
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i);
    const v = pos.getY(i);
    const p = mid.clone().addScaledVector(uDir, u).addScaledVector(vDir, v);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  // face it outwards
  const idx = geo.index!;
  const p0 = new THREE.Vector3().fromBufferAttribute(pos, idx.getX(0));
  const p1 = new THREE.Vector3().fromBufferAttribute(pos, idx.getX(1));
  const p2 = new THREE.Vector3().fromBufferAttribute(pos, idx.getX(2));
  const n = p1.clone().sub(p0).cross(p2.clone().sub(p0));
  const out = mid.clone().sub(centre).setY(0);
  if (n.dot(out) < 0) {
    const arr = idx.array as Uint16Array | Uint32Array;
    for (let i = 0; i < arr.length; i += 3) {
      const t = arr[i + 1];
      arr[i + 1] = arr[i + 2];
      arr[i + 2] = t;
    }
    idx.needsUpdate = true;
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, material);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** A plane of the corridor / chamber (facing `normal`), centred at (x, y, z), w × h. */
function panel(w: number, h: number, at: THREE.Vector3, normal: 'px' | 'nx' | 'pz' | 'nz' | 'down', material: THREE.Material): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(w, h);
  // UVs in metres, so a texture repeats at the same size on every wall
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
  const m = new THREE.Mesh(geo, material);
  m.position.copy(at);
  if (normal === 'px') m.rotation.y = Math.PI / 2;
  else if (normal === 'nx') m.rotation.y = -Math.PI / 2;
  else if (normal === 'nz') m.rotation.y = Math.PI;
  else if (normal === 'down') m.rotation.x = Math.PI / 2;
  m.receiveShadow = true;
  return m;
}

function buildPyramid(scene: THREE.Scene, obstacles: Obstacle[]): { faces: THREE.Object3D[]; interior: THREE.Group } {
  const P = PYR;
  const cas = casingTex();
  cas.wrapS = cas.wrapT = THREE.RepeatWrapping;
  cas.repeat.set(1 / 4, 1 / 2);
  const casing = new THREE.MeshStandardMaterial({ map: cas, roughness: 0.9 });
  const centre = new THREE.Vector3(P.x, 0, P.z);
  const apex = new THREE.Vector3(P.x, P.h, P.z);
  const c = [
    new THREE.Vector3(P.x - P.half, 0, P.z - P.half),
    new THREE.Vector3(P.x + P.half, 0, P.z - P.half),
    new THREE.Vector3(P.x + P.half, 0, P.z + P.half),
    new THREE.Vector3(P.x - P.half, 0, P.z + P.half),
  ];
  const faces: THREE.Object3D[] = [];
  for (let i = 0; i < 4; i++) {
    const door = i === 1 ? { hw: CORRIDOR.half, h: CORRIDOR.h } : undefined; // the +X face (c[1] → c[2])
    const f = pyramidFace(c[i], c[(i + 1) % 4], apex, centre, casing, door);
    scene.add(f);
    faces.push(f);
  }
  // the golden capstone (pyramidion)
  const capH = 1.8;
  const capHalf = P.half * (capH / P.h);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(capHalf * Math.SQRT2 * 1.04, capH * 1.02, 4), mat(0xf2c94c, { metalness: 0.6, roughness: 0.3 }));
  cap.rotation.y = Math.PI / 4;
  cap.position.set(P.x, P.h - capH / 2 + 0.02, P.z);
  scene.add(cap);
  faces.push(cap);

  // --- inside: the corridor and the burial chamber (painted walls, starry ceiling, torches)
  const interior = new THREE.Group();
  scene.add(interior);
  const glyphM = new THREE.MeshStandardMaterial({ map: hieroglyphTex(7), roughness: 0.95, side: THREE.FrontSide });
  const stoneM = mat(0xcbb184);
  const starM = new THREE.MeshStandardMaterial({ map: starTex(), roughness: 1 });
  const C = CORRIDOR;
  // where the slope of the face is at the corridor's height: the ceiling starts there
  const inX = C.x0 - C.h * (P.half / P.h);
  const len = inX - C.x1;
  const cx = (inX + C.x1) / 2;
  interior.add(panel(len, C.h, new THREE.Vector3(cx, C.h / 2, P.z - C.half), 'pz', glyphM));
  interior.add(panel(len, C.h, new THREE.Vector3(cx, C.h / 2, P.z + C.half), 'nz', glyphM));
  interior.add(panel(len, C.half * 2, new THREE.Vector3(cx, C.h, P.z), 'down', stoneM));
  // the doorway's sides follow the slope (two triangles)
  for (const s of [-1, 1]) {
    const g = new THREE.BufferGeometry();
    const z = P.z + s * C.half;
    g.setAttribute('position', new THREE.Float32BufferAttribute([C.x0, 0, z, inX, 0, z, inX, C.h, z], 3));
    g.computeVertexNormals();
    const tri = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xd9c08f, roughness: 1, side: THREE.DoubleSide }));
    interior.add(tri);
  }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(C.x0 - CHAMBER.x0, CHAMBER.z1 - CHAMBER.z0), mat(0xb59a6a));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set((C.x0 + CHAMBER.x0) / 2, 0.012, P.z);
  floor.receiveShadow = true;
  interior.add(floor);
  // the chamber
  const H = CHAMBER;
  const w = H.x1 - H.x0;
  const d = H.z1 - H.z0;
  const ccx = (H.x0 + H.x1) / 2;
  const ccz = (H.z0 + H.z1) / 2;
  const glyph2 = new THREE.MeshStandardMaterial({ map: hieroglyphTex(11), roughness: 0.95 });
  interior.add(panel(d, H.h, new THREE.Vector3(H.x0, H.h / 2, ccz), 'px', glyph2));
  interior.add(panel(w, H.h, new THREE.Vector3(ccx, H.h / 2, H.z0), 'pz', glyph2));
  interior.add(panel(w, H.h, new THREE.Vector3(ccx, H.h / 2, H.z1), 'nz', glyph2));
  // the wall with the corridor's opening (two pieces and a lintel)
  const side = (H.z1 - H.z0) / 2 - C.half;
  interior.add(panel(side, H.h, new THREE.Vector3(H.x1, H.h / 2, H.z0 + side / 2), 'nx', glyph2));
  interior.add(panel(side, H.h, new THREE.Vector3(H.x1, H.h / 2, H.z1 - side / 2), 'nx', glyph2));
  interior.add(panel(C.half * 2, H.h - C.h, new THREE.Vector3(H.x1, C.h + (H.h - C.h) / 2, P.z), 'nx', stoneM));
  interior.add(panel(w, d, new THREE.Vector3(ccx, H.h, ccz), 'down', starM));
  // torches: a flame on a stick in each corner of the chamber and two in the corridor
  const flameM = new THREE.MeshBasicMaterial({ color: 0xffa94d });
  const torchAt: [number, number][] = [
    [H.x0 + 0.3, H.z0 + 0.3],
    [H.x0 + 0.3, H.z1 - 0.3],
    [H.x1 - 0.3, H.z0 + 0.3],
    [H.x1 - 0.3, H.z1 - 0.3],
    [cx - 1.5, P.z - C.half + 0.15],
    [cx + 1.5, P.z + C.half - 0.15],
  ];
  for (const [x, z] of torchAt) {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.6, 5), mat(0x5c3d24));
    stick.position.set(x, 1.9, z);
    interior.add(stick);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.3, 6), flameM);
    fl.position.set(x, 2.35, z);
    fl.name = 'flame';
    interior.add(fl);
  }
  const l1 = new THREE.PointLight(0xffb36b, 9, 11, 1.6);
  l1.position.set(cx, 2.4, P.z);
  interior.add(l1);
  const l2 = new THREE.PointLight(0xffb36b, 14, 13, 1.6);
  l2.position.set(ccx, 3.4, ccz);
  interior.add(l2);

  // --- obstacles: the pyramid minus the corridor and the chamber
  const x0 = P.x - P.half;
  const x1 = P.x + P.half;
  const z0 = P.z - P.half;
  const z1 = P.z + P.half;
  obstacles.push(
    { minX: x0, maxX: x1, minZ: z0, maxZ: H.z0 },
    { minX: x0, maxX: x1, minZ: H.z1, maxZ: z1 },
    { minX: x0, maxX: H.x0, minZ: H.z0, maxZ: H.z1 },
    { minX: C.x1, maxX: x1, minZ: H.z0, maxZ: P.z - C.half },
    { minX: C.x1, maxX: x1, minZ: P.z + C.half, maxZ: H.z1 },
  );
  addNoSpawnZone({ minX: x0 - 2, maxX: x1 + 2, minZ: z0 - 2, maxZ: z1 + 2 });
  return { faces, interior };
}

// ---------------------------------------------------------------- the Sphinx
function buildSphinx(scene: THREE.Scene, obstacles: Obstacle[]): THREE.Group {
  // Telmo 2026-12-12: "não está muito parecida": a long, low lion lying down, small head with the striped royal
  // headcloth (nemes) falling to the chest, broken nose, long forepaws stretched forward with the Dream Stele and a
  // small offering stone between them (the scarab lies on it, in plain sight; a wide way in between the paws).
  const S = SPHINX;
  const g = new THREE.Group();
  g.position.set(S.x, 0, S.z);
  const stone = mat(0xd6b077);
  const stoneDark = mat(0xc29a5f);
  const stoneLight = mat(0xe4c690);
  const add = (m: THREE.Mesh, x: number, y: number, z: number, parent: THREE.Object3D = g) => {
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  };
  // the rock bed under the body (only under it: the space between the paws is at ground level)
  add(new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.35, 12.6), stoneDark), 0, 0.175, -4.3);
  // the long body, with weathered layers along its flanks
  const body = add(new THREE.Mesh(new THREE.CapsuleGeometry(1.75, 7.6, 4, 12), stone), 0, 2.2, -4.4);
  body.rotation.x = Math.PI / 2;
  body.scale.set(1.08, 1, 0.95);
  for (let k = 0; k < 4; k++) {
    const band = add(new THREE.Mesh(new THREE.BoxGeometry(3.9 - k * 0.35, 0.14, 8.4 - k * 0.4), k % 2 ? stoneDark : stoneLight), 0, 1.0 + k * 0.62, -4.6);
    band.castShadow = false;
  }
  // the rump and the folded hind legs, the tail curled along the right side
  const rump = add(new THREE.Mesh(new THREE.SphereGeometry(1.9, 12, 9), stone), 0, 2.0, -9.0);
  rump.scale.set(1.15, 0.95, 1.05);
  for (const s of [-1, 1]) add(new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.5, 3.4), stone), s * 1.95, 0.75, -7.9);
  const tail = add(new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.17, 6, 18, Math.PI * 0.7), stoneDark), 2.25, 0.35, -7.4);
  tail.rotation.set(Math.PI / 2, 0, Math.PI * 0.4);
  // shoulders and chest
  add(new THREE.Mesh(new THREE.BoxGeometry(3.7, 3.6, 2.8), stone), 0, 2.4, -0.3);
  const chest = add(new THREE.Mesh(new THREE.SphereGeometry(1.7, 12, 10), stone), 0, 2.6, 0.75);
  chest.scale.set(1.05, 1.0, 0.5);
  // forelegs: upright at the shoulder, then the long paws on the ground
  const PAW_X = 2.15;
  for (const s of [-1, 1]) {
    add(new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.4, 1.7), stone), s * PAW_X, 1.2, 0.6);
    add(new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.0, 6.4), stone), s * PAW_X, 0.5, 4.6);
    for (let k = -1; k <= 1; k++) {
      const toe = add(new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6), stoneDark), s * PAW_X + k * 0.38, 0.34, 7.75);
      toe.scale.set(1, 1, 1.3);
    }
  }
  // the neck and the head (a little small for the body, like the real one)
  const neck = add(new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.1, 1.5, 10), stone), 0, 4.45, 0.2);
  neck.castShadow = false;
  const head = new THREE.Group();
  head.position.set(0, 5.75, 0.55);
  g.add(head);
  // face, jaw and chin
  add(new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.7, 1.1), stone), 0, -0.1, 0.45, head);
  const jaw = add(new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.5, 0.5, 10), stone), 0, -0.98, 0.45, head);
  jaw.scale.set(1, 1, 0.8);
  // the nemes: the cap over the head, the flaps flaring out behind the ears, the lappets down to the chest, all striped
  add(new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.55, 1.6), stoneDark), 0, 0.95, 0.05, head);
  const capFront = add(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.18, 0.12), stoneLight), 0, 0.72, 0.98, head);
  capFront.castShadow = false;
  add(new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), stoneDark), 0, 0.88, 1.03, head); // the cobra on the brow
  for (const s of [-1, 1]) {
    const flap = add(new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.1, 1.5), stoneDark), s * 1.0, -0.05, -0.05, head);
    flap.rotation.z = s * 0.2;
    const ear = add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.5, 0.32), stone), s * 0.78, 0.0, 0.42, head);
    ear.castShadow = false;
    const lappet = add(new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.3, 0.24), stoneDark), s * 0.98, -1.55, 0.55, head);
    lappet.rotation.z = s * 0.06;
    // stripes across the flaps and the lappets
    for (let k = 0; k < 7; k++) {
      const st = add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 1.52), stoneLight), s * (0.96 + k * 0.03), 0.75 - k * 0.27, -0.05, head);
      st.rotation.z = s * 0.2;
      st.castShadow = false;
    }
    for (let k = 0; k < 7; k++) {
      const st = add(new THREE.Mesh(new THREE.BoxGeometry(0.57, 0.11, 0.26), stoneLight), s * 0.98, -0.6 - k * 0.3, 0.55, head);
      st.castShadow = false;
    }
  }
  // the pigtail of the nemes down the back
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.42, 1.6, 8), stoneDark), 0, -0.6, -0.85, head);
  // face: brows, eyes, the broken nose, calm lips
  const dark = mat(0x6b5236);
  for (const s of [-1, 1]) {
    add(new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.1, 0.12), stoneDark), s * 0.36, 0.42, 1.0, head);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.05), dark), s * 0.36, 0.24, 1.01, head);
  }
  add(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.42, 0.18), stone), 0, -0.08, 1.06, head); // what is left of the nose
  add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.06), mat(0x9c7b52)), 0, -0.3, 1.13, head);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.07, 0.06), dark), 0, -0.6, 1.01, head);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 0.05), stoneDark), 0, -0.7, 1.0, head);
  // the Dream Stele between the paws, against the chest (painted with signs) …
  const steleTex = hieroglyphTex(23);
  const stele = add(new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.7, 0.3), [stoneLight, stoneLight, stoneLight, stoneLight, new THREE.MeshStandardMaterial({ map: steleTex, roughness: 0.9 }), stoneLight]), 0, 1.35, 1.75);
  const steleTop = add(new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.3, 16, 1, false, -Math.PI / 2, Math.PI), stoneLight), 0, 2.7, 1.75);
  steleTop.rotation.x = Math.PI / 2;
  stele.receiveShadow = true;
  // … and a low offering stone in front of it, where the scarab lies (SPHINX_SCARAB)
  add(new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.55, 0.8), stoneDark), 0, 0.275, SPHINX_SCARAB.z - S.z);
  scene.add(g);
  obstacles.push(
    { minX: S.x - 3.4, maxX: S.x + 3.4, minZ: S.z - 11, maxZ: S.z + 1.45 }, // body, rump, chest
    { minX: S.x - 1.1, maxX: S.x + 1.1, minZ: S.z + 1.45, maxZ: S.z + 2.0 }, // the stele
    { minX: S.x - PAW_X - 0.65, maxX: S.x - PAW_X + 0.65, minZ: S.z + 1.45, maxZ: S.z + 8.0 },
    { minX: S.x + PAW_X - 0.65, maxX: S.x + PAW_X + 0.65, minZ: S.z + 1.45, maxZ: S.z + 8.0 },
    { minX: S.x - 0.5, maxX: S.x + 0.5, minZ: SPHINX_SCARAB.z - 0.4, maxZ: SPHINX_SCARAB.z + 0.4 }, // offering stone
  );
  addNoSpawnZone({ minX: S.x - 5, maxX: S.x + 5, minZ: S.z - 12, maxZ: S.z + 10 });
  return g;
}

// ---------------------------------------------------------------- the pyramid being built
function buildSite(scene: THREE.Scene, obstacles: Obstacle[]): void {
  const B = BUILD;
  const stone = mat(0xd2b98a);
  const stoneDark = mat(0xbfa676);
  const tiers = [
    { half: 8, h: 2 },
    { half: 6, h: 2 },
    { half: 4, h: 2 },
  ];
  let y = 0;
  tiers.forEach((t, i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(t.half * 2, t.h, t.half * 2), i % 2 ? stoneDark : stone);
    m.position.set(B.x, y + t.h / 2, B.z);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    // block joints
    for (let k = -t.half + 1; k < t.half; k += 1.5) {
      for (const s of [-1, 1]) {
        const j = new THREE.Mesh(new THREE.BoxGeometry(0.04, t.h, 0.04), mat(0x9c8a64));
        j.position.set(B.x + s * (t.half + 0.01), y + t.h / 2, B.z + k);
        scene.add(j);
      }
    }
    y += t.h;
  });
  // a few blocks waiting on the top
  for (let k = 0; k < 3; k++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, 1.2), stone);
    b.position.set(B.x - 1.5 + k * 1.5, y + 0.45, B.z + (k % 2) * 1.2);
    scene.add(b);
  }
  // the ramp of mud brick up the +X side, to the first tier's top
  const rl = Math.hypot(B.ramp0 - B.ramp1, B.rampTop);
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(rl, 0.4, 3.2), mat(0xa58a62));
  ramp.position.set((B.ramp0 + B.ramp1) / 2, B.rampTop / 2, B.z);
  ramp.rotation.z = -Math.atan2(B.rampTop, B.ramp0 - B.ramp1); // rising towards −X (the core)
  ramp.receiveShadow = true;
  scene.add(ramp);
  // stacks of blocks at the foot
  for (let k = 0; k < 5; k++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, 1.2), stone);
    b.position.set(B.ramp0 + 3 + (k % 3) * 1.3, 0.45 + Math.floor(k / 3) * 0.9, B.z - 5);
    b.castShadow = true;
    scene.add(b);
  }
  obstacles.push(
    { minX: B.x - 8, maxX: B.x + 8, minZ: B.z - 8, maxZ: B.z + 8 },
    { minX: B.ramp1, maxX: B.ramp0, minZ: B.z - 1.7, maxZ: B.z + 1.7 },
    { minX: B.ramp0 + 2.3, maxX: B.ramp0 + 6.3, minZ: B.z - 5.7, maxZ: B.z - 4.3 },
  );
  addNoSpawnZone({ minX: B.x - 10, maxX: B.ramp0 + 8, minZ: B.z - 10, maxZ: B.z + 10 });
}

// ---------------------------------------------------------------- town, river
/** A house of white-washed mud brick: flat roof, a small door, high windows, sometimes a roof shelter. */
function house(w: number, d: number, h: number, seed: number): THREE.Group {
  const g = new THREE.Group();
  const r = rng(seed);
  const tones = [0xf1e6cf, 0xe8d8b6, 0xf5efe0, 0xdcc79c];
  const wall = mat(tones[Math.floor(r() * tones.length)]);
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wall);
  body.position.y = h / 2;
  body.castShadow = body.receiveShadow = true;
  g.add(body);
  const lintel = mat(0x9c7b52);
  const door = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.9), mat(0x3b2a1c));
  door.position.set(0, 0.95, d / 2 + 0.01);
  g.add(door);
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.16, 0.12), lintel);
  top.position.set(0, 2.0, d / 2 + 0.05);
  g.add(top);
  for (const sx of [-1, 1]) {
    if (w < 4) break;
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.3), mat(0x3b2a1c));
    win.position.set(sx * (w / 2 - 0.9), h - 0.7, d / 2 + 0.01);
    g.add(win);
  }
  // a reed shelter on the roof (they slept up there on hot nights)
  if (r() > 0.5) {
    for (const [px, pz] of [[-0.8, -0.6], [0.8, -0.6], [-0.8, 0.6], [0.8, 0.6]]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 5), lintel);
      post.position.set(w / 4 + px, h + 0.7, -d / 4 + pz);
      g.add(post);
    }
    const mat2 = new THREE.Mesh(new THREE.BoxGeometry(2, 0.08, 1.6), mat(0xc9b26b));
    mat2.position.set(w / 4, h + 1.4, -d / 4);
    g.add(mat2);
  }
  if (r() > 0.5) {
    const jar = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), mat(0xb5651d));
    jar.scale.set(1, 1.4, 1);
    jar.position.set(w / 2 + 0.4, 0.4, d / 2 - 0.5);
    g.add(jar);
  }
  return g;
}

/** A sailing boat of the Nile: a curved hull, a tall mast and a big sail. Faces +Z. */
export function sailBoat(): { root: THREE.Group; sail: THREE.Mesh } {
  const root = new THREE.Group();
  const wood = mat(0x8a5a34);
  const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.7, 3.6, 4, 10), wood);
  hull.rotation.x = Math.PI / 2;
  hull.scale.set(1, 1, 0.5);
  hull.position.y = 0.25;
  root.add(hull);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 3.6), mat(0xb08a5a));
  deck.position.y = 0.55;
  root.add(deck);
  for (const s of [-1, 1]) {
    const end = new THREE.Mesh(new THREE.ConeGeometry(0.25, 1.1, 6), wood);
    end.position.set(0, 0.85, s * 2.5);
    end.rotation.x = s * 0.9;
    root.add(end);
  }
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.2, 6), mat(0x6b4f35));
  mast.position.set(0, 2.6, 0.6);
  root.add(mast);
  const sail = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3.2), mat(0xf3ead8, { side: THREE.DoubleSide }));
  sail.position.set(0, 2.8, 0.55);
  sail.rotation.y = Math.PI / 2;
  root.add(sail);
  const oar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 5), wood);
  oar.position.set(0.4, 0.8, -2.4);
  oar.rotation.x = 0.9;
  root.add(oar);
  return { root, sail };
}

/** A crocodile lying in the water: only the snout, the eyes and the back show. Faces +X. */
function crocodile(): THREE.Group {
  const g = new THREE.Group();
  const skin = mat(0x4f6b34);
  const back = new THREE.Mesh(new THREE.CapsuleGeometry(0.35, 2.4, 4, 8), skin);
  back.rotation.z = Math.PI / 2;
  back.scale.set(1, 1, 0.6);
  back.position.y = -0.18;
  g.add(back);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.2, 0.4), skin);
  snout.position.set(1.8, -0.05, 0);
  g.add(snout);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), mat(0xe8d36a));
    eye.position.set(1.1, 0.08, s * 0.15);
    g.add(eye);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.04, 5, 4), mat(0x111111));
    pupil.position.set(1.18, 0.1, s * 0.17);
    g.add(pupil);
  }
  for (let k = 0; k < 5; k++) {
    const ridge = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 4), mat(0x3d5528));
    ridge.position.set(-1 + k * 0.45, 0.05, 0);
    g.add(ridge);
  }
  return g;
}
/** A hippo with only its head above the water; its jaw opens in a big yawn now and then. Faces +X. */
function hippo(): { root: THREE.Group; jaw: THREE.Mesh } {
  const root = new THREE.Group();
  const skin = mat(0x8a7a86);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 8), skin);
  head.scale.set(1.3, 0.8, 1);
  head.position.y = 0.05;
  root.add(head);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), mat(0xa494a0));
  muzzle.scale.set(1, 0.6, 1.1);
  muzzle.position.set(0.85, 0.05, 0);
  root.add(muzzle);
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat(0xd98a8a));
  jaw.position.set(0.85, 0.0, 0);
  root.add(jaw);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 5), skin);
    ear.position.set(-0.4, 0.62, s * 0.35);
    root.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), mat(0x111111));
    eye.position.set(0.1, 0.5, s * 0.33);
    root.add(eye);
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.06, 5, 4), mat(0x5c4f58));
    nostril.position.set(1.3, 0.3, s * 0.15);
    root.add(nostril);
  }
  return { root, jaw };
}

export interface EgyptWorld extends World {
  /** The four faces and the capstone of the Great Pyramid (egyptplay.ts hides them while she is inside). */
  pyramidFaces: THREE.Object3D[];
  /** The corridor and the chamber (their torches flicker). */
  pyramidInside: THREE.Group;
}

export function createEgyptWorld(scene: THREE.Scene, city: City): EgyptWorld {
  scene.background = new THREE.Color(city.sky);
  scene.fog = new THREE.Fog(0xf8e6c4, 75, 320);
  scene.add(desertSky());
  const hemi = new THREE.HemisphereLight(0xfff4e0, 0x8a7350, 1.5);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d0, 2.4);
  sun.position.set(40, 75, 30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -(EGY_HALF + 15);
  sc.right = EGY_HALF + 15;
  sc.top = EGY_HALF + 15;
  sc.bottom = -(EGY_HALF + 15);
  sc.near = 1;
  sc.far = 230;
  scene.add(sun);

  const ground = groundMesh();
  ground.name = 'ground';
  scene.add(ground);

  const obstacles: Obstacle[] = [];
  setNoSpawnZones([]);
  setPlayArea(EGY_HALF);
  const e = EGY_HALF;
  obstacles.push({ minX: -e - 20, maxX: -e, minZ: -e - 20, maxZ: e + 20 });
  obstacles.push({ minX: e, maxX: e + 20, minZ: -e - 20, maxZ: e + 20 });
  obstacles.push({ minX: -e - 20, maxX: e + 20, minZ: -e - 20, maxZ: -e });
  obstacles.push({ minX: -e - 20, maxX: e + 20, minZ: e, maxZ: e + 20 });

  // --- the Nile: water, ripples, papyrus on the banks; the dock is the only way out onto it
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(EGY_HALF * 2 + 120, RIVER.z1 - RIVER.z0 + 1.6),
    new THREE.MeshStandardMaterial({ color: 0x3f8fae, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.92 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, -0.04, (RIVER.z0 + RIVER.z1) / 2);
  scene.add(water);
  const D = DOCK;
  obstacles.push(
    { minX: -e - 20, maxX: D.x - D.half, minZ: RIVER.z0 + 0.4, maxZ: RIVER.z1 - 0.4, height: 0.3 },
    { minX: D.x + D.half, maxX: e + 20, minZ: RIVER.z0 + 0.4, maxZ: RIVER.z1 - 0.4, height: 0.3 },
    { minX: D.x - D.half, maxX: D.x + D.half, minZ: D.z1, maxZ: RIVER.z1 - 0.4, height: 0.3 },
  );
  addNoSpawnZone({ minX: -e - 20, maxX: e + 20, minZ: RIVER.z0 - 1.5, maxZ: RIVER.z1 + 1 });
  // the dock: planks on posts
  const plank = mat(0x9c7b52);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(D.half * 2, 0.12, D.z1 - D.z0), plank);
  deck.position.set(D.x, 0.24, (D.z0 + D.z1) / 2);
  deck.receiveShadow = true;
  scene.add(deck);
  for (let z = D.z0 + 1; z <= D.z1; z += 1.4)
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.4, 5), mat(0x6b4f35));
      post.position.set(D.x + s * (D.half - 0.08), 0, z);
      scene.add(post);
    }
  const flow: THREE.Mesh[] = [];
  const wr = rng(5);
  for (let i = 0; i < 26; i++) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(2 + wr() * 3, 0.12), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 }));
    f.rotation.x = -Math.PI / 2;
    f.position.set((wr() * 2 - 1) * EGY_HALF, 0.0, RIVER.z0 + 1 + wr() * (RIVER.z1 - RIVER.z0 - 2));
    scene.add(f);
    flow.push(f);
  }
  // papyrus: tall stems with a tuft on top, in clumps along the bank (never on the dock)
  const stemM = mat(0x5c940d);
  const tuftM = mat(0x8fbf3a);
  for (let i = 0; i < 46; i++) {
    const x = (wr() * 2 - 1) * (EGY_HALF + 20);
    if (Math.abs(x - D.x) < 4 || Math.abs(x - FISHER.x) < 3) continue;
    const z = RIVER.z0 - 0.6 + wr() * 1.4;
    for (let k = 0; k < 3; k++) {
      const h = 1.4 + wr() * 1.1;
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, h, 4), stemM);
      const ox = (wr() - 0.5) * 0.6;
      const oz = (wr() - 0.5) * 0.6;
      st.position.set(x + ox, h / 2 - 0.2, z + oz);
      st.rotation.z = ox * 0.3;
      scene.add(st);
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.35, 6), tuftM);
      tuft.rotation.x = Math.PI;
      tuft.position.set(x + ox + ox * 0.3 * h * 0.5, h - 0.1, z + oz);
      scene.add(tuft);
    }
  }
  // boats sailing by on the far side, crocodiles and hippos in the water (far from the dock)
  const boats: { g: THREE.Group; x: number; z: number; v: number }[] = [];
  for (let i = 0; i < 2; i++) {
    const b = sailBoat();
    b.root.rotation.y = Math.PI / 2;
    scene.add(b.root);
    boats.push({ g: b.root, x: -50 + i * 70, z: RIVER.z1 - 1.4 - i * 0.6, v: 1.3 + i * 0.3 });
  }
  const crocs: { g: THREE.Group; x: number; z: number; ph: number }[] = [];
  for (const [x, z, ph] of [[36, 49.6, 0], [52, 50, 2], [-30, 49.8, 4]] as const) {
    const g = crocodile();
    g.rotation.y = ph > 1 ? Math.PI : 0;
    scene.add(g);
    crocs.push({ g, x, z, ph });
  }
  const hippos: { root: THREE.Group; jaw: THREE.Mesh; ph: number }[] = [];
  for (const [x, z, ph] of [[44, 49.2, 0], [47, 50.3, 3], [-44, 49.5, 6]] as const) {
    const h = hippo();
    h.root.position.set(x, -0.1, z);
    h.root.rotation.y = -Math.PI / 2 + ph * 0.3;
    scene.add(h.root);
    hippos.push({ ...h, ph });
  }

  // --- the monuments
  const pyr = buildPyramid(scene, obstacles);
  buildSphinx(scene, obstacles);
  buildSite(scene, obstacles);
  // two smaller pyramids far behind the Great one (Giza has three)
  for (const [x, z, half, h] of [[-78, -70, 12, 15], [-46, -86, 8, 10]] as const) {
    const p = new THREE.Mesh(new THREE.ConeGeometry(half * Math.SQRT2, h, 4), mat(0xe2cf9f));
    p.rotation.y = Math.PI / 4;
    p.position.set(x, h / 2, z);
    p.castShadow = true;
    scene.add(p);
  }

  // --- the town: white mud-brick houses, date palms
  const r = rng(43);
  const placed: { x: number; z: number; w: number; d: number }[] = [];
  for (let i = 0, n = 0; i < 900 && n < 20; i++) {
    const x = (r() * 2 - 1) * (EGY_HALF - 8);
    const z = -EGY_HALF + 8 + r() * (RIVER.z0 - 14 + EGY_HALF - 8);
    const w = 4 + Math.floor(r() * 3) * 1.2;
    const d = 4 + Math.floor(r() * 2) * 1.2;
    if (!clearOf(x, z, Math.max(w, d) / 2 + 1.5)) continue;
    if (placed.some((p) => Math.abs(p.x - x) < (p.w + w) / 2 + 3 && Math.abs(p.z - z) < (p.d + d) / 2 + 3)) continue;
    const h = 2.8 + r() * 1.2;
    const g = house(w, d, h, i + 3);
    g.position.set(x, 0, z);
    g.rotation.y = Math.floor(r() * 4) * (Math.PI / 2);
    scene.add(g);
    const sw = g.rotation.y % Math.PI === 0 ? w : d;
    const sd = g.rotation.y % Math.PI === 0 ? d : w;
    obstacles.push({ minX: x - sw / 2, maxX: x + sw / 2, minZ: z - sd / 2, maxZ: z + sd / 2 });
    addNoSpawnZone({ minX: x - sw / 2 - 1, maxX: x + sw / 2 + 1, minZ: z - sd / 2 - 1, maxZ: z + sd / 2 + 1 });
    placed.push({ x, z, w: sw, d: sd });
    n++;
  }
  for (let i = 0, n = 0; i < 900 && n < 30; i++) {
    // mostly in the green strip along the Nile
    const nearRiver = r() < 0.7;
    const x = (r() * 2 - 1) * (EGY_HALF + (nearRiver ? 30 : 25));
    const z = nearRiver ? RIVER.z0 - 5 - r() * 9 : (r() * 2 - 1) * (EGY_HALF + 25);
    if (Math.max(Math.abs(x), Math.abs(z)) < EGY_HALF) {
      if (!clearOf(x, z, 1.2)) continue;
      if (placed.some((p) => Math.abs(p.x - x) < p.w / 2 + 2 && Math.abs(p.z - z) < p.d / 2 + 2)) continue;
      obstacles.push({ minX: x - 0.35, maxX: x + 0.35, minZ: z - 0.35, maxZ: z + 0.35 });
    }
    const p = datePalm(6 + r() * 4, i + 31);
    p.position.set(x, 0, z);
    scene.add(p);
    n++;
  }

  let t = 0;
  const update = (dt: number): void => {
    t += dt;
    for (const f of flow) {
      f.position.x += dt * 1.4;
      if (f.position.x > EGY_HALF + 50) f.position.x = -EGY_HALF - 50;
    }
    for (const b of boats) {
      b.x += b.v * dt;
      if (b.x > EGY_HALF + 60) b.x = -EGY_HALF - 60;
      b.g.position.set(b.x, Math.sin(t * 1.5 + b.z) * 0.05, b.z);
    }
    for (const c of crocs) {
      // drifting slowly to and fro
      c.g.position.set(c.x + Math.sin(t * 0.12 + c.ph) * 4, Math.sin(t * 0.8 + c.ph) * 0.03, c.z);
    }
    for (const h of hippos) {
      const k = Math.max(0, Math.sin(t * 0.35 + h.ph));
      h.jaw.rotation.z = -Math.pow(k, 6) * 0.9; // a big yawn now and then
      h.root.position.y = -0.1 + Math.sin(t * 0.6 + h.ph) * 0.06;
    }
    pyr.interior.traverse((o) => {
      if (o.name === 'flame') o.scale.set(1, 0.8 + Math.abs(Math.sin(t * 9 + o.position.x * 3)) * 0.5, 1);
    });
  };

  return {
    ground,
    hemi,
    sun,
    obstacles,
    interactables: [],
    buildings: new Set(),
    clearArea() {},
    update,
    pyramidFaces: pyr.faces,
    pyramidInside: pyr.interior,
    // on the dock her feet are on the planks; in the river shallows they sink a little (like the caves' river)
    heightAt(x: number, z: number) {
      if (Math.abs(x - DOCK.x) < DOCK.half + 0.1 && z > DOCK.z0 - 0.2 && z < DOCK.z1 + 0.2) return 0.3;
      if (Math.abs(x) > EGY_HALF + 40) return 0;
      const bed = (m: number) => Math.max(-0.7 * Math.min(1, m), -0.22);
      if (z > RIVER.z0 - 1.5 && z < RIVER.z0 + 3) return bed((z - (RIVER.z0 - 1.5)) / 1.5);
      return 0;
    },
  };
}
