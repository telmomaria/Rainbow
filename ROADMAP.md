# ROADMAP — Rainbow

**Legend:** ✅ done · ⬜ to do · 🔄 in progress · ⛔ blocked / won't do

**Visual rule:** quando TODOS os items de uma secção (`##`/`###`/`####`) estão ✅ (zero ⬜),
envolver o título em `<span style="color:#4ade80">...</span>` para scan rápido.
Aplicar no Session End Protocol.

---

## 🎯 NEXT (max 5 actions · owner + blocker columns)

| # | Action | Owner | Blocker |
|---|---|---|---|
| 1 | Telmo joga a versão publicada (Pai Natal no ar até 25 dez.) e **ouve o som** (sinos, "Rou, rou, rou") (vozes, pronúncias, inglês dos astronautas, Casa da Música, violinista, corrida); lista o que afinar | Telmo | none |
| 2 | Medir fps num tablet médio (Casa da Música 15–19 fps no teste; Nuuk nevada; 27 personagens) | Telmo + agent | tablet |
| 3 | Nome escolhido: **Hello Mundo** (2026-12-17; já no jogo). Registar hellomundo.app (principal) + hellomundo.games (redireciona) e ligar na Vercel. Sem registo de marca por agora. Patrocínios/Creative Europe: [docs/patrocinios.md](docs/patrocinios.md) | Telmo | none |
| 4 | Season 2 — níveis 1–10 feitos, só em testes; o Telmo joga os Dinossauros maiores (piloto 180 m) e decide alargar as outras épocas; joga 6–10 e valida; depois o nível 11 (Reino do Mali, tesouros já escolhidos); decidir se publica | Telmo | none |
| 5 | Rever o registo de IPs antes de divulgar o jogo | Telmo | divulgação |

---

## 📋 Planned

### 🔴 Critical
- ⛔ Mundo OSM estilizado por cidade — o Telmo decidiu a 2026-11-15 não usar mapas reais (grandes demais para as crianças); o mundo gerado fica
- ⛔ Morada de início nas Definições — cancelada (Telmo: spawn/arranque fica como está; sem address settings)
- ⬜ **Brief de 2026-11-15** (decidido pelo Telmo; os números propostos estão por aprovar no canvas, regras R01–R18):
  - ⬜ Indicadores de energia e de humor (5 caras; o humor desce um nível a cada 20 min de jogo); hospital grátis, serviços pagos
  - ⬜ Notas de 20 moedas (1 por cada 100 moedas) · joias com uso (banco e outros) · uma joia em cada ex-líbris
  - ⬜ Polícia que aparece raramente e faz uma pergunta simples (em inglês em Londres, 1.º ano) · perguntas do dia a dia
  - ⬜ Personagens com quem falar (elfo, fada, rei, feiticeiro, aviador, corredor, futebolista) e profissões — I04 heróis, I05 astronauta e I08 guardião removidos (pedido Telmo)
  - 🔄 Interações (✅ 2026-11-29: pintar parede, correios, animais com som, pássaros, praia): pintar parede, carta nos correios, escorrega, bola, beber na fonte, praia, animais com som, pássaros, duplo clique apanha flor, dar flor
  - ⬜ Serviços pagos: cabeleireiro (escolher penteado), sapatos, roupa, acessórios, massagem, SPA
  - ⬜ Escadas em edifícios onde os monstros não sobem · gatinho na árvore com escada (o unicórnio voa) · palco para cantar e ganhar moedas
  - ✅ Cidades com ex-líbris (2026-11-17): Porto Clérigos · Roma Trevi · Londres relógio+roda · Paris torre · Varsóvia×6 · Pequim muralha (~128 m, 7 torres) · Tóquio templo · Rio teleférico · Moscovo São Basílio · EUA×4. **2026-11-28/29:** México, Madrid, Vilnius, Nuuk e Reiquiavique feitos — todas as cidades têm ex-líbris, joia em cada atração (vale 3). Área a dobrar: por confirmar (Lua / Nuuk / não). Traçados de rua ainda partilhados
  - 🔄 **Final do jogo (código existe):** Nuuk → EUA (Estátua, Ponte, Niagara Falls, Hotel das Fontes; foguetão Cabo Canaveral) → Lua (altar + joias). Joias: as que tem + 10 (2026-11-19). Área a dobrar: ignorada. Morada/arranque: cancelada
  - ⬜ Casa mais alta e maior, vista também com a câmara normal (não só de cima)
- ✅ Seleção de personagem: 12 originais (Emma · Estrela · Bia, Valentina, Inês · Zuca · Íris · Maria · Clara · Tomás · Vega · Alice)
- 🔄 Personagens-NPC com perguntas — 227 perguntas (2026-11-19: ~65 por disciplina + 2–3 por cidade; polícia de Londres com 8 em inglês), voz, 3 opções; errar → volta em ~3 min sem revelar; falta voz pt-PT garantida
- ✅ Bichos maus: spawn em função das moedas, falam, atrapalham, batem (perde moedas)
- 🔄 Subida de nível aos 100 moedas → próxima cidade — viagem feita; 16 níveis até à Lua; cidades ainda partilham grelha (faltam traçados próprios). Ordem: Porto → … → Nuuk → Estados Unidos → Lua
- ⛔ Atribuição "© OpenStreetMap contributors" — sem dados OSM, não se aplica
- ⬜ Saves anteriores a Tóquio: o índice 9 recua uma cidade entre Rio e Nuuk (sem migração)

### 🟡 Important
- ✅ Interatividade sem UI: botão→luz, entrar/conduzir carro, dar moeda a um pobre, + 12 adereços por cidade
- ⬜ Roupas para encontrar e trocar fora da feira. A feira já grava acessórios (`save.wear`); chapéus, capa e arco por decidir
- ⬜ Áudio: músicas/sons originais por personagem e cidade
- ✅ Pai Natal de 1 a 25 de dezembro nas cidades cristãs (2026-12-13)
- ⬜ Desempenho ≥30 fps em tablet médio (LOD, instancing, culling)

### 🟢 Nice-to-have
- ⬜ Mais bancos de perguntas / dificuldade adaptativa
- ✅ Deploy estático (Vercel: https://rainbow-alpha-liard.vercel.app/, a cada push) + registo de visitas (`npm run ips`, 2026-11-26)
- ⬜ Limites conhecidos, sem data: autocarro não usa as pontas das ruas; bilhete do concerto não fica preso à sessão; espectadores atravessam-se

### 🔮 Rainbow 2 e 3 — proposta (por decidir, 2026-12-08)
- ✅ **Season 2 — revisão de consistência (#T, 2026-12-15):** tesouros com o mesmo id em duas épocas (`art-pedra`, `art-mascara`) mostravam o ícone/modelo errado → re-registo por época; objetos de tarefas deixados pela máquina do tempo (`ERA_TASK_ITEMS`). ✅ Acessórios de época só na sua época (`be9359c`). ⬜ Por decidir: Egito/Cavernas/Mesopotâmia/Dinossauros sem `avoid` para a guia nem `blocked` para os bichos maus.

> **Season 2 aprovada em linhas gerais (21 níveis, com a Idade Média e os Templários no nível 10): documento em [docs/season2.md](docs/season2.md).** A lista abaixo é a proposta anterior (15 níveis).
Jogo para lançar **internacionalmente**: história do mundo, não só de Portugal (Telmo tirou "Nasce Portugal", "Primeiros voos", "25 de Abril").
- **Season 2 — a máquina do tempo leva-a pela história** (15 níveis propostos, por ordem): Dinossauros · Homens das cavernas · Mesopotâmia (roda, escrita) · Antigo Egito (África) · Grécia Antiga (Jogos Olímpicos) · Império Romano (a Roma da S1 "nova") · China imperial · Idade de Ouro árabe (Bagdade, Casa da Sabedoria, números, astrolábio, Alhambra) · Vikings · Reino do Mali (Tombuctu, Mansa Musa — África) · Maias e Incas (Machu Picchu — Américas) · Era dos Descobrimentos (mundial: Vasco da Gama, Colombo, Zheng He) · Renascimento (oficina de Leonardo da Vinci) · Japão dos samurais · Comboio a vapor e invenções.
  - Para chegar ao "hoje" (escolher 2–3): II Guerra — os salvadores (sem batalhas) · Queda do Muro de Berlim · Nelson Mandela · Covid (versão leve) ou "Hoje".
  - Extras possíveis: Grande Zimbabué, Linhas de Nazca, Amazónia, Taj Mahal, Rota da Seda (Marco Polo), navegadores polinésios / Ilha de Páscoa, Marie Curie, Jogos Olímpicos de 1896. Evitar (7–8 anos): Pompeia, Titanic, escravatura, batalhas.
  - Ideias transversais: moeda de cada época · artefactos da época no lugar das joias (a máquina precisa deles) · perguntas por época · roupa a mudar com a época · uma criança de cada época como guia.
- **Season 3 — o futuro:** Terra do futuro · Marte · Europa (lua de Júpiter) · planetas imaginários (doces, cristais musicais, nuvens, animais luminosos) · o arco-íris · mundo encantado Rainbow (reencontro de todas as personagens) → fim.

---

## <span style="color:#4ade80">✅ Completed (compressed)</span>

- ✅ #NP — scaffold v7 gerado, stack decidida, repo ligado (2026-11-11)
- ✅ Bootstrap Vite 8 + Three.js 0.187 + TS, porta 1234; mundo placeholder; personagem placeholder (2026-11-11)
- ✅ Controlos setas + rato/toque (clicar-para-andar, arrastar câmara, roda/pinça zoom), colisões; candeeiro que acende ao tocar — verificado no browser (2026-11-11)
- ✅ Velocidade +30% (6,5 m/s); moedas (1) em rastos de 5 + joias (5) com respawn; contador; localStorage (2026-11-11)
- ✅ Perguntas faladas: 5 personagens com pergunta, 3 opções (clique · 1/2/3 · ←↑→), certo = +10, errado mostra a certa e a pergunta nunca se repete (2026-11-11)
- ✅ Contadores no ecrã: moedas · joias apanhadas · respostas certas (ícone ?), gravados em localStorage; áudio desbloqueado no 1.º gesto (2026-11-11)
- ✅ Errar não revela a resposta e a pergunta volta ~3 min depois; moedas mais espalhadas (36, rastos de 3); posição gravada (reload não volta ao início); THREE.Timer + PCFShadowMap (2026-11-11)
- ✅ Viagem aos 100 moedas (ecrã + chegada falada, 13 cidades, nome da cidade no canto) e bichos maus (perseguem, provocam, empurram, -3 moedas) (2026-11-11)
- ✅ Aeroporto + voo animado entre cidades; voz masculina p/ monstros quando existe; ícone (estrela arco-íris) + manifest; botão Casa (2026-11-11)
- ✅ 10 personagens originais + ecrã de escolha; carro conduzível; pobre; 12 adereços interativos (2026-11-11)
- ✅ Gato na árvore, carro com porta/condutor visível, padaria+pombos, doces, adeptos, bar, trânsito+hospital, tempo real, ecrã inicial, definições, pausa por inatividade (2026-11-11)
- ✅ Compras só com clique/Enter, inventário lateral, definições no ecrã inicial, luz pela hora local + candeeiros de rua (2026-11-11)
- ✅ Casa com 5 divisões e objetos interativos (cores da bandeira), Tóquio, feira popular com 15 diversões e acessórios gravados (2026-11-14)
- ✅ Concerto de 20 em 20 min (contagem, público e artistas entram/saem), piscina (cabines, 3 estilos, espreguiçadeiras), autocarro com paragens e linhas, baloiço montável, Vega e Alice, trânsito sem bloqueios, primeira cidade = Porto (2026-11-14)
- ✅ Página principal acessível em jogo (também no hospital), ⚙ Definições com Zero/Fácil/Médio/Difícil, Novo jogo com confirmação (2026-11-12)
- ✅ Perguntas lidas devagar (0,75), pernas para a frente ao sentar, som da chuva nas Definições (Sem som/Médio/Normal), aterragem vista do lado de lá da pista, gato a passear, ninguém parado na rua (2026-11-15)
- ✅ Serviços cobertos + salão `replacesHair` + atrações por cidade + folk fracos removidos (`d10eb65`, 2026-11-17)
- ✅ Ex-líbris polish (`ca1913c`, 2026-11-19)
- ✅ Lua: máquina do tempo → Rainbow 2, joias +10, cápsula na nave, cometas; 227 perguntas (`192551c`, 2026-11-19)
- ✅ Parque infantil, lojas com provador, massagem, SPA, feira 0–12 visitantes, fotógrafo, bandeiras reais, trotinete (`52ab1b0`, 2026-11-19)
- ✅ WIP de `cd46b39` terminado e testado (2026-11-21): carta/caixa de correio/caixotes, macaca + borboletas, avião de papel/ponte/penso/sopa, padaria + Muralha + gongo, Moscovo (São Basílio + baú), estádios nas cores da bandeira, moedas dentro do chão
- ✅ Cidade (testes) nas Definições; Varsóvia (castelo, joias, escadaria do Palácio, `activeClimb`); parque 20×19 com escadas acessíveis; SPA 13×11; rei fora de Moscovo; `CITY_WITHOUT` (5 cidades); aurora boreal em Reiquiavique; joias sem spoiler da Lua (2026-11-21, `2dcf258`)
- ✅ Escorregas do parque a sério (subir, sentar, deslizar, câmara de lado); rei só em Londres; Reiquiavique sem bar + pescador (2026-11-21, `705615f`)
- ✅ Lote 2026-11-28/29 (`a5a0504` … `69f6004`): ex-líbris em todas as cidades, joias ×3, praia, ponte, rodeo, padaria, animais, pássaros, correios, parede de pintar, correções (hospital, massagem, Trevi, pista, London Eye, SPA)
- ✅ Torres: rodar a vista e descer no topo; Rio (Pão de Açúcar, bondinho, Cristo Redentor); aviador (ela lança o avião); Nuuk sem feira + zona de neve; tanque em Moscovo; Estátua da Liberdade (escadas, subida, tocha); passeio do Hotel das Fontes; bandeiras verificadas; matriz por cidade  + Lua (fato, ±60 m, saltos, "Continuar" corrigido), sem energia 4,7 m/s (2026-11-22, sem commit)

---

## v-Log

| v | Date | Summary |
|---|---|---|
| v1 | 2026-11-11 | #NP: scaffold, stack Three.js+Vite+TS, mapa OSM estilizado, regras de jogo e controlos (setas + rato) |
| v1.1 | 2026-11-11 | Bootstrap jogável: cena, personagem placeholder, setas + rato, colisões, 1.º objeto interativo |
| v1.2 | 2026-11-11 | Moedas, joias, contador, gravação; perguntas faladas com 3 opções |
| v1.3 | 2026-11-11 | Contadores de joias e respostas certas |
| v1.4 | 2026-11-11 | Repetir perguntas erradas mais tarde, moedas espalhadas, posição gravada |
| v1.5 | 2026-11-11 | Viagem entre cidades aos 100 moedas; bichos maus |
| v1.6 | 2026-11-11 | Aeroporto e voo, ícone, Casa, 10 personagens, carro, pobre, 12 adereços |
| v1.7 | 2026-11-11 | Cidade viva: lojas, pombos, adeptos, bar, trânsito, hospital, tempo real, gato na árvore; ecrã inicial e definições |
| v1.8 | 2026-11-11 | Compra por clique, inventário, definições no início, dia/noite real com candeeiros |
| v3.5 | 2026-12-13 | #SEP: Pai Natal em dezembro nas cidades cristãs (santa.ts, "Rou, rou, rou"); Grécia com 2 casas com pátio e casa dos banhos; pescadora viking só paga 3 peixes — `546b190`, com push |
| v3.4 | 2026-12-13 | #SEP: Season 2 níveis 4–9 (Egito, Grécia, Roma, China, Bagdade, Vikings); máquina do tempo enterrada (3 tesouros + 100 moedas); energia por época; guias que não fogem; muitas correções jogadas pelo Telmo — `951a6c4`…`f11b1c1`, publicado fechado |
| v3.3 | 2026-12-09 | #SEP: Season 2 — objetivo dito + contador, 2 tesouros à vista + 1 difícil (sleeper.ts), fruta grátis, grutas com fogo à porta (`cf6a809`); nível 3 Mesopotâmia (`e6a725b`); sem push |
| v3.2 | 2026-12-08 | #SEP: Season 2 níveis 1 (Dinossauros) e 2 (Cavernas) jogáveis só em testes (SEASON2_OPEN); máquina do tempo partilhada salta entre épocas; tesouros à vista; moedas normais — `4d42566` + `4cbbce7`, publicado fechado |
| v3.1 | 2026-11-29 | #SEP: todos os ex-líbris (México, Madrid, Vilnius, Nuuk, Reiquiavique) com joias ×3; praia do Rio, ponte e rodeo nos EUA, padaria, animais, pássaros, correios, parede de pintar; London Eye, SPA, hospital, massagem corrigidos |
| v3.0 | 2026-11-27 | #SEP: personagens renomeadas (Emma, Íris, Maria, Valentina) |
| v2.9 | 2026-11-26 | #SEP: registo de IPs (dev + Vercel Blob, `npm run ips`), dev com --host; deploy na Vercel registado |
| v2.8 | 2026-11-22 | #SEP: Clérigos (vista + descer), Rio novo com Cristo, aviador, neve em Nuuk, tanque, Estátua + Hotel das Fontes, Lua (fato, ±60 m, saltos; "Continuar" corrigido), sem energia 4,7 m/s, bandeiras, matriz por cidade; Lua sem energia 2,7, Casa na Lua corrigida, Pão de Açúcar só desce com toque, Clérigos ao centro (em curso) |
| v2.7 | 2026-11-21 | WIP terminado e testado; botão Cidade (testes); Varsóvia corrigida; parque, SPA, rei; cidades sem estádio/piscina/feira/concerto/trotinete; aurora boreal |
| v2.6 | 2026-11-20 | #SEP: Lua (máquina do tempo), 227 perguntas, parque, lojas com provador, SPA, feira, bandeiras; WIP interrompido pelo limite da API |
| v2.5 | 2026-11-17 | #SEP: polish ex-líbris (Londres/Paris/Pequim/Roma/Cultura/Rio/Estátua); Hotel das Fontes; obeliscos removidos; salão `replacesHair` já em `d10eb65` |
| v2.4 | 2026-11-15 | Final do jogo definido pelo Telmo: EUA (Cabo Canaveral) → Lua → entregar os diamantes; propostas US/LUA/FIM no canvas |
| v2.3 | 2026-11-15 | Brief didático do Telmo: sem mapas reais; 6 correções feitas; propostas (90/30/50, joias, ex-líbris, regras) à espera de aprovação |
| v2.2 | 2026-11-15 | #SEP: `68e30da` já em origin/main; NEXT duplicado (Lisboa) removido; 14 cidades e 12 personagens alinhados com o código |
| v2.1 | 2026-11-14 | Sessão 3: casa, Tóquio, feira popular (15 diversões), acessórios (#SEP) |
| v2.0 | 2026-11-14 | Sessão 2: concerto, piscina, autocarro, baloiço, 12 personagens, trânsito corrigido, Porto (#SEP) |
| v1.9 | 2026-11-12 | Menu principal em jogo, Definições (Zero…Difícil), confirmação de Novo jogo — fecho da sessão 1 (#SEP) |
