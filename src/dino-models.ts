import * as THREE from 'three';

/**
 * Low-poly models of the Season 2 level 1 (Dinossauros) — dino.ts builds the valley with them, dinoplay.ts animates
 * the ones she plays with, monsters.ts borrows the velociraptor. Every animal faces +Z (local).
 */

export const mat = (color: number, opts: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true, ...opts });

export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function sky(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(340, 32, 16);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {},
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vP;
      void main(){
        float h = clamp(vP.y, -0.2, 1.0);
        vec3 horizon = vec3(1.0, 0.80, 0.55);
        vec3 mid = vec3(0.98, 0.66, 0.52);
        vec3 top = vec3(0.45, 0.62, 0.90);
        vec3 c = mix(horizon, mid, smoothstep(0.0, 0.18, h));
        c = mix(c, top, smoothstep(0.15, 0.75, h));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  return new THREE.Mesh(geo, m);
}

export function fern(scale: number, r: () => number): THREE.Group {
  const grp = new THREE.Group();
  const leafMat = mat(0x5cbf4a);
  const leafMat2 = mat(0x7ad35a);
  const n = 9;
  for (let i = 0; i < n; i++) {
    const frond = new THREE.Group();
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(1, 6, 4), i % 2 ? leafMat : leafMat2);
    leaf.scale.set(0.35, 0.06, 1.6);
    leaf.position.z = 1.5;
    frond.add(leaf);
    frond.rotation.y = (i / n) * Math.PI * 2 + r() * 0.3;
    frond.rotation.x = -0.6 - r() * 0.3; // fronds arch up and out
    frond.position.y = 0.3;
    grp.add(frond);
  }
  grp.scale.setScalar(scale);
  return grp;
}

export function palm(h: number, r: () => number): THREE.Group {
  const grp = new THREE.Group();
  const trunkMat = mat(0x8a6a44);
  const segs = 7;
  const lean = (r() - 0.5) * 0.25;
  let y = 0;
  for (let i = 0; i < segs; i++) {
    const sh = h / segs;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.28 - i * 0.02, 0.36 - i * 0.02, sh, 7), trunkMat);
    seg.position.set(Math.sin(lean) * y, y + sh / 2, 0);
    seg.rotation.z = -lean * 0.6;
    seg.castShadow = true;
    grp.add(seg);
    y += sh;
  }
  const top = new THREE.Vector3(Math.sin(lean) * y, y, 0);
  const leafMat = mat(0x3faa45);
  for (let i = 0; i < 8; i++) {
    const frond = new THREE.Group();
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(1, 6, 4), leafMat);
    leaf.scale.set(0.45, 0.07, 2.4);
    leaf.position.z = 2.2;
    leaf.rotation.x = 0.25;
    frond.add(leaf);
    frond.position.copy(top);
    frond.rotation.order = 'YXZ';
    frond.rotation.y = (i / 8) * Math.PI * 2;
    frond.rotation.x = 0.35 + r() * 0.15; // drooping
    leaf.castShadow = true;
    grp.add(frond);
  }
  const nut = new THREE.Mesh(new THREE.SphereGeometry(0.4, 6, 4), mat(0x6b4b2a));
  nut.position.copy(top).add(new THREE.Vector3(0, -0.2, 0));
  grp.add(nut);
  return grp;
}

export function eyes(parent: THREE.Object3D, x: number, y: number, z: number, s: number): void {
  const white = mat(0xffffff, { roughness: 0.4 });
  const black = mat(0x111111, { roughness: 0.3 });
  for (const side of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(s, 8, 6), white);
    e.position.set(side * x, y, z);
    const p = new THREE.Mesh(new THREE.SphereGeometry(s * 0.55, 8, 6), black);
    p.position.set(side * s * 0.45, s * 0.1, s * 0.6);
    e.add(p);
    parent.add(e);
  }
}

/** Long-necked friendly brachiosaurus; `neck` pivot lowers to drink. Faces +Z. */
export function brachio(): { root: THREE.Group; neck: THREE.Group; tail: THREE.Group; head: THREE.Group } {
  const root = new THREE.Group();
  const skin = mat(0x5fae9e);
  const belly = mat(0xbfe3c8);
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), skin);
  body.scale.set(2.2, 2.0, 3.4);
  body.position.y = 4.2;
  body.castShadow = true;
  root.add(body);
  const bel = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), belly);
  bel.scale.set(1.8, 1.4, 2.8);
  bel.position.set(0, 3.7, 0.2);
  root.add(bel);
  for (const [x, z, h] of [[-1.3, 2, 3.8], [1.3, 2, 3.8], [-1.3, -2, 3.3], [1.3, -2, 3.3]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, h, 8), skin);
    leg.position.set(x, h / 2, z);
    leg.castShadow = true;
    root.add(leg);
  }
  // spots
  const spot = mat(0x4a8f80);
  const sr = rng(3);
  for (let i = 0; i < 9; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.35 + sr() * 0.25, 6, 4), spot);
    const a = sr() * Math.PI - Math.PI / 2;
    s.position.set(Math.sin(a) * 2.0, 5.2 + sr() * 0.6, (sr() - 0.5) * 4.5);
    s.scale.y = 0.4;
    root.add(s);
  }
  const neck = new THREE.Group();
  neck.position.set(0, 5.2, 2.6);
  root.add(neck);
  const segN = 8;
  let pz = 0;
  let py = 0;
  for (let i = 0; i < segN; i++) {
    const r0 = 0.75 - i * 0.05;
    const seg = new THREE.Mesh(new THREE.SphereGeometry(r0, 10, 8), skin);
    py += 0.95;
    pz += 0.32;
    seg.position.set(0, py, pz);
    seg.scale.set(1, 1.3, 1);
    seg.castShadow = true;
    neck.add(seg);
  }
  const head = new THREE.Group();
  head.position.set(0, py + 0.5, pz + 0.4);
  neck.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8), skin);
  skull.scale.set(1, 0.9, 1.4);
  head.add(skull);
  eyes(head, 0.42, 0.25, 0.35, 0.17);
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.04, 4, 10, Math.PI), mat(0x2d5a50));
  smile.position.set(0, -0.15, 0.82);
  smile.rotation.z = Math.PI;
  head.add(smile);
  const tail = new THREE.Group();
  tail.position.set(0, 4.4, -3.1);
  root.add(tail);
  let tz = 0;
  let ty = 0;
  for (let i = 0; i < 7; i++) {
    const seg = new THREE.Mesh(new THREE.SphereGeometry(0.75 - i * 0.1, 8, 6), skin);
    tz -= 0.85;
    ty -= 0.32;
    seg.position.set(0, ty, tz);
    seg.castShadow = true;
    tail.add(seg);
  }
  return { root, neck, tail, head };
}

/** Friendly triceratops; `head` pivot nods down to graze. Faces +Z. */
export function trike(): { root: THREE.Group; head: THREE.Group; tail: THREE.Group } {
  const root = new THREE.Group();
  const skin = mat(0xe08a3c);
  const frillMat = mat(0xf2b45c);
  const horn = mat(0xfff3d6, { roughness: 0.5 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), skin);
  body.scale.set(1.5, 1.25, 2.3);
  body.position.y = 1.9;
  body.castShadow = true;
  root.add(body);
  for (const [x, z] of [[-0.9, 1.2], [0.9, 1.2], [-0.9, -1.2], [0.9, -1.2]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.45, 1.2, 8), skin);
    leg.position.set(x, 0.6, z);
    leg.castShadow = true;
    root.add(leg);
  }
  const head = new THREE.Group();
  head.position.set(0, 2.1, 2.0);
  root.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 8), skin);
  skull.scale.set(1, 0.9, 1.25);
  skull.position.z = 0.6;
  head.add(skull);
  const frill = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 0.15, 14), frillMat);
  frill.rotation.x = Math.PI / 2 - 0.35;
  frill.position.set(0, 0.5, 0.1);
  frill.castShadow = true;
  head.add(frill);
  for (let i = 0; i < 7; i++) {
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 4), skin);
    const a = (i / 6) * Math.PI;
    knob.position.set(Math.cos(a) * 1.35, 0.5 + Math.sin(a) * 1.25, 0.05 - Math.sin(a) * 0.4);
    head.add(knob);
  }
  for (const side of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.9, 6), horn);
    h.position.set(side * 0.35, 0.55, 1.0);
    h.rotation.x = 1.1;
    head.add(h);
  }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.45, 6), horn);
  nose.position.set(0, 0.25, 1.45);
  nose.rotation.x = 1.0;
  head.add(nose);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.5, 6), mat(0x9a5a2a));
  beak.position.set(0, -0.15, 1.5);
  beak.rotation.x = Math.PI / 2;
  head.add(beak);
  eyes(head, 0.48, 0.2, 0.9, 0.15);
  const tail = new THREE.Group();
  tail.position.set(0, 1.9, -2.0);
  root.add(tail);
  let tz = 0;
  for (let i = 0; i < 4; i++) {
    const seg = new THREE.Mesh(new THREE.SphereGeometry(0.5 - i * 0.1, 8, 6), skin);
    tz -= 0.6;
    seg.position.set(0, -i * 0.18, tz);
    tail.add(seg);
  }
  return { root, head, tail };
}

/** Small gliding pterosaur (wings flap a little). */
export function ptero(): { root: THREE.Group; wings: THREE.Mesh[] } {
  const root = new THREE.Group();
  const skin = mat(0x9b6fc4);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), skin);
  body.scale.set(1, 0.8, 2.2);
  root.add(body);
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.1, 6), mat(0xf0a04b));
  head.rotation.x = Math.PI / 2;
  head.position.z = 1.1;
  root.add(head);
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.5, 0, 0, -0.5, 2.6, 0, -0.1], 3));
  wingGeo.computeVertexNormals();
  const wm = new THREE.MeshStandardMaterial({ color: 0xb48ad8, side: THREE.DoubleSide, flatShading: true });
  const wings: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const w = new THREE.Mesh(wingGeo, wm);
    w.scale.x = side;
    root.add(w);
    wings.push(w);
  }
  return { root, wings };
}

/**
 * Velociraptor (the level's "bichos maus"): small, quick, a bit cheeky — never scary. `body` is the torso (bobs and
 * squashes like the other creatures); head, tail, arms and legs hang from it. Faces −Z like monsters.ts creatures.
 */
export function raptor(color: number): { group: THREE.Group; body: THREE.Mesh; legs: THREE.Object3D[]; jaw: THREE.Object3D } {
  const group = new THREE.Group();
  const skin = mat(color);
  const belly = mat(0xfff1c9);
  const stripe = mat(new THREE.Color(color).multiplyScalar(0.6).getHex());
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 8), skin);
  body.scale.set(0.9, 0.85, 1.5);
  body.position.y = 0.95;
  body.castShadow = true;
  group.add(body);
  const bel = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), belly);
  bel.position.set(0, -0.12, -0.05);
  body.add(bel);
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 0.08), stripe);
    s.position.set(0, 0.34, 0.1 - i * 0.2);
    body.add(s);
  }
  // neck + head forward (−Z), big friendly eyes, a little crest of feathers
  const head = new THREE.Group();
  head.position.set(0, 0.42, -0.55);
  body.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.27, 10, 8), skin);
  skull.scale.set(0.9, 0.85, 1.35);
  head.add(skull);
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), skin);
  snout.scale.set(0.9, 0.6, 1.5);
  snout.position.set(0, -0.04, -0.3);
  head.add(snout);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.1, -0.12);
  head.add(jaw);
  const lower = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), belly);
  lower.scale.set(0.9, 0.4, 1.6);
  lower.position.set(0, -0.02, -0.2);
  jaw.add(lower);
  const white = mat(0xffffff, { roughness: 0.4 });
  const black = mat(0x111111, { roughness: 0.3 });
  for (const side of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), white);
    e.position.set(side * 0.17, 0.1, -0.12);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), black);
    p.position.set(side * 0.03, 0.01, -0.06);
    e.add(p);
    head.add(e);
  }
  const crestM = mat(0xff6b6b);
  for (let i = 0; i < 3; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 5), crestM);
    f.position.set(0, 0.24, 0.05 + i * 0.1);
    f.rotation.x = 0.5;
    head.add(f);
  }
  // tail (back, +Z), arms, legs
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.2, 8), skin);
  tail.rotation.x = Math.PI / 2 + 0.15;
  tail.position.set(0, 0.05, 0.95);
  tail.castShadow = true;
  body.add(tail);
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.3, 5), skin);
    arm.position.set(side * 0.24, -0.08, -0.38);
    arm.rotation.x = 0.9;
    body.add(arm);
  }
  const legs: THREE.Object3D[] = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.2, 0.75, 0.05);
    group.add(hip);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.65, 6), skin);
    thigh.position.y = -0.36;
    hip.add(thigh);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.28), stripe);
    foot.position.set(0, -0.7, -0.08);
    hip.add(foot);
    legs.push(hip);
  }
  return { group, body, legs, jaw };
}

/** Pipo, the baby dinosaur who guides her (a small round sauropod, green with yellow spots). Faces +Z. */
export function babyDino(): { root: THREE.Group; head: THREE.Group; tail: THREE.Group; legs: THREE.Object3D[] } {
  const root = new THREE.Group();
  const skin = mat(0x8ce99a);
  const spot = mat(0xffe066);
  const belly = mat(0xfff9db);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), skin);
  body.scale.set(1, 0.9, 1.25);
  body.position.y = 0.7;
  body.castShadow = true;
  root.add(body);
  const bel = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 8), belly);
  bel.position.set(0, 0.6, 0.1);
  bel.scale.set(0.9, 0.8, 1.1);
  root.add(bel);
  const sr = rng(11);
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.1 + sr() * 0.05, 6, 4), spot);
    s.position.set((sr() - 0.5) * 0.6, 1.05 + sr() * 0.05, (sr() - 0.5) * 0.8);
    s.scale.y = 0.4;
    root.add(s);
  }
  const legs: THREE.Object3D[] = [];
  for (const [x, z] of [[-0.28, 0.3], [0.28, 0.3], [-0.28, -0.3], [0.28, -0.3]]) {
    const hip = new THREE.Group();
    hip.position.set(x, 0.45, z);
    root.add(hip);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.45, 8), skin);
    leg.position.y = -0.22;
    hip.add(leg);
    legs.push(hip);
  }
  const head = new THREE.Group();
  head.position.set(0, 1.0, 0.55);
  root.add(head);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 0.5, 8), skin);
  neck.position.set(0, 0.1, 0);
  neck.rotation.x = 0.45;
  head.add(neck);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), skin);
  skull.position.set(0, 0.42, 0.15);
  head.add(skull);
  eyes(skull, 0.15, 0.08, 0.2, 0.1);
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 4, 10, Math.PI), mat(0x2b8a3e));
  smile.position.set(0, -0.08, 0.28);
  smile.rotation.z = Math.PI;
  skull.add(smile);
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), mat(0xff8fab));
    cheek.position.set(side * 0.18, -0.05, 0.22);
    skull.add(cheek);
  }
  const tail = new THREE.Group();
  tail.position.set(0, 0.7, -0.55);
  root.add(tail);
  for (let i = 0; i < 4; i++) {
    const seg = new THREE.Mesh(new THREE.SphereGeometry(0.22 - i * 0.045, 8, 6), skin);
    seg.position.set(0, -i * 0.08, -i * 0.25);
    tail.add(seg);
  }
  return { root, head, tail, legs };
}

/** A dinosaur egg (cream with soft spots), ~0.5 m tall; the origin is at its bottom. */
export function egg(color = 0xfff3d6, spotColor = 0xc9a26b, size = 1): THREE.Group {
  const g = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), mat(color, { roughness: 0.6 }));
  shell.scale.set(1, 1.3, 1);
  shell.position.y = 0.26;
  shell.castShadow = true;
  g.add(shell);
  const sr = rng(Math.floor(color / 7));
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 4), mat(spotColor));
    const a = sr() * Math.PI * 2;
    const y = (sr() - 0.4) * 0.3;
    s.position.set(Math.cos(a) * 0.19, 0.26 + y, Math.sin(a) * 0.19);
    s.scale.set(1, 1, 0.4);
    s.lookAt(0, 0.26 + y, 0);
    g.add(s);
  }
  g.scale.setScalar(size);
  return g;
}

/** Ammonite fossil: a stone disc with a spiral shell carved in it. Stands upright, facing +Z; origin at the bottom. */
export function ammonite(size = 1): THREE.Group {
  const g = new THREE.Group();
  const stone = mat(0xd9c9a8, { roughness: 0.9 });
  const shellM = mat(0xb08850, { roughness: 0.7 });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.14, 20), stone);
  disc.rotation.x = Math.PI / 2;
  disc.position.y = 0.34;
  g.add(disc);
  // spiral of shrinking ribs
  for (let i = 0; i < 26; i++) {
    const a = i * 0.55;
    const r = 0.28 * Math.exp(-i * 0.065);
    const rib = new THREE.Mesh(new THREE.SphereGeometry(0.055 * Math.exp(-i * 0.05), 6, 4), shellM);
    rib.position.set(Math.cos(a) * r, 0.34 + Math.sin(a) * r, 0.07);
    rib.scale.z = 0.5;
    g.add(rib);
  }
  g.scale.setScalar(size);
  return g;
}

/** A giant footprint pressed into a stone slab (three toes). Lies flat; origin at the bottom. */
export function footprintStone(size = 1): THREE.Group {
  const g = new THREE.Group();
  const slab = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.14, 9), mat(0xbfae8f, { roughness: 1 }));
  slab.position.y = 0.07;
  g.add(slab);
  g.add(footprintMark(0x7a6a52, 0.5, 0.145));
  g.scale.setScalar(size);
  return g;
}

/** Three-toed footprint decal (a dark dent), flat on the ground; `s` ≈ length in metres. Points to −Z (toes). */
export function footprintMark(color: number, s: number, y = 0.02): THREE.Group {
  const g = new THREE.Group();
  const m = mat(color, { roughness: 1 });
  const heel = new THREE.Mesh(new THREE.CircleGeometry(0.28 * s, 10), m);
  heel.rotation.x = -Math.PI / 2;
  heel.position.set(0, y, 0.12 * s);
  heel.scale.set(1, 1.2, 1);
  g.add(heel);
  for (const a of [-0.5, 0, 0.5]) {
    const toe = new THREE.Mesh(new THREE.CircleGeometry(0.11 * s, 8), m);
    toe.rotation.x = -Math.PI / 2;
    toe.scale.set(1, 2.4, 1);
    toe.position.set(Math.sin(a) * 0.42 * s, y, -Math.cos(a) * 0.42 * s + 0.05 * s);
    toe.rotation.z = -a;
    g.add(toe);
  }
  return g;
}

/** Twig nest (a low ring of sticks with straw inside); radius ~1.4 m. */
export function nest(): THREE.Group {
  const g = new THREE.Group();
  const straw = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.35, 0.18, 18), mat(0xd9b46a));
  straw.position.y = 0.09;
  straw.receiveShadow = true;
  g.add(straw);
  const stick = mat(0x8a6a44);
  const r = rng(5);
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2;
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.1, 5), stick);
    s.position.set(Math.cos(a) * 1.35, 0.25 + r() * 0.12, Math.sin(a) * 1.35);
    s.rotation.set(Math.PI / 2, 0, -a + (r() - 0.5) * 0.6);
    s.rotation.order = 'YXZ';
    s.rotation.y = -a + Math.PI / 2 + (r() - 0.5) * 0.5;
    s.rotation.x = Math.PI / 2 + (r() - 0.5) * 0.3;
    s.castShadow = true;
    g.add(s);
  }
  return g;
}

/** A round red fruit (for the dinosaurs), held in her hand: origin at the grip. */
export function fruit(): THREE.Group {
  const g = new THREE.Group();
  const f = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), mat(0xff6b4a, { roughness: 0.5 }));
  f.position.y = 0.1;
  g.add(f);
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), mat(0x51cf66));
  leaf.scale.set(1, 0.3, 1.8);
  leaf.position.set(0.04, 0.23, 0);
  g.add(leaf);
  return g;
}

let glintTex: THREE.CanvasTexture | null = null;
/**
 * Four golden sparkles that circle a treasure (Season 2 artefacts), so it shows from far away. Add the group to the
 * treasure and call spinGlints() every frame.
 */
export function glints(r = 0.6, y = 0.6, color = 0xffe066): THREE.Group {
  if (!glintTex) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const g = cv.getContext('2d')!;
    const gr = g.createRadialGradient(32, 32, 1, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    glintTex = new THREE.CanvasTexture(cv);
  }
  const grp = new THREE.Group();
  grp.userData.r = r;
  grp.userData.y = y;
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glintTex, color, transparent: true, depthWrite: false }));
    s.scale.setScalar(0.5);
    grp.add(s);
  }
  return grp;
}
export function spinGlints(g: THREE.Group, t: number): void {
  const r = g.userData.r as number;
  const y = g.userData.y as number;
  g.children.forEach((c, i) => {
    const a = t * 1.5 + (i * Math.PI) / 2;
    c.position.set(Math.cos(a) * r, y + Math.sin(t * 3 + i) * 0.15, Math.sin(a) * r);
  });
}

/**
 * Tyrannosaurus lying asleep (chin on the ground), big but cartoon-friendly. Faces +Z. Returns a Sleeper rig
 * (sleeper.ts): `head` lifts (rotation.x), `lids` cover the eyes, `jaw` opens to roar, `chest` breathes.
 */
export function rex(): { root: THREE.Group; head: THREE.Group; lids: THREE.Mesh[]; jaw: THREE.Group; chest: THREE.Group } {
  const root = new THREE.Group();
  const skin = mat(0x6f8f3f);
  const dark = mat(0x557030);
  const belly = mat(0xd8c98f);
  const ivory = mat(0xfffbe8, { roughness: 0.5 });
  const chest = new THREE.Group();
  chest.position.y = 1.15;
  root.add(chest);
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), skin);
  body.scale.set(1.6, 1.2, 2.6);
  body.castShadow = true;
  chest.add(body);
  const bel = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), belly);
  bel.scale.set(1.35, 0.9, 2.3);
  bel.position.set(0, -0.35, 0.2);
  chest.add(bel);
  // stripes on the back
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.35), dark);
    s.position.set(0, 1.0 - Math.abs(i - 2) * 0.08, -1.4 + i * 0.7);
    chest.add(s);
  }
  // folded legs: big thighs, feet forward
  for (const s of [-1, 1]) {
    const thigh = new THREE.Mesh(new THREE.SphereGeometry(0.95, 12, 10), skin);
    thigh.scale.set(0.8, 1, 1.25);
    thigh.position.set(s * 1.35, 0.85, -0.7);
    thigh.castShadow = true;
    root.add(thigh);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.35, 1.4), dark);
    foot.position.set(s * 1.5, 0.18, 0.4);
    root.add(foot);
    for (let k = -1; k <= 1; k++) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.25, 5), ivory);
      claw.rotation.x = Math.PI / 2;
      claw.position.set(s * 1.5 + k * 0.18, 0.12, 1.15);
      root.add(claw);
    }
    // tiny arms
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.7, 6), skin);
    arm.position.set(s * 0.75, 0.9, 2.2);
    arm.rotation.x = 1.1;
    root.add(arm);
  }
  // tail resting on the ground, curling to one side
  for (let i = 0; i < 7; i++) {
    const seg = new THREE.Mesh(new THREE.SphereGeometry(0.85 - i * 0.11, 10, 8), skin);
    const u = i / 6;
    seg.scale.z = 1.5;
    seg.position.set(Math.sin(u * 1.6) * 1.8, 1.0 - u * 0.75, -2.6 - i * 0.95);
    seg.castShadow = true;
    root.add(seg);
  }
  // neck + head (pivot at the neck; rotation.x > 0 = chin down)
  const head = new THREE.Group();
  head.position.set(0, 1.55, 2.3);
  root.add(head);
  const neck = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 8), skin);
  neck.scale.set(1, 1, 1.2);
  neck.position.set(0, 0.05, 0.3);
  head.add(neck);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), skin);
  skull.scale.set(0.8, 0.6, 1.45);
  skull.position.set(0, 0.15, 1.35);
  skull.castShadow = true;
  head.add(skull);
  const brow = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.18, 0.5), dark);
  brow.position.set(0, 0.6, 1.05);
  head.add(brow);
  for (const s of [-1, 1]) {
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), mat(0x2b2b2b));
    nostril.position.set(s * 0.2, 0.42, 2.65);
    head.add(nostril);
  }
  // eyes on the sides, each with a lid (closed while asleep)
  const lids: THREE.Mesh[] = [];
  const white = mat(0xfffbe8, { roughness: 0.4 });
  const pupil = mat(0x1a1a1a, { roughness: 0.3 });
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), white);
    e.position.set(s * 0.62, 0.42, 1.0);
    head.add(e);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), pupil);
    p.position.set(s * 0.12, 0.02, 0.08);
    e.add(p);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.235, 10, 8), skin);
    lid.position.copy(e.position);
    head.add(lid);
    lids.push(lid);
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.34), dark); // the closed-eye line
    line.position.set(s * 0.24, -0.02, 0);
    lid.add(line);
  }
  // teeth along the upper jaw (pointing down) — big friendly ones
  for (const s of [-1, 1])
    for (let k = 0; k < 5; k++) {
      const t = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.24, 5), ivory);
      t.rotation.x = Math.PI;
      t.position.set(s * (0.5 - k * 0.05), -0.32, 1.2 + k * 0.3);
      head.add(t);
    }
  // lower jaw (pivot under the head; opens to roar)
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.3, 0.5);
  head.add(jaw);
  const lower = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), belly);
  lower.scale.set(0.68, 0.28, 1.3);
  lower.position.set(0, -0.05, 1.0);
  jaw.add(lower);
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.05, 1.8), mat(0xb03a48));
  mouth.position.set(0, 0.2, 1.0);
  jaw.add(mouth);
  return { root, head, lids, jaw, chest };
}

/** A tyrannosaurus tooth (curved, cream, as long as her hand). Stands up on its root. */
export function rexTooth(size = 1): THREE.Group {
  const g = new THREE.Group();
  const m = mat(0xf3e6c4, { roughness: 0.5 });
  const t = new THREE.Mesh(new THREE.ConeGeometry(0.07 * size, 0.32 * size, 7), m);
  t.position.y = 0.16 * size;
  t.rotation.z = -0.25; // a little curve
  g.add(t);
  const root = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * size, 0.07 * size, 0.08 * size, 7), mat(0xc9a26b));
  root.position.y = 0.02 * size;
  g.add(root);
  return g;
}

/** A drop of amber (honey-coloured, see-through) with a little mosquito inside; ~0.3 m tall at size 1. */
export function amber(size = 1): THREE.Group {
  const g = new THREE.Group();
  const drop = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0xffa31a, emissive: 0x7a3c00, emissiveIntensity: 0.35, roughness: 0.15, transparent: true, opacity: 0.72, depthWrite: false }),
  );
  drop.scale.set(1, 1.25, 0.8);
  drop.position.y = 0.17;
  drop.renderOrder = 2;
  g.add(drop);
  // the mosquito: dark body, two thin wings, long legs
  const bug = new THREE.Group();
  const dark = mat(0x2a1a0a);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.008, 0.09, 5), dark);
  body.rotation.z = Math.PI / 2;
  bug.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 5), dark);
  head.position.x = 0.05;
  bug.add(head);
  const wingM = new THREE.MeshBasicMaterial({ color: 0xfff3d0, transparent: true, opacity: 0.8, side: THREE.DoubleSide });
  for (const s of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.CircleGeometry(0.03, 8), wingM);
    w.scale.set(1.6, 0.6, 1);
    w.position.set(-0.01, 0.012, s * 0.03);
    w.rotation.x = -Math.PI / 2 + s * 0.4;
    bug.add(w);
  }
  for (const s of [-1, 1])
    for (const k of [-0.025, 0, 0.025]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.07, 3), dark);
      leg.position.set(k, -0.02, s * 0.022);
      leg.rotation.x = s * 0.9;
      bug.add(leg);
    }
  bug.position.y = 0.17;
  bug.rotation.y = 0.5;
  g.add(bug);
  g.scale.setScalar(size);
  return g;
}

/** A very old conifer (thick trunk, layered dark crown) with golden resin running down the trunk; ~9 m tall. */
export function ancientTree(): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.75, 6, 9), mat(0x6b4a2e, { roughness: 1 }));
  trunk.position.y = 3;
  g.add(trunk);
  const crown = mat(0x2f5a2c);
  [
    [2.6, 2.2, 5.4],
    [2.1, 2, 6.8],
    [1.5, 1.8, 8],
    [0.8, 1.4, 9],
  ].forEach(([r, h, y]) => {
    const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 9), crown);
    c.position.y = y;
    g.add(c);
  });
  // resin runs (on the +Z side, where the amber hangs)
  const resin = mat(0xd98a1a, { roughness: 0.3, emissive: 0x4a2200, emissiveIntensity: 0.3 });
  for (const [x, len, y] of [[-0.18, 0.9, 1.9], [0.15, 0.6, 2.4], [0.02, 1.2, 1.5]]) {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, len, 5), resin);
    r.position.set(x, y, 0.66 - (y - 1.4) * 0.05);
    g.add(r);
  }
  return g;
}
