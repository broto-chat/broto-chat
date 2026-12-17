# 0160. Ler código com pouco contexto: buscar, achar e ler em trechos

Data: 17/12/2026 · Estado: aceito (a primeira etapa; as outras seguem em ADRs próprios)

## Contexto

Cada passo de um agente reenvia o contexto inteiro, então o que uma ferramenta devolve pesa em todos os passos seguintes. No código, o agente tinha três jeitos de se achar: `listar_arquivos` (uma pasta por vez), `ler_arquivo` (o arquivo inteiro, cortado em 20 mil caracteres sem jeito de ler o resto) e `rodar_comando` com grep (saída cortada sem dica de como afinar). O Claude Code com máquina tem as ferramentas próprias de busca e leitura desligadas (ADR 0083), então dependia só disso.

Avaliamos montar um grafo ou um índice do projeto para o agente consultar. Os gerenciadores e agentes de código que estudamos (`docs/pesquisa/ler-codigo-com-pouco-contexto.md`) não fazem isso: buscam no conteúdo e leem por trecho, com limite e aviso de corte. Um índice custa para montar, envelhece a cada edição do agente e não ajuda quem não mexe em código.

## Decisão

- **`buscar_no_codigo`**: procura um texto (ou expressão regular) nos arquivos, como o grep, e devolve o arquivo uma vez e cada achado como `linha: texto`, com até 5 linhas de contexto. Até 100 achados por padrão (no máximo 200), linha comprida mostrada só em volta do achado. Filtra pelo nome (`*.ts`, `src/**/*.tsx`).
- **`achar_arquivos`**: acha arquivos pelo nome em todas as subpastas, com `*`, `**`, `{a,b}` e `[...]`. Até 200 caminhos.
- **`ler_arquivo` em trechos**: `de_linha` e `linhas` (até 2.000). O arquivo que cabe no limite volta como antes; um trecho diz quais linhas são, de quantas, e a linha para continuar. O corte é sempre numa linha inteira.
- **O que a busca não olha**: ocultos, `node_modules`, `dist`, `coverage`, `target`, `venv`, `__pycache__`, binários, arquivos acima de 1 MB e nomes com cara de chave ou senha (`.env`, `.pem`, `id_rsa`, `credentials`, `segredos`). Não segue links, então a pasta compartilhada só entra quando é a pasta pedida. Para no fim de 20 mil arquivos ou 10 s e diz isso.
- **Padrão do modelo nunca trava o processo**: a expressão regular roda num worker à parte, parado depois de 2 s por arquivo (o motor de regex do Bun leva tempo sem fim em padrões como `a*a*a*a*c` e, nos exponenciais, desiste em silêncio dizendo que não achou). O glob não vira expressão regular: casa por segmento, em tempo proporcional ao padrão vezes o caminho, com até 64 alternativas de `{a,b}`.
- **Todo corte diz como seguir**: afinar com pasta, nome ou padrão; a linha seguinte para ler.
- **Um código só** (`@broto/tipos/codigo`), usado pela máquina e pela pasta no servidor. A máquina ganha as ordens `buscar` e `achar` e passa a recusar ordem de arquivo desconhecida. Uma máquina com programa antigo responde com erro, e o agente ouve para usar grep até ela se atualizar ao religar.

## Consequências

- Achar um ponto no código custa uma busca de poucas linhas, não a leitura de arquivos inteiros.
- O agente lê o resto de um arquivo grande pela ferramenta, sem cair no terminal.
- A busca é em JavaScript, sem depender de ripgrep instalado na máquina; é mais lenta num repositório enorme, e o limite de arquivos e tempo segura o pior caso.
- Próximos passos, cada um com o seu ADR: editar por trecho (hoje `escrever_arquivo` reescreve o arquivo todo), teto de contexto para o Claude Code local, ferramentas nativas sob demanda com um núcleo fixo, uma checagem no CI que impede o contexto fixo de crescer, e o agente salvar como resolveu algo trabalhoso.
