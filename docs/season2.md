# Rainbow 2 — Season 2: a viagem pela história

> Documento de conceção. Estado: **aprovado em linhas gerais pelo Telmo (2026-12-08). Níveis 1 e 2 construídos a 2026-12-08, nível 3 a 2026-12-09, níveis 4, 5, 6 e 7 a 2026-12-12 (só em testes, ver abaixo); níveis 8–21 por desenvolver.**
> Ligado a: [ROADMAP.md](../ROADMAP.md) (secção "Rainbow 2 e 3"), [CLAUDE.md](../CLAUDE.md) (regras do jogo),
> [matriz-cidades.md](matriz-cidades.md) (o que a Season 1 já tem).

## 1. A ideia

No fim da Season 1, na Lua, a personagem entra na **máquina do tempo** com as joias que juntou. Na Season 2 a máquina
leva-a **pela história do mundo**, dos dinossauros até aos nossos dias. Em cada nível ela chega a uma época, conhece uma
criança dessa época, explora, brinca, responde a perguntas e junta o que a máquina precisa para saltar para a época
seguinte. No último nível a máquina aponta para o futuro: é a ponte para a **Season 3**.

**Público:** 7–8 anos. **Mercado:** internacional. A história é **do mundo**, com todos os continentes representados.
Portugal entra onde tem um papel mundial (os Descobrimentos) e através de pessoas que importam a todos.

## 2. O que se mantém da Season 1

- Mundo 3D no browser, sem UI no mundo: descobre-se por movimento e toque; feedback por som, animação e voz.
- Controlos (setas + rato/toque), perguntas faladas com 3 opções, energia e humor, inventário, gravação no `localStorage`.
- **100 moedas por nível** para a máquina do tempo saltar (como o avião na Season 1); o que sobra passa para o nível
  seguinte.
- Nomes reais de pessoas, lugares e monumentos, ditos como o Telmo os escreve; **nunca marcas comerciais**.
- Tom infantil: **pode-se ver, nunca participar** em lutas ou guerra; **nada de sangue, feridos à vista, mortos nem horror**.
- A mesma personagem e as mesmas definições (incluindo a dificuldade dos "bichos maus").

## 3. O que é igual em todos os níveis

| Elemento | Regra |
|---|---|
| **Guia da época** | Uma criança da época recebe-a, mostra o sítio e faz-lhe as perguntas da época. |
| **Pessoas trajadas à época** | Em **todos os níveis exceto o 1** (dinossauros) circulam pessoas com roupa da época, a passear e a trabalhar (como as personagens das perguntas e de rua da Season 1). |
| **Bichos maus da época** | Substituem os monstros da Season 1, com as **mesmas regras**: perseguem-na mais devagar do que ela, tocar = empurrão e −3 moedas, nunca violência. Cada nível tem os seus (lista em cada nível). |
| **Moeda da época** | O contador muda de aspeto e de nome em cada nível. Funciona como as moedas da Season 1. |
| **Artefactos** | 3 por época (no lugar das joias dos ex-líbris), em atrações. A máquina do tempo só salta com os 3 e as 100 moedas. |
| **Roupa da época** | Ao chegar, a roupa dela adapta-se à época, sempre com a cara e o cabelo dela. |
| **Perguntas** | Banco da época (+10 moedas, conta no "?") e as perguntas gerais. Errou = não se revela e volta ~3 min depois. |
| **Chegada** | A máquina do tempo aterra; a narradora diz o ano e o sítio ("Estamos no Egito, há mais de quatro mil anos!"). |

**Como se ganha moedas (todos os níveis):** moedas no chão (em rastos de 3), perguntas certas (+10), atividades das
atrações (1–5), ajudar personagens de rua (1–3). **Como se gasta:** comida e bebida da época, passeios (barco, carroça,
camelo…), lembranças e acessórios que ficam na personagem, bilhetes para espetáculos.

## 4. Os 21 níveis

**Máquina do tempo enterrada (Telmo 2026-12-13, todas as épocas):** em todos os níveis a máquina do tempo está enterrada e escondida longe do sítio onde ela chega e do centro — só se vê uma antena a piscar — e só aparece quando ela tem os 3 tesouros: vem o vento, leva a areia e a máquina sai da terra. Para saltar (com as 100 moedas) vê-se a personagem a ir até à porta e a entrar; a porta fecha e a máquina parte. (src/eramachine.ts)

### 1 — Dinossauros (há mais de 66 milhões de anos)
| | |
|---|---|
| **Ambiente** | Vale com lago, fetos gigantes, vulcão ao longe (fumega, nunca explode). Sem pessoas. |
| **Atrações** | Lago dos braquiossauros (pescoços até às árvores) · ninho de ovos a chocar · vale de fósseis · cascata. |
| **Interativos** | Aproximar do ninho = ovos partem-se e saem bebés · seguir pegadas gigantes até um tesouro · tocar num tricerátopo = deixa-a subir para o dorso e dá uma volta · pterossauro que a acompanha a voar. |
| **Objetos** | Fetos que abanam, ossos, pedras com fósseis, géiser, ovos. |
| **Personagens** | Nenhuma pessoa (guia: um bebé dinossauro que a segue). |
| **Bichos maus** | **Velocirraptores** (pequenos, guinchos, fogem quando ela pára). |
| **Ganha** | Fósseis escondidos (2) · levar os ovos perdidos ao ninho (3). |
| **Gasta** | Nada (a fruta é grátis — Telmo 2026-12-09). |
| **Artefactos** | Fóssil de amonite · âmbar com um mosquito (era a pegada em pedra até 2026-12-12) · dente de tiranossauro (era o ovo até 2026-12-09). |

**Construído (2026-12-08, por validar pelo Telmo).** Nível 17 do jogo (`CITIES[16]`, `kind: 'dino'`): `src/dino.ts` (vale),
`src/dinoplay.ts` (o que se faz), `src/dinoguide.ts` (Pipo), `src/dino-models.ts` (modelos). Chega-se pelo botão
"🌀 Season 2 (testes)" do ecrã final (vórtice → branco → vale) ou pelas Definições → Cidade (testes) → Season 2 → 1.
**Ainda não aparece na versão publicada** (`SEASON2_OPEN` em cities.ts: só `npm run dev` em localhost ou `?debug`).
- Chegada: "Estamos no tempo dos dinossauros!" + "Há mais de sessenta e seis milhões de anos! Ainda não havia pessoas."
- Guia **Pipo** (bebé dinossauro verde): segue-a, dá pistas do que falta fazer e faz as perguntas (14 da época, `city: 'Dinossauros'`, + gerais), com a voz aguda.
- **Objetivo explicado à chegada** (Telmo 2026-12-09: "não se percebe que tesouros são"): a narradora diz que a máquina precisa de 100 moedas e de 3 tesouros desta época e diz os nomes. **Contador de tesouros** no canto superior esquerdo, ao lado dos outros (`Hud.setTreasures`): 🐚 🦶 🦷, cinzentos até serem apanhados. As pistas do Pipo são sobretudo sobre os tesouros que faltam.
- Ninho: ao chegar perto os 3 ovos partem-se (bebés). 3 ovos perdidos pelo vale (tocar = 🐣 no inventário) → levá-los ao ninho = +3 moedas cada. (O ovo de pedra deixou de ser tesouro a 2026-12-09.)
- **Tiranossauro a dormir** (Telmo 2026-12-09: "alguma tarefa que seja difícil, sem acordar o tiranossauro"), a oeste, deitado de lado para o vale; o **dente de tiranossauro** (tesouro) brilha à frente do focinho. Jogo do "macaquinho do chinês" (`src/sleeper.ts`): enquanto ressona (som + "Z" a subir) ela pode andar; para de ressonar, resmunga e levanta a cabeça (~1,4 s, quem ia por toque para) → abre os olhos ~2,6 s: se ela se mexer dentro da zona (15 m), acorda, ruge e empurra-a para trás (sem perder moedas), e volta a dormir. Depois de apanhar o dente dorme descansado.
- Vale dos fósseis: 4 montes com um osso (tocar = escava, +2 cada); a pedra grande do meio (com brilhos dourados) abre-se → **fóssil de amonite**.
- Pegadas gigantes (grandes e escuras, sem fetos por cima) desde mesmo à frente da chegada até à cascata → árvore muito antiga com o **âmbar com um mosquito** no tronco (brilhos dourados; até 2026-12-12 era a laje com a pegada de pedra). Há mais pegadas soltas, mais pequenas, pelo vale.
- Arbusto de fruta: tocar = fruta na mão, **grátis** (uma de cada vez). A fruta serve para o **tricerátopo**: chegar ao pé dele com ela = come e deixa-a subir; tocar nele / Enter = sobe e dá uma volta ao prado. Sem fruta abana a cabeça ("O tricerátopo tem fome. Traz-lhe uma fruta do arbusto!"). Os braquiossauros e os bebés também comem fruta (corações); o Pipo não (andava sempre ao pé dela e comia a fruta toda).
- Géiser (sozinho, ao chegar perto, ao tocar) · cascata com arco-íris (beber = energia) · fetos que abanam quando ela passa · pterossauro que a acompanha lá no alto · braquiossauros a beber no lago · vulcão ao longe (fumega).
- Bichos maus: **velocirraptores** (guincham, não falam; fogem quando ela pára; mesmas regras dos monstros).
- Máquina do tempo (onde chegou): tocar = lanche (energia cheia) e diz o que falta (100 moedas + 3 tesouros). Com tudo, a bússola aponta para ela e diz "pronta… a próxima época ainda está a ser preparada".
- **Confirmado pelo Telmo (2026-12-09):** a roupa dela não muda; os tesouros da época anterior ficam na máquina; moeda = as moedas normais. A energia vem da máquina do tempo e da cascata.
- QA (`?debug`): `rainbow-level` 16, `rainbow-dino` {arts: true} (os 3 tesouros) / {reset: true}; estado em `dino` no debug (`rex`: fase, vezes que acordou). Script: `C:/tmp/rqa/s2fix-dino.mjs`, `s2fix-dino2.mjs`.

### 2 — Homens das cavernas (Paleolítico)
| | |
|---|---|
| **Ambiente** | Vale frio, gruta grande, rio, mamutes e renas ao longe. |
| **Atrações** | Gruta pintada (como Lascaux, Altamira ou Foz Côa) · acampamento em frente às grutas onde a família vive (fogueira à porta de cada uma) · rio de pesca · toca do urso-das-cavernas. |
| **Interativos** | Pintar a parede da gruta (mãos e animais) · fazer fogo a bater pedras · pescar com lança no rio (o peixe salta) · tocar tambor de pele. |
| **Objetos** | Fogueira, peles, ossos de mamute, pedras lascadas, bagas. |
| **Personagens** | Família com roupas de peles: caçador, mulher a curtir peles, avô contador de histórias, crianças a brincar. |
| **Bichos maus** | **Lobos** (uivam, perseguem; o fogo afugenta-os). |
| **Ganha** | Apanhar bagas e levá-las ao acampamento (2) · pintura na gruta (3). |
| **Gasta** | Comida assada na fogueira (1) · colar de dentes/conchas (3). |
| **Moeda** | ~~Conchas~~ → moedas normais (Telmo, 2026-12-08). |

**Construído (2026-12-08, por validar pelo Telmo).** Nível 18 do jogo (`CITIES[17]`, `kind: 'caves'`): `src/caves.ts` (vale frio, rio,
gruta-abrigo, pinheiros, mamutes e renas ao longe, neve a cair), `src/caveplay.ts` (família, jogo, Nara). Chega-se pela máquina do
tempo dos Dinossauros (100 moedas + 3 tesouros → vórtice → Cavernas) ou pelas Definições → Season 2 → 2.
- **Energia nas épocas (Telmo 2026-12-13, `src/erasnack.ts`):** a máquina do tempo está escondida longe da chegada, por isso cada época tem um sítio de comida **grátis** a ~7,5 m do SPAWN, no caminho para o mercado/banca dessa época: tocar / encostar / Enter ao lado = come (mastigar, parte da comida desaparece e volta a crescer, fogo crepita / chá fumega), energia cheia (`feel('capsule')`) + narradora ("… Que bom! Energia cheia!"); 20 s de espera; com energia cheia "Ainda não tenho fome!" (no máx. de 8 em 8 s). Dinossauros: árvore de fruta (para o lado do arbusto da fruta) · Cavernas: carne no espeto à fogueira (para o acampamento) · Mesopotâmia: tâmaras e pão num banco de adobe (para o mercado) · Egito: peixe do Nilo a assar + figos e pão (para o mercado) · Grécia: azeitonas, figos e pão numa mesa de mármore (para a ágora) · Roma: pão e uvas numa mesa (para as bancas do Fórum) · China: pãezinhos ao vapor e chá numa mesa vermelha (para a casa de chá) · Bagdade: chá de hortelã e tâmaras num tabuleiro de latão (para o souk) · Vikings: peixe fumado ao lume e pão (para a banca). Estado no debug: `dino.snack` {x, z, cool}. QA: C:/tmp/rqa/snack1.mjs (`rainbow-life` {energy: 1}).
- **Partilhado entre épocas:** `src/eramachine.ts` (máquina do tempo: lanche, o que falta, salto para a época seguinte; os tesouros ficam lá e saem do inventário; o que sobra das 100 passa) e o guia de `src/dinoguide.ts` (`GuideLook`: Pipo / Nara).
- **Moeda = as moedas normais** (Telmo 2026-12-08). O aspeto de conchas ficou no código (`setCoinStyle`, `Hud.setCoinIcon`, `setCoinWord`), sem uso, se um dia se quiser moeda da época.
- **Tesouros (Telmo 2026-12-09):** **pedra lascada** ao pé da fogueira e **agulha de osso** ao pé da pele esticada da mãe (à vista, a brilhar, apanham-se só de lá chegar) + **dente de mamute** (uma presa) ao pé do **urso-das-cavernas a dormir** à entrada da toca (sudoeste) — o mesmo "macaquinho do chinês" do tiranossauro (`sleeper.ts`, zona 13 m). Saíram a flauta de osso e a lamparina (o Telmo pediu "dente de mamute e outras coisas da época"). Objetivo dito à chegada; contador 🪨 🦷 🪡 no canto. A Nara diz onde está cada tesouro.
- **Visual "menos índios, mais homens das cavernas"** (Telmo 2026-12-09): as tendas cónicas com paus no cimo deram lugar a **grutas numa parede de rocha, com fogo à porta** (Telmo: "porque não há cavernas nas rochas a servir de casa com fogo à porta?"; ela pode entrar e ver a cama de peles); as pessoas têm **túnica de pele até ao joelho com a orla rasgada, um ombro e os braços à mostra, pernas nuas com peles nos pés, cabelo desgrenhado e barbas cerradas** — sem franjas, pintinhas tipo missangas, golas certinhas nem flores.
- **Roupa da época:** ela veste peles (`era-peles`: túnica rasgada, alça num ombro, cinto de corda, pernas à mostra; mesma cara e cabelo; não se vende nem se grava). Fora das Cavernas volta à roupa dela.
- Guia **Nara** (menina das cavernas, cabelo desgrenhado): segue-a, dá pistas, faz as perguntas (13, `city: 'Cavernas'`).
- **Fogueira** apagada: tocar = bate as pedras (3 faíscas) → fogo. Com fogo: peixe apanhado + fogueira = peixe assado (comer = energia); o espeto vende um por 1 concha. Ao pé do fogo: "Que quentinho!".
- **Avô** sentado ao lume (tocar / Enter): conta uma história e toca flauta (a flauta já não é tesouro).
- **Gruta pintada:** 2 pinturas antigas; tocar na parede = ela pinta (mão, bisonte, cavalo, veado, mamute…, aparecem devagar). 4 pinturas = +3 moedas.
- **Bagas** em 7 arbustos (voltam a crescer em 60 s) → cesto da mãe = +2 moedas cada mão-cheia. **Colar** de conchas e dentes no tapete da mãe = 3 moedas (fica nela, gravado).
- **Tambor** (tocar / Enter): bum-bum e as crianças dançam. **Rio**: em qualquer ponto da margem (à frente dela) salta um peixe a cada 15 s, devagar (2,1 s no ar); tem de se tocar no peixe (ou Enter) com ele no ar = apanhado (🐟) — Telmo 2026-12-12. O caçador faz uma lança, a mãe raspa uma pele, duas crianças correm à volta das cabanas.
- **Lobos** (bichos maus): uivam, perseguem; **têm medo do fogo aceso** (não se aproximam da fogueira e fogem dela quando está ao pé do lume).
- Máquina com 100 moedas + 3 tesouros: salta para a Mesopotâmia (nível 3, desde 2026-12-09).
- **Confirmado pelo Telmo (2026-12-09):** os tesouros da época anterior ficam na máquina · bagas valem 2 cada mão-cheia · tesouros = pedra lascada, agulha de osso, dente de mamute.
- **Falas das épocas** numa fila (`tell`) que espera que ninguém esteja a falar nem haja pergunta; se a voz parecer presa, uma fala a cada 9 s no máximo (nunca se perdem).
- QA (`?debug`): `rainbow-level` 17, `rainbow-era` {arts|reset} (a época onde ela está); `bear` no debug. Scripts: `C:/tmp/rqa/s2fix-cave.mjs`, `s2fix-cave2.mjs`.

### 3 — Mesopotâmia (há cerca de 5000 anos)
| | |
|---|---|
| **Ambiente** | Cidade de tijolo de barro entre o Tigre e o Eufrates, campos, palmeiras. |
| **Atrações** | Zigurate (sobe-se, artefacto no cimo) · oficina da roda · escola de escribas. |
| **Interativos** | Inventar a **roda** (rolar um tronco → montar uma carroça e andar nela) · escrever em tábua de barro (cuneiforme) · abrir comportas e regar os campos. |
| **Objetos** | Tábuas de barro, jarros, burros com carga, tâmaras. |
| **Personagens** | Escriba, oleiro, pastor com ovelhas, mercador de tâmaras, agricultor. |
| **Bichos maus** | **Ladrões do mercado**. |
| **Ganha** | Ajudar o oleiro (2) · escrever o nome no barro (2). |
| **Gasta** | Tâmaras e pão (1–2) · volta de carroça (2). |
| **Artefactos** | Roda · jogo real de Ur · tábua de barro com escrita (2026-12-09). |

**Construído (2026-12-09, por validar pelo Telmo).** Nível 19 do jogo (`CITIES[18]`, `kind: 'meso'`): `src/meso.ts` (mundo) e `src/mesoplay.ts` (o que se faz). Chega-se pela máquina do tempo das Cavernas ou pelas Definições → Season 2 → 3.
- Mundo: cidade de tijolo de barro (casas de telhado plano, escadas para o telhado, jarros), palmeiras de tâmaras, o **Eufrates** ao longo de um lado com barcos de juncos a passar, dunas ao longe com uma caravana de burros. Céu quente, sempre de dia.
- Chegada: "Estamos na Mesopotâmia!" + "Há cerca de cinco mil anos! Aqui, entre dois rios, nasceram as primeiras cidades." + objetivo (100 moedas + roda, tábua de barro com escrita, jogo real de Ur). Contador 🛞 🧱 🎲.
- Guia **Kiri** (menina suméria, vestido em camadas, fita dourada): segue-a, dá pistas, faz as perguntas (13, `city: 'Mesopotâmia'`).
- **Tesouros** (2 à vista + 1 difícil): **roda** no banco do carpinteiro (oficina) · **jogo real de Ur** no cimo do **zigurate** (3 patamares com contrafortes, santuário branco com faixa azul; sobe-se a escadaria com `towerClimb`: tocar nas escadas / Enter ao pé) · **tábua de barro**: um ladrão fugiu com a tábua do escriba e anda com ela no ar, a brilhar, pelo mercado; quando ela chega perto foge aos ziguezagues (6,1 m/s, quase tão rápido como ela) e ao fim de ~12 s de perseguição cansa-se (3,9 m/s); tocar-lhe = "Desculpa! Toma lá a tábua!" e vai-se embora.
- **Oleiro:** tocar na roda do oleiro = ela faz um pote (o barro sobe a girar) → prateleira, +2 cada; a prateleira enche (6) e esvazia-se sozinha (alguém compra um a cada ~35 s).
- **Escola dos escribas:** pátio com alunos a escrever; tocar na tábua de barro mole da mesa = escreve em cuneiforme (os sinais aparecem um a um), +2 da 1.ª vez. O escriba conta que o ladrão levou a tábua dele.
- **Oficina da roda:** tocar no tronco = rola ("Assim nasceu a ideia da roda"). **Carroça** com rodas inteiras de madeira puxada por um burro, numa pista redonda: tocar / Enter = uma volta (2 moedas; sem moedas o burro abana a cabeça).
- **Mercado:** 4 bancas com toldos às riscas — tâmaras (1) e pão (2) para comer, jarros, tecidos; burro com carga (tocar = zurra).
- **Canal e comporta:** os campos estão secos; tocar na roda da comporta = a comporta sobe, a água corre pelo canal e o trigo cresce verde; o agricultor dá +3 (uma vez).
- Pastor com 7 ovelhas (tocar = "mééé", com a lã fazia-se a roupa).
- **Roupa dela:** vestido de lã em camadas com xaile num ombro (borda vermelha) e faixa (`era-sumeria`). As pessoas: homens de saia em camadas e xaile, barbas pretas; mulheres de vestido comprido em camadas e fita; o escriba rapado.
- **Bichos maus:** ladrões do mercado (`Monsters` `look: 'thief'`: túnica às riscas, lenço vermelho, saco às costas, sorriso malandro; falam como os monstros: "Dá-me uma moeda!").
- QA (`?debug`): `rainbow-level` 18, `rainbow-era` {arts|reset}; estado em `dino` no debug (`thief`, `water`, `shelf`, `riding`). Scripts: `C:/tmp/rqa/s2-meso1.mjs` … `s2-meso5.mjs`.

### 4 — Antigo Egito (África, há cerca de 4500 anos)
| | |
|---|---|
| **Ambiente** | Margens do Nilo, deserto, pirâmides de Gizé em construção, Esfinge. |
| **Atrações** | Pirâmide (entra-se num corredor até à câmara, artefacto) · Esfinge · cais do Nilo. |
| **Interativos** | Puxar um bloco da pirâmide com os trabalhadores · escrever o nome em hieróglifos · barco no Nilo (crocodilos e hipopótamos ao longe) · desenhar com o escriba no papiro. |
| **Objetos** | Blocos, rampas, papiros, ânforas, gatos (sagrados) a passear. |
| **Personagens** | Escriba, trabalhadores, padeiro, pescador do Nilo, sacerdote, criança com gato. |
| **Bichos maus** | **Ladrões de túmulos**. |
| **Ganha** | Ajudar a puxar o bloco (3) · encontrar os gatos perdidos (2). |
| **Gasta** | Pão e figos (1–2) · barco no Nilo (2) · amuleto (3). |
| **Artefactos** | Escaravelho · papiro · máscara dourada. |

**Construído (2026-12-12, por validar pelo Telmo).** Nível 20 do jogo (`CITIES[19]`, `kind: 'egypt'`): `src/egypt.ts` (mundo) e `src/egyptplay.ts` (o que se faz). Chega-se pela máquina do tempo da Mesopotâmia ou pelas Definições → Season 2 → 4.
- Chegada: "Estamos no Egito!" + "Há cerca de quatro mil e quinhentos anos! Aqui, junto ao rio Nilo, os egípcios construíram as pirâmides." + objetivo (100 moedas + escaravelho, papiro, máscara dourada). Contador 🪲 📜 🎭.
- Guia **Nefer** (era Meri; trocado pelo Telmo a 2026-12-12) (menina egípcia, vestido de linho branco, colar largo, fita dourada): segue-a, dá pistas, faz as perguntas (13, `city: 'Egito'`).
- **Tesouros** (2 à vista + 1 difícil): **escaravelho** entre as patas da Esfinge · **papiro** no tapete do escriba · **máscara dourada** na câmara da Grande Pirâmide. A porta está tapada por um bloco enorme: ela pega na corda com os trabalhadores; o capataz toca o tambor (bum, bum, bum… BUM!) e só no BUM forte o puxão conta; cedo ou tarde = o bloco escorrega para trás. 5 puxões certos = o bloco sai, vai para o lado, +3 moedas. Lá dentro: corredor com hieróglifos, câmara com teto de estrelas, sarcófago, jarros, cofre dourado, tochas.
- **Escriba:** tocar no papiro da mesa = escreve o nome dela em hieróglifos dentro de uma cartela (+2, uma vez).
- **Gatos perdidos:** uma menina perdeu 3 gatos espalhados pela cidade; chegar ao pé de cada um = mia, corre para casa e senta-se ao pé dela (+2 cada).
- **Cais do Nilo:** barco à vela dá uma volta no rio (2 moedas); crocodilos e hipopótamos (bocejam) ao longe, outros barcos a passar.
- **Mercado:** pão (1) e figos (2) para comer · amuleto do olho de Hórus (3, fica ao pescoço) · ânforas.
- **Pirâmide em construção** (só cenário): núcleo em degraus, rampa de tijolo, 4 trabalhadores puxam um bloco num trenó de madeira rampa acima e voltam; tocar = explicação.
- Pescador com rede, sacerdote ao pé da Esfinge, casas brancas de tijolo de barro, palmeiras, papiros na margem, duas pirâmides pequenas ao fundo.
- **Bichos maus:** ladrões de túmulos (`look: 'robber'`: túnica escura, lenço e véu, saco com um brilho dourado; falam).
- QA (`?debug`): `rainbow-level` 19, `rainbow-era` {arts|reset}; estado em `dino` no debug (`pull`, `inside`, `cats`, `riding`). Scripts: `C:/tmp/rqa/egy1.mjs`, `egy2.mjs`.

### 5 — Grécia Antiga
| | |
|---|---|
| **Ambiente** | Atenas com a Acrópole; Olímpia com o estádio. |
| **Atrações** | **Jogos Olímpicos** (corrida, salto em comprimento, lançamento do disco; coroa de oliveira no fim) · teatro ao ar livre · Partenon. |
| **Interativos** | Participar nas três provas · sentar no teatro e ver uma peça com máscaras · fazer um vaso no oleiro. |
| **Objetos** | Colunas, ânforas, oliveiras, máscaras de teatro. |
| **Personagens** | Atletas, filósofo a falar na praça, oleiro, vendedora de azeitonas, atores. |
| **Bichos maus** | **Soldados trapalhões** (escudo e capacete, tropeçam). |
| **Ganha** | Cada prova olímpica (3) · ajudar os atores (2). |
| **Gasta** | Azeitonas e figos (1) · bilhete do teatro (2). |
| **Artefactos** | Lira · máscara de teatro · coroa de oliveira (2026-12-12). |
| **Casas e banhos** | (Telmo 2026-12-13) Duas casas com pátio interior (poço, tear, altar, oliveira, avô, crianças aos ossinhos) e uma casa dos banhos com banheiras de barro numa sala redonda, onde ela se senta e a ajudante lhe deita água morna (energia), com outros banhistas. |

**Construído (2026-12-12, por validar pelo Telmo).** Nível 21 do jogo (`CITIES[20]`, `kind: 'greece'`): `src/greece.ts` (mundo) e `src/greeceplay.ts` (o que se faz). Chega-se pela máquina do tempo do Egito ou pelas Definições → Season 2 → 5.
- Chegada: "Estamos na Grécia Antiga!" + "Há cerca de dois mil e quinhentos anos! Na Grécia Antiga nasceram os Jogos Olímpicos e o teatro." + objetivo (100 moedas + uma lira, uma máscara de teatro e uma coroa de oliveira). Contador: lira (desenho SVG) · 🎭 · 🌿.
- Guia **Dafne** (menina grega, quíton branco com barra azul, fita no cabelo): segue-a (também pela rampa da Acrópole), dá pistas, faz as perguntas (13, `city: 'Grécia'`). Cala-se durante as provas e o teatro.
- **Acrópole:** planalto de rocha a 4,5 m; sobe-se a pé pela rampa (lado leste) e pelos Propileus. No cimo, o **Partenon** (colunas dóricas, 6 nas fachadas, friso azul com grega, frontões, teto azul) com a estátua dourada de **Atena** (capacete, escudo, lança, pequena Vitória na mão).
- **Tesouros** (2 + 1 difícil): **lira** aos pés da Atena — toca sozinha uma melodia e o som fica mais alto à medida que ela se aproxima (encontra-se de ouvido; a Dafne diz "Ouves a música? Segue-a e encontras a lira!"); ao apanhá-la toca uma frase · **máscara de teatro** na borda do palco · **coroa de oliveira**: ganhar as três provas olímpicas.
- **Jogos Olímpicos** (cada prova ganha = +3, uma vez): **corrida** no estádio (pisar a linha de partida; o juiz conta "Preparar… Atenção… Partida!"; mexer-se antes = partida falsa; chegar antes dos 3 atletas) · **salto em comprimento** (corre sozinha; tocar perto da tábua branca = salta; passar a tábua = nulo; passar a marca vermelha) · **disco** (roda no círculo; tocar quando está virada para as bandeirinhas; um sininho marca o momento; passar a marca vermelha). Com as três: os juízes põem-lhe a coroa de oliveira (fica com ela na cabeça). Público nas bancadas de relva a aplaudir.
- **Teatro:** bancadas em meia-lua, orquestra, palco e skene. Bilhete 2 na bilheteira; sentada na primeira fila vê **"A lebre e a tartaruga"** (fábula de Esopo, ~46 s, três atores de máscara — lebre, tartaruga e coro —, risos e aplausos do público), uma a cada ~2 min. Atrás do palco, o cesto das máscaras: dá-las aos atores = +2 (uma vez).
- **Ágora:** stoa com ânforas · **Sócrates** com três alunos ("Só sei que nada sei!") · bancas de azeitonas (1) e figos (1) · oleiro (tocar na roda = um vaso de figuras negras vai para a prateleira; +1 da 1.ª vez).
- Casas brancas de telhado vermelho, oliveiras e ciprestes, colinas secas e um pouco de mar ao longe.
- **Roupa dela:** quíton branco até aos pés com barra azul e dourada, cinto dourado (`era-grecia`).
- **Bichos maus:** soldados trapalhões (`look: 'soldier'`: capacete de bronze com crista vermelha, escudo redondo azul, capa vermelha, sem lança); de vez em quando tropeçam e caem ("Ai! Tropecei!").
- QA (`?debug`): `rainbow-level` 20, `rainbow-era` {arts|reset}; estado em `dino` no debug (`race`, `jump`, `disc`, `events`, `play`, `lyreVol`). Scripts: `C:/tmp/rqa/gre1.mjs` … `gre4.mjs`.

### 6 — Império Romano
| | |
|---|---|
| **Ambiente** | **A Roma da Season 1, mas nova:** Fórum, aquedutos, estradas de pedra, termas. |
| **Atrações** | **Coliseu com espetáculo de gladiadores** (ver abaixo) · aqueduto · termas · Fórum. |
| **Coliseu** | Ela **só pode ver**, sentada na bancada com bilhete: gladiadores com escudos fazem uma luta coreografada; quem cai levanta-se, o público aplaude e o imperador faz polegar para cima. **Sem sangue, feridos nem mortes.** Também carros de corrida (bigas) no intervalo. |
| **Interativos** | Andar de biga · ver a água chegar pelo aqueduto · banho nas termas (como o SPA) · comparar com a Roma de "agora" (Season 1). |
| **Objetos** | Ânforas, fontes, estátuas, mosaicos, colunas. |
| **Personagens** | Legionários, senadores de toga, padeiro, vendedor de uvas, aguadeiro, crianças a jogar. |
| **Bichos maus** | **Legionários malvados**. |
| **Ganha** | Ajudar no mosaico (3) · levar recados no Fórum (2). |
| **Gasta** | Bilhete do Coliseu (5) · volta de biga (2) · pão e uvas (1). |
| **Moeda** | Denários. |
| **Tesouros** | Confirmados pelo Telmo (2026-12-12): **denário de ouro** na fonte do Fórum (à vista) · **ânfora pequenina** no cais ou na loja do mercador (à vista; escolhida em vez do pedaço de mosaico) · **coroa de louros** = tarefa difícil: ganhar a corrida de bigas no Circo (ela conduz, curva nas metas, ultrapassa sem bater; o imperador põe-lhe a coroa). |

**Construído (2026-12-12, por validar pelo Telmo).** Nível 22 do jogo (`CITIES[21]`, `name: 'Roma Antiga'`, `kind: 'rome'`): `src/rome.ts` (mundo) e `src/romeplay.ts` (o que se faz). Chega-se pela máquina do tempo da Grécia ou pelas Definições → Season 2 → 6. A máquina de Roma salta para a China (nível 7).
- Chegada: "Estamos no Império Romano!" + "Há cerca de dois mil anos! Roma era a capital de um império enorme, com estradas, aquedutos e termas." + objetivo (100 moedas + um denário de ouro, uma ânfora pequenina e uma coroa de louros). Contador: moeda de ouro com perfil (desenho SVG) · 🏺 · coroa de louros (desenho SVG).
- Guia **Lívia** (menina romana, estola cor de açafrão com palla verde, cabelo apanhado): segue-a, dá pistas, faz as perguntas (13, `city: 'Roma Antiga'`). Cala-se durante a corrida e o espetáculo.
- **Fórum:** chão de travertino, **Templo de Saturno** (pódio alto com escadas, 6 colunas à frente), pórtico com ânforas, estátua do imperador **Augusto** (braço erguido) e outra de uma senhora, a **fonte** onde chega a água do aqueduto (cascata animada), o aguadeiro, dois senadores de toga com risca cor de púrpura.
- **Aqueduto:** arcada de pedra que desce das colinas (8,6 m) até ao Fórum (3,6 m), com a água a correr no canal lá em cima e a cair na fonte. Passa-se a pé por baixo dos arcos.
- **Tesouros** (2 + 1 difícil): **denário de ouro** na beira da fonte do Fórum · **ânfora pequenina** num caixote no **cais do rio Tibre**, ao pé do barco do mercador (ânforas grandes, mastro, mercador) · **coroa de louros**: ganhar a corrida de bigas.
- **Circo Máximo:** pista comprida de areia à volta da spina (obelisco, estátuas, água, metas douradas nas pontas, dois golfinhos que contam as voltas), bancadas com público (instanciado), camarote do imperador sobre a linha de chegada. **Corrida de bigas** (+3 da 1.ª vez): ela sobe para a biga branca (encostar / tocar); o imperador levanta o pano branco, "Preparar… Atenção… Já!"; os cavalos correm sozinhos; ←/→ ou tocar no chão para um lado = esquerda/direita na pista, ↑ = mais depressa, ↓ = mais devagar, Espaço/Enter = sai. Duas voltas; as bigas vermelha, azul e verde partem um pouco à frente e de vez em quando metem-se à frente dela: bater só a abranda (sem perder moedas); uma ajuda suave desvia-a de uma biga mesmo à frente se ela não estiver a virar. Por dentro (perto da spina) as curvas são mais curtas. Ganhar: o imperador faz polegar para cima e põe-lhe a **coroa de louros** (fica na cabeça, gravada). Perder: "A biga … chegou primeiro! Tenta outra vez". Testes: sem tocar em nada perde (3 toques); só com ↑ ou a desviar-se ganha.
- **Coliseu:** visto de fora (três andares de arcos); bilhete 5 na bilheteira; tocar na porta grande / Enter = senta-se na primeira fila (câmara por cima do ombro). **Espetáculo de gladiadores** a cada ~1,5 min (~40 s): entram, saúdam o imperador ("Ave, imperador!"), andam à roda, batem com os escudos três vezes (o público faz "ooh"), um cai sentado, o outro ajuda-o a levantar-se, fazem vénia, aplausos, o imperador faz polegar para cima. Só escudos, ninguém se magoa.
- **Termas:** pátio murado com colunas e chão de mosaico de peixes; tocar na água / Enter = senta-se na piscina quente (vapor; energia +1 a cada 10 s, humor), qualquer tecla = sai (câmara própria, o pátio é murado). Grátis.
- **Mosaico** (+3, uma vez): golfinho por acabar; tocar = as pedrinhas voam para o sítio. **Recado** (+2, uma vez): o senador dá uma tabuinha de cera (📜) para levar ao padeiro. **Pão** 1 e **uvas** 1 à saída do Fórum. Crianças a correr com arcos e uma a jogar às nozes.
- Estradas de basalto, casas romanas (ocre, terracota, algumas de dois andares com varanda), pinheiros-mansos e ciprestes, colinas verdes, o rio Tibre a oeste.
- **Roupa dela:** estola cor de açafrão até aos pés com barra cor de vinho, palla cor de vinho ao ombro, cordão dourado (`era-roma`).
- **Bichos maus:** legionários vaidosos (`look: 'legionary'`: capacete de bronze com crista vermelha atravessada, armadura de bandas, capa, escudo grande vermelho com asas douradas; sem espada nem lança); "Alto aí! Em nome do imperador!"; de vez em quando o capacete tapa-lhes os olhos e ficam às voltas ("Não vejo nada!"). Nunca entram no Circo nem nas termas.
- QA (`?debug`): `rainbow-level` 21, `rainbow-era` {arts|reset}; estado em `dino` no debug (`race` {state, run, lap, r, v, rivals, lanes, bumps}, `show`, `bath`, `mosaic`, `recado`, `raceWon`). Scripts: `C:/tmp/rqa/rom1.mjs` … `rom9.mjs` (`ROM_MODE=passive|fast|active` no rom2).

### 7 — China imperial
| | |
|---|---|
| **Ambiente** | Grande Muralha em construção nas montanhas, palácio, campos de arroz. |
| **Atrações** | Muralha (sobe-se a uma torre) · oficina do papel · casa da seda · festa do Ano Novo com dragão. |
| **Interativos** | Pôr pedras na muralha · fazer papel · ver o bicho-da-seda a fazer o fio · acender fogos de artifício (bonitos, sem perigo) · dança do dragão. |
| **Objetos** | Lanternas vermelhas, sinos, bússola, pipas (papagaios de papel). |
| **Personagens** | Construtores, mestre do papel, tecedeira de seda, mercador de chá, criança com pipa. |
| **Bichos maus** | **Guardas da muralha** malvados. |
| **Ganha** | Construir a muralha (3) · fazer papel (2). |
| **Gasta** | Chá e bolinhos (1–2) · pipa (2) · fogos de artifício (3). |
| **Tesouros** | Confirmados pelo Telmo (2026-12-12): **rolo de seda** (casa da seda, à vista) · **folha de papel** (feita por ela na oficina com o mestre do papel) · **bússola chinesa** (colher de pedra-íman numa placa de bronze) = tarefa difícil: pôr pedras nos buracos da muralha até abrir o caminho para a torre, onde está a bússola. |

**Construído (2026-12-12, por validar pelo Telmo).** Nível 23 do jogo (`CITIES[22]`, `name: 'China Antiga'`, `kind: 'china'`): `src/china.ts` (mundo) e `src/chinaplay.ts` (o que se faz). Chega-se pela máquina do tempo de Roma ou pelas Definições → Season 2 → 7. A máquina da China diz "A próxima época ainda está a ser preparada". Não se confunde com a Pequim da Season 1 (cidade de hoje, muralha acabada): aqui a muralha está a ser construída, num mundo próprio.
- Chegada: "Estamos na China imperial!" + "Há cerca de dois mil anos! Na China imperial construía-se a Grande Muralha, e inventou-se o papel e a bússola." + objetivo (100 moedas + um rolo de seda, uma folha de papel e uma bússola chinesa). Contador: rolo de seda · folha de papel · bússola (desenhos SVG).
- Guia **Mei** (menina chinesa, hanfu cor-de-rosa com faixa vermelha, dois carrapitos; nome provisório): segue-a (também pela rampa e pela muralha), dá pistas, faz as perguntas (13, `city: 'China Antiga'`). Cala-se enquanto ela anda na muralha a construir ou leva uma pedra.
- **Grande Muralha em construção:** ao longo de todo o norte, com as montanhas atrás (a muralha continua pelas cristas, ao longe, com torres). Sobe-se por uma rampa a oeste; caminho de ronda a 3,2 m entre parapeitos (ameias do lado de fora); a leste, escadas até à **torre de vigia** (topo aberto com ameias e uma bandeira vermelha). A oeste a parte ainda por acabar: fiadas baixas, andaimes, dois pedreiros a assentar pedras e dois carregadores com vara ao ombro e cestos de pedras. O mestre de obras está ao pé da rampa.
- **Tesouros** (2 + 1 difícil): **rolo de seda** na mesinha em frente da casa da seda · **folha de papel**: ela faz-a na oficina do papel (encostar à cuba = mergulha a peneira e fica com a pasta de papel; encostar à parede de secar = a folha fica lá a secar ao sol ~5 s; "Já está seca! Toca na folha" = tira-a; +2 moedas uma vez; o mestre do papel diz cada passo) · **bússola chinesa** (colher de pedra-íman numa placa de bronze) no alto da torre: **tarefa difícil** — o caminho da muralha tem 5 buracos; ela pega numa pedra do monte dos construtores (encostar / tocar / Enter), leva-a ao buraco seguinte (encostar / tocar) e a fiada de pedras cai no sítio; com os 5 tapados (+3 uma vez) o caminho fica aberto e sobe as escadas até à bússola. Os guardas nunca sobem à muralha nem à rampa (e lá em cima não a apanham).
- **Festa do Ano Novo** (praça redonda de tijolo vermelho com lanternas): dança do dragão (cabeça vermelha e dourada + 7 segmentos em varas, 8 dançarinos de amarelo, em ondas à volta da praça; tocar no dragão = abre a boca), tambor e címbalos, público a bater palmas. **Fogo de artifício** (3): tocar na banca = o mestre dos fogos acende os foguetes com um pau de incenso (ela fica atrás da corda) e rebentam no céu.
- Mercadora de chá: chá 1 · bolinho 2. Banca de pipas: **pipa** 2 — enquanto a tem na mão, a pipa voa por cima dela; uma criança anda com a sua pipa azul.
- **Casa da seda** (pavilhão aberto): tabuleiros com bichos-da-seda a comer folhas de amoreira (tocar = mexem-se + "fazem um casulo com um fio muito comprido") e casulos, a tecedeira ao tear (lançadeira a ir e vir), uma mulher a dobar o fio dos casulos numa roda; amoreiras à volta.
- Palácio do imperador (terraço de mármore, salão vermelho com telhado dourado de dois andares, leões de bronze, guardas de honra) · sino de bronze num pavilhão (tocar = toca) · socalcos de arroz com água e camponeses de chapéu de palha · casas de telhado curvo, pinheiros, ameixeiras em flor, bambu.
- **Roupa dela:** hanfu — casaco cor-de-rosa cruzado à frente com gola branca, saia comprida rosa-claro, faixa vermelha (`era-china`).
- **Bichos maus:** guardas da muralha rabugentos (`look: 'guarda'`: túnica vermelha, colete de lamelas, chapéu preto com borla vermelha, bigode comprido, sem armas; "Alto! Quem vem lá?", "Essas moedas pagam portagem!"); de vez em quando adormecem de pé ("Zzz…").
- QA (`?debug`): `rainbow-level` 22, `rainbow-era` {arts|reset}; estado em `dino` no debug (`gaps`, `wallDone`, `stone`, `onWall`, `paper`, `fireworks`, `kite`, `busy`). Scripts: `C:/tmp/rqa/chi1.mjs` … `chi5.mjs`.

### 8 — Idade de Ouro árabe
| | |
|---|---|
| **Ambiente** | Bagdade com a **Casa da Sabedoria**; pátio com fonte como o da Alhambra; deserto à volta. |
| **Atrações** | Casa da Sabedoria (biblioteca, sábios) · observatório com **astrolábio** · mercado de especiarias · pátio da fonte. |
| **Interativos** | Ver as estrelas com o astrolábio · contar com os algarismos e o zero · ouvir uma história das *Mil e Uma Noites* (lâmpada mágica de brincar) · passeio de camelo. |
| **Objetos** | Tapetes, lanternas, especiarias coloridas, livros, fontes. |
| **Personagens** | Sábios, contador de histórias, vendedor de especiarias, médico, criança com tapete. |
| **Bichos maus** | **Os ladrões** (como os 40 ladrões de Ali Babá). |
| **Ganha** | Ajudar na biblioteca a arrumar livros (2) · resolver contas com o sábio (3). |
| **Gasta** | Tâmaras e chá de menta (1) · camelo (2) · lanterna para levar (3) · **tapete voador (2)** — vende-se no mercado e deixa-a voar (Telmo 2026-12-12). |
| **Tesouros** | Confirmados pelo Telmo (2026-12-12): **astrolábio** no observatório (à vista, ao lado do sábio) · **livro dos algarismos com o zero** numa estante da Casa da Sabedoria (à vista) · **lâmpada mágica** = tarefa difícil: um dos 40 ladrões roubou-a ao contador de histórias; seguir as pegadas de especiarias coloridas pelo mercado (espreitar atrás do tapete errado = sai um gato), o ladrão foge para a gruta, tocar na pedra = "Abre-te, Sésamo!", a porta abre e lá dentro está a lâmpada; devolvê-la = o contador conta uma história curta das *Mil e Uma Noites*. |

**Construído (2026-12-12, por validar pelo Telmo).** Nível 24 do jogo (`CITIES[23]`, `name: 'Bagdade'`, `kind: 'baghdad'`): `src/baghdad.ts` (mundo) e `src/baghdadplay.ts` (o que se faz). Chega-se pela máquina do tempo da China ou pelas Definições → Season 2 → 8. A máquina de Bagdade leva aos Vikings.
- Chegada: "Estamos em Bagdade!" + "Há cerca de mil e duzentos anos! Bagdade era a cidade dos sábios, com uma biblioteca enorme: a Casa da Sabedoria." + objetivo (100 moedas + um astrolábio, o livro dos algarismos e a lâmpada mágica). Contador: astrolábio · livro aberto com 0–5 · lâmpada (desenhos SVG).
- Guia **Zahra** (menina de Bagdade, vestido cor de açafrão com faixa vermelha, trança; nome provisório): segue-a, dá pistas, faz as perguntas (13, `city: 'Bagdade'`). Cala-se durante a caça ao ladrão, a história, o voo de tapete e o camelo.
- **Casa da Sabedoria** (NO): pátio murado com faixas de azulejos azuis e turquesa, portal alto em arco quebrado, grande sala com cúpula verde ao fundo (fechada), arcada a leste. No meio, a **fonte dos leões** (12 leões a deitar água, 4 canais, como na Alhambra; chegar à beira = salpicos + narradora). Estantes com livros (instanciados) ao longo do muro oeste. Sábios a ler sentados em tapetes; **bibliotecário**: chegar ao monte de livros no chão = os 5 livros voam para o buraco da estante (+2, uma vez); **matemático** (tocar = uma conta falada com 3 opções, +3 se acertar; uma a cada 3 min).
- **Observatório** (NE): terraço redondo de mármore com parapeito, parede do meridiano com o **grande quadrante** de latão, **esfera armilar** (roda; tocar = gira depressa + sininho), casinha com cúpula azul, o **astrónomo** com um tubo de observação apontado ao céu.
- **Minarete em espiral** (como a Malwiya dos Abássidas) + mesquita de cúpula verde (N). Cenário.
- **Mercado das especiarias** (souk, S): rua de tijolo com bancas dos dois lados (toldos às riscas, só por cima das bancas), cones de especiarias coloridos, fios de lanternas sobre a rua. Especieiro (tocar = nuvens de cor), **chá de menta 1 · tâmaras 1**, **lanterna** para levar 3, **tapetes voadores 2**.
- **Tesouros** (2 + 1 difícil): **astrolábio** num suporte ao lado do astrónomo (chegar a ele: "O sábio diz: Com ele sabemos as horas pelas estrelas!") · **livro dos algarismos** aberto numa estante-tesoura em frente das estantes (0–9, o zero com um círculo dourado; "Os algarismos… chegaram à Europa vindos daqui! … Al-Khwarizmi…") · **lâmpada mágica** (de brincar, dourada): ao chegar ao **contador de histórias** (ponta leste do mercado) ele conta que um dos 40 ladrões lha roubou; **pegadas de especiarias** (amarelas, laranja, vermelhas) vão pela rua do mercado até aos **3 tapetes pendurados** na ponta oeste; espreitar (encostar/tocar) atrás de um errado = o tapete levanta e **salta um gato** ("Miau! Afinal era só um gato!"); atrás do certo (ou indo por trás) está o **ladrão**: foge pelas novas pegadas até às **rochas da gruta** (SO), grita "Abre-te, Sésamo!", a porta redonda de pedra rola, ele entra e fecha-se. Ela toca na porta → a narradora diz **"Abre-te, Sésamo!"**, a pedra rola para o lado, o ladrão foge para o deserto ("Ai! Apanhaste-me!… Adeus!") e lá dentro (gruta com moedas de ouro, jarros, luz quente; a câmara fica sob o teto) brilha a lâmpada. Apanhá-la (chegar a ela) → levá-la ao contador → **+3 moedas** (uma vez), a lâmpada fica para ela como tesouro e ela senta-se na almofada vermelha: ele conta **Ali Babá e os quarenta ladrões** (9 frases, ~45 s; as crianças batem palmas no fim). Qualquer tecla/toque = levanta-se (a história para). Tocar nele depois = senta-se e ouve outra vez. Não é preciso apanhar o ladrão: ele foge sempre para a gruta.
- **Tapete voador** (decisões): compra-se na banca dos tapetes (tocar na banca / no vendedor / Enter, **2 moedas**; sem moedas abana a cabeça). Vai para o inventário e **descola logo**; ela vai sentada no tapete a ~8 m (balança devagar, franjas e pontas a ondular, faíscas douradas atrás, som de vento). Setas = como a andar (↑ em frente, ↓ devagar para trás, ←/→ rodar); tocar no chão = voa para lá. **Aterrar:** Espaço / Enter / tocar nela — o tapete vai até ao sítio livre mais perto e desce devagar. Ao fim de **~90 s**: "O tapete está cansado! Vamos aterrar." e aterra sozinho. **Fica no inventário**: tocar nele lá = voa outra vez, **sem pagar** (comprar outro: "Já tens um tapete voador!"). Lá em cima não toca em nada nem apanha moedas, e os ladrões não a apanham; não sai do mapa (o rio Tigre ainda dá); o minarete e as cúpulas grandes são altos demais: contorna-os. Dentro da gruta não descola. Fica em Bagdade (a máquina do tempo tira-o do inventário).
- **Camelo** (O): com o cameleiro; tocar no camelo / no cameleiro / Enter = **2 moedas**, ela sobe para a bossa e o camelo dá uma volta grande na areia (~35 s); qualquer tecla/toque = desce (o camelo acaba a volta sozinho).
- Outras pessoas: **médico** com frascos ("havia hospitais… lava sempre as mãos"), **criança com um tapetinho** ("um dia ainda vai voar!"), crianças a ouvir o contador. Barcos à vela (dhows) no rio Tigre a leste; dunas e palmeiras à volta; casas de adobe com portas em arco.
- **Roupa dela:** túnica comprida turquesa com barra dourada, colete curto cor de ameixa debruado a ouro, faixa cor de laranja, calças claras e chinelos vermelhos (`era-arabe`).
- **Bichos maus:** os **quarenta ladrões** (`look: 'ladrao'`: turbante grande com uma joia, colete, camisa às riscas, faixa, calças largas, chinelos de bico enrolado, bigodão, saco às costas; sem armas); "Somos quarenta ladrões! Bem… mais ou menos."; de vez em quando param a contar as moedas e perdem a conta ("Um, dois, três… Ai, perdi a conta!"). Nunca entram na Casa da Sabedoria, na gruta, no canto do contador nem no observatório.
- QA (`?debug`): `rainbow-level` 23, `rainbow-era` {arts|reset}; estado em `dino` no debug (`lamp` 0–5, `thief`, `door`, `carpet` {state, y, t, owned}, `camel`, `books`, `story`, `cushion`, `busy`). Scripts: `C:/tmp/rqa/bag1.mjs` … `bag3.mjs`.

### 9 — Vikings
| | |
|---|---|
| **Ambiente** | Aldeia de madeira no norte, fiorde, neve, barcos com cabeça de dragão. |
| **Atrações** | Casa comprida · porto com barcos · ferreiro. |
| **Interativos** | Remar no barco viking · ajudar a construir uma casa · navegar pelas estrelas · ver a aurora boreal (liga a Reiquiavique). |
| **Objetos** | Escudos redondos, machados de lenha, peles, runas. |
| **Personagens** | Ferreiro, pescadora, contador de sagas, crianças com espadas de madeira. |
| **Bichos maus** | **Vikings saqueadores**. |
| **Ganha** | Remar (3) · pescar (2). |
| **Gasta** | Pão e peixe fumado (1) · volta de barco (2) · capacete (3). |
| **Tesouros** | Confirmados pelo Telmo (2026-12-13): **corno para beber** decorado (dado pela família da casa comprida depois de ela ajudar a pescadora) · **capacete viking** redondo, SEM cornos (os cornos são um mito; dado pelo ferreiro quando ela o ajuda a malhar o ferro no tempo certo) · **pedra-do-sol** = tarefa difícil: remar de noite pelo fiorde seguindo a Estrela Polar entre icebergues até à ilhota com o farol de pedras (bater num icebergue = o barco recua). |
| **Nota** | Leif Erikson chegou à América por volta do ano 1000 (liga ao nível 14). |

**Construído (2026-12-13, por validar pelo Telmo).** Nível 25 do jogo (`CITIES[24]`, `name: 'Vikings'`, `kind: 'viking'`): `src/vikings.ts` (mundo) e `src/vikingplay.ts` (o que se faz). Chega-se pela máquina do tempo de Bagdade ou pelas Definições → Season 2 → 9. A máquina dos Vikings diz "A próxima época ainda está a ser preparada".
- **Noite de inverno o nível todo** ("No inverno, aqui no norte, a noite é muito comprida!"): céu azul-escuro com estrelas, a **Estrela Polar** brilhante e baixa a norte, por cima do fundo do fiorde, e a **aurora boreal** (a mesma de Reiquiavique, `aurora.ts`; da 1.ª vez a narradora diz "Olha para o céu!" e a câmara olha para cima). Luz de luar azulada, a neve ilumina; as fogueiras e a forja dão luz quente.
- Chegada: "Estamos no tempo dos vikings!" + "Há cerca de mil anos! Os vikings viviam aqui no norte, em casas de madeira, e eram grandes marinheiros." + objetivo (100 moedas + um corno para beber, um capacete viking e a pedra-do-sol). Contador: corno · capacete · pedra (desenhos SVG).
- Guia **Sigrid** (menina viking: vestido azul, avental vermelho com broches, duas tranças loiras; nome provisório — não "Astrid", que é o nome de uma personagem dos filmes dos dragões): segue-a, dá pistas, faz as perguntas (13, `city: 'Vikings'`). Cala-se enquanto ela rema, malha o ferro ou recebe o corno.
- **Mundo:** aldeia de madeira com telhados de relva cobertos de neve no fundo de um **fiorde** (água a norte, falésias altas e nevadas dos dois lados, pinheiros, icebergues); praia de seixos; **cais** de madeira com tochas, 2 barcos compridos com cabeça de dragão, escudos redondos e vela às riscas; montes de lenha com machado à porta de algumas casas; 3 **pedras rúnicas** (serpente vermelha com runas; tocar = "Os vikings escreviam com runas").
- **Tesouros** (3):
  - **Corno para beber** (enfeitado, cheio de leite): a **pescadora** (praia, a oeste do cais) precisa de três peixes para o jantar. Em toda a praia (não no cais), de vez em quando salta um peixe à frente dela (círculos na água um segundo antes); tocar no peixe (ou Enter) enquanto está no ar = apanhado (inventário). Chegar à pescadora com peixe = ela fica com eles e dá **2 moedas por peixe**, só pelos 3 primeiros (Telmo 2026-12-13: depois agradece, "Já tenho peixe que chegue", sem pagar). Ao terceiro: "Vai à casa comprida: a família quer agradecer-te!" — lá dentro a mãe dá-lhe o corno.
  - **Capacete viking** redondo, **sem cornos** (a narradora explica que os cornos são das histórias e dos desenhos): tocar na bigorna ou no **ferreiro** = fica à bigorna com um martelo na mão. Ele bate duas vezes (tim, tim) e o ferro brilha: é a vez dela — tocar em qualquer sítio / Enter / Espaço = TAM! (faíscas). 5 batidas no tempo certo = o ferreiro faz-lhe o capacete, que voa para ela e fica na cabeça (gravado). Fora de tempo = "Outra vez!" (não perde nada). Setas = larga o martelo. Mesmo sem ela, o ferreiro malha a canção toda quando ela está perto.
  - **Pedra-do-sol** (cristal transparente) = **tarefa difícil**: o barquinho dela (cabeça de dragão, 2 remos) está no fim do cais; ir lá ou tocar no barco = entra. Setas ou tocar na água = rema (os remos mexem-se, ela puxa). "Segue a estrela mais brilhante! É a Estrela Polar, que mostra sempre o norte." A ilhota com o **monte de pedras** fica a norte, sob a estrela (~115 m). 4 filas de **icebergues** com passagens largas; a remar a direito o barco vira devagarinho para a estrela (menos quando há gelo mesmo à frente). Bater num icebergue = "Bum!" e o barco recua um pouco (não perde nada). Chegar à ilhota = a pedra brilha e voa para ela, **+3 moedas** (uma vez = o "remar (3)"). Na ilha (Telmo 2026-12-13): o barco amarra; Espaço/Enter/tocar nela = sai para a ilha (anda por cima do monte, `vikingHeight`; um anel de pedras não a deixa cair à água), vai ao monte de pedras (tocar/encostar = a pedra-do-sol voa para ela), volta ao barco (ponto de embarque) e REMA de volta — o barco nunca anda sozinho; no meio do fiorde Espaço só diz "Rema de volta até ao cais!". A "volta de barco (2)" não se vende: o barco é dela e remar é grátis.
- **Casa comprida** (entra-se pela porta do lado leste): fogo comprido no meio com caldeirão, bancos com peles ao longo das paredes, postes, tear, escudos pendurados; a família — a mãe a mexer o caldeirão, o pai a remendar a rede, a avó a fiar lã, o menino com um cavalinho de madeira (tocar em cada um = uma frase). Lá dentro a câmara fica debaixo do telhado.
- **Ferraria** (alpendre aberto): forja com carvão em brasa e fole, bigorna num cepo, barril de água, capacetes redondos e escudos na parede.
- Banca: **pão 1 · peixe fumado 1**. **Contador de sagas** à fogueira com 3 crianças a ouvir (tocar = a saga de Leif Erikson, que chegou à América quase 500 anos antes de Colombo). **2 crianças com espadas de madeira** a brincar aos guerreiros. **Construtor de barcos** na praia (quilha e cavernas num cavalete, machado). "Ajudar a construir uma casa" ficou de fora.
- **Roupa dela:** vestido comprido azul de lã, avental vermelho preso com dois broches redondos dourados e um fio de contas, capa verde com gola de pele (`era-viking`). Com o capacete, fica com ele.
- **Bichos maus:** **vikings saqueadores** (`look: 'saqueador'`: capacete redondo com protetor do nariz, sem cornos; barbas grandes com tranças, bochechas coradas, colete de pele, escudo às costas; sem armas); "Ho ho! Somos vikings saqueadores!"; de vez em quando escorregam no gelo e caem de rabo ("Ai! Escorreguei no gelo!"). Nunca entram na casa comprida, na ferraria, ao pé da fogueira das sagas nem no cais.
- QA (`?debug`): `rainbow-level` 24, `rainbow-era` {arts|reset}; estado em `dino` no debug (`boat` {state, x, z, h, v, recoil}, `smith` {active, hits, ph}, `fish` {given, bag, air}, `horn`, `inLonghouse`, `busy`). Scripts: `C:/tmp/rqa/vik1.mjs` … `vik4.mjs`.

### 10 — Idade Média: cavaleiros e castelos (c. 500–1500)
| | |
|---|---|
| **Ambiente** | Castelo de pedra com fosso e ponte levadiça, aldeia com casas de madeira, moinho, mosteiro, floresta. |
| **Atrações** | **Castelo** (ponte levadiça, pátio, torre de menagem: sobe-se, artefacto no cimo) · **torneio de cavaleiros** (bancada) · **Templários** (cavaleiros de capa branca com cruz vermelha, ordem internacional; a sua igreja redonda, inspirada na do Convento de Cristo em Tomar) · **mosteiro** com monges a copiar livros · **feira medieval**. |
| **Torneio** | Ela **só vê**, da bancada com bilhete: justa com lanças almofadadas, quem cai levanta-se e faz vénia, o público aplaude, flâmulas e trompetas. Sem feridos. |
| **Interativos** | Rodar a manivela da ponte levadiça · pintar o brasão no escudo (como a parede de pintar) · copiar uma letra iluminada (letra grande dourada) com o monge · experimentar uma armadura (fica nela, como as lojas de roupa) · tiro ao alvo com arco (alvos de palha) · dança medieval na feira · moer trigo no moinho. |
| **Objetos** | Estandartes, escudos, barris, carroças de feno, poço, galinhas e cavalos. |
| **Personagens** | Cavaleiros e Templários, ferreiro, monges, bobo da corte (malabarismo), trovador com alaúde, falcoeiro, padeira, crianças com espadas de madeira. |
| **Bichos maus** | **Cavaleiros negros trapalhões** (perseguem, tropeçam na armadura). |
| **Ganha** | Ajudar o ferreiro (2) · letra iluminada (3) · acertar no alvo (2) · levar o trigo ao moinho (2). |
| **Gasta** | Bilhete do torneio (5) · pão e maçãs (1) · escudo com brasão (3) · coroa de flores (2). |
| **Moeda** | Moedas normais. |
| **Tesouros** | Confirmados pelo Telmo (2026-12-15): **escudo com brasão** = tarefa difícil: **a justa** (só a justa, sem treino) · **pergaminho iluminado** (à vista, no scriptorium) · **espada** (à vista: a espada na pedra, no pátio do castelo). A chave do castelo saiu. |
| **Aprende** | Como se vivia num castelo; cavaleiros, monges e os livros copiados à mão. |

**Construído (2026-12-15, por validar pelo Telmo).** Nível 26 do jogo (`CITIES[25]`, `name: 'Idade Média'`, `kind: 'medieval'`): `src/medieval.ts` (mundo) e `src/medievalplay.ts` (o que se faz). Chega-se pela máquina do tempo dos Vikings ou pelas Definições → Season 2 → 10. A máquina da Idade Média diz "A próxima época ainda está a ser preparada".
- Chegada: "Estamos na Idade Média!" + objetivo (100 moedas + o escudo com brasão, o pergaminho iluminado e a espada). Contador: escudo com arco-íris · pergaminho · espada (SVG).
- Guia **Leonor** (menina da aldeia, vestido verde, touca branca; nome provisório; 13 perguntas `city: 'Idade Média'`). Cala-se na justa, na letra e na espada.
- **Castelo** (norte): muralhas com ameias, 4 torres redondas de telhado cónico, fosso com água, **ponte levadiça** (manivela do lado da aldeia: tocar/Enter = a ponte sobe ~3 s e desce sozinha; nunca com ela em cima; +2 da 1.ª vez), portão com grade levantada, pátio com torre de menagem, poço, barris, guarda e cozinheira. **Espada na pedra** no meio do pátio: 5 puxões (chegar / tocar / Enter = um puxão; a narradora conta; ao 5.º sai e voa para ela — Telmo 2026-12-15); "Conta a lenda que só quem tinha um coração bom conseguia tirar a espada da pedra!".
- **Liça do torneio** (leste, mesmo à frente da chegada): areia, vedação com abertura do lado dela, barreira às riscas vermelhas e brancas, zona verde de partida, bancada com toldo e público, camarote com o rei e a rainha, arauto, tendas às riscas. **A justa:** pisar a zona verde / tocar no cavalo = monta o cavalo branco com manta de arco-íris, lança almofadada; o arauto "Preparar… Atenção… Já!" (trompetas); os dois cavalos galopam sozinhos (6 m/s), cada um do seu lado da barreira; quando estão perto (12 m → 1 m; cavalos a 1,15 m da barreira) o MEIO do escudo do **Cavaleiro Azul** (leão dourado em azul) brilha e soa um "tlim": tocar em qualquer sítio / Enter / Espaço = a lança desce, cruza a barreira e a ponta chega ao meio do escudo (antes não lhe tocava — Telmo) → ele cai sentado na areia, ri-se, levanta-se e faz vénia, o público aplaude, a rainha dá-lhe o **escudo com brasão** (arco-íris em branco), que fica às costas (`era-escudo`, slot `back`, gravado), +3 uma vez. Cedo (16–11 m) = na ponta do escudo ("Tem de ser mesmo no meio!"); sem toque = passam um pelo outro. Depois de cada passagem dão a volta e voltam a correr até ela ganhar ou largar (setas). Ela nunca cai nem perde nada. Depois de ganhar, as justas são só para brincar. Sem pausa por inatividade a cavalo (`watching()`).
- **Mosteiro** (oeste): igreja com rosácea, torre sineira, claustro com fonte. **Scriptorium** (entra-se pela porta a leste; telhado escondido e câmara sob o teto, `cameraBox`): 4 monges a copiar, o **pergaminho iluminado** na estante (chegar = tesouro), a **letra iluminada** com o mestre (tocar/Enter = ela pinta o "A" a ouro e cores em ~6 s, +3 uma vez).
- **Igreja do mosteiro** (Telmo 2026-12-15: "pode-se entrar na igreja? eu quero"): porta a leste; lá dentro nave com 2 filas de colunas, bancos, vitrais coloridos, rosácea, altar com toalha branca e cruz dourada; 3 monges no coro cantam canto gregoriano (só se ouve lá dentro); suporte de 7 velas junto à porta (tocar / Enter = acende mais uma). Telhado escondido e câmara sob o teto lá dentro; sem pausa por inatividade.
- **Templários** (sudoeste): igreja redonda de 16 lados com cruzes vermelhas (inspirada na Charola de Tomar), 2 Templários de capa branca com cruz vermelha (tocar = "Protegíamos os peregrinos nos caminhos. Em Portugal, o nosso castelo ficava em Tomar.").
- **Aldeia e moinho:** casas de enxaimel com telhados de colmo ou tabuinhas (nada de telhas laranja — Telmo), igrejas com telhado de lousa e cruzes, poço com trovador de alaúde (canção de amigo), bobo a fazer malabarismo, falcoeiro (o falcão dá uma volta e volta à luva), crianças com espadas de madeira, galinhas, cavalos no cercado; banca: pão 1 · maçãs 1; carroça de sacos de trigo → porta do moinho = farinha, as velas rodam mais depressa (+2 cada, só os 3 primeiros). Comida grátis: macieira + cesto de pão (`apple-tree` em erasnack.ts).
- **Roupa dela:** vestido comprido azul-céu, sobreveste vermelha com barra dourada, cinto dourado (`era-medieval`).
- **Bichos maus:** cavaleiros negros trapalhões (`look: 'cavaleiro'`: armadura escura, elmo de balde com penacho caído, espada na mão (Telmo); tropeçam na armadura e caem sentados — "Clinc, clanc!"); nunca no castelo, na liça, no scriptorium nem na igreja redonda (`medievalBlocked`).
- QA (`?debug`): `rainbow-level` 25, `rainbow-era` {arts|reset}; estado em `dino` no debug (joust {state, pass, gap, window, result}, letra, ponte, sacos). Scripts: `C:/tmp/medp/m1.mjs` … `m12.mjs` (jogo), `C:/tmp/med/g1.mjs` (mundo).

### 11 — Reino do Mali (África, séc. XIV)
| | |
|---|---|
| **Ambiente** | **Tombuctu**: mesquita de barro, bibliotecas, mercado, deserto com caravanas. |
| **Atrações** | Mesquita de barro (só por fora) · bibliotecas de manuscritos · mercado do sal e do ouro · corte do rei **Mansa Musa**. |
| **Interativos** | Guiar uma caravana de camelos · ler manuscritos · ouvir o griô (contador de histórias com música de kora) · tocar tambores. |
| **Objetos** | Placas de sal, ouro, manuscritos, panos coloridos. |
| **Personagens** | Mercadores, griô, sábios, tecelãs, crianças com tambor. |
| **Bichos maus** | **Hienas**. |
| **Ganha** | Levar a caravana ao mercado (3) · ajudar nas bibliotecas (2). |
| **Gasta** | Comida do mercado (1) · camelo (2) · pano colorido (3). |
| **Moeda** | Moedas normais (como em todas as épocas; ver memória da Season 2). |
| **Tesouros** | Confirmados pelo Telmo (2026-12-15): **manuscrito de Tombuctu** (à vista, numa estante da biblioteca, ao lado de um sábio) · **placa de sal** (à vista, no mercado, ao pé do mercador de camelos — o sal valia tanto como o ouro) · **pepita de ouro** = tarefa difícil: **garimpar no rio Níger**. |
| **Garimpo** | Uma mulher lava areia numa cabaça na margem e dá-lhe outra. A areia da margem tem pontinhos a brilhar — fracos longe, fortes mesmo em cima do ouro (quente/frio); o sítio certo muda a cada tentativa. Tocar/Enter na areia = enche a cabaça. Lavar = o gesto verdadeiro: **arrastar o dedo/rato às voltas** sobre a cabaça (ou ← → alternadas, ou manter Enter) = a cabaça roda, a areia sai pela borda aos poucos; ~4 s a abanar = a pepita aparece no fundo. Sem regra de tempo (parar = fica como está). A mulher mostra o gesto primeiro ("Assim, às voltas, devagarinho!"). Sítio errado = só pedrinhas, "Aqui não há ouro. Procura onde brilha mais!". As hienas andam perto do rio. (Telmo: "tocar 3 vezes não é senso comum" — por isso nada de toques ao ritmo.) |
| **Caravana** | Atividade (não é tesouro): 5 camelos em fila presos por cordas seguem-na pelo caminho que ela fez (como a cobra: cada um anda sobre o rasto dela, nunca corta esquinas); perto de um tufo de erva um camelo pára a comer e ele e os de trás ficam (fila partida à vista) — ela volta e toca nele; uma hiena perto assusta o último, que foge uns metros. Levar o sal ao mercado de Tombuctu = 3 moedas. |

### 12 — Maias e Incas (Américas) — **dois lados separados**
| | |
|---|---|
| **Ambiente** | O mapa divide-se em dois, separados por um rio largo com uma ponte de corda: **de um lado os Maias** (floresta tropical, pirâmide de Chichén Itzá) e **do outro os Incas** (montanhas, **Machu Picchu**). Ao atravessar a ponte a narradora diz em que povo está. |
| **Lado Maia** | Pirâmide (sobe-se) · calendário maia · campo do jogo da bola · mercado de cacau. Interativos: jogar à bola maia (versão de brincar), contar com o sistema maia (que também tinha o zero), provar chocolate. |
| **Lado Inca** | Machu Picchu · socalcos · ponte de corda · quipu. Interativos: contar com o **quipu** (cordas com nós), dar de comer às lamas, plantar batatas nos socalcos. |
| **Personagens** | Maias: sacerdote astrónomo, vendedora de cacau, jogadores. Incas: pastor de lamas, tecedeira, mensageiro (chasqui) que corre. |
| **Bichos maus** | **Jaguares** (Maias) e **pumas** (Incas). |
| **Ganha** | Jogo da bola (3) · quipu certo (3) · ajudar o pastor (2). |
| **Gasta** | Chocolate (1) · milho e batata (1) · poncho (3). |

### 13 — Os Descobrimentos portugueses
| | |
|---|---|
| **Ambiente** | Lisboa e Sagres; depois a viagem por mar: Cabo das Tormentas, Índia e Brasil (três zonas ligadas por caravela). |
| **Atrações** | Escola de Sagres (astrolábio, mapas) · estaleiro das caravelas · cruz da Ordem de Cristo (herdeira dos Templários, nível 10) pintada nas velas · Calecute · praia do Brasil. |
| **Viagem** | (1) **Cabo das Tormentas / Adamastor:** tempestade com um gigante de nuvens (do poema *Os Lusíadas*, de Camões); ela segura o leme, a tempestade acalma e o cabo passa a chamar-se **Cabo da Boa Esperança** (Bartolomeu Dias, 1488). Nunca assusta. (2) **Índia:** Calecute com **Vasco da Gama** (1498), especiarias, elefantes. (3) **Brasil:** **Pedro Álvares Cabral** (1500), floresta, papagaios, os povos que já lá viviam. |
| **Interativos** | Navegar a caravela · usar o astrolábio · trocar especiarias no mercado · plantar uma árvore no Brasil. |
| **Personagens** | Marinheiros, cartógrafo, construtor naval, mercadores indianos, povos do Brasil. |
| **Bichos maus** | **Piratas**. |
| **Ganha** | Navegar até cada destino (5) · desenhar o mapa (3). |
| **Gasta** | Especiarias (1–3) · bilhete na caravela (o capitão leva-a de graça se ajudar) · chapéu de marinheiro (3). |
| **Moeda** | Cruzados. |

### 14 — Colombo chega à América (1492)
| | |
|---|---|
| **Ambiente** | Porto de partida em Espanha → oceano → ilha das Caraíbas. |
| **Atrações** | As três caravelas (**Santa María, Pinta e Niña**) · aldeia dos **Taínos** · praia de chegada. |
| **Interativos** | Ajudar a preparar a viagem · gritar "Terra!" do cesto da gávea · trocar presentes com os Taínos · dormir numa rede (invenção dos Taínos) · andar de canoa. |
| **Objetos** | Cordas, barris, redes, canoas, milho, papagaios. |
| **Personagens** | **Cristóvão Colombo**, marinheiros, Taínos (pescadores, crianças, chefe da aldeia). |
| **Bichos maus** | **Marinheiros amotinados** (a tripulação quis voltar para trás — facto real). |
| **Ganha** | Vigiar do cesto da gávea (3) · ajudar os Taínos a pescar (2). |
| **Gasta** | Fruta tropical (1) · canoa (2) · colar (3). |
| **Aprende** | Colombo pensava que tinha chegado à Índia; era um continente que a Europa não conhecia, onde já viviam muitos povos. |

### 15 — Renascimento
| | |
|---|---|
| **Ambiente** | Florença, com a cúpula de Brunelleschi; oficinas de artistas. |
| **Atrações** | Oficina de **Leonardo da Vinci** (máquina voadora, a Gioconda a ser pintada) · estúdio de **Miguel Ângelo** (a estátua de **David** e o teto da **Capela Sistina** a ser pintado) · **Rafael** (*A Escola de Atenas*) · **Botticelli** (*O Nascimento de Vénus*) · **Donatello** (estátuas) · galeria com as obras. |
| **Interativos** | Voar na máquina do Leonardo · deitar-se no andaime e pintar o teto com o Miguel Ângelo · esculpir um bloco de mármore (vai aparecendo uma estátua) · misturar tintas. |
| **Objetos** | Cavaletes, pincéis, blocos de mármore, andaimes, cadernos de desenhos. |
| **Personagens** | Os mestres, aprendizes, mecenas, vendedor de pigmentos, crianças a desenhar. |
| **Bichos maus** | **Ladrões de arte**. |
| **Ganha** | Ajudar cada mestre (3) · encontrar desenhos perdidos (2). |
| **Gasta** | Pigmentos (1–2) · gelado de fruta (1) · retrato pintado (5). |

### 16 — Japão dos samurais
| | |
|---|---|
| **Ambiente** | Castelo japonês, cerejeiras em flor, Monte Fuji ao fundo, aldeia, ponte vermelha. |
| **Atrações** | Castelo (sobe-se) · casa de chá · jardim de pedras · festival de lanternas. |
| **Interativos** | Cerimónia do chá · fazer um **origami** (grou) · treino de samurai com espada de madeira (só a brincar) · largar lanternas no rio. |
| **Objetos** | Lanternas, leques, quimonos, carpas, sinos. |
| **Personagens** | Samurais, mestre do chá, artesão de leques, agricultor de arroz, crianças com papagaios. |
| **Bichos maus** | **Ninjas** (trapalhões, desaparecem num pouco de fumo). |
| **Ganha** | Origami (2) · ajudar no arrozal (2) · treino de samurai (3). |
| **Gasta** | Chá e bolinhos de arroz (1) · leque (2) · quimono (4). |

### 17 — O comboio e as invenções (séc. XIX)
| | |
|---|---|
| **Ambiente** | Cidade com fábricas e chaminés, estação, ruas com candeeiros a gás. |
| **Atrações** | Estação com o **comboio a vapor** · oficina das invenções (lâmpada, telefone, fotografia) · fábrica de tecidos. |
| **Interativos** | Andar de comboio (bilhete) · acender a primeira **lâmpada** · falar ao primeiro **telefone** · tirar a primeira **fotografia** (fica no inventário) · andar de bicicleta antiga (velocípede). |
| **Objetos** | Candeeiros a gás, carruagens a cavalo, relógios, cartazes antigos. |
| **Personagens** | Inventores, maquinista, ardinas (vendedores de jornais), senhoras de chapéu, limpa-chaminés. |
| **Bichos maus** | **Carteiristas**. |
| **Ganha** | Ajudar os inventores (3) · vender jornais (2). |
| **Gasta** | Bilhete de comboio (2) · fotografia (1) · chapéu (3). |

### 18 — II Guerra Mundial
| | |
|---|---|
| **Abordagem** | **Tem de parecer guerra, mas ela só vê.** Aviões passam no céu (1, 2 ou 3 de cada vez), de vez em quando cai uma bomba ou um míssil **ao longe** (clarão, fumo, tremor e som abafado), ruínas e sacos de areia. **Nunca sangue, feridos à vista nem mortos.** Ela nunca é atingida. |
| **Atrações** | **Anne Frank: o Anexo Secreto** (Amesterdão): a estante que esconde a porta, o quarto dela, o **diário** — ela pode ler (ouvir) uma frase de esperança. · **Os salvadores:** Aristides de Sousa Mendes (vistos em Bordéus), Irena Sendler (Varsóvia), Nicholas Winton (comboios de crianças), Chiune Sugihara (vistos na Lituânia). · Estação de comboio das crianças · porto com o barco da liberdade. |
| **Interativos** | **Andar de jeep** (conduz-se como o carro da Season 1) · levar famílias e crianças até ao barco/comboio seguro · entregar os vistos · abrigo antiaéreo onde se protege quando tocam as sirenes. |
| **Objetos** | Jeeps, sacos de areia, sirenes, malas, rádio antigo. |
| **Personagens** | Famílias com malas, crianças, cônsul, enfermeiras, soldados (só a passar). |
| **Bichos maus** | **Soldados malvados** (perseguem e tiram moedas, como os monstros; nunca disparam). |
| **Ganha** | Cada família levada a salvo (5) · entregar vistos (3). |
| **Gasta** | Combustível do jeep (2) · comida para as famílias (1). |
| **Fim** | Festa da paz (1945): sinos, bandeiras, pessoas na rua. |
| **A validar** | Textos e imagens com pais e professores antes de lançar. |

### 19 — A queda do Muro de Berlim (1989)
| | |
|---|---|
| **Ambiente** | Berlim dividida em dois lados: **Leste** (cinzento, carros Trabant, prédios iguais, a Torre de Televisão) e **Oeste** (cores, grafitis no muro, montras). |
| **Atrações** | **O Muro** com grafitis · **Checkpoint Charlie** (posto de fronteira) · **Porta de Brandemburgo** · ponte de Bornholmer (por onde passaram os primeiros, na noite de 9 de novembro) · Torre de Televisão (sobe-se). |
| **Antes da queda** | Ela está num dos lados e não pode passar; famílias acenam por cima do muro; balões e cartas atiradas de um lado para o outro. |
| **A noite da queda** | Ao fim de um tempo (ou ao juntar os 3 artefactos) a fronteira abre-se: multidão a atravessar, abraços, buzinas dos Trabants, fogo de artifício na Porta de Brandemburgo. |
| **Interativos** | Martelar o muro com um martelinho de brincar (saltam bocadinhos; um vai para o inventário como recordação) · pintar um grafiti no muro (como a parede de pintar) · andar de Trabant · **concerto de violoncelo junto ao muro** (como o de Mstislav Rostropovich, em 11 de novembro de 1989) · juntar uma família separada (cada membro de um lado). |
| **Objetos** | Pedaços de muro, flores, velas, bandeiras, Trabants. |
| **Personagens** | Famílias de cada lado, guardas da fronteira, músicos de rua, jornalistas com câmaras, crianças com balões. |
| **Bichos maus** | **Guardas da fronteira** (até o muro cair; depois deixam de perseguir e juntam-se à festa). |
| **Ganha** | Juntar cada família (5) · grafiti (2) · pedaço de muro (1). |
| **Gasta** | Salsicha e pretzel (1) · volta de Trabant (2) · balões (1). |

### 20 — Nelson Mandela (África do Sul)
| | |
|---|---|
| **Ambiente** | Cidade do Cabo com a **Montanha da Mesa**; o mar com a **ilha de Robben**; um bairro (Soweto) com música; savana ao longe. |
| **Atrações** | **Ilha de Robben** (vai-se de barco): a cela onde **Mandela** esteve preso muitos anos por defender que todos são iguais · a **libertação** (1990): desfile na rua, o punho erguido, festa · **as primeiras eleições livres** (1994): filas de pessoas de todas as cores a votar pela primeira vez · **Taça do Mundo de Rugby** (1995): estádio, Mandela com a camisola da seleção. |
| **Interativos** | Barco até à ilha · ajudar as pessoas na fila a votar (colocar o voto na urna) · dançar a dança das botas de borracha (gumboot) · ver os **pinguins** na praia · **safari** de jipe na savana (leões, elefantes, zebras, girafas) · subir à Montanha da Mesa no teleférico. |
| **Objetos** | Bandeiras novas da África do Sul, tambores, cartazes "Free Mandela", bolas de râguebi. |
| **Personagens** | Mandela, músicos, crianças a jogar, guarda do parque, vendedora de frutos, jogadores de râguebi. |
| **Bichos maus** | **Babuínos ladrões** (na Cidade do Cabo os babuínos tiram mesmo comida às pessoas). |
| **Ganha** | Ajudar na votação (3) · safari: encontrar os 5 grandes animais (5) · dança (2). |
| **Gasta** | Bilhete do barco (2) · teleférico (2) · safari (3) · comida (1). |
| **Aprende** | A igualdade e a liberdade; ninguém vale menos pela cor da pele. |

### 21 — Covid e as tecnologias dos séculos XX e XXI
| | |
|---|---|
| **Ambiente** | Cidade moderna. |
| **Covid (versão leve)** | Aplausos às janelas aos médicos e enfermeiros · lavar as mãos (as bolhas afastam os vírus) · videochamada com os avós · vacinas no centro de saúde · o regresso à escola com os amigos. Sem doentes nem hospitais cheios. |
| **Rua do tempo** | Rádio, televisão, avião, computador, internet, telemóvel, satélites, a chegada à Lua (1969, liga à Season 1), vacinas. |
| **Tecnologias interativas** | **Drone** (ela pilota-o e vê a cidade de cima) · **carro autónomo** (senta-se atrás e ele leva-a sozinho) · **braço robótico** numa fábrica (monta um brinquedo para ela) · **robô humanoide** (conversa, dança e acompanha-a). Também: impressora 3D, realidade virtual. |
| **Personagens** | Médicos e enfermeiros, cientistas, programadora, carteiro com drones, crianças com trotinetes. |
| **Bichos maus** | **Vírus** (bolas verdes fofas com espigões; o sabão faz que fujam). |
| **Ganha** | Lavar as mãos (1) · ajudar a cientista (3) · voo de drone (3). |
| **Gasta** | Viagem no carro autónomo (2) · gelado (1) · robô de brinquedo (5). |
| **Fim da Season 2** | A máquina do tempo carrega pela última vez e aponta para o **futuro**. Ecrã final: "A máquina do tempo leva-te para o Rainbow 3". |

## 5. Onde ficam os Templários

Os Templários (Ordem do Templo, c. 1119–1312) foram uma ordem de cavaleiros internacional (França, Jerusalém, Portugal…).
Em Portugal, quando a ordem acabou, os bens e os cavaleiros passaram para a **Ordem de Cristo**, que ajudou a pagar os
Descobrimentos: **a cruz vermelha nas velas das caravelas é a cruz da Ordem de Cristo**.

**Decisão (Telmo, 2026-12-08):** os Templários ficam no **nível 10 — Idade Média** (nível novo; a Season 2 passa a 21
níveis). No **nível 13 (Descobrimentos)** faz-se só a ligação: a cruz vermelha nas velas das caravelas é a da Ordem de
Cristo, herdeira dos Templários em Portugal.

## 6. Decisões

| # | Decisão | Estado |
|---|---|---|
| 1 | Nível 14 chama-se **"Colombo chega à América"** | ✅ aprovado |
| 2 | Nível 21: séculos **XX e XXI** | ✅ aprovado |
| 3 | Monstros substituídos por **bichos maus da época** (dinossauros, soldados malvados…) | ✅ aprovado |
| 4 | **100 moedas** por nível | ✅ aprovado |
| 5 | **3 artefactos** por época | ✅ aprovado |
| 6 | **21 níveis** (Idade Média acrescentada como nível 10) | ✅ aprovado |
| 7 | Lançar assim; rever rigor/sensibilidade (13, 14, 18, 20, 21) com alguém de fora mais tarde | ✅ aprovado |
| 8 | Templários no nível novo **10 — Idade Média** | ✅ aprovado |

## 7. Season 3 (aprovada em linhas gerais)

Terra do futuro → Marte → Europa (lua de Júpiter) → planetas imaginários → o arco-íris → mundo encantado Rainbow
(reencontro de todas as personagens) → fim do jogo. Detalhes em [ROADMAP.md](../ROADMAP.md).
