# App de celular

O app nativo do broto fica em `apps/mobile` (Expo e expo-router). A decisão está no ADR 0112.

## Rodar

```bash
bun install
cd apps/mobile
bunx expo start          # abre no Expo Go ou num build de desenvolvimento
bunx expo start --web    # a mesma interface no navegador, para olhar rápido
```

Para entrar: no computador, Ajustes › Sua conta › Parear celular mostra um QR. No app, leia o QR com a câmera ou cole o link. O servidor precisa estar num endereço que o celular alcance (https, ou http na rede de casa).

## Design

As telas usam só o kit de `src/ui` (ADR 0114 e 0115): `Texto` com a escala do sistema, o ritmo de `ritmo.ts`, `TituloGrande` e `BarraDoTitulo`, `LinhaDeConversa`, `RostoComSelo`, `BotaoRedondo`, `Vidro`, `Pressionavel`, `Secao` e `LinhaAgrupada`, `Botao`, `Vazio` e `EsqueletoDeLista`. Número de tamanho ou espaço solto numa tela é sinal de que falta uma peça no kit.

## Testes

`bun test apps/mobile` roda as partes puras (link do QR, avisos no estado). `bun run typecheck` inclui o app.

## O que já tem

- Entrar pelo QR, com a sessão no cofre do aparelho.
- Conversas, com não lidas e o que chegou por último.
- O chat com cada agente ou canal, ao vivo.
- Caixa: o que pede você, com Recusar e Aprovar na lista (segurar para o que não volta atrás), e as novidades.
- Avisos no celular: pedidos de ok, menções, falhas e entregas, com toque que abre a conversa ou a Caixa.
- Agentes: o time com o estado de cada um, o perfil com os trabalhos recentes, conversar e ver a tela do computador.
- Tarefas: o quadro em lista (para revisar, fazendo, a fazer, feitas), com plano, provas e comentários; aprovar a revisão e pedir para o agente começar.
- Ajustes: quem entrou, o time e sair deste celular.
- O Broto de cada agente igual ao do desktop: cor, expressão, chapéu, reações aos avisos e à digitação, gestos de quando está à toa, toque e carinho.

## Broto

O desenho é o mesmo motor do repositório do mascote, copiado em `packages/mascote` (ADR 0116). Mudou o mascote, traga a cópia e confira:

```bash
bun scripts/traz-mascote.ts ../broto-chat-mascot
bun scripts/confere-mascote.ts ../broto-chat-mascot --sem-build
```

`ui/Broto.tsx` desenha os quadros com react-native-svg; `BrotoDoAgente` leva a aparência do agente. As reações saem de `lib/brotoVivo.ts`, com o mesmo comportamento da web (`@broto/mascote/comportamento`).

## Avisos

O aviso precisa do projeto do EAS: rode `bunx eas init` dentro de `apps/mobile` uma vez (cria o projeto e grava o `projectId`). Sem ele, o app funciona sem aviso.

## Lojas

Publicar pede a conta de desenvolvedor da Apple (App Store) e a do Google Play. Os identificadores são `chat.broto.app` nos dois.
