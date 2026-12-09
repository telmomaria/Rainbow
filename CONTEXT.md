# CONTEXT — Rainbow

> Substituído a 2026-12-08 (2.º #SEP do dia). Uma só janela: sem LINEAGE.
> Ler com [ROADMAP.md](ROADMAP.md) · [CLAUDE.md](CLAUDE.md) · [docs/matriz-cidades.md](docs/matriz-cidades.md) · [docs/season2.md](docs/season2.md) · [memory/MEMORY.md](memory/MEMORY.md).

## O que é

Jogo 3D no browser para crianças de 7–8 anos (PT-PT, a lançar internacionalmente). 27 personagens originais,
moedas/joias, perguntas faladas, situações por movimento. **Season 1 = 16 níveis** (Porto → … → Nuuk → EUA → Lua) e termina
no ecrã "Parabéns! Chegaste ao fim! · Brevemente: Rainbow 2". **Season 2 (história do mundo, 21 níveis): níveis 1 e 2 feitos, só em testes.**

## Publicado

- **https://rainbow-alpha-liard.vercel.app/** (Vercel, deploy a cada push para `main`). Publicado = `d5f0e86`; `origin/main` = `c475059` (só docs).
- **Tudo o que está abaixo sobre a Season 2 NÃO está em commit** (working tree): à espera de "faz commit" / "faz push" do Telmo.
- Registo de visitas: `api/visit.js` → Vercel Blob; `npm run ips` → `ip.txt` (gitignored). Rever antes de divulgar.

## What works

- **Season 1** (2026-12-07/08): ex-líbris em todas as cidades, 0 sobreposições (`claims.ts`), Lua → máquina do tempo → ecrã final.
  Teste das 16 cidades (`C:/tmp/rqa/smoke.mjs`) passou depois de todas as mudanças desta sessão, 0 erros.
- **Season 2 — nível 1 Dinossauros** (`CITIES[16]`, `kind: 'dino'`; dino.ts · dinoplay.ts · dino-models.ts): vale, Pipo (guia +
  14 perguntas), velocirraptores (fogem quando ela pára), ninho + 3 ovos perdidos (+3), fósseis (+2), pegadas gigantes até à cascata,
  volta de tricerátopo (2), fruta (1) para os dinossauros, géiser, cascata (energia), pterossauro.
- **Season 2 — nível 2 Cavernas** (`CITIES[17]`, `kind: 'caves'`; caves.ts · caveplay.ts): acampamento da família de peles (caçador,
  mãe com cesto de bagas +2 e colares 3, avô com histórias, crianças, tambor), fogueira (bater pedras; lobos têm medo), peixe
  assado, gruta pintada (4 pinturas = +3), rio de pesca, Nara (guia + 13 perguntas), lobos. Ela veste peles (`Character.setEra`).
- **Partilhado entre épocas:** `eramachine.ts` (máquina do tempo: lanche, o que falta, **salto para a época seguinte**: −100,
  os tesouros ficam na máquina, vórtice de timewarp.ts) · guia `DinoGuide` + `GuideLook` (Pipo / Nara) · `Monsters` `look`
  raptor/wolf + `fear` · fila de falas `tell` (espera pelo silêncio, nunca perde) · `weather.setTimeless`.
- **Tesouros = 3 por época, à vista, com brilhos dourados, apanham-se só de lá chegar** (pedido do Telmo: "é complicado").
- **Moedas normais em todas as épocas** (Telmo). O aspeto de conchas ficou no código, sem uso.
- Entrada: botão "🌀 Season 2 (testes)" no ecrã final, ou Definições → Season 2 → 1/2. **Só com `SEASON2_OPEN`** (localhost dev / `?debug`).

## What's broken / not verified

- **Nada de áudio foi ouvido** (browser de testes sem som): vozes do Pipo/Nara (chirp), uivos, guinchos, géiser, pronúncia "Cavérnas".
- **fps num tablet nunca medidos** — vales da Season 2 têm muitos fetos/pinheiros/sprites; Casa da Música deu 15–19 fps.
- A câmara atravessa rochas/fetos (na gruta e na cascata vê-se rocha por dentro). Uma pessoa no acampamento pareceu inclinada numa captura (não investigado).
- Só o Telmo jogou a Season 2 (reportou 3 coisas, todas corrigidas e testadas: pegadas, máquina, tesouros); falta validar o resto.

## Top pending

1. **Telmo:** joga Dinossauros + Cavernas e valida; decide commit/push e se a Season 2 se publica (tirar `SEASON2_OPEN`).
2. Decisões tomadas sem o Telmo (docs/season2.md): fruta a 1 moeda · quais os 3 tesouros das Cavernas · tesouros ficam na máquina · bagas 2/mão-cheia · sem roupa de época nos dinossauros.
3. Season 2 nível 3 (Mesopotâmia) — o mesmo molde: `<era>.ts` (mundo) + `<era>play.ts` + `GuideLook` + `isEraLevel` + `CITIES`.
4. Medir fps num tablet; ouvir o som (S1 e S2).
5. Nome do jogo + marcas/domínios; rever o registo de IPs antes de divulgar.

## Quick references

- **Dev:** `npm run dev` → http://localhost:1234 · QA: `?debug`, `?hour=12`, `?weather=clear`, `?folk=<id>`, `?noclaims`
- QA events (só `?debug`): `rainbow-level` (0–17; 16 Dinossauros, 17 Cavernas), `rainbow-era` {arts|reset} (época atual), `rainbow-dino`,
  `rainbow-coins`, `rainbow-teleport`, `rainbow-finish`… Debug: `dataset.debug` → `dino` (estado da época, também nas Cavernas).
- Browser QA: `node C:/Users/TelmoSilva/.claude/skills/browser-automation/browser.mjs "<url>" --script <file>`; scripts em `C:/tmp/rqa/`
  (smoke.mjs = 16 cidades; dino1–5.mjs; cave1–3.mjs). Nos scripts da S2, responder ao quiz do guia (ver `poke` em cave3.mjs) senão tudo para.
- O QA local escreve no `ip.txt` (HeadlessChrome) — `sed -i '/HeadlessChrome/d' ip.txt` no fim. `Rainbow.code-workspace` untracked — não commitar.
- Não há Python nesta máquina: edições com Edit / node scripts. Push: só com "faz push" explícito.
