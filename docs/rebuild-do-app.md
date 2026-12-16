# Rebuild do app no computador

Passo a passo (automatizado em `scripts/rebuild-mac.sh`) para trocar o app instalado por um commit novo da `main` sem deixar o servidor fora do ar.

## Antes da troca

1. Confira o CI da `main` no commit que vai subir (ci e CodeQL verdes).
2. Faça a cópia do banco e rode `integrity_check` nela.
3. Guarde o app atual como rollback (`backup-app-pre-<commit>`).

## Troca

1. Peça para o app antigo fechar.
2. Se ele não fechar em alguns segundos (o pedido de fechar via `osascript` dá timeout), encerre o processo antigo com `pkill -9` antes de abrir o novo. O `scripts/rebuild-mac.sh` faz isso sozinho, guarda o banco e o app anterior, e sai com erro se o servidor não responder, ou não for o commit esperado, depois da troca. Com o app antigo vivo, o servidor novo não sobe. Se o script morrer por `kill -9`, a trava `rebuild.lock` fica na pasta de trabalho (`BROTO_REBUILD_DIR`, padrão `~/broto-rebuild`) e se remove à mão com `rmdir`. O backup do banco guarda segredos cifrados, por isso a pasta é só do dono (`chmod 700`).
3. Instale o app novo e abra.

## Depois da troca

1. `/api/health` responde 200, com o commit esperado em `build.commit` e o campo `publico`.
2. `/api/mcp/ponte` responde diferente de 404 (401 ou 405 estão certos).
3. Servidor e notch estão rodando.
4. Anote se o macOS pediu liberação do Chaveiro. O esperado é não pedir nada novo. Olhe a tela durante a subida e escreva "sim" ou "não" na tabela; sem observação direta, escreva "não observado".
5. Se o servidor não subiu, volte o app guardado como rollback e abra de novo.

## Registro de ocorrências

Quando o app antigo não fechar, anote aqui o comando usado para encerrar o processo e a saída dele.

| Data | Commit | Comando e saída | Chaveiro pediu liberação? |
| --- | --- | --- | --- |
| 15/12/2026 | b67995b | `pkill -9` no app antigo, depois abrir o novo | não observado |
| 15/12/2026 | 6adb78c | osascript deu timeout (-1712), servidor e notch não subiram; `pkill -9` no app antigo e abrir de novo | não observado |
| 15/12/2026 | 3ca7670 | script novo: osascript deu timeout (-1712), "app antigo nao fechou em 10s: pkill -9", servidor e notch novos subiram (health 200, ponte 405) | não observado |
| 15/12/2026 | 684926c | script novo: osascript deu timeout (-1712), esperou 10s, `pkill -9`, servidor e notch novos subiram (health 200, ponte 405). Segunda ocorrência limpa seguida | não observado |
