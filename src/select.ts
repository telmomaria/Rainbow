import * as THREE from 'three';
import { CHARACTERS, characterById, type CharacterDef } from './characters';
import { MORE_A } from './characters-more-a';
import { MORE_B } from './characters-more-b';

/**
 * Display order only (ids never change, so saved games keep their character wherever she is shown).
 * Main grid: 11 cards (alphabetical) + "Mais personagens" at the end; the modal gets everyone else (alphabetical).
 */
const ALL: CharacterDef[] = [...CHARACTERS, ...MORE_A, ...MORE_B];
const byId = (id: string) => ALL.find((d) => d.id === id)!;
/** Alphabetical by name, PT-PT rules (accents ignored for the order: Íris sits among the I's). */
const byName = (a: CharacterDef, b: CharacterDef) => a.name.localeCompare(b.name, 'pt', { sensitivity: 'base' });
const MAIN_IDS = ['princesa', 'cantora-bia', 'cantora-nina', 'guerreira', 'voleibolista', 'professora', 'karateca', 'policia', 'ginasta', 'rainha-gelo', 'super-heroi'];
const MAIN: CharacterDef[] = MAIN_IDS.map(byId).sort(byName);
/** The "Mais personagens" modal: these plus any character added later, alphabetical. */
const MORE_IDS = ['unicornio', 'cantora-ines', 'astronauta', 'alice', 'extraterrestre', 'futebolista', 'cozinheira', 'mecanico', 'bailarina', 'bombeiro', 'veterinaria', 'medica', 'cavaleiro', 'pirata', 'explorador'];
const MORE: CharacterDef[] = [
  ...MORE_IDS.map(byId),
  ...ALL.filter((d) => !MAIN_IDS.includes(d.id) && !MORE_IDS.includes(d.id)), // any character added later
].sort(byName);
import { speak, stopSpeaking } from './audio';
import { openSettings, type CityPicker, type RainSound } from './ui';

const style = document.createElement('style');
style.textContent = `
  .select {
    position: fixed; inset: 0; z-index: 20; display: grid; place-items: center; overflow: auto;
    background: linear-gradient(160deg, #ffe3f3, #e6dcff 45%, #d8f1ff); font-family: system-ui, sans-serif;
    animation: fadein .3s;
  }
  .select h1 { margin: 12px 0 10px; font: 900 40px/1.1 system-ui, sans-serif; color: #7c3aed; text-align: center; }
  .select-grid { display: grid; grid-template-columns: repeat(6, minmax(100px, min(150px, 18vh))); gap: 12px; padding: 0 16px 14px; justify-content: center; }
  @media (max-width: 1000px) { .select-grid { grid-template-columns: repeat(4, minmax(100px, min(150px, 16vh))); } }
  @media (max-width: 760px) { .select-grid { grid-template-columns: repeat(3, minmax(90px, 150px)); } }
  .select-card {
    border: 0; border-radius: 22px; background: #fff; padding: 8px 8px 12px; cursor: pointer;
    box-shadow: 0 6px 0 rgba(124,58,237,.18), 0 8px 18px rgba(0,0,0,.08); transition: transform .12s;
    font-family: inherit; outline: none; display: flex; flex-direction: column; justify-content: flex-start;
  }
  .select-card:hover, .select-card:focus-visible, .select-card.focus { transform: translateY(-4px) scale(1.04); box-shadow: 0 0 0 5px #a78bfa, 0 10px 20px rgba(0,0,0,.12); }
  .select-card.chosen { box-shadow: 0 0 0 6px #22c55e, 0 10px 20px rgba(0,0,0,.12); }
  .select-card img { width: 100%; aspect-ratio: 1/1; object-fit: cover; object-position: 50% 30%; display: block; border-radius: 16px; background: linear-gradient(#bfe6ff, #e8f7ff); }
  .select-card b { display: block; margin-top: 8px; font: 900 22px/1 system-ui, sans-serif; color: #3b2a5a; }
  .select-card span { display: block; margin-top: 4px; font: 700 15px/1 system-ui, sans-serif; color: #7c6c99; }
  .select-settings { display: flex; gap: 10px; justify-content: center; align-items: center; padding: 0 16px 16px; }
  .select-settings b { font: 900 22px/1 system-ui, sans-serif; color: #3b2a5a; margin-right: 6px; }
  .select-diff {
    border: 0; border-radius: 16px; padding: 10px 16px; cursor: pointer; background: #fff; color: #3b2a5a;
    font: 800 20px/1 system-ui, sans-serif; box-shadow: 0 4px 0 rgba(124,58,237,.18);
  }
  .select-diff.on { background: #7c3aed; color: #fff; }
  .select-actions { display: flex; gap: 16px; justify-content: center; padding: 0 16px 24px; margin-top: clamp(60px, 10vh, 84px); }
  @media (max-height: 600px) { .select-actions { margin-top: 36px; } }
  .select-go {
    border: 0; border-radius: 999px; padding: 16px 36px; cursor: pointer; color: #fff;
    font: 900 28px/1 system-ui, sans-serif; box-shadow: 0 6px 0 rgba(0,0,0,.15);
  }
  .select-go span { margin-right: 6px; }
  .select-go.continue { background: #22c55e; }
  .select-go.new { background: #7c3aed; }
  .select-go.cfg { background: #fff; color: #7c3aed; }
  .select-go:active { transform: translateY(3px); }
  .confirm {
    position: fixed; inset: 0; z-index: 30; display: grid; place-items: center; background: rgba(59,42,90,.4);
    font-family: system-ui, sans-serif; animation: fadein .2s;
  }
  .confirm-box { background: #fff; border-radius: 28px; padding: 26px 30px; text-align: center; box-shadow: 0 10px 30px rgba(0,0,0,.25); max-width: 92vw; }
  .confirm-box h2 { margin: 0 0 8px; font: 900 32px/1.1 system-ui, sans-serif; color: #7c3aed; }
  .confirm-box p { margin: 0 0 20px; font: 700 18px/1.3 system-ui, sans-serif; color: #7c6c99; }
  .confirm-row { display: flex; gap: 14px; justify-content: center; }
  .confirm-row button { border: 0; border-radius: 999px; padding: 14px 28px; cursor: pointer; font: 900 22px/1 system-ui, sans-serif; box-shadow: 0 5px 0 rgba(0,0,0,.15); }
  .confirm-no { background: #22c55e; color: #fff; }
  .confirm-yes { background: #f3f0ff; color: #7c3aed; }
  .avatar-btn {
    position: fixed; top: 150px; right: 16px; width: 64px; height: 64px; border: 0; border-radius: 50%; padding: 0;
    background: #fff; box-shadow: 0 4px 12px rgba(0,0,0,.15); cursor: pointer; overflow: hidden;
  }
  .select-card.more img { background: linear-gradient(#ffe3f3, #e6dcff); }
  .select-card.more b { font-size: 19px; line-height: 1.05; color: #7c3aed; }
  .select-more {
    position: fixed; inset: 0; z-index: 25; display: grid; place-items: center; overflow: auto;
    background: rgba(59,42,90,.45); font-family: system-ui, sans-serif; animation: fadein .2s;
  }
  .select-more-box {
    position: relative; background: linear-gradient(160deg, #ffe3f3, #e6dcff 45%, #d8f1ff); border-radius: 30px;
    padding: 6px 10px 18px; box-shadow: 0 12px 40px rgba(0,0,0,.3); max-width: 96vw; max-height: 96vh; overflow: auto;
  }
  .select-more-box h2 { margin: 12px 60px 12px; font: 900 34px/1.1 system-ui, sans-serif; color: #7c3aed; text-align: center; }
  .select-more-close {
    position: absolute; top: 10px; right: 12px; width: 52px; height: 52px; border: 0; border-radius: 50%; cursor: pointer;
    background: #fff; color: #7c3aed; font: 900 26px/1 system-ui, sans-serif; box-shadow: 0 4px 0 rgba(124,58,237,.18);
  }
  .select-more .select-grid { grid-template-columns: repeat(5, minmax(96px, min(140px, 16vh))); padding-bottom: 4px; }
  @media (max-width: 760px) { .select-more .select-grid { grid-template-columns: repeat(3, minmax(90px, 140px)); } }
  .avatar-btn img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 12%; transform: scale(1.5) translateY(14%); }
`;
document.head.appendChild(style);

/** Portraits (data URLs) by character id, rendered offscreen once each, only when first needed. */
const thumbs = new Map<string, string>();
function renderThumbs(defs: CharacterDef[] = MAIN): Map<string, string> {
  const todo = defs.filter((d) => !thumbs.has(d.id));
  if (!todo.length) return thumbs;
  const W = 240;
  const H = 300;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H);
  renderer.setPixelRatio(1);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb0a0d0, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(2, 4, -5);
  scene.add(sun);
  const cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 50);
  for (const def of todo) {
    const { model } = def.build();
    // 3/4 front view (faces are on -Z)
    model.rotation.y = 0.45;
    scene.add(model);
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const centre = box.getCenter(new THREE.Vector3());
    const dist = (Math.max(size.y, size.x * 1.1) / 2 / Math.tan((cam.fov * Math.PI) / 360)) * 1.18;
    cam.position.set(centre.x, centre.y + size.y * 0.08, centre.z - dist);
    cam.lookAt(centre);
    renderer.render(scene, cam);
    thumbs.set(def.id, renderer.domElement.toDataURL('image/png'));
    scene.remove(model);
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return thumbs;
}

/** Group portrait for the "Mais personagens" card: three of the extra characters side by side. */
let moreThumb: string | null = null;
function renderMoreThumb(): string {
  if (moreThumb) return moreThumb;
  const W = 240;
  const H = 300;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H);
  renderer.setPixelRatio(1);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb0a0d0, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(2, 4, -5);
  scene.add(sun);
  const pick = ['unicornio', 'extraterrestre', 'astronauta']
    .map((id) => MORE.find((d) => d.id === id))
    .filter((d): d is CharacterDef => !!d);
  const group = new THREE.Group();
  pick.forEach((def, i) => {
    const { model } = def.build();
    const x = (i - 1) * 0.95;
    model.position.set(x, 0, i === 1 ? -0.5 : 0);
    model.rotation.y = -x * 0.35;
    group.add(model);
  });
  scene.add(group);
  const cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 50);
  const box = new THREE.Box3().setFromObject(group);
  const size = box.getSize(new THREE.Vector3());
  const centre = box.getCenter(new THREE.Vector3());
  const dist = (Math.max(size.y, size.x * 1.3) / 2 / Math.tan((cam.fov * Math.PI) / 360)) * 1.05;
  cam.position.set(centre.x, centre.y + size.y * 0.1, centre.z - dist);
  cam.lookAt(centre);
  renderer.render(scene, cam);
  moreThumb = renderer.domElement.toDataURL('image/png');
  renderer.dispose();
  renderer.forceContextLoss();
  return moreThumb;
}

/** "Start over?" — resolves true for yes. Spoken too, for children who don't read yet. */
function confirmNewGame(): Promise<boolean> {
  const ov = document.createElement('div');
  ov.className = 'confirm';
  ov.innerHTML = `<div class="confirm-box">
    <h2>Começar de novo?</h2>
    <p>As moedas, as joias e as cidades visitadas voltam a zero.</p>
    <div class="confirm-row"><button class="confirm-no">✖ Não</button><button class="confirm-yes">★ Sim, começar</button></div>
  </div>`;
  document.body.appendChild(ov);
  void speak(['Começar de novo? As moedas voltam a zero.']);
  return new Promise((resolve) => {
    const done = (yes: boolean) => {
      window.removeEventListener('keydown', onKey, true);
      ov.remove();
      resolve(yes);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') done(false);
      else if (e.key === 'Enter') done(false); // Enter never wipes the game by accident
      else return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener('keydown', onKey, true);
    ov.querySelector('.confirm-no')!.addEventListener('click', () => done(false));
    ov.querySelector('.confirm-yes')!.addEventListener('click', () => done(true));
    ov.addEventListener('pointerdown', (e) => {
      if (e.target === ov) done(false);
    });
  });
}

export type StartMode = 'pick' | 'continue' | 'new';

/**
 * Full-screen character picker. Move with the arrows or click/tap a card.
 * - In-game (no `start`): choosing a card closes it right away → mode 'pick'.
 * - Start screen (`start` given): cards only select; then "Continuar" (keep everything, if a saved game exists)
 *   or "Novo jogo" (start from zero). Enter = Continuar when possible, else Novo jogo.
 */
export function chooseCharacter(
  current?: string,
  start?: {
    canContinue: boolean;
    difficulty: 'zero' | 'facil' | 'medio' | 'dificil';
    onDifficulty: (d: 'zero' | 'facil' | 'medio' | 'dificil') => void;
    rainSound: RainSound;
    onRainSound: (r: RainSound) => void;
    /** Testing only: jump to any city from the settings. */
    cities?: CityPicker;
  },
): Promise<{ id: string; mode: StartMode }> {
  const pics = renderThumbs();
  const box = document.createElement('div');
  box.className = 'select';
  const wrap = document.createElement('div');
  const title = document.createElement('h1');
  title.textContent = 'Escolhe a tua personagem!';
  const grid = document.createElement('div');
  grid.className = 'select-grid';
  const makeCard = (def: CharacterDef, img: string): HTMLButtonElement => {
    const b = document.createElement('button');
    b.className = 'select-card';
    b.innerHTML = `<img alt=""><b></b><span></span>`;
    b.querySelector('img')!.src = img;
    b.querySelector('b')!.textContent = def.name;
    b.querySelector('span')!.textContent = def.label;
    b.setAttribute('aria-label', `${def.name}, ${def.label}`);
    return b;
  };
  const cards = MAIN.map((def) => {
    const b = makeCard(def, pics.get(def.id)!);
    grid.appendChild(b);
    return b;
  });
  // last card: "Mais personagens" opens the modal with the extra characters
  const moreCard = document.createElement('button');
  moreCard.className = 'select-card more';
  moreCard.innerHTML = `<img alt=""><b>Mais personagens</b><span></span>`;
  moreCard.setAttribute('aria-label', 'Mais personagens');
  moreCard.querySelector('img')!.src = renderMoreThumb();
  grid.appendChild(moreCard);
  cards.push(moreCard);
  const MORE_IDX = cards.length - 1;
  /** The chosen character is one of the modal's: the "Mais" card shows her portrait and name under the title. */
  const showMorePick = (def: CharacterDef | null) => {
    moreCard.querySelector('img')!.src = def ? renderThumbs([def]).get(def.id)! : renderMoreThumb();
    moreCard.querySelector('span')!.textContent = def ? def.name : '';
  };
  const isMore = (id: string | undefined) => !!id && MORE.some((d) => d.id === id);
  if (isMore(current)) showMorePick(characterById(current!));
  wrap.append(title, grid);
  let continueBtn: HTMLButtonElement | null = null;
  let newBtn: HTMLButtonElement | null = null;
  if (start) {
    const row = document.createElement('div');
    row.className = 'select-actions';
    if (start.canContinue) {
      continueBtn = document.createElement('button');
      continueBtn.className = 'select-go continue';
      continueBtn.innerHTML = '<span>▶</span> Continuar';
      row.appendChild(continueBtn);
    }
    newBtn = document.createElement('button');
    newBtn.className = 'select-go new';
    newBtn.innerHTML = start.canContinue ? '<span>★</span> Novo jogo' : '<span>▶</span> Jogar';
    row.appendChild(newBtn);
    // settings (monster difficulty...) behind their own button on the main page
    const setBtn = document.createElement('button');
    setBtn.className = 'select-go cfg';
    setBtn.innerHTML = '<span>⚙</span> Definições';
    setBtn.addEventListener('click', () => void openSettings(
      () => start.difficulty,
      (d) => {
        start.difficulty = d;
        start.onDifficulty(d);
      },
      {
        get: () => start.rainSound,
        set: (r) => {
          start.rainSound = r;
          start.onRainSound(r);
        },
      },
      start.cities,
    ));
    row.appendChild(setBtn);
    wrap.appendChild(row);
  }
  box.appendChild(wrap);
  document.body.appendChild(box);
  void speak(['Escolhe a tua personagem!']);

  /** Id currently selected (start screen) — may be one from the modal. */
  let selectedId = current && (MAIN.some((d) => d.id === current) || isMore(current)) ? current : 'princesa'; // first start: Emma, as always (the grid is alphabetical since 2026-12-08)
  const cardIndex = (id: string) => (isMore(id) ? MORE_IDX : Math.max(0, MAIN.findIndex((d) => d.id === id)));
  let focus = cardIndex(selectedId);
  const markChosen = () => {
    cards.forEach((c) => c.classList.remove('chosen'));
    cards[cardIndex(selectedId)].classList.add('chosen');
  };
  const select = (id: string, say: boolean) => {
    selectedId = id;
    showMorePick(isMore(id) ? characterById(id) : null);
    markChosen();
    if (say) void speak([`${characterById(id).name}!`]);
  };
  const setFocus = (i: number) => {
    cards[focus].classList.remove('focus');
    focus = (i + cards.length) % cards.length;
    cards[focus].classList.add('focus');
    if (focus === MORE_IDX) {
      void speak(['Mais personagens.']);
      return;
    }
    void speak([`${MAIN[focus].name}. ${MAIN[focus].label}.`]);
    if (start) select(MAIN[focus].id, false);
  };
  cards[focus].classList.add('focus');
  markChosen();

  return new Promise((resolve) => {
    let done = false;
    const finish = (mode: StartMode) => {
      if (done) return;
      done = true;
      window.removeEventListener('keydown', onKey, true);
      const def = characterById(selectedId);
      markChosen();
      stopSpeaking();
      void speak([`Vamos lá, ${def.name}!`]);
      setTimeout(() => {
        box.remove();
        resolve({ id: def.id, mode });
      }, 700);
    };
    /** Picked a character (main grid or modal): in-game = go; start screen = just select it. */
    const choose = (id: string) => {
      if (!start) {
        selectedId = id;
        finish('pick');
      } else select(id, true);
    };
    const openMore = () => {
      void speak(['Mais personagens!']);
      openMoreModal(selectedId, (id) => {
        if (id) choose(id);
        else moreCard.focus({ preventScroll: true });
      });
    };
    const cols = () => (window.innerWidth <= 760 ? 3 : window.innerWidth <= 1000 ? 4 : 6);
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('.settings') || document.querySelector('.confirm') || document.querySelector('.select-more')) return;
      const k = e.key;
      const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols(), ArrowDown: cols() };
      if (k in moves) setFocus(focus + moves[k]);
      else if (k === 'Enter' || k === ' ') {
        if (focus === MORE_IDX && (k === ' ' || !start || !isMore(selectedId))) openMore();
        else if (!start) choose(MAIN[focus].id);
        else finish(start.canContinue ? 'continue' : 'new');
      } else return;
      e.preventDefault();
      e.stopImmediatePropagation(); // the game must not move behind the picker
    };
    window.addEventListener('keydown', onKey, true);
    cards.forEach((c, i) =>
      c.addEventListener('click', () => {
        cards[focus].classList.remove('focus');
        focus = i;
        c.classList.add('focus');
        if (i === MORE_IDX) openMore();
        else choose(MAIN[i].id);
      }),
    );
    continueBtn?.addEventListener('click', () => finish('continue'));
    newBtn?.addEventListener('click', async () => {
      // starting over loses the progress: ask first (only when there is something to lose)
      if (start?.canContinue && !(await confirmNewGame())) return;
      finish('new');
    });
  });
}

/**
 * "Mais personagens": modal with the extra characters, same cards as the main screen. Click/Enter on one = `onDone(id)`
 * and it closes; ✖ / Escape / tap outside = `onDone(null)`. Arrows move between the cards.
 */
function openMoreModal(current: string, onDone: (id: string | null) => void): void {
  const pics = renderThumbs(MORE);
  const ov = document.createElement('div');
  ov.className = 'select-more';
  const panel = document.createElement('div');
  panel.className = 'select-more-box';
  const h = document.createElement('h2');
  h.textContent = 'Mais personagens';
  const close = document.createElement('button');
  close.className = 'select-more-close';
  close.textContent = '✖';
  close.setAttribute('aria-label', 'Fechar');
  const grid = document.createElement('div');
  grid.className = 'select-grid';
  const cards = MORE.map((def) => {
    const b = document.createElement('button');
    b.className = 'select-card';
    b.innerHTML = `<img alt=""><b></b><span></span>`;
    b.querySelector('img')!.src = pics.get(def.id)!;
    b.querySelector('b')!.textContent = def.name;
    b.querySelector('span')!.textContent = def.label;
    b.setAttribute('aria-label', `${def.name}, ${def.label}`);
    if (def.id === current) b.classList.add('chosen');
    grid.appendChild(b);
    return b;
  });
  panel.append(close, h, grid);
  ov.appendChild(panel);
  document.body.appendChild(ov);
  let focus = Math.max(0, MORE.findIndex((d) => d.id === current));
  cards[focus]?.classList.add('focus');
  const setFocus = (i: number) => {
    cards[focus].classList.remove('focus');
    focus = (i + cards.length) % cards.length;
    cards[focus].classList.add('focus');
    cards[focus].scrollIntoView({ block: 'nearest' });
    void speak([`${MORE[focus].name}. ${MORE[focus].label}.`]);
  };
  const done = (id: string | null) => {
    window.removeEventListener('keydown', onKey, true);
    ov.remove();
    onDone(id);
  };
  const cols = () => (window.innerWidth <= 760 ? 3 : 5);
  const onKey = (e: KeyboardEvent) => {
    const k = e.key;
    const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols(), ArrowDown: cols() };
    if (k in moves) setFocus(focus + moves[k]);
    else if (k === 'Enter' || k === ' ') done(MORE[focus].id);
    else if (k === 'Escape') done(null);
    else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  window.addEventListener('keydown', onKey, true);
  cards.forEach((c, i) => c.addEventListener('click', () => done(MORE[i].id)));
  close.addEventListener('click', () => done(null));
  ov.addEventListener('pointerdown', (e) => {
    if (e.target === ov) done(null);
  });
}

/** Portrait (data URL) of one character — the same picture as on the cards and the round button. */
export function characterPortrait(id: string): string {
  const def = characterById(id);
  return renderThumbs([def]).get(def.id) ?? '';
}

/** Round portrait button (under the Casa button) that reopens the picker. */
export function createAvatarButton(id: string, onClick: () => void): (id: string) => void {
  const btn = document.createElement('button');
  btn.className = 'avatar-btn';
  btn.setAttribute('aria-label', 'Mudar de personagem');
  const img = document.createElement('img');
  img.alt = '';
  btn.appendChild(img);
  document.body.appendChild(btn);
  const set = (newId: string) => {
    const def = characterById(newId);
    img.src = renderThumbs([def]).get(def.id) ?? '';
  };
  set(id);
  btn.addEventListener('click', () => {
    btn.blur();
    onClick();
  });
  return set;
}
