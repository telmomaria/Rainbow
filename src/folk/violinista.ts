import * as THREE from 'three';
import { audioContext, tone } from '../audio';
import { coinMesh } from '../places';
import { giftable, greetSpot, personClick } from './common';
import { registerFolk } from './folk';
import { Puppet, Sparkles, ball, box, clickSpot, mat } from './kit';
import type { Folk } from './kit';

/**
 * Violinista (Varsóvia only, onlyIn + extra): a street violinist with his case open on the ground in front of him.
 * Waiting, he tunes (a few quiet open strings now and then). One coin (tap the case / him, or Enter beside) =
 * the coin flies into the case, he bows, the narrator says it is Chopin, and he plays the opening of the
 * Nocturne op. 9 n.º 2 (bars 1–4, notes from the 1881 Schirmer edition) with the bow moving and the body swaying.
 * No coins = he shakes his head and points at the case. The music stops if she walks away (> 40 m) or the city changes.
 */

const MAN = { x: 0, z: -1.75 };
const CASE = { x: 0, z: -0.6 };
const PRICE = 1;
const FAR = 40;
const EIGHTH = 0.43; // seconds per eighth note (score: 8 = 132; a bit slower here, it is a street violin)

/**
 * Nocturne op. 9 n.º 2 (Chopin, 1832), right hand, upbeat + bars 1–4 — [MIDI note, length in eighths].
 * From the Mutopia edition (after Schirmer 1881): bf8 | g'4.~ g8 f g f4. ef4 bf8 | g'4 c,8 c'4 g8 bf4. af4 g8 |
 * f4. g4 d8 ef4. c | bf8 d' c bf16 af g af c, d ef4. — the last E♭ is held longer (ritardando).
 */
const NOCTURNE: [number, number][] = [
  [70, 1],
  // bar 1
  [79, 4], [77, 1], [79, 1], [77, 3], [75, 2], [70, 1],
  // bar 2
  [79, 2], [72, 1], [84, 2], [79, 1], [82, 3], [80, 2], [79, 1],
  // bar 3
  [77, 3], [79, 2], [74, 1], [75, 3], [72, 3],
  // bar 4
  [70, 1], [86, 1], [84, 1], [82, 0.5], [80, 0.5], [79, 0.5], [80, 0.5], [72, 0.5], [74, 0.5], [75, 6],
];
const SONG = (() => {
  let t = 0;
  return NOCTURNE.map(([m, len], i) => {
    // a little rubato: the upbeat and the last notes breathe
    const k = i === 0 ? 1.15 : i >= NOCTURNE.length - 3 ? 1.25 : 1;
    const n = { f: 440 * 2 ** ((m - 69) / 12), at: t, dur: len * EIGHTH * k };
    t += n.dur;
    return n;
  });
})();
const SONG_LEN = SONG[SONG.length - 1].at + SONG[SONG.length - 1].dur;

/** A bowed-string voice: two slightly detuned saws, delayed vibrato, soft attack, low-pass. */
function violinNote(ac: AudioContext, out: AudioNode, f: number, start: number, dur: number, gain: number): void {
  const t0 = ac.currentTime + Math.max(0, start);
  const end = t0 + dur;
  const g = ac.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.07);
  g.gain.linearRampToValueAtTime(gain * 0.8, Math.max(t0 + 0.08, end - 0.05));
  g.gain.linearRampToValueAtTime(0, end + 0.12);
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = Math.min(5200, f * 5);
  lp.Q.value = 0.9;
  const body = ac.createBiquadFilter(); // a wooden resonance
  body.type = 'peaking';
  body.frequency.value = 2800;
  body.Q.value = 1.2;
  body.gain.value = 4;
  g.connect(lp).connect(body).connect(out);
  const lfo = ac.createOscillator();
  lfo.frequency.value = 5.6;
  const depth = ac.createGain();
  depth.gain.setValueAtTime(0, t0);
  depth.gain.linearRampToValueAtTime(f * 0.006, t0 + Math.min(0.35, dur * 0.6));
  lfo.connect(depth);
  for (const det of [1, 1.004]) {
    const o = ac.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f * det;
    depth.connect(o.frequency);
    o.connect(g);
    o.start(t0);
    o.stop(end + 0.15);
  }
  lfo.start(t0);
  lfo.stop(end + 0.15);
}

/** Point an arm (pivot in `body`) at a body-local point: rotation x (forward) + z (sideways). */
function aimArm(arm: THREE.Group, target: THREE.Vector3): void {
  const d = target.clone().sub(arm.position).normalize();
  arm.rotation.set(Math.atan2(-d.z, -d.y), 0, Math.asin(THREE.MathUtils.clamp(d.x, -1, 1)));
}

function buildViolin(): { group: THREE.Group; contact: THREE.Vector3 } {
  // long axis along local -Z (tail at z = 0, scroll at z ≈ -0.6), top facing +Y
  const v = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0xb3541e, roughness: 0.35, metalness: 0.1 });
  const dark = mat(0x1a1a1a);
  const lower = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), wood);
  lower.scale.set(0.105, 0.032, 0.1);
  lower.position.z = -0.1;
  v.add(lower);
  const upper = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), wood);
  upper.scale.set(0.088, 0.03, 0.085);
  upper.position.z = -0.26;
  v.add(upper);
  box(v, wood, 0.12, 0.05, 0.1, 0, 0, -0.18); // the waist
  box(v, mat(0x7a3a12), 0.035, 0.03, 0.26, 0, 0.012, -0.45); // neck
  box(v, dark, 0.045, 0.012, 0.36, 0, 0.042, -0.36); // fingerboard
  const scroll = ball(v, mat(0x7a3a12), 0.03, 0, 0.02, -0.6);
  scroll.scale.set(0.03, 0.036, 0.04);
  for (const s of [-1, 1]) box(v, dark, 0.05, 0.012, 0.012, s * 0.02, 0.02, -0.565); // pegs
  box(v, mat(0xf1e3c6), 0.08, 0.035, 0.012, 0, 0.045, -0.12); // bridge
  box(v, dark, 0.05, 0.012, 0.1, 0, 0.04, -0.04); // tailpiece
  ball(v, dark, 0.045, -0.04, 0.035, -0.02).scale.set(0.045, 0.018, 0.045); // chin rest
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.003, 0.52), mat(0xe9ecef));
    s.position.set(-0.018 + i * 0.012, 0.06, -0.3);
    v.add(s);
  }
  return { group: v, contact: new THREE.Vector3(0, 0.06, -0.15) };
}

function buildBow(): THREE.Group {
  // along local +Y from the frog (y = 0) to the tip (y = 0.72)
  const b = new THREE.Group();
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.009, 0.72, 5), mat(0x5c2d0e));
  stick.position.y = 0.36;
  b.add(stick);
  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.68, 0.003), mat(0xf8f4e3));
  hair.position.set(0, 0.36, 0.025);
  b.add(hair);
  box(b, mat(0x111111), 0.025, 0.05, 0.035, 0, 0.02, 0.012); // frog
  return b;
}

type State = 'wait' | 'tune' | 'paid' | 'play' | 'thanks';

registerFolk({
  id: 'violinista',
  ref: 'M01',
  group: 'profissao',
  onlyIn: ['Varsóvia'],
  extra: true,
  hw: 2.0,
  depth: 2.8,
  where: 'street',
  build(ctx) {
    const g = ctx.root;
    // --- the violinist: dark suit, white shirt collar, red bow tie
    const man = new Puppet(ctx, { shirt: 0x2b2d42, pants: 0x1b1b24, skin: 0xf1c7a5, hair: 0x4a3426 }, MAN.x, MAN.z);
    const f: Folk = man.folk;
    box(f.body, mat(0xffffff), 0.22, 0.2, 0.05, 0, 1.6, -0.3); // shirt front
    box(f.body, mat(0xc92a2a), 0.16, 0.06, 0.04, 0, 1.68, -0.33); // bow tie
    const { group: violin, contact } = buildViolin();
    violin.position.set(-0.12, 1.68, -0.24);
    violin.rotation.set(0.08, 0.5, -0.45, 'YXZ');
    violin.scale.setScalar(1.35); // a little bigger than life, so it reads from afar
    f.body.add(violin);
    violin.updateMatrix();
    const strings = contact.clone().applyMatrix4(violin.matrix); // body-local point where the bow meets the strings
    const neckHold = new THREE.Vector3(0, 0.02, -0.47).applyMatrix4(violin.matrix); // left hand on the neck
    const bow = buildBow();
    f.body.add(bow);

    // --- the open case on the ground: lid up behind, red velvet inside, coins land in it
    const caseG = new THREE.Group();
    caseG.position.set(CASE.x, 0, CASE.z);
    g.add(caseG);
    const black = mat(0x212529);
    box(caseG, black, 0.86, 0.1, 0.32, 0, 0.05, 0);
    box(caseG, mat(0x9b1c31), 0.78, 0.02, 0.25, 0, 0.1, 0);
    const lid = new THREE.Group();
    lid.position.set(0, 0.1, -0.16);
    lid.rotation.x = -1.25; // opened back towards him
    caseG.add(lid);
    box(lid, black, 0.86, 0.04, 0.32, 0, 0, 0.16);
    box(lid, mat(0x9b1c31), 0.78, 0.01, 0.25, 0, 0.025, 0.16);
    const caseCoins: THREE.Object3D[] = [];
    for (let i = 0; i < 10; i++) {
      const c = coinMesh();
      c.scale.setScalar(0.55);
      c.rotation.set(0, ctx.rng() * 3, 0);
      c.position.set(-0.3 + ctx.rng() * 0.6, 0.115 + i * 0.004, -0.08 + ctx.rng() * 0.16);
      c.visible = i < 2; // a couple from earlier listeners
      caseG.add(c);
      caseCoins.push(c);
    }
    let inCase = 2;
    ctx.block(CASE.x - 0.45, CASE.x + 0.45, CASE.z - 0.2, CASE.z + 0.18, 0.3);

    // --- music: a master gain per performance (so stopping is clean) that follows her distance
    let master: GainNode | null = null;
    const vol = (): number => {
      const d = ctx.herDist(MAN.x, MAN.z);
      return d < 8 ? 1 : Math.max(0.15, 1 - (d - 8) / 34);
    };
    const openMaster = (): GainNode | null => {
      const ac = audioContext();
      if (!ac) return null;
      if (!master) {
        master = ac.createGain();
        master.gain.value = vol();
        master.connect(ac.destination);
      }
      return master;
    };
    const closeMaster = (): void => {
      const ac = audioContext();
      const m = master;
      master = null;
      if (!m || !ac) return;
      m.gain.setTargetAtTime(0, ac.currentTime, 0.08);
      setTimeout(() => m.disconnect(), 800);
    };

    const sparks = new Sparkles(ctx.scene);
    let state: State = 'wait';
    let t = 0;
    let time = 0;
    let nextTune = 3 + ctx.rng() * 3;
    let songT = 0;
    let songI = 0;
    let plays = 0;
    let pointT = 0; // pointing at the case (no coins)
    let stroke = 0; // bow position 0..1 (0 = frog on the strings, 1 = tip)
    let strokeFrom = 0;
    let strokeTo = 0;
    let strokeLen = 1;
    let strokeT = 0;
    let stopped = '';
    const go = (s: State): void => {
      state = s;
      t = 0;
    };
    const newStroke = (len: number): void => {
      strokeFrom = stroke;
      strokeTo = stroke > 0.5 ? 0.12 : 0.88; // down-bow / up-bow
      strokeLen = Math.max(0.12, len);
      strokeT = 0;
    };

    const pay = (): boolean => {
      if (!ctx.free()) return false;
      if (state === 'paid' || state === 'play') return true; // already playing for her
      if (ctx.game.coins() < PRICE) {
        man.shake(1.3);
        pointT = 1.6;
        if (ctx.ready('nocoin', 6)) ctx.say(['Precisas de uma moeda.']);
        return true;
      }
      ctx.game.addCoins(-PRICE);
      const p = ctx.game.player;
      ctx.fly.send(coinMesh(), new THREE.Vector3(p.x, 1.2, p.z), ctx.at(CASE.x, CASE.z, 0.15), 0.6, 0, () => {
        if (inCase < caseCoins.length) caseCoins[inCase++].visible = true;
        tone(1760, 0, 0.08, 'triangle', 0.06);
        tone(2637, 0.05, 0.12, 'triangle', 0.05);
        sparks.burst(ctx.at(CASE.x, CASE.z, 0.3), 6, [0xffe14d, 0xffffff]);
      });
      man.lookAt(new THREE.Vector3(p.x, 0, p.z));
      go('paid');
      return true;
    };

    const startSong = (): void => {
      songT = -0.2;
      songI = 0;
      stopped = '';
      plays++;
      man.lookAt(null);
      go('play');
    };
    const stopSong = (why: string): void => {
      closeMaster();
      stopped = why;
      go('wait');
      nextTune = 6;
    };

    // hello when she walks up; a moment later he looks ahead again
    let lookBack = 0;
    const greet = greetSpot(ctx, man, MAN.x, CASE.z + 1.2, 'Gostas de violino?', 3.4);
    const hello = greet.interact.bind(greet);
    greet.interact = (c) => {
      hello(c);
      lookBack = 2.6;
    };

    const tmp = new THREE.Vector3();
    const hand = new THREE.Vector3();
    const Y = new THREE.Vector3(0, 1, 0);

    return {
      things: [
        greet,
        personClick(ctx, man, MAN.x, CASE.z + 1.0, pay, 2.4, 6),
        clickSpot(ctx, caseG, CASE.x, CASE.z + 0.9, 2.0, pay, 6),
      ],
      people: [giftable(man, MAN.x, MAN.z, ctx)],
      update(dt) {
        time += dt;
        const paused = ctx.game.isPaused();
        if (!paused) t += dt;
        if (lookBack > 0 && (lookBack -= dt) <= 0 && state !== 'paid') man.lookAt(null);
        man.update(dt);
        sparks.update(dt);
        if (pointT > 0) pointT -= dt;

        let sway = 0;
        let playing = false;
        if (state === 'wait') {
          if (t >= nextTune && ctx.herDist(MAN.x, MAN.z) < 22 && !paused) go('tune');
        } else if (state === 'tune') {
          // three open strings, quietly: A, A, E
          playing = true;
          const ac = audioContext();
          const marks = [0, 0.7, 1.4];
          const freqs = [440, 440, 659.3];
          for (let i = 0; i < marks.length; i++) {
            if (t - dt < marks[i] && t >= marks[i]) {
              newStroke(0.6);
              const m = openMaster();
              if (ac && m) violinNote(ac, m, freqs[i], 0, 0.55, 0.035);
            }
          }
          if (t >= 2.2) {
            closeMaster();
            go('wait');
            nextTune = 7 + ctx.rng() * 6;
          }
        } else if (state === 'paid') {
          if (t > 0.7 && t - dt <= 0.7) {
            man.bow(1.4);
            ctx.say(['Esta música é de Chopin, um compositor da Polónia!']);
          }
          if (t >= 4.2) startSong();
        } else if (state === 'play') {
          playing = true;
          if (ctx.herDist(MAN.x, MAN.z) > FAR) stopSong('far');
          else if (!paused) {
            songT += dt;
            const ac = audioContext();
            const m = openMaster();
            if (m && ac) m.gain.setTargetAtTime(vol(), ac.currentTime, 0.3);
            while (songI < SONG.length && SONG[songI].at <= songT + 0.08) {
              const n = SONG[songI++];
              if (ac && m) violinNote(ac, m, n.f, n.at - songT, n.dur, 0.06);
              newStroke(n.dur);
            }
            sway = Math.sin(songT * 1.5);
            if (songT >= SONG_LEN + 0.6) {
              closeMaster();
              go('thanks');
              man.bow(1.6);
              sparks.burst(man.world().setY(2.4), 10, [0xffffff, 0xffe14d, 0x74c0fc]);
            }
          }
        } else if (state === 'thanks') {
          if (t >= 1.8) {
            go('wait');
            nextTune = 8;
          }
        }

        // --- pose (after the puppet: our arms win)
        if (playing) {
          strokeT += paused ? 0 : dt;
          const k = Math.min(1, strokeT / strokeLen);
          stroke = strokeFrom + (strokeTo - strokeFrom) * (1 - (1 - k) * (1 - k));
        } else stroke += (0.25 - stroke) * Math.min(1, dt * 3);
        f.body.rotation.z = sway * 0.07;
        f.body.rotation.y = sway * 0.06;
        f.head.rotation.z = 0.32 + sway * 0.04; // cheek on the chin rest
        aimArm(f.armL, neckHold);
        if (pointT > 0) {
          // pointing at the case with the bow hand
          f.armR.rotation.set(0.75, 0, -0.1);
        } else if (!playing && state !== 'play') {
          // bow resting: hand a little lower, bow tip up towards the strings
          const target = strings.clone().add(new THREE.Vector3(0.45, -0.38, 0.1));
          aimArm(f.armR, target);
        } else {
          // the hand slides along the bow line through the strings
          const across = new THREE.Vector3(0.62, -0.2, 0.12).normalize();
          const target = strings.clone().addScaledVector(across, 0.08 + stroke * 0.5);
          aimArm(f.armR, target);
        }
        // the bow: frog in the hand, the stick through the contact point on the strings
        f.armR.updateMatrix();
        hand.set(0, -0.64, 0).applyMatrix4(f.armR.matrix);
        bow.position.copy(hand);
        tmp.copy(strings).sub(hand);
        if (tmp.lengthSq() < 0.01) tmp.set(-1, 0.3, 0);
        bow.quaternion.setFromUnitVectors(Y, tmp.normalize());
      },
      dispose() {
        closeMaster();
        sparks.clear();
      },
      debug: () => ({ state, plays, note: songI, of: SONG.length, songT: +songT.toFixed(1), inCase, stopped, music: !!master }),
    };
  },
});
