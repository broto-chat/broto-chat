# 0178. Atualização numa pílula no pé da barra lateral

Data: 17/12/2026 · Estado: aceito (muda a tela da ADR 0058)

## Contexto

A versão nova do app ou do servidor aparecia numa faixa no alto da tela, por cima do trabalho, e o app de computador baixava a versão inteira sem dizer quanto faltava.

## Decisão

- **Encaixe `rodapeDaLista`** nas funções (ao lado de `faixas` e `fundo`): o que vai no pé da barra lateral, embaixo da lista.
- **A faixa vira uma pílula** nesse encaixe: "Versão X do app" com Atualizar, "Ver como" para o servidor sem botão, um X para depois (lembrado por versão, como antes) e "Tentar de novo" com o erro.
- **Progresso do download:** o app de computador baixa a versão nova em pedaços e põe `atualizacao.baixando` (versão, feitos, total) no estado, avisando a tela a cada ponto percentual. A pílula mostra "Baixando a X", a porcentagem que rola dígito a dígito e uma barra fina no pé.
- O texto troca subindo 4 px com um leve desfoque; tudo com os tokens de movimento (ADR 0171).

## Consequências

- A área de trabalho não perde mais altura com a faixa.
- Na barra recolhida (compacta) a pílula não aparece; a seção Versão em Ajustes continua com tudo.
