# 0194. Liberação aos poucos das versões do app de computador

Data: 18/12/2026 · Estado: aceito

## Contexto

O app de computador procura versão nova na release mais recente do GitHub. Ele avisa, mostra a pílula de atualização e, de madrugada, instala sozinho (com a volta automática se a nova não abrir). Toda instalação pega a versão nova na mesma noite. Um defeito que só aparece fora do nosso teste chega a todo mundo de uma vez, e não há como segurar uma versão já publicada sem apagar a release.

## Decisão

- Cada instalação sorteia uma vez um número inteiro de 0 a 99 e guarda num arquivo próprio na pasta do app (`sorteio-de-atualizacao.json`), fora do `app.json`. O número não vai para a página do broto nem sai da máquina. Arquivo ausente ou com número inválido: sorteia de novo.
- A release traz `liberacao.json` com `{ "percentual": N }`, de 0 a 100. É um arquivo da própria release porque o workflow já publica arquivos ali, e trocar um arquivo (`gh release upload --clobber`) não mexe nas notas nem nos pacotes. Ele fica fora de `arquivos/` no workflow, e assim fora do `SHA256SUMS` assinado e da proveniência, que não mudam depois da publicação.
- A busca automática só traz a versão (aviso, pílula e instalação da madrugada) se `número < percentual`. Buscar à mão, **Atualizar agora** e **Tentar de novo** ignoram o percentual: quem pede a versão recebe.
- Release sem `liberacao.json` vale 100: são as de antes desta decisão, que já saíram para todos.
- Arquivo que não baixa, que não é JSON, ou com percentual fora de 0 a 100 também vale 100. É o comportamento seguro: o percentual serve só para ir devagar, e a versão em si já passou pelo SHA-256, pela assinatura e pela volta automática. Se um arquivo quebrado segurasse a versão, um erro de digitação deixaria todo mundo parado numa versão velha, talvez com a falha que a nova corrige, e ninguém perceberia porque nada avisa. Liberar mantém o app no mesmo caminho de antes desta decisão. Para segurar de propósito, o arquivo tem de dizer `0`.
- O workflow `lançamento` publica `liberacao.json` com 100, ou com a variável `LIBERACAO_INICIAL` do repositório. Valor que não é inteiro de 0 a 100 para o lançamento. Pré-lançamentos e rascunhos continuam de fora: o app só lê a release marcada como mais recente.
- A regra (ler o percentual, validar e sortear o número, decidir) fica em `packages/tipos/src/liberacao.ts`, com testes.

## Consequências

- Segurar uma versão é trocar o arquivo por `{ "percentual": 0 }`; subir é trocar por um número maior. O app lê de novo a cada 6 horas. O passo a passo está em `docs/verificar-lancamento.md`.
- Uma versão segurada não aparece para quem não buscou à mão: essa pessoa não vê a pílula até chegar a vez dela. Quem já tinha visto a versão continua vendo.
- Errar o arquivo libera para todos. Quem segura uma versão confere o arquivo publicado (o passo a passo mostra como).
- O número não identifica ninguém e não vai para o servidor: não dá para saber de fora em que faixa está cada instalação.
