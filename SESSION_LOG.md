# SESSION LOG — Rainbow (append-only)

## 2026-11-15 — I08 guardião removido (pedido do Telmo)
- Screenshot: NPC de chapéu/fato azul com massa enorme de esferas verdes-oliva colada à cabeça; falava «Boa tarde» + estrelas do céu — Telmo: «aberração… remove isto».
- Removido `registerFolk` I08 (`id: 'guardiao'`) em `src/folk/fantasia.ts` (builder, constelação, falas). Deixada nota para não repor. ROADMAP: tirado «guardião» da lista.

## 2026-11-11 — #NP
- Interrogatório first-run; stack Three.js + Vite + TS; mapa OSM estilizado; porta 1234; PT-PT; uma só janela; sem MCP.
- Scaffold gerado a partir de -SKILLS_GLOBAL/framework/templates/.
- Regra acrescentada: navegação por setas e rato.

## 2026-11-11 — bootstrap
- Vite 8 + Three.js 0.187 + TS; controlos setas + rato/toque; colisões; candeeiro interativo por contacto. QA no browser OK (0 erros consola).

## 2026-11-11 — moedas + perguntas
- Velocidade 6,5 m/s. Moedas em rastos, joias, contador, localStorage. Perguntas faladas (36, 2.º ano) com 3 opções; QA no browser: pergunta aparece, personagem para, errado = 0 moedas e pergunta retirada (persiste após reload). Caminho 'resposta certa' não exercitado no browser.

## 2026-11-11 — contadores
- HUD com 3 contadores (moedas · joias · respostas certas com ícone ?). QA no browser: joia +1/+5 moedas, resposta certa +1/+10, persistência após reload, 0 avisos.

## 2026-11-11 — feedback do Telmo
- Errar já não revela a certa; pergunta volta após ~3 min (save.retryAt). Moedas: 36 em rastos de 3, mais longe. Posição gravada.
- "Voltou à posição inicial" = reloads do Vite durante as minhas edições (confirmado no log do dev server); agora a posição persiste.
- "Ganhaste 10 moedas" repetido: não reproduzido — QA mostra 1 só chamada à voz; fica em observação.
- QA browser: errado sem revelar + retry gravado; certo +10, posição igual, elogio 1×; reload mantém posição. 0 erros.

## 2026-11-11 — cidades + bichos maus
- 13 cidades (palete/seed por cidade no mundo provisório), ecrã de viagem aos 100 moedas, chegada falada, nome da cidade no canto; troca em-ecrã (sem reload).
- Bichos maus: 1 + moedas/15 (máx. 8), perseguem a 4,6 m/s, provocam, empurram, -3 moedas, 1,5 s invulnerável.
- QA browser: 1 bicho a 0 moedas → 4 a 45; apanhada → -3 moedas + "Toma lá!"; 104 moedas → ecrã → Roma com 4 moedas; persiste após reload. 0 erros.

## 2026-11-11 — aeroporto, personagens, interatividade (#SUB)
- Subagentes: characters.ts (10 personagens originais) e props.ts (12 adereços); master: aeroporto/voo, voz dos monstros, ícone, Casa, carro, pobre, ecrã de escolha, integração.
- Bug apanhado no QA: bloco do ecrã de escolha inserido dentro de tick() (criava ecrãs a cada frame) — corrigido.
- Bug apanhado no QA: posição gravada a meio do voo e reposta dentro do avião — corrigido.
- QA browser: escolha por setas/Enter, carro (entrar/conduzir/sair), pobre (-1 moeda + agradece), 22 interativos na cidade, Casa → (0,0), voo Portugal → Roma completo. 0 erros.
- Voz masculina pt-PT: não existe no Windows (só Helia); funciona no Edge (Duarte).

## 2026-11-11 — cidade viva (lojas, adeptos, trânsito, hospital, tempo real) + ajustes
- Subagentes (lojas, adeptos/bar, trânsito/hospital, tempo) pararam no limite de 5 h a meio da verificação; os módulos compilavam → integrados e verificados pelo master.
- Um subagente tinha deixado SPAWN alterado em world.ts (fora do âmbito) — reposto.
- Novo: gato na árvore (+5), carro com porta e condutor visível, padaria (pão 2) → pombos, gelado 3/chocolate 2/chupa 1, adeptos (-20), bar (-10), trânsito com atropelamento (-30 + hospital 5 min, persiste em reload), tempo real Open-Meteo por cidade, ecrã inicial Continuar/Novo jogo, definições (monstros ×0.5/×1/×2), pergunta com repetir + hover, pausa aos 30 s parado, mesmo monstro máx. 2 hits seguidos, câmara não entra em edifícios, nunca fica presa.

## 2026-11-11 — compras por clique, inventário, dia/noite
- Lojas só vendem com clique/Enter; inventário lateral (doces comem-se ao tocar; pão para os pombos); definições no ecrã inicial.
- Subagente: luz pela hora local real (Open-Meteo sunrise/sunset) + 114 candeeiros de rua (instanced, 6 PointLights). QA 13h/17h36/22h OK.

## 2026-11-11 — menu principal acessível + definições
- Retrato abre a página principal completa (Continuar/Novo jogo/Definições), também no hospital. Dificuldade dentro de "⚙ Definições".
- Personagem de pergunta dentro do hospital: atores passaram a nascer depois de todos os edifícios (npcsInside = 0 verificado).
- Bug: classe CSS "settings" do botão colidia com o overlay das definições — renomeada.

## 2026-11-12 — fecho da sessão 1 (#SEP)
- Últimos polimentos: espaço na página principal; opção "Zero" (sem monstros) nas Definições; "Novo jogo" pede confirmação (Enter/Esc = não).
- Estado: v1.8 + polimentos, 20 commits em `main` (enviados). Mundo continua provisório (OSM por fazer).
- Lições da sessão: (1) subagentes podem alterar ficheiros fora do âmbito durante testes — rever `git diff` no fim; (2) o limite de 5 h da conta pode cortar subagentes a meio — o trabalho fica no disco e o master pode integrar; (3) edições minhas recarregam o Vite e reiniciam o jogo do Telmo — por isso a posição é gravada; (4) nomes de classes CSS genéricos ("settings") colidem entre módulos.
- Step 8 (bootstrap v{N+1}) não aplicável: projeto de uma só janela.

## 2026-11-13/14 — sessão 2: concerto, piscina, autocarro, novas personagens (#SS → #SEP)
- Novo: concerto (20 em 20 min pelo relógio, 5 canções de domínio público, contagem final, público e artistas entram/saem), piscina (bilhete, cabines, 3 estilos de natação, espreguiçadeiras, visitantes), venue.ts partilhado, autocarro com paragens e 2 linhas, baloiço montável, Vega e Alice, perguntas a passear e a ir embora a pé, Portugal → Porto, Casa no hospital.
- Bugs corrigidos: personagens das perguntas desapareciam (banco esgotado → revisão das resolvidas); carros parados (bloqueio nos cruzamentos, depois outro com autocarros a virar); espreguiçadeira não deixava levantar/voltar a deitar (o toque acertava na própria espreguiçadeira); andar com o rato saltava para a piscina; xilofone a atravessar ruas; baloiço junto à rua; recintos colados à rua (candeeiro à frente da bilheteira).
- Subagentes (#SUB): personagens, concerto, espaço livre, trânsito, autocarro. Dois cortados pelo limite semanal — retomados com SendMessage depois do reset.
- Lições: (1) o HMR do Vite recarrega o browser de teste quando outros editam — desligar com stub de WebSocket no addInitScript; (2) heredocs com aspas partem no Git Bash — escrever partes com Write e montar com node; (3) o Telmo muda de ideias com o uso (sair da piscina: livre → obrigado a vestir) — perguntar pouco, ajustar depressa; (4) "não mexas no que não pedi" (reduzi 5→3 canções sem pedido).
- Commit sugerido (não feito — aguarda aprovação): `feat: concerto, piscina, autocarro, baloiço, Vega e Alice; trânsito sem bloqueios; Porto`.
- Step 8 (bootstrap) não aplicável: projeto de uma só janela.

## 2026-11-14 — sessão 3: casa, Tóquio, feira popular (#SS → #SEP)
- Novo: casa (house.ts) com 5 divisões e ~20 objetos ao toque, sofá/cadeiras/cama, cores da bandeira por país; Tóquio; feira popular (src/fair/) com 15 diversões desbloqueadas cidade a cidade (5 + nível).
- Base partilhada criada pelo master antes de delegar: items.ts (itens e acessórios), save.wear + Character.setWear, SwingSeat com stand/steer/done/lying, interact() pode recusar, world.clearArea (feira retira edifícios provisórios em cidades cheias).
- Subagentes (#SUB): rides.ts+ridekit.ts, games.ts, stalls.ts — todos testados; o master corrigiu os problemas de contrato que reportaram (Enter duplo nos carrinhos, buyTarget, compra durante uma diversão, unicórnio sem cabeça exposta).
- Lição: definir o contrato (types.ts + slots + helpers) ANTES de lançar subagentes paralelos funcionou bem — 3 agentes, 0 conflitos de ficheiros.
- Commit sugerido (não feito): "feat: casa, Tóquio, feira popular com 15 diversões e acessórios" (inclui o trabalho da sessão 2, ainda sem commit).

## 2026-11-15 — #SEP (reality-check, sem código novo)

- Esta janela só fechou. Zero alterações em `src/`. O jogo não foi aberto.
- Reality-check: `HEAD` = `origin/main` = `68e30da` (2026-11-14 09:03 UTC, Telmo Pereira da Silva). O commit já contém as sessões 2 e 3 (concerto, piscina, autocarro, casa, Tóquio, feira, +9942/−214 em 40 ficheiros) e os docs do #SEP de 2026-11-14. A frase "commit sugerido (não feito)" acima ficou velha no instante em que entrou nesse commit. O passado do log não se edita; a correção é esta entrada.
- ROADMAP: apagada a segunda tabela 🎯 NEXT (resto da sessão 1, com Lisboa e "testar a sessão toda"). Critical passou a 14 cidades e 12 personagens, como em `src/cities.ts` e `src/characters.ts`. NEXT #1 deixou de ser "aprovar o commit" e passou a "jogar e validar".
- Débitos que estavam só no CONTEXT entraram no plano: saves antigos (índice 9) e três limites sem data (pontas das ruas, bilhete do concerto, espectadores).
- `.tmp/`: ~378 capturas e scripts de QA, gitignored, zero `.md`. Nada a promover; ficam como debug. `Rainbow.code-workspace` continua untracked (atalho local para `-SKILLS_GLOBAL`).
- Passos 3 e 8 não aplicam: não há `docs/orchestration/LINEAGE.md`, e a sessão não entregou jogo (bootstrap fantasma).
- Lição: confirmar `git rev-parse HEAD` contra `origin/main` no fecho. O SESSION_LOG pode dizer "ainda sem commit" depois de esse texto já ter sido commitado.
- Capacity desta janela: baixa (só o fecho).

## 2026-11-15 — brief didático do Telmo (depois do #SEP, mesma janela)

- O Telmo reabriu a janela com um brief grande: objetivo didático, personagens e profissões com quem falar, energia e humor, notas, polícia, joias com uso, serviços pagos, escadas contra monstros, ex-líbris por cidade, cidades diferentes, casa maior, Nuuk a dobrar. Pediu 90 interações, 30 formas de ganhar e 50 de gastar para aprovar.
- **Decisão que inverte o plano:** sem mapas reais (grandes demais para as crianças). OSM, atribuição e morada de início passaram a ⛔ no ROADMAP; CLAUDE.md e a memória da stack foram corrigidos.
- Feito e verificado no browser (0 erros; `tsc` e `build` OK), por commitar: perguntas a 0,75; pernas para a frente ao sentar (era `-1,45` rad em vez de `+1,45`, em todos os assentos); som da chuva nas Definições; aterragem vista do lado de lá da pista; gato a passear (`wandercat.ts`); todas as personagens das perguntas passeiam.
- A aterragem foi resolvida com a câmara: o avião continua a voar para +X; a câmara passou para +Z, onde o ecrã-direita é +X, e fica dentro da faixa sem edifícios (z < 50).
- Propostas entregues num canvas com caixas de aceitar/recusar (`rainbow-propostas.canvas.tsx`); as escolhas ficam no `.canvas.data.json` ao lado. Nada do brief grande foi construído: espera aprovação.
- Assinalado ao Telmo: Super-Homem, Batman, Mulher-Maravilha, Homem-Aranha e Guardiões da Galáxia são marcas registadas; a proposta usa heróis originais, como a regra do projeto já pede.
- Não verificado: som real (voz mais lenta, volume da chuva) — o browser de teste não tem áudio.
- Mais tarde, na mesma janela, o Telmo definiu o final: penúltimo nível nos Estados Unidos (Estátua da Liberdade, ponte de São Francisco, Walt Disney World), sem aeroporto, com foguetão em Cabo Canaveral; último nível na Lua (crateras, moedas, subidas e descidas, areia, terra, rochas, pedras, marcianos que tiram moedas); o jogo acaba ao colocar os diamantes num local específico. Registado em CLAUDE.md, ROADMAP (v2.4) e CONTEXT; propostas US1–US9, LUA1–LUA6 e FIM1–FIM4 no canvas, mais três escolhas (posição de Nuuk, onde fica o palácio, quantos diamantes). Sem código. Assinalado: "Walt Disney World" e "Caesars Palace" são marcas; a frase "o Ceasars Pallace é na Lua" não ficou clara.
- Lição: no patchright, `page.evaluate` corre num mundo isolado; o que um `addInitScript` guarda em `window` não se lê de lá. Passar os dados por `document.documentElement.dataset`. E não reescrever scripts com `Get-Content`/`Set-Content` do PowerShell 5: estraga os acentos.

## 2026-11-17 — #SEP (ex-líbris + salão + folk)

- **Commit em main:** `d10eb65` — serviços cobertos, atrações por cidade, `replacesHair` no salão, folk fracos fora (sapateiro, juiz, contabilista, político, criadora, empregada). Cabeleireira folk mantida.
- **Decisões do Telmo:** arranque/morada fica; hotel EUA = réplica tipo Bellagio com nome original **Hotel das Fontes** (não Caesars / não Palácio das Luzes); Nuuk antes dos EUA (já no código, 16 níveis).
- **Working tree por commitar:** polish visual de landmarks + Estátua.
  - Melhorados: Londres (relógio∥roda ~38 m), Paris (torre de ferro), Pequim (muralha), Roma (Trevi), Varsóvia (Palácio da Cultura), Rio (Pão de Açúcar + teleférico 2 moedas), EUA (Estátua + Hotel das Fontes).
  - Removidos: obeliscos em Madrid/Vilnius/Moscovo/Cidade do México/Reiquiavique; trenó de Nuuk. Seis cidades sem ex-líbris.
- **Auditoria 3D:** bem = Clérigos, torii, barbacã, cultura (após polish), ponte/hotel/estátua EUA, torre Paris, Trevi, muralha, Rio. Fraco ainda = mercado/sereia/castelo/Łazienki Varsóvia. Genérico = (removido).
- **Parque Arco-Íris** = castelo de contos nos EUA (IP original, não Disney).
- Lições: (1) `takeSpot` com preference fraca (0.6) colapsa distância — usar strength alta + retry; (2) fotos «both-wide» enganam se a câmara empilha objetos — medir hypot no debug; (3) ROADMAP/CONTEXT estavam desatualizados (EUA→Lua já no código).
- `.tmp/`: dezenas de `qa-*-landmarks/paris/roma/...` png + mjs — debug, gitignored, nada a promover.
- Passos 3 e 8: N/A (sem LINEAGE).
- Capacity: alta (muitas ondas de polish visual + subagentes).

## 2026-11-19/20 — #SEP (Lua, perguntas, parque, lojas, SPA, feira; WIP por testar)

- **Commits em main = origin/main:** `ca1913c` (polish ex-líbris), `192551c` (Lua + 227 perguntas), `52ab1b0` (parque, lojas, massagem, SPA, feira, fotógrafo, bandeiras, trotinete), `cd46b39` (WIP: carta, macaca, borboletas, folk, padaria, muralha, Moscovo, estádio/moedas).
- **Decisões do Telmo:** joias para acabar = as trazidas + 10; área a dobrar ignorada; ex-líbris das cidades vazias "depois"; fim = máquina do tempo enterrada na Lua → Rainbow 2; energia na Lua só na nave; cometa a cada 5 min (1 min caída); visitantes da feira 0–12; fotos 1 moeda, quantas quiser.
- **Bugs encontrados e corrigidos:** altar da Lua impossível de tocar (raio 5 < vedação 5,5); escorrega do parque ao contrário (`rotation.x` −0,5→+0,5); braços da trotinete para trás (+X = para a frente, como as pernas ao sentar) e presos depois de sair; perguntas ignoradas de trotinete (`!scooting`); todas as bandeiras usavam o desenho da portuguesa; reload com a personagem caída bloqueava (TDZ ao chamar `knockDown` no arranque); falas importantes perdidas (`say` não interrompe → `speak`).
- **Não funcionou / lições:** (1) no patchright, `window.*` da página não se lê no `evaluate` — usar `document.body.dataset`; perdi tempo a achar que o parque não existia; (2) recintos grandes têm de ser colocados antes dos adereços espalhados, senão não há espaço (o parque só coube assim + `clearArea`); (3) 7 agentes em paralelo esgotaram o limite mensal da API e pararam todos a meio — o trabalho ficou nos ficheiros, sem testes. Lançar menos de cada vez quando o crédito é incerto.
- **Por testar:** tudo o que está no commit `cd46b39` (ver CONTEXT). Som e fps em tablet nunca validados.
- `.tmp/`: só capturas/scripts de QA, zero `.md` a promover. Passos 3 e 8 N/A (sem LINEAGE).
- Capacity: muito alta (muitas ondas + 10 subagentes); fecho a pedido do Telmo.

## 2026-11-21 — WIP terminado, Varsóvia, cidades diferentes, aurora (por commitar)

- **Feito e testado no browser:**
  - Botão **Cidade (testes)** nas ⚙ Definições (só dev/`?debug`); `jumpToCity`/`newGameAt` em main.ts.
  - Os 6 trabalhos WIP de `cd46b39` (carta, macaca/borboletas, folk, padaria/Muralha, Moscovo, estádio/moedas) — quase tudo já estava feito; corrigidos: macaca encravava com a pedra na casa 4/7, números escondidos, penso invisível (joelho → braço), baguetes, moeda inicial dentro de um objeto.
  - Varsóvia: castelo rodado 180°; joias do Castelo/Barbican/Palácio visíveis; escadas soltas do Palácio substituídas por escadaria; causa da cabeça cortada = a subida parada do Castelo puxava-a para o chão enquanto subia o Palácio (`activeClimb` em `towerClimb`). Clérigos re-testado.
  - Parque infantil 16 → 19 m de fundo (cerca a 3,45 m das escadas); SPA 10×8 → 13×11 m; rei com `notIn: ['Moscovo']`.
  - `CITY_WITHOUT` em cities.ts (Reiquiavique estádio — o bar fica —, Moscovo piscina, Tóquio feira, Vilnius concerto, Rio trotinete).
  - Aurora boreal em Reiquiavique (`src/aurora.ts`) + olhar para o céu ~7 s ao anunciá-la.
  - "Guarda-a para a Lua!" → "Guarda-a bem!" (a Lua é segredo).
- **Decisões do Telmo:** Lua é segredo até lá chegar; cidades diferentes entre si (lista acima).
- **Perguntas em aberto:** rei só em Londres? · tirar o bar de Reiquiavique? · commit + push?
- **Lições:** (1) os briefs dos agentes interrompidos estão nos transcripts `.jsonl` (input dos `Agent`) — deu para retomar sem perguntar; (2) 3 agentes de cada vez + "código e tsc primeiro, browser depois" chegou sem esgotar crédito; (3) no Git Bash, o node lê `/tmp` como `C:/tmp`.
- Clérigos: a vista do topo era uma câmara aérea que mostrava a própria torre; agora a câmara fica no varandim a olhar para o centro da cidade (testado).
- Não verificado: som, animações em movimento, toque, fps em tablet.

## 2026-11-21 — #SEP (fecho)

- **Commit em origin/main:** `2dcf258` (wip: tudo o que está na entrada anterior + rei/bar/pescador e escorregas a meio).
- **Depois do commit, testado e por commitar:**
  - Escorregas do parque: ela nunca saía do chão — as subidas paradas de outros sítios (`landmarks.ts`, `play.ts`, `usa.ts`) a puxavam para y=0 a cada frame; main.ts agora repõe a altura da diversão depois do ciclo dos interactables. Câmara própria de lado (`rainbow-aerial`), tubo transparente, buracos nas meias-paredes para a escada/rede.
  - Rei só em Londres (`onlyIn`); Reiquiavique sem estádio nem bar (`CITY_WITHOUT` + `withBar`); pescador em Reiquiavique (`src/folk/pescador.ts`, `extra` + `edge`).
- **Decisões do Telmo:** rei só em Londres; sem bar em Reiquiavique; um pescador num lado de Reiquiavique; Lua é segredo; commit + push mesmo com trabalho a meio (marcado `wip:`).
- **Lições:** (1) um agente deu os escorregas como "a funcionar" só pelos números do debug — o ecrã mostrava outra coisa; exigir sempre capturas da câmara do jogo em vários momentos; (2) várias "redes de segurança" por frame (puxar para o chão) lutam entre si — Varsóvia e o parque partiram pelo mesmo padrão; (3) commit com agentes a trabalhar mistura trabalho a meio — evitar ou marcar `wip:`.
- `.tmp/`: só capturas/scripts de QA, zero `.md` a promover. Passos 3 e 8 N/A (sem LINEAGE).
- Capacity: alta (≈14 agentes em ondas de 2–3; nenhum parou por crédito).

## 2026-11-21/22 — 2.º lote: Clérigos, Rio, aviador, Nuuk, tanque, EUA, Lua (por commitar)

- **Feito e testado no browser (capturas vistas):**
  - Torres (`towerClimb`, agora exportada): no topo arrastar/←→ roda a vista (`rainbow-aerial` com `turn`); tentar andar = descer (1.º passo apanha a joia). Causa: a câmara do topo era fixa e só o Enter descia.
  - Rio passou para `src/landmarks-rio.ts`: Urca baixa + Pão de Açúcar alto em "bala"; bondinho (entrar a andar / tocar / Enter; sobe 2 moedas, desce grátis); Cristo Redentor no Corcovado.
  - Aviador: é ela que lança o avião (o greetSpot apanhava o clique antes do aviador; o avião estava dentro do anel de afastamento).
  - Nuuk: sem feira (`CITY_WITHOUT`) + zona de neve `src/snowplay.ts` (bonecos, buracos no gelo com peixe, 6 crianças, ela atira bolas; a bola substitui o que tem na mão — `stowCarried` no GameCtx).
  - Moscovo: tanque em exibição (`landmarks-moscovo.ts`). EUA (`usa.ts`): escadas da Estátua certas + subida por `towerClimb` + tocha para cima; Hotel das Fontes com passeio em frente ao lago (o recinto era um único obstáculo).
  - Lua: fato espacial desde o foguetão (`launch.ts`, `characters.ts`, `character.ts`), Lua ±60 m (`MOON_HALF`), andar aos saltos 3,5 m/s, marcianos 2,6 m/s.
  - **Bug antigo corrigido:** "Continuar" com o jogo gravado na Lua deixava o ecrã azul — `quietTrouble` era `const` usada por `addCityExtras()` antes de existir (TDZ). Agora é `function`.
  - Sem energia: 4,7 m/s nas cidades (bichos 4,6), 2,6 m/s na Lua (`TIRED_WALK_SPEED`).
  - Bandeiras verificadas uma a uma (Reino Unido: diagonais desencontradas). `docs/matriz-cidades.md` criada (ex-líbris · atividades · objetos por cidade).
- **Decisões do Telmo:** Nuuk sem feira, com neve; a bola de neve substitui o que tem na mão; zona de neve fica onde está; sem energia = 4,7 m/s nas cidades; atualizar o CLAUDE.md.
- **Perguntas em aberto:** Lua sem energia 2,6 = marcianos (subir para 2,7?) · cimo do Pão de Açúcar: encostar na cabine já desce · Clérigos perto da borda do mapa · massagem/médico possivelmente duplicados · commit + push.
- **Lições:** (1) o `page.evaluate` do patchright corre num mundo isolado — para apanhar erros escondidos, gravar `window.onerror` num `dataset` do DOM via `addInitScript`; assim se encontrou o erro da Lua que não aparecia na consola; (2) um agente que diz "talvez seja a máquina lenta" sem prova — verificar logo (a página normal carregava em 8 s); (3) 3–4 agentes de cada vez, um ficheiro novo por agente quando o ficheiro grande está ocupado (Rio → `landmarks-rio.ts`), sem conflitos.
- Não verificado: unicórnio de fato, botão Casa na Lua, toque em tablet, som, fps.
- `.tmp/`: só capturas/scripts de QA (121 MB, ignorado pelo git), zero `.md` a promover. Passos 3 e 8 N/A (sem LINEAGE).

## 2026-11-22 — #SEP (fecho, depois das respostas do Telmo)

- **Feito e testado no browser:**
  - Lua sem energia 2,7 m/s (marcianos 2,6) — `TIRED_MOON_SPEED`; cidades 4,7 (bichos 4,6).
  - Pão de Açúcar: no cimo só desce com toque na cabine / Enter (até 6 m); encostar já não desce (`landmarks-rio.ts`, `TOP_TAP_R`).
  - Unicórnio de fato na Lua: capacete-bolha, mochila, manta (captura vista).
  - **Bug antigo corrigido:** botão Casa na Lua punha-a no centro da nave (dentro do obstáculo; câmara no casco). Agora fica 5,5 m ao lado, virada para a nave.
  - Som: verificado por intercetar `speechSynthesis.speak` e osciladores (o browser de testes não tem áudio) — narradora Helia pt-PT, som dos saltos, sons da UI. Volume/voz real só o Telmo confirma.
- **Em curso no fecho:** Torre dos Clérigos mais ao centro do Porto (agente a trabalhar em `src/landmarks.ts`; por verificar).
- **Decisões do Telmo:** Lua sem energia 2,7; Pão de Açúcar só desce com toque/Enter; Clérigos mais ao centro.
- **Lição:** o "som" testa-se em headless intercetando as chamadas (speech + AudioContext) num `dataset` do DOM; não substitui ouvir.

## 2026-11-26 — registo de IPs (#SS → #SEP)

- **Abertura:** o commit + push pendente já estava feito (`637812e`); o CONTEXT ainda o dava como pendente.
- **Pedido do Telmo:** guardar num `ip.txt` os IPs de quem joga ("para saber quem joga"; o jogo ainda não está divulgado, por isso a privacidade não se coloca, disse ele).
- **Feito e testado:**
  - `vite.config.js`: middleware no dev/preview que escreve no `ip.txt` cada abertura de página (só HTML, não cada ficheiro). Commit `eba7653`.
  - O jogo afinal está publicado na **Vercel** (https://rainbow-alpha-liard.vercel.app/, deploy a partir do GitHub), não no GitHub Pages. `api/visit.js` (função Node) grava um blob **privado** por visita em `visitas/` (data · IP · país · cidade · browser); `src/main.ts` chama-a só fora do dev; `scripts/ips.mjs` (`npm run ips`) junta tudo no `ip.txt` e mostra no terminal. `npm run dev` com `--host`. Commit `209289f`.
  - Testado em produção: deploy em ~30 s, função responde 204, `npm run ips` trouxe 3 visitas (o meu curl + 2 robôs da Vercel em San Jose).
- **Decisões do Telmo:** registar IPs também na versão publicada; dev aberto à rede.
- **Lições:** (1) perguntar onde está publicado antes de assumir — o ROADMAP dizia GitHub Pages; (2) o workspace tem vários projetos e o token foi parar ao `.env` do Bolsex — verificar o ficheiro no disco (tamanho/`grep -c`) em vez de confiar em "gravei"; (3) não mexer no `.env` de outro projeto: pedir ao Telmo para mover a linha; (4) um comando para o Telmo deve mostrar o resultado no ecrã, não só escrever num ficheiro.
- `.tmp/`: só capturas/scripts de QA, nada a promover. Passos LINEAGE/bootstrap N/A.

## 2026-11-27 — nomes das personagens (#SS → #SEP)

- **Pedido do Telmo:** Lia → Emma, Rita → Maria, Leonor → Íris.
- **Feito e testado:** só o campo `name` em `src/characters.ts` (os `id` — princesa, guerreira, voleibolista — ficam, por isso os saves continuam válidos); CLAUDE.md e ROADMAP atualizados. Ecrã de escolha visto no browser (`.tmp/qa-nomes.mjs`, `.tmp/nomes.png`), 0 erros na consola. A narradora lê o mesmo `name`.
- **Não verificado:** como soa "Emma" na voz pt-PT (o browser de testes não tem som).
- **Lição:** o QA local também escreve no `ip.txt` (HeadlessChrome em `::1`) — apagar essa linha depois do teste.

## 2026-11-27 (2.ª janela) — Nina → Valentina (#SS → #SEP)

- **Feito e testado:** `name` da `cantora-nina` passa a Valentina (`id` igual, saves válidos); CLAUDE.md e ROADMAP atualizados. Ecrã de escolha visto no browser a 1100 px: o nome cabe no cartão; 0 erros.
- **Não verificado:** cartão num tablet ao alto (Valentina é o nome mais comprido); pronúncia na voz pt-PT.

## 2026-11-28/29 — grande lote de cidades e interações (#SS → #SEP)

- **Commits (todos pushed):** `a5a0504` México + Trevi + pista + carro + aurora + massagem · `dd27875` padaria · `18a5ba6` praia do Rio + ponte EUA · `82e86db` rodeo, EUA sem baliza · `db5942c` mais bandeirinhas · `69f6004` ex-líbris Madrid/Vilnius/Nuuk/Reiquiavique, animais, pássaros, correios, parede de pintar, London Eye, SPA, hospital, joias ×3, línguas nas respostas.
- **Decisões do Telmo:** Frida Kahlo pode ser nomeada; aurora sempre à noite em Reiquiavique; só a padaria passa a loja; Moscovo sem concerto, Tóquio sem bar, Nuuk sem estádio; joia em cada atração e cada uma vale 3; "dois vezes nove" (não "duas"); palavras estrangeiras ditas na própria língua; animais de rua em todas as cidades (lista aprovada: "todos").
- **Testado no browser (headless):** cada funcionalidade por agente ou por mim, 0 erros na consola; joias contadas (Cristo 0→3). **Não verificado:** som real, fps em tablet, validação do Telmo.
- **Tentado e não reproduzido:** "o ícone do pão come o pão"; "pernas para trás sentada" (pose certa nas 12 personagens; o Telmo disse "esquece").
- **Causas encontradas:** hospital — 3 caminhos por frame repunham y = 0; massagem — cabina colocada dentro do interior de uma loja (agora `reserveGround` nas lojas); moeda no morro — o `round()` de 3 caixas deixava cantos ocos (agora caixas a cada 6°); London Eye — a caixa de colocação (12×7, virada ao contrário) ficava como obstáculo; SPA — fato de banho/roupão reconstruíam a cabeça de maneiras diferentes.
- **Lições:** (1) o limite de gastos da organização (HTTP 429) para todos os agentes ao mesmo tempo — o trabalho fica no disco e retoma-se com SendMessage; (2) agentes deixaram pastas de QA no repo (`.qa-paint`, `.qa-post`, `.qa-lm`) — pedir sempre `C:/tmp/...` e verificar o `git status` antes do commit; (3) com 4 agentes a editar `main.ts` em paralelo não houve conflitos porque cada um só acrescentou linhas num ponto; (4) a cobertura de uma elipse com caixas cujos cantos estão sobre ela deixa um entalhe ≈ cos(Δ/2) — calcular antes de confiar.
- `.tmp/`: sem `.md` a promover. Passos LINEAGE/bootstrap N/A.

## 2026-11-29 (2.ª janela) — banco de jardim (#SS → #SEP)

- **Pedido do Telmo (captura):** no banco de jardim ela "sentou-se em pé e de costas".
- **Causa:** `buildBench` (src/play.ts) só punha y = 0,5 e não virava a personagem nem usava a pose sentada.
- **Feito e testado:** o banco passa a ter `seat` (SwingSeat, como o sofá/cadeiras da casa): 2 lugares, de costas para o encosto (`siteHeading(site, π)`), pernas para a frente, qualquer tecla/toque levanta-a à frente do banco. `dataset.bench` com `?debug` para o QA. Browser (Porto, Enter → sentada; ↑ → levanta), 0 erros na consola; `ip.txt` limpo.
- **Não verificado:** se o banco da captura era este (há bancos também nas paragens de autocarro e no Porto junto às gaivotas — esses não têm sentar); validação do Telmo.
- **Lição:** heading 0 = olhar para −Z; virado para a direção local +Z de um site = `siteHeading(site, Math.PI)`. Não há Python nesta máquina — editar com Edit/sed.
- Passos LINEAGE/bootstrap N/A.

## 2026-12-07/08 — ex-líbris, personagens, Lua/final, Season 2 no papel (#SS → #SEP)

- **Commits (13, todos em `origin/main`, último `d5f0e86`):** c69b118 · 3a6a3a7 · cb8a4e8 · a621598 · 2455499 · 16f4748 · 6b67d3f · 13ce565 · 6da320d · 7d339f6 · 890280c · e3f0c56 · d5f0e86.
- **Ex-líbris novos:** Roma (Coliseu, Escadaria de Espanha + Barcaça) · Porto (Ponte D. Luís I + Gaia, Igreja do Carmo, Casa da Música com concerto clássico em ciclo) · Paris (Arco do Triunfo, Gioconda, Palácio de Versailles) · Pequim (Palácio Imperial) · EUA (Niagara Falls no lugar do castelo "Parque Arco-Íris", que o Telmo nunca pediu) · Lua (Neil Armstrong e Buzz Aldrin com 13 perguntas, Eagle, bandeira; sem marcianos).
- **Personagens:** 27 (modal "Mais personagens", ordem alfabética, Emma por defeito); violinista (Varsóvia, Chopin), pintor (Roma); corredor com pista de 30 m e contagem; guarda-redes; trolha; pinhata (México); festas ao cão (Paris); vólei (Rio); trenó e neve espalhada (Nuuk); crianças do México em grupo.
- **Correções de sistema:** `claims.ts` (41 → 0 sobreposições nas 16 cidades) · clique numa pessoa faz a ação · tabela `PRONOUNCE` + nomes em inglês (audio.ts) · máquina do tempo: só joias apanhadas na Lua (10; 2 em dev), escondida até lá, vento destapa, ela entra pela porta · ecrã final "Brevemente: Rainbow 2" (o jogo termina; nunca volta à Lua).
- **Season 2:** só documento (`docs/season2.md`, 21 níveis, Templários no nível 10) + transição vórtex → branco → vale dos dinossauros, **só em dev/localhost**. Nenhum nível jogável.
- **Decisões do Telmo:** nomes exatos e reais, didático (memória `feedback_rainbow_names`); lançamento internacional; nomes do jogo em estudo (Hello Mundo: .com estacionado na Netim desde 2008; .app/.games/.kids/.fun livres).
- **Lições:** (1) não construir alternativas a pedidos sem perguntar (Parque Arco-Íris); (2) não fazer commit com um agente a meio no mesmo ficheiro (e3f0c56 levou trabalho a meio da Lua para produção); (3) "continua" não é aprovação de push (o classificador bloqueou — pedir "faz push"); (4) o browser de testes não tem som nem vozes: tudo o que é áudio ficou por ouvir.
- `.tmp/` e `C:/tmp/rqa/`: só capturas e scripts de QA, nada a promover. LINEAGE/bootstrap: N/A (uma janela).

## 2026-12-08 (2.ª janela) — Season 2: níveis 1 Dinossauros e 2 Cavernas (#SS → #SEP)

- **Sem commit** (working tree; à espera de "faz commit" / "faz push"). Publicado continua `d5f0e86`.
- **Nível 1 Dinossauros** (`CITIES[16]`, `kind: 'dino'`): dino.ts (vale), dinoplay.ts, dino-models.ts (modelos tirados do antigo
  season2-preview.ts, apagado), dinoguide.ts (Pipo). Velocirraptores (`Monsters look: 'raptor'`), 14 perguntas `city: 'Dinossauros'`,
  `weather.setTimeless`, `GameCtx.useUp/bagCount`. Entrada: botão do ecrã final (timewarp.ts acaba no branco e o jogo entra por baixo) ou
  Definições → Season 2. Fechado por `SEASON2_OPEN` (dev localhost / `?debug`).
- **Nível 2 Cavernas** (`CITIES[17]`, `kind: 'caves'`): caves.ts, caveplay.ts (família, fogueira, gruta pintada, pesca, bagas, colar,
  tambor, Nara), lobos (`look: 'wolf'`, `fear` = fogo), roupa de peles (`Character.setEra('era-peles')`), 13 perguntas `city: 'Cavernas'`.
  Partilhado: eramachine.ts (máquina do tempo com salto para a época seguinte), `GuideLook`, `isEraLevel`.
- **Pedidos do Telmo a meio (todos feitos e testados):** "não encontro a pegada gigante" (fetos tapavam o trilho entre os cantos —
  agora livre ao longo do caminho, pegadas maiores, laje com brilhos) · "vim à máquina e nada acontece" (raio 3,3 < 3,75 nas esquinas;
  sem resposta visível; fala perdida — raio 4,3, anéis/luzes/som sempre, fala em fila) · "Cavernas lê-se Cavérnas" (PRONOUNCE) ·
  "as moedas podem ser as normais" (conchas tiradas, código ficou sem uso) · "apanhar os tesouros é complicado… apanhei o peixe, as bagas
  e a lamparina e nada aconteceu" (tesouros passam a estar à vista a brilhar; falas perdiam-se: `ctx.say` só guarda a última em espera e
  o `speaking` pode ficar preso — fila `tell` com uma fala de cada vez e limite de 5/9 s).
- **Testado no browser:** percursos dino1–5 e cave1–3 (`C:/tmp/rqa/`), salto Dinossauros → Cavernas, entrada pelo ecrã final, 16 cidades
  da S1 (2×), 0 erros na consola. **Não verificado:** som, fps em tablet, validação do Telmo do resto.
- **Lições:** (1) `world.interactables` é lido uma vez — interações criadas depois (a lamparina) nunca disparam; criar tudo no construtor;
  (2) nos scripts de QA da S2 o guia abre perguntas que pausam tudo — responder sempre; (3) "manter espaço livre" tem de ser ao longo do
  caminho, não só nos pontos; (4) recompensas escondidas atrás de tarefas não se percebem aos 7–8 anos — tesouros visíveis.
- `.tmp/`: só capturas antigas, nada a promover. LINEAGE/bootstrap: N/A (uma janela).
- **Adenda (2026-12-09):** o Telmo pediu "faz commit e push" → `4d42566` (Season 2 + docs) + `4cbbce7` (CONTEXT). Vercel publicou
  (bundle `index-D18du5bS.js` = build local). Season 2 continua fechada no site (`SEASON2_OPEN`: só com `?debug`).

## 2026-12-09 — Season 2: correções do Telmo + nível 3 Mesopotâmia (#SS → #SEP)

- **Pedidos do Telmo (jogou os níveis 1–2):** "não se percebe que tesouros são" · "não podemos cobrar por pegar fruta" · "roupa e tendas parecem índios" · "tarefa difícil, sem acordar o tiranossauro" · "porque não há cavernas nas rochas com fogo à porta?" → objetivo falado à chegada + `Hud.setTreasures`; 2 tesouros à vista + 1 difícil (`sleeper.ts`, macaquinho do chinês: T. rex / urso-das-cavernas); fruta grátis dada ao tricerátopo; peles rasgadas, sem franjas; grutas na parede de rocha (`CLIFF`, `buildCliff`) com fogueira à porta (afasta lobos). Commit `cf6a809`.
- **"cria o nível 3"** → Mesopotâmia (`CITIES[18]`, meso.ts + mesoplay.ts): zigurate com `towerClimb` (jogo real de Ur), roda na oficina, ladrão da tábua de barro (perseguição), oleiro, escrita cuneiforme, comporta/campos, carroça, mercado, pastor; guia Kiri + 13 perguntas; ladrões `look: thief`; roupa `era-sumeria`. Commit `e6a725b`.
- **Testado no browser:** cada tesouro, subir/descer, pote, escrita, comporta, carroça (−2), salto Cavernas → Mesopotâmia, ladrões; 0 erros; tsc + build OK. Corrigido no teste: raios do torno (2,7) e da carroça (3,9); ladrão mais rápido (6,1 m/s, cansa aos 12 s).
- **Não verificado:** som; dificuldade real do ladrão para 7–8 anos; fps. **Sem push** (local 2 commits à frente de `4cbbce7`).
- **Escolhas minhas por validar:** tesouros (roda · jogo de Ur · tábua), ladrão como tarefa difícil (em vez de outro "sleeper"), nome Kiri, roupa suméria.
- **Lição:** raios de interação têm de cobrir a distância a que a personagem fica parada pelos obstáculos (torno, carroça) — testar com Enter ao lado, não só com clique.
- `.tmp/`: só capturas antigas. LINEAGE/bootstrap: N/A (uma janela).

## 2026-12-12/13 — Season 2 níveis 4–9 + muitas correções jogadas pelo Telmo (#SEP)

- **Níveis construídos** (agentes em segundo plano, um de cada vez porque partilham main/cities/eramachine): 4 Egito (Nefer; Esfinge, corda com tambor) · 5 Grécia (Dafne; lira pelo som, máscara, coroa de oliveira com 3 provas) · 6 Roma (Lívia; denário, ânfora, coroa de louros na corrida de bigas) · 7 China (Mei; seda, papel, bússola na torre da muralha) · 8 Bagdade (Zahra; astrolábio, livro dos algarismos, lâmpada mágica + tapete voador) · 9 Vikings (Sigrid; corno, capacete sem cornos, pedra-do-sol a remar pela Estrela Polar). Tesouros dos níveis 6–9 escolhidos com o Telmo antes de construir.
- **Transversal:** máquina do tempo enterrada/escondida (só antena; aparece com 3 tesouros + 100 moedas; vê-se a entrar) · comida grátis de energia por época (`erasnack.ts`) · guias que não fogem, saem da frente, não entram em sítios proibidos · descida segura de passeios · sem seleção azul de texto.
- **Correções pedidas pelo Telmo a jogar:** Meri→Nefer, corda (ela ao lado, tambor audível, guia calada, janela larga, pegar no BUM conta), braços com sinal trocado, Esfinge, pirâmide fechada por dentro, ícone da máscara, lira em vez da coruja, casas gregas (telhado ao contrário), salto em comprimento (zona verde, "tlim"), bancadas de pedra, pistas laranja, termas sem rodar a vista, gladiadores (espada, um só vencedor, sem "a fingir"), rampa da muralha, Zahra a tapar a gruta, contador de costas, máquina antes das 100 moedas e encostada a uma casa, barco viking (nunca sozinho; sair na ilha e ir a pé), rocha da amonite trocada, tricerátopo (descer preso; arbusto longe), Nara a fugir, pele a flutuar nas grutas.
- **Commits:** `951a6c4` (níveis 4–5) · `e0aa6a8` (6–7) · `fad0472` (8) · `7cace88` (9 + máquina) · `b6dd72b` (energia + correções) · `f11b1c1` (correções). Todos com push (conta telmomaria).
- **Lições:** (1) janelas de tempo para crianças: ≥0,7 s e a contar com a reação ao movimento (0,3–0,5 s depois do sinal); (2) "começa aqui" tem de se ver (zona verde) — círculos invisíveis pequenos falham; (3) guias que fogem impedem as perguntas — ir ter com eles deve dar pergunta; (4) agentes a meio podem partir o dev (importar ficheiro ainda não criado) — pedir árvore sempre carregável; (5) o jogo pausa aos 30 s sem input: os scripts de QA têm de carregar numa tecla; (6) figuras `buildFolk` olham para −Z: braço x positivo = para a frente.
- **Não verificado:** som, fps em tablet, `avoid` em Roma/Vikings, regresso do barco ao cais. Capacidade alta (sessão longa, 1 compactação).
- `.tmp/`: nada a promover. LINEAGE/bootstrap: N/A (uma janela).

## 2026-12-13 (noite) — Pai Natal, casas gregas com pátio, casa dos banhos (#SS → #SEP)

- **Respostas do Telmo às perguntas pendentes:** pescadora viking só paga os 3 primeiros peixes (`vikingplay.ts`); casas gregas
  com pátio → "faz duas" + "uma casa dos banhos onde eles se banhavam, onde a personagem se pode banhar e outras pessoas".
- **Grécia:** `COURT_HOUSES` (2 casas atrás da stoa: poço + tear; altar + oliveira + avô + crianças aos ossinhos; câmara dentro do
  pátio via `cameraBox`) e `BATHS` (sala redonda com 7 banheiras de barro; `TubSeat`, ajudante que dá a volta ao anel e deita água
  morna, energia como o SPA; `greeceBlocked` para soldados e Dafne). Testado no browser (gre10.mjs): pátio 6,4 m era pequeno de mais
  para a câmara → casas de 14 m com pátio de 8,4 m; pernas fora da banheira → sentada mais junto ao encosto.
- **Pai Natal (`src/santa.ts`):** 1–25 dez., cidades cristãs da S1 (sem Pequim, Tóquio, Lua), na Casa (`House.chimney()`): trenó com
  6 renas pousa no telhado, desce pela chaminé, 10 s, sobe e parte pelo ar com sinos; "Olha para o céu!" levanta a câmara
  (`skyGazeT`). Telmo: "Ho Ho Ho" lê-se [ROU ROU ROU] → `PRONOUNCE` (também o "Ho ho" dos vikings). Testado no Porto
  (santa1.mjs, todas as fases, 0 erros) e Pequim (sem Pai Natal).
- **Commits:** `546b190` (tudo) + este fecho; push pedido pelo Telmo ("faz commit e push").
- **Não verificado:** som (sinos, "Rou, rou, rou", vozes), Pai Natal nas outras 12 cidades, pescadora no browser, fps.
- **Escolhas minhas por validar:** Moscovo incluído; saco cheio à chegada e à partida; repete a cada ~4 min se ela estiver perto.
- **Lição:** um pátio fechado precisa de ≥8 m para a câmara de 3.ª pessoa caber lá dentro sem colar à cabeça dela.
- `.tmp/`: nada a promover. LINEAGE/bootstrap: N/A (uma janela).

## 2026-12-15 — Season 2 nível 10 Idade Média + tesouros do nível 11 (#SS → #SEP)

- **Tesouros escolhidos com o Telmo:** nível 10 = escudo com brasão · pergaminho iluminado · espada (a chave do castelo saiu). Propus
  quintana como treino; o Telmo: "não, só a justa". Nível 11 (Mali) = manuscrito · placa de sal · pepita de ouro no garimpo do rio;
  o Telmo rejeitou "tocar 3 vezes" ("não é senso comum") → abanar a cabaça às voltas; caravana em fila fica como atividade.
- **Construção (#SUB, 2 forks em paralelo):** o master escreveu primeiro o contrato (`src/medieval.ts`: constantes, `medievalBlocked`,
  interface `MedievalWorld`); fork 1 = mundo (`medieval.ts`), fork 2 = jogo (`medievalplay.ts`); master = ligações (cities, main,
  roupa `era-medieval`, monstro `cavaleiro`, 13 perguntas, `apple-tree` em erasnack) e documentação. Zero conflitos.
- **Ajustes dos forks ao contrato:** cercado dos cavalos e torre sineira mudados de sítio, portão 5,6 m (a câmara ficava presa no lintel),
  `drawLetter`/`glowTex` exportados; `ctx.hold(true)` congelava animações (corrigido no jogo); escudo às costas precisa de um grupo filho.
- **Commit:** `ebd80b3` com push (conta telmomaria), pedido pelo Telmo.
- **Não verificado:** som, 2.ª justa, largar o cavalo a meio, viagem Vikings → Idade Média, fps; correntes da ponte paradas.
- **Lição:** com o contrato escrito antes, dois forks no mesmo nível (mundo + jogo) trabalham em paralelo sem se pisar.
- `.tmp/`: nada a promover. LINEAGE/bootstrap: N/A (uma janela).

## 2026-12-15 (tarde) — correções da Idade Média jogadas pelo Telmo, igreja, revisão #T, Dinossauros maiores (#SEP)

- **Correções pedidas a jogar (commit `cf94516`, push):** lança que "nem lhe toca" (cavalos a 1,15 m da barreira; lança aponta ao escudo; toque quando a ponta lá chega — medido: 0,18 m) · espada com 5 puxões e bem segura na mão · touca que tapava a cara · telhados sem telhas laranja (colmo, tabuinhas, lousa) · cruzes na igreja · cavaleiros negros com espada · câmara presa no portão do castelo (`cameraBox` no pátio) · **igreja onde se entra** (nave, bancos, vitrais, altar, monges com canto gregoriano, 7 velas).
- **#T revisão da Season 2:** `art-pedra`/`art-mascara` com o mesmo id em duas épocas mostravam o tesouro errado no inventário → re-registo por época (verificado no browser); objetos de tarefas a meio (`ERA_TASK_ITEMS`) ficam para trás na máquina. Por decidir: acessórios gravados que passam de época; épocas 1–4 sem `avoid`/`blocked`.
- **Área:** o Telmo achou todas as épocas apertadas (120–140 m vs 280 m na S1). Piloto: Dinossauros 180 × 180 m (`SPREAD` 1,5). Testado: todos os sítios no lugar, 0 erros.
- **Por enviar:** revisão #T + piloto (sem commit — o Telmo ainda não pediu).
- **Lição:** "tem-se que clicar 5 vezes" era um pedido, não uma queixa — confirmar no código o comportamento atual antes de decidir o sentido.
- `.tmp/`: nada a promover. LINEAGE/bootstrap: N/A (uma janela).

## 2026-12-15 (noite) — escudo nos Dinossauros, cascata, jogadores em paralelo (#SEP)

- **Telmo a jogar o piloto:** o escudo da Idade Média aparecia nos Dinossauros e flutuava ao lado → acessórios de época só na sua época (`ERA_WEAR_HOME`/`shownWear`, gravados, voltam ao regressar) e slot `back` preso ao corpo (character.ts — também S1). "A cascata parece um edifício" → falésia com `rockFace` (rocha natural, cimo verde, pedregulhos, palmeiras). Testado no browser, 0 erros.
- **Pergunta (#SUB, respondida sem subagente — um só facto):** vários jogadores na versão publicada não se afetam (progresso em `localStorage` por aparelho/browser); no mesmo browser partilham o jogo. Registado no CLAUDE.md.
- **Commits:** `ce3bba3` (revisão #T + piloto + docs) · `be9359c` (acessórios, escudo, cascata). Push pedido pelo Telmo.
- **Ainda por decidir:** alargar as outras 9 épocas (depois de o Telmo jogar os Dinossauros); sítios proibidos nas épocas 1–4.
- `.tmp/`: nada a promover. LINEAGE/bootstrap: N/A (uma janela).
