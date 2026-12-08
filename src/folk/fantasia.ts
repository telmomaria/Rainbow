import * as THREE from 'three';
import { feel } from '../bus';
import { speak, tone } from '../audio';
import { CITY_FACT, giftable, greetSpot, personClick } from './common';
import { registerFolk } from './folk';
import {
  PERSON_CLEAR,
  Puppet,
  Seq,
  Sparkles,
  ball,
  box,
  cape,
  clickSpot,
  crown,
  cyl,
  mat,
  pointedHat,
  touchSpot,
  wings,
} from './kit';
import type { Interactable } from '../world';

/** I02 — Fada: wand touch opens flowers with sparkles. */
registerFolk({
  id: 'fada',
  ref: 'I02',
  group: 'fantasia',
  hw: 2.4,
  depth: 4,
  where: 'green',
  build(ctx) {
    const g = ctx.root;
    box(g, mat(0xf8f0ff), 2.2, 0.08, 2.2, 0, 0.04, -2);
    const flowers: { stem: THREE.Group; open: number }[] = [];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const stem = new THREE.Group();
      stem.position.set(Math.cos(a) * 1.1, 0, -2 + Math.sin(a) * 1.1);
      g.add(stem);
      cyl(stem, mat(0x2f9e44), 0.03, 0.55, 0, 0.28, 0);
      const head = new THREE.Group();
      head.position.y = 0.55;
      head.scale.setScalar(0.15);
      stem.add(head);
      for (let p = 0; p < 5; p++) {
        const petal = ball(head, mat([0xff6fb5, 0xffd43b, 0x74c0fc, 0xda77f2, 0xffffff][p % 5]), 0.12, Math.cos((p / 5) * Math.PI * 2) * 0.12, 0, Math.sin((p / 5) * Math.PI * 2) * 0.12);
        petal.scale.y = 0.4;
      }
      flowers.push({ stem, open: 0 });
    }
    const fairy = new Puppet(ctx, { shirt: 0xffa8e8, pants: 0xb197fc, hair: 0xffe066, dress: true, longHair: true }, 0, -1.2);
    fairy.group.scale.setScalar(0.85);
    const w = wings(fairy.folk.body, 0xe7f5ff);
    const wand = cyl(fairy.folk.armR, mat(0xffd43b), 0.02, 0.55, 0, -0.9, 0);
    wand.rotation.x = 0.4;
    ball(fairy.folk.armR, mat(0xffffff), 0.08, 0, -1.15, 0);
    const sparks = new Sparkles(ctx.scene);
    let flutter = 0;
    const bloom = (): void => {
      fairy.lookAt(new THREE.Vector3(ctx.game.player.x, 0, ctx.game.player.z));
      fairy.work('reach', 1.2);
      [1175, 1480, 1760, 2093].forEach((f, i) => tone(f, i * 0.07, 0.18, 'sine', 0.05));
      ctx.say(['Olha as flores a abrir!']);
      for (const f of flowers) f.open = 1;
      sparks.burst(ctx.at(0, -2, 0.8), 16);
      feel('play');
      if (ctx.ready('bloom')) ctx.pay(1, ctx.at(0, -1.2, 1));
    };
    return {
      things: [greetSpot(ctx, fairy, 0, -1.2, 'Sou a fada do jardim!'), personClick(ctx, fairy, 0, -1.2, bloom)],
      people: [giftable(fairy, 0, -1.2, ctx)],
      update(dt) {
        flutter += dt;
        fairy.update(dt);
        sparks.update(dt);
        w.forEach((wing, i) => {
          wing.rotation.y = (i ? 1 : -1) * (0.4 + Math.sin(flutter * 8) * 0.25);
        });
        for (const f of flowers) {
          f.open = Math.max(0, f.open - dt * 0.15);
          const s = 0.15 + f.open * 0.85;
          f.stem.children[1]?.scale.setScalar(s);
        }
        if (ctx.herDist(0, -1.2) > 8) fairy.lookAt(null);
      },
      dispose: () => sparks.clear(),
      debug: () => ({ flowers: flowers.length }),
    };
  },
});

/** I03 — Rei: she bows; he tells a city curiosity. */
registerFolk({
  id: 'rei',
  ref: 'I03',
  // the king lives only in Londres (Telmo, 2026-11-21): elsewhere the next character in the rotation takes his place
  onlyIn: ['Londres'],
  group: 'fantasia',
  hw: 2.6,
  depth: 4.2,
  where: 'street',
  build(ctx) {
    const g = ctx.root;
    box(g, mat(0xc92a2a), 2.8, 0.12, 1.6, 0, 0.06, -2.2);
    box(g, mat(0xffd43b), 1.4, 0.5, 1.0, 0, 0.35, -2.4); // throne seat
    box(g, mat(0xffd43b), 1.4, 1.2, 0.2, 0, 1.1, -2.85); // back
    ctx.block(-1.4, 1.4, -3.2, -1.6, 1.5);
    const king = new Puppet(ctx, { shirt: 0x364fc7, pants: 0x212529, hair: 0xf8f9fa }, 0, -2.0);
    crown(king.folk.head);
    cape(king.folk.body, 0xc92a2a, 1.15);
    const seq = new Seq();
    let bowing = false;
    const meet = (): void => {
      if (bowing || seq.busy) return;
      bowing = true;
      ctx.game.hold(true);
      const fact = CITY_FACT[ctx.city] ?? 'Cada cidade tem uma história bonita!';
      king.lookAt(new THREE.Vector3(ctx.game.player.x, 0, ctx.game.player.z));
      king.wave(1.2);
      ctx.say([ctx.greeting(), fact]);
      // she bows
      ctx.player.airborne = true;
      ctx.player.root.rotation.order = 'YXZ';
      seq.after(0.05, () => {
        ctx.player.root.rotation.x = 0.45;
      });
      seq.after(1.2, () => {
        ctx.player.root.rotation.x = 0;
        ctx.player.airborne = false;
        king.bow(1.4);
      });
      seq.after(2.4, () => {
        ctx.game.hold(false);
        bowing = false;
        if (ctx.ready('fact')) ctx.pay(1, ctx.at(0, -2, 1.2));
      });
    };
    return {
      things: [touchSpot(ctx, king.group, 0, -1.5, 3.4, meet, undefined, PERSON_CLEAR)],
      people: [giftable(king, 0, -2.0, ctx)],
      update(dt) {
        king.update(dt);
        seq.update(dt);
      },
      dispose() {
        if (bowing) {
          ctx.player.root.rotation.x = 0;
          ctx.player.airborne = false;
          ctx.game.hold(false);
        }
      },
      debug: () => ({ city: ctx.city, bowing }),
    };
  },
});

/** I04 — Heróis originais: REMOVIDO (2026-11-15, pedido do Telmo).
 *  Visual confuso (capa/capacete) misturava-se com «roupa nova»; voo curto + keepClear
 *  impediam aproximar; silhueta ao longe era incompreensível. Não repor. */

/** I05 — Astronauta (planeta em pedestal): REMOVIDO (2026-11-16, pedido do Telmo).
 *  Esferas azul/laranja em pedestais brancos sobre base cinzenta — sem identidade clara,
 *  «ridículo». Não repor. (Vega, personagem jogável, mantém-se em characters.ts.) */

/** I06 — Feiticeiro: three cups, find the ball (G04 = 3 coins). */
registerFolk({
  id: 'feiticeiro',
  ref: 'I06',
  group: 'fantasia',
  hw: 2.6,
  depth: 4,
  where: 'street',
  build(ctx) {
    const g = ctx.root;
    box(g, mat(0x5c3d2e), 2.4, 0.9, 1.0, 0, 0.45, -2.0); // table
    ctx.block(-1.2, 1.2, -2.5, -1.5, 1.0);
    const wiz = new Puppet(ctx, { shirt: 0x5f3dc4, pants: 0x343a40, hair: 0xf8f9fa }, 0, -2.8);
    pointedHat(wiz.folk.head, 0x5f3dc4, 0.7, true);
    const cups = [-0.7, 0, 0.7].map((x, i) => {
      const c = cyl(g, mat(0xe8590c), 0.28, 0.42, x, 1.12, -1.85);
      return { mesh: c, x, i, up: 0 };
    });
    const ballM = ball(g, mat(0xffd43b), 0.12, 0, 0.95, -1.85);
    ballM.visible = false;
    let phase: 'idle' | 'shuffle' | 'pick' | 'reveal' = 'idle';
    let hide = 1;
    let shuffleT = 0;
    let shuffleStep = 0;
    let order = [0, 1, 2];
    const seq = new Seq();
    const sparks = new Sparkles(ctx.scene);
    const start = (): boolean => {
      if (phase !== 'idle' || !ctx.free()) return false;
      phase = 'shuffle';
      shuffleT = 0;
      shuffleStep = 0;
      hide = Math.floor(ctx.rng() * 3);
      order = [0, 1, 2];
      wiz.work('stir', 2);
      ctx.say(['Olha bem onde fica a bolinha!']);
      ballM.visible = true;
      ballM.position.set(cups[hide].x, 0.95, -1.85);
      return true;
    };
    const pick = (i: number): boolean => {
      if (phase !== 'pick') return false;
      phase = 'reveal';
      const real = order[hide];
      cups.forEach((c) => {
        c.up = 1;
      });
      ballM.visible = true;
      ballM.position.set(cups[real].x, 0.95, -1.85);
      const ok = i === real;
      if (ok) {
        wiz.hop(1.4);
        ctx.say(['Acertaste!']);
        sparks.burst(ctx.at(cups[i].x, -1.85, 1.2), 12);
        if (ctx.ready('cups')) ctx.pay(3, ctx.at(cups[i].x, -1.85, 1.2));
        feel('play');
      } else {
        wiz.shake(1.2);
        ctx.say(['Quase! Tenta outra vez mais tarde.']);
      }
      seq.after(2.2, () => {
        cups.forEach((c) => {
          c.up = 0;
        });
        ballM.visible = false;
        phase = 'idle';
      });
      return true;
    };
    return {
      things: [
        greetSpot(ctx, wiz, 0, -2.8, 'Queres ver um truque?'),
        clickSpot(ctx, g, 0, -1.6, 2.5, start, 5),
        ...cups.map((c) => clickSpot(ctx, c.mesh, c.x, -1.85, 1.2, () => pick(c.i), 6)),
      ],
      people: [giftable(wiz, 0, -2.8, ctx)],
      update(dt) {
        wiz.update(dt);
        seq.update(dt);
        sparks.update(dt);
        if (phase === 'shuffle') {
          shuffleT += dt;
          if (shuffleStep === 0 && shuffleT > 0.8) {
            ballM.visible = false;
            shuffleStep = 1;
            shuffleT = 0;
          } else if (shuffleStep >= 1 && shuffleStep <= 5) {
            if (shuffleT > 0.35) {
              shuffleT = 0;
              // swap two cups in the order
              const a = Math.floor(ctx.rng() * 3);
              let b = Math.floor(ctx.rng() * 3);
              if (b === a) b = (a + 1) % 3;
              const tmp = order[a];
              order[a] = order[b];
              order[b] = tmp;
              const xa = cups[a].x;
              cups[a].x = cups[b].x;
              cups[b].x = xa;
              cups[a].mesh.position.x = cups[a].x;
              cups[b].mesh.position.x = cups[b].x;
              shuffleStep++;
            }
          } else if (shuffleStep > 5) {
            phase = 'pick';
            ctx.say(['Onde está a bolinha?']);
          }
        }
        for (const c of cups) {
          c.mesh.position.y = 1.12 + c.up * 0.35;
        }
      },
      dispose: () => sparks.clear(),
      debug: () => ({ phase, hide, order: [...order] }),
    };
  },
});

/**
 * I07 — Aviador: paper plane. SHE throws it: tapping the plane or the pilot (or Enter beside him) = he hands it
 * to her, she swings her arm back and throws; it climbs over the pavement, glides down in a big spiral with a
 * white trail and lands beside the stage. She runs to it (contact picks it up: it rides in her hand) and brings it
 * back to him = he catches it, cheers and gives a coin (once every 90 s) — and she can throw it again at once.
 * (Until 2026-11-19 a tap on a tiny plane did a 1.8 s hop and nothing else — "não acontece nada". Until
 * 2026-11-21 only walking into his hand threw it — he threw it, not she — and the edge-triggered contact, the
 * greeting spot catching taps on him first and the plane's spot sitting inside his body made "Queres lançar
 * outra vez?" do nothing.)
 */
registerFolk({
  id: 'aviador',
  ref: 'I07',
  group: 'fantasia',
  hw: 2.5,
  depth: 4,
  where: 'street',
  build(ctx) {
    const g = ctx.root;
    box(g, mat(0x74c0fc), 1.6, 0.08, 1.2, 0, 0.04, -2);
    const pilot = new Puppet(ctx, { shirt: 0x2b8a3e, pants: 0x343a40, hair: 0x5c3d2e, cap: 0x2b8a3e }, 0, -1.8);
    const plane = paperPlane();
    plane.rotation.order = 'YXZ'; // heading first, then the nose pitch (in her hand, on the ground)
    const HAND = new THREE.Vector3(0.45, 1.25, -1.3); // stage-local, in front of his right hand
    const homePlane = (): void => {
      g.add(plane);
      plane.position.copy(HAND);
      plane.rotation.set(0, 0, 0); // nose (+Z) to the front
    };
    homePlane();
    const trail = new PlaneTrail(ctx.scene);

    // Where it lands: on the pavement beside the stage (left or right, whichever is free), else right in front.
    const isClear = (lx: number, lz: number): boolean => {
      const w = ctx.at(lx, lz);
      return !ctx.obstacles.some((o) => w.x > o.minX - 0.6 && w.x < o.maxX + 0.6 && w.z > o.minZ - 0.6 && w.z < o.maxZ + 0.6);
    };
    const R = 1.7; // spiral radius
    const sides: { s: number; c: THREE.Vector2 }[] = [];
    for (const s of [1, -1]) {
      const lx = [4.2, 3.6].find((x) => isClear(s * x, 0.6));
      if (lx !== undefined) sides.push({ s, c: new THREE.Vector2(s * lx, 0.4 + R) });
    }
    if (!sides.length) sides.push({ s: 1, c: new THREE.Vector2(0.6, 1.2 + R) }); // lands in front of the stage
    let side = sides[0];

    // hand = his · aim = passing to her + her throw (AIM_ALL s) · fly · land = on the ground · carry = she brings it back
    let mode: 'hand' | 'aim' | 'fly' | 'land' | 'carry' = 'hand';
    let t = 0;
    let clock = 0;
    let lastThrow = -99;
    let landedFor = 0;
    const landAt = new THREE.Vector3(); // world
    // The plane Interactable's position. In his hand: a spot in FRONT of the stage (his hand is inside his body's
    // keep-clear ring, she could never reach it); on the ground: where it lies.
    const HAND_SPOT = { x: 0.4, z: 0.5 };
    const pickPos = ctx.at(HAND_SPOT.x, HAND_SPOT.z);
    const from = HAND.clone(); // stage-local start of the flight (her hand at the release)
    const AIM_GIVE = 0.45; // his hand → hers
    const AIM_BACK = 0.85; // her arm swings back over her head
    const AIM_ALL = 1.05; // …and forward: release
    let arm: THREE.Object3D | null = null;
    let armX0 = 0;
    const armTip = new THREE.Vector3();
    const FLY_UP = 1.0;
    const FLY_ALL = 4.8;
    const TURNS = 1.5; // starts on the road side of the centre, ends on the stage side (on the pavement)
    const tmp = new THREE.Vector3();
    const tmp2 = new THREE.Vector3();
    /** Stage-local point of the flight at time `tt` (0…FLY_ALL). */
    const pathAt = (tt: number, out: THREE.Vector3): THREE.Vector3 => {
      const c = side.c;
      const topX = c.x;
      const topZ = c.y + R;
      if (tt < FLY_UP) {
        // quadratic bezier: her hand → up over the front → spiral entry
        const k = tt / FLY_UP;
        const a = 1 - k;
        const mx = (from.x + topX) / 2;
        const mz = Math.max(1.5, (from.z + topZ) / 2);
        out.set(
          a * a * from.x + 2 * a * k * mx + k * k * topX,
          a * a * from.y + 2 * a * k * 4.8 + k * k * 4.2,
          a * a * from.z + 2 * a * k * mz + k * k * topZ,
        );
        return out;
      }
      const k = Math.min(1, (tt - FLY_UP) / (FLY_ALL - FLY_UP));
      const ang = Math.PI / 2 + side.s * k * TURNS * Math.PI * 2;
      const r = R * (1 - k * 0.15);
      out.set(c.x + Math.cos(ang) * r, 0.06 + 4.14 * (1 - k) * (1 - k * 0.35), c.y + Math.sin(ang) * r);
      return out;
    };

    /** Her throwing arm (the one on her right, +X): Character keeps the model private, so read it defensively. */
    const findArm = (): THREE.Object3D | null => {
      const model = (ctx.player as unknown as { model?: { arms?: THREE.Object3D[] } }).model;
      const arms = model?.arms ?? [];
      if (!arms.length) return null;
      const a = arms.reduce((b, c) => (c.position.x > b.position.x ? c : b));
      // the hand = lowest point of the arm, in the shoulder pivot's frame
      const bb = new THREE.Box3();
      a.updateMatrixWorld(true);
      const inv = a.matrixWorld.clone().invert();
      const m = new THREE.Matrix4();
      a.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        bb.union(mesh.geometry.boundingBox!.clone().applyMatrix4(m.multiplyMatrices(inv, mesh.matrixWorld)));
      });
      if (bb.isEmpty()) armTip.set(0, -0.45, 0);
      else armTip.set((bb.min.x + bb.max.x) / 2, bb.min.y + 0.04, (bb.min.z + bb.max.z) / 2);
      return a;
    };
    /** World point of her hand right now (characters without arms — the unicorn — hold it in front of the chest). */
    const herHand = (out: THREE.Vector3, k: number): THREE.Vector3 => {
      if (arm) return arm.localToWorld(out.copy(armTip));
      // no arm: the plane itself goes back a little and then forward
      return ctx.player.root.localToWorld(out.set(0.25, 1.15 + k * 0.25, -0.35 + k * 0.3));
    };
    const restArm = (): void => {
      if (arm) arm.rotation.x = armX0;
      arm = null;
    };

    const throwPlane = (): boolean => {
      if (mode !== 'hand' || !ctx.free() || clock - lastThrow < 1.2) return false;
      side = sides[Math.floor(ctx.rng() * sides.length)] ?? sides[0];
      mode = 'aim';
      t = 0;
      lastThrow = clock;
      // she turns towards where it will fly (the top of the spiral)
      const p = ctx.game.player;
      const top = ctx.at(side.c.x, side.c.y + R);
      ctx.player.heading = Math.atan2(-(top.x - p.x), -(top.z - p.z));
      arm = findArm();
      armX0 = arm?.rotation.x ?? 0;
      pilot.lookAt(new THREE.Vector3(p.x, 0, p.z));
      pilot.work('reach', AIM_GIVE + 0.2);
      ctx.scene.attach(plane);
      tone(587, 0, 0.1, 'triangle', 0.04);
      ctx.say(['Toma! Lança-o!']);
      return true;
    };
    /** Her arm comes forward: the plane leaves her hand. */
    const release = (): void => {
      mode = 'fly';
      t = 0;
      herHand(tmp, 1);
      from.copy(ctx.root.worldToLocal(tmp.clone()));
      const end = pathAt(FLY_ALL, tmp);
      landAt.copy(ctx.at(end.x, end.z, 0.06));
      pickPos.set(landAt.x, 0, landAt.z);
      trail.reset();
      tone(660, 0, 0.12, 'triangle', 0.05);
      tone(990, 0.08, 0.22, 'sine', 0.04);
      ctx.say(['Lá vai ele!']);
    };
    let armBack = 0; // after the release her arm eases back down (seconds left)
    const pickUp = (): void => {
      if (mode !== 'land' || !ctx.free()) return;
      mode = 'carry';
      tone(784, 0, 0.1, 'triangle', 0.05);
      tone(1175, 0.08, 0.14, 'triangle', 0.05);
      ctx.say(['Apanhaste-o! Traz-mo!']);
      pilot.wave(1.2);
    };
    const backHome = (): void => {
      if (mode === 'aim') restArm();
      mode = 'hand';
      homePlane();
      pickPos.copy(ctx.at(HAND_SPOT.x, HAND_SPOT.z));
    };
    const giveBack = (): void => {
      backHome();
      lastThrow = clock; // a short breather before the next throw
      pilot.lookAt(new THREE.Vector3(ctx.game.player.x, 0, ctx.game.player.z));
      pilot.cheer(1.6);
      feel('play');
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.16, 'triangle', 0.05));
      if (ctx.ready('plane', 90)) {
        ctx.pay(1, ctx.at(0, -1.2, 1.4));
        ctx.say(['Obrigado! Queres lançar outra vez?']);
      } else ctx.say(['Obrigado! Outra vez?']);
    };

    const planeThing: Interactable = {
      object: plane,
      position: pickPos,
      get radius() {
        return mode === 'hand' ? 2.2 : 1.3;
      },
      // in his hand, tapping it from where she stands hands it to her at once (further away: she walks up first);
      // on the ground she has to go and get it
      get reach() {
        return mode === 'hand' ? 4 : undefined;
      },
      requiresClick: true, // tap / Enter (not edge-triggered: tapping again always works)
      // in his hand = he gives it to her and she throws it; on the ground = she picks it up (contact does it too)
      interact: () => (mode === 'hand' ? throwPlane() : mode === 'land' ? (pickUp(), true) : false),
    };
    return {
      // the click spots come BEFORE the greeting: a tap on him is matched to the first thing that owns his body
      things: [
        personClick(ctx, pilot, 0, -1.8, () => (mode === 'carry' ? (giveBack(), true) : throwPlane()), 3.3, 3.3), // > the 2.8 m hand-back ring and no tap-from-afar: she walks up, so Enter right after "Outra vez?" works
        planeThing,
        greetSpot(ctx, pilot, 0, -1.8, 'Queres lançar o meu avião de papel? Toca nele!'),
      ],
      people: [giftable(pilot, 0, -1.8, ctx)],
      update(dt) {
        pilot.update(dt);
        trail.update(dt);
        if (ctx.game.isPaused()) return;
        clock += dt;
        const p = ctx.game.player;
        if (armBack > 0 && arm) {
          armBack = Math.max(0, armBack - dt);
          arm.rotation.x = armX0 + (arm.rotation.x - armX0) * Math.max(0, 1 - dt * 10);
          if (armBack === 0) restArm();
        }
        if (mode === 'aim') {
          if (!ctx.free() || ctx.game.isDriving()) {
            backHome(); // got on something / a question popped up: he keeps it
            return;
          }
          t += dt;
          const h = ctx.player.heading;
          if (t < AIM_GIVE) {
            // he holds it out, she reaches for it: it slides from his hand to hers
            const k = t / AIM_GIVE;
            if (arm) arm.rotation.x = armX0 + 1.1 * k;
            herHand(tmp2, 0);
            plane.position.copy(ctx.at(HAND.x, HAND.z, HAND.y)).lerp(tmp2, k * k * (3 - 2 * k));
          } else if (t < AIM_BACK) {
            // arm swings up and back over her head
            const k = (t - AIM_GIVE) / (AIM_BACK - AIM_GIVE);
            if (arm) arm.rotation.x = armX0 + 1.1 + (Math.PI + 0.45 - 1.1) * k * k * (3 - 2 * k);
            plane.position.copy(herHand(tmp2, -k));
          } else {
            // …and forward, fast
            const k = Math.min(1, (t - AIM_BACK) / (AIM_ALL - AIM_BACK));
            if (arm) arm.rotation.x = armX0 + Math.PI + 0.45 - (Math.PI + 0.45 - 1.4) * k;
            plane.position.copy(herHand(tmp2, k));
          }
          plane.rotation.set(t > AIM_GIVE ? -0.35 : 0, h + Math.PI, 0); // nose to where she looks, a bit up
          if (t >= AIM_ALL) {
            release();
            armBack = 0.4;
            ctx.player.heading = h;
          }
          return;
        }
        if (mode === 'fly') {
          t += dt;
          const now = pathAt(Math.min(t, FLY_ALL), tmp);
          const w = ctx.at(now.x, now.z, now.y);
          plane.position.copy(w);
          const ahead = pathAt(Math.min(t + 0.08, FLY_ALL), tmp2);
          const wa = ctx.at(ahead.x, ahead.z, ahead.y);
          if (wa.distanceToSquared(w) > 1e-6) plane.lookAt(wa);
          if (t > FLY_UP) plane.rotateZ(side.s * 0.5 * (1 - Math.min(1, (t - FLY_UP) / (FLY_ALL - FLY_UP)))); // banks into the turn
          trail.push(w);
          pilot.lookAt(w);
          if (Math.floor(t * 3) !== Math.floor((t - dt) * 3)) tone(320 + Math.random() * 120, 0, 0.14, 'sine', 0.015); // soft swish
          if (t >= FLY_ALL) {
            mode = 'land';
            landedFor = 0;
            plane.position.copy(landAt);
            plane.rotation.set(0.06, plane.rotation.y, 0);
            pilot.cheer(1.4);
            tone(440, 0, 0.08, 'triangle', 0.04);
            ctx.say(['Uau, que voo! Vai buscá-lo!']);
          }
        } else if (mode === 'land') {
          landedFor += dt;
          if (Math.hypot(p.x - landAt.x, p.z - landAt.z) < 1.2) pickUp();
          else if (landedFor > 90) backHome(); // forgotten: it is his again
        } else if (mode === 'carry') {
          // rides in her right hand, nose forward
          const h = ctx.game.heading();
          plane.position.set(p.x + Math.cos(h) * 0.5, 1.15 + Math.sin(clock * 6) * 0.03, p.z - Math.sin(h) * 0.5);
          plane.rotation.set(0, h + Math.PI, 0);
          const d = ctx.herDist(0, -1.8);
          if (d < 2.8 && ctx.free()) giveBack();
          else if (d > 45 || ctx.game.isDriving()) backHome(); // went away with it: he has another one
        } else {
          plane.rotation.set(0, Math.sin(clock * 2) * 0.2, 0);
          plane.position.y = HAND.y + Math.sin(clock * 2.6) * 0.03;
        }
      },
      dispose: () => {
        if (arm) arm.rotation.x = armX0; // disposed mid-throw: her arm back down
        plane.removeFromParent();
        trail.clear();
      },
      debug: () => {
        const w = plane.getWorldPosition(new THREE.Vector3());
        return { mode, land: [+landAt.x.toFixed(1), +landAt.z.toFixed(1)], plane: [+w.x.toFixed(1), +w.y.toFixed(1), +w.z.toFixed(1)] };
      },
    };
  },
});

/** A folded paper plane, ~0.9 m long so it is easy to see. Nose = +Z (Object3D.lookAt points it where it flies). */
function paperPlane(): THREE.Group {
  const g = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 0.8 });
  const pink = new THREE.MeshStandardMaterial({ color: 0xff8fab, side: THREE.DoubleSide, roughness: 0.8 });
  const tri = (m: THREE.Material, pts: number[]): void => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, m);
    mesh.castShadow = true;
    g.add(mesh);
  };
  const nose = [0, 0.02, 0.48];
  tri(white, [...nose, -0.38, 0.09, -0.4, 0, 0, -0.4]); // left wing
  tri(white, [...nose, 0, 0, -0.4, 0.38, 0.09, -0.4]); // right wing
  tri(pink, [...nose, 0, 0, -0.4, 0, -0.15, -0.32]); // keel
  return g;
}

/** White puffs left behind the flying plane, growing and fading out. */
class PlaneTrail {
  private dots: { m: THREE.Mesh; life: number }[] = [];
  private static geo = new THREE.SphereGeometry(0.07, 6, 4);
  private last = new THREE.Vector3(1e9, 0, 0);
  constructor(private readonly scene: THREE.Object3D) {}
  push(at: THREE.Vector3): void {
    if (at.distanceTo(this.last) < 0.2) return;
    this.last.copy(at);
    const m = new THREE.Mesh(PlaneTrail.geo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }));
    m.position.copy(at);
    this.scene.add(m);
    this.dots.push({ m, life: 1.8 });
  }
  update(dt: number): void {
    for (let i = this.dots.length - 1; i >= 0; i--) {
      const d = this.dots[i];
      d.life -= dt;
      (d.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, Math.min(0.9, d.life * 0.55));
      d.m.scale.setScalar(1 + (1.8 - d.life) * 0.9);
      if (d.life <= 0) {
        d.m.removeFromParent();
        (d.m.material as THREE.Material).dispose();
        this.dots.splice(i, 1);
      }
    }
  }
  reset(): void {
    this.last.set(1e9, 0, 0);
  }
  clear(): void {
    for (const d of this.dots) d.m.removeFromParent();
    this.dots = [];
  }
}

/** I08 — Guardião das Estrelas: REMOVIDO (2026-11-15, pedido do Telmo).
 *  Geometria das «estrelas» + fala «Boa tarde… estrelas do céu» — aberração; não repor. */

/**
 * I09 — Corredor (rewritten 2026-12-07: he used to stay put and the finish was an invisible spot on the road).
 * A little running track on open ground: two lanes, a white start line and a chequered finish arch with a ribbon.
 * She walks onto the start line beside him (or taps him) → "Um, dois, três… já!" → he really runs (4.4 m/s, a bit
 * slower than her) and whoever reaches the finish first breaks the ribbon. She wins = 5 coins (cool-down).
 */
const RACE_START = -1.2;
const RACE_FINISH = -29.4; // 30 m track (Telmo 2026-12-08: double length)
const TRACK_LEN = 30;
const TRACK_MID = -(TRACK_LEN / 2) - 0.1;
registerFolk({
  id: 'corredor',
  ref: 'I09',
  group: 'fantasia',
  hw: 2.6,
  depth: 30.5,
  where: 'green',
  // Telmo 2026-12-08: no running track in these cities
  notIn: ['Nuuk', 'Vilnius', 'Cidade do México'],
  build(ctx) {
    const g = ctx.root;
    // track: red-brown strip, lane lines, start line, finish arch with a ribbon
    const track = new THREE.Mesh(new THREE.PlaneGeometry(4.2, TRACK_LEN), mat(0xc0583a));
    track.rotation.x = -Math.PI / 2;
    track.position.set(0, 0.02, TRACK_MID);
    track.receiveShadow = true;
    g.add(track);
    for (const x of [-2.05, 0, 2.05]) box(g, mat(0xffffff), 0.07, 0.01, TRACK_LEN, x, 0.035, TRACK_MID);
    box(g, mat(0xffffff), 4.2, 0.01, 0.18, 0, 0.04, RACE_START);
    // finish line: black and white squares
    for (let i = 0; i < 12; i++) {
      for (let j = 0; j < 2; j++) box(g, mat((i + j) % 2 ? 0x212529 : 0xffffff), 0.35, 0.01, 0.2, -1.925 + i * 0.35, 0.04, RACE_FINISH - 0.1 + j * 0.2);
    }
    for (const s of [-1, 1]) {
      cyl(g, mat(0xffffff), 0.07, 2.6, s * 2.3, 1.3, RACE_FINISH);
      ctx.block(s * 2.3 - 0.15, s * 2.3 + 0.15, RACE_FINISH - 0.15, RACE_FINISH + 0.15, 2.6);
    }
    for (let i = 0; i < 8; i++) box(g, mat(i % 2 ? 0x212529 : 0xffffff), 0.575, 0.4, 0.05, -2.01 + i * 0.575, 2.45, RACE_FINISH);
    const ribbon = [-1, 1].map((s) => {
      const half = box(g, mat(0xe03131), 2.2, 0.08, 0.02, s * 1.1, 1.0, RACE_FINISH);
      return { m: half, s };
    });
    let ribbonDown = 0;

    const HOME = new THREE.Vector3(-1.0, 0, RACE_START + 0.4);
    const runner = new Puppet(ctx, { shirt: 0xff922b, pants: 0x212529, hair: 0x5c3d2e }, HOME.x, HOME.z);
    runner.face(0); // looks down the track (local -Z)
    const legs = [runner.folk.legL, runner.folk.legR];
    const arms = [runner.folk.armL, runner.folk.armR];
    let mode: 'idle' | 'count' | 'run' | 'done' | 'back' = 'idle';
    let t = 0;
    let stride = 0;
    let herWon = false;
    const seq = new Seq();

    /*
     * Countdown (Telmo 2026-12-08: "virada para a meta… 3-2-1 e partida, senão não dá tempo para se preparar").
     * She is put on the start line in the free lane, facing the finish, camera behind her, and held still.
     * Each line waits for the voice to finish (at least `min` s, never more than `max` s if speech is missing),
     * one beep per number, a high beep on "Partida!" — only then he runs and she is let go.
     */
    const COUNT: { line: string; min: number; max: number; beep: number }[] = [
      { line: 'Vamos correr até à meta! Prepara-te…', min: 2.2, max: 5.0, beep: 0 },
      { line: 'Três…', min: 1.1, max: 2.4, beep: 660 },
      { line: 'Dois…', min: 1.1, max: 2.4, beep: 660 },
      { line: 'Um…', min: 1.1, max: 2.4, beep: 660 },
    ];
    let step = 0;
    let stepT = 0;
    let spoken = false;
    let voiceGen = 0;
    let holding = false;
    const sayStep = (line: string): void => {
      spoken = false;
      const gen = ++voiceGen;
      void speak([line]).then(() => {
        if (gen === voiceGen) spoken = true;
      });
    };
    const startStep = (i: number): void => {
      step = i;
      stepT = 0;
      const s = COUNT[i];
      if (s) {
        sayStep(s.line);
        if (s.beep) tone(s.beep, 0, 0.14, 'square', 0.05);
        return;
      }
      // "Partida!"
      sayStep('Partida!');
      tone(1320, 0, 0.35, 'square', 0.07);
      mode = 'run';
      t = 0;
      if (holding) ctx.game.hold(false);
      holding = false;
    };
    const begin = (): boolean => {
      if (mode !== 'idle' || !ctx.free()) return false;
      mode = 'count';
      t = 0;
      runner.face(0);
      runner.lookAt(null);
      // her: on the start line in the free lane, facing the finish (local -Z), camera behind her
      ctx.game.hold(true);
      holding = true;
      const spot = ctx.at(1.0, RACE_START + 0.3);
      ctx.player.position.x = spot.x;
      ctx.player.position.z = spot.z;
      ctx.player.heading = ctx.heading(0);
      ctx.game.cameraBehind?.();
      startStep(0);
      return true;
    };
    const finish = (sheWon: boolean): void => {
      mode = 'done';
      herWon = sheWon;
      ribbonDown = 1.5;
      t = 0;
      for (const l of legs) l.rotation.x = 0;
      for (const a of arms) a.rotation.x = 0;
      runner.lookAt(ctx.game.player.clone());
      if (sheWon) {
        runner.cheer(1.6);
        feel('play');
        [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.1, 0.22, 'triangle', 0.07));
        if (ctx.ready('race', 120)) ctx.pay(5, ctx.at(0, RACE_FINISH, 1.2));
        ctx.say(['Ganhaste! És muito rápida!']);
      } else {
        runner.hop(1.4);
        ctx.say(['Cheguei primeiro! Queres outra?']);
      }
    };

    return {
      things: [
        greetSpot(ctx, runner, HOME.x, HOME.z, 'Queres uma corrida? Põe-te na linha branca, ao meu lado!'),
        personClick(ctx, runner, HOME.x, HOME.z, begin),
        // she steps onto the start line in the free lane = ready, steady, go
        touchSpot(ctx, track, 1.0, RACE_START + 0.3, 1.1, () => void begin()),
      ],
      people: [giftable(runner, HOME.x, HOME.z, ctx)],
      update(dt) {
        runner.update(dt);
        seq.update(dt);
        if (ribbonDown > 0) {
          ribbonDown -= dt;
          // the two halves of the ribbon swing down
          for (const r of ribbon) r.m.rotation.z = r.s * Math.min(1.4, (1.5 - ribbonDown) * 4);
          if (ribbonDown <= 0) for (const r of ribbon) r.m.rotation.z = 0;
        }
        const p = runner.group.position;
        if (mode === 'run') {
          t += dt;
          p.z -= 4.4 * dt;
          stride += dt * 14;
          legs[0].rotation.x = Math.sin(stride) * 0.9;
          legs[1].rotation.x = -Math.sin(stride) * 0.9;
          arms[0].rotation.x = -Math.sin(stride) * 0.8;
          arms[1].rotation.x = Math.sin(stride) * 0.8;
          const herAtLine = Math.min(ctx.herDist(1.0, RACE_FINISH), ctx.herDist(0, RACE_FINISH), ctx.herDist(-1.0, RACE_FINISH)) < 1.0;
          if (herAtLine) finish(true);
          else if (p.z <= RACE_FINISH - 0.4) {
            p.z = RACE_FINISH - 0.4;
            finish(false);
          }
        } else if (mode === 'count') {
          stepT += dt;
          const s = COUNT[step];
          if (s && stepT >= s.min && (spoken || stepT >= s.max)) startStep(step + 1);
          // jogging on the spot
          stride += dt * 8;
          legs[0].rotation.x = Math.max(0, Math.sin(stride)) * 0.5;
          legs[1].rotation.x = Math.max(0, -Math.sin(stride)) * 0.5;
        } else if (mode === 'done') {
          t += dt;
          if (t > 2.5) {
            mode = 'back';
            runner.face(Math.PI);
          }
        } else if (mode === 'back') {
          // walks back to the start
          p.z = Math.min(HOME.z, p.z + 2.8 * dt);
          stride += dt * 7;
          legs[0].rotation.x = Math.sin(stride) * 0.45;
          legs[1].rotation.x = -Math.sin(stride) * 0.45;
          if (p.z >= HOME.z) {
            mode = 'idle';
            for (const l of legs) l.rotation.x = 0;
            runner.face(0);
          }
        }
      },
      dispose() {
        if (holding) ctx.game.hold(false);
        holding = false;
      },
      debug: () => ({ mode, step, herWon, runnerZ: +runner.group.position.z.toFixed(1), runner: [+ctx.at(HOME.x, HOME.z).x.toFixed(1), +ctx.at(HOME.x, HOME.z).z.toFixed(1)], wantH: +ctx.heading(0).toFixed(2), start: [+ctx.at(1, RACE_START + 0.3).x.toFixed(1), +ctx.at(1, RACE_START + 0.3).z.toFixed(1)], finish: [+ctx.at(1, RACE_FINISH).x.toFixed(1), +ctx.at(1, RACE_FINISH).z.toFixed(1)] }),
    };
  },
});

/**
 * I10 — Futebolista → guarda-redes (rewritten 2026-12-07: the old "pass" game left the ball at her feet with no
 * way to kick it back). The ball sits on the penalty spot; she walks into it / taps it = penalty. The ball flies
 * to a corner, he dives (usually the wrong way: ~2 in 3 go in). Goal = "Golo!" + 2 coins (cool-down); save = he
 * hugs the ball and rolls it back. Only in Porto, Roma, Paris and Rio de Janeiro (Telmo, 2026-12-07).
 */
registerFolk({
  id: 'futebolista',
  ref: 'I10',
  onlyIn: ['Porto', 'Roma', 'Paris', 'Rio de Janeiro'],
  group: 'fantasia',
  hw: 2.4,
  depth: 6,
  where: 'green',
  build(ctx) {
    const g = ctx.root;
    const GZ = -5.2; // goal line
    const white = mat(0xffffff);
    box(g, white, 0.1, 1.5, 0.1, -1.6, 0.75, GZ);
    box(g, white, 0.1, 1.5, 0.1, 1.6, 0.75, GZ);
    box(g, white, 3.3, 0.1, 0.1, 0, 1.5, GZ);
    const netMat = new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.7 });
    const net = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.5, 12, 6), netMat);
    net.position.set(0, 0.75, GZ - 0.7);
    g.add(net);
    for (const s of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 1.5, 3, 6), netMat);
      side.rotation.y = Math.PI / 2;
      side.position.set(s * 1.6, 0.75, GZ - 0.35);
      g.add(side);
    }
    ctx.block(-1.75, 1.75, GZ - 0.8, GZ + 0.1, 1.6);
    // penalty spot + ball
    const SPOT = new THREE.Vector3(0, 0.22, -1.4);
    const spot = new THREE.Mesh(new THREE.CircleGeometry(0.12, 10), white);
    spot.rotation.x = -Math.PI / 2;
    spot.position.set(SPOT.x, 0.03, SPOT.z);
    g.add(spot);
    const ballM = ball(g, mat(0xf8f9fa), 0.22, SPOT.x, SPOT.y, SPOT.z);
    ball(ballM, mat(0x212529), 0.07, 0.12, 0.08, 0.12);
    ball(ballM, mat(0x212529), 0.07, -0.13, -0.05, 0.1);

    const KEEP = new THREE.Vector3(0, 0, GZ + 0.6);
    const keeper = new Puppet(ctx, { shirt: 0xffd43b, pants: 0x212529, hair: 0x5c3d2e }, KEEP.x, KEEP.z);
    // gloves
    for (const arm of [keeper.folk.armL, keeper.folk.armR]) {
      const glove = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), mat(0x37b24d));
      glove.position.set(0, -0.64, 0);
      arm.add(glove);
    }
    let mode: 'ready' | 'shot' | 'after' = 'ready';
    let t = 0;
    let goal = false;
    let target = new THREE.Vector3();
    let diveSide = 0;
    const from = SPOT.clone();
    const shoot = (): boolean => {
      if (mode !== 'ready' || !ctx.free()) return false;
      mode = 'shot';
      t = 0;
      // aim from her side: the ball goes away from her, to a corner
      const her = ctx.root.worldToLocal(ctx.game.player.clone());
      const side = her.x > 0.25 ? -1 : her.x < -0.25 ? 1 : Math.random() < 0.5 ? -1 : 1;
      target.set(side * (0.7 + Math.random() * 0.6), 0.3 + Math.random() * 0.8, GZ - 0.5);
      goal = Math.random() < 0.67;
      diveSide = goal ? -side : side; // wrong way = goal
      feel('play');
      tone(150, 0, 0.1, 'triangle', 0.09);
      tone(90, 0, 0.12, 'sine', 0.08);
      return true;
    };
    return {
      things: [
        greetSpot(ctx, keeper, KEEP.x, KEEP.z, 'Sou o guarda-redes! Chuta a bola à baliza!', 4),
        // walking into the ball or tapping it = a penalty
        touchSpot(ctx, ballM, SPOT.x, SPOT.z, 0.9, () => void shoot()),
        clickSpot(ctx, ballM, SPOT.x, SPOT.z + 0.5, 1.2, shoot, 6),
      ],
      people: [giftable(keeper, KEEP.x, KEEP.z, ctx)],
      update(dt) {
        keeper.update(dt);
        const kp = keeper.group.position;
        if (mode === 'ready') {
          ballM.position.copy(SPOT);
          // bouncing on his toes, arms a little open
          kp.set(KEEP.x + Math.sin(performance.now() * 0.002) * 0.3, Math.abs(Math.sin(performance.now() * 0.006)) * 0.05, KEEP.z);
          keeper.group.rotation.z = 0;
          return;
        }
        t += dt;
        if (mode === 'shot') {
          const k = Math.min(1, t / 0.6);
          // the dive: he throws himself sideways
          const dk = Math.min(1, t / 0.4);
          kp.x = KEEP.x + diveSide * 1.1 * dk;
          kp.y = Math.sin(dk * Math.PI) * 0.4;
          keeper.group.rotation.z = -diveSide * 1.2 * dk;
          if (goal) {
            const p = from.clone().lerp(target, k);
            p.y = SPOT.y + (target.y - SPOT.y) * k + Math.sin(k * Math.PI) * 0.5;
            ballM.position.copy(p);
          } else {
            // straight into his gloves
            const hands = new THREE.Vector3(KEEP.x + diveSide * 1.0, 0.7, KEEP.z + 0.2);
            ballM.position.copy(from.clone().lerp(hands, k));
          }
          ballM.rotation.x -= dt * 12;
          if (k >= 1) {
            mode = 'after';
            t = 0;
            if (goal) {
              ctx.say(['Golo! Que grande remate!']);
              [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.1, 0.22, 'triangle', 0.07));
              if (ctx.ready('penalty', 90)) ctx.pay(2, ctx.at(0, GZ, 1));
            } else {
              ctx.say(['Defendi! Tenta outra vez!']);
              tone(300, 0, 0.15, 'sine', 0.06);
            }
          }
        } else if (mode === 'after') {
          if (goal) {
            net.position.z = GZ - 0.7 - Math.sin(t * 30) * 0.1 * Math.max(0, 1 - t);
            ballM.position.y = Math.max(0.22, ballM.position.y - dt * 3);
          }
          if (t > 0.6) {
            // he gets up
            const u = Math.min(1, (t - 0.6) / 0.5);
            keeper.group.rotation.z = -diveSide * 1.2 * (1 - u);
            kp.y = 0;
          }
          if (t > 1.8) {
            // ball back on the spot (he rolls it back)
            const u = Math.min(1, (t - 1.8) / 0.8);
            const startP = goal ? target.clone().setY(0.22) : new THREE.Vector3(KEEP.x + diveSide, 0.22, KEEP.z + 0.2);
            ballM.position.copy(startP.lerp(SPOT, u));
            ballM.rotation.x += dt * 6;
            kp.x = THREE.MathUtils.lerp(kp.x, KEEP.x, Math.min(1, dt * 3));
            if (u >= 1) {
              mode = 'ready';
              keeper.wave(1.0);
            }
          }
        }
      },
      debug: () => ({ mode, goal }),
    };
  },
});
