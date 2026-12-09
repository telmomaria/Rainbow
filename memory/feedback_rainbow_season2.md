---
name: feedback-rainbow-season2
description: Season 2 — tesouros sempre à vista e simples, nada escondido atrás de tarefas; moedas normais (perguntar antes de outra moeda da época)
metadata:
  type: feedback
---

Nas épocas da Season 2, os 3 tesouros de cada época ficam **à vista, a brilhar, e apanham-se só de lá chegar**. As atividades
(pescar, apanhar bagas, pintar, acender o fogo…) dão moedas e diversão, nunca são condição para um tesouro. A moeda das
Cavernas passou a ser a **moeda normal**; o docs/season2.md ainda prevê moedas da época noutros níveis (denários, prata…) —
perguntar ao Telmo antes de fazer outra, a tendência dele é simplificar.

**Why:** a 2026-12-08 o Telmo jogou as Cavernas e disse "apanhar os tesouros é complicado… apanhei o peixe e as bagas e a
lamparina e nada aconteceu" e "as moedas podem ser as moedas normais". Antes, os tesouros só apareciam depois de tarefas
(4 pinturas, ouvir o avô, acender o fogo) e as conchas confundiam.

**How to apply:** ao fazer um nível novo da Season 2 (molde em [[project-rainbow-stack]]), pôr os tesouros com `glints()` +
interação de contacto criada no construtor (main.ts só lê `things` uma vez); o guia diz onde há um tesouro a brilhar; cada
toque dá sempre resposta visível + som + fala na fila `tell`. Ver também [[feedback-rainbow-workflow]].
