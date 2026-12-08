import * as THREE from 'three';
import { tone } from '../audio';
import { feel } from '../bus';
import { ENGLISH_QUESTIONS } from '../questions';
import { giftable, greetSpot, personClick } from './common';
import { registerFolk } from './folk';
import { Puppet, Sparkles, ball, box, clickSpot, cyl, helmet, mat } from './kit';
import { siteBox } from '../places';
import type { Obstacle } from '../world';

/** I21 — Polícia de trânsito: whistle, stop cars; in London asks a simple English question (G01). */
registerFolk({
  id: 'policia',
  ref: 'I21',
  group: 'profissao',
  hw: 2.4,
  depth: 3.6,
  where: 'street',
  build(ctx) {
    const cop = new Puppet(ctx, { shirt: 0x1c7ed6, pants: 0x212529, hair: 0x5c3d2e, cap: 0x1c7ed6 }, 0, -1.4);
    box(ctx.root, mat(0xffe066), 0.5, 0.08, 0.08, 0.35, 1.5, -0.9); // baton
    let asking = false;
    const help = async (): Promise<boolean> => {
      if (asking || !ctx.free()) return false;
      cop.work('reach', 1);
      // whistle
      tone(1800, 0, 0.15, 'square', 0.06);
      tone(2200, 0.18, 0.2, 'square', 0.06);
      const at = ctx.at(0, 2);
      ctx.stopTraffic(at, 14, 6);
      ctx.say(['Parei os carros — podes atravessar!']);
      if (ctx.city === 'Londres' && ctx.ready('enAsk', 120)) {
        asking = true;
        const q = ENGLISH_QUESTIONS[Math.floor(Math.random() * ENGLISH_QUESTIONS.length)];
        const ok = await ctx.game.ask(q, 10, 'en');
        asking = false;
        if (ok) {
          cop.hop(1.4);
          ctx.say(['Very good!']);
        } else cop.nod(1);
      } else if (ctx.ready('stop')) ctx.pay(1, at.clone().setY(1));
      return true;
    };
    return {
      things: [
        greetSpot(ctx, cop, 0, -1.4, 'Atenção ao trânsito!'),
        personClick(ctx, cop, 0, -1.4, () => {
          void help();
          return true;
        }),
      ],
      people: [giftable(cop, 0, -1.4, ctx)],
      update: (dt) => cop.update(dt),
      debug: () => ({ asking, london: ctx.city === 'Londres' }),
    };
  },
});

/** I22 — Carteiro: REMOVIDO (2026-11-16, qualidade).
 *  Dizia «postal de X» e pagava moedas — sem postal no inventário nem entrega visível. Não repor. */

/**
 * I23 — Engenheiro: a long, wide stream cuts the stage in two (the water can't be walked into); on the far bank a
 * little meadow with a hedge round it and a flag. Tap the pile of planks or the engineer (or Enter beside them)
 * = one plank flies over the water and lands in place; four planks = a bridge (with hand rails). She walks over it
 * to the far bank: the flag goes up, the engineer cheers and pays. Bumping into the water before the bridge is
 * built = splash + "Toca nas tábuas!". When she goes away the bridge is taken apart for the next time.
 * 2026-12-08: the planks were not inside the tapped group (taps on them missed), a tap on the engineer only
 * greeted him, the stream was short (she just walked round it) and the flag hung at the foot of its pole.
 */
const BRIDGE = {
  HW: 5.6, // half length of the stream (= half width of the stage)
  ZN: -2.6, // near bank
  ZF: -5.2, // far bank
  BACK: -8.0, // hedge at the back of the meadow
  GAP: 0.75, // half width of the bridge
} as const;
let waterTex: THREE.CanvasTexture | null = null;
/** Ripples on the water (one small canvas, repeated along the stream and scrolled = it flows). */
function streamTexture(): THREE.CanvasTexture {
  if (waterTex) return waterTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#3d9be0';
  g.fillRect(0, 0, 128, 64);
  g.strokeStyle = 'rgba(255,255,255,0.55)';
  g.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const y = 5 + i * 9 + (i % 2) * 3;
    const x0 = (i * 37) % 128;
    g.beginPath();
    for (let k = 0; k <= 10; k++) {
      const x = x0 + k * 4;
      const yy = y + Math.sin(k * 0.9) * 1.6;
      if (k === 0) g.moveTo(x, yy);
      else g.lineTo(x, yy);
    }
    g.stroke();
    // wrap round (the canvas repeats)
    if (x0 + 40 > 128) {
      g.beginPath();
      for (let k = 0; k <= 10; k++) {
        const x = x0 - 128 + k * 4;
        const yy = y + Math.sin(k * 0.9) * 1.6;
        if (k === 0) g.moveTo(x, yy);
        else g.lineTo(x, yy);
      }
      g.stroke();
    }
  }
  waterTex = new THREE.CanvasTexture(c);
  waterTex.wrapS = waterTex.wrapT = THREE.RepeatWrapping;
  waterTex.colorSpace = THREE.SRGBColorSpace;
  return waterTex;
}
registerFolk({
  id: 'engenheiro',
  ref: 'I23',
  group: 'profissao',
  hw: BRIDGE.HW,
  depth: 8.4,
  where: 'green',
  build(ctx) {
    const g = ctx.root;
    const { HW, ZN, ZF, BACK, GAP } = BRIDGE;
    const MID = (ZN + ZF) / 2;
    // --- the stream: flowing water a little below the grass, muddy banks, stones, reeds; rocks + bushes at both ends
    const tex = streamTexture().clone();
    tex.needsUpdate = true;
    tex.repeat.set(HW / 1.4, 1);
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(2 * HW, ZN - ZF),
      new THREE.MeshStandardMaterial({ map: tex, color: 0xd0ecff, emissive: 0x0b3d66, emissiveIntensity: 0.35, roughness: 0.2, metalness: 0.1 }),
    );
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, 0.035, MID);
    water.receiveShadow = true;
    g.add(water);
    const mud = mat(0x8d6e4a);
    box(g, mud, 2 * HW, 0.07, 0.3, 0, 0.035, ZN + 0.1);
    box(g, mud, 2 * HW, 0.07, 0.3, 0, 0.035, ZF - 0.1);
    const stone = mat(0x868e96);
    const reed = mat(0x5c940d);
    for (let i = 0; i < 9; i++) {
      const x = -HW + 0.9 + i * ((2 * HW - 1.8) / 8);
      if (Math.abs(x) < GAP + 0.5) continue; // keep the bridge ends clear
      const near = i % 2 === 0;
      const s = ball(g, stone, 0.16 + (i % 3) * 0.05, x, 0.06, near ? ZN + 0.12 : ZF - 0.12);
      s.scale.y *= 0.6;
      if (i % 3 === 1) for (const dx of [-0.12, 0, 0.12]) cyl(g, reed, 0.025, 0.7 + dx, x + dx + 0.3, 0.35, near ? ZN - 0.05 : ZF + 0.05);
    }
    const bush = mat(0x2f9e44);
    for (const sx of [-1, 1]) {
      // where the stream comes from / goes to: a heap of rocks and a bush over the end of the water
      ball(g, stone, 0.6, sx * (HW - 0.35), 0.2, MID - 0.3).scale.y = 0.6;
      ball(g, stone, 0.45, sx * (HW - 0.55), 0.15, MID + 0.75).scale.y = 0.6;
      ball(g, bush, 0.7, sx * (HW - 0.3), 0.45, MID + 0.2);
    }
    ctx.block(-HW, -GAP, ZF, ZN, 0.3);
    ctx.block(GAP, HW, ZF, ZN, 0.3);
    const gate = siteBox(ctx.site, -GAP, GAP, ZF, ZN, 0.3); // the gap the bridge will fill
    const obstacles = ctx.obstacles as Obstacle[];
    obstacles.push(gate);
    const setGate = (closed: boolean): void => {
      const i = obstacles.indexOf(gate);
      if (closed && i < 0) obstacles.push(gate);
      if (!closed && i >= 0) obstacles.splice(i, 1);
    };
    // --- the far bank: a little meadow with a hedge round it (the bridge is the only way in) and a flag
    for (let x = -HW + 0.35; x <= HW - 0.3; x += 0.7) ball(g, bush, 0.42, x, 0.35, BACK + 0.1);
    for (const sx of [-1, 1]) for (let z = ZF - 0.5; z > BACK + 0.3; z -= 0.7) ball(g, bush, 0.42, sx * (HW - 0.3), 0.35, z);
    ctx.block(-HW, HW, BACK - 0.3, BACK + 0.45, 0.8);
    ctx.block(-HW, -HW + 0.7, BACK, ZF, 0.8);
    ctx.block(HW - 0.7, HW, BACK, ZF, 0.8);
    for (const [x, z, c] of [[-2.8, -6.3, 0xfcc419], [-1.6, -7.1, 0xff8fab], [3.4, -6.0, 0xffffff], [-3.8, -6.9, 0xcc5de8]] as const) {
      cyl(g, reed, 0.02, 0.3, x, 0.15, z);
      ball(g, mat(c), 0.09, x, 0.32, z);
    }
    // flag at the top of its pole: hanging limp until she crosses, then it swings out and flies (until 2026-12-08 it
    // sat at the foot of the pole and looked upside down)
    const POLE = new THREE.Vector3(2.2, 0, -6.6);
    cyl(g, mat(0xdee2e6), 0.045, 2.6, POLE.x, 1.3, POLE.z);
    ball(g, mat(0xffd43b), 0.08, POLE.x, 2.64, POLE.z);
    const flag = new THREE.Group(); // pivot on the pole: the cloth flaps round it
    flag.position.set(POLE.x, 2.38, POLE.z);
    g.add(flag);
    box(flag, mat(0xff6b6b), 0.7, 0.42, 0.03, 0.39, -0.21, 0); // top edge on the pivot
    box(flag, mat(0xffe066), 0.7, 0.1, 0.035, 0.39, -0.21, 0); // a yellow band across the middle (same both ways up)
    ctx.block(POLE.x - 0.15, POLE.x + 0.15, POLE.z - 0.15, POLE.z + 0.15);

    const eng = new Puppet(ctx, { shirt: 0xffe066, pants: 0x495057, hair: 0x5c3d2e, cap: 0xffe066 }, -2.4, -1.2);
    helmet(eng.folk.head, 0xffe066);
    // pile of planks on the near bank: the planks sit IN the tapped group (taps on them must hit it)
    const PILE = new THREE.Vector3(2.6, 0, -1.1);
    const LEN = ZN - ZF + 0.6;
    const pile = new THREE.Group();
    g.add(pile);
    const laid = new THREE.Group(); // planks already over the water (not tappable as "the pile")
    g.add(laid);
    const wood = [mat(0xc08a4e), mat(0xa9713a)];
    const SLOTS = [-0.54, -0.18, 0.18, 0.54];
    const pilePos = (i: number) => new THREE.Vector3(PILE.x, 0.05 + (3 - i) * 0.09, PILE.z);
    const planks = SLOTS.map((_, i) => {
      const p = box(pile, wood[i % 2], 0.34, 0.08, LEN, 0, 0, 0);
      p.position.copy(pilePos(i));
      p.rotation.y = Math.PI / 2;
      return p;
    });
    ctx.block(PILE.x - LEN / 2, PILE.x + LEN / 2, PILE.z - 0.25, PILE.z + 0.25, 0.4);
    // hand rails: they pop up when the fourth plank is down
    const rails = new THREE.Group();
    for (const sx of [-1, 1]) {
      for (const z of [ZN + 0.15, MID, ZF - 0.15]) cyl(rails, wood[1], 0.04, 0.6, sx * 0.82, 0.4, z);
      box(rails, wood[0], 0.07, 0.07, LEN - 0.2, sx * 0.82, 0.7, MID);
    }
    rails.visible = false;
    g.add(rails);

    let n = 0; // planks laid
    let flying: { m: THREE.Mesh; t: number; from: THREE.Vector3; to: THREE.Vector3 } | null = null;
    let done = false; // she crossed: flag up
    let fly = 0; // 0 = hanging limp, 1 = flying
    let railsT = -1;
    let wet = 0; // splashes (QA)
    const sparks = new Sparkles(ctx.scene);
    const WORDS = ['Uma!', 'Duas!', 'Três!'];

    const lay = (): boolean => {
      if (n >= SLOTS.length || flying || !ctx.free()) return false;
      const m = planks[n];
      laid.add(m);
      flying = { m, t: 0, from: m.position.clone(), to: new THREE.Vector3(SLOTS[n], 0.11, MID) };
      n++;
      eng.lookAt(ctx.at(0, MID));
      eng.work('hammer', 0.9);
      tone(330, 0, 0.1, 'triangle', 0.04);
      return true;
    };
    const ready = (): void => {
      setGate(false);
      rails.visible = true;
      railsT = 0;
    };
    const landed = (): void => {
      tone(180 + n * 40, 0, 0.09, 'square', 0.05);
      tone(140 + n * 40, 0.1, 0.09, 'square', 0.04);
      sparks.burst(ctx.at(SLOTS[n - 1], MID, 0.2), 6, [0xc08a4e, 0xffe066, 0xffffff], 1.4);
      if (n < SLOTS.length) {
        ctx.say([WORDS[n - 1]]);
        return;
      }
      ready();
      eng.hop(1.3);
      [392, 523, 659].forEach((f, i) => tone(f, i * 0.1, 0.14, 'triangle', 0.05));
      ctx.say(['A ponte está pronta! Passa para o outro lado!']);
    };
    /** All four planks straight away, without a word (she was found on the far bank, e.g. after a reload). */
    const buildNow = (): void => {
      flying = null;
      planks.forEach((p, i) => {
        laid.add(p);
        p.position.set(SLOTS[i], 0.11, MID);
        p.rotation.set(0, 0, 0);
      });
      n = SLOTS.length;
      ready();
    };
    const reset = (): void => {
      n = 0;
      done = false;
      flying = null;
      planks.forEach((p, i) => {
        pile.add(p);
        p.position.copy(pilePos(i));
        p.rotation.set(0, Math.PI / 2, 0);
      });
      rails.visible = false;
      railsT = -1;
      setGate(true);
    };
    const her = new THREE.Vector3();
    return {
      things: [
        // the click on him comes first: a tap on the engineer lays a plank (the greeting is by walking up to him)
        personClick(ctx, eng, -2.4, -1.2, lay),
        clickSpot(ctx, pile, PILE.x, PILE.z + 0.6, 2.6, lay, 6),
        greetSpot(ctx, eng, -2.4, -1.2, () => (n >= SLOTS.length ? 'Já tens ponte! Atravessa o riacho!' : 'Fazemos uma ponte no riacho? Toca nas tábuas!')),
      ],
      people: [giftable(eng, -2.4, -1.2, ctx)],
      update(dt) {
        eng.update(dt);
        sparks.update(dt);
        tex.offset.x -= dt * 0.18; // the stream flows
        if (flying) {
          flying.t = Math.min(1, flying.t + dt / 0.8);
          const k = flying.t;
          flying.m.position.lerpVectors(flying.from, flying.to, k);
          flying.m.position.y += Math.sin(k * Math.PI) * 1.4;
          flying.m.rotation.set(0, (Math.PI / 2) * (1 - k), Math.sin(k * Math.PI) * 0.4);
          if (k >= 1) {
            flying.m.rotation.set(0, 0, 0);
            flying = null;
            landed();
          }
        }
        if (railsT >= 0 && railsT < 1) {
          railsT = Math.min(1, railsT + dt * 2.5);
          rails.scale.set(1, railsT, 1);
        }
        // where is she (stage-local)?
        her.set(ctx.game.player.x, 0, ctx.game.player.z);
        g.worldToLocal(her);
        const inMeadow = her.z < ZF - 0.2 && her.z > BACK - 0.5 && Math.abs(her.x) < HW;
        // on the far bank without a bridge (reload / teleport): the bridge is there, so she can always get back
        if (inMeadow && n < SLOTS.length && !flying) {
          buildNow();
          done = true; // no reward: she did not cross it
        }
        if (n >= SLOTS.length && !flying && !done && inMeadow && her.z < ZF - 0.4) {
          done = true;
          eng.lookAt(new THREE.Vector3(ctx.game.player.x, 0, ctx.game.player.z));
          eng.cheer(1.8);
          feel('play');
          sparks.burst(ctx.at(POLE.x + 0.4, POLE.z, 2.3), 14);
          [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.18, 'triangle', 0.05));
          if (ctx.ready('bridge')) ctx.pay(2, ctx.at(0, ZF - 1.0, 1.2));
          ctx.say(['Atravessaste a ponte! Muito bem!']);
        }
        // bumping into the water with no bridge yet: splash, and a hint
        if (n < SLOTS.length && !flying && Math.abs(her.x) < HW && her.z < ZN + 0.75 && her.z > ZN - 0.2) {
          if (ctx.ready('wet', 12)) {
            wet++;
            const at = ctx.at(THREE.MathUtils.clamp(her.x, -HW + 0.5, HW - 0.5), ZN - 0.4, 0.15);
            sparks.burst(at, 12, [0x74c0fc, 0xe7f5ff, 0xffffff], 2.2);
            for (let i = 0; i < 5; i++) tone(500 + Math.random() * 300, i * 0.05, 0.07, 'sine', 0.04);
            eng.lookAt(new THREE.Vector3(ctx.game.player.x, 0, ctx.game.player.z));
            eng.wave(1.2);
            ctx.say(['Cuidado, a água é funda! Toca nas tábuas para fazer uma ponte!']);
          }
        }
        fly += ((done ? 1 : 0) - fly) * Math.min(1, dt * 2.5);
        const tt = performance.now() * 0.001;
        flag.rotation.z = -1.4 * (1 - fly) + Math.sin(tt * 1.3) * 0.04 * (1 - fly); // limp: down along the pole
        flag.rotation.y = Math.sin(tt * 4) * 0.3 * fly; // flying: flaps round the pole
        // gone away: take the bridge apart for next time
        if (n > 0 && !flying && Math.hypot(her.x, her.z - MID) > 25) reset();
      },
      dispose: () => {
        sparks.clear();
        setGate(false);
        tex.dispose();
        water.geometry.dispose();
      },
      debug: () => ({ n, done, wet, gate: obstacles.includes(gate), her: [+her.x.toFixed(1), +her.z.toFixed(1)], fly: +fly.toFixed(2) }),
    };
  },
});

/** I24 — Bombeiro: aim hose at target (G27 = 3). */
registerFolk({
  id: 'bombeiro',
  ref: 'I24',
  group: 'profissao',
  hw: 2.6,
  depth: 4.2,
  where: 'street',
  build(ctx) {
    const g = ctx.root;
    const fire = new Puppet(ctx, { shirt: 0xe03131, pants: 0x212529, hair: 0x5c3d2e }, 0.8, -1.5);
    helmet(fire.folk.head, 0xe03131);
    const target = cyl(g, mat(0xffe066), 0.35, 0.8, -1.0, 0.5, -2.8);
    const hose = cyl(g, mat(0x495057), 0.06, 1.2, 0.2, 1.0, -1.2);
    hose.rotation.z = 0.6;
    const sparks = new Sparkles(ctx.scene);
    const spray = (): boolean => {
      if (!ctx.free()) return false;
      fire.work('reach', 1.2);
      sparks.burst(ctx.at(-1.0, -2.8, 1.0), 20, [0x74c0fc, 0xe7f5ff, 0xffffff], 3);
      for (let i = 0; i < 6; i++) tone(600 + Math.random() * 200, i * 0.05, 0.08, 'sine', 0.04);
      ctx.say(['Acertaste no alvo!']);
      feel('play');
      if (ctx.ready('hose')) ctx.pay(3, ctx.at(-1.0, -2.8, 1));
      return true;
    };
    return {
      things: [greetSpot(ctx, fire, 0.8, -1.5, 'Queres apontar a mangueira?'), clickSpot(ctx, target, -1.0, -2.8, 2.5, spray, 6)],
      people: [giftable(fire, 0.8, -1.5, ctx)],
      update(dt) {
        fire.update(dt);
        sparks.update(dt);
      },
      dispose: () => sparks.clear(),
      debug: () => ({}),
    };
  },
});

/** I25 — Contabilista: REMOVIDO (2026-11-17, qualidade).
 *  Ábaco + pergunta de contar — interação fraca. Não repor. */

/** I26 — Professor: REMOVIDO (2026-11-16, qualidade).
 *  Quadro + barra branca a fingir letra + só fala — sem letra legível. Não repor. */

/** I27 — Político: REMOVIDO (2026-11-17, qualidade).
 *  Palanque + aplauso forçado — interação fraca. Não repor. */

/** I28 — Criadora de vídeos: REMOVIDO (2026-11-17, qualidade).
 *  Dança em 3 passos sem ela copiar de verdade. Não repor. */

/** I29 — Cantor de rua: REMOVIDO (2026-11-16, qualidade).
 *  Pedía «bate palmas» sem ela bater; só fala + tons. Não repor. */

/** I30 — Empregada de mesa: REMOVIDO (2026-11-17, qualidade).
 *  Tabuleiro + copo de água — interação fraca. Não repor. */
