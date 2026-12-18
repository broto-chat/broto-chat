import { copyFile, mkdir, readFile, stat } from 'node:fs/promises'
import { dirname, join, resolve, sep } from 'node:path'
import {
  type Agente,
  agoraPorExtenso,
  caminhoEntregaRecebida,
  caminhoRecebido,
  dataHoraNoFuso,
  type Execucao,
  type Id,
  type Parte,
  quandoNoFuso,
  type Workspace,
} from '@broto/tipos'
import { caminhoDoAnexo, pastaDoAgente } from '../ferramentas/comum'
import type { Turno } from '../historico'
import { depoisDo, formata, janela } from '../memoria'
import { agora, SILENCIO } from './comum'
import { MotorDesfecho } from './desfecho'

export abstract class MotorPreparo extends MotorDesfecho {
  protected async trazAnexos(e: Execucao, pasta: string, maquinaId: Id | null) {
    if (!e.conversaId) return
    const msgs = this.db.mensagens(e.conversaId, e.threadId ? { threadId: e.threadId } : { limite: 300 })
    const ws = this.db.conversa(e.conversaId)?.workspaceId
    if (!ws) return
    for (const m of msgs)
      for (const p of m.partes) {
        if (p.tipo === 'entrega') {
          await this.trazEntrega(p, pasta, maquinaId, e.agenteId)
          continue
        }
        if (p.tipo !== 'anexo') continue
        const relativo = caminhoRecebido(p)
        const destino = join(pasta, relativo)
        const ja = await stat(destino).then(
          () => true,
          () => false,
        )
        if (!ja)
          try {
            await mkdir(dirname(destino), { recursive: true })
            await copyFile(caminhoDoAnexo(this.o.dataDir, ws, p.id), destino)
          } catch {
            continue
          }
        if (maquinaId) await this.levaParaAMaquina(maquinaId, e.agenteId, relativo, destino)
      }
  }

  protected async trazEntrega(
    p: Extract<Parte, { tipo: 'entrega' }>,
    pasta: string,
    maquinaId: Id | null,
    agenteId: Id,
  ) {
    const ent = this.db.entrega(p.entregaId)
    if (!ent) return
    const raiz = resolve(pastaDoAgente(this.o.dataDir, ent.agenteId))
    const origem = resolve(raiz, ent.caminho)
    if (origem !== raiz && !origem.startsWith(`${raiz}${sep}`)) return
    const relativo = caminhoEntregaRecebida(p)
    const destino = join(pasta, relativo)
    const ja = await stat(destino).then(
      () => true,
      () => false,
    )
    if (!ja)
      try {
        const info = await stat(origem)
        if (!info.isFile() || info.size > 100 * 1024 * 1024) return
        await mkdir(dirname(destino), { recursive: true })
        await copyFile(origem, destino)
      } catch {
        return
      }
    if (maquinaId) await this.levaParaAMaquina(maquinaId, agenteId, relativo, destino)
  }

  protected async levaParaAMaquina(maquinaId: Id, agenteId: Id, caminho: string, origem: string) {
    const central = this.o.maquinas
    if (!central?.ligada(maquinaId)) return
    try {
      const info = await stat(origem)
      if (info.size > 10 * 1024 * 1024) return
      const { existe } = await central.pede<{ existe: boolean }>(maquinaId, {
        tipo: 'arquivo',
        agente: agenteId,
        acao: 'existe',
        caminho,
      })
      if (existe) return
      const base64 = (await readFile(origem)).toString('base64')
      await central.pede(
        maquinaId,
        { tipo: 'arquivo', agente: agenteId, acao: 'escrever', caminho, base64 },
        60_000,
      )
    } catch {}
  }

  protected primeiroTurno(e: Execucao, agente: Agente, ws: Workspace, orcamento?: number): Turno {
    const agoraTexto = `Agora: ${agoraPorExtenso(Date.now(), ws.ajustes.fuso)}, no fuso ${ws.ajustes.fuso}. Diga horários sempre neste fuso.`
    let contexto =
      ws.ajustes.principalId === agente.id
        ? `${agoraTexto}\n${this.novidades(ws, agente)}\n\n`
        : `${agoraTexto}\n\n`
    if (e.conversaId) {
      const resumo = this.db.resumoConversa(e.conversaId, e.threadId)
      const linhas = depoisDo(this.linhasDa(e.conversaId, e.threadId), resumo)
      const { recentes, deFora } = janela(linhas, orcamento)
      const partes = [
        resumo ? `Resumo do que veio antes nesta conversa:\n${resumo.texto}` : '',
        recentes.length ? `Conversa recente:\n${recentes.map(formata).join('\n')}` : '',
        resumo || deFora > 0
          ? '(Há mensagens mais antigas. Para achar algo específico que foi dito, use buscar_na_conversa.)'
          : '',
      ].filter(Boolean)
      if (partes.length) contexto += `${partes.join('\n\n')}\n\n`
    }
    const origem = e.rotinaId ? 'Rotina agendada' : e.tarefaId ? 'Tarefa' : 'Pedido'
    const silencio = e.rotinaId
      ? `\n\n(Se não houver nada novo ou útil para contar, responda apenas ${SILENCIO} e nada será postado.)`
      : this.semPessoa(e)
        ? `\n\n(Quem te acordou foi um colega ou o sistema, não uma pessoa. Se nada mudou desde a sua última mensagem, responda apenas ${SILENCIO}: repetir o mesmo status não ajuda ninguém.)`
        : ''
    return {
      papel: 'usuario',
      texto: `${contexto}${origem}: ${e.pedido}${silencio}${this.rotinaDaTarefa(e)}`,
    }
  }

  protected rotinaDaTarefa(e: Execucao) {
    const t = e.tarefaId ? this.db.tarefa(e.tarefaId) : null
    if (!t) return ''
    const plano = t.plano.length
      ? `Plano (${t.plano.filter((i) => i.feito).length}/${t.plano.length} feitos):\n${t.plano
          .map((i) => `${i.feito ? '[x]' : '[ ]'} ${i.id}. ${i.texto}`)
          .join('\n')}`
      : 'Ainda sem plano.'
    const diario = t.progresso.length
      ? `Diário (mais recente por último):\n${t.progresso
          .slice(-5)
          .map(
            (r) =>
              `- ${dataHoraNoFuso(r.em, this.db.workspace(t.workspaceId)?.ajustes.fuso ?? '')}: ${r.texto}`,
          )
          .join('\n')}`
      : ''
    return [
      '',
      '',
      plano,
      diario,
      'Como trabalhar nesta tarefa: se ela tem mais de um passo e não tem plano, crie com planejar. Pegue um item aberto por vez; ' +
        'ao terminar, confira que funciona e use marcar_item dizendo como conferiu. Antes de encerrar, registre com registrar_progresso ' +
        'o que ficou feito e o que vem depois. Deixe tudo num estado limpo, que outra sessão possa continuar.',
    ]
      .filter((x, i) => i < 2 || x)
      .join('\n')
  }

  protected async maquinaDoTime(ws: Workspace): Promise<Id | null> {
    if (!this.o.maquinaPadrao) return null
    try {
      const id = await this.o.maquinaPadrao(ws)
      return id && this.db.maquina(id)?.workspaceId === ws.id ? id : null
    } catch {
      return null
    }
  }

  protected adiaSePreciso(e: Execucao, agente: Agente, ws: Workspace) {
    const t = agora()
    const adia = (ate: number, porque: string) => {
      const x = this.db.atualizaExecucao(e.id, { estado: 'na_fila', tentarEm: ate, erro: porque })
      if (x) this.avisa(ws.id, { tipo: 'execucao', execucao: x })
      this.estado(ws.id, agente.id, 'esperando', porque)
      return true
    }
    const conta = this.o.contas?.contaPara(agente, new Set())
    if (
      conta &&
      (conta.tipo === 'esgotadas' || conta.tipo === 'fixa') &&
      conta.voltaEm &&
      conta.voltaEm > t
    ) {
      const quando = quandoNoFuso(conta.voltaEm + 60_000, ws.ajustes.fuso)
      const aviso = `O limite de uso da conta de IA acabou. Retomo sozinho ${quando.includes('às') ? quando : `às ${quando}`}, de onde parei.`
      if (e.conversaId && !this.semPessoa(e)) {
        const ultima = this.db
          .mensagens(e.conversaId, e.threadId ? { threadId: e.threadId } : { limite: 1 })
          .at(-1)
        if (!ultima?.texto.startsWith('O limite de uso da conta de IA')) this.posta(e, agente, aviso, [])
      }
      return adia(conta.voltaEm + 60_000, `Esperando a conta de IA voltar (${quando})`)
    }
    const automatica = this.automatica(e)
    if (automatica && agente.maquinaId && this.o.maquinas && !this.o.maquinas.ligada(agente.maquinaId))
      return adia(t + 2 * 60_000, 'Esperando a máquina voltar')
    if (automatica) {
      let fundo = 0
      let automaticas = 0
      for (const id of this.emCurso.keys()) {
        if (id === e.id) break
        const x = this.db.execucao(id)
        if (!x || x.workspaceId !== ws.id) continue
        if (x.segundoPlano) fundo++
        if (this.automatica(x)) automaticas++
      }
      if (e.segundoPlano && fundo >= (this.o.segundoPlanoPorWorkspace ?? 2))
        return adia(t + 30_000, 'Esperando a vez: outros trabalhos em segundo plano estão rodando')
      if (automaticas >= (this.o.automaticasPorWorkspace ?? 4))
        return adia(t + 30_000, 'Esperando a vez: outros trabalhos automáticos estão rodando')
    }
    return false
  }

  protected automatica(e: Execucao) {
    return Boolean(e.rotinaId) || e.segundoPlano || (Boolean(e.tarefaId) && this.semPessoa(e))
  }
}
