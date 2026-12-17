import { LIMITE_FALA_CARACTERES, MODELOS_VOZ_LOCAIS, VOZES_DA_FALA } from '@broto/tipos'
import { z } from 'zod'
import type { Contexto } from '../http/contexto'
import { corpo, ErroPedido } from '../http/pedido'
import { textoParaFalar } from '../textoFalado'
import { escreveWav } from '../wav'

export function rotas({ w, db, exige, voz }: Contexto) {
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
