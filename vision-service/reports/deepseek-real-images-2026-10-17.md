# Leitura exploratória de cartas com DeepSeek — 17/10/2026

Foram usadas cinco imagens públicas do Wikimedia Commons, sem recorte ou alteração,
enviadas como multipart ao endpoint FastAPI via TestClient e então à API real com o
modelo configurado `deepseek-flash`. As referências foram conferidas visualmente antes
das chamadas; são anotações preliminares do assistente, sem revisão humana independente.
Não houve teste de rede do celular, recomendação Jason ou avaliação IoU das caixas.

## Resultados mais recentes por imagem

| Caso | Cartas de referência reconhecidas | Tempo | Observação |
| --- | --- | --- | --- |
| Multiplayer (arranjo digitalizado) | 4/5 | 16,92 s | Rei de ouros identificado como rei de copas, com confiança 0,90. |
| Showdown (foto legível) | 9/9 | 20,65 s | Todas as cartas abertas corretas; river correto. |
| Carta sendo virada (ângulo baixo) | 0/3 | 17,03 s | Retornou J de espadas, 8 de paus e 9 de paus em vez de K de espadas, A de espadas e 5 de paus. |
| Holdem (preto e branco/desfoque) | 2/4 anotadas | 26,68 s | Acertou A e 4 de espadas; errou outras cartas. Uma carta da foto não recebeu referência confiável. |
| Poker Night (pouca luz/desfoque) | 0/2 anotadas | 13,76 s | Nenhuma carta identificada; referência incompleta. |

Em todos esses retornos HTTP 200, pote e valor para pagar ficaram `null`, corretamente:
não há valores monetários legíveis nas fotos. Esses acertos não demonstram capacidade
de somar fichas ou reconhecer valores em interfaces de poker.

## Falha de integração encontrada e corrigida

O primeiro lote teve 2 respostas HTTP 200 e 3 HTTP 502 por formato inválido. Uma repetição
diagnóstica do showdown mostrou nove cartas corretas e três cartas viradas para baixo
com `rank: null` e `suit: null`. Embora o prompt permita isso, o parser tentava converter
`null` em enum e descartava a leitura inteira. O parser agora ignora cartas sem valor
ou naipe identificado e mantém as cartas legíveis. Um teste de regressão cobre o caso.

Após a correção, as três imagens que falharam foram enviadas novamente e retornaram
HTTP 200. Os relatórios anteriores foram preservados. Uma das repetições diagnósticas
da foto de ângulo baixo já retornou cartas válidas para o parser, mas incorretas; a saída
varia entre chamadas, portanto as falhas iniciais não devem ser todas atribuídas com
certeza à mesma causa.

## Artefatos e reprodução

- `tests/fixtures/real_tables.json`: fontes, autores, licenças, downloads e referências.
- `scripts/evaluate_deepseek_samples.py`: execução reproduzível, sem baixar imagens.
- `deepseek-real-images-2026-10-17.json`: primeiro lote completo.
- `deepseek-real-images-diagnostics-2026-10-17.json`: duas chamadas diagnósticas;
  conteúdo final do provedor e contagem de tokens, sem cabeçalhos/chaves ou raciocínio.
- `deepseek-real-images-after-fix-2026-10-17.json`: três repetições após a correção.

Foram 10 chamadas reais no total (5 iniciais, 2 diagnósticas e 3 após a correção).
A suíte local terminou com 16 testes aprovados e 1 teste real ignorado por padrão;
Ruff passou. As imagens ficaram em `/private/tmp/tcc-poker-real-images` e não foram
redistribuídas no repositório. Os arquivos JSON preservam as respostas do serviço,
incluindo as caixas estimadas; essas caixas não receberam avaliação quantitativa.

## Interpretação

O fluxo de integração funciona após o ajuste, mas o reconhecimento não é confiável
em todos os enquadramentos, inclusive havendo erro com confiança alta. A confirmação
manual permanece necessária. Esta é uma amostra pequena, escolhida por conveniência,
com referências parciais; não permite publicar uma taxa geral de precisão do projeto.
O próximo conjunto deve usar fotos do celular do app, anotação humana revisada e
variação controlada de distância, iluminação, perspectiva e oclusão.
