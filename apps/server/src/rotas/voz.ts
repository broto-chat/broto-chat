import { LIMITE_FALA_CARACTERES, MODELOS_VOZ_LOCAIS, VOZES_DA_FALA } from '@broto/tipos'
import { z } from 'zod'
import type { Contexto } from '../http/contexto'
import { corpo, doWs, ErroPedido } from '../http/pedido'
import { textoParaFalar } from '../textoFalado'
import { escreveWav } from '../wav'

export function rotas({ w, db, exige, voz, cifra, log, avisa, carregaChaves }: Contexto) {
  w.get('/voz', (c) => c.json(voz.situacao(c.get('workspace'))))

  const esquemaMotorVoz = z.discriminatedUnion('tipo', [
    z.object({ tipo: z.literal('local'), modelo: z.enum(['parakeet-tdt-v3', 'whisper-small']) }),
    z.object({
      tipo: z.literal('conta'),
      contaId: z.string().min(1).max(80),
      modelo: z.string().trim().min(1).max(120),
    }),
    z.object({
      tipo: z.literal('chave'),
      provedor: z.enum(['openai', 'groq', 'outro']),
      url: z
        .url({ protocol: /^https?$/ })
        .max(500)
        .optional(),
      modelo: z.string().trim().min(1).max(120),
    }),
  ])

  w.put('/voz', async (c) => {
    exige(c, 'chaves.ia')
    const antes = c.get('workspace')
    const b = await corpo(
      c,
      z.object({
        motor: esquemaMotorVoz.nullable(),
        chave: z.string().trim().min(1).max(2000).nullable().optional(),
      }),
    )
    const motor = b.motor
    if (motor?.tipo === 'conta') {
      const conta = doWs(db.contaIa(motor.contaId), antes)
      if (conta.removidaEm || conta.provedor !== 'openai')
        throw new ErroPedido(400, 'Essa conta não transcreve. Use uma conta da OpenAI ou do Groq.')
    }
    if (motor?.tipo === 'chave' && motor.provedor === 'outro' && !motor.url)
      throw new ErroPedido(400, 'Falta o endereço do serviço.')
    if (motor?.tipo === 'local' && !voz.local.disponivel)
      throw new ErroPedido(409, 'Este servidor não roda modelos de voz locais.')
    if (b.chave) db.guardaSegredo(antes.id, 'VOZ_API_KEY', await cifra.cifra(b.chave))
    else if (b.chave === null) db.apagaSegredo(antes.id, 'VOZ_API_KEY')
    if (b.chave !== undefined) await carregaChaves(antes.id)
    const ws = db.atualizaWorkspace(antes.id, { ajustes: { voz: motor } }) ?? antes
    db.registra({
      workspaceId: antes.id,
      tipo: 'voz.motor',
      atorTipo: 'pessoa',
      atorId: c.get('pessoa').id,
      resumo: motor
        ? `Escolheu o motor de voz: ${voz.motorDoWs(ws)?.descricao ?? motor.tipo}`
        : 'Voltou a voz ao automático',
      dados: {
        tipo: motor?.tipo ?? 'automatico',
        chave: b.chave === undefined ? 'mantida' : b.chave ? 'trocada' : 'apagada',
      },
    })
    avisa(antes.id, { tipo: 'workspace' })
    return c.json(voz.situacao(ws))
  })

  w.post('/voz/transcreve', async (c) => {
    const ws = c.get('workspace')
    const tipo = (c.req.header('content-type') ?? '').split(';')[0]?.trim().toLowerCase() ?? ''
    if (!tipo.startsWith('audio/')) throw new ErroPedido(415, 'Envie o áudio como audio/wav.')
    const m = voz.motorDoWs(ws)
    if (!m)
      throw new ErroPedido(
        409,
        'Ninguém transcreve a voz neste espaço. Escolha um motor em Ajustes › IA e uso › Voz.',
      )
    if (m.tipo === 'local' && !voz.local.pronto(m.modelo))
      throw new ErroPedido(409, 'O modelo de voz ainda está sendo baixado. Tente daqui a pouco.')
    const audio = new Uint8Array(await c.req.arrayBuffer())
    if (!audio.length) throw new ErroPedido(400, 'O áudio veio vazio.')
    try {
      return c.json({ texto: (await voz.transcreve(ws, audio, tipo)) ?? '' })
    } catch (e) {
      log.warn('ditado falhou', { erro: String(e) })
      throw new ErroPedido(502, 'O motor de voz não respondeu. Tente de novo.')
    }
  })

  w.get('/voz/dicionario', (c) => c.json(db.dicionarioDaVoz(c.get('workspace').id)))
  w.post('/voz/dicionario', async (c) => {
    const b = await corpo(c, z.object({ termo: z.string().trim().min(1).max(80) }))
    db.poeNoDicionario(c.get('workspace').id, b.termo)
    return c.json(db.dicionarioDaVoz(c.get('workspace').id))
  })
  w.delete('/voz/dicionario/:termo', (c) => {
    exige(c, 'workspace.ajustes')
    db.tiraDoDicionario(c.get('workspace').id, decodeURIComponent(c.req.param('termo')))
    return c.json(db.dicionarioDaVoz(c.get('workspace').id))
  })

  const modeloDoPedido = (nome: string) => {
    if (nome === voz.local.modeloFala) return voz.local.modeloFala
    const id = MODELOS_VOZ_LOCAIS.find((x) => x.id === nome)?.id
    if (!id) throw new ErroPedido(404, 'Modelo de voz desconhecido.')
    return id
  }

  w.post('/voz/local/:modelo', (c) => {
    exige(c, 'chaves.ia')
    const id = modeloDoPedido(c.req.param('modelo'))
    try {
      voz.local.baixa(id)
    } catch (e) {
      throw new ErroPedido(409, (e as Error).message)
    }
    return c.json(voz.situacao(c.get('workspace')), 202)
  })

  w.delete('/voz/local/:modelo', async (c) => {
    exige(c, 'chaves.ia')
    const ws = c.get('workspace')
    const id = modeloDoPedido(c.req.param('modelo'))
    const emUso = db
      .todosWorkspaces()
      .filter((x) => x.id !== ws.id && x.ajustes.voz?.tipo === 'local' && x.ajustes.voz.modelo === id)
    if (emUso.length) throw new ErroPedido(409, 'Outro espaço deste servidor usa este modelo.')
    await voz.local.apaga(id).catch((e) => {
      throw new ErroPedido(409, (e as Error).message)
    })
    return c.json(voz.situacao(ws))
  })

  w.post('/voz/fala', async (c) => {
    const b = await corpo(
      c,
      z.object({
        texto: z.string().max(LIMITE_FALA_CARACTERES * 4),
        voz: z
          .number()
          .int()
          .min(0)
          .max(VOZES_DA_FALA - 1)
          .default(0),
        velocidade: z.number().min(0.5).max(2).default(1),
        lingua: z
          .string()
          .regex(/^[a-z]{2}$/)
          .default('pt'),
        rapido: z.boolean().default(false),
      }),
    )
    const texto = textoParaFalar(b.texto).slice(0, LIMITE_FALA_CARACTERES)
    if (!texto) throw new ErroPedido(400, 'Não há texto para falar.')
    if (!voz.local.pronto(voz.local.modeloFala))
      throw new ErroPedido(409, 'A voz falada ainda não foi baixada. Baixe em Ajustes › IA e uso › Voz.')
    const audio = await voz.local
      .fala(texto, { voz: b.voz, velocidade: b.velocidade, lingua: b.lingua, passos: b.rapido ? 5 : 8 })
      .catch((e) => {
        throw new ErroPedido(502, `A voz não saiu: ${(e as Error).message}`)
      })
    return new Response(escreveWav(audio.amostras, audio.taxa), {
      headers: { 'content-type': 'audio/wav', 'cache-control': 'no-store' },
    })
  })
}
