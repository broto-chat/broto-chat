import type { Contexto } from '../http/contexto'

export function rotas({ app, db, apps }: Contexto) {
  app.get('/api/oauth/retorno', async (c) => {
    const estado = c.req.query('state') ?? ''
    const codigo = c.req.query('code')
    const antes = db.conexaoPorEstadoOAuth(estado)
    const destino = (ws: string, q: string) => c.redirect(`/w/${ws}/ajustes/apps?${q}`)
    if (!antes) return c.text('Entrada expirada. Volte ao broto.chat e tente conectar de novo.', 400)
    if (!codigo) {
      const msg = c.req.query('error_description') ?? c.req.query('error') ?? 'entrada cancelada'
      db.atualizaConexao(antes.id, { estado: 'precisa-entrar', erro: msg.slice(0, 300), oauthEstado: null })
      return destino(antes.workspaceId, `erro=${encodeURIComponent(msg)}`)
    }
    try {
      const ligada = await apps.terminaEntrada(estado, codigo)
      db.registra({
        workspaceId: ligada.workspaceId,
        tipo: 'conexao.ligada',
        atorTipo: 'sistema',
        atorId: null,
        resumo: `Conectou ${ligada.nome}`,
        dados: { conexaoId: ligada.id },
      })
      return destino(ligada.workspaceId, `conectado=${ligada.id}`)
    } catch (erro) {
      const msg = (erro as Error).message.slice(0, 300)
      db.atualizaConexao(antes.id, { estado: 'erro', erro: msg })
      return destino(antes.workspaceId, `erro=${encodeURIComponent(msg)}`)
    }
  })
}
