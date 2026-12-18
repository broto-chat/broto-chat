import { binDoCodex } from '@broto/config'
import type { Agente, Id } from '@broto/tipos'
import { type OpcoesContas, provedorComContas } from '../contas'
import type { Provedor } from '../historico'
import { claudeCode } from './claudeCode'
import { codex } from './codex'

export function provedorDoCli(
  qual: 'claude-code' | 'codex',
  agente: Agente,
  o: { claudeBin: string; codexBin?: string | undefined; dataDir: string; contas?: OpcoesContas | undefined },
  aoUsarConta?: (contaId: Id) => void,
): Provedor {
  const bin =
    qual === 'codex' ? binDoCodex({ CODEX_BIN: o.codexBin ?? 'codex', DATA_DIR: o.dataDir }) : o.claudeBin
  const cria = (c: { chave?: string; pasta?: string | undefined } = {}) =>
    qual === 'codex'
      ? codex(bin, { ...(c.pasta ? { pasta: c.pasta } : {}), ...(c.chave ? { chave: c.chave } : {}) })
      : claudeCode(bin, c.pasta ? { pasta: c.pasta } : {})
  if (!o.contas) return cria()
  return provedorComContas(
    agente,
    o.contas,
    (c) => cria(c),
    () => cria(),
    aoUsarConta,
  )
}

export function textoDoCli(agente: Agente, comMaquina: boolean): string {
  if (agente.provedor === 'claude-code')
    return `Comandos de terminal (git, gh, npm, scripts) você roda com a ferramenta rodar_comando do broto, e servidores ou builds longos com processo_iniciar: eles ${comMaquina ? 'rodam no seu computador, ' : ''}levam o GitHub do time e, quando pedem ok, o pedido aparece na conversa. O terminal próprio está desligado. As ferramentas do broto (tela, navegador, cofre, tarefas, colegas) aparecem para você com o prefixo mcp__broto__, como mcp__broto__tela_ver: use-as antes de dizer que não consegue.${comMaquina ? ' Arquivos também pelas ferramentas do broto, porque estão no seu computador: buscar_no_codigo e achar_arquivos para achar, ler_arquivo (em trechos, com de_linha) para ler, editar_arquivo para mudar um trecho e escrever_arquivo para criar ou substituir inteiro.' : ''}`
  if (agente.provedor === 'codex')
    return `As ferramentas do broto (rodar_comando, processo_iniciar, tela, navegador, cofre, tarefas, colegas) vêm do servidor MCP broto: use-as antes de dizer que não consegue. Comandos que precisam do GitHub do time ou de ok de alguém vão por rodar_comando, e o pedido de ok aparece na conversa.${comMaquina ? ' Seus arquivos e comandos estão no seu computador: use buscar_no_codigo, achar_arquivos, ler_arquivo, editar_arquivo, escrever_arquivo e rodar_comando do broto. O terminal próprio aqui só lê.' : ''}`
  return ''
}
