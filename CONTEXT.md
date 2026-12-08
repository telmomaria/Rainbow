# CONTEXT — Rainbow

> Substituído a 2026-12-08 (#SEP). Uma só janela: sem LINEAGE.
> Ler com [ROADMAP.md](ROADMAP.md) · [CLAUDE.md](CLAUDE.md) · [docs/matriz-cidades.md](docs/matriz-cidades.md) · [docs/season2.md](docs/season2.md) · [memory/MEMORY.md](memory/MEMORY.md).

## O que é

Jogo 3D no browser para crianças de 7–8 anos (PT-PT, a lançar internacionalmente). 27 personagens originais,
moedas/joias, perguntas faladas, situações por movimento. **16 níveis** (Porto → … → Nuuk → EUA → Lua). Na Lua junta
10 joias, a máquina do tempo aparece e o jogo **termina** no ecrã "Parabéns! Chegaste ao fim! · Brevemente: Rainbow 2".

## Publicado

- **https://rainbow-alpha-liard.vercel.app/** (Vercel, deploy a cada push para `main`). HEAD = `origin/main` = `d5f0e86` (2026-12-08).
- Registo de visitas: `api/visit.js` → Vercel Blob; `npm run ips` → `ip.txt` (gitignored). Rever antes de divulgar.

## What works (2026-12-07/08)

- **Ex-líbris** em todas as cidades, com os novos: Roma (Coliseu, Escadaria), Porto (Ponte D. Luís, Carmo, Casa da Música),
  Paris (Arco do Triunfo, Gioconda, Versailles), Pequim (Palácio Imperial), EUA (Niagara Falls), Lua (Apollo 11, Neil Armstrong
  e Buzz Aldrin com perguntas). Nomes reais na voz; pronúncias em `PRONOUNCE` (audio.ts).
- **Sem sobreposições** (`src/claims.ts`, 0 pares nas 16 cidades). Clique numa pessoa = faz a ação.
- **Lua:** máquina escondida → antena (10 joias apanhadas na Lua; 2 em dev) → vento destapa → ela entra → ecrã final.
- **Season 2:** só o documento (21 níveis) + transição vórtex **só em dev/localhost** (botão no ecrã final). Bloqueada em produção.

## What's broken / not verified

- **Nada de áudio foi ouvido** (o browser de testes não tem som): vozes/pronúncias novas, nomes em inglês, risos "A-A-A-A",
  Casa da Música, violinista, contagem da corrida, sons da transição.
- **fps num tablet nunca medidos** — Casa da Música deu 15–19 fps no browser de testes (risco).
- Clique nas personagens de rua só verificado no riacho; corrida de 30 m só testada em Roma; 10 joias em produção só por leitura do código.
- Pequim tem 2 paragens de autocarro (a 3.ª não cabe). "Que cansaço!…" pode soar na Lua com energia 0.

## Top pending

1. Telmo joga a versão publicada e ouve o som; lista o que afinar.
2. Medir fps num tablet (Casa da Música, Nuuk nevada, personagens novas).
3. Escolher o nome do jogo (Hello Mundo / Rainbow Atlas / Rainbow Voyage) + verificação de marcas (EUIPO/INPI/USPTO) e domínios.
4. Season 2: começar pelo nível 1 (Dinossauros) como piloto, a partir de `src/season2-preview.ts` e `docs/season2.md`.
5. Antes de divulgar: rever o registo de IPs (dados de crianças; `.kids` exige-o).

## Quick references

- **Dev:** `npm run dev` → http://localhost:1234 · QA: `?debug`, `?hour=12`, `?weather=clear`, `?folk=<id>`, `?noclaims`
- QA events (só `?debug`): `rainbow-level` (0–15), `rainbow-teleport`, `rainbow-finish`, `rainbow-pinata`, `rainbow-cdm-time`, `rainbow-rodeo-time`…
- Browser QA: `node C:/Users/TelmoSilva/.claude/skills/browser-automation/browser.mjs "<url>" --script <file>`; scripts em `C:/tmp/rqa/` (smoke.mjs = 16 cidades; tm3.mjs = percurso da Lua; fp-dump.mjs + fp-pairs.cjs = sobreposições).
- O QA local escreve no `ip.txt` (HeadlessChrome) — limpar no fim. `Rainbow.code-workspace` untracked — não commitar.
- Push: pedir ao Telmo "faz push" explícito (o classificador bloqueia aprovações vagas).
