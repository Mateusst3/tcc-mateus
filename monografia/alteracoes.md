# Registro de alterações: versão final do TCC

**Autor:** Mateus Silva Teixeira
**Orientador:** Prof. Dr. Maicon Rafael Zatelli
**Banca:** Prof. Dr. Alexandre Gonçalves Silva e Prof.ª Dr.ª Jerusa Marchi
**Defesa:** 26/11/2026
**Prazo da versão final:** 10/12/2026 (tcc.inf.ufsc.br e Repositório da BU)

## Sobre o arquivo-fonte

- Só existia a versão em PDF do rascunho (`sources/rascunho_tcc_mateus.pdf`, 75 páginas, enviado por e-mail em 10/11). Não havia fonte LaTeX nem Word.
- O documento foi **reconstruído em LaTeX (abnTeX2, compilado com XeLaTeX/tectonic)** a partir desse PDF.
  - O texto, os quadros, as tabelas e as figuras do rascunho foram transcritos.
  - As figuras raster foram extraídas do próprio PDF. As Figuras 4 e 12 foram refeitas em TikZ ou como subfiguras.
- Fonte principal: `latex/main.tex`. Capítulos: `latex/cap1-…cap7-*.tex`. PDF compilado: `latex/main.pdf` (123 páginas).
- Para recompilar: `cd latex && tectonic -X compile main.tex`. Os capítulos são gerados por `work/build.py` a partir de `latex/orig-cap*.tex`, mas também podem ser editados diretamente.
- **Antes de entregar, confira a reconstrução contra o seu original.**

## Nova estrutura (após trocar Metodologia e Fundamentação)

1. Introdução
   - 1.5 Classificação da pesquisa (nova)
   - 1.6 Organização do trabalho (nova)
2. Fundamentação teórica (era o Cap. 3)
   - 2.3.3 Método de Monte Carlo (nova)
   - 2.5 Técnicas para a resolução de jogos de informação imperfeita (nova)
3. Metodologia (era o Cap. 2)
4. Trabalhos relacionados
   - 4.5 Síntese comparativa (nova, com o Quadro 2)
5. Desenvolvimento
6. Resultados e discussão
7. Conclusões e trabalhos futuros
- Referências
- Apêndice A: Código-fonte do protótipo

---

## Comentários do Prof. Maicon (orientador)

### 1. Técnicas de resolução parcial de jogos na Fundamentação
- **Onde:** Cap. 2, nova Seção 2.5, com cinco subseções:
  - 2.5.1 Forma extensiva e conjuntos de informação
  - 2.5.2 Abstração
  - 2.5.3 Minimização de arrependimento contrafactual (CFR), com a equação do *regret matching*
  - 2.5.4 Resolução de subjogos
  - 2.5.5 Busca em árvore de Monte Carlo
- **O que foi feito:**
  - Apresentação de abstração (com e sem perda), CFR e MCCFR (*outcome* e *external sampling*), *subgame solving* (*re-solving*, *safe and nested subgame solving*) e MCTS.
  - Relação com os sistemas Cepheus, DeepStack e Libratus.
  - Fechamento que explica por que o protótipo não emprega essas técnicas e remete aos trabalhos futuros.
- **Referências novas (todas verificadas):** Zinkevich et al. (2007), Lanctot et al. (2009), Gilpin e Sandholm (2007), Burch et al. (2014), Brown e Sandholm (2017), Moravčík et al. (2017), Bowling et al. (2015), Browne et al. (2012).

### 2. Algoritmo de Monte Carlo
- **Fundamentação, nova Seção 2.3.3 Método de Monte Carlo:**
  - estimador como média amostral (equação);
  - lei dos grandes números;
  - erro padrão `sqrt(p(1−p)/N)` ≤ 0,71 p.p. para N = 5.000;
  - referências: Robert e Casella (2004) e Billings et al. (2002).
- **Desenvolvimento, Seção 5.5.1 Estimativa por Monte Carlo (reescrita):**
  - novo **Algoritmo 1** em pseudocódigo, fiel a `PokerAnalyzer.estimateEquity` (linhas 286–327);
  - o texto explica cada etapa com as linhas citadas:
    - baralho (l. 287);
    - gerador `SplittableRandom` com semente estável FNV-1a (l. 288 e 391–395);
    - laço de 5.000 amostras (l. 292; constante na l. 7);
    - sorteio ponderado das combinações do adversário com busca binária e rejeição (l. 299–303 e 329–337);
    - complemento das cartas comunitárias (l. 304–314);
    - avaliação e repartição em empates (l. 315–324).
- **Resultados, Seção 6.1:** parágrafo que relaciona as diferenças observadas ao erro padrão teórico.

### 3. Citar as linhas do código
- Todas as listagens do Cap. 5 indicam arquivo e intervalo de linhas na legenda ou na fonte.
- A numeração à esquerda de cada listagem é a numeração **real** do arquivo no repositório (commit `308e586`).
- O texto também cita linhas ao descrever o funcionamento, por exemplo:
  - `decisionAgent.asl` 92–132 e 138–164;
  - `deepseek.py` 72–109;
  - `detections.py` 61–66.
- Exceções: dois trechos são ilustrativos, o Código 2.1 (plano AgentSpeak genérico) e a representação de solicitação no Cap. 5. Eles estão identificados como tal.

### 4. Teoria dos jogos nos trabalhos futuros
- **Onde:** Seção 7.1.
- Novo parágrafo sobre incorporar CFR/MCCFR e *subgame solving* ao agente Decision, substituindo ou complementando as regras fixas.
- O parágrafo remete à Seção 2.5.

### 5. Gráfico do slide 17
- Os slides da defesa **não foram encontrados**, nem no Gmail nem no Drive.
- Foi criada a **Figura 22** (Seção 6.1), um gráfico de barras com a diferença absoluta entre a *equity* estimada e a de referência nos nove casos das Tabelas 1 e 2 (dados reais do texto), com a linha do erro padrão teórico.
- ⚠️ **Mateus:** confira se esse é o gráfico do slide 17. Se não for, envie o slide para eu substituir.

### 6. Texto corrido em vez de tópicos
Listas convertidas em prosa:
- objetivos específicos (1.3);
- hardware e software (3.1);
- frentes de teste (3.4);
- respostas do sistema (Cap. 6);
- trabalhos futuros (7.1);
- demais listas do Cap. 5.

Os quadros e as tabelas foram mantidos.

### 7. Trocar a ordem de Metodologia e Fundamentação
- Fundamentação passou a ser o Cap. 2 e Metodologia o Cap. 3.
- A "Classificação da pesquisa", que abria a metodologia, foi para a Introdução (1.5).
- Foi criada a seção 1.6 Organização do trabalho.
- Todas as referências cruzadas foram atualizadas automaticamente.

### 8. Link do GitHub
- Link https://github.com/Mateusst3/tcc-mateus incluído:
  - na Organização do trabalho (1.6);
  - em Materiais e ferramentas (3.1.2);
  - na Validação (3.5);
  - na Arquitetura geral (5.1).
- O código também foi incluído no **Apêndice A**.
- ⚠️ **O repositório está PRIVADO.** É preciso torná-lo público (ou espelhá-lo no GitLab da UFSC) antes da entrega.
- ⚠️ O texto cita scripts que **não estão no repositório**:
  - `poker-ai/scripts/validate-equity.py`
  - `poker-ai/scripts/equity-results.jsonl`
  - `verify-historical-case.py`
  - `verify-queens-case.py`

  É preciso fazer o push deles ou ajustar o texto.

### 9. Remover "leve"
- As ocorrências de "leve" foram removidas. Por exemplo, "abordagens leves" virou "abordagens que aplicam regras simples".

### 10. Quadro-resumo dos trabalhos relacionados
- **Onde:** nova Seção 4.5 Síntese comparativa, com o **Quadro 2**.
- O quadro compara apenas os quatro trabalhos já discutidos (Kitsune AI, Agentes Jason em Hanabi, Poker Game State Detection, Poker Vision) e o Poker Assist.
- Critérios: domínio, obtenção do estado, tomada de decisão, uso de agentes BDI (Jason) e resultado entregue.
- Um parágrafo de análise acompanha o quadro.

---

## Comentários do Prof. Alexandre (revisão 1)

- **Excesso de código no corpo do texto:**
  - no Cap. 5 ficaram só os trechos essenciais, cada um com as linhas citadas;
  - os arquivos completos estão no Apêndice A (configuração `.jcm`, os 7 agentes `.asl`, JacamoService, MasRequestGateway, analyze, PokerAnalyzer, `detections.py`, `deepseek.py` e `api.ts`).
- **Detalhamento do serviço de visão / DeepSeek:**
  - Seção 5.3 ampliada com:
    - preparação da imagem (borda máxima de 1280 px, JPEG de qualidade 80);
    - *prompt* e formato `json_object`;
    - modo *thinking* desligado;
    - *timeout* de 45 s;
    - códigos de erro (503/504/502);
    - interpretação da resposta;
    - dispensa do filtro de confiança de 0,65 para o *backend* DeepSeek.
- **Validação da *equity* e variação estatística:**
  - erro padrão incluído na fundamentação (2.3.3) e nos resultados (6.1, Figura 22);
  - parágrafos de discussão em 6.5 sobre:
    - validação da *equity* ponderada;
    - rastreio do raciocínio por agente;
    - comparação com abordagens de aprendizado de máquina.
- **Regra para dois pares:**
  - comentário em 6.3 (o plano `analyze_pairs`, linhas 61–71, não distingue dois pares, porque o Jason executa o primeiro plano aplicável);
  - item correspondente em 7.1.
- **Figura 12 / protótipo no PC:**
  - a figura foi mantida como subfiguras (a, b, c) com o conteúdo original;
  - ⚠️ se ele pediu fotos novas no celular, é preciso substituí-las.
- **Espaçamento antes da "Fonte" nas figuras:** ajustado (6 pt).

---

## Pendências para o Mateus

1. **Apêndice de artigo:** não existe artigo. É obrigatório na versão final.
   - Ao ser incluído, vira Apêndice A, e o código passa a ser o Apêndice B.
   - O modelo da SBC costuma ser aceito.
2. **Repositório:** torná-lo público (ou levá-lo para o GitLab da UFSC) e fazer o push dos scripts de validação citados.
3. **Gráfico do slide 17:** confirmar ou enviar.
4. **Título oficial:** o sistema de TCC lista títulos diferentes do PDF. Confirmar qual vale e alinhar os dois.
5. **Titulação da banca** na folha de aprovação: confirmar.
6. **Ficha catalográfica** (gerada pela BU) e **agradecimentos.** Os espaços estão comentados em `main.tex`.
7. **Revisar a reconstrução em LaTeX** contra o seu arquivo original, se ainda tiver o .tex ou o .docx.
8. Opcional: incluir o relatório exploratório `vision-service/reports/deepseek-real-images-2026-10-17.md`.
   - Teste com 5 imagens; acerto de cartas por imagem: 4/5, 9/9, 0/3, 2/4 e 0/2; 13 a 27 s por imagem.
   - As referências foram anotadas por IA, sem revisão humana. Por isso o relatório **não** entrou no texto.

## Referências novas (verificadas na web)

- BILLINGS, Darse; DAVIDSON, Aaron; SCHAEFFER, Jonathan; SZAFRON, Duane. The challenge of poker. **Artificial Intelligence**, v. 134, n. 1–2, p. 201–240, 2002. DOI: https://doi.org/10.1016/S0004-3702(01)00130-8.
- BOWLING, Michael; BURCH, Neil; JOHANSON, Michael; TAMMELIN, Oskari. Heads-up limit hold'em poker is solved. **Science**, v. 347, n. 6218, p. 145–149, 2015. DOI: https://doi.org/10.1126/science.1259433.
- BROWN, Noam; SANDHOLM, Tuomas. Safe and nested subgame solving for imperfect-information games. In: CONFERENCE ON NEURAL INFORMATION PROCESSING SYSTEMS, 31., 2017, Long Beach. **Advances in Neural Information Processing Systems 30**. Red Hook: Curran Associates, 2017. p. 689–699.
- BROWNE, Cameron B. et al. A survey of Monte Carlo tree search methods. **IEEE Transactions on Computational Intelligence and AI in Games**, v. 4, n. 1, p. 1–43, 2012. DOI: https://doi.org/10.1109/TCIAIG.2012.2186810.
- BURCH, Neil; JOHANSON, Michael; BOWLING, Michael. Solving imperfect information games using decomposition. In: AAAI CONFERENCE ON ARTIFICIAL INTELLIGENCE, 28., 2014, Québec. **Proceedings [...]**. Palo Alto: AAAI Press, 2014. p. 602–608. DOI: https://doi.org/10.1609/aaai.v28i1.8810.
- GILPIN, Andrew; SANDHOLM, Tuomas. Lossless abstraction of imperfect information games. **Journal of the ACM**, v. 54, n. 5, art. 25, 2007. DOI: https://doi.org/10.1145/1284320.1284324.
- LANCTOT, Marc; WAUGH, Kevin; ZINKEVICH, Martin; BOWLING, Michael. Monte Carlo sampling for regret minimization in extensive games. In: CONFERENCE ON NEURAL INFORMATION PROCESSING SYSTEMS, 23., 2009, Vancouver. **Advances in Neural Information Processing Systems 22**. Red Hook: Curran Associates, 2009. p. 1078–1086.
- MORAVČÍK, Matej et al. DeepStack: expert-level artificial intelligence in heads-up no-limit poker. **Science**, v. 356, n. 6337, p. 508–513, 2017. DOI: https://doi.org/10.1126/science.aam6960.
- NASH, John. Non-cooperative games. **Annals of Mathematics**, v. 54, n. 2, p. 286–295, 1951.
- ROBERT, Christian P.; CASELLA, George. **Monte Carlo statistical methods**. 2. ed. New York: Springer, 2004.
- ZINKEVICH, Martin; JOHANSON, Michael; BOWLING, Michael; PICCIONE, Carmelo. Regret minimization in games with incomplete information. In: CONFERENCE ON NEURAL INFORMATION PROCESSING SYSTEMS, 21., 2007, Vancouver. **Advances in Neural Information Processing Systems 20**. Red Hook: Curran Associates, 2007. p. 1729–1736.

Nada foi enviado, publicado, submetido ou enviado por push.
