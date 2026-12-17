# 0170. Temporários dos testes: uma pasta por rodada, apagada no fim

- Status: aceito
- Data: 2026-12-17
- Relacionados: 0087 (contrato do projeto), 0159 (forma do código para agentes)

## Contexto

Cada `bun test` deixava perto de cem pastas no temporário do sistema (`os.tmpdir()`): uns 130
arquivos de teste criavam a pasta com `mkdtempSync`, e parte deles não apagava, ou apagava só a
primeira de várias. O explorador e a pilotagem apagavam o perfil do Chrome logo depois do `kill`,
com o Chrome ainda escrevendo, e o perfil voltava. Com várias sessões rodando a suíte o dia todo, o
temporário chegou a 4,9 GB e os portões caíram com o disco cheio.

## Decisão

1. **Uma pasta por rodada.** O `bunfig.toml` da raiz carrega `scripts/preload-testes.ts` antes dos
   testes. Ele cria `broto-testes-<pid>-*` no temporário, aponta `TMPDIR`, `TMP` e `TEMP` do
   processo para ela e a apaga no `afterAll` global. Tudo que o teste ou o código de produto cria com
   `tmpdir()` dentro do processo, e os filhos que herdam o ambiente, cai ali. Uma rodada morta no
   meio (processo que não existe mais) é apagada pela rodada seguinte; a de outra sessão viva fica.
2. **Um jeito de criar pasta em teste:** `pastaTemporaria('prefixo-')`, de `@broto/tipos/temporaria`
   (nos scripts e no CLI, pelo caminho relativo do mesmo arquivo). Os 133 arquivos de teste que usavam
   `mkdtempSync` passaram a usá-la.
3. **Regra `temporaria-de-teste`** no `broto.json`: `mkdtemp(` em `*.test.ts` e `*.test.tsx` falha,
   com exemplos. Entrou sem casos na catraca.
4. **O Chrome do explorador e da pilotagem** é encerrado e esperado antes de o perfil ser apagado, e
   o perfil some também quando o Chrome não chega a abrir. `fecha()` passou a ser assíncrono.
5. **Teste não lê o disco da máquina.** A trava de disco do servidor (ADR 0148) só mede o espaço pela
   dependência `disco` de `criaApp`, e só o `main.ts` passa a leitura de verdade. Sem ela, nada trava
   por disco. Antes, com menos de 2 GB livres no Mac, uns 200 testes do servidor recebiam 507. O teste
   da trava injeta disco cheio e disco livre, e confere que sem a leitura o servidor não trava.

## Consequências

- Rodar um arquivo de teste de dentro de um pacote (`cd apps/server && bun test`) não lê o
  `bunfig.toml` da raiz e não tem a pasta da rodada. Os portões e o CI rodam da raiz.
- `Bun.spawn` sem `env` não vê o `TMPDIR` trocado em tempo de execução; quem precisa que o filho use a
  pasta da rodada passa o ambiente explicitamente.
- O disco ocupado durante uma rodada continua o mesmo; o que deixou de existir é o acúmulo entre
  rodadas.
