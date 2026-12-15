---
name: feedback-rainbow-season2
description: Season 2 — 2 tesouros à vista + 1 difícil, escolhidos com o Telmo; objetivo dito e contador; natureza grátis; sem clichés; moedas normais; máquina enterrada (3 tesouros+100); guias que não fogem; janelas de tempo largas
metadata:
  type: feedback
---

Em cada época da Season 2: **dois tesouros à vista**, a brilhar, apanham-se só de lá chegar, e **um tesouro difícil**
(desde 2026-12-09: apanhar sem acordar um bicho a dormir — `src/sleeper.ts`, "macaquinho do chinês"; na Mesopotâmia propus apanhar um ladrão que foge e cansa-se — ainda não validado pelo Telmo). O objetivo
(100 moedas + 3 tesouros, pelo nome) é dito à chegada e os 3 tesouros aparecem no canto (`Hud.setTreasures`).
As outras atividades dão moedas e diversão, nunca são condição para um tesouro.

**Why:** a 2026-12-08 o Telmo disse "apanhar os tesouros é complicado", porque os tesouros estavam escondidos atrás de tarefas
que não se percebiam. A 2026-12-09 jogou outra vez e disse: "não se percebe que tesouros são… só agora é que há o conceito
de tesouros"; "não podemos cobrar uma moeda por pegar fruta"; "a roupa e tendas parecem índios, queria mais homens
das cavernas"; e pediu "alguma tarefa que seja difícil, sem acordar o tiranossauro". Difícil é bom quando a regra se
vê e se ouve (ressonar / olhos abertos); o que é mau é ficar escondido.

**How to apply:**
- Num nível novo, explicar logo o objetivo e mostrar o contador.
- Coisas da natureza (fruta, bagas) são grátis e servem para alguma coisa visível (a fruta faz o tricerátopo deixá-la subir).
- O guia que a segue não pode "roubar" itens que ela leva.
- Roupas e casas da época: evitar clichés de outros povos (tipis, franjas, missangas, flores no cabelo). Casa do homem das cavernas = gruta na rocha com fogo à porta (o Telmo pediu-o: o nome do nível tem de se ver).
- Tesouros: perguntar ou propor coisas reconhecíveis e verdadeiras da época. O Telmo trocou a flauta de osso e a lamparina,
  que são reais mas pouco conhecidas, por dente de mamute e agulha de osso.
- Moeda = moedas normais em todas as épocas (perguntar antes de inventar outra).
- Tesouros de cada nível novo: propor 3 (2 à vista + 1 difícil) e esperar que o Telmo escolha/troque antes de construir (fez assim nos níveis 6–9).
- Máquina do tempo (2026-12-13): enterrada e escondida longe da chegada, só a antena à vista; aparece com 3 tesouros E 100 moedas; vê-se a personagem a entrar. Não pôr nada "por cima" a tapar.
- Guias: nunca fogem dela (ir ter com eles = pergunta), saem da frente depois, não entram em grutas/recintos onde ela tem de passar.
- Tarefas de ritmo/tempo: janelas largas (≥0,7 s) e sinal visível/sonoro de "é agora" e de "começa aqui" (zona verde). Nada termina sozinho se ela tem de fazer (o barco não volta sozinho; tem de sair e ir a pé buscar a pedra).
- Ids de objetos (`registerItem`) são globais: o último registo ganha. Tesouro novo = id que ainda não exista noutra época (`art-pedra` e `art-mascara` colidiam — Cavernas/Vikings, Egito/Grécia; corrigido a 2026-12-15 com re-registo no constructor). Objetos de tarefas de uma época vão para `ERA_TASK_ITEMS` (main.ts) para a máquina do tempo os deixar para trás.
- Gestos com senso comum (Telmo 2026-12-15, garimpo do Mali): o controlo imita o gesto verdadeiro (abanar a cabaça = arrastar às voltas), nunca regras inventadas como "tocar 3 vezes no momento certo". A dificuldade vem de algo que se vê (ex.: o brilho quente/frio), não da sorte (escavar/levantar rochas ao acaso).
- Visual "certo da época" mas sem fingir: a narradora não diz que a luta é a fingir (parece falso); gladiadores lutam com espada e escudo, sem sangue.

Molde em [[project-rainbow-stack]]; ver também [[feedback-rainbow-workflow]].
