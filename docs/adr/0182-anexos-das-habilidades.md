# 0182. Anexos das habilidades

- Status: aceito
- Data: 2026-12-17
- Relacionados: 0031 (habilidades), 0101 (habilidades por link do GitHub), 0108 (trazer agentes do Claude Code)

## Contexto

Uma skill do Claude Code costuma ser uma pasta: o SKILL.md e, junto, scripts e referências que os
passos citam (`scripts/checa.sh`, `referencia.md`). O broto guardava só o texto do SKILL.md, e o
agente que seguia "rode scripts/checa.sh" não achava o arquivo.

## Decisão

1. **Anexos de texto vêm junto.** Na importação por link do GitHub, na do Claude Code (link ou
   pasta) e no pacote `broto.time` (`habilidades[].anexos`), os arquivos da pasta da skill entram
   como anexos da habilidade. Só texto, com extensão conhecida (scripts, Markdown, JSON, YAML,
   SQL e afins), num caminho relativo sem `..` nem arquivo oculto; até 30 arquivos, 100 KB cada e
   400 KB somados. Binário, imagem e `.env` ficam de fora. A pasta de uma skill dentro de outra não
   entra na de fora.
2. **Tabela própria** (`habilidade_anexos`, apagada junto com a habilidade), em
   `@broto/db/anexosDaHabilidade`.
3. **Na hora de usar.** O `usar_habilidade` grava os anexos em `.habilidades/<nome>/` na pasta do
   agente (no servidor ou na máquina dele) e diz onde estão. Sem como gravar, o texto dos anexos vem
   na resposta, até 20 mil caracteres.
4. **Levar o time leva os anexos**, e importar de novo troca os anexos pelos da origem.

## Consequências

- Uma skill com scripts funciona aqui como no Claude Code, desde que os scripts sejam de texto.
- Os anexos rodam com o mesmo acesso a comandos que o agente já tem. Nada roda sozinho ao importar.
- O link do GitHub lê no máximo 150 anexos por vez, para não gastar a cota de consultas.
