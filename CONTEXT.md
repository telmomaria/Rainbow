# CONTEXT — Rainbow

> Substituído a 2026-12-09 (#SEP). Uma só janela: sem LINEAGE.
> Ler com [ROADMAP.md](ROADMAP.md) · [CLAUDE.md](CLAUDE.md) · [docs/matriz-cidades.md](docs/matriz-cidades.md) · [docs/season2.md](docs/season2.md) · [memory/MEMORY.md](memory/MEMORY.md).

## O que é

Jogo 3D no browser para crianças de 7–8 anos (PT-PT, a lançar internacionalmente). 27 personagens originais,
moedas/joias, perguntas faladas, situações por movimento. **Season 1 = 16 níveis** (Porto → … → Nuuk → EUA → Lua) e termina
no ecrã "Parabéns! Chegaste ao fim! · Brevemente: Rainbow 2". **Season 2 (história do mundo, 21 níveis): níveis 1–3 feitos (Dinossauros, Cavernas, Mesopotâmia), só em testes.**

## Publicado

- **https://rainbow-alpha-liard.vercel.app/** (Vercel, deploy a cada push para `main`). Publicado = `origin/main` = `4cbbce7` (Season 2 níveis 1–2). **Local 2 commits à frente, sem push:** `cf6a809` (correções S2) + `e6a725b` (nível 3).
- A Season 2 está no código publicado mas **fechada** (`SEASON2_OPEN`): no site só aparece com `?debug`.
- Registo de visitas: `api/visit.js` → Vercel Blob; `npm run ips` → `ip.txt` (gitignored). Rever antes de divulgar.

## What works

- **Season 1** (2026-12-07/08): ex-líbris em todas as cidades, 0 sobreposições (`claims.ts`), Lua → máquina do tempo → ecrã final.
  Teste das 16 cidades (`C:/tmp/rqa/smoke.mjs`) passou depois de todas as mudanças desta sessão, 0 erros.
- **Season 2 — nível 1 Dinossauros** (`CITIES[16]`, `kind: 'dino'`; dino.ts · dinoplay.ts · dino-models.ts): vale, Pipo (guia +
  14 perguntas), velocirraptores (fogem quando ela pára), ninho + 3 ovos perdidos (+3), fósseis (+2), pegadas gigantes até à cascata,
  fruta grátis → o tricerátopo deixa-a subir, tiranossauro a dormir com o dente (sleeper), géiser, cascata (energia), pterossauro.
- **Season 2 — nível 2 Cavernas** (`CITIES[17]`, `kind: 'caves'`; caves.ts · caveplay.ts): acampamento da família de peles (caçador,
  mãe com cesto de bagas +2 e colares 3, avô com histórias, crianças, tambor), fogueira (bater pedras; lobos têm medo), peixe
  assado, gruta pintada (4 pinturas = +3), rio de pesca, Nara (guia + 13 perguntas), lobos. Ela veste peles (`Character.setEra`). **Desde `cf6a809`:** a família vive em grutas numa parede de rocha com fogo à porta (`CLIFF`, `buildCliff`), sem tipis nem franjas.
- **Season 2 — nível 3 Mesopotâmia** (`CITIES[18]`, `kind: 'meso'`; meso.ts · mesoplay.ts, `e6a725b`): cidade de tijolo de barro, Eufrates com barcos de juncos, zigurate (sobe-se, jogo real de Ur no cimo), oficina da roda (tronco que rola), escola dos escribas (cuneiforme +2), oleiro (+2/pote), comporta → campos verdes (+3), carroça do burro (2), mercado (tâmaras 1 / pão 2), pastor + ovelhas. Tesouro difícil = **apanhar o ladrão** que roubou a tábua de barro (foge a 6,1 m/s, cansa-se ~12 s). Guia **Kiri** (13 perguntas), roupa `era-sumeria`, ladrões do mercado (`look: 'thief'`, falam).
- **Partilhado entre épocas:** `eramachine.ts` (máquina do tempo: lanche, o que falta, **salto para a época seguinte**: −100,
  os tesouros ficam na máquina, vórtice de timewarp.ts) · guia `DinoGuide` + `GuideLook` (Pipo / Nara) · `Monsters` `look`
  raptor/wolf + `fear` · fila de falas `tell` (espera pelo silêncio, nunca perde) · `weather.setTimeless`.
- **Tesouros = 2 à vista + 1 difícil por época** (`cf6a809`): objetivo dito à chegada + contador no canto (`Hud.setTreasures`); difícil = macaquinho do chinês (`sleeper.ts`: tiranossauro, urso-das-cavernas) ou, na Mesopotâmia, o ladrão. Fruta grátis (dá-se ao tricerátopo).
- **Moedas normais em todas as épocas** (Telmo). O aspeto de conchas ficou no código, sem uso.
- Entrada: botão "🌀 Season 2 (testes)" no ecrã final, ou Definições → Season 2 → 1/2/3 (a máquina das Cavernas já salta para a Mesopotâmia). **Só com `SEASON2_OPEN`** (localhost dev / `?debug`).

## What's broken / not verified

- **Nada de áudio foi ouvido** (browser de testes sem som): vozes do Pipo/Nara/Kiri, uivos, guinchos, géiser, zurro, ovelhas, pronúncia "Cavérnas".
- **fps num tablet nunca medidos** — vales da Season 2 têm muitos fetos/pinheiros/sprites; Casa da Música deu 15–19 fps.
- A câmara atravessa rochas/fetos (na gruta e na cascata vê-se rocha por dentro). Uma pessoa no acampamento pareceu inclinada numa captura (não investigado).
- O Telmo jogou os níveis 1–2 (2 rondas de pedidos, todos feitos: pegadas, máquina, tesouros, fruta grátis, T. rex, grutas). **Nível 3 nunca jogado por ele**; a dificuldade do ladrão só foi medida por um bot (14 s a correr direito a ele).

## Top pending

1. **Telmo:** joga a Mesopotâmia (Definições → Season 2 → 3) e valida: ladrão (difícil demais/de menos?), nome "Kiri", roupa suméria, os 3 tesouros (roda · jogo real de Ur · tábua de barro). Depois "faz push" (`cf6a809` + `e6a725b`).
2. Decidir se a Season 2 se abre a todos (tirar `SEASON2_OPEN`).
3. Season 2 nível 4 (Antigo Egito) — molde: `<era>.ts` (mundo) + `<era>play.ts` + `GuideLook` + `isEraLevel` + `CITIES` + perguntas `city` + roupa `era-*`.
4. Medir fps num tablet; ouvir o som (S1 e S2).
5. Nome do jogo + marcas/domínios; rever o registo de IPs antes de divulgar.

## Quick references

- **Dev:** `npm run dev` → http://localhost:1234 · QA: `?debug`, `?hour=12`, `?weather=clear`, `?folk=<id>`, `?noclaims`
- QA events (só `?debug`): `rainbow-level` (0–18; 16 Dinossauros, 17 Cavernas, 18 Mesopotâmia), `rainbow-era` {arts|reset} (época atual), `rainbow-dino`,
  `rainbow-coins`, `rainbow-teleport`, `rainbow-finish`… Debug: `dataset.debug` → `dino` (estado da época, também nas Cavernas).
- Browser QA: `node C:/Users/TelmoSilva/.claude/skills/browser-automation/browser.mjs "<url>" --script <file>`; scripts em `C:/tmp/rqa/`
  (smoke.mjs = 16 cidades; dino1–5.mjs; cave1–3.mjs; meso*.mjs). Nos scripts da S2, responder ao quiz do guia (ver `poke` em cave3.mjs) senão tudo para.
- O QA local escreve no `ip.txt` (HeadlessChrome) — `sed -i '/HeadlessChrome/d' ip.txt` no fim. `Rainbow.code-workspace` untracked — não commitar.
- Não há Python nesta máquina: edições com Edit / node scripts. Push: só com "faz push" explícito.
