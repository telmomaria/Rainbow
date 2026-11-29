import type { GameCtx } from './gamectx';

/**
 * Cartas da Mãe / do Pai (o carteiro entrega-as a partir de Paris).
 * Cada carta no saco tem um texto guardado em ctx.text(LIST_KEY): "variante@cidade" separados por "|",
 * pela ordem em que chegaram (a última é a que se lê / se deita fora / se põe no correio primeiro).
 * Cartas antigas sem texto guardado (saves de antes) recebem um texto feito na hora.
 */

export const LETTER_KIND = 'postal';
const LIST_KEY = 'letters';

/** Short PT-PT lines about the city the letter arrived in. */
const CITY_LINES: Record<string, string> = {
  Paris: 'Já viste a torre grandona de Paris? Acena-lhe por mim!',
  Varsóvia: 'Em Varsóvia, bom dia diz-se «dzień dobry». Experimenta!',
  Vilnius: 'Dizem que em Vilnius há coelhos. Conta-me se vires um!',
  Moscovo: 'Em Moscovo faz muito frio. Põe o cachecol!',
  Pequim: 'Em Pequim há uma muralha enorme. É maior que a nossa rua?',
  Tóquio: 'Em Tóquio come-se com pauzinhos. Consegues apanhar um bago de arroz?',
  'Rio de Janeiro': 'No Rio há praias lindas. Não te esqueças do chapéu!',
  'Cidade do México': 'No México há tacos deliciosos. Guarda um para mim!',
  Reiquiavique: 'Na Islândia há vulcões e gelo. Que terra tão engraçada!',
  Nuuk: 'Na Gronelândia há icebergues. Acena às baleias por mim!',
  'Estados Unidos': 'Que país tão grande! Vê se encontras a estátua com a tocha.',
  Lua: 'Na Lua salta-se muito alto. Não vás parar às estrelas!',
};

const GREETINGS = ['Olá, minha estrela!', 'Olá, meu raio de sol!', 'Olá, tesouro!', 'Olá, meu coração!'];

const EXTRAS = [
  'Come a fruta toda, está bem? Até a pera!',
  'Adivinha: o que disse o zero ao oito? Que cinto tão giro!',
  'O gato cá de casa tem saudades tuas. Disse miau duas vezes!',
  'Lava os dentes antes de dormir. Os dentes gostam de brilhar!',
  'Fiz bolo de chocolate. Guardei-te a fatia maior!',
  'Sabes porque é que o livro de matemática anda triste? Tem muitos problemas!',
  'Bebe água e dorme bem. Amanhã há mais aventuras!',
  'Hoje vi uma nuvem com a forma de um coelho. Lembrei-me logo de ti!',
];

const MOM_ENDS = ['Um abraço do tamanho do mundo,', 'Mil beijinhos,'];
const DAD_ENDS = ['Um abraço de urso,', 'Beijinhos e cócegas,'];

export interface Letter {
  /** 'Mãe' or 'Pai'. */
  from: string;
  /** Lines of the letter body (greeting first, signature last). */
  lines: string[];
}

/** The letter for variant `v` that arrived in `city`. */
export function letterText(v: number, city: string): Letter {
  const mom = v % 2 === 0;
  const k = Math.floor(v / 2);
  const cityLine = CITY_LINES[city] ?? `Como está ${city}? Conta-me tudo quando voltares!`;
  const end = (mom ? MOM_ENDS : DAD_ENDS)[k % 2];
  const from = mom ? 'Mãe' : 'Pai';
  return {
    from,
    lines: [GREETINGS[k % GREETINGS.length], cityLine, EXTRAS[k % EXTRAS.length], `${end} ${from}`],
  };
}

function readList(ctx: GameCtx): string[] {
  const s = ctx.text(LIST_KEY);
  return s ? s.split('|').filter(Boolean) : [];
}

/** A new letter has just arrived (the postman): remember its text. Returns it (for the spoken hint). */
export function newLetter(ctx: GameCtx): Letter {
  const v = Math.floor(Math.random() * 1000);
  const city = ctx.city();
  const list = readList(ctx);
  list.push(`${v}@${city}`);
  ctx.setText(LIST_KEY, list.slice(-20).join('|'));
  return letterText(v, city);
}

/** The letter on top (the newest one). `count` = letters in the bag; extra texts are dropped, missing ones invented. */
export function topLetter(ctx: GameCtx, count: number): Letter {
  const list = readList(ctx).slice(-Math.max(1, count));
  const top = list[list.length - 1];
  if (!top) return letterText(Math.floor(Math.random() * 1000), ctx.city());
  const at = top.indexOf('@');
  if (top.startsWith('R')) return replyText(top.slice(1, at) as OwnTo); // an answer to her own letter ("Ravos@Porto")
  return letterText(Number(top.slice(0, at)) || 0, top.slice(at + 1));
}

/** The top letter left the bag (posted / thrown away): forget its text; keep the list as long as the bag count. */
export function dropLetter(ctx: GameCtx, countAfter: number): void {
  const list = readList(ctx);
  list.pop();
  ctx.setText(LIST_KEY, countAfter > 0 ? list.slice(-countAfter).join('|') : '');
}

/* ------------------------------------------------------------------ her own letters (correios, postoffice.ts) */

/**
 * Letters she writes herself at the post office desk. While not sent, each envelope is an item `carta-minha` in her
 * bag and its text lives ONLY in localStorage (save.texts.myletters, JSON). When it is posted the text is forgotten
 * at once: only "who + when the answer arrives" is kept (save.texts.replies), never the body. Nothing is sent anywhere.
 */
export const OWN_LETTER_KIND = 'carta-minha';
const OWN_KEY = 'myletters';
const REPLY_KEY = 'replies';
/** Time until the answer can arrive (postman from Paris on, or the post office counter in any city). */
export const REPLY_AFTER_MS = 3 * 60_000;
export const OWN_MAX_CHARS = 200;

export type OwnTo = 'mae' | 'pai' | 'avos';
export interface OwnLetter {
  to: OwnTo;
  /** What she wrote (at most OWN_MAX_CHARS). */
  body: string;
  /** Stickers drawn on the paper (emoji, at most 4). */
  stickers: string;
}
export const OWN_TO: Record<OwnTo, { name: string; para: string; icon: string }> = {
  mae: { name: 'Mãe', para: 'para a mãe', icon: '👩' },
  pai: { name: 'Pai', para: 'para o pai', icon: '👨' },
  avos: { name: 'Avós', para: 'para os avós', icon: '👵👴' },
};
const isTo = (v: unknown): v is OwnTo => v === 'mae' || v === 'pai' || v === 'avos';

function readOwn(ctx: GameCtx): OwnLetter[] {
  try {
    const v = JSON.parse(ctx.text(OWN_KEY) || '[]') as unknown;
    if (!Array.isArray(v)) return [];
    return v
      .filter((l): l is OwnLetter => !!l && isTo((l as OwnLetter).to) && typeof (l as OwnLetter).body === 'string')
      .map((l) => ({ to: l.to, body: l.body.slice(0, OWN_MAX_CHARS), stickers: typeof l.stickers === 'string' ? l.stickers.slice(0, 16) : '' }));
  } catch {
    return [];
  }
}
function writeOwn(ctx: GameCtx, list: OwnLetter[]): void {
  ctx.setText(OWN_KEY, list.length ? JSON.stringify(list.slice(-10)) : '');
}

/** She folded a new letter into an envelope (the caller puts the item in her bag). */
export function addOwnLetter(ctx: GameCtx, l: OwnLetter): void {
  const list = readOwn(ctx);
  list.push({ to: l.to, body: l.body.slice(0, OWN_MAX_CHARS), stickers: l.stickers.slice(0, 16) });
  writeOwn(ctx, list);
}

/** Her newest unsent envelope (`count` = envelopes in the bag; a missing text = an empty letter to the grandparents). */
export function topOwnLetter(ctx: GameCtx, count: number): OwnLetter {
  const list = readOwn(ctx).slice(-Math.max(1, count));
  return list[list.length - 1] ?? { to: 'avos', body: '', stickers: '' };
}

/** The newest envelope was posted: forget its text for good and wait for the answer. Returns who it was for. */
export function sendOwnLetter(ctx: GameCtx, countAfter: number): OwnTo {
  const list = readOwn(ctx);
  const sent = list.pop();
  writeOwn(ctx, countAfter > 0 ? list.slice(-countAfter) : []);
  const to = sent?.to ?? 'avos';
  const pending = (ctx.text(REPLY_KEY) || '').split('|').filter(Boolean);
  pending.push(`${to}:${Date.now() + REPLY_AFTER_MS}`);
  ctx.setText(REPLY_KEY, pending.slice(-6).join('|'));
  return to;
}

const readyAt = (p: string): number => Number(p.split(':')[1]);

/** Is an answer to one of her letters ready to be handed over? */
export function replyReady(ctx: GameCtx): boolean {
  const now = Date.now();
  return (ctx.text(REPLY_KEY) || '').split('|').some((p) => readyAt(p) <= now);
}

/**
 * Hand over the first answer that is ready: it becomes a normal letter (LETTER_KIND, read / posted / thrown away
 * like the others). Call it right after giving her the LETTER_KIND item. Returns the answer, or null if none is ready.
 */
export function takeReply(ctx: GameCtx): Letter | null {
  const now = Date.now();
  const pending = (ctx.text(REPLY_KEY) || '').split('|').filter(Boolean);
  const i = pending.findIndex((p) => readyAt(p) <= now);
  if (i < 0) return null;
  const who = pending[i].split(':')[0];
  pending.splice(i, 1);
  ctx.setText(REPLY_KEY, pending.join('|'));
  const to: OwnTo = isTo(who) ? who : 'avos';
  const list = readList(ctx);
  list.push(`R${to}@${ctx.city()}`);
  ctx.setText(LIST_KEY, list.slice(-20).join('|'));
  return replyText(to);
}

/** The short answer from whoever got her letter. */
export function replyText(to: OwnTo): Letter {
  if (to === 'mae') {
    return { from: 'Mãe', lines: ['Olá, minha estrela!', 'Obrigada pela tua carta! Adorei.', 'Guardei-a na caixa dos tesouros.', 'Beijinhos, Mãe'] };
  }
  if (to === 'pai') {
    return { from: 'Pai', lines: ['Olá, meu raio de sol!', 'Obrigado pela tua carta! Adorei.', 'Pendurei-a no frigorífico.', 'Beijinhos, Pai'] };
  }
  return { from: 'Avós', lines: ['Olá, nosso tesouro!', 'Obrigada pela tua carta! Adorámos.', 'O avô já a leu três vezes!', 'Beijinhos, Avós'] };
}

/** Spoken title of a letter she opens. */
export function letterTitle(from: string): string {
  return from === 'Mãe' ? 'Carta da Mãe!' : from === 'Pai' ? 'Carta do Pai!' : 'Carta dos Avós!';
}

/** Spoken hint when a letter is handed to her ("É da tua mãe!"). */
export function letterFromPhrase(from: string): string {
  return from === 'Mãe' ? 'da tua mãe' : from === 'Pai' ? 'do teu pai' : 'dos teus avós';
}

/**
 * Hooks for the street props (mailbox, paper bins in props.ts), which are built without the game context.
 * Extras (extras.ts) fills them in once the game exists.
 */
export const letterHooks = {
  /** She has a letter (in her hand when `inHand`, else anywhere in the bag) and is free to use it. */
  has: (_inHand: boolean): boolean => false,
  /**
   * The letter leaves her (hand first, else the bag). Returns false if she has none.
   * `mode`: 'family' = only letters from Mãe/Pai (paper bins) · 'own' = only her own envelopes (post office counter)
   * · 'any' = her own envelope first, else a family letter (mailboxes).
   */
  take: (_inHand: boolean, _mode: 'family' | 'own' | 'any' = 'family'): boolean => false,
  /** Narrator lines for the letter just taken by take() (her own → "a caminho"; a family letter → the grandparents). */
  posted: (): string[] => ['A carta já vai a caminho!', 'Os avós vão ficar tão contentes!'],
  /** Narrator line, only if nothing else is being said. */
  say: (_lines: string[]): void => {},
};

/** Where the mailbox and the paper bins of this city stand (for the ?debug bridge). */
export const letterPlaces = { mailbox: null as [number, number] | null, bins: [] as [number, number][] };
