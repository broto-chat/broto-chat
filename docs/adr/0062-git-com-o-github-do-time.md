# 0062. git e gh nos comandos do agente usam o GitHub ligado ao time

- Status: aceito
- Data: 2026-12-14
- Relacionados: 0054 (ferramentas do GitHub pelo app), 0061 (apps oficiais)

## Contexto

Com o GitHub ligado, o agente lia o código e abria PR pelo conector. Mas, para clonar, testar e
mandar commits pela máquina, ele precisava de uma chave do GitHub no cofre. O login do conector
ficava só no conector. Um agente de desenvolvimento parou uma tarefa esperando essa chave, e a
pessoa não entendeu por que "o GitHub dele" não servia.

## Decisão

1. **O agente pode usar a credencial** quando escreve (acesso "escrever") numa conexão oficial do
   GitHub. Conexão oficial é a do catálogo, no endereço do fornecedor, ou o app do broto (ADR 0061).
   A credencial é a da conexão:
   - pelo app do broto, o token de instalação;
   - por token, o token guardado, sem o "Bearer";
   - por OAuth, o token de acesso.
   - Basic (e-mail e token, da Atlassian) não serve ao git e fica de fora.
2. **Só quando o comando chama `git` ou `gh`,** o `rodar_comando` acrescenta ao ambiente:
   - um helper de credencial só para `https://github.com`, que lê o token de uma variável. O token não
     vai em argumento nem em arquivo;
   - a troca de `git@github.com:` por https;
   - `GIT_TERMINAL_PROMPT=0`;
   - `GH_TOKEN` e `GITHUB_TOKEN` para o `gh`, a menos que o agente tenha trazido os seus do cofre.
3. **O token nunca aparece:** a saída e o rastro trocam o valor por ••••, e o rastro registra "GitHub do
   time" entre os segredos usados.
4. A descrição do `rodar_comando` diz que git e gh já entram, sem chave no cofre.
5. **O time inteiro sabe disso** (adendo da 0.2.4): com o GitHub oficial ligado, as instruções de todo
   agente dizem que git e gh valem no terminal, inclusive em repositório privado. Antes, a Seiva, que
   não roda comandos e não vê a descrição do `rodar_comando`, mandava a pessoa pôr uma chave no cofre.
6. **O instalador põe o `git` na VPS,** na instalação e no `--atualizar`, se ainda não houver.

## Consequências

- Rodar comandos continua pedindo o acesso "comandos". Quem tem esse acesso e escreve no GitHub
  clona, faz commit, push e abre PR com o mesmo login do conector.
- Um agente com comandos consegue ler o token de dentro do comando, como já consegue ler uma chave do
  cofre que recebe. Por isso o token só vai a quem pode escrever no GitHub.
