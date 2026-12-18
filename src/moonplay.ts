import * as THREE from 'three';
import { audioContext, speak, tone } from './audio';
import { feel } from './bus';
import { MOON_EXTRA_JEWELS } from './cities';
import { Fireworks, FIREWORK_COLORS } from './fireworks';
import type { GameCtx } from './gamectx';
import { gemMesh, mat } from './places';
import { ALTAR, LANDER, moonHeight } from './moon';
import { addNoSpawnZone } from './spawn';
import type { Interactable, Obstacle } from './world';

/**
 * What happens on the Moon (Telmo, 2026-11-19):
 *  - TimeMachine — the end of the game. Buried deep in the sand where the goal is (ALTAR), nothing showing, until she
 *    has picked up MOON_NEED jewels on the Moon (flag `moon:got`; Telmo 2026-12-08). Each jewel picked up on the
 *    Moon before that: the narrator says how many are still missing. With all of them the antenna pops out of the sand
 *    blinking (+ a hint); only then, when she comes near, the wind blows the sand away and the machine rises; then it
 *    takes her away… to "Hello Mundo 2".
 *  - LanderFood — touching her spaceship gives a space-food capsule = full energy (the only food on the Moon).
 *  - Comets — one every 5 minutes, aimed near her with a glowing warning ring; if it hits she lies dizzy for 1 minute.
 */

/**
 * Jewels she must pick up ON THE MOON (since she arrived) for the time machine to work (Telmo 2026-12-08). Counted in
 * the flag `moon:got`, which only ever goes up (spending jewels never "un-picks" them). In `npm run dev` on localhost
 * 2 are enough, so the end can be tested quickly; the published game needs MOON_EXTRA_JEWELS (10).
 */
export const MOON_NEED =
  import.meta.env.DEV && typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)
    ? 2
    : MOON_EXTRA_JEWELS;
/** With all the jewels, the machine wakes up (lights flash, rings whirl, hum) when she is this close… */
const AWAKE_DIST = 13;
/** …and, when she reaches it (walking into it or touching it), she walks in through its door. */
const ENTER_DIST = 4.6;
/** Still missing jewels: coming this close to the spot, the narrator says how many. */
const NEAR_TELL = 10;
const REVEAL_DIST = 14;
/** The wind blows the sand mound away in this many seconds (the machine itself never moves: it was there all along). */
const REVEAL_S = 6;
/** The sand mound that covers the whole machine (only the antenna sticks out once it has popped up). */
const MOUND_R = 5;
const MOUND_H = 4.05;
/** Half-size of the obstacle box: the mound (she can't walk into it) and the bare machine. */
const MOUND_BLOCK = 3.6;
const MACHINE_BLOCK = 2.2;
/** Antenna offset while hidden (inside the mound) — it pops up to 0 when she has all the jewels. */
const ANTENNA_LOW = -1.5;
/** The antenna pops out of the sand in this many seconds. */
const RISE_S = 1.6;
/** The door faces the lander side (−X), where she arrives from. Gap in the pod (radians). */
const DOOR_GAP = 0.78;
const DOOR_OPEN = 1.9;
/** Where she stands in front of the door, and inside the pod. */
const DOOR_FRONT = 2.75;
const INSIDE = 0.3;

/** Wind: filtered noise that swells and fades (no audio file). */
function windSound(seconds: number): void {
  const ac = audioContext();
  if (!ac) return;
  const len = Math.floor(ac.sampleRate * seconds);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = 0.8;
  const t = ac.currentTime;
  filter.frequency.setValueAtTime(250, t);
  filter.frequency.linearRampToValueAtTime(1000, t + seconds * 0.55);
  filter.frequency.linearRampToValueAtTime(320, t + seconds);
  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(0.28, t + seconds * 0.55);
  gain.gain.linearRampToValueAtTime(0.0001, t + seconds);
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start(t);
}

/** A burst of sand grains (comet impacts). */
class SandBlow {
  readonly points: THREE.Points;
  private readonly vel: Float32Array;
  private life = 0;

  constructor(scene: THREE.Scene, at: THREE.Vector3, n = 520) {
    const pos = new Float32Array(n * 3);
    this.vel = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 3.8;
      pos[i * 3] = at.x + Math.cos(a) * r;
      pos[i * 3 + 1] = at.y + Math.random() * 1.4;
      pos[i * 3 + 2] = at.z + Math.sin(a) * r;
      // the wind blows towards +X (away from the lander side she arrives from) and lifts the sand
      this.vel[i * 3] = 4 + Math.random() * 7;
      this.vel[i * 3 + 1] = 0.6 + Math.random() * 2.4;
      this.vel[i * 3 + 2] = (Math.random() - 0.5) * 3;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.points = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ color: 0xcfc7b4, size: 0.22, transparent: true, opacity: 0.9, depthWrite: false }),
    );
    scene.add(this.points);
  }

  /** False once it has faded out (then it removes itself). */
  update(dt: number, spawning: boolean): boolean {
    this.life += dt;
    const p = this.points.geometry.attributes.position as THREE.BufferAttribute;
    const arr = p.array as Float32Array;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i] += this.vel[i] * dt;
      arr[i + 1] += this.vel[i + 1] * dt;
      arr[i + 2] += this.vel[i + 2] * dt;
      this.vel[i + 1] -= 0.9 * dt; // low Moon gravity: they drift down slowly
    }
    p.needsUpdate = true;
    const m = this.points.material as THREE.PointsMaterial;
    if (!spawning) m.opacity = Math.max(0, m.opacity - dt * 0.45);
    if (m.opacity <= 0) {
      this.points.removeFromParent();
      this.points.geometry.dispose();
      return false;
    }
    return true;
  }
}

/** A soft round dot (for the dust clouds). */
function puffTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.5, 'rgba(255,255,255,0.45)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/** One layer of blown sand: points that keep leaving the mound's surface (while it blows) and fly downwind (+X). */
class SandLayer {
  readonly points: THREE.Points;
  private readonly vel: Float32Array;
  private readonly age: Float32Array;
  private readonly life: Float32Array;

  constructor(
    scene: THREE.Scene,
    private readonly at: THREE.Vector3,
    private readonly n: number,
    material: THREE.PointsMaterial,
    private readonly speed: [number, number],
  ) {
    const pos = new Float32Array(n * 3);
    this.vel = new Float32Array(n * 3);
    this.age = new Float32Array(n);
    this.life = new Float32Array(n);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.points = new THREE.Points(geo, material);
    this.points.frustumCulled = false;
    scene.add(this.points);
    // staggered start: the first grains leave at once, the rest over the next second
    for (let i = 0; i < n; i++) {
      this.life[i] = 1 + Math.random() * 1.4;
      this.age[i] = this.life[i] - Math.random() * 1.2; // parked out of sight: leaves the mound when its turn comes
      pos[i * 3 + 1] = -1000;
    }
  }

  private spawn(i: number, r: number, h: number): void {
    const arr = (this.points.geometry.attributes.position as THREE.BufferAttribute).array as Float32Array;
    const a = Math.random() * Math.PI * 2;
    const rr = Math.sqrt(Math.random()) * r;
    const top = h * Math.sqrt(Math.max(0, 1 - (rr / Math.max(r, 0.01)) ** 2));
    arr[i * 3] = this.at.x + Math.cos(a) * rr;
    arr[i * 3 + 1] = this.at.y + top * (0.75 + Math.random() * 0.3);
    arr[i * 3 + 2] = this.at.z + Math.sin(a) * rr;
    // the wind blows towards +X (away from the lander side she arrives from) and lifts the sand
    this.vel[i * 3] = this.speed[0] + Math.random() * (this.speed[1] - this.speed[0]);
    this.vel[i * 3 + 1] = 0.5 + Math.random() * 2.2;
    this.vel[i * 3 + 2] = (Math.random() - 0.5) * 2.6;
    this.age[i] = 0;
  }

  /** `src` = the mound's current radius / height (null = stopped blowing: what is in the air just drifts away). */
  update(dt: number, src: { r: number; h: number } | null): void {
    const p = this.points.geometry.attributes.position as THREE.BufferAttribute;
    const arr = p.array as Float32Array;
    for (let i = 0; i < this.n; i++) {
      this.age[i] += dt;
      if (this.age[i] > this.life[i]) {
        if (src && src.h > 0.05 && this.age[i] < this.life[i] + 2.5) this.spawn(i, src.r, src.h);
        else if (this.age[i] > this.life[i] + 2.5) {
          arr[i * 3 + 1] = -1000; // gone (under the ground, out of sight)
          continue;
        }
      }
      arr[i * 3] += this.vel[i * 3] * dt;
      arr[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      arr[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      this.vel[i * 3 + 1] -= 0.8 * dt; // low Moon gravity: they drift down slowly
    }
    p.needsUpdate = true;
  }

  dispose(): void {
    this.points.removeFromParent();
    this.points.geometry.dispose();
    (this.points.material as THREE.PointsMaterial).dispose();
  }
}

/** The wind blowing the sand mound away: grains + soft dust clouds streaming downwind. */
class WindSand {
  private readonly layers: SandLayer[];
  private fade = 1;
  private static tex: THREE.Texture | null = null;

  constructor(scene: THREE.Scene, at: THREE.Vector3) {
    WindSand.tex ??= puffTexture();
    this.layers = [
      new SandLayer(scene, at, 700, new THREE.PointsMaterial({ color: 0xd8cfba, size: 0.2, transparent: true, opacity: 0.95, depthWrite: false }), [4, 11]),
      new SandLayer(
        scene,
        at,
        70,
        new THREE.PointsMaterial({ color: 0xcfc6b2, size: 3.6, map: WindSand.tex, transparent: true, opacity: 0.5, depthWrite: false }),
        [2.5, 6],
      ),
    ];
  }

  /** False once it has faded out (then it removes itself). */
  update(dt: number, src: { r: number; h: number } | null): boolean {
    for (const l of this.layers) l.update(dt, src);
    if (!src) this.fade = Math.max(0, this.fade - dt * 0.4);
    this.layers.forEach((l, i) => ((l.points.material as THREE.PointsMaterial).opacity = (i ? 0.5 : 0.95) * this.fade));
    if (this.fade <= 0) {
      this.dispose();
      return false;
    }
    return true;
  }

  dispose(): void {
    for (const l of this.layers) l.dispose();
  }
}

/** The time machine (original design: brass pod with a door, glass dome, big clock face, rainbow gyro rings). */
export class TimeMachine {
  readonly things: Interactable[] = [];
  private readonly fireworks: Fireworks;
  private readonly root = new THREE.Group();
  private readonly machine = new THREE.Group();
  private readonly antenna = new THREE.Group();
  private readonly mound: THREE.Mesh;
  private readonly door = new THREE.Group();
  private readonly brass: THREE.MeshStandardMaterial;
  private readonly rings: THREE.Mesh[] = [];
  private readonly lights: THREE.Mesh[] = [];
  private readonly hands: THREE.Object3D[] = [];
  private readonly bulb: THREE.Mesh;
  private readonly flying: { mesh: THREE.Mesh; from: THREE.Vector3; t: number; delay: number }[] = [];
  private sand: WindSand | null = null;
  /**
   * hidden = she does not have the jewels yet: only a sand mound (the machine is under it), coming near does nothing ·
   * rising = the antenna pops out of the mound · buried = the blinking antenna sticks out of the mound ·
   * revealing = the wind blows the mound away (the machine stays where it is) · ready = the machine is uncovered ·
   * entering = she walks to the door, it opens, she steps in, it closes · leaving = jewels fly in, it spins, flash.
   */
  private state: 'hidden' | 'rising' | 'buried' | 'revealing' | 'ready' | 'entering' | 'leaving' | 'done' = 'hidden';
  /** Steps while entering. */
  private phase: 'walk' | 'open' | 'in' | 'turn' | 'close' = 'walk';
  private path: THREE.Vector3[] = [];
  private seg = 0;
  private doorA = 0;
  private glow = 0;
  private readonly block: Obstacle;
  private awake = 0;
  private hummed = false;
  private toldNear = false;
  private t = 0;
  private time = 0;
  private sputter = 0;
  private touchedEarly = false;
  private readonly groundY: number;

  constructor(
    private readonly scene: THREE.Scene,
    obstacles: Obstacle[],
    private readonly ctx: GameCtx,
    private readonly offer: () => number,
    private readonly hooks: { setPlayerVisible: (v: boolean) => void; onFinish: (n: number) => void },
  ) {
    this.fireworks = new Fireworks(scene);
    this.groundY = moonHeight(ALTAR.x, ALTAR.z);
    this.root.position.set(ALTAR.x, this.groundY, ALTAR.z);
    scene.add(this.root);
    this.root.add(this.machine);

    const brass = new THREE.MeshStandardMaterial({ color: 0xf2c94c, metalness: 0.15, roughness: 0.35, emissive: 0x8a5a00, emissiveIntensity: 0.25, side: THREE.DoubleSide });
    this.brass = brass;
    const purple = mat(0x6741d9, 0.4);
    // base platform with a gold rim
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.2, 0.45, 28), purple);
    base.position.y = 0.22;
    base.castShadow = true;
    this.machine.add(base);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.08, 8, 40), brass);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.46;
    this.machine.add(rim);
    // pod, with a doorway towards −X (θ = 3π/2: CylinderGeometry puts θ at x = sin θ, z = cos θ)
    const doorMid = Math.PI * 1.5;
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.45, 2.1, 28, 1, false, doorMid + DOOR_GAP / 2, Math.PI * 2 - DOOR_GAP), brass);
    pod.position.y = 1.5;
    pod.castShadow = true;
    this.machine.add(pod);
    const lid = new THREE.Mesh(new THREE.CircleGeometry(1.25, 28), brass); // the pod's top, whole (its own cap has the doorway's notch)
    lid.rotation.x = -Math.PI / 2;
    lid.position.y = 2.56;
    this.machine.add(lid);
    // inside: dark violet walls (seen through the open door) and a glowing floor
    const inside = new THREE.Mesh(
      new THREE.CylinderGeometry(1.2, 1.4, 2.08, 24, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x3b2a6b, roughness: 0.8, side: THREE.BackSide, emissive: 0x2b1d5c, emissiveIntensity: 0.5 }),
    );
    inside.position.y = 1.5;
    this.machine.add(inside);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(1.15, 24), new THREE.MeshStandardMaterial({ color: 0x9775fa, emissive: 0x7048e8, emissiveIntensity: 0.4 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.47;
    this.machine.add(floor);
    // the door: a curved brass panel with a round window, hinged on one edge of the doorway
    const hingeA = doorMid + DOOR_GAP / 2;
    const hingeR = 1.37;
    this.door.position.set(Math.sin(hingeA) * hingeR, 1.5, Math.cos(hingeA) * hingeR);
    const panel = new THREE.Mesh(
      new THREE.CylinderGeometry(1.27, 1.47, 2.08, 8, 1, true, doorMid - DOOR_GAP / 2, DOOR_GAP),
      new THREE.MeshStandardMaterial({ color: 0xe8b93a, metalness: 0.2, roughness: 0.35, emissive: 0x8a5a00, emissiveIntensity: 0.3, side: THREE.DoubleSide }),
    );
    panel.position.set(-this.door.position.x, 0, -this.door.position.z);
    const porthole = new THREE.Group();
    porthole.position.set(-1.39, 0.35, 0);
    porthole.rotation.y = -Math.PI / 2;
    porthole.add(new THREE.Mesh(new THREE.CircleGeometry(0.24, 20), new THREE.MeshStandardMaterial({ color: 0x99e9f2, emissive: 0x3bc9db, emissiveIntensity: 0.6 })));
    const frame = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.05, 8, 24), mat(0x6741d9, 0.4));
    porthole.add(frame);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), mat(0x6741d9, 0.4));
    knob.position.set(0.3, -0.45, 0.04);
    porthole.add(knob);
    panel.add(porthole);
    this.door.add(panel);
    this.machine.add(this.door);
    // glass dome
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1.25, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x99e9f2, transparent: true, opacity: 0.45, roughness: 0.05, metalness: 0.1, emissive: 0x3bc9db, emissiveIntensity: 0.25 }),
    );
    dome.position.y = 2.55;
    this.machine.add(dome);
    // big clock face, beside the door (still towards the lander side, so she sees it when she arrives)
    const clockA = -Math.PI / 2 - 0.95; // atan2-style heading of the face: −X turned towards −Z
    const clock = new THREE.Group();
    clock.position.set(Math.sin(clockA) * 1.4, 1.55, Math.cos(clockA) * 1.4);
    clock.rotation.y = clockA;
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.6, 32), new THREE.MeshStandardMaterial({ color: 0xfff9db, emissive: 0xffec99, emissiveIntensity: 0.35 }));
    clock.add(face);
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.07, 8, 32), brass);
    clock.add(bezel);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const tick = new THREE.Mesh(new THREE.BoxGeometry(0.05, i % 3 === 0 ? 0.14 : 0.08, 0.02), mat(0x343a40));
      tick.position.set(Math.sin(a) * 0.5, Math.cos(a) * 0.5, 0.02);
      tick.rotation.z = -a;
      clock.add(tick);
    }
    for (const [len, w] of [
      [0.42, 0.06],
      [0.3, 0.08],
    ] as const) {
      const pivot = new THREE.Group();
      pivot.position.z = 0.04;
      const hand = new THREE.Mesh(new THREE.BoxGeometry(w, len, 0.02), mat(0xc92a2a));
      hand.position.y = len / 2;
      pivot.add(hand);
      clock.add(pivot);
      this.hands.push(pivot);
    }
    this.machine.add(clock);
    // rainbow gyro rings around the pod
    [0xff6b6b, 0xffd43b, 0x4dabf7].forEach((c, i) => {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.85 + i * 0.12, 0.07, 8, 48),
        new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.45, metalness: 0.3, roughness: 0.4 }),
      );
      ring.position.y = 1.6;
      ring.rotation.set(Math.PI / 2 + (i - 1) * 0.5, 0, i * 0.7);
      this.machine.add(ring);
      this.rings.push(ring);
    });
    // little lights around the base
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8; // none right on the doorstep
      const c = FIREWORK_COLORS[i % FIREWORK_COLORS.length];
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.2 }));
      l.position.set(Math.cos(a) * 1.75, 0.55, Math.sin(a) * 1.75);
      this.machine.add(l);
      this.lights.push(l);
    }
    // antenna + bulb: the only thing sticking out of the mound while it is buried
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.3, 6), brass);
    mast.position.y = 3.75;
    this.antenna.add(mast);
    this.bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 14, 10),
      new THREE.MeshStandardMaterial({ color: 0xff8fab, emissive: 0xf06595, emissiveIntensity: 1.2 }),
    );
    this.bulb.position.y = 4.95;
    this.antenna.add(this.bulb);
    this.machine.add(this.antenna);

    // the sand mound covering the whole machine (a lumpy dune; only the antenna gets out of it)
    const mg = new THREE.SphereGeometry(1, 30, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    const mp = mg.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < mp.count; i++) {
      const x = mp.getX(i);
      const y = mp.getY(i);
      const z = mp.getZ(i);
      if (y < 0.02) continue; // keep the foot on the ground
      const a = Math.atan2(z, x);
      const k = 1 + 0.05 * Math.sin(a * 3 + y * 4) + 0.035 * Math.sin(a * 7 - y * 6);
      mp.setXYZ(i, x * k, y * (1 + 0.03 * Math.sin(a * 5)), z * k);
    }
    mg.computeVertexNormals();
    this.mound = new THREE.Mesh(mg, new THREE.MeshStandardMaterial({ color: 0xc9c3b3, roughness: 1, emissive: 0x4a463d, emissiveIntensity: 0.6 })); // smooth + a little self-light: sand, not a dark rock on the shadow side
    this.mound.scale.set(MOUND_R, MOUND_H, MOUND_R);
    this.mound.receiveShadow = true;
    this.mound.castShadow = true;
    this.root.add(this.mound);

    this.block = { minX: 0, maxX: 0, minZ: 0, maxZ: 0, height: 0.5 };
    obstacles.push(this.block);
    addNoSpawnZone({ minX: ALTAR.x - MOUND_R - 1, maxX: ALTAR.x + MOUND_R + 1, minZ: ALTAR.z - MOUND_R - 1, maxZ: ALTAR.z + MOUND_R + 1 });
    this.things.push({
      object: this.root,
      position: new THREE.Vector3(ALTAR.x, 0, ALTAR.z),
      // the 2.2 m box stops her ~2.7 m out (~3.6 m at its corners)
      radius: 4.2,
      interact: () => this.touch(),
    });

    // old saves (before 2026-12-08) kept an absolute goal `moon:need` = what she brought + 10, fixed on her 1st arrival:
    // spending jewels (or arriving through the city picker with many) left her stuck. Convert it once into "jewels
    // picked up here" (what she has above what she brought) and drop it.
    const oldNeed = ctx.flag('moon:need');
    if (oldNeed > 0) {
      const brought = Math.max(0, oldNeed - MOON_EXTRA_JEWELS);
      ctx.setFlag('moon:got', Math.max(ctx.flag('moon:got'), offer() - brought, 0));
      ctx.setFlag('moon:need', 0);
    }
    // back on the Moon after the end (⚙ Cidade testes clears `finished`): a fresh run, not a dead machine
    if (ctx.flag('moon:done') > 0) for (const k of ['moon:done', 'moon:got', 'moon:antenna', 'moon:revealed']) ctx.setFlag(k, 0);
    // antenna / machine left up by an older rule while jewels are still missing: buried again (one rule only)
    if (this.missing() > 0 && (ctx.flag('moon:antenna') > 0 || ctx.flag('moon:revealed') > 0)) {
      ctx.setFlag('moon:antenna', 0);
      ctx.setFlag('moon:revealed', 0);
    }
    if (ctx.flag('moon:revealed') > 0) this.state = 'ready';
    else if (ctx.flag('moon:antenna') > 0) this.state = 'buried';
    // (if she already has them all but the antenna never rose, update() makes it rise — with its hint — right away)
    this.pose();
  }

  /** Jewels picked up on the Moon so far (never goes down). */
  private got(): number {
    return this.ctx.flag('moon:got');
  }

  private missing(): number {
    return MOON_NEED - this.got();
  }

  /** main.ts: she picked up n jewels on the Moon. Counts them and, while some are still missing, says how many. */
  gotJewels(n: number): void {
    if (n <= 0 || this.state === 'entering' || this.state === 'leaving' || this.state === 'done') return;
    const before = this.missing();
    this.ctx.setFlag('moon:got', this.got() + n);
    const missing = this.missing();
    // only while some are still missing (reaching the goal: the antenna's own line, in rise())
    if (before > 0 && missing > 0) this.ctx.say([missing === 1 ? 'Falta só uma joia!' : `Faltam ${missing} joias!`]);
  }

  /** Static pose for the current state. The machine never moves: the mound over it comes and goes. */
  private pose(): void {
    const hidden = this.state === 'hidden';
    const covered = hidden || this.state === 'buried' || this.state === 'rising';
    this.machine.position.y = 0;
    this.antenna.position.y = hidden ? ANTENNA_LOW : 0;
    this.mound.scale.set(MOUND_R, MOUND_H, MOUND_R);
    this.mound.position.set(0, 0, 0);
    // hidden: nothing of the machine to tap (taps ray-cast the root's children, even invisible ones)
    if (hidden) this.root.remove(this.machine);
    else if (!this.machine.parent) this.root.add(this.machine);
    if (covered && !this.mound.parent) this.root.add(this.mound);
    if (!covered) this.root.remove(this.mound);
    this.setBlock(covered ? MOUND_BLOCK : MACHINE_BLOCK, covered ? 4 : 0.5);
  }

  /** The obstacle box: the whole mound while it is there, then the machine's base. */
  private setBlock(half: number, height: number): void {
    this.block.minX = ALTAR.x - half;
    this.block.maxX = ALTAR.x + half;
    this.block.minZ = ALTAR.z - half;
    this.block.maxZ = ALTAR.z + half;
    this.block.height = height;
  }

  /** She has all the jewels: the antenna pops out of the mound, blinking, and the narrator gives a hint. */
  private rise(d: number): void {
    this.state = 'rising';
    this.t = 0;
    this.pose();
    this.antenna.position.y = ANTENNA_LOW;
    this.ctx.setFlag('moon:antenna', 1);
    // a little "boing" as it pops out
    [392, 523, 784].forEach((f, i) => tone(f, i * 0.09, 0.16, 'triangle', 0.06));
    tone(1568, 0.35, 0.25, 'sine', 0.05);
    this.ctx.say(
      d < 22
        ? ['Já tens as joias todas! Olha ali uma antena a piscar!']
        : ['Já tens as joias todas! Procura uma antena a piscar!'],
    );
  }

  private touch(): void {
    if (this.state === 'hidden') return;
    if (this.state === 'rising' || this.state === 'buried' || this.state === 'revealing') {
      this.touchedEarly = true;
      return;
    }
    if (this.state !== 'ready') return;
    const missing = this.missing();
    if (missing > 0) {
      this.sputter = 1.2;
      tone(140, 0, 0.25, 'square', 0.05);
      tone(110, 0.25, 0.35, 'square', 0.05);
      void speak([
        missing === 1
          ? 'A máquina do tempo precisa de mais uma joia para funcionar!'
          : `A máquina do tempo precisa de mais ${missing} joias para funcionar!`,
        'Procura nas crateras.',
      ]);
      return;
    }
    this.enter();
  }

  /** Point at radius r, angle a (atan2(z, x) around the machine), on the ground. */
  private around(a: number, r: number): THREE.Vector3 {
    return new THREE.Vector3(ALTAR.x + Math.cos(a) * r, 0, ALTAR.z + Math.sin(a) * r);
  }

  /** Feet height: Moon ground, or the machine's platform. */
  private floorAt(x: number, z: number): number {
    const r = Math.hypot(x - ALTAR.x, z - ALTAR.z);
    const plat = r < 2.0 ? 0.45 : r < 2.4 ? (0.45 * (2.4 - r)) / 0.4 : 0;
    return Math.max(moonHeight(x, z), this.groundY + plat);
  }

  /** Scripted walk along this.path at `speed`. True when she is at its end. */
  private walkPath(dt: number, speed: number): boolean {
    const p = this.ctx.player;
    let left = speed * dt;
    while (left > 0 && this.seg < this.path.length - 1) {
      const b = this.path[this.seg + 1];
      const dx = b.x - p.x;
      const dz = b.z - p.z;
      const l = Math.hypot(dx, dz);
      if (l <= left) {
        p.x = b.x;
        p.z = b.z;
        left -= l;
        this.seg++;
      } else {
        p.x += (dx / l) * left;
        p.z += (dz / l) * left;
        left = 0;
      }
    }
    p.y = this.floorAt(p.x, p.z);
    const done = this.seg >= this.path.length - 1;
    if (!done) {
      const next = this.path[this.seg + 1];
      this.ctx.walkAnim(speed, next.x, next.z);
    }
    return done;
  }

  /** With all the jewels: she walks round to the door (held), it opens, she steps in, it closes. */
  private enter(): void {
    this.state = 'entering';
    this.phase = 'walk';
    this.t = 0;
    this.ctx.hold(true);
    const p = this.ctx.player;
    const a0 = Math.atan2(p.z - ALTAR.z, p.x - ALTAR.x);
    const r0 = Math.max(3.1, Math.hypot(p.x - ALTAR.x, p.z - ALTAR.z));
    this.path = [p.clone(), this.around(a0, Math.min(r0, 3.3))];
    // round the machine to the door side (−X, angle π), the short way
    let da = Math.PI - a0;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    const steps = Math.ceil(Math.abs(da) / 0.25);
    for (let i = 1; i <= steps; i++) this.path.push(this.around(a0 + (da * i) / steps, 3.3));
    this.path.push(this.around(Math.PI, DOOR_FRONT));
    this.seg = 0;
  }

  /** The door closed behind her: the jewels fly in, the machine lights up, spins and vanishes in a flash. */
  private leave(): void {
    const total = Math.max(this.offer(), this.got());
    this.state = 'leaving';
    this.t = 0;
    const n = Math.min(total, 12);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const from = new THREE.Vector3(ALTAR.x + Math.cos(a) * 5.5, this.groundY + 1.2 + (i % 3) * 0.6, ALTAR.z + Math.sin(a) * 5.5);
      const gem = gemMesh(FIREWORK_COLORS[i % FIREWORK_COLORS.length], 0.7);
      gem.position.copy(from);
      gem.visible = false;
      this.scene.add(gem);
      this.flying.push({ mesh: gem, from, t: 0, delay: 0.3 + i * 0.14 });
    }
    this.leaveTotal = total;
  }
  private leaveTotal = 0;

  update(dt: number): void {
    this.time += dt;
    this.fireworks.update(dt);
    const p = this.ctx.player;
    const d = Math.hypot(p.x - ALTAR.x, p.z - ALTAR.z);

    // blinking antenna bulb (the clue in the sand)
    (this.bulb.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.6 + Math.max(0, Math.sin(this.time * 4)) * 1.4;

    // enough jewels picked up on the Moon (gotJewels): the antenna pops out of the sand
    if (this.state === 'hidden' && this.missing() <= 0 && !this.ctx.isPaused()) this.rise(d);
    // still missing some and she comes to the spot: say how many (once per approach)
    const missing = this.missing();
    if (missing > 0 && !this.toldNear && d < NEAR_TELL && !this.ctx.isPaused()) {
      this.toldNear = true;
      const n = missing === 1 ? 'Falta só uma joia!' : `Faltam ${missing} joias!`;
      this.ctx.say(this.state === 'hidden' ? ['Há qualquer coisa enterrada aqui…', n] : [n]);
    }
    if (d > NEAR_TELL + 12) this.toldNear = false;

    if (this.state === 'rising') {
      this.t += dt;
      const k = Math.min(1, this.t / RISE_S);
      const e = 1 - (1 - k) * (1 - k) * (1 - k); // pops up quickly, then settles
      this.antenna.position.y = ANTENNA_LOW * (1 - e) + Math.sin(k * Math.PI) * 0.25;
      if (k >= 1) {
        this.state = 'buried';
        this.pose();
      }
    }

    // she comes near: the wind blows the mound away; the machine stays exactly where it was, now in sight
    if (this.state === 'buried' && d < REVEAL_DIST && !this.ctx.isPaused()) {
      this.state = 'revealing';
      this.t = 0;
      windSound(REVEAL_S + 1.5);
      this.sand = new WindSand(this.scene, new THREE.Vector3(ALTAR.x, this.groundY, ALTAR.z));
      this.ctx.say(['Que vento! A areia está a voar…']);
    }
    let sandSrc: { r: number; h: number } | null = null;
    if (this.state === 'revealing') {
      this.t += dt;
      const k = Math.min(1, this.t / REVEAL_S);
      // the wind gets going first, then the sand goes fast, then the last of it
      const e = Math.min(1, Math.max(0, (k - 0.1) / 0.85));
      const s = e * e * (3 - 2 * e);
      const h = MOUND_H * (1 - s);
      const r = MOUND_R * (1 + 0.3 * s);
      this.mound.scale.set(r, Math.max(0.01, h), r * (1 - 0.15 * s));
      this.mound.position.x = s * 2.2; // what is left drifts downwind
      sandSrc = { r, h };
      // the obstacle shrinks with it (from the mound to the machine's base)
      this.setBlock(MOUND_BLOCK + (MACHINE_BLOCK - MOUND_BLOCK) * s, h > 0.5 ? 4 : 0.5);
      if (k >= 1) {
        this.state = 'ready';
        this.pose();
        this.ctx.setFlag('moon:revealed', 1);
        this.glow = 1; // a little shine, now it is uncovered
        [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.3, 'triangle', 0.07));
        this.ctx.say(['Uma máquina do tempo! Entra nela!']);
        if (this.touchedEarly && d < ENTER_DIST) this.touch();
      }
    }
    if (this.sand && !this.sand.update(dt, sandSrc)) this.sand = null;
    if (d > 5) this.touchedEarly = false;
    if (this.glow > 0) this.glow = Math.max(0, this.glow - dt * 0.8);
    this.brass.emissiveIntensity = 0.25 + this.glow * 0.9;

    // uncovered, with all the jewels, and she is coming: it wakes up (lights chase fast, rings whirl, a rising hum)…
    const ready = this.state === 'ready' && this.missing() <= 0;
    const going = this.state === 'entering' || this.state === 'leaving';
    const near = (ready && d < AWAKE_DIST) || going;
    this.awake = Math.max(0, Math.min(1, this.awake + (near ? dt / 1.2 : -dt / 2)));
    if (near && !this.hummed) {
      this.hummed = true;
      [196, 247, 294, 392].forEach((f, i) => tone(f, i * 0.18, 0.5, 'sine', 0.05));
      tone(784, 0.8, 0.6, 'triangle', 0.04);
    }
    if ((!ready && !going) || (ready && d > AWAKE_DIST + 6)) this.hummed = false;
    // …and when she reaches it (walking into it or touching it) she goes in through the door
    if (ready && d < ENTER_DIST && !this.ctx.isPaused()) this.enter();

    // clock hands run backwards (it is a time machine); faster when it works
    const fast = this.state === 'leaving' ? 14 : this.state === 'done' ? 3 : 1 + this.awake * 5;
    this.hands[0].rotation.z += dt * 1.2 * fast;
    this.hands[1].rotation.z += dt * 0.1 * fast;
    const idle = this.state === 'ready' || this.state === 'revealing' || this.state === 'entering' || this.state === 'done' ? 0.6 : 0;
    const spin = this.state === 'leaving' ? 3 + this.t * 3 : idle + this.awake * 3;
    this.rings.forEach((r, i) => {
      r.rotation.z += dt * spin * (i % 2 ? -1 : 1);
      r.rotation.x += dt * spin * 0.4;
      const max = this.state === 'leaving' ? 1.6 : 0;
      (r.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.45 + max + this.awake * (0.6 + Math.sin(this.time * 10 + i * 2) * 0.4);
    });
    const period = this.awake > 0.3 ? 2 : 8;
    this.lights.forEach((l, i) => {
      const on = this.state === 'leaving' || this.state === 'done' || Math.floor(this.time * (3 + this.awake * 9) + i) % period === i % period;
      const flicker = this.sputter > 0 ? (Math.random() < 0.5 ? 0 : 1) : 1;
      (l.material as THREE.MeshStandardMaterial).emissiveIntensity = ((on ? 1.4 + this.awake : 0.2) + this.glow * 1.5 + (this.state === 'leaving' ? 1.5 : 0)) * flicker;
    });
    if (this.sputter > 0) this.sputter -= dt;

    if (this.state === 'entering') this.updateEntering(dt);
    if (this.state === 'leaving') this.updateLeaving(dt);
    this.door.rotation.y = this.doorA;
  }

  private updateEntering(dt: number): void {
    this.t += dt;
    const ease = (k: number) => k * k * (3 - 2 * k);
    const door = this.around(Math.PI, 3.5);
    if (this.phase === 'walk') {
      if (this.walkPath(dt, 2.4)) {
        this.phase = 'open';
        this.t = 0;
        this.ctx.walkAnim(0.01, ALTAR.x, ALTAR.z); // stands facing the door (0.01: feet stay on the platform/ground)
        this.ctx.cameraBehind?.(); // the camera looks over her shoulder, straight through the doorway
        // the door unlocks and swings open with a hiss
        tone(220, 0, 0.12, 'square', 0.04);
        [330, 440, 554, 660].forEach((f, i) => tone(f, 0.1 + i * 0.07, 0.2, 'sine', 0.05));
      }
    } else if (this.phase === 'open') {
      this.doorA = DOOR_OPEN * ease(Math.min(1, this.t / 1.0));
      if (this.t > 1.2) {
        this.phase = 'in';
        this.t = 0;
        this.path = [this.ctx.player.clone(), this.around(Math.PI, INSIDE)];
        this.seg = 0;
      }
    } else if (this.phase === 'in') {
      if (this.walkPath(dt, 1.4)) {
        this.phase = 'turn';
        this.t = 0;
      }
    } else if (this.phase === 'turn') {
      // inside: she turns round to look out of the door
      this.ctx.walkAnim(0.01, door.x, door.z);
      if (this.t > 0.7) {
        this.phase = 'close';
        this.t = 0;
        tone(392, 0, 0.15, 'sine', 0.05);
        tone(294, 0.15, 0.2, 'sine', 0.05);
      }
    } else if (this.phase === 'close') {
      this.doorA = DOOR_OPEN * (1 - ease(Math.min(1, this.t / 0.9)));
      if (this.t >= 0.9) {
        this.doorA = 0;
        tone(110, 0, 0.18, 'square', 0.06); // clunk
        tone(1319, 0.1, 0.15, 'triangle', 0.04);
        this.ctx.walkAnim(0);
        this.hooks.setPlayerVisible(false); // she is inside, door shut
        this.ctx.say(['Vamos viajar no tempo!', 'As joias dão energia à máquina do tempo!']);
        [262, 330, 392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.3 + i * 0.15, 0.4, 'sine', 0.06));
        this.leave();
      }
    }
  }

  private updateLeaving(dt: number): void {
    this.t += dt;
    const target = new THREE.Vector3(ALTAR.x, this.groundY + 3.1, ALTAR.z);
    for (const f of this.flying) {
      f.t += dt;
      if (f.t < f.delay) continue;
      if (!f.mesh.visible && !f.mesh.userData.arrived) {
        f.mesh.visible = true;
        tone(880 + Math.random() * 400, 0, 0.08, 'sine', 0.03);
      }
      const k = Math.min(1, (f.t - f.delay) / 1.0);
      f.mesh.position.lerpVectors(f.from, target, k * k);
      f.mesh.position.y += Math.sin(k * Math.PI) * 1.5;
      f.mesh.rotation.y += dt * 6;
      if (k >= 1 && f.mesh.parent) {
        f.mesh.userData.arrived = true;
        f.mesh.removeFromParent();
        this.glow = Math.min(1, this.glow + 0.35);
        tone(1047 + Math.random() * 600, 0, 0.12, 'triangle', 0.05);
      }
    }
    // jewels in: it hums, shakes and spins faster and faster, fireworks
    const SPIN = 2.6;
    if (this.t > SPIN) {
      const k = Math.min(1, (this.t - SPIN) / 3);
      this.machine.position.y = Math.abs(Math.sin(this.t * 30)) * 0.03 * k; // it shakes on the spot (never lifts off)
      this.machine.rotation.y += dt * (2 + k * 14);
      this.glow = Math.max(this.glow, k);
      if (Math.random() < dt * 4) {
        const at = new THREE.Vector3(ALTAR.x + (Math.random() - 0.5) * 10, this.groundY + 6 + Math.random() * 6, ALTAR.z + (Math.random() - 0.5) * 10);
        this.fireworks.burst(at, FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)], 1);
      }
    }
    // flash — it is gone
    if (this.t > SPIN + 3 && this.machine.visible) {
      this.machine.visible = false;
      this.fireworks.burst(new THREE.Vector3(ALTAR.x, this.groundY + 2, ALTAR.z), 0xffffff, 2.2);
      tone(1568, 0, 0.6, 'triangle', 0.08);
    }
    if (this.t > SPIN + 4.5) {
      this.state = 'done';
      this.ctx.setFlag('moon:done', 1); // only now (a reload mid-way finds the machine still ready to enter)
      this.machine.visible = true;
      this.machine.position.y = 0;
      this.machine.rotation.y = 0;
      const out = this.around(Math.PI, DOOR_FRONT);
      this.ctx.player.set(out.x, this.floorAt(out.x, out.z), out.z);
      this.ctx.hold(false);
      this.hooks.setPlayerVisible(true);
      this.hooks.onFinish(this.leaveTotal);
    }
  }

  debug(): Record<string, unknown> {
    return {
      state: this.state,
      phase: this.state === 'entering' ? this.phase : undefined,
      need: MOON_NEED,
      got: this.got(),
      have: this.offer(),
      awake: +this.awake.toFixed(2),
      shown: !!this.machine.parent,
      machineY: +this.machine.position.y.toFixed(2),
      moundH: this.mound.parent ? +this.mound.scale.y.toFixed(2) : 0,
      door: +this.doorA.toFixed(2),
      bulbY: +(this.bulb.getWorldPosition(new THREE.Vector3()).y - this.groundY).toFixed(2),
    };
  }

  dispose(): void {
    this.fireworks.clear();
    this.sand?.dispose();
    for (const f of this.flying) f.mesh.removeFromParent();
  }
}

/** Touch the spaceship = a space-food capsule pops out of a hatch and fills her energy. */
export class LanderFood {
  readonly things: Interactable[] = [];
  private readonly hatch: THREE.Mesh;
  private capsule: { mesh: THREE.Mesh; t: number } | null = null;
  private born = 0;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly ctx: GameCtx,
    private readonly energyFull: () => boolean,
  ) {
    const y0 = moonHeight(LANDER.x, LANDER.z);
    // little orange hatch on the front of the lander, above the ladder
    this.hatch = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.4, 0.06),
      new THREE.MeshStandardMaterial({ color: 0xff922b, emissive: 0xe8590c, emissiveIntensity: 0.3 }),
    );
    this.hatch.position.set(LANDER.x, y0 + 2.75, LANDER.z - 1.42);
    scene.add(this.hatch);
    this.things.push({
      object: this.hatch,
      position: new THREE.Vector3(LANDER.x, 0, LANDER.z),
      // the lander box is ±3.2 m: she touches it from ~3.7 m (≈5 m at its corners)
      radius: 5.2,
      interact: () => this.serve(),
    });
  }

  private serve(): void {
    if (this.born < 3 || this.capsule) return; // not on arrival / Casa teleport, one at a time
    if (this.energyFull()) {
      tone(660, 0, 0.1, 'triangle', 0.04);
      return;
    }
    const mesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.13, 0.3, 4, 10),
      new THREE.MeshStandardMaterial({ color: 0xfff3bf, emissive: 0xffa94d, emissiveIntensity: 0.5 }),
    );
    mesh.position.copy(this.hatch.position);
    this.scene.add(mesh);
    this.capsule = { mesh, t: 0 };
    tone(880, 0, 0.08, 'square', 0.05);
    tone(1175, 0.08, 0.12, 'square', 0.05);
  }

  update(dt: number): void {
    this.born += dt;
    const m = this.hatch.material as THREE.MeshStandardMaterial;
    m.emissiveIntensity = 0.3 + (this.energyFull() ? 0 : Math.max(0, Math.sin(this.born * 3)) * 0.8);
    if (!this.capsule) return;
    const c = this.capsule;
    c.t += dt;
    const k = Math.min(1, c.t / 0.9);
    const to = this.ctx.player.clone().setY(this.ctx.player.y + 1.5);
    c.mesh.position.lerpVectors(this.hatch.position, to, k);
    c.mesh.position.y += Math.sin(k * Math.PI) * 1.2;
    c.mesh.rotation.z += dt * 8;
    if (k >= 1) {
      // eaten
      c.mesh.scale.multiplyScalar(Math.max(0, 1 - dt * 6));
      if (c.t > 1.25) {
        c.mesh.removeFromParent();
        this.capsule = null;
        [523, 587, 523, 784].forEach((f, i) => tone(f, i * 0.1, 0.12, 'triangle', 0.05));
        feel('capsule');
        this.ctx.say(['Cápsula de comida espacial! Energia cheia!']);
      }
    }
  }

  dispose(): void {
    this.hatch.removeFromParent();
    this.capsule?.mesh.removeFromParent();
  }
}

export const COMET_EVERY_S = 5 * 60;
const COMET_FALL_S = 4;
const COMET_HIT_R = 2.5;

/** A comet every 5 minutes of play, aimed close to her: a glowing ring on the ground shows where it will land. */
export class Comets {
  private timer = COMET_EVERY_S;
  private comet: { head: THREE.Group; ring: THREE.Mesh; target: THREE.Vector3; from: THREE.Vector3; t: number } | null = null;
  private readonly scars: { mesh: THREE.Mesh; life: number }[] = [];
  private readonly dust: SandBlow[] = [];
  private readonly fireworks: Fireworks;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly ctx: GameCtx,
    private readonly onHit: () => void,
  ) {
    this.fireworks = new Fireworks(scene);
  }

  /** QA (`?debug`): drop one now. */
  dropNow(): void {
    this.timer = 0;
  }

  update(dt: number, active: boolean): void {
    this.fireworks.update(dt);
    for (let i = this.dust.length - 1; i >= 0; i--) if (!this.dust[i].update(dt, false)) this.dust.splice(i, 1);
    for (let i = this.scars.length - 1; i >= 0; i--) {
      const s = this.scars[i];
      s.life -= dt;
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = Math.min(0.55, s.life / 10);
      if (s.life <= 0) {
        s.mesh.removeFromParent();
        this.scars.splice(i, 1);
      }
    }
    if (this.comet) {
      this.fall(dt);
      return;
    }
    if (!active) return;
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = COMET_EVERY_S;
      this.launch();
    }
  }

  private launch(): void {
    const p = this.ctx.player;
    const a = Math.random() * Math.PI * 2;
    const off = Math.random() * 2;
    const tx = p.x + Math.cos(a) * off;
    const tz = p.z + Math.sin(a) * off;
    const target = new THREE.Vector3(tx, moonHeight(tx, tz), tz);
    const from = target.clone().add(new THREE.Vector3(28, 46, -18));

    const head = new THREE.Group();
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 0), new THREE.MeshBasicMaterial({ color: 0xfff4e6 }));
    head.add(core);
    const glow = new THREE.Mesh(
      new THREE.SphereGeometry(1.4, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xff922b, transparent: true, opacity: 0.45, depthWrite: false }),
    );
    head.add(glow);
    // tail: a long cone pointing back along the path
    const tail = new THREE.Mesh(
      new THREE.ConeGeometry(1.1, 12, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffc078, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }),
    );
    tail.position.y = -6; // cone tip at the head, opening backwards (group is oriented below)
    tail.rotation.x = Math.PI;
    const tailPivot = new THREE.Group();
    tailPivot.add(tail);
    head.add(tailPivot);
    // orient: tail pivot's −Y towards the sky (back along the path)
    const back = from.clone().sub(target).normalize();
    tailPivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), back.clone().negate());
    head.position.copy(from);
    this.scene.add(head);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(COMET_HIT_R - 0.35, COMET_HIT_R, 40),
      new THREE.MeshBasicMaterial({ color: 0xff6b6b, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(tx, target.y + 0.08, tz);
    this.scene.add(ring);
    this.comet = { head, ring, target, from, t: 0 };
    void speak(['Cuidado! Vem aí um cometa! Foge do círculo vermelho!']);
  }

  private fall(dt: number): void {
    const c = this.comet!;
    c.t += dt;
    const k = Math.min(1, c.t / COMET_FALL_S);
    c.head.position.lerpVectors(c.from, c.target, k * k);
    const rm = c.ring.material as THREE.MeshBasicMaterial;
    rm.opacity = 0.35 + Math.abs(Math.sin(c.t * 8)) * 0.5;
    c.ring.scale.setScalar(0.6 + k * 0.4);
    // rising whistle
    if (Math.floor((c.t - dt) * 6) !== Math.floor(c.t * 6)) tone(500 + k * 900, 0, 0.12, 'sine', 0.03);
    if (k < 1) return;

    // impact
    c.head.removeFromParent();
    c.ring.removeFromParent();
    this.comet = null;
    tone(90, 0, 0.6, 'sawtooth', 0.12);
    tone(60, 0.05, 0.8, 'sine', 0.15);
    this.fireworks.burst(c.target.clone().setY(c.target.y + 1), 0xffa94d, 1.4, true);
    this.dust.push(new SandBlow(this.scene, c.target, 260));
    const scar = new THREE.Mesh(
      new THREE.CircleGeometry(1.8, 24),
      new THREE.MeshBasicMaterial({ color: 0x343a40, transparent: true, opacity: 0.55, depthWrite: false }),
    );
    scar.rotation.x = -Math.PI / 2;
    scar.position.set(c.target.x, c.target.y + 0.06, c.target.z);
    this.scene.add(scar);
    this.scars.push({ mesh: scar, life: 30 });
    const p = this.ctx.player;
    if (Math.hypot(p.x - c.target.x, p.z - c.target.z) < COMET_HIT_R && !this.ctx.isPaused()) this.onHit();
  }

  dispose(): void {
    this.fireworks.clear();
    if (this.comet) {
      this.comet.head.removeFromParent();
      this.comet.ring.removeFromParent();
    }
    for (const s of this.scars) s.mesh.removeFromParent();
    for (const d of this.dust) d.points.removeFromParent();
  }
}

/** Little gold stars circling over her head while she lies dizzy. */
export class DizzyStars {
  private readonly group = new THREE.Group();
  private time = 0;

  constructor(scene: THREE.Scene) {
    for (let i = 0; i < 5; i++) {
      const s = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.16, 0),
        new THREE.MeshStandardMaterial({ color: 0xffd43b, emissive: 0xfab005, emissiveIntensity: 0.9 }),
      );
      this.group.add(s);
    }
    this.group.visible = false;
    scene.add(this.group);
  }

  update(dt: number, on: boolean, at: THREE.Vector3): void {
    this.group.visible = on;
    if (!on) return;
    this.time += dt;
    this.group.position.set(at.x, at.y + 0.9, at.z);
    this.group.children.forEach((s, i) => {
      const a = this.time * 2.5 + (i / 5) * Math.PI * 2;
      s.position.set(Math.cos(a) * 0.55, Math.sin(this.time * 3 + i) * 0.08, Math.sin(a) * 0.55);
      s.rotation.y = this.time * 4;
    });
  }

  dispose(): void {
    this.group.removeFromParent();
  }
}

/** Little ring of grey dust that puffs up where she lands each Moon hop and settles slowly (low gravity). */
export class HopDust {
  private readonly puffs: { points: THREE.Points; vel: Float32Array; life: number }[] = [];

  constructor(private readonly scene: THREE.Scene) {}

  puff(at: THREE.Vector3, n = 26): void {
    const pos = new Float32Array(n * 3);
    const vel = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.3;
      const r = 0.15 + Math.random() * 0.2;
      pos[i * 3] = at.x + Math.cos(a) * r;
      pos[i * 3 + 1] = at.y + 0.05;
      pos[i * 3 + 2] = at.z + Math.sin(a) * r;
      const v = 0.9 + Math.random() * 0.9;
      vel[i * 3] = Math.cos(a) * v;
      vel[i * 3 + 1] = 0.5 + Math.random() * 0.8;
      vel[i * 3 + 2] = Math.sin(a) * v;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const points = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ color: 0xc9c2b2, size: 0.16, transparent: true, opacity: 0.85, depthWrite: false }),
    );
    this.scene.add(points);
    this.puffs.push({ points, vel, life: 1.4 });
  }

  update(dt: number): void {
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i];
      p.life -= dt;
      const attr = p.points.geometry.attributes.position as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let j = 0; j < arr.length; j += 3) {
        arr[j] += p.vel[j] * dt;
        arr[j + 1] += p.vel[j + 1] * dt;
        arr[j + 2] += p.vel[j + 2] * dt;
        p.vel[j] *= 1 - dt * 1.5;
        p.vel[j + 2] *= 1 - dt * 1.5;
        p.vel[j + 1] -= 1.0 * dt;
      }
      attr.needsUpdate = true;
      (p.points.material as THREE.PointsMaterial).opacity = Math.max(0, Math.min(0.85, p.life / 1.4));
      if (p.life <= 0) {
        p.points.removeFromParent();
        p.points.geometry.dispose();
        this.puffs.splice(i, 1);
      }
    }
  }

  dispose(): void {
    for (const p of this.puffs) p.points.removeFromParent();
    this.puffs.length = 0;
  }
}
