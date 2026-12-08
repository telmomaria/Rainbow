/** Speech (pt-PT) and tiny synthesized sound effects — no audio files needed. */

/** Narrator (questions, travel): a friendly female pt-PT voice. */
let voice: SpeechSynthesisVoice | null = null;
/** Creatures: a male pt-PT voice when the system has one, else the narrator voice pitched way down. */
let monsterVoice: SpeechSynthesisVoice | null = null;
let monsterIsMale = false;

// Browsers don't expose a voice's gender, so go by known voice names.
// pt-PT: Edge ships "Microsoft Duarte Online (Natural)" (male) and Raquel/Fernanda (female);
// Windows itself only installs "Microsoft Helia" (female).
const MALE_PT_PT = /duarte|cristiano|joaquim|tiago/i;
const MALE_PT = /duarte|cristiano|antonio|antónio|daniel|fabio|fábio|julio|júlio|donato|humberto|nicolau|valerio|valério/i;
const FEMALE = /helia|raquel|fernanda|francisca|luciana|maria|joana|female|feminin/i;

function pickVoice(): void {
  const voices = speechSynthesis.getVoices();
  const ptPT = voices.filter((v) => v.lang.toLowerCase().replace('_', '-') === 'pt-pt');
  const pt = voices.filter((v) => v.lang.toLowerCase().startsWith('pt'));
  voice =
    ptPT.find((v) => FEMALE.test(v.name)) ??
    ptPT.find((v) => !MALE_PT.test(v.name)) ??
    ptPT[0] ??
    pt.find((v) => !MALE_PT.test(v.name)) ??
    pt[0] ??
    null;
  const male = ptPT.find((v) => MALE_PT_PT.test(v.name)) ?? ptPT.find((v) => MALE_PT.test(v.name)) ?? null;
  monsterIsMale = male !== null;
  monsterVoice = male ?? voice;
}

/** Which voices were chosen (for the ?debug bridge). */
export function voiceInfo(): { narrator: string | null; monster: string | null; monsterIsMale: boolean } {
  return { narrator: voice?.name ?? null, monster: monsterVoice?.name ?? null, monsterIsMale };
}

if ('speechSynthesis' in window) {
  pickVoice();
  speechSynthesis.addEventListener('voiceschanged', pickVoice);
}

/**
 * Tabela de pronúncia: palavras que a voz pt-PT lê mal, trocadas só no que vai para a voz
 * (o texto no ecrã e o spokenLog ficam iguais). Para acrescentar uma palavra: mais uma linha [regex, grafia].
 */
const PRONOUNCE: [RegExp, string][] = [
  // "ex-líbris" diz-se [eiks-líbris]: "eiks" (k explícito, sem hífen) evita o "ex" lido como [ɐjʃ]/[ɛʃ].
  [/\bex[\s-]?l[ií]bris\b/gi, 'eiks líbris'],
  // "Juntaste" diz-se [juntáste] (tónica no "tas"); o $1 guarda o J/j tal como estava.
  [/\b(j)untaste\b/gi, '$1untáste'],
  // "Vilnius" diz-se [Vílnius] (tónica no "Vil"); o $1 guarda o V/v tal como estava.
  [/\b(v)ilnius\b/gi, '$1ílnius'],
  // "Leonardo da Vinci" diz-se [Leonardo Dá Vínci].
  [/\bda\s+vinci\b/gi, 'Dá Vínci'],
];

/** O texto tal como deve ser dito pela voz (aplica a tabela PRONOUNCE). */
export function forSpeech(text: string): string {
  return PRONOUNCE.reduce((t, [re, say]) => t.replace(re, say), text);
}

/** A creature's taunt: low funny voice; skipped if anything is already being said. */
export function taunt(text: string): void {
  if (!('speechSynthesis' in window) || speechSynthesis.speaking || speechSynthesis.pending) return;
  spokenLog.push(text);
  const u = new SpeechSynthesisUtterance(forSpeech(text));
  u.lang = 'pt-PT';
  if (monsterVoice) u.voice = monsterVoice;
  // a real male voice only needs a little growl; a female fallback needs the lowest pitch to sound like a big creature
  u.rate = monsterIsMale ? 1.05 : 0.9;
  u.pitch = monsterIsMale ? 0.6 : 0;
  speechSynthesis.speak(u);
}

/** Birds / small animals: high funny voice; skipped if anything is already being said. */
export function chirp(lines: string | string[], pitch = 1.65): void {
  if (!('speechSynthesis' in window) || speechSynthesis.speaking || speechSynthesis.pending) return;
  const list = Array.isArray(lines) ? lines : [lines];
  spokenLog.push(...list);
  for (const text of list) {
    const u = new SpeechSynthesisUtterance(forSpeech(text));
    u.lang = 'pt-PT';
    if (voice) u.voice = voice;
    u.rate = 1.1;
    u.pitch = pitch;
    speechSynthesis.speak(u);
  }
}

/** Every line handed to speech, in order (read by the ?debug QA bridge). */
export const spokenLog: string[] = [];

/** Questions and their answers are read slower than everything else, so a 7-year-old can follow them. */
export const QUESTION_RATE = 0.75;

/** Languages that can be spoken (foreign words in the questions are said in their own language). */
export type SpeechLang = 'pt' | 'en' | 'fr' | 'es';
/** A line in a given language (plain strings use speak()'s default language). */
export type SpokenLine = string | { text: string; lang: SpeechLang };

const BCP47: Record<SpeechLang, string> = { pt: 'pt-PT', en: 'en-GB', fr: 'fr-FR', es: 'es-ES' };

/** A voice for a foreign language: same-region female first, then any voice of that language. */
function foreignVoice(lang: Exclude<SpeechLang, 'pt'>): SpeechSynthesisVoice | null {
  const tag = BCP47[lang].toLowerCase();
  const voices = speechSynthesis.getVoices();
  const all = voices.filter((v) => v.lang.toLowerCase().startsWith(lang));
  const region = all.filter((v) => v.lang.toLowerCase().replace('_', '-') === tag);
  const fem = (v: SpeechSynthesisVoice) => FEMALE.test(v.name) || /hazel|susan|libby|sonia|julie|denise|elvira|helena|laura|eloise/i.test(v.name);
  return region.find(fem) ?? region[0] ?? all.find(fem) ?? all[0] ?? null;
}

/** Foreign words that may show up as answers: said in their own language. */
const FOREIGN_WORDS: Record<string, SpeechLang> = {
  bonjour: 'fr', merci: 'fr', 'au revoir': 'fr', bonsoir: 'fr',
  hello: 'en', 'good morning': 'en', 'thank you': 'en', goodbye: 'en',
  hola: 'es', gracias: 'es', 'buenos días': 'es', adiós: 'es',
};

/** The language a single word/answer should be said in, given the surrounding language. */
export function wordLang(text: string, fallback: SpeechLang = 'pt'): SpeechLang {
  return FOREIGN_WORDS[text.trim().toLowerCase().replace(/[!?.]+$/, '')] ?? fallback;
}

/**
 * Speak a sequence of sentences; resolves when finished (or immediately if speech is unavailable).
 * `lang` is the default language of plain-string lines ('en' = the English questions); a line given as
 * `{ text, lang }` is said in its own language (e.g. "Bonjour" in French inside a Portuguese question).
 */
export function speak(lines: SpokenLine[], rate = 0.95, lang: SpeechLang = 'pt'): Promise<void> {
  if (!('speechSynthesis' in window)) return Promise.resolve();
  speechSynthesis.cancel();
  const items = lines.map((l) => (typeof l === 'string' ? { text: l, lang } : l));
  spokenLog.push(...items.map((l) => l.text));
  return new Promise((resolve) => {
    // Safety net: some browsers never fire onend (missing voice, Chrome quirks) — never block the game on it.
    const chars = items.reduce((n, l) => n + l.text.length, 0);
    setTimeout(resolve, 2500 + (chars * 110) / rate);
    items.forEach(({ text, lang: lg }, i) => {
      const u = new SpeechSynthesisUtterance(forSpeech(text));
      u.lang = BCP47[lg];
      if (lg === 'pt') {
        if (voice) u.voice = voice;
      } else {
        const fv = foreignVoice(lg);
        if (fv) u.voice = fv;
      }
      u.rate = rate;
      u.pitch = 1.1;
      if (i === items.length - 1) {
        u.onend = () => resolve();
        u.onerror = () => resolve();
      }
      speechSynthesis.speak(u);
    });
  });
}

export function stopSpeaking(): void {
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

let ctx: AudioContext | null = null;

/** Browsers only allow audio after a user gesture: create/resume the context on the first one. */
function unlockAudio(): void {
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
}
for (const ev of ['pointerdown', 'keydown'] as const) window.addEventListener(ev, unlockAudio, { capture: true });

/** Play one synthesized note (silent until the first user gesture). start/dur in seconds. */
export function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', gain = 0.15): void {
  if (!ctx || ctx.state !== 'running') return; // not unlocked yet: stay silent rather than warn
  const t = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur);
}

export const sfx = {
  coin: () => {
    tone(988, 0, 0.08, 'square', 0.08);
    tone(1319, 0.07, 0.15, 'square', 0.08);
  },
  jewel: () => [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, i * 0.07, 0.2, 'triangle')),
  right: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.1, 0.25, 'triangle')),
  bonk: () => {
    tone(180, 0, 0.15, 'square', 0.12);
    tone(120, 0.08, 0.25, 'sawtooth', 0.08);
  },
  travel: () => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, i * 0.12, 0.35, 'triangle')),
  wrong: () => {
    tone(392, 0, 0.25, 'sine');
    tone(330, 0.2, 0.35, 'sine');
  },
};

/** The shared AudioContext once the first user gesture unlocked it (null before) — for ambient sounds. */
export function audioContext(): AudioContext | null {
  return ctx && ctx.state === 'running' ? ctx : null;
}
