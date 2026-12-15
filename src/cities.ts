/**
 * The journey: one city per level. 100 coins → travel to the next one.
 * Until the OSM worlds exist, each city is the placeholder world with its own seed and palette.
 */
export interface City {
  name: string;
  /** Spoken/displayed on arrival, e.g. "Chegámos a Roma!" */
  arrival: string;
  seed: number;
  sky: number;
  ground: number;
  road: number;
  buildings: number[];
  /**
   * The two last levels are special: 'usa' has no flights out (a rocket leaves from Cabo Canaveral),
   * 'moon' is the last level (craters, coins, comets and the place for the diamonds).
   * 'dino' = Season 2, level 1 (docs/season2.md): the dinosaur valley — no city, no airport (dino.ts + dinoplay.ts).
   * 'caves' = Season 2, level 2: the cave people (caves.ts + caveplay.ts).
   * 'meso' = Season 2, level 3: Mesopotâmia (meso.ts + mesoplay.ts).
   * 'egypt' = Season 2, level 4: Antigo Egito (egypt.ts + egyptplay.ts).
   * 'greece' = Season 2, level 5: Grécia Antiga (greece.ts + greeceplay.ts).
   * 'rome' = Season 2, level 6: Império Romano (rome.ts + romeplay.ts).
   * 'china' = Season 2, level 7: China imperial (china.ts + chinaplay.ts).
   * 'baghdad' = Season 2, level 8: a Idade de Ouro árabe, Bagdade (baghdad.ts + baghdadplay.ts).
   * 'viking' = Season 2, level 9: os Vikings (vikings.ts + vikingplay.ts).
   * 'medieval' = Season 2, level 10: a Idade Média, cavaleiros e castelos (medieval.ts + medievalplay.ts).
   */
  kind?: 'usa' | 'moon' | 'dino' | 'caves' | 'meso' | 'egypt' | 'greece' | 'rome' | 'china' | 'baghdad' | 'viking' | 'medieval';
  /** How the narrator names it as a destination ("…para os Estados Unidos"). Default: the name. */
  dest?: string;
}

export const COINS_PER_LEVEL = 100;
/**
 * Jewels she must gather ON the Moon before the stone circle accepts them: the target is fixed on her first arrival
 * as (jewels + diamonds she brought) + this number (Telmo, 2026-11-19: "+10 das que já tem"). Jewels respawn on the
 * Moon, so the game can never get stuck.
 */
export const MOON_EXTRA_JEWELS = 10;

export const CITIES: City[] = [
  { name: 'Porto', arrival: 'Vamos explorar o Porto!', seed: 7, sky: 0x8fd3ff, ground: 0x7ccf5b, road: 0xb8b2c4, buildings: [0xff8fab, 0xffc56e, 0x9be37a, 0x7ec8ff, 0xc9a4ff, 0xfff07a] },
  { name: 'Roma', arrival: 'Chegámos a Roma!', seed: 11, sky: 0xa8dcff, ground: 0x9ccf6a, road: 0xd8c7a8, buildings: [0xe9a46b, 0xf2c48d, 0xd9805f, 0xf7dcb1, 0xc96f4a] },
  { name: 'Madrid', arrival: 'Chegámos a Madrid!', seed: 13, sky: 0x9fd8ff, ground: 0xb5cf6a, road: 0xd6c9b5, buildings: [0xf3d9a4, 0xe8b07a, 0xffffff, 0xd98c5f, 0xf6e7c8] },
  { name: 'Londres', arrival: 'Chegámos a Londres!', seed: 17, sky: 0xc6d8e8, ground: 0x6fbf6a, road: 0xa9a9b8, buildings: [0xb5523b, 0xd9d2c5, 0x8a3b2b, 0xe94b3c, 0x5c6b7a] },
  { name: 'Paris', arrival: 'Chegámos a Paris!', seed: 19, sky: 0xb4dcff, ground: 0x86cf73, road: 0xcfc6bd, buildings: [0xf0e6d2, 0xe3d3b3, 0x9aa9c4, 0xffd6e0, 0xd8cbb0] },
  { name: 'Varsóvia', arrival: 'Chegámos a Varsóvia!', seed: 23, sky: 0xaed6f5, ground: 0x7fc76b, road: 0xbdb8c6, buildings: [0xf7c873, 0xe57373, 0x81c784, 0x64b5f6, 0xffb74d] },
  { name: 'Vilnius', arrival: 'Chegámos a Vilnius!', seed: 29, sky: 0xb9dcf2, ground: 0x7cc77a, road: 0xc2bcc9, buildings: [0xfff1c1, 0xf6b26b, 0xead1dc, 0xb6d7a8, 0xffe599] },
  { name: 'Moscovo', arrival: 'Chegámos a Moscovo!', seed: 31, sky: 0xc5e0f5, ground: 0xe8f0f5, road: 0xb0b4c4, buildings: [0xd32f2f, 0x388e3c, 0xfbc02d, 0x1976d2, 0xf5f5f5] },
  { name: 'Pequim', arrival: 'Chegámos a Pequim!', seed: 37, sky: 0xcfe3f0, ground: 0x8fc96b, road: 0xc7b9a6, buildings: [0xc62828, 0xffb300, 0x2e7d32, 0xd84315, 0xfdd835] },
  { name: 'Tóquio', arrival: 'Chegámos a Tóquio, no Japão!', seed: 59, sky: 0xbfe3ff, ground: 0x8fd27a, road: 0xb7b3c2, buildings: [0xffc2d9, 0xffffff, 0xd6336c, 0x74c0fc, 0xadb5bd, 0xb197fc] },
  { name: 'Rio de Janeiro', arrival: 'Chegámos ao Rio de Janeiro!', seed: 41, sky: 0x7fd0ff, ground: 0x5fcf5b, road: 0xf2e2b6, buildings: [0x00bfa5, 0xffeb3b, 0xff7043, 0x42a5f5, 0xffffff] },
  { name: 'Cidade do México', arrival: 'Chegámos à Cidade do México!', seed: 43, sky: 0x8fd0ff, ground: 0x9ccf5b, road: 0xd9c3a0, buildings: [0xff4081, 0x00bcd4, 0xffc107, 0x8bc34a, 0xff5722] },
  { name: 'Reiquiavique', arrival: 'Chegámos a Reiquiavique!', seed: 47, sky: 0xb3d4ec, ground: 0x9cc79a, road: 0xa7adb8, buildings: [0xe53935, 0x1e88e5, 0xfdd835, 0xffffff, 0x43a047] },
  { name: 'Nuuk', arrival: 'Chegámos a Nuuk, na Gronelândia!', seed: 53, sky: 0xc9e4f5, ground: 0xf1f6f9, road: 0xb9c3cc, buildings: [0xd50000, 0x2962ff, 0xffd600, 0x00c853, 0xffffff] },
  { name: 'Estados Unidos', dest: 'os Estados Unidos', kind: 'usa', arrival: 'Chegámos aos Estados Unidos!', seed: 61, sky: 0x8fcfff, ground: 0x86cf6a, road: 0xb9b9c4, buildings: [0xb22234, 0xffffff, 0x3c3b6e, 0xf2c14e, 0x9ad1f5] },
  { name: 'Lua', dest: 'a Lua', kind: 'moon', arrival: 'Chegámos à Lua!', seed: 67, sky: 0x05060f, ground: 0x9a9da6, road: 0x777a84, buildings: [0x8d9099] },
  // ---- Season 2 (docs/season2.md) — reached only through the time machine at the end of the Season 1 ----
  { name: 'Dinossauros', dest: 'o tempo dos dinossauros', kind: 'dino', arrival: 'Estamos no tempo dos dinossauros!', seed: 71, sky: 0xffcf96, ground: 0x5ca83c, road: 0xc9b48a, buildings: [0x8a6a44] },
  { name: 'Cavernas', dest: 'o tempo dos homens das cavernas', kind: 'caves', arrival: 'Estamos no tempo dos homens das cavernas!', seed: 73, sky: 0xc9dcef, ground: 0x7c9a6a, road: 0xa89a86, buildings: [0x8d8174] },
  { name: 'Mesopotâmia', dest: 'a Mesopotâmia', kind: 'meso', arrival: 'Estamos na Mesopotâmia!', seed: 79, sky: 0xf3dcb0, ground: 0xc9a46b, road: 0xb59a72, buildings: [0xd9b98a] },
  { name: 'Egito', dest: 'o Antigo Egito', kind: 'egypt', arrival: 'Estamos no Egito!', seed: 83, sky: 0xf8dfb0, ground: 0xe2c48a, road: 0xc9a46b, buildings: [0xf1e6cf] },
  { name: 'Grécia', dest: 'a Grécia Antiga', kind: 'greece', arrival: 'Estamos na Grécia Antiga!', seed: 89, sky: 0xbfe0ff, ground: 0xa9a467, road: 0xd9bf8c, buildings: [0xf3eee2] },
  { name: 'Roma Antiga', dest: 'o Império Romano', kind: 'rome', arrival: 'Estamos no Império Romano!', seed: 97, sky: 0xbcdcff, ground: 0x86a85a, road: 0x6b6b70, buildings: [0xe8c48f] },
  { name: 'China Antiga', dest: 'a China imperial', kind: 'china', arrival: 'Estamos na China imperial!', seed: 101, sky: 0xbfdcf5, ground: 0x7ca85a, road: 0xc2a878, buildings: [0x9a9a94] },
  { name: 'Bagdade', dest: 'a Idade de Ouro árabe', kind: 'baghdad', arrival: 'Estamos em Bagdade!', seed: 103, sky: 0xf6dcae, ground: 0xdcb985, road: 0xcfa676, buildings: [0xe6cfa3] },
  { name: 'Vikings', dest: 'o tempo dos vikings', kind: 'viking', arrival: 'Estamos no tempo dos vikings!', seed: 107, sky: 0x16223d, ground: 0xdfe7f2, road: 0x8a6a4a, buildings: [0x7a5233] },
  { name: 'Idade Média', dest: 'a Idade Média', kind: 'medieval', arrival: 'Estamos na Idade Média!', seed: 109, sky: 0x9fd0f5, ground: 0x7fae55, road: 0xb89a6e, buildings: [0xe9e0cc] },
];

/** Season 2 ages (no city, no airport): each has its own world, time machine, guide and creatures. */
export const isEraLevel = (c: City): boolean => c.kind === 'dino' || c.kind === 'caves' || c.kind === 'meso' || c.kind === 'egypt' || c.kind === 'greece' || c.kind === 'rome' || c.kind === 'china' || c.kind === 'baghdad' || c.kind === 'viking' || c.kind === 'medieval';

/** Levels of the Season 1 (Porto … Lua); the Season 2 levels follow them in CITIES. */
export const SEASON1_LEVELS = 16;
/** Index in CITIES of the Season 2 level 1 (Dinossauros). */
export const SEASON2_FIRST = SEASON1_LEVELS;
/**
 * The Season 2 is not published yet (Telmo decides when): it only opens on the dev server (localhost) or with
 * `?debug` — the end screen's time-machine button and the Season 2 entries of the test city picker.
 */
export const SEASON2_OPEN =
  (import.meta.env.DEV && typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) ||
  (typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug'));

/** Things a city does NOT have, so the cities are not all the same (Telmo, 2026-11-21). Nuuk: snow play instead of the fair (snowplay.ts). */
export type CityVenue = 'stadium' | 'bar' | 'pool' | 'fair' | 'concert' | 'scooter' | 'goal';
const CITY_WITHOUT: Record<string, CityVenue[]> = {
  Reiquiavique: ['stadium', 'bar'],
  Moscovo: ['pool', 'concert'],
  Tóquio: ['fair', 'bar'],
  Vilnius: ['concert'],
  'Rio de Janeiro': ['scooter'],
  Nuuk: ['fair', 'stadium', 'scooter'], // no scooter on the snow (Telmo, 2026-12-08)
  'Estados Unidos': ['concert', 'goal'], // a rodeo in the concert's place (rodeo.ts); no ball + goal (play.ts) nor football folk
};
export const cityHas = (city: City | string, v: CityVenue): boolean => !CITY_WITHOUT[typeof city === 'string' ? city : city.name]?.includes(v);

export function cityAt(level: number): City {
  return CITIES[Math.min(Math.max(level, 0), CITIES.length - 1)];
}
