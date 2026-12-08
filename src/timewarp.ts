import * as THREE from 'three';
import { audioContext, speak, stopSpeaking, tone } from './audio';
import { Character } from './character';
import { buildDinoValley, type DinoValley } from './season2-preview';

/**
 * DEV-ONLY preview of the jump to the Season 2 (button "🌀 Ver transição (dev)" on the end screen, localhost + dev
 * only; lazily imported so it never ships in the published game). Full-screen overlay with its own renderer:
 *   0 – WARP s      rainbow vortex around her: tunnel spins and rushes at the camera, sparkles, soft lightning,
 *                   she twirls with open arms, the camera shakes like in a tornado — everything accelerates
 *   WARP + 0.8 s    white-out: the light at the end of the tunnel fills the screen (whoosh + bright chord)
 *   + 3 s           all white (the chord echoes away into silence); the valley is built meanwhile
 *   then            fade from white into the Season 2 level 1 sample: the dinosaur valley (she can walk: arrows / click)
 * "✖ Fechar (dev)" (or Esc) removes everything and resolves.
 */

const WARP = 7.8; // vortex duration (s)
const TO_WHITE = 0.8; // white-out at the peak of the vortex
const HOLD_WHITE = 3.0; // stays white
const FADE_IN = 1.5; // white → valley
const INTRO = 6.5; // slow look around in the valley before the follow camera
const H0 = 0.45; // arrival heading: facing the lake (brachiosaurus) and the triceratops meadow

const TUNNEL_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const TUNNEL_FS = `
  uniform float uScroll; uniform float uSpin; uniform float uBright; uniform float uFlash;
  varying vec2 vUv;
  vec3 hue(float h){ return clamp(abs(mod(h*6.0 + vec3(0.0,4.0,2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
  void main(){
    float a = vUv.x;
    float l = vUv.y;                       // 0 = behind the camera, 1 = far end of the tunnel
    float twist = a + l * 2.5 + uSpin;     // spiral
    vec3 col = hue(fract(twist + (l * 10.0 + uScroll) * 0.12));
    col = mix(vec3(1.0), col, 0.85);       // pastel-bright, never dark or scary
    float s = sin((twist * 6.0 + l * 24.0 + uScroll * 1.3) * 6.2831853) * 0.5 + 0.5;
    col = mix(col, vec3(1.0), smoothstep(0.82, 1.0, s) * 0.7);            // white swirl streaks
    float ring = sin((l * 40.0 + uScroll * 2.0) * 6.2831853) * 0.5 + 0.5;
    col += smoothstep(0.9, 1.0, ring) * 0.22;                              // rings rushing at the camera
    col = mix(col, vec3(1.0, 0.97, 0.92), smoothstep(0.18, 0.75, l));      // light at the end of the tunnel
    col *= mix(0.55, 1.0, smoothstep(0.0, 0.08, l));
    col = col * uBright + uFlash * vec3(0.75, 0.85, 1.0);
    gl_FragColor = vec4(col, 1.0);
  }`;

function dotTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.25, 'rgba(255,255,255,.8)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(cv);
}

function disposeScene(scene: THREE.Object3D): void {
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const mt of mats) {
      for (const v of Object.values(mt)) if (v instanceof THREE.Texture) v.dispose();
      mt.dispose();
    }
  });
}

const css = `
  .timewarp { position: fixed; inset: 0; z-index: 9999; background: #000; touch-action: none; }
  .timewarp canvas { display: block; width: 100%; height: 100%; }
  .timewarp .tw-veil { position: absolute; inset: 0; pointer-events: none; }
  .timewarp .tw-close {
    position: absolute; top: 12px; right: 12px; z-index: 3; border: 0; border-radius: 999px; padding: 8px 16px;
    background: rgba(255,255,255,.85); color: #5b21b6; font: 800 16px/1 system-ui, sans-serif; cursor: pointer;
  }
`;

export function playTimewarp(characterId: string): Promise<void> {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);
  const box = document.createElement('div');
  box.className = 'timewarp';
  const canvas = document.createElement('canvas');
  const flashVeil = document.createElement('div');
  flashVeil.className = 'tw-veil';
  flashVeil.style.background = '#e8f0ff';
  flashVeil.style.opacity = '0';
  const blackVeil = document.createElement('div');
  blackVeil.className = 'tw-veil';
  blackVeil.style.background = '#000';
  blackVeil.style.opacity = '1';
  const whiteVeil = document.createElement('div');
  whiteVeil.className = 'tw-veil';
  whiteVeil.style.background = '#fff';
  whiteVeil.style.opacity = '0';
  const close = document.createElement('button');
  close.className = 'tw-close';
  close.textContent = '✖ Fechar (dev)';
  box.append(canvas, flashVeil, blackVeil, whiteVeil, close);
  document.body.appendChild(box);
  stopSpeaking();

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 900);
  const resize = () => {
    const w = box.clientWidth || window.innerWidth;
    const h = box.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener('resize', resize);

  // ---------- the vortex ----------
  const warp = new THREE.Scene();
  warp.background = new THREE.Color(0x1a0b2e);
  const tunnelMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: TUNNEL_VS,
    fragmentShader: TUNNEL_FS,
    uniforms: { uScroll: { value: 0 }, uSpin: { value: 0 }, uBright: { value: 1 }, uFlash: { value: 0 } },
  });
  const tunnelGeo = new THREE.CylinderGeometry(7, 7, 170, 64, 60, true);
  tunnelGeo.rotateX(-Math.PI / 2); // uv.y = 1 at the far end (−Z)
  tunnelGeo.translate(0, 0, -75);
  warp.add(new THREE.Mesh(tunnelGeo, tunnelMat));

  const dot = dotTexture();
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: dot, color: 0xffffff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }),
  );
  glow.position.set(0, 0, -60);
  glow.scale.setScalar(40);
  warp.add(glow);

  // sparkles rushing past
  const N = 900;
  const sp = new Float32Array(N * 3);
  const spCol = new Float32Array(N * 3);
  const spAng = new Float32Array(N);
  const spRad = new Float32Array(N);
  const c = new THREE.Color();
  for (let i = 0; i < N; i++) {
    spAng[i] = Math.random() * Math.PI * 2;
    spRad[i] = 1.6 + Math.random() * 5;
    sp[i * 3 + 2] = 8 - Math.random() * 130;
    if (Math.random() < 0.4) c.setRGB(1, 1, 1);
    else c.setHSL(Math.random(), 1, 0.75);
    spCol.set([c.r, c.g, c.b], i * 3);
  }
  const spGeo = new THREE.BufferGeometry();
  spGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  spGeo.setAttribute('color', new THREE.BufferAttribute(spCol, 3));
  const sparkles = new THREE.Points(
    spGeo,
    new THREE.PointsMaterial({
      size: 0.22,
      map: dot,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  warp.add(sparkles);

  warp.add(new THREE.HemisphereLight(0xffffff, 0xb59cff, 1.6));
  const lightA = new THREE.PointLight(0xff5fa8, 30, 12);
  const lightB = new THREE.PointLight(0x3bc8ff, 30, 12);
  warp.add(lightA, lightB);

  const twirl = new THREE.Group(); // her middle: tilts / wobbles
  warp.add(twirl);
  const girl = new Character(characterId);
  girl.root.position.y = -1.15;
  twirl.add(girl.root);
  const arms = girl.arms;

  // lightning bolts (short-lived): white core in an electric-blue glow, a branch or two
  const bolts: { g: THREE.Group; life: number }[] = [];
  const boltCore = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const boltGlow = new THREE.MeshBasicMaterial({ color: 0x4f7dff, transparent: true, opacity: 0.8, depthWrite: false });
  const boltHaze = new THREE.MeshBasicMaterial({ color: 0xb79bff, transparent: true, opacity: 0.3, depthWrite: false });
  const jagged = (from: THREE.Vector3, to: THREE.Vector3, n: number, j: number): THREE.CurvePath<THREE.Vector3> => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= n; i++) {
      const p = from.clone().lerp(to, i / n);
      if (i > 0 && i < n) p.add(new THREE.Vector3((Math.random() - 0.5) * j, (Math.random() - 0.5) * j, (Math.random() - 0.5) * j));
      pts.push(p);
    }
    const path = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 0; i < pts.length - 1; i++) path.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
    return path;
  };
  const addBolt = (g: THREE.Group, path: THREE.CurvePath<THREE.Vector3>, w: number): void => {
    const haze = new THREE.Mesh(new THREE.TubeGeometry(path, 40, w * 7, 6), boltHaze);
    const glowM = new THREE.Mesh(new THREE.TubeGeometry(path, 40, w * 3, 6), boltGlow);
    const core = new THREE.Mesh(new THREE.TubeGeometry(path, 40, w, 5), boltCore);
    haze.renderOrder = 1;
    glowM.renderOrder = 2;
    core.renderOrder = 3;
    g.add(haze, glowM, core);
  };
  const strike = (): void => {
    // across the tunnel, in front of the far light, from one wall towards the other
    const a = Math.random() * Math.PI * 2;
    const z0 = -5 - Math.random() * 9;
    const from = new THREE.Vector3(Math.cos(a) * 6.8, Math.sin(a) * 6.8, z0);
    const a2 = a + Math.PI * (0.6 + Math.random() * 0.5);
    const to = new THREE.Vector3(Math.cos(a2) * 6.8, Math.sin(a2) * 6.8, z0 - 1 - Math.random() * 3);
    const g = new THREE.Group();
    const main = jagged(from, to, 12, 1.1);
    addBolt(g, main, 0.08);
    for (let b = 0; b < 2; b++) {
      const s = main.getPoint(0.25 + Math.random() * 0.5);
      const e = s.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, -Math.random() * 2));
      addBolt(g, jagged(s, e, 5, 0.7), 0.035);
    }
    warp.add(g);
    bolts.push({ g, life: 0.38 });
    flash = Math.max(flash, 0.35);
    crackle();
  };
  let flash = 0;

  // ---------- sound (WebAudio): growing wind + rising tone ----------
  const ac = audioContext();
  const sources: AudioScheduledSourceNode[] = [];
  let master: GainNode | null = null;
  let peak: GainNode | null = null;
  const peakSources: AudioScheduledSourceNode[] = [];
  let noiseBuf: AudioBuffer | null = null;
  if (ac) {
    const t0 = ac.currentTime;
    master = ac.createGain();
    master.gain.value = 0.9;
    master.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const wind = ac.createBufferSource();
    wind.buffer = noiseBuf;
    wind.loop = true;
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.9;
    bp.frequency.setValueAtTime(260, t0);
    bp.frequency.exponentialRampToValueAtTime(1700, t0 + WARP);
    const wg = ac.createGain();
    wg.gain.setValueAtTime(0.02, t0);
    wg.gain.linearRampToValueAtTime(0.12, t0 + WARP * 0.5);
    wg.gain.exponentialRampToValueAtTime(0.42, t0 + WARP);
    wind.connect(bp).connect(wg).connect(master);
    const rumble = ac.createBufferSource();
    rumble.buffer = noiseBuf;
    rumble.loop = true;
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 220;
    const rg = ac.createGain();
    rg.gain.setValueAtTime(0.06, t0);
    rg.gain.linearRampToValueAtTime(0.3, t0 + WARP);
    rumble.connect(lp).connect(rg).connect(master);
    sources.push(wind, rumble);
    for (const det of [0, 7]) {
      const o = ac.createOscillator();
      o.type = 'triangle';
      o.detune.value = det;
      o.frequency.setValueAtTime(130, t0);
      o.frequency.exponentialRampToValueAtTime(700, t0 + WARP);
      const og = ac.createGain();
      og.gain.setValueAtTime(0.0001, t0);
      og.gain.exponentialRampToValueAtTime(0.05, t0 + 1.5);
      og.gain.linearRampToValueAtTime(0.09, t0 + WARP);
      o.connect(og).connect(master);
      sources.push(o);
    }
    for (const s of sources) s.start(t0);
    master.gain.setValueAtTime(0.9, t0 + WARP);
    master.gain.linearRampToValueAtTime(0, t0 + WARP + TO_WHITE); // the storm stops as it turns white
    for (const s of sources) s.stop(t0 + WARP + TO_WHITE + 0.05);

    // the culmination: a whoosh into the light + a bright chord that echoes away while the screen is white
    const tw = t0 + WARP;
    peak = ac.createGain();
    peak.gain.value = 1;
    peak.connect(ac.destination);
    const whoosh = ac.createBufferSource();
    whoosh.buffer = noiseBuf;
    whoosh.loop = true;
    const wf = ac.createBiquadFilter();
    wf.type = 'bandpass';
    wf.Q.value = 1.4;
    wf.frequency.setValueAtTime(600, tw - 0.3);
    wf.frequency.exponentialRampToValueAtTime(5200, tw + 0.45);
    wf.frequency.exponentialRampToValueAtTime(700, tw + 2.2);
    const whg = ac.createGain();
    whg.gain.setValueAtTime(0.0001, tw - 0.3);
    whg.gain.exponentialRampToValueAtTime(0.5, tw + 0.35);
    whg.gain.exponentialRampToValueAtTime(0.0001, tw + 2.4);
    whoosh.connect(wf).connect(whg).connect(peak);
    whoosh.start(tw - 0.3);
    whoosh.stop(tw + 2.5);
    peakSources.push(whoosh);
    // C major, high and shimmering, with a slow echo (two softer repeats) fading out during the white
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568];
    for (const [delay, vol] of [[0, 1], [0.55, 0.35], [1.15, 0.14]] as const) {
      for (const f of notes) {
        for (const det of [-6, 6]) {
          const o = ac.createOscillator();
          o.type = 'sine';
          o.frequency.value = f;
          o.detune.value = det;
          const g = ac.createGain();
          const ts = tw + 0.15 + delay;
          g.gain.setValueAtTime(0.0001, ts);
          g.gain.exponentialRampToValueAtTime(0.028 * vol, ts + 0.12);
          g.gain.exponentialRampToValueAtTime(0.0001, ts + 2.6);
          o.connect(g).connect(peak);
          o.start(ts);
          o.stop(ts + 2.7);
          peakSources.push(o);
        }
      }
    }
  }
  function crackle(): void {
    if (!ac || !master || !noiseBuf) return;
    const t = ac.currentTime;
    const s = ac.createBufferSource();
    s.buffer = noiseBuf;
    const hp = ac.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1800;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    s.connect(hp).connect(g).connect(master);
    s.start(t, Math.random());
    s.stop(t + 0.3);
  }

  // ---------- the valley (built while the screen is white) ----------
  let valley: DinoValley | null = null;
  let valleyGirl: Character | null = null;
  const keys = { up: false, down: false, left: false, right: false };
  let target: THREE.Vector3 | null = null;
  let camYaw = 0; // extra camera turn from dragging
  let introDone = false;
  let valleyStart = 0;
  let nextChirp = 0;

  const onKey = (e: KeyboardEvent) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    const down = e.type === 'keydown';
    if (down && e.key === 'Escape') return finish();
    const k = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.key] as keyof typeof keys | undefined;
    if (k) {
      keys[k] = down;
      if (down) {
        target = null;
        introDone = true;
      }
    }
  };
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('keyup', onKey, true);

  let drag: { x: number; moved: boolean } | null = null;
  const ray = new THREE.Raycaster();
  const onDown = (e: PointerEvent) => {
    drag = { x: e.clientX, moved: false };
    canvas.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 6) drag.moved = true;
    if (drag.moved) {
      camYaw -= dx * 0.008;
      drag.x = e.clientX;
      introDone = true;
    }
  };
  const onUp = (e: PointerEvent) => {
    const wasDrag = drag?.moved;
    drag = null;
    if (wasDrag || !valley) return;
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    const hit = ray.intersectObject(valley.ground)[0];
    if (hit) {
      target = hit.point.clone();
      introDone = true;
    }
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);

  // ---------- main loop ----------
  let raf = 0;
  let last = performance.now();
  const start = last;
  let scroll = 0;
  let spin = 0;
  let twirlAngle = 0;
  let nextBolt = 1.6;
  let nextChime = 0.4;
  let phase: 'warp' | 'white' | 'valley' = 'warp';
  const camPos = new THREE.Vector3();
  const look = new THREE.Vector3();

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = (now - start) / 1000;

    if (phase === 'warp') {
      blackVeil.style.opacity = String(Math.max(0, 1 - t / 0.5));
      const w = Math.min(1, Math.max(0, (t - WARP) / TO_WHITE));
      whiteVeil.style.opacity = String(w * w * (3 - 2 * w)); // white-out at the peak
      const u = Math.min(1, t / WARP);
      const k = u * u * (1.2 - 0.2 * u); // acceleration curve (slow start, steep end)
      scroll += dt * (0.5 + 7 * k);
      spin += dt * (0.08 + 0.9 * k);
      tunnelMat.uniforms.uScroll.value = scroll;
      tunnelMat.uniforms.uSpin.value = spin;
      tunnelMat.uniforms.uBright.value = 1 + 0.35 * k + 1.5 * w;
      // sparkles
      const pv = 10 + 110 * k;
      const rot = spin * 2 * Math.PI;
      for (let i = 0; i < N; i++) {
        let z = sp[i * 3 + 2] + pv * dt;
        if (z > 8) z -= 130;
        const a = spAng[i] + rot * 0.6;
        sp[i * 3] = Math.cos(a) * spRad[i];
        sp[i * 3 + 1] = Math.sin(a) * spRad[i];
        sp[i * 3 + 2] = z;
      }
      spGeo.attributes.position.needsUpdate = true;
      (sparkles.material as THREE.PointsMaterial).size = 0.2 + 0.25 * k;
      // she twirls, arms open, swaying like a leaf in the wind
      twirlAngle += dt * (1.2 + 11 * k);
      girl.root.rotation.y = twirlAngle;
      twirl.rotation.z = Math.sin(t * 2.1) * (0.12 + 0.22 * k);
      twirl.rotation.x = Math.cos(t * 1.6) * (0.08 + 0.15 * k);
      twirl.position.y = Math.sin(t * 2.6) * 0.12;
      const open = Math.min(1, t / 1.2) * 1.25;
      if (arms[0]) arms[0].rotation.z = -open + Math.sin(t * 5) * 0.12;
      if (arms[1]) arms[1].rotation.z = open - Math.sin(t * 5) * 0.12;
      // rainbow lights circling her
      lightA.position.set(Math.cos(t * 2) * 3, Math.sin(t * 2) * 3, 1.5);
      lightB.position.set(-Math.cos(t * 2) * 3, -Math.sin(t * 2) * 3, 1.5);
      lightA.color.setHSL((t * 0.3) % 1, 1, 0.6);
      lightB.color.setHSL((t * 0.3 + 0.5) % 1, 1, 0.6);
      // lightning (more often as it speeds up) + chimes
      if (t > nextBolt && t < WARP - 0.2) {
        strike();
        nextBolt = t + 1.5 - 1.0 * k + Math.random() * 0.6;
      }
      if (t > nextChime && t < WARP - 0.4) {
        tone(1400 + Math.random() * 1600, 0, 0.25, 'triangle', 0.025);
        nextChime = t + 0.5 - 0.3 * k + Math.random() * 0.3;
      }
      for (let i = bolts.length - 1; i >= 0; i--) {
        const b = bolts[i];
        b.life -= dt;
        b.g.visible = b.life > 0 && Math.sin(b.life * 60) > -0.5; // flicker
        if (b.life <= 0) {
          warp.remove(b.g);
          b.g.children.forEach((m) => (m as THREE.Mesh).geometry.dispose());
          bolts.splice(i, 1);
        }
      }
      flash = Math.max(0, flash - dt * 2.2);
      flashVeil.style.opacity = String(flash * 0.6);
      tunnelMat.uniforms.uFlash.value = flash + w;
      // tornado shake (smooth, moderate: ≤ ~0.28 m) + FOV opening
      const amp = 0.02 + 0.26 * k;
      const f = 4 + 6 * k;
      camera.position.set(
        (Math.sin(t * f * 1.1) * 0.6 + Math.sin(t * f * 2.3 + 1) * 0.4) * amp,
        (Math.sin(t * f * 1.3 + 2) * 0.6 + Math.sin(t * f * 2.1) * 0.4) * amp,
        4.6,
      );
      camera.fov = 60 + 22 * k;
      camera.updateProjectionMatrix();
      camera.lookAt(0, 0, -2);
      camera.rotation.z += Math.sin(t * 1.4) * (0.05 + 0.12 * k);
      renderer.render(warp, camera);
      if (t > WARP + TO_WHITE) {
        phase = 'white';
        whiteVeil.style.opacity = '1';
        flashVeil.style.opacity = '0';
        disposeScene(warp); // her vortex model too
        renderer.setClearColor(0xffffff, 1);
        renderer.clear();
        // build the valley while it is white
        valley = buildDinoValley();
        valleyGirl = new Character(characterId);
        valleyGirl.position.set(0, 0, 9);
        valleyGirl.heading = H0;
        valley.scene.add(valleyGirl.root);
      }
      return;
    }

    if (phase === 'white') {
      if (t > WARP + TO_WHITE + HOLD_WHITE) {
        phase = 'valley';
        valleyStart = t;
        camera.fov = 55;
        camera.updateProjectionMatrix();
        setTimeout(() => {
          if (alive) void speak(['Estamos no tempo dos dinossauros!']);
        }, 900);
      } else return;
    }

    // ---------- valley ----------
    const v = valley!;
    const me = valleyGirl!;
    const vt = t - valleyStart;
    const fi = Math.min(1, vt / FADE_IN);
    whiteVeil.style.opacity = String(1 - fi * fi * (3 - 2 * fi));
    v.update(dt, vt);
    let speed = 0;
    if (!introDone && vt > INTRO) introDone = true;
    if (!introDone) {
      // she looks around
      me.heading = H0 + Math.sin(vt * 0.9) * 0.8 * Math.max(0, 1 - vt / INTRO); // she looks around, then at the dinosaurs
    } else {
      if (keys.left) me.heading += 2.4 * dt;
      if (keys.right) me.heading -= 2.4 * dt;
      const dir = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
      if (dir !== 0) {
        speed = dir > 0 ? 5 : 3;
        me.position.x += -Math.sin(me.heading) * speed * dir * dt;
        me.position.z += -Math.cos(me.heading) * speed * dir * dt;
      } else if (target) {
        const dx = target.x - me.position.x;
        const dz = target.z - me.position.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.3) target = null;
        else {
          const want = Math.atan2(-dx, -dz);
          let diff = want - me.heading;
          diff = Math.atan2(Math.sin(diff), Math.cos(diff));
          me.heading += Math.sign(diff) * Math.min(Math.abs(diff), 8 * dt);
          speed = 5;
          const st = Math.min(d, speed * dt);
          me.position.x += (dx / d) * st;
          me.position.z += (dz / d) * st;
        }
      }
      v.clamp(me.position, 0.5);
    }
    me.position.y = 0;
    me.update(dt, speed);
    if (vt > nextChirp) {
      const f = 2200 + Math.random() * 900;
      tone(f, 0, 0.07, 'sine', 0.025);
      tone(f * 1.15, 0.09, 0.09, 'sine', 0.02);
      nextChirp = vt + 1.8 + Math.random() * 2.5;
    }
    const p = me.position;
    if (!introDone) {
      // slow orbit round her, looking at her and the valley
      const u = Math.min(1, vt / INTRO);
      const a = H0 + Math.PI * (1 + u * u * (3 - 2 * u)); // from in front of her (her face) round to behind her
      const dist = 7.5 - Math.min(1, vt / 3) * 1.5;
      camPos.set(p.x + Math.sin(a) * dist, 2.6 + Math.max(0, 2 - vt) * 1.2, p.z + Math.cos(a) * dist);
      camera.position.copy(camPos);
      look.set(p.x, 1.4, p.z);
      camYaw = Math.atan2(Math.sin(a - me.heading), Math.cos(a - me.heading));
    } else {
      const yaw = me.heading + camYaw;
      camPos.set(p.x + Math.sin(yaw) * 7.5, p.y + 3.6, p.z + Math.cos(yaw) * 7.5);
      camera.position.lerp(camPos, Math.min(1, dt * 4));
      look.set(p.x, 1.5, p.z);
      if (!drag) camYaw *= Math.max(0, 1 - dt * 0.8); // drifts back behind her
    }
    camera.lookAt(look);
    renderer.render(v.scene, camera);
  };
  raf = requestAnimationFrame(frame);

  let alive = true;
  let resolveFn: () => void = () => {};
  function finish(): void {
    if (!alive) return;
    alive = false;
    cancelAnimationFrame(raf);
    stopSpeaking();
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('keyup', onKey, true);
    window.removeEventListener('resize', resize);
    for (const s of sources) {
      try {
        s.stop();
      } catch {
        /* already stopped */
      }
    }
    for (const s of peakSources) {
      try {
        s.stop();
      } catch {
        /* already stopped */
      }
    }
    master?.disconnect();
    peak?.disconnect();
    if (phase === 'warp') disposeScene(warp);
    if (valley) disposeScene(valley.scene);
    boltCore.dispose();
    boltGlow.dispose();
    boltHaze.dispose();
    dot.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    box.remove();
    style.remove();
    resolveFn();
  }
  close.addEventListener('click', finish);
  return new Promise((resolve) => {
    resolveFn = resolve;
  });
}
