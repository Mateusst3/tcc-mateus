# Contexto do TCC (tcc-mateus)

## Visao geral
Projeto de TCC para um sistema de apoio a decisoes em poker usando:
1. App no Meta Quest 3 para visualizar a mesa em tempo real, reconhecer cartas e enviar estado do jogo.
2. API Spring Boot que recebe o estado do jogo e aciona agentes JaCaMo/Jason.
3. Agentes retornam a acao recomendada ao usuario.

## Estrutura do repositorio
- `poker-ai`: API Spring Boot + JaCaMo/Jason (nucleo atual do backend).
- `api-tcc`: pasta vazia no momento (reservada para API/experimentos futuros).
- `README.md`: placeholder.

## Como rodar a API (Spring + JaCaMo)
1. `cd poker-ai`
2. `GRADLE_USER_HOME=/tmp/gradle ./gradlew bootRun`
3. Servidor sobe em `http://localhost:8080`

## Endpoint de teste (jogada simples)
- `POST /api/play`
- Exemplo de body:
```json
{
  "hand": [
    { "rank": "ACE", "suit": "SPADES" },
    { "rank": "KING", "suit": "HEARTS" }
  ],
  "community": []
}
```
- Resposta esperada:
```json
{
  "action": "raise",
  "reason": "ace_king"
}
```

## Estado atual (2026-03-23)
- API Spring Boot inicia corretamente.
- JaCaMo/Jason inicia sem GUI (modo headless).
- Agente `advisorAgent` sobe com log: `Poker advisor online`.
- RTS e CArtAgO expostos localmente.

## Evolucao recente (2026-03-23)
- Corrigido conflito de logging SLF4J no Gradle (exclusao de `slf4j-nop`).
- Configurado logging headless para JaCaMo/Jason com `logging.properties`.
- Ajustado carregamento do arquivo `.jcm` via caminho absoluto.
- Corrigida sintaxe do arquivo `poker-ai-tcc.jcm`.
- API passou a iniciar com Tomcat na porta 8080 e agentes ativos.
- Criado endpoint `POST /api/play` com JSON de cartas usando enums.

## Arquivos-chave
- `poker-ai/src/main/java/com/poker/tcc/TccMateusApplication.java`
- `poker-ai/src/main/java/com/poker/tcc/mas/JacamoService.java`
- `poker-ai/src/main/resources/poker-ai-tcc.jcm`
- `poker-ai/src/main/resources/agt/advisorAgent.asl`
- `poker-ai/logging.properties`

## Proximos passos sugeridos
- Definir contrato HTTP para envio das cartas do Meta Quest (DTOs e endpoints).
- Integrar pipeline de reconhecimento de cartas com a API.
- Evoluir os agentes Jason para cobrir cenarios reais de jogo.
