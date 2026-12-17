# 0180. Ambiente do projeto no contrato

- Status: aceito
- Data: 2026-12-17
- Relacionados: 0087 (contrato do projeto), 0135 (instalar sem pedir), 0136 (ferramenta do time instalada uma vez)

## Contexto

Um projeto que exige Node 22 rodava os portões numa VPS com Node 20: o typecheck e os testes
falhavam de um jeito que não dizia a causa. Ferramentas como `jq` eram instaladas à mão em cada
máquina. O projeto não tinha onde dizer de que ambiente precisa, e cada máquina ficava como estava.

## Decisão

1. **Seção `ambiente` no `broto.json`:** `node` (uma versão como `22`, `22.11` ou `22.11.0`) e
   `preparar`, uma lista de até 20 passos com `nome`, `confere` (dá 0 quando já está pronto) e
   `instala`. Os passos têm a mesma confiança dos portões: são comandos do próprio repositório.
2. **O broto prepara antes dos portões.** Se o `node` do PATH não é da versão pedida, usa a do cache
   (`$BROTO_CACHE`, senão `~/.cache/broto/node`) ou baixa a mais nova que casa do nodejs.org, confere
   o sha256 com o `SHASUMS256.txt` publicado e abre no cache. Cada passo roda o `instala` só se o
   `confere` falha, e confere de novo depois.
3. **Os portões rodam com o PATH do ambiente.** Ambiente que não se prepara vira o portão `ambiente`
   falhando, com o motivo, e os outros portões não rodam.
4. **O agente lê como usar.** A verificação diz a linha `export PATH=...` para os comandos dele no
   repositório.

## Consequências

- O mesmo projeto roda os portões com o mesmo Node em qualquer VPS ou máquina, sem ninguém instalar.
- O primeiro preparo baixa uns 30 MB de Node; os seguintes usam o cache.
- Só Linux e macOS (x64 e arm64). No Windows o portão `ambiente` falha dizendo isso.
