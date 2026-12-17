import type { Context } from 'hono'
import { hashDoToken } from '../auth'
import type { Contexto } from '../http/contexto'
import { catalogoDaPessoa, respondeMcp } from '../mcp'

export function rotas({ app, db, motor }: Contexto) {
  app.all('/api/mcp/ponte', (c) => {
    const token = c.req.header('authorization')?.match(/^Bearer (.+)$/)?.[1] ?? ''
    const p = token ? motor.ponte(token) : null
    return respondeMcp(
      c,
      p
        ? {
            nome: 'broto',
            instrucoes:
              'Ferramentas do broto.chat para esta execução: criar e mudar agentes, tarefas, memória, cofre, mandar trabalho a colegas. Ações sensíveis podem esperar o ok de uma pessoa: a chamada só volta quando ela decidir.',
            ferramentas: p.ferramentas,
            chama: p.chama,
          }
        : null,
    )
  })

  const conectorDaPessoa = (c: Context, token: string) => {
    const pessoa = /^brt_[\w-]+$/.test(token) ? db.pessoaDaSessao(hashDoToken(token), 'token') : null
    const api = async (metodo: string, caminho: string, dados?: unknown) => {
      const r = await app.request(caminho, {
        method: metodo,
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        ...(dados ? { body: JSON.stringify(dados) } : {}),
      })
      const tipo = r.headers.get('content-type') ?? ''
      return { status: r.status, dados: tipo.includes('json') ? await r.json() : await r.text() }
    }
    return respondeMcp(c, pessoa ? catalogoDaPessoa(api, pessoa.nome) : null)
  }
  app.all('/api/mcp/pessoa', (c) =>
    conectorDaPessoa(c, c.req.header('authorization')?.match(/^Bearer (.+)$/)?.[1] ?? ''),
  )
  app.all('/api/mcp/pessoa/:token', (c) => conectorDaPessoa(c, c.req.param('token')))
}
