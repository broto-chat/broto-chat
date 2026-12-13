# 0045. Notch: de onde vêm os dados, decisão presa à versão do pedido, travas e bandeja

- Status: proposto
- Data: 2026-12-12
- Tarefa: #633 (decisões da seção 7 do estudo #595). Complementa o ADR 0039 e antecede o 0049.

## Contexto

O ADR 0039 definiu o ajudante Swift e a ponte de uma linha de JSON por mensagem, com `v: 1`. Faltava
registrar quatro decisões que o código e as issues da Fase 4 já assumem: quem alimenta o notch, o que
acontece quando a pessoa decide num pedido que mudou, o que impede um clique acidental e o que Windows e
Linux usam no lugar do notch.

## Decisão

### 1. A fonte dos dados é o processo principal do Electron (#628, #630)

- O processo principal assina `GET /api/w/:ws/eventos` com **a sessão que o app já tem**, faz a foto
  inicial (`/aprovacoes`, `/execucoes`) e traduz tudo em mensagens da ponte (`estado`, `pedidos`,
  `execucoes`, `reacao`). O ajudante **não fala com o servidor, não guarda sessão nem token**, como no 0039.
- A assinatura retoma de onde parou: o servidor manda `id` em cada evento e aceita `Last-Event-ID` (#628).
  Se o servidor não consegue retomar, avisa com `event: recarregar` e o processo principal refaz a foto.
- Atualizações chegam ao ajudante juntadas, no máximo uma a cada 250 ms, e `execucoes` leva só os três
  agentes mais recentes.
- **Nada de canal novo no preload:** o notch não é uma tela do app e não pede nada ao renderizador.
- O que cada pessoa vê no notch segue a mesma regra de visibilidade do SSE do app (#593): quem não pode
  ler a conversa não recebe o pedido.

### 2. A decisão vai presa à versão do pedido, dentro do v1 (#557, PR #261)

Cada pedido leva `id` e `versao` (um resumo do que será executado). Permitir e Recusar devolvem os dois.
Se o pedido mudou depois que o notch o desenhou, o servidor responde 409, o Electron recarrega a foto e
o notch mostra o pedido novo. A versão do pedido já entrou **no `v: 1`** pelo PR #261, porque ajudante e
app saem no mesmo pacote: **não existe ponte v2**. Mudança que quebre o formato de uma mensagem existente
é que pede `v: 2`, com ADR próprio.

### 3. Travas contra clique acidental e tela bloqueada (#631)

- Pedido de risco alto não se aprova no notch: o botão vira "abrir o app" (já no 0039).
- Com a tela bloqueada ou o Mac em proteção de tela, o notch não aceita Permitir.
- Depois que o notch abre sob o mouse, os botões só respondem após um instante curto, para que passar o
  mouse pelo caminho não aprove nada. A recusa não tem espera.
- Toda decisão feita no notch registra `onde: 'notch'` no rastro (#627), igual às de outras telas.

### 4. Windows e Linux: bandeja, não notch (#632)

O notch é só do Mac. Em Windows e Linux, o mesmo estado (quantos pedem você, algum trabalhando) aparece
no ícone da bandeja do sistema, com o menu "Abrir o broto". Decisão e botões de aprovar ficam no app.

### 5. O que fica fora

- **Celular:** fora até decisão do Enrick. Nada aqui assume tela de celular.
- **Aprovar pedido de risco alto no notch:** continua fora.

## Consequências

- Há um só dono da sessão (o Electron) e um só caminho de dados para o notch, fácil de auditar.
- O servidor precisa guardar o `id` de evento e a janela de retomada (custo pequeno de memória).
- A conferência de versão evita aprovar algo diferente do que se leu, ao custo de um 409 raro que a
  tela resolve sozinha.

## Alternativas descartadas

- **Ajudante falando direto com o servidor:** duplica a sessão e abre outra superfície de ataque.
- **Ponte v2 só para a versão do pedido:** não precisa; o campo entrou no v1 e os dois lados saem juntos.
- **Canal novo no preload para alimentar o notch:** amplia a superfície do renderizador sem necessidade.
