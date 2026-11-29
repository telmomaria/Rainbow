import { speak, stopSpeaking, tone } from './audio';
import { OWN_MAX_CHARS, OWN_TO, type OwnLetter, type OwnTo } from './letters';

/**
 * The writing sheet of the post office desk (correios, postoffice.ts) — the one place in the game with a real
 * writing screen, because writing a letter is the point. Big lined paper, a text box (physical keyboard or the
 * tablet's own keyboard), three recipients as pictures, four stickers, and two big buttons: ✉️ fold it · ✖ close.
 * The narrator says what to do; nothing has to be read. The text never leaves this device (see letters.ts).
 *
 * While it is open every key typed into it stays in it: keydown is stopped at the sheet, so the game's arrows /
 * Enter / Space never reach window (she doesn't walk, sit up or post). The caller hold()s the game around it.
 */

const STICKERS = ['❤️', '⭐', '🌸', '☀️'];

const style = document.createElement('style');
style.textContent = `
  .pad-view {
    position: fixed; inset: 0; z-index: 45; display: grid; place-items: center; overflow: auto;
    background: rgba(20, 12, 40, .6); animation: fadein .25s; padding: 8px;
  }
  .pad-paper {
    position: relative; width: min(94vw, 620px); max-height: calc(100dvh - 16px); overflow: auto; box-sizing: border-box;
    padding: 16px 22px 18px; border-radius: 12px; display: flex; flex-direction: column; gap: 10px;
    background: repeating-linear-gradient(#fffdf3 0 38px, #c9dcf5 38px 40px); background-position: 0 14px;
    box-shadow: 0 18px 50px rgba(0,0,0,.45); animation: letterOpen .45s ease-out;
    font: 700 24px/1.2 'Comic Sans MS', 'Segoe Print', 'Chalkboard SE', cursive, system-ui; color: #2b3a8c;
  }
  .pad-row { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; }
  .pad-to {
    min-width: 110px; padding: 6px 10px 4px; border-radius: 18px; border: 4px solid #d0bfff; background: #fff;
    font: inherit; font-size: 20px; color: #5f3dc4; cursor: pointer; display: flex; flex-direction: column; align-items: center;
    box-shadow: 0 3px 0 rgba(0,0,0,.12); touch-action: manipulation;
  }
  .pad-to .pad-face { font-size: 44px; line-height: 1.1; }
  .pad-to.on { border-color: #f03e8c; background: #fff0f6; transform: scale(1.08); }
  .pad-ask .pad-to { animation: padWiggle .5s; }
  @keyframes padWiggle { 25% { transform: rotate(-5deg); } 75% { transform: rotate(5deg); } }
  .pad-text {
    width: 100%; box-sizing: border-box; min-height: 150px; resize: none; border: 3px dashed #91a7ff; border-radius: 12px;
    background: rgba(255,255,255,.55); padding: 8px 12px; font: 700 28px/40px 'Comic Sans MS', 'Segoe Print', 'Chalkboard SE', cursive, system-ui;
    color: #2b3a8c; outline: none;
  }
  .pad-text:focus { border-color: #f03e8c; background: rgba(255,255,255,.8); }
  .pad-stick {
    width: 62px; height: 62px; border-radius: 50%; border: 3px solid #ffe066; background: #fff; font-size: 34px;
    cursor: pointer; touch-action: manipulation; padding: 0;
  }
  .pad-stick.on { border-color: #f59f00; background: #fff3bf; transform: scale(1.12); }
  .pad-decor { position: absolute; top: 6px; right: 12px; font-size: 30px; pointer-events: none; letter-spacing: 2px; }
  .pad-btn {
    width: 96px; height: 80px; border-radius: 22px; border: 0; font-size: 46px; cursor: pointer; touch-action: manipulation;
    box-shadow: 0 5px 0 rgba(0,0,0,.18);
  }
  .pad-btn:active { transform: translateY(3px); box-shadow: 0 2px 0 rgba(0,0,0,.18); }
  .pad-send { background: #8ce99a; }
  .pad-close { background: #ffc9c9; }
`;
document.head.appendChild(style);

/** Opens the sheet. Resolves the folded letter, or null if she closed it. */
export function openLetterPad(): Promise<OwnLetter | null> {
  const ov = document.createElement('div');
  ov.className = 'pad-view';
  const paper = document.createElement('div');
  paper.className = 'pad-paper';
  ov.appendChild(paper);

  const decor = document.createElement('div');
  decor.className = 'pad-decor';
  paper.appendChild(decor);

  // who is it for: three pictures (the narrator says the name)
  const toRow = document.createElement('div');
  toRow.className = 'pad-row';
  paper.appendChild(toRow);
  let to: OwnTo | null = null;
  const toBtns = new Map<OwnTo, HTMLButtonElement>();
  for (const k of ['mae', 'pai', 'avos'] as OwnTo[]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pad-to';
    b.setAttribute('aria-label', OWN_TO[k].name);
    const face = document.createElement('span');
    face.className = 'pad-face';
    face.textContent = OWN_TO[k].icon;
    b.append(face, OWN_TO[k].name);
    b.addEventListener('click', () => {
      to = k;
      for (const [kk, bb] of toBtns) bb.classList.toggle('on', kk === k);
      tone(784, 0, 0.1, 'triangle', 0.06);
      say([`${cap(OWN_TO[k].para)}!`]);
      area.focus();
    });
    toBtns.set(k, b);
    toRow.appendChild(b);
  }

  const area = document.createElement('textarea');
  area.className = 'pad-text';
  area.maxLength = OWN_MAX_CHARS;
  area.rows = 4;
  area.setAttribute('aria-label', 'A tua carta');
  area.spellcheck = false;
  area.autocomplete = 'off';
  paper.appendChild(area);

  // stickers to decorate (shown in the corner of the paper)
  const stickRow = document.createElement('div');
  stickRow.className = 'pad-row';
  paper.appendChild(stickRow);
  const chosen = new Set<string>();
  for (const s of STICKERS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pad-stick';
    b.textContent = s;
    b.addEventListener('click', () => {
      if (chosen.has(s)) chosen.delete(s);
      else chosen.add(s);
      b.classList.toggle('on', chosen.has(s));
      decor.textContent = STICKERS.filter((x) => chosen.has(x)).join('');
      tone(chosen.has(s) ? 1175 : 523, 0, 0.1, 'sine', 0.06);
      area.focus();
    });
    stickRow.appendChild(b);
  }

  const btnRow = document.createElement('div');
  btnRow.className = 'pad-row';
  paper.appendChild(btnRow);
  const send = document.createElement('button');
  send.type = 'button';
  send.className = 'pad-btn pad-send';
  send.textContent = '✉️';
  send.setAttribute('aria-label', 'Dobrar a carta');
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'pad-btn pad-close';
  close.textContent = '✖';
  close.setAttribute('aria-label', 'Fechar');
  btnRow.append(close, send);

  // keys typed here stay here: the game (arrows, Enter, Space…) never sees them
  ov.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') finish(null);
  });
  ov.addEventListener('keyup', (e) => e.stopPropagation());
  // a tap on the dark backdrop just puts the caret back in the paper
  ov.addEventListener('pointerdown', (e) => {
    if (e.target === ov) {
      e.preventDefault();
      area.focus();
    }
  });

  document.body.appendChild(ov);
  setTimeout(() => area.focus(), 60);
  tone(2600, 0, 0.03, 'square', 0.02);
  say(['Escreve a tua carta!', 'Para quem é?']);

  let done: ((v: OwnLetter | null) => void) | null = null;
  const finish = (v: OwnLetter | null): void => {
    if (!done) return;
    const d = done;
    done = null;
    stopSpeaking();
    ov.remove();
    d(v);
  };
  close.addEventListener('click', () => finish(null));
  send.addEventListener('click', () => {
    const body = area.value.trim().slice(0, OWN_MAX_CHARS);
    if (!body.trim()) {
      say(['Escreve a tua carta!']);
      area.focus();
      return;
    }
    if (!to) {
      toRow.classList.remove('pad-ask');
      void toRow.offsetWidth; // restart the wiggle
      toRow.classList.add('pad-ask');
      say(['Para quem é?']);
      return;
    }
    finish({ to, body, stickers: STICKERS.filter((x) => chosen.has(x)).join('') });
  });
  return new Promise((resolve) => (done = resolve));
}

function say(lines: string[]): void {
  stopSpeaking();
  void speak(lines);
}

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
