# Poker Assist

Projeto de apoio a decisões de poker com app Expo, API Spring Boot/JaCaMo e serviço FastAPI para leitura de cartas.

## Iniciar os serviços

No macOS, dê dois cliques em `iniciar.command` na raiz do projeto. Ele abre o Docker
Desktop se necessário, compila as imagens e inicia os dois serviços. A primeira
execução demora mais por baixar as dependências.

Depois, na aba **Containers** do Docker Desktop, o grupo **poker-assist** aparece com
`poker-ai` e `vision-service`. O botão **Start (▶)** do grupo inicia tudo; **Stop (■)**
para tudo. Os sete agentes JaCaMo/Jason iniciam automaticamente dentro de `poker-ai`:
Proxy, Controller, Observer, History, Analyzer, Decision e Executor.

Para iniciar pelo terminal, na raiz do projeto:

```sh
docker compose up --build -d --wait
docker compose ps
python3 poker-ai/scripts/verify-stack.py
```

A API Spring fica em `http://localhost:8080` e o serviço de visão em `http://localhost:8000`.
Verifique `http://localhost:8080/health` e `http://localhost:8000/health`; a documentação
da visão fica em `http://localhost:8000/docs`. `docker compose stop` preserva o grupo
para reiniciar pelo Desktop. `docker compose down` remove os containers e o grupo.
O Compose também pode ser executado dentro de `poker-ai`, usando o mesmo projeto.

O serviço de visão usa DeepSeek Flash para ler cartas, etapa, pote e valor para pagar.
O Docker carrega diretamente **`vision-service/.env`**, o mesmo arquivo usado nos testes
locais. Se ele ainda não existir, copie `vision-service/.env.example` para esse caminho e
preencha `POKER_VISION_API_KEY`. Não é necessário copiar a chave para `poker-ai/.env`.
Após alterar o `.env`, execute `docker compose up -d` para recriar o serviço com os novos
valores; apenas clicar Start no Desktop preserva as configurações anteriores.
Sem chave, os serviços iniciam e a leitura informa que a entrada manual está disponível.
Para desenvolvimento, use `POKER_VISION_DETECTOR_BACKEND=noop`; ONNX continua opcional.

## Verificar as decisões dos agentes

Com a API Java em execução:

```sh
python3 poker-ai/scripts/verify-decisions.py
```

O teste cobre QQ em AA2 rainbow (flop, turn e river), preços desfavoráveis, check sem
valor a pagar e preservação do fallback sem métricas e do raise preflop premium.
Quando equity e pot odds estão disponíveis, o Decision reavalia tanto calls quanto
folds heurísticos, mantendo a margem de cinco pontos percentuais. Sem valor a pagar,
um call/fold vira check. Regras-base de raise continuam preservadas; isto é uma
heurística de protótipo, não um solucionador de estratégia ótima ou de apostas futuras.

## Configurar o app

Copie `poker-indentifier-ai/.env.example` para `poker-indentifier-ai/.env` e ajuste os endereços:

| Dispositivo que executa o app | Endereço da API | Endereço da visão |
| --- | --- | --- |
| iOS Simulator | `http://localhost:8080` | `http://localhost:8000` |
| Android Emulator | `http://10.0.2.2:8080` | `http://10.0.2.2:8000` |
| Celular físico | `http://IP-DA-MAQUINA:8080` | `http://IP-DA-MAQUINA:8000` |

No celular, máquina e telefone precisam estar na mesma rede Wi-Fi e o firewall deve permitir as portas 8080 e 8000. Depois:

```sh
cd poker-indentifier-ai
npm install
npx expo start
```

O app abre a câmera do sistema ou a galeria e envia a foto ao serviço de visão. A leitura
preenche automaticamente as cartas da mão e da mesa. Confira o resumo e toque em
**Confirmar e ver recomendação** para consultar os agentes. Correções de cartas, rodada,
valores, adversários e histórico opcional ficam em **Ajustar leitura**. Cartas sem posição
definida exigem identificação manual.
Adversários são opcionais e, quando não informados, a equity fica indisponível.
O DeepSeek lê a imagem; a decisão continua nos agentes Jason.

## Detector ONNX

O backend aceita exportações YOLOv8 ONNX com entrada RGB 640×640 e saída `(1, 56, N)`, com as 52 classes na ordem naipe (C, D, H, S) e rank (A, 2…10, J, Q, K). As métricas publicadas pelo autor de um modelo de referência não foram reproduzidas neste projeto e não medem o desempenho em mesas capturadas pelo app.

Para medir uma versão usando dados de teste não usados no ajuste, prepare imagens e arquivos YOLO `.txt` com os mesmos nomes-base em pastas separadas e execute:

```sh
cd vision-service
python scripts/evaluate_detector.py --model models/cards.onnx --images data/test/images --labels data/test/labels
```

O relatório imprime precision, recall e F1 de detecção por classe em IoU 0,5. Ainda é necessário montar e anotar esse conjunto independente com iluminação, perspectiva, oclusão e fundos representativos das mesas do app.
