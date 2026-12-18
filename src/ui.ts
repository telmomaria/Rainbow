import { SUNGLASSES_KIND, itemDef, itemKinds } from './items';
import { QUESTION_RATE, speak, sfx, stopSpeaking, tone, wordLang, type SpokenLine } from './audio';
import type { Question } from './questions';
import { SEASON1_LEVELS, SEASON2_FIRST, SEASON2_OPEN } from './cities';

const style = document.createElement('style');
style.textContent = `
  .hud { position: fixed; top: 16px; left: 16px; display: flex; gap: 12px; pointer-events: none; }
  .hud-coins {
    display: flex; align-items: center; gap: 10px;
    padding: 8px 18px 8px 10px; border-radius: 999px; background: rgba(255,255,255,.85);
    font: 800 32px/1 system-ui, sans-serif; color: #7a4b00; box-shadow: 0 4px 12px rgba(0,0,0,.15);
    user-select: none; pointer-events: none; transition: transform .15s;
  }
  .hud-coins.bump { transform: scale(1.18); }
  .hud-coin { width: 38px; height: 38px; border-radius: 50%; background: radial-gradient(circle at 35% 35%, #fff3a8, #ffc81e 45%, #d99a00);
    box-shadow: inset 0 0 0 4px #e0a800; }
  .hud-jewel { width: 30px; height: 30px; margin: 4px; transform: rotate(45deg); border-radius: 6px;
    background: linear-gradient(135deg, #ffd1e8, #ff3b7f 45%, #b0005a); box-shadow: inset 0 0 0 3px rgba(255,255,255,.5); }
  .hud-treasures { gap: 6px; padding: 6px 14px; font-size: 30px; }
  .hud-treasure { display: inline-block; transition: transform .3s, filter .3s, opacity .3s; filter: grayscale(1) brightness(.75); opacity: .4; }
  .hud-treasure.have { filter: drop-shadow(0 0 6px #ffd43b); opacity: 1; transform: scale(1.1); }
  .hud-treasure.new { animation: treasure-pop .8s ease-out; }
  @keyframes treasure-pop { 0% { transform: scale(2.2); } 60% { transform: scale(.9); } 100% { transform: scale(1.1); } }
  .hud-question { width: 38px; height: 38px; border-radius: 50%; background: #7c6cff; color: #fff;
    display: grid; place-items: center; font: 900 28px/1 system-ui, sans-serif; }
  .quiz {
    position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); width: min(92vw, 760px);
    background: rgba(255,255,255,.95); border-radius: 28px; padding: 22px 22px 26px; text-align: center;
    box-shadow: 0 10px 30px rgba(0,0,0,.25); font-family: system-ui, sans-serif; animation: pop .25s ease-out;
  }
  @keyframes pop { from { transform: translateX(-50%) scale(.8); opacity: 0; } }
  .quiz-text { font: 700 28px/1.3 system-ui, sans-serif; color: #3b2a5a; margin: 0 52px 18px; }
  .quiz-repeat {
    position: absolute; top: 14px; right: 14px; width: 52px; height: 52px; border: 0; border-radius: 50%;
    background: #ede9fe; cursor: pointer; display: grid; place-items: center; padding: 0;
  }
  .quiz-repeat:hover { background: #ddd6fe; }
  .quiz-repeat svg { width: 30px; height: 30px; }
  .quiz-opts { display: flex; gap: 14px; justify-content: center; flex-wrap: wrap; }
  .quiz-opt {
    flex: 1 1 0; min-width: 150px; min-height: 84px; border: 0; border-radius: 22px; cursor: pointer;
    font: 800 28px/1.15 system-ui, sans-serif; color: #fff; padding: 10px 14px;
    box-shadow: 0 6px 0 rgba(0,0,0,.18); transition: transform .1s, filter .2s;
  }
  .quiz-opt:hover { transform: translateY(-2px); }
  .quiz-opt:active { transform: translateY(3px); box-shadow: 0 3px 0 rgba(0,0,0,.18); }
  .quiz-opt:nth-child(1) { background: #ff6fb5; }
  .quiz-opt:nth-child(2) { background: #7c6cff; }
  .quiz-opt:nth-child(3) { background: #23b5d3; }
  .quiz-opt.right { background: #2fb344 !important; transform: scale(1.06); }
  .quiz-opt.wrong { background: #e03131 !important; }
  .quiz-opt.dim { filter: grayscale(.8) opacity(.5); }
  .quiz.done .quiz-opt { pointer-events: none; }
  .photo-view {
    position: fixed; inset: 0; z-index: 40; display: grid; place-items: center;
    background: rgba(20, 12, 40, .78); animation: fadein .25s; cursor: pointer;
    font-family: system-ui, sans-serif;
  }
  .photo-view .photo-frame {
    position: relative; max-width: min(92vw, 520px); max-height: min(88vh, 680px);
    padding: 14px 14px 56px; background: #fffef8; border-radius: 18px;
    box-shadow: 0 18px 50px rgba(0,0,0,.45); transform: rotate(-1.2deg);
    animation: photoPop .35s ease-out;
  }
  @keyframes photoPop { from { transform: rotate(-1.2deg) scale(.7); opacity: 0; } }
  .photo-view img {
    display: block; width: 100%; height: auto; max-height: min(78vh, 600px);
    object-fit: contain; border-radius: 8px; background: #efe8ff;
  }
  .photo-view .photo-close {
    position: absolute; left: 50%; bottom: 12px; transform: translateX(-50%);
    border: 0; border-radius: 999px; padding: 10px 28px; cursor: pointer;
    background: #7c3aed; color: #fff; font: 900 22px/1 system-ui, sans-serif;
    box-shadow: 0 5px 0 rgba(0,0,0,.18);
  }
  .photo-flash {
    position: fixed; inset: 0; z-index: 45; background: #fff; pointer-events: none;
    animation: flashOut .45s ease-out forwards;
  }
  @keyframes flashOut { 0% { opacity: 1; } 100% { opacity: 0; } }
`;
document.head.appendChild(style);

type HudCounter = 'coins' | 'jewels' | 'correct';

/** Top-left counters: coins · jewels · right answers (question-mark icon). */
/** The currency's spoken name ("moedas"; "conchas" with the cave people — main.ts applyEraLook). */
let coinWord = 'moedas';
export function setCoinWord(w: string): void {
  coinWord = w;
}

export class Hud {
  private readonly nums = {} as Record<HudCounter, HTMLSpanElement>;
  private readonly pills = {} as Record<HudCounter, HTMLDivElement>;
  private readonly bar: HTMLDivElement;
  private treasures: HTMLDivElement | null = null;
  private treasureKey = '';

  constructor(values: Record<HudCounter, number>) {
    const bar = document.createElement('div');
    bar.className = 'hud';
    this.bar = bar;
    const icons: Record<HudCounter, () => HTMLElement> = {
      coins: () => el('div', 'hud-coin'),
      jewels: () => el('div', 'hud-jewel'),
      correct: () => {
        const q = el('div', 'hud-question');
        q.textContent = '?';
        return q;
      },
    };
    for (const key of ['coins', 'jewels', 'correct'] as const) {
      const pill = el('div', 'hud-coins') as HTMLDivElement;
      pill.dataset.counter = key;
      const num = el('span', '') as HTMLSpanElement;
      num.textContent = String(values[key]);
      pill.append(icons[key](), num);
      bar.appendChild(pill);
      this.nums[key] = num;
      this.pills[key] = pill;
    }
    document.body.appendChild(bar);
  }

  /**
   * Season 2: the age's currency (docs/season2.md "o contador muda de aspeto e de nome"): an emoji instead of the gold
   * coin (null = back to the coin). The number is the same counter.
   */
  setCoinIcon(icon: string | null): void {
    const c = this.pills.coins.querySelector('.hud-coin') as HTMLElement;
    c.textContent = icon ?? '';
    c.style.background = icon ? 'none' : '';
    c.style.boxShadow = icon ? 'none' : '';
    c.style.fontSize = icon ? '30px' : '';
    c.style.lineHeight = icon ? '38px' : '';
    c.style.textAlign = icon ? 'center' : '';
  }

  /**
   * Season 2: the age's three treasures next to the counters — grey until found, golden when she has it (Telmo
   * 2026-12-09: "não se percebe que tesouros são"). null = hide (Season 1 levels).
   */
  setTreasures(list: { icon: string; have: boolean }[] | null): void {
    // icons may be an emoji or an <img> / <svg> snippet (Egito's black mask): keep icons and "have" apart in the key
    const key = list ? JSON.stringify(list.map((t) => [t.icon, t.have ? 1 : 0])) : '';
    if (key === this.treasureKey) return;
    const prev: [string, number][] = this.treasureKey ? JSON.parse(this.treasureKey) : [];
    this.treasureKey = key;
    if (!list) {
      this.treasures?.remove();
      this.treasures = null;
      return;
    }
    if (!this.treasures) {
      this.treasures = el('div', 'hud-coins hud-treasures') as HTMLDivElement;
      this.treasures.dataset.counter = 'treasures';
      this.bar.appendChild(this.treasures);
    }
    const sameAge = prev.length === list.length && prev.every((p, i) => p[0] === list[i].icon);
    const had = prev.map((p) => p[1]);
    this.treasures.replaceChildren(
      ...list.map((t, i) => {
        const span = el('span', 'hud-treasure' + (t.have ? ' have' : '')) as HTMLSpanElement;
        if (t.icon.startsWith('<')) span.innerHTML = t.icon;
        else span.textContent = t.icon;
        if (t.have && sameAge && had[i] === 0) span.classList.add('new');
        return span;
      }),
    );
  }

  set(key: HudCounter, value: number): void {
    this.nums[key].textContent = String(value);
    const pill = this.pills[key];
    pill.classList.add('bump');
    setTimeout(() => pill.classList.remove('bump'), 150);
  }
}

function el(tag: string, className: string): HTMLElement {
  const e = document.createElement(tag);
  if (className) e.className = className;
  return e;
}

/**
 * Show a spoken question with three big options.
 * Answer by click/tap, by keys 1/2/3, or by arrows ← ↑ → (left / middle / right).
 * Resolves true if the answer was right. One try per meeting; a wrong answer is not corrected.
 */
export function askQuestion(q: Pick<Question, 'text' | 'answers'>, reward: number, lang: 'pt' | 'en' = 'pt'): Promise<boolean> {
  const options = shuffle([...q.answers]);
  const correct = q.answers[0];
  // English questions (the police officer in London): question and answers are said in English, the rest in Portuguese
  const hello = lang === 'en' ? 'Hello!' : 'Olá!';
  const or = lang === 'en' ? 'Or' : 'Ou';
  // the answers one by one, each in its own language (e.g. "Bonjour" in French, "Hello" in English)
  const readAnswers = (): SpokenLine[] =>
    options.map((o, i) => ({ text: i === 2 ? `${or} ${o}?` : `${o}?`, lang: wordLang(o, lang) })).map((l, i) =>
      i === 2 && l.lang !== lang ? [{ text: or, lang }, { text: `${options[2]}?`, lang: l.lang }] : [l]).flat();

  const box = document.createElement('div');
  box.className = 'quiz';
  const text = document.createElement('p');
  text.className = 'quiz-text';
  text.textContent = q.text;
  const opts = document.createElement('div');
  opts.className = 'quiz-opts';
  const buttons = options.map((label) => {
    const b = document.createElement('button');
    b.className = 'quiz-opt';
    b.textContent = label;
    b.addEventListener('mouseenter', () => void speak([{ text: label, lang: wordLang(label, lang) }], QUESTION_RATE, lang)); // hovering an answer reads it out
    opts.appendChild(b);
    return b;
  });
  const again = document.createElement('button');
  again.className = 'quiz-repeat';
  again.setAttribute('aria-label', 'Repetir a pergunta');
  again.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.34-5.66" fill="none" stroke="#7c3aed" stroke-width="2.6" stroke-linecap="round"/><path d="M20 4v5h-5" fill="none" stroke="#7c3aed" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  again.addEventListener('click', () => void speak([q.text, ...readAnswers()], QUESTION_RATE, lang));
  box.append(again, text, opts);
  document.body.appendChild(box);

  speak([hello, q.text, ...readAnswers()], QUESTION_RATE, lang);

  return new Promise((resolve) => {
    let answered = false;
    const choose = async (i: number) => {
      if (answered) return;
      answered = true;
      window.removeEventListener('keydown', onKey, true);
      box.classList.add('done');
      const ok = options[i] === correct;
      buttons.forEach((b, j) => {
        // a wrong answer never reveals the right one: the question comes back later for another try
        if (j === i) b.classList.add(ok ? 'right' : 'wrong');
        else b.classList.add('dim');
      });
      if (ok) {
        sfx.right();
        await Promise.all([speak([`Muito bem! Ganhaste ${reward} ${coinWord}!`]), wait(1800)]);
      } else {
        sfx.wrong();
        await Promise.all([speak(['Oh! Não é essa. Mais tarde voltas a tentar!']), wait(2200)]);
      }
      stopSpeaking();
      box.remove();
      resolve(ok);
    };
    const onKey = (e: KeyboardEvent) => {
      const map: Record<string, number> = { '1': 0, '2': 1, '3': 2, ArrowLeft: 0, ArrowUp: 1, ArrowRight: 2 };
      if (e.key in map) {
        e.preventDefault();
        e.stopImmediatePropagation(); // don't let the arrows move the character
        void choose(map[e.key]);
      }
    };
    window.addEventListener('keydown', onKey, true);
    buttons.forEach((b, i) => b.addEventListener('click', () => void choose(i)));
  });
}

function shuffle<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Spoken choice with big options (consent, yes/no…). Not a scored quiz — no “certo/errado”.
 * Click/tap, keys 1…n, or ← / → (first / last). Resolves the chosen index.
 */
export function askChoice(text: string, options: string[]): Promise<number> {
  const box = document.createElement('div');
  box.className = 'quiz';
  const p = document.createElement('p');
  p.className = 'quiz-text';
  p.textContent = text;
  const opts = document.createElement('div');
  opts.className = 'quiz-opts';
  const buttons = options.map((label) => {
    const b = document.createElement('button');
    b.className = 'quiz-opt';
    b.textContent = label;
    b.addEventListener('mouseenter', () => void speak([label], QUESTION_RATE));
    opts.appendChild(b);
    return b;
  });
  const again = document.createElement('button');
  again.className = 'quiz-repeat';
  again.setAttribute('aria-label', 'Repetir a pergunta');
  again.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.34-5.66" fill="none" stroke="#7c3aed" stroke-width="2.6" stroke-linecap="round"/><path d="M20 4v5h-5" fill="none" stroke="#7c3aed" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const spokenOpt = (o: string) => o.replace(/[!?.]+$/u, '');
  const list =
    options.length === 2
      ? `${spokenOpt(options[0])}? Ou ${spokenOpt(options[1])}?`
      : options.map((o, i) => (i === options.length - 1 ? `Ou ${spokenOpt(o)}?` : `${spokenOpt(o)}?`)).join(' ');
  again.addEventListener('click', () => void speak([text, list], QUESTION_RATE));
  box.append(again, p, opts);
  document.body.appendChild(box);
  void speak([text, list], QUESTION_RATE);

  return new Promise((resolve) => {
    let done = false;
    const choose = (i: number) => {
      if (done || i < 0 || i >= options.length) return;
      done = true;
      window.removeEventListener('keydown', onKey, true);
      stopSpeaking();
      box.remove();
      resolve(i);
    };
    const onKey = (e: KeyboardEvent) => {
      const n = options.length;
      const map: Record<string, number> = { ArrowLeft: 0, ArrowRight: n - 1 };
      if (n >= 3) map.ArrowUp = 1;
      for (let k = 0; k < n; k++) map[String(k + 1)] = k;
      if (e.key in map) {
        e.preventDefault();
        e.stopImmediatePropagation();
        choose(map[e.key]);
      }
    };
    window.addEventListener('keydown', onKey, true);
    buttons.forEach((b, i) => b.addEventListener('click', () => choose(i)));
  });
}

/** Brief white camera flash on screen. */
export function cameraFlash(): void {
  const el = document.createElement('div');
  el.className = 'photo-flash';
  document.body.appendChild(el);
  window.setTimeout(() => el.remove(), 480);
}

/**
 * Maximised photo overlay. Closes on click/tap, the close button, or any key.
 */
export function showPhoto(dataUrl: string): Promise<void> {
  const ov = document.createElement('div');
  ov.className = 'photo-view';
  ov.innerHTML = `<div class="photo-frame"><img alt="A tua foto" src="${dataUrl}"/><button type="button" class="photo-close">Fechar</button></div>`;
  document.body.appendChild(ov);
  return new Promise((resolve) => {
    let closed = false;
    const close = (e?: Event) => {
      if (closed) return;
      closed = true;
      e?.preventDefault();
      e?.stopImmediatePropagation();
      window.removeEventListener('keydown', close, true);
      ov.remove();
      resolve();
    };
    window.addEventListener('keydown', close, true);
    ov.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('.photo-close') || e.target === ov) close(e);
    });
    ov.querySelector('.photo-close')?.addEventListener('click', close);
  });
}

const letterStyle = document.createElement('style');
letterStyle.textContent = `
  .letter-view {
    position: fixed; inset: 0; z-index: 40; display: grid; place-items: center;
    background: rgba(20, 12, 40, .7); animation: fadein .25s; cursor: pointer;
  }
  .letter-paper {
    position: relative; width: min(90vw, 560px); padding: 30px 34px 26px; border-radius: 10px;
    background: repeating-linear-gradient(#fffdf3 0 38px, #c9dcf5 38px 40px); background-position: 0 22px;
    box-shadow: 0 18px 50px rgba(0,0,0,.45); transform: rotate(1deg); animation: letterOpen .45s ease-out;
    font: 600 27px/40px 'Comic Sans MS', 'Segoe Print', 'Chalkboard SE', cursive, system-ui; color: #2b3a8c;
  }
  @keyframes letterOpen { from { transform: rotate(1deg) scaleY(.05) translateY(120px); opacity: 0; } }
  .letter-paper::before {
    content: ''; position: absolute; top: -14px; right: 26px; width: 56px; height: 64px; border-radius: 4px;
    background: #ff6fb5; border: 4px dashed #fff; transform: rotate(6deg); box-shadow: 0 3px 8px rgba(0,0,0,.2);
  }
  .letter-paper p { margin: 0; }
  .letter-paper .letter-hi { font-size: 31px; color: #d6336c; margin-bottom: 2px; }
  .letter-paper .letter-sign { text-align: right; margin-top: 6px; }
  .letter-paper .letter-heart { color: #e03131; }
`;
document.head.appendChild(letterStyle);

/**
 * A letter from Mãe / Pai opened full screen (paper with blue lines and a stamp). Closes on any tap or key.
 * The narrator reads it (the caller speaks it); nothing here must be read to play.
 */
export function showLetter(lines: string[]): Promise<void> {
  const ov = document.createElement('div');
  ov.className = 'letter-view';
  const paper = document.createElement('div');
  paper.className = 'letter-paper';
  lines.forEach((line, i) => {
    const p = document.createElement('p');
    if (i === 0) p.className = 'letter-hi';
    if (i === lines.length - 1) {
      p.className = 'letter-sign';
      p.innerHTML = '<span class="letter-heart">❤</span> ';
    }
    p.append(line);
    paper.appendChild(p);
  });
  ov.appendChild(paper);
  document.body.appendChild(ov);
  const opened = performance.now();
  return new Promise((resolve) => {
    let closed = false;
    const close = (e: Event) => {
      // ignore the very tap/key that opened it
      if (closed || performance.now() - opened < 350) return;
      closed = true;
      e.preventDefault();
      e.stopImmediatePropagation();
      window.removeEventListener('keydown', close, true);
      ov.remove();
      resolve();
    };
    window.addEventListener('keydown', close, true);
    ov.addEventListener('pointerdown', close);
  });
}

const travelStyle = document.createElement('style');
travelStyle.textContent = `
  .city-pill {
    position: fixed; top: 16px; right: 16px; padding: 10px 20px; border-radius: 999px;
    background: rgba(255,255,255,.85); font: 800 26px/1 system-ui, sans-serif; color: #3b2a5a;
    box-shadow: 0 4px 12px rgba(0,0,0,.15); pointer-events: none; user-select: none;
  }
  .arrival {
    position: fixed; top: 18%; left: 50%; transform: translateX(-50%); padding: 18px 36px; border-radius: 28px;
    background: rgba(255,255,255,.92); font: 900 44px/1.1 system-ui, sans-serif; color: #7c3aed; text-align: center;
    box-shadow: 0 10px 30px rgba(0,0,0,.2); pointer-events: none; animation: arrive 3.5s ease-in-out forwards;
  }
  @keyframes arrive { 0% { opacity: 0; transform: translateX(-50%) scale(.6); } 12%, 80% { opacity: 1; transform: translateX(-50%) scale(1); } 100% { opacity: 0; } }
  .travel {
    position: fixed; inset: 0; display: grid; place-items: center; z-index: 10;
    background: linear-gradient(160deg, #ff8fd0, #a78bfa 45%, #60c5fa); animation: fadein .4s;
    font-family: system-ui, sans-serif; color: #fff; text-align: center;
  }
  @keyframes fadein { from { opacity: 0; } }
  .travel h1 { font: 900 56px/1.1 system-ui, sans-serif; margin: 0 0 8px; text-shadow: 0 4px 0 rgba(0,0,0,.15); }
  .travel p { font: 700 34px/1.3 system-ui, sans-serif; margin: 0 0 28px; }
  .travel .plane { font-size: 90px; display: inline-block; animation: fly 2s ease-in-out infinite; }
  @keyframes fly { 50% { transform: translate(18px, -14px) rotate(-6deg); } }
  .travel button {
    border: 0; border-radius: 999px; padding: 18px 56px; background: #fff; color: #7c3aed; cursor: pointer;
    font: 900 40px/1 system-ui, sans-serif; box-shadow: 0 8px 0 rgba(0,0,0,.18);
  }
  .travel button:active { transform: translateY(4px); box-shadow: 0 4px 0 rgba(0,0,0,.18); }
`;
document.head.appendChild(travelStyle);

/** City name, top-right. */
export function showCityName(name: string): HTMLElement {
  const el = document.createElement('div');
  el.className = 'city-pill';
  el.textContent = name;
  document.body.appendChild(el);
  return el;
}

/** Big banner + spoken line when arriving in a city. */
export function showArrival(text: string): void {
  const el = document.createElement('div');
  el.className = 'arrival';
  el.textContent = text;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3600);
  void speak([text]);
}

/**
 * Full-screen "100 coins — let's travel!" moment. `next` null = the whole journey is done.
 * Resolves when the child presses the button (click/tap, Enter, Space or any arrow).
 */
export function showTravel(next: string | null): Promise<void> {
  const box = document.createElement('div');
  box.className = 'travel';
  const title = next ? 'Juntaste 100 moedas!' : 'Fizeste a viagem toda!';
  const line = next ? `Próxima paragem: ${next}` : 'Visitaste todas as cidades. És incrível!';
  box.innerHTML = `<div><div class="plane">✈️</div><h1></h1><p></p><button></button></div>`;
  box.querySelector('h1')!.textContent = title;
  box.querySelector('p')!.textContent = line;
  const btn = box.querySelector('button')!;
  btn.textContent = next ? 'Vamos!' : 'Continuar';
  document.body.appendChild(box);
  void speak(next ? ['Boa! Juntaste cem moedas!', `Vamos viajar para ${next}!`] : [title, line]);

  return new Promise((resolve) => {
    const go = () => {
      window.removeEventListener('keydown', onKey, true);
      stopSpeaking();
      box.remove();
      resolve();
    };
    const onKey = (e: KeyboardEvent) => {
      if (['Enter', ' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        go();
      }
    };
    // small delay so a key held while walking doesn't skip the screen instantly
    setTimeout(() => window.addEventListener('keydown', onKey, true), 1200);
    btn.addEventListener('click', go);
  });
}

const endStyle = document.createElement('style');
endStyle.textContent = `
  .game-end {
    position: fixed; inset: 0; z-index: 18; display: grid; place-items: center; overflow: hidden;
    background: radial-gradient(circle at 50% 30%, #fff6c9 0, #ffb3de 30%, #a78bfa 62%, #5b8def 100%);
    font-family: system-ui, sans-serif; color: #fff; text-align: center; animation: fadein .8s;
  }
  .game-end .end-in { position: relative; z-index: 2; display: grid; justify-items: center; padding: 16px; }
  .game-end .rainbow {
    width: min(560px, 86vw); aspect-ratio: 2 / 1; margin-bottom: calc(min(560px, 86vw) * -0.36);
    border-radius: 999px 999px 0 0;
    background: radial-gradient(circle at 50% 100%, transparent 52%, #8b5cf6 52% 57%, #3b82f6 57% 62%, #22c55e 62% 67%,
      #facc15 67% 72%, #fb923c 72% 77%, #ef4444 77% 82%, transparent 82%);
    animation: end-rise 1.2s cubic-bezier(.2,1.4,.4,1) both;
  }
  .game-end .portrait {
    width: 190px; height: 238px; object-fit: contain; filter: drop-shadow(0 8px 10px rgba(59,42,90,.35));
    animation: end-hop 1.6s ease-in-out infinite;
  }
  .game-end h1 { font: 900 64px/1.05 system-ui, sans-serif; margin: 6px 0 6px; text-shadow: 0 5px 0 rgba(91,33,182,.35); }
  .game-end p { font: 800 40px/1.2 system-ui, sans-serif; margin: 0 0 26px; color: #fff8d6; text-shadow: 0 3px 0 rgba(91,33,182,.35); }
  .game-end p b { color: #fff; font-weight: 900; }
  .game-end button {
    border: 0; border-radius: 999px; padding: 18px 48px; background: #fff; color: #7c3aed; cursor: pointer;
    font: 900 36px/1 system-ui, sans-serif; box-shadow: 0 8px 0 rgba(0,0,0,.18);
  }
  .game-end button:active { transform: translateY(4px); box-shadow: 0 4px 0 rgba(0,0,0,.18); }
  .game-end .bit { position: absolute; top: -8vh; z-index: 1; pointer-events: none; animation: end-fall linear infinite; }
  .game-end .bit.paper { width: 12px; height: 18px; border-radius: 3px; }
  .game-end .bit.star { font-size: 30px; }
  @keyframes end-fall { to { transform: translateY(118vh) rotate(720deg); } }
  @keyframes end-hop { 50% { transform: translateY(-14px) rotate(-3deg); } }
  @keyframes end-rise { from { transform: scale(.3); opacity: 0; } }
`;
document.head.appendChild(endStyle);

/**
 * The end of the game (after the Moon's time machine): rainbow, confetti, her portrait,
 * "Parabéns! Chegaste ao fim!" and "Brevemente: Hello Mundo 2". There is no way back to the Moon:
 * one button, "Voltar ao início" (resolves → the caller opens the main page). Enter/Space also press it.
 */
/** Resolves 'home' ("Voltar ao início") or 'season2' (the time machine's vortex was played: on to the dinosaurs). */
export function showGameEnd(portrait: string, characterId?: string): Promise<'home' | 'season2'> {
  const box = document.createElement('div');
  box.className = 'game-end';
  const colours = ['#ef4444', '#fb923c', '#facc15', '#22c55e', '#3b82f6', '#8b5cf6', '#ff5fa8', '#ffffff'];
  for (let i = 0; i < 46; i++) {
    const b = document.createElement('span');
    const star = i % 4 === 0;
    b.className = `bit ${star ? 'star' : 'paper'}`;
    if (star) b.textContent = i % 8 === 0 ? '⭐' : '✨';
    else b.style.background = colours[i % colours.length];
    b.style.left = `${Math.random() * 100}%`;
    b.style.animationDuration = `${4 + Math.random() * 5}s`;
    b.style.animationDelay = `${-Math.random() * 9}s`;
    box.appendChild(b);
  }
  const inner = document.createElement('div');
  inner.className = 'end-in';
  inner.innerHTML = '<div class="rainbow"></div><img class="portrait" alt=""><h1>Parabéns! Chegaste ao fim!</h1><p>Brevemente: <b>Hello Mundo 2</b></p><button>🏠 Voltar ao início</button>';
  (inner.querySelector('img') as HTMLImageElement).src = portrait;
  box.appendChild(inner);
  document.body.appendChild(box);
  const btn = inner.querySelector('button')!;
  [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.14, 0.32, 'triangle', 0.07));
  void speak(['Parabéns! Chegaste ao fim!', 'Brevemente: Hello Mundo 2!']);

  // Season 2 (not published yet — SEASON2_OPEN: the dev server on localhost, or `?debug`): the time machine's vortex,
  // then on into the Season 2 level 1 (the dinosaur valley). The timewarp chunk is only loaded when pressed.
  let devBusy = false;
  let goSeason2: () => void = () => {};
  if (SEASON2_OPEN) {
    const dev = document.createElement('button');
    dev.textContent = '🌀 Season 2 (testes)';
    dev.style.cssText =
      'position:absolute;right:12px;bottom:12px;z-index:3;padding:6px 12px;font:700 13px/1 system-ui,sans-serif;' +
      'background:rgba(255,255,255,.55);color:#5b21b6;box-shadow:none;border-radius:999px';
    dev.addEventListener('click', () => {
      if (devBusy) return;
      devBusy = true;
      stopSpeaking();
      setFade(true); // white under the vortex, so the valley fades in from white afterwards
      void import('./timewarp')
        .then((m) => m.playTimewarp(characterId ?? 'princesa'))
        .then(() => goSeason2())
        .finally(() => (devBusy = false));
    });
    box.appendChild(dev);
  }

  return new Promise((resolve) => {
    const go = (to: 'home' | 'season2' = 'home') => {
      window.removeEventListener('keydown', onKey, true);
      stopSpeaking();
      box.remove();
      resolve(to);
    };
    goSeason2 = () => go('season2');
    const onKey = (e: KeyboardEvent) => {
      if (devBusy) return; // the time-machine vortex handles its own keys
      // nothing reaches the game underneath; Enter/Space press the only button
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.key === 'Enter' || e.key === ' ') go();
    };
    // small delay so a key held at the end doesn't skip the screen at once
    setTimeout(() => window.addEventListener('keydown', onKey, true), 1500);
    btn.addEventListener('click', () => go());
  });
}

const extraStyle = document.createElement('style');
extraStyle.textContent = `
  .compass {
    position: fixed; top: 90px; left: 16px; width: 76px; height: 76px; border-radius: 50%;
    background: rgba(255,255,255,.9); box-shadow: 0 4px 12px rgba(0,0,0,.15); display: none;
    place-items: center; pointer-events: none; font-size: 30px;
  }
  .compass .arrow {
    position: absolute; inset: 6px; display: grid; justify-items: center; align-items: start;
    font: 900 26px/1 system-ui, sans-serif; color: #7c3aed;
  }
  .fade { position: fixed; inset: 0; background: #fff; opacity: 0; pointer-events: none; transition: opacity .8s; z-index: 5; }
  .fade.on { opacity: 1; }
`;
document.head.appendChild(extraStyle);

const compass = document.createElement('div');
compass.className = 'compass';
compass.innerHTML = '<span>✈️</span><div class="arrow">▲</div>';
document.body.appendChild(compass);
const compassArrow = compass.querySelector('.arrow') as HTMLElement;

/**
 * Airport direction, relative to the camera (radians, 0 = straight ahead into the screen), or null to hide.
 * This is navigation help, not an interaction hint.
 */
export function setCompass(angle: number | null): void {
  if (angle === null) {
    compass.style.display = 'none';
    return;
  }
  compass.style.display = 'grid';
  // world angle measured from +Z; the camera looks towards -Z when camYaw = 0, so flip by PI
  compassArrow.style.transform = `rotate(${Math.PI - angle}rad)`;
}

const fadeEl = document.createElement('div');
fadeEl.className = 'fade';
document.body.appendChild(fadeEl);
export function setFade(opaque: boolean): void {
  fadeEl.classList.toggle('on', opaque);
}

/** Short banner without speech (speech is handled by the caller). */
export function showBanner(text: string, ms = 3500): void {
  const el = document.createElement('div');
  el.className = 'arrival';
  el.style.animationDuration = `${ms}ms`;
  el.textContent = text;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), ms + 100);
}

const homeStyle = document.createElement('style');
homeStyle.textContent = `
  .home-btn {
    position: fixed; top: 76px; right: 16px; width: 64px; height: 64px; border: 0; border-radius: 50%;
    background: rgba(255,255,255,.9); box-shadow: 0 4px 12px rgba(0,0,0,.15); cursor: pointer;
    display: grid; place-items: center; padding: 0; touch-action: manipulation;
  }
  .home-btn:active { transform: scale(.92); }
  .home-btn svg { width: 38px; height: 38px; }
`;
document.head.appendChild(homeStyle);

/** "Casa" button (top-right, under the city name): takes the character back to the starting point. */
export function createHomeButton(onHome: () => void): void {
  const btn = document.createElement('button');
  btn.className = 'home-btn';
  btn.setAttribute('aria-label', 'Casa');
  btn.title = 'Casa';
  btn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M3 11.2 12 3.5l9 7.7" fill="none" stroke="#7c3aed" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M5.5 10v10h13V10" fill="#ff8fc8" stroke="#7c3aed" stroke-width="2.2" stroke-linejoin="round"/>
    <rect x="10" y="14" width="4" height="6" rx="1" fill="#7c3aed"/>
  </svg>`;
  btn.addEventListener('click', () => {
    btn.blur(); // keep arrow keys going to the game
    onHome();
  });
  document.body.appendChild(btn);
}


const pauseStyle = document.createElement('style');
pauseStyle.textContent = `
  .idle {
    position: fixed; inset: 0; z-index: 15; display: grid; place-items: center; cursor: pointer;
    background: rgba(59, 42, 90, .45); backdrop-filter: blur(3px); animation: fadein .4s;
  }
  .idle-play {
    width: 150px; height: 150px; border-radius: 50%; background: #fff; display: grid; place-items: center;
    box-shadow: 0 10px 30px rgba(0,0,0,.25); animation: breathe 1.6s ease-in-out infinite;
  }
  .idle-play svg { width: 70px; height: 70px; margin-left: 10px; }
  @keyframes breathe { 50% { transform: scale(1.08); } }
  .gear-btn {
    position: fixed; top: 224px; right: 16px; width: 64px; height: 64px; border: 0; border-radius: 50%; padding: 0;
    background: rgba(255,255,255,.9); box-shadow: 0 4px 12px rgba(0,0,0,.15); cursor: pointer; display: grid; place-items: center;
  }
  .gear-btn svg { width: 36px; height: 36px; }
  .settings {
    position: fixed; inset: 0; z-index: 30; display: grid; place-items: center; background: rgba(59,42,90,.35);
    font-family: system-ui, sans-serif; animation: fadein .25s;
  }
  .settings-box { width: min(96vw, 1000px); box-sizing: border-box; max-height: 94vh; overflow-y: auto; background: #fff; border-radius: 28px; padding: 24px 28px; box-shadow: 0 10px 30px rgba(0,0,0,.25); text-align: center; }
  .settings-box h2 { margin: 0 0 6px; font: 900 30px/1.1 system-ui, sans-serif; color: #7c3aed; }
  .settings-box p { margin: 0 0 16px; font: 700 18px/1.2 system-ui, sans-serif; color: #7c6c99; }
  .settings-box p.settings-sub { margin-top: 22px; }
  .settings-opts { display: flex; gap: 12px; justify-content: center; }
  .settings-opts button {
    border: 0; border-radius: 20px; padding: 14px 18px; min-width: 130px; cursor: pointer; background: #f3f0ff;
    font: 900 22px/1.1 system-ui, sans-serif; color: #3b2a5a; box-shadow: 0 5px 0 rgba(124,58,237,.18);
  }
  .settings-opts button span { display: block; font-size: 34px; margin-bottom: 6px; }
  .settings-opts button.on { background: #7c3aed; color: #fff; }
  .settings-cities { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; max-width: 940px; margin: 0 auto; }
  .settings-season { margin: 14px 0 8px; font: 900 16px/1 system-ui, sans-serif; color: #7c3aed; text-align: left; max-width: 940px; margin-left: auto; margin-right: auto; }
  .settings-cities button:disabled { cursor: default; background: #f6f4fb; color: #a89dbd; box-shadow: none; }
  .settings-cities button {
    border: 0; border-radius: 14px; padding: 9px 8px; cursor: pointer; background: #f3f0ff;
    font: 800 15px/1.1 system-ui, sans-serif; color: #3b2a5a; box-shadow: 0 3px 0 rgba(124,58,237,.18);
  }
  .settings-cities button.on { background: #7c3aed; color: #fff; }
  .settings-close { margin-top: 18px; border: 0; border-radius: 999px; padding: 12px 40px; background: #22c55e; color: #fff;
    font: 900 22px/1 system-ui, sans-serif; cursor: pointer; }
`;
document.head.appendChild(pauseStyle);

/** Idle pause: dimmed screen with a big play button (no text). Resolves on any key, click or tap. */
export function showIdlePause(): Promise<void> {
  const el = document.createElement('div');
  el.className = 'idle';
  el.innerHTML = '<div class="idle-play"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z" fill="#7c3aed"/></svg></div>';
  document.body.appendChild(el);
  return new Promise((resolve) => {
    const go = (e: Event) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      window.removeEventListener('keydown', go, true);
      el.remove();
      resolve();
    };
    window.addEventListener('keydown', go, true);
    el.addEventListener('pointerdown', go);
  });
}

export type Difficulty = 'zero' | 'facil' | 'medio' | 'dificil';
export const DIFFICULTY_FACTOR: Record<Difficulty, number> = { zero: 0, facil: 0.5, medio: 1, dificil: 2 };

/** How loud the rain sounds (settings): it can be tiring on a long rainy day. */
export type RainSound = 'off' | 'medio' | 'normal';
export const RAIN_SOUND_FACTOR: Record<RainSound, number> = { off: 0, medio: 0.4, normal: 1 };

/** One row of big choice buttons; the chosen one is highlighted and its name is spoken. */
function optionRow<T extends string>(row: Element, opts: [T, string, string][], get: () => T, set: (v: T) => void): void {
  const buttons = opts.map(([v, icon, label]) => {
    const b = document.createElement('button');
    b.innerHTML = `<span>${icon}</span>${label}`;
    if (get() === v) b.classList.add('on');
    b.addEventListener('click', () => {
      set(v);
      buttons.forEach((x) => x.classList.remove('on'));
      b.classList.add('on');
      void speak([label]);
    });
    row.appendChild(b);
    return b;
  });
}

/** Testing only (dev server or `?debug`): jump straight to any level. */
export interface CityPicker {
  names: string[];
  get: () => number;
  set: (level: number) => void;
}

/** Season 2 levels, short names (docs/season2.md, Telmo 2026-12-08). Shown greyed out in the test picker. */
const SEASON2_LEVELS = [
  'Dinossauros', 'Cavernas', 'Mesopotâmia', 'Egito', 'Grécia',
  'Roma Antiga', 'China', 'Mundo Árabe', 'Vikings', 'Idade Média',
  'Mali', 'Maias e Incas', 'Descobrimentos', 'Colombo', 'Renascimento',
  'Japão', 'Comboio', 'II Guerra', 'Muro de Berlim', 'Mandela',
  'Covid e Robôs',
];

/** Settings window (monster difficulty, rain sound; city jump when testing). Resolves when closed. */
export function openSettings(
  get: () => Difficulty,
  set: (d: Difficulty) => void,
  rain: { get: () => RainSound; set: (r: RainSound) => void },
  cities?: CityPicker,
): Promise<void> {
  const ov = document.createElement('div');
  ov.className = 'settings';
  ov.innerHTML =
    '<div class="settings-box"><h2>Definições</h2><p>Monstros</p><div class="settings-opts"></div>' +
    '<p class="settings-sub">Som da chuva</p><div class="settings-opts settings-rain"></div>' +
    (cities
      ? '<p class="settings-sub">Cidade (testes)</p><div class="settings-season">Season 1</div><div class="settings-cities"></div>' +
        '<div class="settings-season">Season 2</div><div class="settings-cities settings-s2"></div>'
      : '') +
    '<button class="settings-close">OK</button></div>';
  if (cities) {
    const grid = ov.querySelector('.settings-cities')!;
    const buttons: HTMLButtonElement[] = [];
    const levelButton = (parent: Element, label: string, level: number) => {
      const b = document.createElement('button');
      b.textContent = label;
      if (cities.get() === level) b.classList.add('on');
      b.addEventListener('click', () => {
        cities.set(level);
        buttons.forEach((x) => x.classList.remove('on'));
        b.classList.add('on');
      });
      parent.appendChild(b);
      buttons.push(b);
    };
    cities.names.slice(0, SEASON1_LEVELS).forEach((name, i) => levelButton(grid, `${i + 1}. ${name}`, i));
    // Season 2 (docs/season2.md): the levels already in CITIES can be played; the others are listed, greyed out
    const s2 = ov.querySelector('.settings-s2')!;
    const built = cities.names.length - SEASON2_FIRST;
    SEASON2_LEVELS.forEach((name, i) => {
      if (i < built) return levelButton(s2, `${i + 1}. ${name}`, SEASON2_FIRST + i);
      const b = document.createElement('button');
      b.textContent = `${i + 1}. ${name}`;
      b.disabled = true;
      b.title = 'Em breve';
      s2.appendChild(b);
    });
  }
  optionRow<Difficulty>(
    ov.querySelector('.settings-opts')!,
    [
      ['zero', '🌈', 'Zero'],
      ['facil', '🐢', 'Fácil'],
      ['medio', '🙂', 'Médio'],
      ['dificil', '🔥', 'Difícil'],
    ],
    get,
    set,
  );
  optionRow<RainSound>(
    ov.querySelector('.settings-rain')!,
    [
      ['off', '🔇', 'Sem som'],
      ['medio', '🌦️', 'Médio'],
      ['normal', '🌧️', 'Normal'],
    ],
    rain.get,
    rain.set,
  );
  document.body.appendChild(ov);
  return new Promise((resolve) => {
    const close = () => {
      ov.remove();
      resolve();
    };
    ov.querySelector('.settings-close')!.addEventListener('click', close);
    ov.addEventListener('pointerdown', (e) => {
      if (e.target === ov) close();
    });
  });
}

/** Gear button (under the portrait) opening the settings: monster difficulty. */
export function createSettingsButton(get: () => Difficulty, set: (d: Difficulty) => void, canOpen: () => boolean, onOpen: (open: boolean) => void): void {
  const btn = document.createElement('button');
  btn.className = 'gear-btn';
  btn.setAttribute('aria-label', 'Definições');
  btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#7c3aed" d="M19.4 13a7.5 7.5 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7.6 7.6 0 0 0-1.7-1L15 3.5h-4l-.4 2.5a7.6 7.6 0 0 0-1.7 1l-2.4-1-2 3.4 2 1.6a7.5 7.5 0 0 0 0 2l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 0 0 1.7 1l.4 2.5h4l.4-2.5a7.6 7.6 0 0 0 1.7-1l2.4 1 2-3.4zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z" transform="translate(-1 0)"/></svg>';
  document.body.appendChild(btn);
  btn.addEventListener('click', () => {
    btn.blur();
    if (!canOpen()) return;
    onOpen(true);
    const ov = document.createElement('div');
    ov.className = 'settings';
    const opts: [Difficulty, string, string][] = [
      ['zero', '🌈', 'Zero'],
    ['facil', '🐢', 'Fácil'],
      ['medio', '🙂', 'Médio'],
      ['dificil', '🔥', 'Difícil'],
    ];
    ov.innerHTML = '<div class="settings-box"><h2>Definições</h2><p>Monstros</p><div class="settings-opts"></div><button class="settings-close">OK</button></div>';
    const row = ov.querySelector('.settings-opts')!;
    const buttons = opts.map(([d, icon, label]) => {
      const b = document.createElement('button');
      b.innerHTML = `<span>${icon}</span>${label}`;
      if (get() === d) b.classList.add('on');
      b.addEventListener('click', () => {
        set(d);
        buttons.forEach((x) => x.classList.remove('on'));
        b.classList.add('on');
        void speak([label]);
      });
      row.appendChild(b);
      return b;
    });
    const close = () => {
      ov.remove();
      onOpen(false);
    };
    ov.querySelector('.settings-close')!.addEventListener('click', close);
    ov.addEventListener('pointerdown', (e) => {
      if (e.target === ov) close();
    });
    document.body.appendChild(ov);
  });
}

const bagStyle = document.createElement('style');
bagStyle.textContent = `
  .bag { position: fixed; left: 16px; top: 50%; transform: translateY(-50%); display: flex; flex-direction: column; gap: 10px; }
  .bag-item {
    position: relative; width: 70px; height: 70px; border: 0; border-radius: 22px; padding: 0; cursor: pointer;
    background: rgba(255,255,255,.92); box-shadow: 0 4px 12px rgba(0,0,0,.15); font-size: 38px; line-height: 70px;
    animation: pop .25s ease-out; touch-action: manipulation;
  }
  .bag-item:hover { transform: scale(1.06); }
  .bag-item:active { transform: scale(.94); }
  .bag-item.in-hand { box-shadow: 0 0 0 4px #22c55e, 0 4px 12px rgba(0,0,0,.15); }
  .bag-item.wearing { box-shadow: 0 0 0 4px #38bdf8, 0 4px 12px rgba(0,0,0,.15); }
  .bag-count {
    position: absolute; right: -6px; bottom: -6px; min-width: 28px; height: 28px; border-radius: 14px; padding: 0 6px;
    background: #7c3aed; color: #fff; font: 900 17px/28px system-ui, sans-serif; text-align: center;
  }
`;
document.head.appendChild(bagStyle);

/** Emoji per bag item kind (bought in the shops). */
export const BAG_ICONS: Record<string, string> = { pao: '🥖', gelado: '🍦', chocolate: '🍫', chupa: '🍭', [SUNGLASSES_KIND]: '🕶️' };
const BAG_NAMES: Record<string, string> = {
  pao: 'Pão',
  gelado: 'Gelado',
  chocolate: 'Chocolate',
  chupa: 'Chupa-chupa',
  [SUNGLASSES_KIND]: 'Óculos de sol',
};
/** Kinds kept in the bag as a single toggle (no stack count). */
const BAG_TOGGLE = new Set([SUNGLASSES_KIND]);

/**
 * Side bar (left) with what she has bought, and how many. Tap an item to use it
 * (sweets: she eats it; bread: she holds it, ready for the pigeons). Returns a refresh function.
 */
export function createBag(
  onUse: (kind: string) => void,
): (bag: Record<string, number>, inHand: string | null, wearing?: string | null) => void {
  const bar = document.createElement('div');
  bar.className = 'bag';
  document.body.appendChild(bar);
  const buttons = new Map<string, HTMLButtonElement>();
  return (bag, inHand, wearing = null) => {
    for (const kind of [...Object.keys(BAG_ICONS), ...itemKinds()]) {
      const n = bag[kind] ?? 0;
      let b = buttons.get(kind);
      if (n <= 0) {
        b?.remove();
        buttons.delete(kind);
        continue;
      }
      if (!b) {
        b = document.createElement('button');
        b.className = 'bag-item';
        const name = BAG_NAMES[kind] ?? itemDef(kind)?.name ?? kind;
        b.setAttribute('aria-label', name);
        b.innerHTML = `${BAG_ICONS[kind] ?? itemDef(kind)?.icon ?? '🎁'}<span class="bag-count"></span>`;
        b.addEventListener('mouseenter', () => void speak([name]));
        b.addEventListener('click', () => {
          b!.blur();
          onUse(kind);
        });
        // keep the order stable: pão, gelado, chocolate, chupa
        const order = [...Object.keys(BAG_ICONS), ...itemKinds()];
        const next = [...buttons.entries()].find(([k]) => order.indexOf(k) > order.indexOf(kind));
        bar.insertBefore(b, next ? next[1] : null);
        buttons.set(kind, b);
      }
      const count = b.querySelector('.bag-count') as HTMLElement;
      if (BAG_TOGGLE.has(kind)) {
        count.textContent = '';
        count.style.display = 'none';
      } else {
        count.style.display = '';
        count.textContent = String(n);
      }
      b.classList.toggle('in-hand', inHand === kind);
      b.classList.toggle('wearing', wearing === kind);
    }
  };
}
