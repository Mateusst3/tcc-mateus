# Poker Assist

App Expo Go para fotografar uma mesa de poker, conferir a leitura do DeepSeek e receber
uma recomendação dos agentes JaCaMo/Jason.

## Executar

Com as APIs ligadas no Docker Desktop, configure `.env` a partir de `.env.example`.
No celular, use o IP do computador na mesma rede Wi-Fi:

```dotenv
EXPO_PUBLIC_VISION_API_URL=http://IP-DO-COMPUTADOR:8000
EXPO_PUBLIC_POKER_API_URL=http://IP-DO-COMPUTADOR:8080
```

```sh
npm install
npx expo start --go
```

Abra o QR Code no Expo Go. No iPhone, use a mesma conta Expo pessoal no CLI e no Expo Go.
Não é necessário compilar ou assinar uma build nativa. Reinicie o Expo após mudar o `.env`.

## Fluxo

1. **Tirar foto** abre a câmera do sistema. **Galeria** permite escolher uma foto já existente.
2. A foto é convertida para JPEG, limitada a 1280 px no maior lado e enviada automaticamente.
3. A leitura preenche as cartas da mão e da mesa e mostra pote/valor para pagar quando visíveis.
4. Confira o resumo e toque em **Confirmar e ver recomendação**.

**Ajustar leitura** concentra os controles opcionais de rodada, valores e adversários.
Toque em uma carta para substituí-la ou removê-la. Quando o modelo não identifica o herói,
a seleção das duas cartas continua necessária: o app não atribui cartas UNKNOWN à mão.
Uma nova foto pode completar as cartas que faltam na mão atual; a opção de substituir a
mesa reinicia a leitura. Não há captura contínua nem preview de câmera embutido; o
DeepSeek recebe a foto inteira, sem regiões marcadas pelo usuário.

Adversários não são presumidos: sem esse campo, a API não calcula equity. Pote e valor
para pagar são opcionais, mas precisam ser informados juntos, inclusive quando pagar é zero.
O histórico opcional pode ser ajustado na interface e enviado ao backend.

A recomendação exige duas cartas da mão, rodada coerente, cartas da mesa completas e sem
repetições. DeepSeek pode errar; a confirmação do usuário permanece antes da API Java.
Falhas de rede preservam a foto para reenvio ou correção manual. Permissão negada permite
recorrer à galeria e, quando necessário, abrir os ajustes do celular.

O upload nativo usa `File` do `expo-file-system`. No SDK 57, o `fetch` global é o do
Expo e não aceita o antigo objeto `{ uri, name, type }` como parte multipart. A web
continua enviando um `Blob`; o próprio fetch define o boundary do formulário.

## Validação

```sh
npm run typecheck
npm test
```

Os testes de revisão usam o suporte nativo a TypeScript do Node.js (22.18+ ou Node 24+).
Cobrem agrupamento automático, identidade ambígua do herói, cartas ausentes/repetidas,
contradição de rodada, limpeza entre mãos, valores e adversários opcionais. Os testes
de upload reproduzem o erro anterior e exercitam o encoder multipart instalado no
SDK em cenários iOS, Android e web, sem chamadas externas.
Teste câmera e permissões no aparelho físico usando Expo Go; o simulador iOS não possui câmera.
