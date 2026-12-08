import * as THREE from 'three';

/**
 * DEV-ONLY preview of the Season 2, level 1 (Dinossauros): a small warm valley with grass, a lake, giant ferns,
 * low-poly palms, a smoking volcano far away, a brachiosaurus drinking at the lake, a triceratops grazing and two
 * pterosaurs gliding. Loaded lazily by timewarp.ts (dev button on the end screen only); not part of the game.
 */

export interface DinoValley {
  scene: THREE.Scene;
  /** Animate everything (dt and elapsed time in seconds). */
  update(dt: number, t: number): void;
  /** Push a point (x, z) out of the lake / dinosaurs / trees and keep it inside the valley. */
  clamp(p: THREE.Vector3, r: number): void;
  /** The ground (for click-to-walk raycasts). */
  ground: THREE.Mesh;
}

/** Where she walks freely (beyond this the hills rise). */
export const VALLEY_R = 38;
const LAKE = { x: -13, z: -12, r: 9 };

const mat = (color: number, opts: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true, ...opts });

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function sky(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(400, 32, 16);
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

function groundMesh(): THREE.Mesh {
  const g = new THREE.PlaneGeometry(440, 440, 110, 110);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const colors: number[] = [];
  const c = new THREE.Color();
  const r = rng(7);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const d = Math.hypot(x, z);
    let y = 0;
    if (d > VALLEY_R + 4) {
      const k = Math.min(1, (d - VALLEY_R - 4) / 60);
      y = k * k * (9 + 5 * Math.sin(Math.atan2(z, x) * 5) + 3 * Math.sin(Math.atan2(z, x) * 11 + 1));
    }
    // a dip where the lake is
    const dl = Math.hypot(x - LAKE.x, z - LAKE.z);
    if (dl < LAKE.r + 1.5) y -= 0.6 * (1 - dl / (LAKE.r + 1.5));
    pos.setY(i, y);
    const g0 = 0.85 + r() * 0.3;
    if (dl < LAKE.r + 2.2) c.setRGB(0.78, 0.7, 0.45); // sandy shore
    else c.setRGB(0.36 * g0, 0.66 * g0, 0.24 * g0).lerp(new THREE.Color(0.55, 0.6, 0.3), Math.min(1, y / 22));
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
  m.receiveShadow = true;
  return m;
}

function fern(scale: number, r: () => number): THREE.Group {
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

function palm(h: number, r: () => number): THREE.Group {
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

function eyes(parent: THREE.Object3D, x: number, y: number, z: number, s: number): void {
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
function brachio(): { root: THREE.Group; neck: THREE.Group; tail: THREE.Group; head: THREE.Group } {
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
function trike(): { root: THREE.Group; head: THREE.Group; tail: THREE.Group } {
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
function ptero(): { root: THREE.Group; wings: THREE.Mesh[] } {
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

export function buildDinoValley(): DinoValley {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xffcf96);
  scene.fog = new THREE.Fog(0xffd2a0, 60, 260);
  scene.add(sky());

  scene.add(new THREE.HemisphereLight(0xfff0d8, 0x5a7a3a, 1.4));
  const sun = new THREE.DirectionalLight(0xffe2b0, 2.4);
  sun.position.set(30, 50, 25);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -45;
  sc.right = 45;
  sc.top = 45;
  sc.bottom = -45;
  sc.far = 150;
  scene.add(sun);

  const ground = groundMesh();
  scene.add(ground);

  // lake
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(LAKE.r, 40),
    new THREE.MeshStandardMaterial({ color: 0x3aa6d8, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.92 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(LAKE.x, -0.12, LAKE.z);
  scene.add(water);
  const ripples: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const rip = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1.0, 32),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 }),
    );
    rip.rotation.x = -Math.PI / 2;
    scene.add(rip);
    ripples.push(rip);
  }

  const obstacles: { x: number; z: number; r: number }[] = [{ x: LAKE.x, z: LAKE.z, r: LAKE.r + 0.3 }];
  const r = rng(42);

  // palms and ferns around the valley (never in the middle where she arrives)
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2;
    const d = 16 + r() * 40;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 3) continue;
    if (Math.hypot(x - 10, z + 4) < 7 || Math.hypot(x, z - 9) < 12 || Math.hypot(x + 26, z + 12) < 7) continue; // meadow, her arrival spot, the brachiosaurus
    const p = palm(6 + r() * 5, r);
    p.position.set(x, 0, z);
    p.rotation.y = r() * Math.PI * 2;
    scene.add(p);
    if (d < VALLEY_R + 2) obstacles.push({ x, z, r: 0.6 });
  }
  for (let i = 0; i < 40; i++) {
    const a = r() * Math.PI * 2;
    const d = 9 + r() * 42;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 1.5) continue;
    if (Math.hypot(x - 10, z + 4) < 6 || Math.hypot(x, z - 9) < 13 || Math.hypot(x + 26, z + 12) < 7) continue;
    const f = fern(0.9 + r() * 1.0, r);
    f.position.set(x, 0, z);
    scene.add(f);
  }
  // some ferns at the lake shore
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.4;
    if (Math.abs(a - Math.PI) < 0.7) continue; // the brachiosaurus side
    const f = fern(0.9 + r() * 0.6, r);
    f.position.set(LAKE.x + Math.cos(a) * (LAKE.r + 1.6), 0, LAKE.z + Math.sin(a) * (LAKE.r + 1.6));
    scene.add(f);
  }
  // rocks
  for (let i = 0; i < 14; i++) {
    const a = r() * Math.PI * 2;
    const d = 12 + r() * 30;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.4 + r() * 0.8, 0), mat(0x9a8f80));
    rock.position.set(Math.cos(a) * d, 0.1, Math.sin(a) * d);
    rock.rotation.set(r(), r(), r());
    rock.castShadow = true;
    scene.add(rock);
  }

  // volcano far away (behind the lake, -Z), smoking
  const volc = new THREE.Group();
  volc.position.set(-25, 0, -200);
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(7, 52, 46, 14, 3), mat(0x7a5a4a));
  cone.position.y = 23;
  volc.add(cone);
  const snowcap = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 14, 10, 14), mat(0x5e463b));
  snowcap.position.y = 41;
  volc.add(snowcap);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(6.5, 16), new THREE.MeshBasicMaterial({ color: 0xff7a2a, fog: false }));
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 46.1;
  volc.add(glow);
  scene.add(volc);
  const smokeTex = (() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const g = cv.getContext('2d')!;
    const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(cv);
  })();
  const puffs: { s: THREE.Sprite; life: number }[] = [];
  for (let i = 0; i < 16; i++) {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: smokeTex, color: 0x9a9090, transparent: true, depthWrite: false, fog: false }),
    );
    volc.add(s);
    puffs.push({ s, life: i / 16 });
  }

  // the brachiosaurus drinks at the lake (stands on the shore, facing the water)
  const br = brachio();
  const brA = Math.PI; // west shore: seen side-on from where she arrives, neck and all
  br.root.position.set(LAKE.x + Math.cos(brA) * (LAKE.r + 4), 0, LAKE.z + Math.sin(brA) * (LAKE.r + 4));
  br.root.lookAt(LAKE.x, 0, LAKE.z);
  scene.add(br.root);
  obstacles.push({ x: br.root.position.x, z: br.root.position.z, r: 3.2 });

  // the triceratops grazes in a meadow to the right
  const tr = trike();
  tr.root.position.set(10, 0, -4);
  tr.root.rotation.y = -2.2;
  scene.add(tr.root);
  obstacles.push({ x: 10, z: -4, r: 2.6 });
  // and a little one next to it
  const baby = trike();
  baby.root.scale.setScalar(0.55);
  baby.root.position.set(13.5, 0, -1);
  baby.root.rotation.y = -2.6;
  scene.add(baby.root);
  obstacles.push({ x: 13.5, z: -1, r: 1.4 });

  const headW = new THREE.Vector3();
  const pteros = [ptero(), ptero()];
  pteros.forEach((p) => scene.add(p.root));

  const update = (dt: number, t: number): void => {
    // drinking: neck goes down to the water, stays, comes back up
    const cyc = (t % 9) / 9;
    const down = cyc < 0.2 ? cyc / 0.2 : cyc < 0.55 ? 1 : cyc < 0.75 ? 1 - (cyc - 0.55) / 0.2 : 0;
    const ease = down * down * (3 - 2 * down);
    br.neck.rotation.x = 0.5 + ease * 1.45; // head down to the water
    br.tail.rotation.y = Math.sin(t * 0.8) * 0.18;
    // ripples where the head touches the water
    br.head.getWorldPosition(headW);
    const hx = headW.x;
    const hz = headW.z;
    ripples.forEach((rip, i) => {
      const ph = (t * 0.6 + i / 3) % 1;
      rip.position.set(hx, -0.08, hz);
      rip.scale.setScalar(0.5 + ph * 3.5);
      (rip.material as THREE.MeshBasicMaterial).opacity = cyc > 0.15 && cyc < 0.7 ? 0.55 * (1 - ph) : 0;
    });
    // grazing: nod down and munch
    tr.head.rotation.x = 0.35 + Math.max(0, Math.sin(t * 0.9)) * 0.35 + Math.sin(t * 7) * 0.04;
    tr.tail.rotation.y = Math.sin(t * 1.3) * 0.25;
    baby.head.rotation.x = 0.2 + Math.max(0, Math.sin(t * 1.4 + 1)) * 0.4;
    baby.tail.rotation.y = Math.sin(t * 2.2) * 0.35;
    baby.root.position.y = Math.abs(Math.sin(t * 2.2)) * 0.06;
    // pterosaurs circling high
    pteros.forEach((p, i) => {
      const a = t * (0.18 + i * 0.05) + i * 2.6;
      const R = 26 + i * 10;
      p.root.position.set(Math.cos(a) * R + 4, 24 + i * 6 + Math.sin(t * 0.7 + i) * 1.5, Math.sin(a) * R - 18);
      p.root.rotation.set(0, -a, 0.35); // tangent heading (faces +Z locally)
      const flap = Math.sin(t * 3 + i) * 0.35;
      p.wings[0].rotation.z = -flap;
      p.wings[1].rotation.z = flap;
    });
    // smoke puffs rise from the crater and grow
    for (const pf of puffs) {
      pf.life += dt * 0.07;
      if (pf.life > 1) pf.life -= 1;
      const l = pf.life;
      pf.s.position.set(Math.sin(l * 9 + pf.life) * 2 + l * 14, 47 + l * 30, Math.cos(l * 7) * 2);
      pf.s.scale.setScalar(6 + l * 22);
      pf.s.material.opacity = Math.min(1, l * 6) * (1 - l) * 0.75;
    }
  };

  const clamp = (p: THREE.Vector3, rad: number): void => {
    const d = Math.hypot(p.x, p.z);
    if (d > VALLEY_R) {
      p.x *= VALLEY_R / d;
      p.z *= VALLEY_R / d;
    }
    for (const o of obstacles) {
      const dx = p.x - o.x;
      const dz = p.z - o.z;
      const dd = Math.hypot(dx, dz);
      const min = o.r + rad;
      if (dd < min && dd > 1e-4) {
        p.x = o.x + (dx / dd) * min;
        p.z = o.z + (dz / dd) * min;
      }
    }
  };

  return { scene, update, clamp, ground };
}
