# CONTEXT — Rainbow

> Substituído a 2026-11-29 (#SEP). Uma só janela: sem LINEAGE.
> Ler com [ROADMAP.md](ROADMAP.md) · [CLAUDE.md](CLAUDE.md) · [docs/matriz-cidades.md](docs/matriz-cidades.md) · [memory/MEMORY.md](memory/MEMORY.md).

## O que é

Jogo 3D no browser para crianças de 7–8 anos (PT-PT). Personagens originais, moedas/joias, perguntas faladas, situações
por movimento. Aos 100 moedas → cidade seguinte. **Mundo gerado** (sem OSM). **16 níveis** em `src/cities.ts`:
Porto → … → Nuuk → Estados Unidos → Lua. Fim: máquina do tempo na Lua (joias trazidas + 10) → "Rainbow 2".
**Segredo:** nada no jogo diz que o último nível é a Lua antes de lá chegar.

## Publicado

- **https://rainbow-alpha-liard.vercel.app/** (Vercel, deploy automático a cada push para `main`). Partilhado com 2 pais; não divulgado.
- Registo de visitas: `api/visit.js` → Vercel Blob `visitas/`; `npm run ips` → `ip.txt` (gitignored). Dev escreve no mesmo `ip.txt`.

## What works (HEAD = `origin/main` = `341d4b9`, 2026-11-29; banco de jardim por commitar)

- **Todas as cidades têm ex-líbris**, cada atração com joia (agora **vale 3**, `LANDMARK_JEWELS` em main.ts):
  México (Teotihuacán, Tula, Casa Azul, papel picado, crianças), Madrid, Vilnius, Nuuk, Reiquiavique (ficheiros
  `src/landmarks-<cidade>.ts` + `landmarks-kit.ts`); joias novas no Cristo e no tanque de Moscovo.
- **Novos sistemas (2026-11-28/29):** praia no Rio (`beach.ts`/`beachlife.ts`), ponte sobre o rio nos EUA, rodeo nos EUA
  (`rodeo.ts`), padaria onde se entra, animais de rua por cidade (`animals.ts`), pássaros no céu (`birds.ts`), correios
  (`postoffice.ts` + `letterpad.ts`; texto da carta só local, apagado ao enviar), parede para pintar (`paintwall.ts`).
- **Correções:** hospital (deitada na cama), massagem (sai), Trevi, pista do aeroporto sem peões, carro no Porto,
  London Eye (chega-se perto; cápsulas), SPA/piscina mantêm cabeça/roupa, morros do Rio sem moedas dentro,
  "dois vezes" na tabuada, Bonjour/Hello/Hola ditos na própria língua (`wordLang` em audio.ts).
- `CITY_WITHOUT`: Moscovo sem piscina/concerto · Tóquio sem feira/bar · Nuuk sem feira/estádio · ver src/cities.ts.
- Stack: Three.js + Vite + TS · porta **1234** · `localStorage` · Web Speech · Open-Meteo · `@vercel/blob` (só registo).

## What's broken / not verified

- **Nada do lote de 2026-11-28/29 foi validado pelo Telmo a jogar.** Sons (animais, vozes fr/en/es) nunca ouvidos; fps em tablet nunca medidos.
- Pão: "tocar no ícone come o pão" não reproduzido — Telmo ia testar.
- Banco de jardim (play.ts) corrigido a 2026-11-29 (2.ª janela): senta-se de frente — por validar pelo Telmo (e confirmar que era esse banco).
- Madrid e Londres sem praça de pombos (pré-existente; correção oferecida, sem resposta).
- Visual a rever: veados de Tóquio de frente parecem caixas; esquilos de Londres sobem pelo mesmo lado; Santa Catarina/granito de Madrid escuros; torre da catedral de Nuuk sem captura de frente.
- Nas cidades nada impede a personagem de sair do chão a andar (sem parede na borda).

## Top pending

1. Telmo joga o lote novo (⚙ → Cidade) e diz o que afinar; ouvir o som a sério.
2. Decisão: Íris com a roupa original fica com capacete no roupão do SPA (agora) ou sai sempre (`stripGear` = true).
3. Medir fps num tablet (muitos sistemas novos: animais, pássaros, ex-líbris).
4. Praça de pombos em Madrid/Londres (se o Telmo quiser).
5. Antes de divulgar: rever o registo de IPs (dados pessoais de crianças).

## Quick references

- **Dev:** `npm run dev` → http://localhost:1234 · QA: `?debug`, `?hour=12`, `?weather=clear`, `?nobirds`, `?noanimals`
- QA events: `rainbow-level` (0–15), `rainbow-teleport` {x,z,h}, `rainbow-rodeo-time`, `rainbow-paint`, `rainbow-post-reply`, `rainbow-animals-poke`, `rainbow-comet`, `rainbow-coins-stress`.
- Estado em `document.body.dataset.debug` (landmarks → `spots`, `tankGem`, …); moedas mal colocadas em `dataset.coinsOutside`.
- Browser QA: `node C:/Users/TelmoSilva/.claude/skills/browser-automation/browser.mjs "<url>" --script <file>`; helpers em `C:/tmp/rqa/common.mjs`.
- O QA local escreve no `ip.txt` (HeadlessChrome em `::1`) — limpar no fim.
- `Rainbow.code-workspace` untracked — não commitar.

## File pointers

- [ROADMAP.md](ROADMAP.md) · [CLAUDE.md](CLAUDE.md) · [SESSION_LOG.md](SESSION_LOG.md) · [docs/matriz-cidades.md](docs/matriz-cidades.md)
- `src/cities.ts` (`CITY_WITHOUT`) · `src/landmarks.ts` (`BY_CITY`, `towerClimb`, `diamondAt`) · `src/landmarks-kit.ts` · `src/places.ts` (`reserveGround`, `parkSite`, `openSpot`)
