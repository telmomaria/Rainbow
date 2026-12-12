---
name: feedback-rainbow-commits
description: Push só com "faz push" explícito do Telmo; nunca fazer commit enquanto um agente ainda edita os mesmos ficheiros
metadata:
  type: feedback
---

O push para `main` publica na Vercel (as crianças/pais veem logo). Só fazer push quando o Telmo diz explicitamente
"faz push" / "commit e push"; respostas vagas ("continua", "sim" a uma pergunta com várias partes) não chegam — o
classificador de segurança bloqueou um push com "continua" (2026-12-08).

**Why:** a 2026-12-08 fiz commit+push enquanto um agente ainda mexia em `src/moonplay.ts`; trabalho a meio (regra das joias)
foi para produção e o Telmo ouviu frases contraditórias na Lua.

**How to apply:** antes de commit, confirmar que nenhum agente em curso toca nos ficheiros a commitar (se tocar, esperar ou
commitar só os ficheiros já terminados) e verificar o percurso no browser. Ver [[feedback-rainbow-names]].

**Push (2026-12-12):** o `gh` tem duas contas; a ativa (`quantiaverde`) não tem acesso ao repo `telmomaria/Rainbow` (403).
Fazer o push só com a conta `telmomaria`, sem mudar a ativa:
`git -c credential.helper= -c 'credential.helper=!f() { echo username=telmomaria; echo password=$(gh auth token --user telmomaria); }; f' push origin main`
