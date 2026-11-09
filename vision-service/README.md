# Poker Vision Service

Serviço FastAPI responsável por receber imagens da mesa e retornar cartas identificadas com
coordenadas normalizadas. A API Java/Jason continua responsável somente pela decisão estratégica.

## Estado atual

O serviço pode usar DeepSeek para identificar cartas e ler a etapa, o pote e o valor para pagar.
Essa leitura é uma estimativa que o app pede para revisar. A decisão de jogo permanece nos agentes
Jason da API Java. `noop` segue disponível para desenvolvimento e ONNX continua suportado para um
modelo próprio futuro.

## Execução local

Requer Python 3.12 ou superior.

```sh
python -m venv .venv
source .venv/bin/activate
pip install -e '.[dev]'
cp .env.example .env
# preencha POKER_VISION_API_KEY no .env
uvicorn app.main:app --reload
```

A documentação interativa fica disponível em `http://localhost:8000/docs`.

## Teste da API

```sh
curl -X POST http://localhost:8000/v1/card-detections \
  -F 'image=@mesa.jpg;type=image/jpeg'
```

Exemplo de resposta:

```json
{
  "detection_id": "det_0d86869a110c41c58342235df73d6e04",
  "model_version": "deepseek-flash",
  "image": {
    "width": 1280,
    "height": 720,
    "format": "JPEG"
  },
  "detections": [],
  "table_context": {
    "street": "FLOP",
    "street_confidence": 0.8,
    "pot_size": 20,
    "pot_size_confidence": 0.7,
    "amount_to_call": 5,
    "amount_to_call_confidence": 0.8
  }
}
```

## Testes automatizados

Com as dependências de desenvolvimento instaladas, execute na pasta `vision-service`:

```sh
python -m pytest -q
ruff check app tests
```

A suíte padrão não faz chamadas externas. Inclui testes do contrato HTTP, do parser,
da requisição DeepSeek e do tratamento de autenticação rejeitada, limite de uso,
falha do provedor, timeout, conexão e respostas inválidas.

Para testar a integração real usando o `.env` desta pasta:

```sh
POKER_TEST_DEEPSEEK_LIVE=1 python -m pytest tests/test_deepseek_live.py -q -s --tb=short
```

Esse teste faz uma chamada paga ao provedor configurado, sem simular o cliente HTTP.
Envia uma imagem sintética pelo endpoint FastAPI e verifica ás de espadas, rei de copas,
preflop, pote 20 e valor para pagar 5. Usa `TestClient`, sem exigir servidor ou Docker
em execução. Não substitui testes do app no celular nem uma avaliação de fotos reais.
O teste é ignorado por padrão e não imprime a chave.

### Amostra exploratória com imagens públicas

`tests/fixtures/real_tables.json` registra URLs, autores, licenças e cartas conferidas
visualmente antes das chamadas. Baixe os originais para uma pasta local, preservando
os nomes de `file`, e execute:

```sh
python scripts/evaluate_deepseek_samples.py --images /caminho/das/imagens --output reports/amostra.json
```

Cada imagem gera uma chamada externa com o `.env` atual. Use `--only showdown turn night`
para selecionar casos. O relatório guarda as respostas, latência e comparação de cartas;
referências parciais não permitem classificar detecções extras como erros. O teste não
avalia IoU das caixas nem identifica qual jogador é o herói. As imagens não são
redistribuídas no repositório; os créditos e licenças estão no manifesto.

Use `--model` para testar outro identificador DeepSeek sem alterar o `.env`.
O suporte a imagens depende do modelo; nomes antigos podem ser aliases do mesmo Flash.

## Docker

```sh
docker build -t poker-vision-service .
docker run --rm -p 8000:8000 -v "$PWD/models:/app/models:ro" \
  -e POKER_VISION_DETECTOR_BACKEND=onnx poker-vision-service
```

Para executar o Compose, configure a chave DeepSeek em `vision-service/.env`; o Docker
carrega esse mesmo arquivo. Na raiz, execute `docker compose up --build -d --wait`
ou abra `iniciar.command` no macOS. Sem chave, os serviços continuam saudáveis, mas a rota de leitura responde HTTP 503; o
app preserva o modo manual. Defina `POKER_VISION_DETECTOR_BACKEND=noop` para desenvolver sem
chave, ou `onnx` com pesos em `vision-service/models/cards.onnx`.

## Avaliação

O script `scripts/evaluate_detector.py` compara previsões com rótulos YOLO em um conjunto de teste
reservado e registra precision, recall e F1 com limiar IoU 0,5. Ainda não há imagens anotadas do
ambiente de uso neste repositório, portanto não há resultado de avaliação reproduzível publicado.
Um modelo de referência público é descrito [neste repositório YOLOv8/ONNX](https://github.com/Hamza-Asif-ai/Playing-Card-Detection-YOLOv8), mas a disponibilidade e o desempenho do arquivo de pesos precisam ser verificados antes de usá-lo em produção. Continue oferecendo seleção e correção manual no app até a validação independente.

Cada detecção real deve retornar `rank`, `suit`, `confidence`, `box` e `role`. A caixa usa valores
entre zero e um para que o app possa desenhá-la em qualquer resolução. O campo `role` pode começar
como `UNKNOWN`; nesse caso, o usuário precisa atribuir a carta manualmente antes de enviar
o estado confirmado ao backend estratégico.
