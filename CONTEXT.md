# CONTEXT — Rainbow

> Substituído a 2026-12-15 (3.º #SEP do dia). Uma só janela: sem LINEAGE.
> Ler com [ROADMAP.md](ROADMAP.md) · [CLAUDE.md](CLAUDE.md) · [docs/matriz-cidades.md](docs/matriz-cidades.md) · [docs/season2.md](docs/season2.md) · [memory/MEMORY.md](memory/MEMORY.md).

## O que é

Jogo 3D no browser para crianças de 7–8 anos (PT-PT). 27 personagens originais, moedas/joias, perguntas faladas, situações por
movimento. **Season 1 = 16 níveis** (Porto → … → EUA → Lua → ecrã final). **Season 2 (história do mundo, 21 níveis planeados):
níveis 1–10 feitos** (Dinossauros · Cavernas · Mesopotâmia · Antigo Egito · Grécia Antiga · Império Romano · China imperial ·
Idade de Ouro árabe/Bagdade · Vikings · Idade Média — 2026-12-15, por validar), só em testes. Nível 11 (Mali) com tesouros escolhidos.

## Publicado

- **https://rainbow-alpha-liard.vercel.app/** (Vercel, deploy a cada push para `main`). Último push: `be9359c` (2026-12-15: acessórios de época só na sua época, escudo preso às costas, cascata de rocha natural). Nada por enviar.
  Não confirmei o deploy no Vercel.
- A Season 2 está no código publicado mas **fechada** (`SEASON2_OPEN`: só localhost dev ou `?debug`).
- Registo de visitas: `api/visit.js` → Vercel Blob; `npm run ips` → `ip.txt` (gitignored). Rever antes de divulgar.

## What works

- **Season 1** completa (ver CLAUDE.md). Mudança transversal desta sessão: em passeios a > 4 m do chão não se apanham moedas nem
  se toca em nada (também nas diversões da feira) e, ao sair de qualquer passeio, ela nunca fica dentro de um obstáculo.
- **Season 2, molde por época:** `<era>.ts` (mundo) + `<era>play.ts` (jogo) + guia `DinoGuide`/`GuideLook` + `EraMachine` +
  `CITIES[16..25]` + `isEraLevel` + 13–14 perguntas `city` + roupa `era-*` + `Monsters` `look` + comida grátis `EraSnack`.
  Cada época: objetivo dito à chegada, 2 tesouros à vista + 1 difícil, contador no canto (`Hud.setTreasures`).
- **Máquina do tempo (todas as épocas, `eramachine.ts`):** escondida longe da chegada e do centro (`place()`, ~4 m livres à volta),
  enterrada — só a antena a piscar; só com **3 tesouros E 100 moedas** o vento destapa-a e ela sai da terra; vê-se a personagem
  a andar até à porta e a entrar; salto tira só 100 moedas. Grécia → Roma → China → Bagdade → Vikings → Idade Média (a última diz "a ser preparada").
- **Energia (`erasnack.ts`):** comida grátis a ~7,5 m da chegada em cada época (fruta, carne no espeto, tâmaras, peixe do Nilo,
  azeitonas, pão e uvas, pãezinhos ao vapor, chá de hortelã, peixe fumado, macieira e pão) → energia cheia, 20 s de espera.
- **Guias:** nunca fogem; ir ter com eles = pergunta logo (≥15 s desde a última); depois da pergunta saem da frente; calados em
  tarefas (`busy`); não entram em sítios proibidos (`avoid`: gruta/Casa em Bagdade, Circo/termas em Roma, casa comprida/ferraria/cais nos Vikings, castelo/liça/scriptorium/igreja redonda na Idade Média).
- Correções jogadas pelo Telmo hoje: corda do Egito (janela larga), salto/corrida da Grécia (pistas laranja, zonas verdes de partida),
  gladiadores com espada e um só vencedor, vista a rodar nas termas/Coliseu, barco viking a remar à ilha e de volta (sai na ilha e vai
  a pé ao monte), rocha da amonite, arbusto da fruta longe do tricerátopo, contador de histórias virado para quem ouve.
- **Grécia (2026-12-13 noite):** 2 casas com pátio interior + casa dos banhos (banheiras de barro, ajudante, energia).
- **Pai Natal (S1, 1–25 dez.):** na Casa das cidades cristãs, trenó + renas no telhado, chaminé, 10 s, parte pelo ar com sinos.
- **Idade Média (2026-12-15, nível 10, `medieval.ts` + `medievalplay.ts`):** castelo com fosso e ponte levadiça, liça do torneio, mosteiro com
  scriptorium, igreja redonda dos Templários, aldeia e moinho; tesouros: **a justa** contra o Cavaleiro Azul (escudo com brasão às costas),
  espada na pedra, pergaminho iluminado. Guia Leonor. Testado no browser (justa nos 3 modos, espada, pergaminho, letra, ponte, sacos; 0 erros).

## What's broken / not verified

- **Nada de áudio ouvido** pelos testes (browser sem som): vozes dos guias, tambor, música da lira, falas novas.
- **fps num tablet nunca medidos** (as épocas têm muitas figuras animadas).
- Não confirmado no browser: Roma/Vikings `avoid` do guia; remar até ao cais e sair lá; seleção azul desligada (só CSS).
- Pescadora dos Vikings só paga os 3 primeiros peixes (2026-12-13) — não testado no browser.
- **Pai Natal** (santa.ts): só testado no Porto e em Pequim (ausente); sinos e "Rou, rou, rou" nunca ouvidos.
- **Dinossauros maiores (piloto, 2026-12-15, por validar pelo Telmo):** 180 × 180 m em vez de 120 (`DINO_HALF` 90, tudo ×1,5). O Telmo sentiu todas as épocas apertadas; as outras 9 só depois de ele jogar o piloto. Não verificado: distâncias a pé, sítio da máquina, fps.
- **Acessórios de época** (coroa, louros, capacete, escudo, colar, amuleto) só se mostram na sua época (`shownWear`, 2026-12-15); acessórios das costas presos ao corpo (também na S1). Falésia da cascata dos Dinossauros = rocha natural.
- **Por decidir (revisão #T):** Egito/Cavernas/Mesopotâmia/Dinossauros sem sítios proibidos para guia e bichos maus (corredor da pirâmide do Egito).
- **Idade Média — não verificado:** som (arauto, trompetas, alaúde), 2.ª justa "por brincar", largar o cavalo a meio, chegar pela máquina dos
  Vikings, fps. Correntes da ponte levadiça não acompanham a ponte; no portão do castelo a câmara fica entre as paredes.
- Possível bug de sinal dos braços nas figuras das Cavernas/Mesopotâmia (não investigado).

## Top pending

1. **Telmo:** jogar os Dinossauros maiores (Season 2 → 1) e dizer se alarga as outras épocas; decidir os sítios proibidos nas épocas 1–4; jogar a Idade Média (Season 2 → 10: a justa, espada, pergaminho; nome Leonor) e Roma, China, Bagdade e Vikings (6–9) e validar dificuldade, nomes (Lívia, Mei, Zahra, Sigrid), visual.
2. Telmo: ver o Pai Natal (ouvir sinos e "Rou, rou, rou"; Moscovo incluído? saco cheio à saída?) e as casas/banhos da Grécia.
3. Season 2 nível 11 (Reino do Mali) — tesouros escolhidos (manuscrito · placa de sal · pepita de ouro no garimpo); caravana em fila.
4. Decidir se a Season 2 se abre a todos (`SEASON2_OPEN`).
5. Medir fps num tablet; ouvir o som. Nome do jogo; rever registo de IPs antes de divulgar.

## Quick references

- **Dev:** `npm run dev` → http://localhost:1234 · QA: `?debug`, `?hour=12`, `?weather=clear`
- QA events (`?debug`): `rainbow-level` (16 Dino … 24 Vikings, 25 Idade Média), `rainbow-era` {arts|reset}, `rainbow-coins`, `rainbow-teleport`,
  `rainbow-difficulty`, `rainbow-life`. Debug: `dataset.debug` → `dino` (estado da época, `at` da máquina, `snack`, `pipo`).
- Browser QA: `node C:/Users/TelmoSilva/.claude/skills/browser-automation/browser.mjs "<url>" --script <file>`; scripts em `C:/tmp/rqa/`
  (tm1–4 máquina, gre*, rom*, chi*, bag*, vik*, snack*, dino9–10). O jogo pausa ao fim de 30 s sem input — nos scripts carregar numa
  tecla (`Shift`) e responder ao quiz do guia.
- O QA escreve no `ip.txt` (HeadlessChrome) — `sed -i '/HeadlessChrome/d' ip.txt`. `Rainbow.code-workspace` untracked — não commitar.
- Push só com "faz push"/"sim" explícito e com a conta `telmomaria` (ver memory/feedback_rainbow_commits.md).
