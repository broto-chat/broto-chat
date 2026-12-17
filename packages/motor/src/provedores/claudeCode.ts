import { classificaSaidaDeCli } from '../erroDeConta'
import type { Pedido, Provedor, Resposta } from '../historico'
import { entradaDe } from './anthropic'

/**
 * Claude Code CLI na máquina de quem usa. O CLI tem as próprias ferramentas (arquivos, terminal)
 * e roda na pasta do agente; as do broto (criar agentes, tarefas, memória, cofre, mandar
 * trabalho…) chegam pela ponte MCP desta execução, com as mesmas regras de autonomia.
 */
/** O que muda o login do `claude` de fora: com isso ele pensaria com outra conta. */
const LOGIN_DE_FORA = [
  'ANTHROPIC_API_KEY',
  'ANTHROPIC_AUTH_TOKEN',
  'CLAUDE_CODE_OAUTH_TOKEN',
  'CLAUDE_CONFIG_DIR',
]

/**
 * Até quanto contexto uma execução lê antes de o Claude Code compactar: sem teto, cada passo de um
 * trabalho longo relia até a janela inteira do modelo (1M). Quem já define a variável fica com a sua.
 */
export const TETO_DE_CONTEXTO = '200000'

/** Nível de raciocínio do broto para o `--effort` do Claude Code. */
const ESFORCO: Record<string, string> = { baixo: 'low', medio: 'medium', alto: 'high' }

/**
 * O Claude Code (`claude -p`). Com `pasta`, usa o login daquela conta (CLAUDE_CONFIG_DIR): o login
 * foi feito pelo próprio `claude`, e o token fica só nessa pasta, nunca no broto.
 */
export function claudeCode(bin: string, o: { pasta?: string } = {}): Provedor {
  return {
    async responde(p: Pedido): Promise<Resposta> {
      const ultimo = [...p.turnos].reverse().find((t) => t.papel === 'usuario')
      const prompt = `${p.sistema}\n\n${ultimo && ultimo.papel === 'usuario' ? ultimo.texto : ''}`
      const args = [bin, '-p', prompt, '--output-format', 'json', '--permission-mode', 'acceptEdits']
      if (p.modelo && p.modelo !== 'padrão') args.push('--model', p.modelo)
      const esforco = p.esforco ? ESFORCO[p.esforco] : undefined
      if (esforco) args.push('--effort', esforco)
      if (p.ponte) {
        const mcp = {
          mcpServers: {
            broto: { type: 'http', url: p.ponte.url, headers: { Authorization: `Bearer ${p.ponte.token}` } },
          },
        }
        // as ferramentas do broto já passam pela autonomia do broto: o Claude Code não pergunta de novo
        args.push('--mcp-config', JSON.stringify(mcp), '--allowedTools', 'mcp__broto')
        if (p.ponte.semNativas?.length) args.push('--disallowedTools', p.ponte.semNativas.join(','))
      }
      const proc = Bun.spawn(args, {
        cwd: p.pasta,
        stdout: 'pipe',
        stderr: 'pipe',
        // uma aprovação pode levar minutos: a chamada da ferramenta espera até 30
        env: {
          CLAUDE_CODE_AUTO_COMPACT_WINDOW: TETO_DE_CONTEXTO,
          ...(o.pasta
            ? Object.fromEntries(Object.entries(process.env).filter(([k]) => !LOGIN_DE_FORA.includes(k)))
            : process.env),
          ...(o.pasta ? { CLAUDE_CONFIG_DIR: o.pasta } : {}),
          MCP_TOOL_TIMEOUT: String(30 * 60_000 + 30_000),
          // as ferramentas do broto vêm todas na hora: adiadas atrás da busca, o modelo não as via
          // e respondia que não tinha como mexer na tela
          ENABLE_TOOL_SEARCH: 'false',
        },
      })
      if (p.sinal?.aborted) proc.kill()
      else p.sinal?.addEventListener('abort', () => proc.kill(), { once: true })
      const [saida, erro, codigo] = await Promise.all([
        new Response(proc.stdout).text(),
        new Response(proc.stderr).text(),
        proc.exited,
      ])
      if (codigo !== 0) throw classificaSaidaDeCli('Claude Code', codigo, saida, erro)
      try {
        const d = JSON.parse(saida) as {
          result?: string
          usage?: {
            input_tokens?: number
            output_tokens?: number
            cache_creation_input_tokens?: number
            cache_read_input_tokens?: number
          }
        }
        return {
          texto: (d.result ?? '').trim(),
          chamadas: [],
          // o cache conta: numa execução longa, quase toda a entrada é releitura do cache
          uso: {
            entrada: entradaDe(d.usage && { ...d.usage, input_tokens: d.usage.input_tokens ?? 0 }),
            saida: d.usage?.output_tokens ?? 0,
          },
        }
      } catch {
        return { texto: saida.trim(), chamadas: [], uso: { entrada: 0, saida: 0 } }
      }
    },
  }
}
