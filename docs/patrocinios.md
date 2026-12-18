# Patrocínios e financiamento — Rainbow / Hello Mundo

> Documento de planeamento (2026-12-16). Nada disto está implementado. O jogo hoje não tem publicidade nem marcas reais
> (regra do CLAUDE.md: "Marcas: nunca enviar nomes reais de marca no jogo"). Abrir a patrocinadores exige mudar essa regra.

## 1. Estratégia

1. **Lançar grátis** (web, PT · EN · FR · ES), sem publicidade.
2. **Medir** até haver massa crítica.
3. **Só então abrir a patrocinadores**, com números na mão.

Nenhuma marca paga por um jogo sem jogadores. O que os patrocinadores vão pedir:

| Métrica | Porquê |
|---|---|
| Crianças por mês (únicos) e por país/língua | Alcance; o patrocinador compra um mercado |
| Tempo médio por sessão e sessões por criança | Mostra que a marca é vista com atenção |
| Retenção (voltam ao fim de 7 / 30 dias?) | Público fiel vale mais do que visitas soltas |
| Cidades/níveis mais jogados | Onde pôr a marca |
| Perfil (idade, escola/casa) — **sem dados pessoais** | Só agregados, por causa do RGPD/COPPA |

**Antes de divulgar:** rever o registo de IPs (`api/visit.js` guarda IP, país e cidade). Num jogo para crianças isso é um
problema de RGPD, e qualquer patrocinador vai perguntar pela privacidade. Medir com contadores anónimos (sem IP nem cookies
de terceiros) chega para as métricas acima.

## 2. Formatos possíveis

| Formato | Onde no jogo | Notas |
|---|---|---|
| **Naming** ("Hello Mundo com X") | Ecrã inicial, título | O mais caro; só para um patrocinador principal |
| **Banner de entrada** | Ecrã de escolha / arranque | Simples de fazer; identificar como "Patrocinado" |
| **Patrocínio de cidade** | Faixa "Bem-vindo a Paris" na aterragem; mupis nas ruas dessa cidade | Encaixa no turismo de cada país |
| **Avião / viagem** | Cores do avião, cena de descolagem e aterragem | Companhias aéreas |
| **Loja na cidade** | Loja onde se entra e se "compra" com moedas do jogo | Já existem lojas (roupa, sapatos, chapéus, padaria) — basta vestir uma com a marca |
| **Mupis / outdoors** | Paragens de autocarro, ruas | Fácil: imagem trocável por cidade e por língua |
| **Pergunta oferecida** | "Esta pergunta é oferecida por…" | Bom para editoras e museus; conteúdo didático |
| **Objeto/atividade** | Ex.: os baldes da parede de pintar com uma marca de tintas | Placement natural, sem interromper o jogo |

Tudo o que for patrocinado tem de ser **reconhecível como publicidade** (pequena marca "Patrocinado" / "Publicidade").
Isto contraria a regra "interatividade sem UI" — decidir como fazer sem estragar o jogo (ex.: só no ecrã inicial e nos mupis).

## 3. Que marcas faz sentido convidar

| Setor | Exemplos | Encaixe no jogo |
|---|---|---|
| Turismo | Visit Portugal, Visit Porto, Atout France, Turespaña, VisitBritain, Visit Iceland, ENIT (Itália) | Patrocínio de cidade, aterragem, ex-líbris |
| Companhias aéreas / transporte | TAP, Iberia, Air France, Ryanair, comboios (CP, SNCF, Renfe) | Avião, viagem, autocarro |
| Livros e educação | Porto Editora, Leya, Bertrand, Usborne, Hachette, Santillana | Livraria, perguntas oferecidas, escolas |
| Desenho e brinquedos | Faber-Castell, Crayola, Staedtler, Giotto, LEGO, Playmobil | Parede de pintar, loja de brinquedos |
| Desporto e roupa | Decathlon, marcas de roupa infantil | Loja de roupa, piscina, vólei, karaté |
| Ciência e espaço | ESA, Ciência Viva, museus de ciência | Lua, Cabo Canaveral, Apollo 11 |
| Cultura | Museus (Louvre, Prado, Serralves), Casa da Música | Ex-líbris, Gioconda, concerto |
| Comida saudável | Fruta (Pera Rocha, Portugal Fresh), águas, sumos 100 % sem açúcar | Padaria, bancas, energia |
| Bancos (literacia financeira) | Contas jovem de bancos | Moedas, poupar para o avião — cuidado redobrado |

### Quem não convidar
- **Comida e bebida com muito açúcar, sal ou gordura** (fast food, refrigerantes, doces, snacks). Em Portugal, a
  **Lei n.º 30/2019** restringe publicidade destes produtos dirigida a menores de 16 anos, incluindo na internet; no Reino
  Unido há proibição semelhante para publicidade online. Além disso, as grandes marcas assinaram o **EU Pledge** (não fazem
  publicidade destes produtos a menores de 13 anos) e diriam que não.
- Jogo a dinheiro, apostas, álcool, armas, cosmética para adultos, apps de redes sociais.
- Marcas que obriguem a recolher dados das crianças ou a ligar a redes de anúncios personalizados.

## 4. Regras a cumprir (verificar com advogado antes de assinar)

- **Identificação:** a publicidade tem de ser claramente identificável (Código da Publicidade, PT; regras equivalentes na UE).
- **Sem anúncios personalizados a menores:** proibido na UE (RGPD + Regulamento dos Serviços Digitais) e nos EUA (COPPA, < 13).
  Patrocínio fixo (a mesma marca para todos) não tem este problema.
- **Sem recolha de dados pessoais** para o patrocinador. Só métricas agregadas.
- **Sem pressão para comprar:** nada de "pede aos teus pais para comprar". A loja da marca usa moedas do jogo, nunca dinheiro real.
- **Lojas de apps** (se um dia houver app): a Apple (Kids) e a Google (Families) têm regras próprias para anúncios em apps infantis.
- Certificações que dão confiança às marcas: kidSAFE, PRIVO.

## 5. Kit para patrocinadores (preparar quando houver números)

- Uma página: o que é o jogo, para quem, em que línguas, números (secção 1).
- Vídeo de 60 s a jogar.
- Formatos e onde aparecem (secção 2), com capturas.
- Política de privacidade e garantia de "sem dados pessoais".
- Preços: definir por formato × país × duração quando houver números (não há referência sem audiência).

## 6. Creative Europe MEDIA — apoio da UE a videojogos

Linha **"Video Games and Immersive Content Development"** (Europa Criativa, vertente MEDIA). Convocatória anual: abre em
setembro/dezembro, fecha em fevereiro.

| | Convocatória 2027 (`CREA-MEDIA-2027-DEVVGIM`) |
|---|---|
| Abertura | 30 set. 2026 |
| **Fecho** | **2 fev. 2027, 16h00 (Portugal continental)** |
| Montante | até **200 000 €** por projeto, valor fixo (lump sum) |
| Cofinanciamento | até **60 %**; os outros 40 % vêm de fundos próprios ou investimento privado |
| Pré-financiamento | 70 % um mês depois do contrato |
| Duração | até 36 meses |
| O que paga | **Desenvolvimento**: da primeira ideia até ao primeiro protótipo jogável. A produção só pode começar 10 meses depois do fecho |
| Quem | Produtor de videojogos, estúdio de XR ou produtor audiovisual independente, sediado e maioritariamente detido por cidadãos de países MEDIA. Sozinho ou em consórcio |
| Direitos | O candidato tem de deter a maioria dos direitos do projeto |

### O obstáculo: experiência anterior
O candidato tem de provar que já **produziu e distribuiu comercialmente** um videojogo (ou experiência imersiva) que:
- **gerou receitas** entre 1 jan. 2024 e a data de fecho (2023 na convocatória de 2026);
- está **finalizado** (Early Access não conta);
- **não foi feito por encomenda**.

**Consequência para nós:** um jogo grátis não gera receitas, por isso **o Hello Mundo grátis não serve de experiência
anterior**, e hoje não há outro jogo comercial. E o apoio é para *desenvolver* um projeto novo até ao protótipo — o Rainbow
já está muito para lá do protótipo.

### Caminhos possíveis
1. **Consórcio com um estúdio português que já tenha um jogo comercial**: o estúdio é coordenador (cumpre a experiência
   anterior) e o projeto é uma coisa nova (ex.: uma sequela, a "Season 3", ou uma versão para outra plataforma).
2. **Criar o historial**: lançar algo pago e finalizado (ex.: uma versão paga, ou um pequeno jogo derivado numa loja) que gere
   receitas, e candidatar-se em fevereiro de 2028 com o projeto seguinte.
3. **Falar primeiro com o CIEC** (Centro de Informação Europa Criativa), que ajuda gratuitamente a preparar candidaturas:
   - Tel. +351 213 230 800 · Praça Bernardino Machado, 4, 1750-042 Lisboa · formulário em europacriativa.eu/contactos
   - Vertente MEDIA: Susana Costa Pereira
   - Perguntas a fazer: um jogo grátis com receitas de patrocínio conta como "comercialmente distribuído"? Uma empresa
     sem ser estúdio de jogos pode ser coordenadora? Uma "Season" nova de um jogo existente conta como projeto novo?

**Para lá da convocatória de 2027:** se não houver estúdio parceiro até janeiro, não vale a pena tentar.

Fontes: [CIEC — Videojogos e Conteúdo Imersivo](https://www.europacriativa.eu/media2/linhas-de-apoio/apoio-a-produtores/video-jogos-e-conteudo-imersivo) ·
[EU Funding & Tenders — topic DEVVGIM](https://ec.europa.eu/info/funding-tenders/opportunities/portal/screen/opportunities/topic-details/CREA-MEDIA-2026-DEVVGIM) ·
[EuroAccess](https://www.euro-access.eu/en/calls/2391/Video-games-and-immersive-content-development) ·
[eurocid](https://eurocid.mne.gov.pt/apoios/media-desenvolvimento-de-videojogos-e-conteudos-imersivos-europa-criativa)

## 7. Próximos passos

- [ ] Rever o registo de IPs antes de divulgar (métricas anónimas).
- [ ] Traduzir o jogo (PT · EN · FR · ES) — texto da narradora e perguntas por país.
- [ ] Lançar grátis e medir (secção 1).
- [ ] Decidir como identificar o patrocínio sem quebrar a regra "sem UI".
- [ ] Contactar o CIEC com as perguntas da secção 6.
- [ ] Com números: preparar o kit (secção 5) e contactar turismo e companhias aéreas primeiro.
