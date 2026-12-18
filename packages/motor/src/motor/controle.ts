import {
  type Agente,
  type Aprovacao,
  DELEGACAO_ABERTA,
  type Delegacao,
  type Execucao,
  type Id,
  type LugarDecisao,
  type MetodoDecisao,
  type Parte,
  SEGURAR_MIN_MS,
} from '@broto/tipos'
import { pedeUmaPessoa } from '../ferramentas'
import type { PedidoDelegacao, Saida } from '../ferramentas/comum'
import type { Chamada, Resultado } from '../historico'
import { agora } from './comum'
import { MotorMemoria } from './memoria'

const MAX_PROFUNDIDADE = 4

const MAX_ABERTAS = 6

export class ErroDecisao extends Error {}

export type EstadoDoTime = 'ocioso' | 'trabalhando' | 'parando'

export interface SituacaoDoTime {
  estado: EstadoDoTime
  abertas: number
  agentes: Id[]
}

export type ResultadoParada =
  | { confirmou: false; situacao: SituacaoDoTime }
  | { confirmou: true; paradas: Id[]; situacao: SituacaoDoTime }

export abstract class MotorControle extends MotorMemoria {
  para(execucaoId: Id) {
    const e = this.db.execucao(execucaoId)
    if (!e || ['pronta', 'falhou', 'parada'].includes(e.estado)) return e
    this.emCurso.get(execucaoId)?.abort()
    const parada = this.db.atualizaExecucao(execucaoId, { estado: 'parada' }) as Execucao
    for (const ap of this.db.aprovacoesDaExecucao(execucaoId)) {
      if (ap.estado === 'pendente') this.db.decide(ap.id, 'recusada', ap.agenteId)
    }
    for (const d of this.db.delegacoesDaOrigem(execucaoId)) {
      if (!DELEGACAO_ABERTA.includes(d.estado)) continue
      const x = this.db.atualizaDelegacao(d.id, { estado: 'cancelada', erro: 'quem pediu parou' })
      if (x) this.avisa(e.workspaceId, { tipo: 'delegacao', delegacao: x })
      if (d.execucaoId) this.para(d.execucaoId)
    }
    this.fechaDelegacao(e, 'cancelada', 'uma pessoa parou o trabalho')
    this.db.fechaEventos(e.id, 'falhou')
    this.estado(e.workspaceId, e.agenteId, 'parado')
    this.avisa(e.workspaceId, { tipo: 'execucao', execucao: parada })
    return parada
  }

  situacaoDoTime(workspaceId: Id): SituacaoDoTime {
    const abertas = this.db.execucoes(workspaceId, {
      estados: ['na_fila', 'rodando', 'esperando'],
      limite: 1000,
    })
    const agentes = [...new Set(abertas.map((e) => e.agenteId))]
    const soltando = [...this.emCurso.keys()].some((id) => this.db.execucao(id)?.workspaceId === workspaceId)
    let estado: EstadoDoTime = abertas.length ? 'trabalhando' : 'ocioso'
    if (this.parandoWs.has(workspaceId)) {
      if (soltando) estado = 'parando'
      else this.parandoWs.delete(workspaceId)
    }
    return { estado, abertas: abertas.length, agentes }
  }

  paraTudo(workspaceId: Id, pessoaId: Id, confirmado: boolean): ResultadoParada {
    const antes = this.situacaoDoTime(workspaceId)
    if (!confirmado) return { confirmou: false, situacao: antes }
    const paradas: Id[] = []
    if (antes.abertas) this.parandoWs.add(workspaceId)
    for (const e of this.db.execucoes(workspaceId, {
      estados: ['na_fila', 'rodando', 'esperando'],
      limite: 1000,
    })) {
      const r = this.para(e.id)
      if (r?.estado === 'parada') paradas.push(e.id)
    }
    if (paradas.length) {
      this.db.registra({
        workspaceId,
        tipo: 'time.parou',
        atorTipo: 'pessoa',
        atorId: pessoaId,
        resumo: `Parou tudo: ${paradas.length} ${paradas.length === 1 ? 'trabalho' : 'trabalhos'}`,
        dados: { execucoes: paradas, agentes: antes.agentes },
      })
    }
    return { confirmou: true, paradas, situacao: this.situacaoDoTime(workspaceId) }
  }

  decide(
    aprovacaoId: Id,
    estado: 'aprovada' | 'recusada',
    pessoaId: Id,
    onde?: LugarDecisao,
    como: { metodo?: MetodoDecisao; segurouMs?: number; versao?: string } = {},
  ) {
    const antes = this.db.aprovacao(aprovacaoId)
    if (!antes) return null
    if (antes.estado !== 'pendente') {
      this.ignoraDecisao(antes, estado, pessoaId, onde, como, 'ja_resolvida')
      return null
    }
    if (como.versao != null && como.versao !== antes.versao) {
      this.ignoraDecisao(antes, estado, pessoaId, onde, como, 'versao_velha')
      return null
    }
    if (estado === 'aprovada' && antes.irreversivel) {
      const segurou =
        (como.metodo === 'segurar' || como.metodo === 'segurar_teclado') &&
        (como.segurouMs ?? 0) >= SEGURAR_MIN_MS
      if (!segurou && como.metodo !== 'dois_passos')
        throw new ErroDecisao('Esta ação não volta. Segure o botão por 1 segundo para aprovar.')
    }
    const ap = this.db.decide(aprovacaoId, estado, pessoaId, onde, como)
    if (!ap) {
      const agoraAp = this.db.aprovacao(aprovacaoId)
      if (agoraAp) this.ignoraDecisao(agoraAp, estado, pessoaId, onde, como, 'ja_resolvida')
      return null
    }
    this.avisa(ap.workspaceId, { tipo: 'aprovacao', aprovacao: ap })
    this.db.registra({
      workspaceId: ap.workspaceId,
      tipo: `aprovacao.${estado}`,
      atorTipo: 'pessoa',
      atorId: pessoaId,
      resumo: `${estado === 'aprovada' ? 'Aprovou' : 'Recusou'}: ${ap.titulo}`,
      dados: {
        aprovacaoId: ap.id,
        execucaoId: ap.execucaoId,
        versao: ap.versao ?? null,
        metodo: como.metodo ?? 'toque',
        onde: onde ?? null,
        irreversivel: Boolean(ap.irreversivel),
        ...(como.segurouMs != null ? { segurouMs: como.segurouMs } : {}),
      },
    })
    this.retomaSePronta(ap.execucaoId)
    this.acordaSeJaParou(ap)
    return ap
  }

  protected acordaSeJaParou(ap: Aprovacao) {
    const e = ap.execucaoId ? this.db.execucao(ap.execucaoId) : null
    if (!e || !['pronta', 'falhou', 'parada'].includes(e.estado)) return
    const agente = this.db.agente(ap.agenteId)
    if (!agente || agente.arquivado) return
    const quem = ap.decididaPor ? (this.db.pessoa(ap.decididaPor)?.nome ?? 'A pessoa') : 'A pessoa'
    const recado = ap.resposta && ap.resposta !== 'feito' ? ` Recado: ${ap.resposta}` : ''
    const texto =
      ap.estado === 'aprovada'
        ? `${quem} aprovou "${ap.titulo}" depois que você parou de esperar.${recado} Retome de onde parou: confira o estado atual (a tela, a página, o que mudou) e siga com o trabalho.`
        : `${quem} recusou "${ap.titulo}" depois que você parou de esperar.${recado} Não repita a ação; se ainda falta algo, diga o que precisa.`
    this.recebe({
      workspaceId: ap.workspaceId,
      agenteId: agente.id,
      tipo: 'mensagem',
      chave: `decisao:${ap.id}`,
      conversaId: e.conversaId,
      threadId: e.threadId,
      tarefaId: e.tarefaId,
      pessoaId: ap.decididaPor ?? e.pessoaId,
      texto,
      titulo: `Retomar: ${ap.titulo}`.slice(0, 80),
    })
  }

  protected ignoraDecisao(
    ap: Aprovacao,
    estado: 'aprovada' | 'recusada',
    pessoaId: Id,
    onde: LugarDecisao | undefined,
    como: { metodo?: MetodoDecisao; versao?: string },
    motivo: 'ja_resolvida' | 'versao_velha',
  ) {
    this.db.registra({
      workspaceId: ap.workspaceId,
      tipo: 'aprovacao.ignorada',
      atorTipo: 'pessoa',
      atorId: pessoaId,
      resumo:
        motivo === 'versao_velha'
          ? `Decisão ignorada, o pedido mudou: ${ap.titulo}`
          : `Decisão ignorada, o pedido já estava ${ap.estado}: ${ap.titulo}`,
      dados: {
        aprovacaoId: ap.id,
        execucaoId: ap.execucaoId,
        motivo,
        tentou: estado,
        estado: ap.estado,
        versaoPedido: ap.versao ?? null,
        versaoDecisao: como.versao ?? null,
        metodo: como.metodo ?? 'toque',
        onde: onde ?? null,
      },
    })
  }

  protected delega(e: Execucao, de: Agente, chamadaId: string, p: PedidoDelegacao, partes: Parte[]): Saida {
    const db = this.db
    const nomes = () =>
      db
        .agentes(de.workspaceId)
        .filter((a) => a.id !== de.id && !a.arquivado)
        .map((a) => a.nome)
        .slice(0, 12)
        .join(', ')
    const alvo = db.agentePorNome(de.workspaceId, p.agente.trim())
    if (!alvo) throw new Error(`não existe agente chamado ${p.agente}. Agentes do time: ${nomes()}`)
    if (alvo.id === de.id) throw new Error('você não pode pedir a si mesmo')
    if (alvo.pausado) throw new Error(`${alvo.nome} está pausado; peça a outro agente ou a uma pessoa`)
    if (!p.pedido.trim()) throw new Error('diga o que ele deve fazer')
    const anterior = e.delegacaoId ? db.delegacao(e.delegacaoId) : null
    const cadeia = [...(anterior?.cadeia ?? []), de.id]
    if (cadeia.includes(alvo.id))
      throw new Error(
        `${alvo.nome} já está esperando por você nesta cadeia de pedidos; resolva com o que tem ou peça a uma pessoa`,
      )
    const profundidade = anterior ? anterior.profundidade + 1 : 0
    if (profundidade >= MAX_PROFUNDIDADE)
      throw new Error(
        `a cadeia de pedidos já passou por ${MAX_PROFUNDIDADE} agentes; resolva com o que tem ou peça a uma pessoa`,
      )
    const abertas = db.delegacoesDaOrigem(e.id).filter((d) => DELEGACAO_ABERTA.includes(d.estado))
    const chave = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim()
    const igual = abertas.find((d) => d.paraAgenteId === alvo.id && chave(d.pedido) === chave(p.pedido))
    if (igual) return `Já pedi isso a ${alvo.nome}; a resposta chega quando ele terminar.`
    if (abertas.length >= MAX_ABERTAS)
      throw new Error(`você já tem ${abertas.length} pedidos sem resposta; espere antes de pedir mais`)
    const prazoMin = Math.min(Math.max(Math.round(p.prazoMin) || 30, 2), 24 * 60)
    const d = db.criaDelegacao({
      workspaceId: de.workspaceId,
      deAgenteId: de.id,
      paraAgenteId: alvo.id,
      origemExecucaoId: e.id,
      chamadaId,
      conversaId: e.conversaId,
      pedido: p.pedido.slice(0, 4000),
      contexto: p.contexto.slice(0, 6000),
      espera: p.esperar,
      profundidade,
      cadeia,
      prazoEm: agora() + prazoMin * 60_000,
    })
    if (e.conversaId) db.adicionaParticipante(e.conversaId, { tipo: 'agente', id: alvo.id })
    const pedido = [
      `${de.nome} pediu: ${d.pedido}`,
      d.contexto ? `\nO que ${de.nome} já sabe:\n${d.contexto}` : '',
      p.formato ? `\nComo a resposta deve voltar: ${p.formato.slice(0, 1000)}` : '',
      p.limites ? `\nFora do seu trabalho aqui: ${p.limites.slice(0, 1000)}` : '',
      p.esperar
        ? `\n${de.nome} está esperando a sua resposta para continuar. Responda com o resultado completo; se não der, diga o que falta.`
        : '',
    ]
      .filter(Boolean)
      .join('\n')
    let conversaDoTrabalho = e.conversaId
    let threadDoTrabalho = e.threadId
    if (p.onde) {
      const nome = p.onde.replace(/^#/, '').trim().toLowerCase()
      const canal = db.canais(de.workspaceId).find((c) => c.nome.toLowerCase() === nome && !c.arquivada)
      if (!canal) throw new Error(`não existe o canal ${p.onde}`)
      db.adicionaParticipante(canal.id, { tipo: 'agente', id: alvo.id })
      db.adicionaParticipante(canal.id, { tipo: 'agente', id: de.id })
      conversaDoTrabalho = canal.id
      threadDoTrabalho = null
    }
    const x = db.criaExecucao({
      workspaceId: de.workspaceId,
      agenteId: alvo.id,
      conversaId: conversaDoTrabalho,
      threadId: threadDoTrabalho,
      pessoaId: e.pessoaId,
      pedido,
      titulo: `Pedido de ${de.nome}`,
    })
    db.atualizaExecucao(x.id, { delegacaoId: d.id })
    const ligada = db.atualizaDelegacao(d.id, { execucaoId: x.id }) as Delegacao
    db.registra({
      workspaceId: de.workspaceId,
      tipo: 'agente.chamou',
      atorTipo: 'agente',
      atorId: de.id,
      resumo: `${de.nome} pediu a ${alvo.nome}: ${d.pedido.slice(0, 80)}`,
      dados: { para: alvo.id, execucaoId: x.id, delegacaoId: d.id },
    })
    this.avisa(de.workspaceId, { tipo: 'delegacao', delegacao: ligada })
    partes.push({ tipo: 'delegacao', delegacaoId: d.id })
    this.enfileira(db.execucao(x.id) as Execucao)
    return p.esperar
      ? { texto: '', aguarda: d.id }
      : `${alvo.nome} vai cuidar disso e responder na conversa. Você não vai esperar.`
  }

  protected respostaDe(d: Delegacao, c: Chamada): Resultado {
    const nome = this.db.agente(d.paraAgenteId)?.nome ?? 'O outro agente'
    const base = { chamadaId: c.id, nome: c.nome }
    if (d.estado === 'concluida')
      return { ...base, conteudo: `Resposta de ${nome}:\n${d.resultado || '(respondeu sem texto)'}` }
    const porque =
      d.estado === 'expirou'
        ? `${nome} não respondeu no prazo`
        : d.estado === 'cancelada'
          ? `o pedido a ${nome} foi cancelado (${d.erro ?? 'sem motivo'})`
          : `${nome} não conseguiu: ${d.erro ?? 'erro sem detalhe'}`
    return {
      ...base,
      conteudo: `${porque}. Decida: tentar de outro jeito, pedir a outro agente ou dizer à pessoa o que faltou.`,
      erro: true,
    }
  }

  protected esperandoQuem(ids: Id[]) {
    const nomes = ids
      .map((id) => this.db.delegacao(id))
      .map((d) => (d ? this.db.agente(d.paraAgenteId)?.nome : null))
      .filter(Boolean)
    return `Esperando ${[...new Set(nomes)].join(', ') || 'outro agente'}`
  }

  protected retomaSePronta(execucaoId: Id) {
    const o = this.db.execucao(execucaoId)
    if (!o || o.estado !== 'esperando') return
    if (this.db.aprovacoesDaExecucao(execucaoId).some((a) => a.estado === 'pendente')) return
    if (this.db.delegacoesDaOrigem(execucaoId).some((d) => d.espera && DELEGACAO_ABERTA.includes(d.estado)))
      return
    const volta = this.db.retomaExecucao(execucaoId)
    if (volta) this.enfileira(volta)
  }

  protected marcaDelegacao(e: Execucao, estado: 'trabalhando' | 'precisa_info') {
    if (!e.delegacaoId) return
    const d = this.db.delegacao(e.delegacaoId)
    if (!d || !DELEGACAO_ABERTA.includes(d.estado) || d.estado === estado) return
    const x = this.db.atualizaDelegacao(d.id, { estado })
    if (x) this.avisa(e.workspaceId, { tipo: 'delegacao', delegacao: x })
  }

  protected fechaDelegacao(
    e: Execucao,
    estado: 'concluida' | 'falhou' | 'cancelada' | 'expirou',
    texto: string,
  ) {
    if (!e.delegacaoId) return
    const d = this.db.delegacao(e.delegacaoId)
    if (!d || !DELEGACAO_ABERTA.includes(d.estado)) return
    const x = this.db.atualizaDelegacao(
      d.id,
      estado === 'concluida'
        ? { estado, resultado: texto.slice(0, 8000) }
        : { estado, erro: texto.slice(0, 500) },
    )
    if (!x) return
    this.avisa(e.workspaceId, { tipo: 'delegacao', delegacao: x })
    if (estado !== 'concluida')
      this.db.registra({
        workspaceId: e.workspaceId,
        tipo: `delegacao.${estado}`,
        atorTipo: 'agente',
        atorId: d.paraAgenteId,
        resumo: `Pedido de ${this.db.agente(d.deAgenteId)?.nome ?? '?'} a ${this.db.agente(d.paraAgenteId)?.nome ?? '?'}: ${estado}`,
        dados: { delegacaoId: d.id },
      })
    if (d.espera) this.retomaSePronta(d.origemExecucaoId)
  }

  verificaPrazos(t = agora()) {
    for (const d of this.db.delegacoesVencidas(t)) {
      const min = Math.round((d.prazoEm - d.criadoEm) / 60_000)
      const x = this.db.atualizaDelegacao(d.id, { estado: 'expirou', erro: `sem resposta em ${min} min` })
      if (x) this.avisa(d.workspaceId, { tipo: 'delegacao', delegacao: x })
      if (d.execucaoId) this.para(d.execucaoId)
      if (d.espera) this.retomaSePronta(d.origemExecucaoId)
    }
    for (const ap of this.db.aprovacoesPendentes()) {
      const ws = this.db.workspace(ap.workspaceId)
      const min = ws?.ajustes.autonomia.expiraEm
      if (!min || t - ap.criadoEm < min * 60_000) continue
      if (pedeUmaPessoa(ap.ferramenta)) continue
      this.expira(ap.id, t)
    }
  }

  expira(aprovacaoId: Id, t = agora()) {
    const ap = this.db.expiraAprovacao(aprovacaoId, t)
    if (!ap) return null
    this.avisa(ap.workspaceId, { tipo: 'aprovacao', aprovacao: ap })
    this.db.registra({
      workspaceId: ap.workspaceId,
      tipo: 'aprovacao.expirada',
      atorTipo: 'agente',
      atorId: ap.agenteId,
      resumo: `Expirou sem resposta: ${ap.titulo}`,
      dados: { aprovacaoId: ap.id, execucaoId: ap.execucaoId },
    })
    this.retomaSePronta(ap.execucaoId)
    return ap
  }
}
