# Quest Client (Unity)

Base inicial do client para Meta Quest 3s. Inclui scripts C# para chamar a API e receber a recomendacao do agente.

## Requisitos
- Unity `2022.3 LTS` (assumido)
- Meta XR SDK (Unity Package Manager)
- Meta Quest 3s

## Setup rapido
1. Crie um projeto Unity vazio em `quest-client/`.
2. Importe o Meta XR SDK e habilite Passthrough/MR.
3. Garanta que os scripts em `Assets/Scripts/` estao dentro do projeto.
4. Crie um `QuestClientConfig` via `Create > TccMateus > Quest Client Config`.
5. Ajuste a `apiBaseUrl` para `http://192.168.100.57:8080`.
6. Em uma Scene:
   - Crie um GameObject `ApiClient` e adicione `PokerApiClientBehaviour`, atribua o `QuestClientConfig`.
   - Crie um GameObject `SampleSender` e adicione `SamplePlaySender`, apontando para o `ApiClient`.
7. Rode no Editor para validar o `POST /api/play`.

## Observacoes
- O `SamplePlaySender` envia uma mao fixa (A♠ K♥) ao iniciar.
- Ajuste o envio conforme o pipeline de reconhecimento de cartas for integrado.

## Pastas
- `Assets/Scripts`: scripts do client.
- `Docs`: notas e futuros guias.
