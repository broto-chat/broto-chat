import { Database } from 'bun:sqlite'
import { createHash } from 'node:crypto'
import { chmodSync, existsSync } from 'node:fs'
import {
  ACESSOS_PADRAO,
  type AcaoDeReuniao,
  type Acesso,
  type Agente,
  AJUSTES_PADRAO,
  type AjustesWorkspace,
  type Anexo,
  type Aprovacao,
  type AudioDeReuniao,
  type Cargo,
  type CargoTime,
  type Cartao,
  type CartaoGravado,
  type ChatTelegram,
  type ComentarioTarefa,
  type Conexao,
  type ContaIa,
  type Conversa,
  type Convite,
  type Delegacao,
  type DevolucaoTela,
  type Efeito,
  type Entrega,
  type Escopo,
  type EstadoAgente,
  type EstadoContaIa,
  type EstadoDelegacao,
  type EstadoExecucao,
  type EstadoTarefa,
  type Evento,
  type EventoEntrada,
  EXPIRA_CARTAO_MS,
  EXPIRA_GRAVACAO_MS,
  type ExcecaoCanal,
  type Execucao,
  type Gravacao,
  type Habilidade,
  type Id,
  type Idioma,
  type IniciadorEvento,
  type Integracao,
  type ItemCofre,
  type ItemGestao,
  type ItemPlano,
  type LadoDaFala,
  LIMITES_PADRAO,
  type LugarDecisao,
  type Maquina,
  type MembroEquipe,
  type Memoria,
  type Mensagem,
  type MensagemAgendada,
  type MetodoDecisao,
  type ModoResposta,
  type Mudanca,
  type PaginaWiki,
  type Parte,
  type Participante,
  type Passo,
  type PassoGravado,
  type Permissao,
  type Pessoa,
  PREFERENCIAS_PADRAO,
  type Preferencias,
  type Prioridade,
  type Proposta,
  type ProvaTarefa,
  type Provedor,
  politicaDe,
  politicaWorkspaceDe,
  QUEM_FALA_PADRAO,
  type QuemFala,
  type Reacao,
  type ReducoesConversa,
  type RegistroProgresso,
  type ResultadoAcaoCartao,
  type ResumoDeReuniao,
  type ResumoDeUsos,
  type Reuniao,
  type Rotina,
  type RuntimeLocal,
  reducoesValidas,
  type Sessao,
  type Setor,
  SSO_PADRAO,
  simboloAleatorio,
  type Tarefa,
  type TrechoReuniao,
  type UsoDeConexao,
  type Vigia,
  type Workspace,
} from '@broto/tipos'

export { AVISO_CARTAO_RECUSADO, publicaCartao } from './cartao'

import { MIGRACOES } from './migracoes'

type Linha = Record<string, unknown>

/** Id curto que ordena pelo tempo: base36 do instante + aleatório. */
export function novoId(): Id {
  const t = Date.now().toString(36).padStart(9, '0')
  const r = crypto.getRandomValues(new Uint8Array(6))
  return t + Array.from(r, (b) => (b % 36).toString(36)).join('')
}

/**
 * A ordem da fila de trabalhos: pedido numa conversa passa na frente; depois tarefa do quadro;
 * depois rotina, gatilho e trabalho em segundo plano. Dentro de cada grupo, o mais antigo.
 */
export const ORDEM_DA_FILA = `CASE
  WHEN e.conversa_id IS NOT NULL AND e.tarefa_id IS NULL AND e.rotina_id IS NULL AND e.segundo_plano = 0 THEN 0
  WHEN e.tarefa_id IS NOT NULL THEN 1
  ELSE 2 END, e.criado_em`
const json = <T>(v: unknown, padrao: T): T => {
  if (typeof v !== 'string' || v === '') return padrao
  try {
    return JSON.parse(v) as T
  } catch {
    return padrao
  }
}
const s = (v: unknown) => (v == null ? '' : String(v))
const n = (v: unknown) => (v == null ? 0 : Number(v))
const ou = <T>(v: unknown) => (v == null ? null : (v as T))

const paraWorkspace = (l: Linha): Workspace => ({
  id: s(l.id),
  nome: s(l.nome),
  criadoEm: n(l.criado_em),
  ajustes: (() => {
    const cru = json<Partial<AjustesWorkspace> & { aprovacoes?: 'arriscado' | 'escrita' | 'nada' }>(
      l.ajustes,
      {},
    )
    const { aprovacoes: antigo, ...resto } = cru
    const a = { ...AJUSTES_PADRAO, ...resto }
    return {
      ...a,
      limites: { ...LIMITES_PADRAO, ...a.limites },
      autonomia: politicaWorkspaceDe(cru.autonomia, antigo),
      sso: { ...SSO_PADRAO, ...(cru.sso ?? {}) },
    }
  })(),
})

const paraSetor = (l: Linha): Setor => ({
  id: s(l.id),
  workspaceId: s(l.workspace_id),
  nome: s(l.nome),
  cor: s(l.cor),
  responsavelId: ou(l.responsavel_id),
  substitutoId: ou(l.substituto_id),
  supervisorId: ou(l.supervisor_id),
  autonomia: politicaDe(json(l.autonomia, null)),
  ordem: n(l.ordem),
  criadoEm: n(l.criado_em),
})

const paraCargoTime = (l: Linha): CargoTime => ({
  id: s(l.id),
  workspaceId: s(l.workspace_id),
  nome: s(l.nome),
  cor: s(l.cor),
  descricao: s(l.descricao),
  permissoes: json<Permissao[]>(l.permissoes, []),
  criadoEm: n(l.criado_em),
})

const paraAgente = (l: Linha): Agente => ({
  id: s(l.id),
  workspaceId: s(l.workspace_id),
  nome: s(l.nome),
  funcao: s(l.funcao),
  cor: s(l.cor),
  expressao: s(l.expressao) || 'neutre',
  instrucoes: s(l.instrucoes),
  provedor: s(l.provedor) as Agente['provedor'],
  modelo: s(l.modelo),
  esforco: s(l.esforco) as Agente['esforco'],
  reserva: json<Agente['reserva']>(l.reserva, null),
  acessos: { ...ACESSOS_PADRAO, ...json(l.acessos, {}) },
  sempreAprovado: json(l.sempre_aprovado, []),
  autonomia: politicaDe(json(l.autonomia, null)),
  estado: s(l.estado) as EstadoAgente,
  estadoDesde: n(l.estado_desde),
  atividade: s(l.atividade),
  responsavelId: ou(l.responsavel_id),
  setorId: ou(l.setor_id),
  respondeA: ou(l.responde_a),
  quemFala: { ...QUEM_FALA_PADRAO, ...json<Partial<QuemFala>>(l.quem_fala, {}) },
  criadoPor: ou(l.criado_por),
  maquinaId: ou(l.maquina_id),
  pausado: Boolean(l.pausado),
  somenteLocal: Boolean(l.somente_local),
  modeloReserva: json<Agente['modeloReserva']>(l.modelo_reserva, []),
  contaIaId: ou(l.conta_ia_id),
  politicaTroca: (l.politica_troca as Agente['politicaTroca']) ?? 'perguntar',
  limiteMensal: l.limite_mensal === null || l.limite_mensal === undefined ? null : Number(l.limite_mensal),
  limiteExecucoes:
    l.limite_execucoes === null || l.limite_execucoes === undefined ? null : Number(l.limite_execucoes),
  sitesLiberados: json<string[] | null>(l.sites_liberados, null),
  chapeu: s(l.chapeu) || 'nenhum',
  arquivado: Boolean(l.arquivado),
  criadoEm: n(l.criado_em),
})

const paraConversa = (l: Linha): Conversa => ({
  id: s(l.id),
  workspaceId: s(l.workspace_id),
  tipo: s(l.tipo) as Conversa['tipo'],
  nome: s(l.nome),
  descricao: s(l.descricao),
  agenteId: ou(l.agente_id),
  permissoes: json<ExcecaoCanal[]>(l.permissoes, []),
  arquivada: Boolean(l.arquivada),
  ...(l.rapida ? { rapida: true } : {}),
  respostas: json<Record<Id, ModoResposta>>(l.respostas, {}),
  criadoEm: n(l.criado_em),
  ...(l.nao_lidas !== undefined ? { naoLidas: n(l.nao_lidas) } : {}),
  ...(l.ultima_em !== undefined ? { ultimaEm: n(l.ultima_em) } : {}),
  ...(l.previa_texto !== undefined
    ? {
        previa:
          l.previa_texto === null
            ? null
            : {
                texto: s(l.previa_texto).slice(0, 160),
                autorTipo: s(l.previa_autor_tipo) as Mensagem['autorTipo'],
                autorId: ou(l.previa_autor_id),
              },
      }
    : {}),
})

const paraMensagem = (l: Linha): Mensagem => ({
  id: s(l.id),
  conversaId: s(l.conversa_id),
  threadId: ou(l.thread_id),
  autorTipo: s(l.autor_tipo) as Mensagem['autorTipo'],
  autorId: ou(l.autor_id),
  texto: s(l.texto),
  partes: json<Parte[]>(l.partes, []),
  execucaoId: ou(l.execucao_id),
  criadoEm: n(l.criado_em),
  ...(l.respostas !== undefined ? { respostas: n(l.respostas) } : {}),
})

const paraReuniao = (l: Linha): Reuniao => ({
  id: s(l.id),
  workspaceId: s(l.workspace_id),
  pessoaId: s(l.pessoa_id),
  titulo: s(l.titulo),
  inicio: n(l.inicio),
  fim: l.fim === null || l.fim === undefined ? null : n(l.fim),
  estado: s(l.estado) as Reuniao['estado'],
  notas: s(l.notas),
  notasInicio: s(l.notas_inicio),
  serie: ou(l.serie),
  resumo: ou(l.resumo),
  modelo: (ou(l.modelo) ?? 'geral') as Reuniao['modelo'],
  erro: ou(l.erro),
  evento: json<Reuniao['evento']>(l.evento, null),
  criadaEm: n(l.criada_em),
})

const paraTrecho = (l: Linha): TrechoReuniao => ({
  id: s(l.id),
  reuniaoId: s(l.reuniao_id),
  quem: s(l.quem) as LadoDaFala,
  inicioMs: n(l.inicio_ms),
  fimMs: n(l.fim_ms),
  texto: s(l.texto),
})

const paraAgendada = (l: Linha): MensagemAgendada => ({
  id: s(l.id),
  workspaceId: s(l.workspace_id),
  conversaId: s(l.conversa_id),
  threadId: ou(l.thread_id),
  pessoaId: s(l.pessoa_id),
  texto: s(l.texto),
  quando: n(l.quando),
  estado: s(l.estado) as MensagemAgendada['estado'],
  motivo: ou(l.motivo),
  mensagemId: ou(l.mensagem_id),
  criadoEm: n(l.criado_em),
  enviadaEm: l.enviada_em === null || l.enviada_em === undefined ? null : n(l.enviada_em),
})

const paraExecucao = (l: Linha): Execucao => ({
  id: s(l.id),
  workspaceId: s(l.workspace_id),
  agenteId: s(l.agente_id),
  conversaId: ou(l.conversa_id),
  threadId: ou(l.thread_id),
  tarefaId: ou(l.tarefa_id),
  rotinaId: ou(l.rotina_id),
  pessoaId: ou(l.pessoa_id),
  pedido: s(l.pedido),
  titulo: s(l.titulo),
  estado: s(l.estado) as EstadoExecucao,
  passos: json<Passo[]>(l.passos, []),
  tokensEntrada: n(l.tokens_entrada),
  tokensSaida: n(l.tokens_saida),
  erro: ou(l.erro),
  delegacaoId: ou(l.delegacao_id),
  tentativas: n(l.tentativas),
  tentarEm: ou(l.tentar_em),
  provedor: ou(l.provedor) as Provedor | null,
  modelo: ou(l.modelo),
  contaId: ou(l.conta_id),
  ...(n(l.segundo_plano) ? { segundoPlano: true } : {}),
  criadoEm: n(l.criado_em),
  atualizadoEm: n(l.atualizado_em),
})

const paraEventoEntrada = (l: Linha): EventoEntrada => ({
  id: s(l.id),
  workspaceId: s(l.workspace_id),
  agenteId: s(l.agente_id),
  tipo: s(l.tipo) as EventoEntrada['tipo'],
  chave: ou(l.chave),
  conversaId: ou(l.conversa_id),
  threadId: ou(l.thread_id),
  pessoaId: ou(l.pessoa_id),
  tarefaId: ou(l.tarefa_id),
  rotinaId: ou(l.rotina_id),
  texto: s(l.texto),
  titulo: s(l.titulo),
  estado: s(l.estado) as EventoEntrada['estado'],
  execucaoId: ou(l.execucao_id),
  prontoEm: n(l.pronto_em),
  criadoEm: n(l.criado_em),
})

const paraDelegacao = (l: Linha): Delegacao => ({
  id: s(l.id),
  workspaceId: s(l.workspace_id),
  deAgenteId: s(l.de_agente_id),
  paraAgenteId: s(l.para_agente_id),
  origemExecucaoId: s(l.origem_execucao_id),
  chamadaId: s(l.chamada_id),
  execucaoId: ou(l.execucao_id),
  conversaId: ou(l.conversa_id),
  pedido: s(l.pedido),
  contexto: s(l.contexto),
  espera: Boolean(l.espera),
  estado: s(l.estado) as EstadoDelegacao,
  resultado: s(l.resultado),
  erro: ou(l.erro),
  profundidade: n(l.profundidade),
  cadeia: json<Id[]>(l.cadeia, []),
  prazoEm: n(l.prazo_em),
  criadoEm: n(l.criado_em),
  atualizadoEm: n(l.atualizado_em),
})

/**
 * Versão de um pedido de ok: impressão do que a pessoa vê e do que vai rodar. Se o pedido
 * mudar (ferramenta, argumentos, título, resumo, risco ou se volta), a versão muda e a decisão
 * dada sobre a versão velha não vale (#533).
 */
function versaoDaAprovacao(l: Linha) {
  return createHash('sha256')
    .update(
      JSON.stringify([
        s(l.ferramenta),
        s(l.argumentos),
        s(l.titulo),
        s(l.resumo),
        s(l.risco),
        Boolean(l.irreversivel),
      ]),
    )
    .digest('hex')
    .slice(0, 16)
}

const paraAprovacao = (l: Linha): Aprovacao & { chamadaId: string } => ({
  id: s(l.id),
  versao: versaoDaAprovacao(l),
  workspaceId: s(l.workspace_id),
  execucaoId: s(l.execucao_id),
  agenteId: s(l.agente_id),
  conversaId: ou(l.conversa_id),
  ferramenta: s(l.ferramenta),
  argumentos: json(l.argumentos, {}),
  chamadaId: s(l.chamada_id),
  titulo: s(l.titulo),
  resumo: s(l.resumo),
  risco: s(l.risco) as Aprovacao['risco'],
  motivo: s(l.motivo),
  liberavel: l.liberavel === undefined ? true : Boolean(l.liberavel),
  irreversivel: Boolean(l.irreversivel),
  decididaMetodo: l.decidida_metodo ? (s(l.decidida_metodo) as MetodoDecisao) : null,
  segurouMs: l.segurou_ms == null ? null : Number(l.segurou_ms),
  estado: s(l.estado) as Aprovacao['estado'],
  decididaPor: ou(l.decidida_por),
  decididaEm: ou(l.decidida_em),
  decididaOnde: l.decidida_onde ? (s(l.decidida_onde) as LugarDecisao) : null,
  expiradaEm: l.estado === 'expirada' && l.decidida_em != null ? n(l.decidida_em) : null,
  resposta: ou(l.resposta),
  criadoEm: n(l.criado_em),
})

const paraMudanca = (l: Linha): Mudanca => ({
  id: s(l.id),
  workspaceId: s(l.workspace_id),
  alvoTipo: s(l.alvo_tipo) as Mudanca['alvoTipo'],
  alvoId: s(l.alvo_id),
  alvoNome: s(l.alvo_nome),
  acao: s(l.acao) as Mudanca['acao'],
  antes: l.antes == null ? null : json<Record<string, unknown>>(l.antes, {}),
  depois: json<Record<string, unknown>>(l.depois, {}),
  autorTipo: s(l.autor_tipo) as Mudanca['autorTipo'],
  autorId: ou(l.autor_id),
  emNomeDe: ou(l.em_nome_de),
  execucaoId: ou(l.execucao_id),
  propostaId: ou(l.proposta_id),
  motivo: s(l.motivo),
  desfeitaEm: l.desfeita_em == null ? null : n(l.desfeita_em),
  desfeitaPor: ou(l.desfeita_por),
  criadoEm: n(l.criado_em),
})

const paraProposta = (l: Linha): Proposta => ({
  id: s(l.id),
  workspaceId: s(l.workspace_id),
  agenteId: s(l.agente_id),
  execucaoId: ou(l.execucao_id),
  conversaId: ou(l.conversa_id),
  titulo: s(l.titulo),
  porque: s(l.porque),
  itens: json<ItemGestao[]>(l.itens, []),
  estado: s(l.estado) as Proposta['estado'],
  decididaPor: ou(l.decidida_por),
  decididaEm: l.decidida_em == null ? null : n(l.decidida_em),
  erro: ou(l.erro),
  criadoEm: n(l.criado_em),
})

const paraEfeito = (l: Linha): Efeito => ({
  id: s(l.id),
  execucaoId: s(l.execucao_id),
  chamadaId: s(l.chamada_id),
  ferramenta: s(l.ferramenta),
  estado: s(l.estado) as Efeito['estado'],
  resultado: s(l.resultado),
  criadoEm: n(l.criado_em),
  atualizadoEm: n(l.atualizado_em),
})

const DIA_MS = 86_400_000

const paraUsoDeConexao = (l: Linha): UsoDeConexao => ({
  id: s(l.id),
  conexaoId: s(l.conexao_id),
  ferramenta: s(l.ferramenta),
  titulo: s(l.titulo),
  agenteId: s(l.agente_id),
  execucaoId: s(l.execucao_id),
  conversaId: l.conversa_id == null ? null : s(l.conversa_id),
  nivel: s(l.nivel) === 'escrever' ? 'escrever' : 'ler',
  ok: n(l.ok) === 1,
  erro: l.erro == null ? null : s(l.erro),
  duracaoMs: n(l.duracao_ms),
  em: n(l.em),
})

const paraAcao = (l: Linha): AcaoDeReuniao => ({
  id: s(l.id),
  reuniaoId: s(l.reuniao_id),
  texto: s(l.texto),
  dono: l.dono == null ? null : s(l.dono),
  prazo: l.prazo == null ? null : s(l.prazo),
  feita: n(l.feita) === 1,
  tarefaId: l.tarefa_id == null ? null : s(l.tarefa_id),
  criadaEm: n(l.criada_em),
})

const paraAudioDeReuniao = (l: Linha): AudioDeReuniao => ({
  id: s(l.id),
  reuniaoId: s(l.reuniao_id),
  quem: s(l.quem) === 'eu' ? 'eu' : 'outros',
  inicioMs: n(l.inicio_ms),
  fimMs: n(l.fim_ms),
  tipo: s(l.tipo),
  estado: s(l.estado) as AudioDeReuniao['estado'],
  tentativas: n(l.tentativas),
  erro: l.erro == null ? null : s(l.erro),
  criadoEm: n(l.criado_em),
})

const paraTarefa = (l: Linha): Tarefa => ({
  id: s(l.id),
  workspaceId: s(l.workspace_id),
  numero: n(l.numero),
  titulo: s(l.titulo),
  descricao: s(l.descricao),
  estado: s(l.estado) as EstadoTarefa,
  agenteId: ou(l.agente_id),
  criadaPor: ou(l.criada_por),
  conversaId: ou(l.conversa_id),
  prazo: l.prazo === null || l.prazo === undefined ? null : n(l.prazo),
  prioridade: (s(l.prioridade) || 'normal') as Prioridade,
  arquivada: Boolean(l.arquivada),
  comentarios: json<ComentarioTarefa[]>(l.comentarios, []),
  plano: json<ItemPlano[]>(l.plano, []),
  progresso: json<RegistroProgresso[]>(l.progresso, []),
  provas: json<ProvaTarefa[]>(l.provas, []),
  continuar: l.continuar === undefined ? true : Boolean(l.continuar),
  voltas: l.voltas === undefined ? 0 : n(l.voltas),
  criadoEm: n(l.criado_em),
  atualizadoEm: n(l.atualizado_em),
})

/** Hash do segredo do endereço do webhook: o banco nunca guarda o segredo em texto. */
export const hashDoGatilho = (token: string) => createHash('sha256').update(token).digest('hex')

const paraRotina = (l: Linha): Rotina => ({
  id: s(l.id),
  workspaceId: s(l.workspace_id),
  agenteId: s(l.agente_id),
  nome: s(l.nome),
  quando: s(l.quando),
  instrucao: s(l.instrucao),
  conversaId: ou(l.conversa_id),
  ativa: Boolean(l.ativa),
  proximaEm: ou(l.proxima_em),
  ultimaEm: ou(l.ultima_em),
  ultimoEstado: ou(l.ultimo_estado),
  gatilho: (s(l.gatilho) || 'agenda') as Rotina['gatilho'],
  token: null,
  temEndereco: ou(l.token_hash) !== null,
  criadoEm: n(l.criado_em),
})

const paraEntrega = (l: Linha): Entrega => ({
  id: s(l.id),
  workspaceId: s(l.workspace_id),
  agenteId: s(l.agente_id),
  execucaoId: ou(l.execucao_id),
  titulo: s(l.titulo),
  formato: s(l.formato),
  caminho: s(l.caminho),
  tamanho: n(l.tamanho),
  fixada: Boolean(l.fixada),
  criadoEm: n(l.criado_em),
})

const paraConexao = (l: Linha): Conexao => ({
  id: s(l.id),
  workspaceId: s(l.workspace_id),
  app: s(l.app),
  nome: s(l.nome),
  slug: s(l.slug),
  transporte: s(l.transporte) as Conexao['transporte'],
  url: s(l.url),
  args: json(l.args, []),
  autenticacao: s(l.autenticacao) as Conexao['autenticacao'],
  estado: s(l.estado) as Conexao['estado'],
  erro: ou(l.erro),
  ferramentas: json(l.ferramentas, []),
  cabecalhos: json(l.cabecalhos, []),
  criadoEm: n(l.criado_em),
  atualizadoEm: n(l.atualizado_em),
})

const paraMemoria = (l: Linha): Memoria => ({
  id: s(l.id),
  workspaceId: s(l.workspace_id),
  agenteId: s(l.agente_id),
  texto: s(l.texto),
  origem: s(l.origem) as Memoria['origem'],
  estado: s(l.estado) as Memoria['estado'],
  criadoEm: n(l.criado_em),
})

const paraHabilidade = (l: Linha): Habilidade => ({
  id: s(l.id),
  workspaceId: s(l.workspace_id),
  agenteId: ou(l.agente_id),
  nome: s(l.nome),
  titulo: s(l.titulo),
  descricao: s(l.descricao),
  instrucao: s(l.instrucao),
  estado: s(l.estado) === 'proposta' ? 'proposta' : 'ativa',
  versao: n(l.versao) || 1,
  usos: n(l.usos),
  criadoEm: n(l.criado_em),
  atualizadoEm: n(l.atualizado_em),
})

const paraPagina = (l: Linha): PaginaWiki => ({
  id: s(l.id),
  workspaceId: s(l.workspace_id),
  slug: s(l.slug),
  titulo: s(l.titulo),
  corpo: s(l.corpo),
  autorTipo: s(l.autor_tipo) as PaginaWiki['autorTipo'],
  autorId: ou(l.autor_id),
  editorTipo: s(l.editor_tipo) as PaginaWiki['editorTipo'],
  editorId: ou(l.editor_id),
  fixada: Boolean(l.fixada),
  tipo: s(l.tipo) || 'nota',
  resumo: s(l.resumo),
  tags: json<string[]>(l.tags, []),
  setorId: ou(l.setor_id),
  estado: (s(l.estado) || 'ativa') as PaginaWiki['estado'],
  revisadaEm: n(l.revisada_em),
  proposta: json<PaginaWiki['proposta']>(l.proposta, null),
  criadoEm: n(l.criado_em),
  atualizadoEm: n(l.atualizado_em),
})

const paraMaquina = (l: Linha): Maquina => ({
  id: s(l.id),
  workspaceId: s(l.workspace_id),
  nome: s(l.nome),
  tipo: s(l.tipo) as Maquina['tipo'],
  estado: s(l.estado) as Maquina['estado'],
  sistema: json<Maquina['sistema']>(l.sistema, null),
  ultimoSinal: l.ultimo_sinal === null ? null : n(l.ultimo_sinal),
  erro: ou(l.erro),
  nuvem: json<Maquina['nuvem']>(l.nuvem, null),
  criadoEm: n(l.criado_em),
})

const paraIntegracao = (l: Linha): Integracao => ({
  id: s(l.id),
  workspaceId: s(l.workspace_id),
  nome: s(l.nome),
  descricao: s(l.descricao),
  canais: json(l.canais, []),
  prefixo: s(l.prefixo),
  criadoPor: ou(l.criado_por),
  criadoEm: n(l.criado_em),
  usadaEm: l.usada_em == null ? null : n(l.usada_em),
  revogadaEm: l.revogada_em == null ? null : n(l.revogada_em),
})

const paraContaIa = (l: Linha): ContaIa => ({
  id: s(l.id),
  workspaceId: s(l.workspace_id),
  provedor: s(l.provedor) as ContaIa['provedor'],
  apelido: s(l.apelido),
  email: s(l.email),
  plano: s(l.plano),
  ordem: n(l.ordem),
  estado: s(l.estado) as EstadoContaIa,
  limiteAte: l.limite_ate == null ? null : n(l.limite_ate),
  ultimos4: s(l.ultimos4),
  ...(s(l.endereco_base)
    ? { runtime: s(l.runtime) as RuntimeLocal | '', enderecoBase: s(l.endereco_base), modelo: s(l.modelo) }
    : {}),
  criadoPor: l.criado_por == null ? null : s(l.criado_por),
  criadoEm: n(l.criado_em),
  atualizadoEm: n(l.atualizado_em),
  removidaEm: l.removida_em == null ? null : n(l.removida_em),
  motivo: l.motivo == null ? null : s(l.motivo),
})

const paraItemCofre = (l: Linha): ItemCofre => ({
  id: s(l.id),
  workspaceId: s(l.workspace_id),
  tipo: s(l.tipo) as ItemCofre['tipo'],
  nome: s(l.nome),
  site: s(l.site),
  usuario: s(l.usuario),
  descricao: s(l.descricao),
  agentes: json<string[] | null>(l.agentes, null),
  criadoPor: ou(l.criado_por),
  criadoEm: n(l.criado_em),
  atualizadoEm: n(l.atualizado_em),
  usadoEm: l.usado_em === null ? null : n(l.usado_em),
  expiraEm: l.expira_em === null || l.expira_em === undefined ? null : n(l.expira_em),
})

const paraEvento = (l: Linha): Evento => ({
  id: s(l.id),
  workspaceId: s(l.workspace_id),
  tipo: s(l.tipo),
  atorTipo: s(l.ator_tipo) as Evento['atorTipo'],
  atorId: ou(l.ator_id),
  iniciador: (ou(l.iniciador) ?? 'nao_registrado') as Evento['iniciador'],
  iniciadorId: ou(l.iniciador_id),
  resumo: s(l.resumo),
  dados: json(l.dados, {}),
  criadoEm: n(l.criado_em),
})

/**
 * O banco do broto.chat: um arquivo SQLite e os repositórios em cima dele. Use `:memory:`
 * nos testes.
 */
const paraVigia = (l: Record<string, unknown>): Vigia => ({
  id: s(l.id),
  workspaceId: s(l.workspace_id),
  agenteId: s(l.agente_id),
  conversaId: ou(l.conversa_id),
  threadId: ou(l.thread_id),
  pessoaId: ou(l.pessoa_id),
  tipo: s(l.tipo) as Vigia['tipo'],
  alvo: json<Record<string, unknown>>(l.alvo, {}),
  motivo: s(l.motivo),
  estado: s(l.estado) as Vigia['estado'],
  proximaEm: n(l.proxima_em),
  expiraEm: n(l.expira_em),
  criadoEm: n(l.criado_em),
  disparouEm: l.disparou_em == null ? null : n(l.disparou_em),
})

export class Banco {
  readonly sql: Database

  constructor(caminho = ':memory:') {
    this.sql = new Database(caminho, { create: true, strict: true })
    this.sql.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;')
    this.migra()
    this.guardaTokensDeGatilho()
    if (caminho !== ':memory:' && !caminho.startsWith('file:')) {
      // Só o dono lê o banco e seus arquivos auxiliares do WAL (#137).
      for (const sufixo of ['', '-wal', '-shm']) {
        if (existsSync(caminho + sufixo)) chmodSync(caminho + sufixo, 0o600)
      }
    }
  }

  private migra() {
    const versao = (this.sql.query('PRAGMA user_version').get() as { user_version: number }).user_version
    for (let i = versao; i < MIGRACOES.length; i++) {
      this.sql.transaction(() => {
        this.sql.exec(MIGRACOES[i] as string)
        this.sql.exec(`PRAGMA user_version = ${i + 1}`)
      })()
    }
  }

  /** Troca o segredo do webhook que ainda está em texto pelo hash: a URL antiga segue valendo. */
  private guardaTokensDeGatilho() {
    const velhos = this.todos('SELECT id, token FROM rotinas WHERE token IS NOT NULL')
    if (velhos.length === 0) return
    this.sql.transaction(() => {
      for (const l of velhos)
        this.roda(
          'UPDATE rotinas SET token_hash = ?, token = NULL WHERE id = ?',
          hashDoGatilho(s(l.token)),
          s(l.id),
        )
    })()
  }

  private um(q: string, ...p: unknown[]) {
    return this.sql.query(q).get(...(p as never[])) as Linha | null
  }
  private todos(q: string, ...p: unknown[]) {
    return this.sql.query(q).all(...(p as never[])) as Linha[]
  }
  private roda(q: string, ...p: unknown[]) {
    return this.sql.query(q).run(...(p as never[]))
  }

  fecha() {
    this.sql.close()
  }

  // ---- pessoas e sessões

  criaPessoa(email: string, nome: string, senhaHash: string): Pessoa {
    const p = { id: novoId(), email: email.trim().toLowerCase(), nome: nome.trim(), criadoEm: Date.now() }
    this.roda(
      'INSERT INTO pessoas (id, email, nome, senha_hash, criado_em) VALUES (?, ?, ?, ?, ?)',
      p.id,
      p.email,
      p.nome,
      senhaHash,
      p.criadoEm,
    )
    return this.paraPessoa({ ...p, criado_em: p.criadoEm, idioma: 'pt-BR' })
  }

  pessoaPorEmail(email: string) {
    const l = this.um('SELECT * FROM pessoas WHERE email = ?', email.trim().toLowerCase())
    return l
      ? {
          ...this.paraPessoa(l),
          senhaHash: s(l.senha_hash),
          totp: ou<string>(l.totp),
          totpUltimoPasso: ou<number>(l.totp_ultimo_passo),
        }
      : null
  }

  /** A primeira pessoa do servidor: a dona deste computador no modo sem senha. */
  pessoaMaisAntiga(): Pessoa | null {
    const l = this.um('SELECT * FROM pessoas ORDER BY criado_em ASC, id ASC LIMIT 1')
    return l ? this.paraPessoa(l) : null
  }

  /** Senha, segredo do autenticador e o resto da pessoa (para quem confere a entrada). */
  credenciais(id: Id) {
    const l = this.um('SELECT * FROM pessoas WHERE id = ?', id)
    return l
      ? {
          ...this.paraPessoa(l),
          senhaHash: s(l.senha_hash),
          totp: ou<string>(l.totp),
          totpUltimoPasso: ou<number>(l.totp_ultimo_passo),
        }
      : null
  }

  atualizaPessoa(
    id: Id,
    d: { nome?: string; foto?: string | null; idioma?: Idioma; senhaHash?: string; totp?: string | null },
  ) {
    const sets: string[] = []
    const vals: unknown[] = []
    const col: Record<string, string> = {
      nome: 'nome',
      foto: 'foto',
      idioma: 'idioma',
      senhaHash: 'senha_hash',
      totp: 'totp',
    }
    for (const [k, v] of Object.entries(d)) {
      if (v === undefined || !col[k]) continue
      sets.push(`${col[k]} = ?`)
      vals.push(v)
    }
    // segredo novo ou desligado: o passo usado antes não vale mais
    if (d.totp !== undefined) sets.push('totp_ultimo_passo = NULL')
    if (sets.length) this.roda(`UPDATE pessoas SET ${sets.join(', ')} WHERE id = ?`, ...vals, id)
    return this.pessoa(id)
  }

  /**
   * Gasta um passo TOTP: só grava se for depois do último aceito. Devolve false quando o código
   * já foi usado (outro pedido chegou antes), de forma atômica.
   */
  gastaPassoTotp(id: Id, passo: number): boolean {
    const r = this.roda(
      'UPDATE pessoas SET totp_ultimo_passo = ? WHERE id = ? AND (totp_ultimo_passo IS NULL OR totp_ultimo_passo < ?)',
      passo,
      id,
      passo,
    )
    return r.changes > 0
  }

  pessoa(id: Id): Pessoa | null {
    const l = this.um('SELECT * FROM pessoas WHERE id = ?', id)
    return l ? this.paraPessoa(l) : null
  }

  private paraPessoa(l: Linha): Pessoa {
    return {
      id: s(l.id),
      email: s(l.email),
      nome: s(l.nome),
      foto: ou<string>(l.foto),
      idioma: (ou<string>(l.idioma) ?? 'pt-BR') as Idioma,
      doisFatores: Boolean(l.totp),
      criadoEm: n(l.criado_em),
    }
  }

  contaPessoas() {
    return n(this.um('SELECT count(*) AS c FROM pessoas')?.c)
  }

  criaSessao(
    tokenHash: string,
    pessoaId: Id,
    duracaoMs: number,
    tipo: 'navegador' | 'token' = 'navegador',
    nome = '',
  ) {
    const agora = Date.now()
    this.roda(
      'INSERT INTO sessoes (token_hash, pessoa_id, expira_em, criado_em, tipo, nome, usado_em) VALUES (?, ?, ?, ?, ?, ?, ?)',
      tokenHash,
      pessoaId,
      agora + duracaoMs,
      agora,
      tipo,
      nome.slice(0, 120),
      agora,
    )
  }

  pessoaDaSessao(tokenHash: string, tipo: 'navegador' | 'token' = 'navegador'): Pessoa | null {
    const agora = Date.now()
    const l = this.um(
      `SELECT p.*, s.usado_em AS s_usado FROM sessoes s JOIN pessoas p ON p.id = s.pessoa_id
        WHERE s.token_hash = ? AND s.tipo = ? AND s.expira_em > ?`,
      tokenHash,
      tipo,
      agora,
    )
    if (!l) return null
    // marca o uso no máximo uma vez por minuto, para não escrever a cada pedido
    if (n(l.s_usado) < agora - 60_000)
      this.roda('UPDATE sessoes SET usado_em = ? WHERE token_hash = ?', agora, tokenHash)
    return this.paraPessoa(l)
  }

  apagaSessao(tokenHash: string) {
    this.roda('DELETE FROM sessoes WHERE token_hash = ?', tokenHash)
  }

  /** Sessões abertas e tokens de uma pessoa; o id é o começo do hash (nunca o token). */
  sessoesDe(pessoaId: Id, atualHash: string | null): Sessao[] {
    return this.todos(
      'SELECT * FROM sessoes WHERE pessoa_id = ? AND expira_em > ? ORDER BY coalesce(usado_em, criado_em) DESC',
      pessoaId,
      Date.now(),
    ).map((l) => ({
      id: s(l.token_hash).slice(0, 16),
      tipo: (s(l.tipo) || 'navegador') as Sessao['tipo'],
      nome: s(l.nome),
      criadoEm: n(l.criado_em),
      usadoEm: l.usado_em === null || l.usado_em === undefined ? null : n(l.usado_em),
      expiraEm: s(l.tipo) === 'token' ? null : n(l.expira_em),
      atual: s(l.token_hash) === atualHash,
    }))
  }

  /** Fecha uma sessão ou apaga um token pelo id curto; só da própria pessoa. */
  fechaSessaoPorId(pessoaId: Id, id: string) {
    const r = this.sql
      .query('DELETE FROM sessoes WHERE pessoa_id = ? AND substr(token_hash, 1, 16) = ?')
      .run(pessoaId, id)
    return r.changes > 0
  }

  /** Apaga os tokens pessoais da pessoa; devolve quantos eram. */
  apagaTokens(pessoaId: Id): number {
    return this.roda("DELETE FROM sessoes WHERE pessoa_id = ? AND tipo = 'token'", pessoaId).changes
  }

  contaTokens(pessoaId: Id): number {
    return n(
      this.um(
        "SELECT count(*) AS c FROM sessoes WHERE pessoa_id = ? AND tipo = 'token' AND expira_em > ?",
        pessoaId,
        Date.now(),
      )?.c,
    )
  }

  /** Fecha as outras sessões do navegador (depois de trocar a senha, por exemplo). */
  fechaOutrasSessoes(pessoaId: Id, manterHash: string | null) {
    this.roda(
      "DELETE FROM sessoes WHERE pessoa_id = ? AND tipo = 'navegador' AND token_hash != ?",
      pessoaId,
      manterHash ?? '',
    )
  }

  // ---- convites

  criaConvite(d: Pick<Convite, 'workspaceId' | 'email' | 'cargo' | 'criadoPor'>): Convite {
    const c: Convite = {
      ...d,
      email: d.email.trim().toLowerCase(),
      id: novoId(),
      token: Buffer.from(crypto.getRandomValues(new Uint8Array(18))).toString('base64url'),
      criadoEm: Date.now(),
      aceitoEm: null,
    }
    this.roda(
      'INSERT INTO convites VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      c.id,
      c.workspaceId,
      c.email,
      c.cargo,
      c.token,
      c.criadoPor,
      c.criadoEm,
      null,
    )
    return c
  }

  private paraConvite(l: Linha): Convite {
    return {
      id: s(l.id),
      workspaceId: s(l.workspace_id),
      email: s(l.email),
      cargo: s(l.cargo) as Cargo,
      token: s(l.token),
      criadoPor: ou(l.criado_por),
      criadoEm: n(l.criado_em),
      aceitoEm: l.aceito_em === null || l.aceito_em === undefined ? null : n(l.aceito_em),
    }
  }

  convites(workspaceId: Id): Convite[] {
    return this.todos(
      'SELECT * FROM convites WHERE workspace_id = ? AND aceito_em IS NULL ORDER BY criado_em DESC',
      workspaceId,
    ).map((l) => this.paraConvite(l))
  }

  convitePorToken(token: string): Convite | null {
    const l = this.um('SELECT * FROM convites WHERE token = ? AND aceito_em IS NULL', token)
    return l ? this.paraConvite(l) : null
  }

  aceitaConvite(token: string, pessoaId: Id) {
    const c = this.convitePorToken(token)
    if (!c) return null
    this.adicionaMembro(c.workspaceId, pessoaId, c.cargo)
    this.roda('UPDATE convites SET aceito_em = ? WHERE id = ?', Date.now(), c.id)
    return c
  }

  apagaConvite(workspaceId: Id, id: Id) {
    this.roda('DELETE FROM convites WHERE workspace_id = ? AND id = ?', workspaceId, id)
  }

  // ---- preferências de cada pessoa no workspace

  preferencias(workspaceId: Id, pessoaId: Id): Preferencias {
    const l = this.um(
      'SELECT dados FROM preferencias WHERE workspace_id = ? AND pessoa_id = ?',
      workspaceId,
      pessoaId,
    )
    const d = json<Partial<Preferencias>>(l?.dados, {})
    return {
      notificacoes: {
        ...PREFERENCIAS_PADRAO.notificacoes,
        ...d.notificacoes,
        tipos: { ...PREFERENCIAS_PADRAO.notificacoes.tipos, ...d.notificacoes?.tipos },
      },
      conversas: { ...PREFERENCIAS_PADRAO.conversas, ...d.conversas },
    }
  }

  definePreferencias(workspaceId: Id, pessoaId: Id, p: Preferencias) {
    this.roda(
      `INSERT INTO preferencias VALUES (?, ?, ?)
        ON CONFLICT (workspace_id, pessoa_id) DO UPDATE SET dados = excluded.dados`,
      workspaceId,
      pessoaId,
      JSON.stringify(p),
    )
    return p
  }

  /** Quem do workspace quer aviso de um tipo (para e-mail). */
  quemQuerAviso(workspaceId: Id, tipo: keyof Preferencias['notificacoes']['tipos']) {
    return this.membros(workspaceId).filter((m) => {
      const p = this.preferencias(workspaceId, m.id)
      return p.notificacoes.email && p.notificacoes.tipos[tipo]
    })
  }

  // ---- workspaces e membros

  criaWorkspace(nome: string, donoId: Id): Workspace {
    const w: Workspace = {
      id: novoId(),
      nome: nome.trim(),
      criadoEm: Date.now(),
      // cada time nasce com um símbolo seu, nunca o Broto: a lista de workspaces fica legível
      ajustes: { ...AJUSTES_PADRAO, simbolo: simboloAleatorio() },
    }
    this.sql.transaction(() => {
      this.roda(
        'INSERT INTO workspaces VALUES (?, ?, ?, ?)',
        w.id,
        w.nome,
        JSON.stringify(w.ajustes),
        w.criadoEm,
      )
      this.roda(
        'INSERT INTO membros (workspace_id, pessoa_id, cargo, criado_em) VALUES (?, ?, ?, ?)',
        w.id,
        donoId,
        'dono',
        w.criadoEm,
      )
    })()
    return w
  }

  workspace(id: Id): Workspace | null {
    const l = this.um('SELECT * FROM workspaces WHERE id = ?', id)
    return l ? paraWorkspace(l) : null
  }

  // ---- SSO: contas ligadas e domínios provados (#688, ADR 0046)

  /**
   * A conta desta pessoa no SSO do workspace: `dona` quando foi criada por ele (SSO ou SCIM);
   * senão, ligada pela própria pessoa. `origem` e `sujeito` dizem qual identidade do provedor.
   */
  contaSso(workspaceId: Id, pessoaId: Id) {
    const l = this.um(
      'SELECT * FROM sso_contas WHERE workspace_id = ? AND pessoa_id = ?',
      workspaceId,
      pessoaId,
    )
    return l ? { origem: s(l.origem), sujeito: s(l.sujeito), dona: n(l.dona) === 1 } : null
  }

  /** Quem está ligado a esta identidade do provedor neste workspace. */
  pessoaDoSso(workspaceId: Id, origem: string, sujeito: string): Id | null {
    if (!origem || !sujeito) return null
    const l = this.um(
      'SELECT pessoa_id FROM sso_contas WHERE workspace_id = ? AND origem = ? AND sujeito = ?',
      workspaceId,
      origem,
      sujeito,
    )
    return l ? s(l.pessoa_id) : null
  }

  /** Liga (ou religa) a pessoa a uma identidade do provedor; `dona` nunca volta a falso. */
  ligaSso(workspaceId: Id, pessoaId: Id, d: { origem: string; sujeito: string; dona: boolean }) {
    this.sql.transaction(() => {
      // a mesma identidade não fica em duas contas
      this.roda(
        "UPDATE sso_contas SET origem = '', sujeito = '' WHERE workspace_id = ? AND origem = ? AND sujeito = ? AND pessoa_id <> ?",
        workspaceId,
        d.origem,
        d.sujeito,
        pessoaId,
      )
      this.roda(
        `INSERT INTO sso_contas (workspace_id, pessoa_id, origem, sujeito, dona, criado_em) VALUES (?, ?, ?, ?, ?, ?)
          ON CONFLICT (workspace_id, pessoa_id) DO UPDATE SET origem = excluded.origem,
          sujeito = excluded.sujeito, dona = max(dona, excluded.dona)`,
        workspaceId,
        pessoaId,
        d.origem,
        d.sujeito,
        d.dona ? 1 : 0,
        Date.now(),
      )
    })()
  }

  /** O registro TXT que prova o domínio (criado na primeira vez) e se já foi provado. */
  dominioSso(workspaceId: Id, dominio: string, tokenNovo: () => string) {
    const d = dominio.trim().toLowerCase()
    let l = this.um('SELECT * FROM sso_dominios WHERE workspace_id = ? AND dominio = ?', workspaceId, d)
    if (!l) {
      this.roda('INSERT INTO sso_dominios VALUES (?, ?, ?, NULL)', workspaceId, d, tokenNovo())
      l = this.um('SELECT * FROM sso_dominios WHERE workspace_id = ? AND dominio = ?', workspaceId, d)
    }
    return { dominio: d, token: s(l?.token), provado: ou<number>(l?.provado_em) !== null }
  }

  /** Marca o domínio como provado por este workspace; false se outro já provou. */
  provaDominioSso(workspaceId: Id, dominio: string): boolean {
    const d = dominio.trim().toLowerCase()
    const dono = this.donoDoDominioSso(d)
    if (dono && dono !== workspaceId) return false
    try {
      this.roda(
        'UPDATE sso_dominios SET provado_em = coalesce(provado_em, ?) WHERE workspace_id = ? AND dominio = ?',
        Date.now(),
        workspaceId,
        d,
      )
    } catch {
      // dois workspaces provaram ao mesmo tempo: o índice único deixa só o primeiro (#712)
      return false
    }
    return this.donoDoDominioSso(d) === workspaceId
  }

  /** Os domínios provados, para o servidor conferir de novo o registro TXT (#712). */
  dominiosProvadosSso(): { workspaceId: Id; dominio: string; token: string }[] {
    return this.todos(
      'SELECT workspace_id, dominio, token FROM sso_dominios WHERE provado_em IS NOT NULL',
    ).map((l) => ({ workspaceId: s(l.workspace_id), dominio: s(l.dominio), token: s(l.token) }))
  }

  /** Tira a prova do domínio (o registro sumiu); o token fica, então provar de novo é só conferir. */
  soltaProvaDominioSso(workspaceId: Id, dominio: string) {
    this.roda(
      'UPDATE sso_dominios SET provado_em = NULL WHERE workspace_id = ? AND dominio = ?',
      workspaceId,
      dominio.trim().toLowerCase(),
    )
  }

  /** O workspace que provou este domínio (um só). */
  donoDoDominioSso(dominio: string): Id | null {
    const l = this.um(
      'SELECT workspace_id FROM sso_dominios WHERE dominio = ? AND provado_em IS NOT NULL',
      dominio.trim().toLowerCase(),
    )
    return l ? s(l.workspace_id) : null
  }

  /** Solta os domínios que saíram dos ajustes (outro workspace pode provar). */
  soltaDominiosSso(workspaceId: Id, ficam: string[]) {
    const manter = new Set(ficam.map((x) => x.trim().toLowerCase()))
    for (const l of this.todos('SELECT dominio FROM sso_dominios WHERE workspace_id = ?', workspaceId))
      if (!manter.has(s(l.dominio)))
        this.roda(
          'DELETE FROM sso_dominios WHERE workspace_id = ? AND dominio = ?',
          workspaceId,
          s(l.dominio),
        )
  }

  /** Workspaces com SSO ligado (para achar o de um domínio de e-mail). */
  workspacesComSso(): Workspace[] {
    return this.todos("SELECT * FROM workspaces WHERE json_extract(ajustes, '$.sso.ativo') = 1").map(
      paraWorkspace,
    )
  }

  workspacesDe(pessoaId: Id): (Workspace & { cargo: Cargo })[] {
    return this.todos(
      'SELECT w.*, m.cargo FROM workspaces w JOIN membros m ON m.workspace_id = w.id WHERE m.pessoa_id = ? ORDER BY w.criado_em',
      pessoaId,
    ).map((l) => ({ ...paraWorkspace(l), cargo: s(l.cargo) as Cargo }))
  }

  todosWorkspaces(): Workspace[] {
    return this.todos('SELECT * FROM workspaces').map(paraWorkspace)
  }

  cargo(workspaceId: Id, pessoaId: Id): Cargo | null {
    const l = this.um(
      'SELECT cargo FROM membros WHERE workspace_id = ? AND pessoa_id = ?',
      workspaceId,
      pessoaId,
    )
    return l ? (s(l.cargo) as Cargo) : null
  }

  atualizaWorkspace(id: Id, dados: { nome?: string; ajustes?: Partial<AjustesWorkspace> }) {
    const w = this.workspace(id)
    if (!w) return null
    const nome = dados.nome?.trim() || w.nome
    const ajustes = { ...w.ajustes, ...dados.ajustes }
    this.roda('UPDATE workspaces SET nome = ?, ajustes = ? WHERE id = ?', nome, JSON.stringify(ajustes), id)
    return this.workspace(id)
  }

  membros(workspaceId: Id): MembroEquipe[] {
    return this.todos(
      'SELECT p.id, p.nome, p.email, m.cargo, m.cargos, m.setores, m.escopo FROM membros m JOIN pessoas p ON p.id = m.pessoa_id WHERE m.workspace_id = ? ORDER BY p.nome',
      workspaceId,
    ).map((l) => ({
      id: s(l.id),
      nome: s(l.nome),
      email: s(l.email),
      cargo: s(l.cargo) as Cargo,
      cargos: json<Id[]>(l.cargos, []),
      setores: json<Id[]>(l.setores, []),
      escopo: (ou(l.escopo) as Escopo | null) ?? null,
    }))
  }

  membro(workspaceId: Id, pessoaId: Id): MembroEquipe | null {
    return this.membros(workspaceId).find((m) => m.id === pessoaId) ?? null
  }

  /** Setores de que a pessoa faz parte e o que ela vê (null: o padrão do workspace). */
  mudaVisaoDoMembro(workspaceId: Id, pessoaId: Id, d: { setores?: Id[]; escopo?: Escopo | null }) {
    const m = this.membro(workspaceId, pessoaId)
    if (!m) return null
    this.roda(
      'UPDATE membros SET setores = ?, escopo = ? WHERE workspace_id = ? AND pessoa_id = ?',
      JSON.stringify([...new Set(d.setores ?? m.setores)]),
      d.escopo === undefined ? m.escopo : d.escopo,
      workspaceId,
      pessoaId,
    )
    return this.membro(workspaceId, pessoaId)
  }

  /** Os cargos do time que a pessoa tem. */
  mudaCargosDoMembro(workspaceId: Id, pessoaId: Id, cargos: Id[]) {
    this.roda(
      'UPDATE membros SET cargos = ? WHERE workspace_id = ? AND pessoa_id = ?',
      JSON.stringify([...new Set(cargos)]),
      workspaceId,
      pessoaId,
    )
  }

  // ---- cargos do time

  cargosTime(workspaceId: Id): CargoTime[] {
    return this.todos('SELECT * FROM cargos_time WHERE workspace_id = ? ORDER BY criado_em', workspaceId).map(
      paraCargoTime,
    )
  }

  cargoTime(id: Id): CargoTime | null {
    const l = this.um('SELECT * FROM cargos_time WHERE id = ?', id)
    return l ? paraCargoTime(l) : null
  }

  criaCargoTime(workspaceId: Id, d: Pick<CargoTime, 'nome' | 'cor' | 'descricao' | 'permissoes'>): CargoTime {
    const id = novoId()
    this.roda(
      'INSERT INTO cargos_time (id, workspace_id, nome, cor, descricao, permissoes, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?)',
      id,
      workspaceId,
      d.nome.trim(),
      d.cor,
      d.descricao,
      JSON.stringify(d.permissoes),
      Date.now(),
    )
    return this.cargoTime(id) as CargoTime
  }

  atualizaCargoTime(id: Id, d: Partial<Pick<CargoTime, 'nome' | 'cor' | 'descricao' | 'permissoes'>>) {
    const c = this.cargoTime(id)
    if (!c) return null
    this.roda(
      'UPDATE cargos_time SET nome = ?, cor = ?, descricao = ?, permissoes = ? WHERE id = ?',
      d.nome?.trim() || c.nome,
      d.cor ?? c.cor,
      d.descricao ?? c.descricao,
      JSON.stringify(d.permissoes ?? c.permissoes),
      id,
    )
    return this.cargoTime(id)
  }

  /** Apaga o cargo e tira ele de quem tinha. */
  apagaCargoTime(workspaceId: Id, id: Id) {
    for (const m of this.membros(workspaceId))
      if (m.cargos.includes(id))
        this.mudaCargosDoMembro(
          workspaceId,
          m.id,
          m.cargos.filter((x) => x !== id),
        )
    this.roda('DELETE FROM cargos_time WHERE id = ?', id)
  }

  // ---- setores

  setores(workspaceId: Id): Setor[] {
    return this.todos(
      'SELECT * FROM setores WHERE workspace_id = ? ORDER BY ordem, criado_em',
      workspaceId,
    ).map(paraSetor)
  }

  setor(id: Id): Setor | null {
    const l = this.um('SELECT * FROM setores WHERE id = ?', id)
    return l ? paraSetor(l) : null
  }

  criaSetor(workspaceId: Id, d: Pick<Setor, 'nome' | 'cor'> & Partial<Pick<Setor, 'responsavelId'>>): Setor {
    const id = novoId()
    const ordem = n(
      this.um('SELECT coalesce(max(ordem), -1) + 1 AS o FROM setores WHERE workspace_id = ?', workspaceId)?.o,
    )
    this.roda(
      'INSERT INTO setores (id, workspace_id, nome, cor, responsavel_id, ordem, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?)',
      id,
      workspaceId,
      d.nome.trim(),
      d.cor,
      d.responsavelId ?? null,
      ordem,
      Date.now(),
    )
    return this.setor(id) as Setor
  }

  atualizaSetor(
    id: Id,
    d: Partial<
      Pick<Setor, 'nome' | 'cor' | 'responsavelId' | 'substitutoId' | 'supervisorId' | 'ordem' | 'autonomia'>
    >,
  ) {
    const st = this.setor(id)
    if (!st) return null
    const v = { ...st, ...d }
    this.roda(
      'UPDATE setores SET nome = ?, cor = ?, responsavel_id = ?, substituto_id = ?, supervisor_id = ?, ordem = ?, autonomia = ? WHERE id = ?',
      v.nome.trim() || st.nome,
      v.cor,
      v.responsavelId,
      v.substitutoId,
      v.supervisorId,
      v.ordem,
      JSON.stringify(v.autonomia),
      id,
    )
    return this.setor(id)
  }

  /** Apaga o setor: os agentes dele ficam sem setor. */
  apagaSetor(id: Id) {
    this.roda('UPDATE agentes SET setor_id = NULL WHERE setor_id = ?', id)
    this.roda('DELETE FROM setores WHERE id = ?', id)
  }

  /**
   * Cópia de um banco em arquivo sem migrar nem escrever nele: abre só para leitura e faz
   * `VACUUM INTO`. É o que a cópia noturna da VPS usa, com o servidor ligado (#456). Falha se a
   * origem não existe, em vez de criar um banco vazio.
   */
  static copiaDe(origem: string, destino: string) {
    if (!existsSync(origem)) throw new Error(`banco não encontrado: ${origem}`)
    const sql = new Database(origem, { readonly: true })
    try {
      sql.run(`VACUUM INTO '${destino.replaceAll("'", "''")}'`)
    } finally {
      sql.close()
    }
  }

  /**
   * Guarda um estado do servidor direto no arquivo, sem abrir o Banco (sem migração): o comando de
   * cópia da VPS registra a cópia da noite assim, com o servidor ligado ou não. Banco de uma versão
   * sem a tabela fica como está.
   */
  static defineEstadoNoArquivo(arquivo: string, chave: string, valor: unknown, em = Date.now()) {
    const sql = new Database(arquivo)
    try {
      sql.exec('PRAGMA busy_timeout = 5000')
      const tem = sql
        .query("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'servidor_estado'")
        .get()
      if (!tem) return false
      sql
        .query(
          `INSERT INTO servidor_estado (chave, valor, atualizado_em) VALUES (?, ?, ?)
           ON CONFLICT (chave) DO UPDATE SET valor = excluded.valor, atualizado_em = excluded.atualizado_em`,
        )
        .run(chave, JSON.stringify(valor), em)
      return true
    } finally {
      sql.close()
    }
  }

  /** Uma cópia consistente do banco inteiro num arquivo novo (o banco segue em uso). */
  copia(destino: string) {
    this.sql.run(`VACUUM INTO '${destino.replaceAll("'", "''")}'`)
  }

  /** Um valor do estado do servidor (cópia, versão instalada…), ou null se nunca foi guardado. */
  estadoServidor<T>(chave: string): { valor: T; em: number } | null {
    const l = this.um('SELECT valor, atualizado_em FROM servidor_estado WHERE chave = ?', chave)
    return l ? { valor: json<T>(l.valor, null as T), em: n(l.atualizado_em) } : null
  }

  defineEstadoServidor(chave: string, valor: unknown, em = Date.now()) {
    this.roda(
      `INSERT INTO servidor_estado (chave, valor, atualizado_em) VALUES (?, ?, ?)
       ON CONFLICT (chave) DO UPDATE SET valor = excluded.valor, atualizado_em = excluded.atualizado_em`,
      chave,
      JSON.stringify(valor),
      em,
    )
  }

  // ---- inscrições de Web Push (#478)

  /** Grava o aparelho; o mesmo endereço passa para quem inscreveu por último. */
  guardaPush(pessoaId: Id, i: { endpoint: string; p256dh: string; auth: string }) {
    this.roda(
      `INSERT INTO push_inscricoes (endpoint, pessoa_id, p256dh, auth, criado_em) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (endpoint) DO UPDATE SET pessoa_id = excluded.pessoa_id, p256dh = excluded.p256dh, auth = excluded.auth`,
      i.endpoint,
      pessoaId,
      i.p256dh,
      i.auth,
      Date.now(),
    )
  }

  pushDe(pessoaId: Id): { endpoint: string; p256dh: string; auth: string }[] {
    return this.todos('SELECT endpoint, p256dh, auth FROM push_inscricoes WHERE pessoa_id = ?', pessoaId).map(
      (l) => ({
        endpoint: s(l.endpoint),
        p256dh: s(l.p256dh),
        auth: s(l.auth),
      }),
    )
  }

  /** Sem `pessoaId` apaga de qualquer um (inscrição que o serviço de push disse estar morta). */
  apagaPush(endpoint: string, pessoaId?: Id) {
    if (pessoaId)
      this.roda('DELETE FROM push_inscricoes WHERE endpoint = ? AND pessoa_id = ?', endpoint, pessoaId)
    else this.roda('DELETE FROM push_inscricoes WHERE endpoint = ?', endpoint)
  }

  /** A pessoa já viu as notas desta versão? */
  notaVista(pessoaId: Id, versao: string): boolean {
    return !!this.um('SELECT 1 AS x FROM notas_vistas WHERE pessoa_id = ? AND versao = ?', pessoaId, versao)
  }

  marcaNotaVista(pessoaId: Id, versao: string, em = Date.now()) {
    this.roda(
      'INSERT INTO notas_vistas (pessoa_id, versao, visto_em) VALUES (?, ?, ?) ON CONFLICT DO NOTHING',
      pessoaId,
      versao,
      em,
    )
  }

  /** Quantas execuções estão trabalhando agora, em todos os workspaces. */
  trabalhando(): number {
    return n(this.um("SELECT count(*) AS n FROM execucoes WHERE estado IN ('rodando', 'na_fila')")?.n)
  }

  /** Execuções do mês com quem pediu, para somar o uso por pessoa. */
  execucoesDesde(workspaceId: Id, desde: number) {
    return this.todos(
      'SELECT agente_id, pessoa_id, estado, tokens_entrada, tokens_saida FROM execucoes WHERE workspace_id = ? AND criado_em >= ?',
      workspaceId,
      desde,
    ).map((l) => ({
      agenteId: s(l.agente_id),
      pessoaId: ou<Id>(l.pessoa_id),
      estado: s(l.estado) as EstadoExecucao,
      tokensEntrada: n(l.tokens_entrada),
      tokensSaida: n(l.tokens_saida),
    }))
  }

  adicionaMembro(workspaceId: Id, pessoaId: Id, cargo: Cargo) {
    this.roda(
      'INSERT OR IGNORE INTO membros (workspace_id, pessoa_id, cargo, criado_em) VALUES (?, ?, ?, ?)',
      workspaceId,
      pessoaId,
      cargo,
      Date.now(),
    )
  }

  mudaCargo(workspaceId: Id, pessoaId: Id, cargo: Cargo) {
    this.roda(
      'UPDATE membros SET cargo = ? WHERE workspace_id = ? AND pessoa_id = ?',
      cargo,
      workspaceId,
      pessoaId,
    )
  }

  removeMembro(workspaceId: Id, pessoaId: Id) {
    this.roda('DELETE FROM membros WHERE workspace_id = ? AND pessoa_id = ?', workspaceId, pessoaId)
  }

  /** O token de SCIM de um workspace: só o hash fica guardado. */
  defineTokenScim(workspaceId: Id, hash: string | null) {
    if (!hash) {
      this.roda('DELETE FROM scim_tokens WHERE workspace_id = ?', workspaceId)
      return
    }
    this.roda(
      'INSERT OR REPLACE INTO scim_tokens (workspace_id, hash, criado_em) VALUES (?, ?, ?)',
      workspaceId,
      hash,
      Date.now(),
    )
  }

  tokenScim(workspaceId: Id): { hash: string; criadoEm: number; usadoEm: number | null } | null {
    const l = this.um('SELECT * FROM scim_tokens WHERE workspace_id = ?', workspaceId)
    return l ? { hash: s(l.hash), criadoEm: n(l.criado_em), usadoEm: ou<number>(l.usado_em) } : null
  }

  usouTokenScim(workspaceId: Id) {
    this.roda('UPDATE scim_tokens SET usado_em = ? WHERE workspace_id = ?', Date.now(), workspaceId)
  }

  /**
   * Apaga a conta (LGPD, #635): sessões, tokens, preferências, ligações de SSO, visitas e
   * participações somem por cascata; o que guarda só o id da pessoa sem chave (gravações,
   * cartões, ações de cartão, escopos) é limpo aqui. Mensagens e trilha ficam com o id solto.
   */
  apagaPessoa(id: Id) {
    this.sql.transaction(() => {
      this.roda('DELETE FROM cartao_acoes WHERE pessoa_id = ?', id)
      this.roda('DELETE FROM cartoes WHERE pessoa_id = ?', id)
      this.roda('DELETE FROM gravacoes WHERE pessoa_id = ?', id)
      this.roda('UPDATE conversa_escopo SET pessoa_id = NULL WHERE pessoa_id = ?', id)
      this.roda('DELETE FROM pessoas WHERE id = ?', id)
    })()
  }

  apagaWorkspace(id: Id) {
    this.roda('DELETE FROM workspaces WHERE id = ?', id)
  }

  // ---- agentes

  criaAgente(
    workspaceId: Id,
    d: Pick<Agente, 'nome' | 'funcao' | 'cor' | 'instrucoes' | 'provedor' | 'modelo'> &
      Partial<
        Pick<
          Agente,
          | 'expressao'
          | 'esforco'
          | 'acessos'
          | 'responsavelId'
          | 'reserva'
          | 'setorId'
          | 'criadoPor'
          | 'chapeu'
        >
      >,
  ): Agente {
    const id = novoId()
    const agora = Date.now()
    this.roda(
      `INSERT INTO agentes (id, workspace_id, nome, funcao, cor, instrucoes, provedor, modelo, esforco, acessos,
        estado, estado_desde, responsavel_id, criado_em, reserva, expressao, setor_id, criado_por, chapeu)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'parado', ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      workspaceId,
      d.nome.trim(),
      d.funcao.trim(),
      d.cor,
      d.instrucoes,
      d.provedor,
      d.modelo,
      d.esforco ?? 'medio',
      JSON.stringify({ ...ACESSOS_PADRAO, ...d.acessos }),
      agora,
      d.responsavelId ?? null,
      agora,
      d.reserva ? JSON.stringify(d.reserva) : null,
      d.expressao ?? 'neutre',
      d.setorId ?? null,
      d.criadoPor ?? d.responsavelId ?? null,
      d.chapeu ?? 'nenhum',
    )
    return this.agente(id) as Agente
  }

  agente(id: Id): Agente | null {
    const l = this.um('SELECT * FROM agentes WHERE id = ?', id)
    return l ? paraAgente(l) : null
  }

  agentes(workspaceId: Id, incluiArquivados = false): Agente[] {
    return this.todos(
      `SELECT * FROM agentes WHERE workspace_id = ? ${incluiArquivados ? '' : 'AND arquivado = 0'} ORDER BY criado_em`,
      workspaceId,
    ).map(paraAgente)
  }

  agentePorNome(workspaceId: Id, nome: string): Agente | null {
    const l = this.um(
      'SELECT * FROM agentes WHERE workspace_id = ? AND lower(nome) = lower(?) AND arquivado = 0',
      workspaceId,
      nome,
    )
    return l ? paraAgente(l) : null
  }

  atualizaAgente(id: Id, d: Partial<Omit<Agente, 'id' | 'workspaceId' | 'criadoEm'>>): Agente | null {
    const colunas: Record<string, string> = {
      nome: 'nome',
      funcao: 'funcao',
      cor: 'cor',
      expressao: 'expressao',
      chapeu: 'chapeu',
      instrucoes: 'instrucoes',
      provedor: 'provedor',
      modelo: 'modelo',
      esforco: 'esforco',
      reserva: 'reserva',
      acessos: 'acessos',
      sempreAprovado: 'sempre_aprovado',
      autonomia: 'autonomia',
      estado: 'estado',
      estadoDesde: 'estado_desde',
      atividade: 'atividade',
      responsavelId: 'responsavel_id',
      setorId: 'setor_id',
      respondeA: 'responde_a',
      quemFala: 'quem_fala',
      maquinaId: 'maquina_id',
      pausado: 'pausado',
      somenteLocal: 'somente_local',
      modeloReserva: 'modelo_reserva',
      contaIaId: 'conta_ia_id',
      politicaTroca: 'politica_troca',
      limiteMensal: 'limite_mensal',
      limiteExecucoes: 'limite_execucoes',
      sitesLiberados: 'sites_liberados',
      arquivado: 'arquivado',
    }
    const sets: string[] = []
    const vals: unknown[] = []
    for (const [k, v] of Object.entries(d)) {
      const c = colunas[k]
      if (!c || v === undefined) continue
      sets.push(`${c} = ?`)
      vals.push(
        typeof v === 'object' && v !== null ? JSON.stringify(v) : typeof v === 'boolean' ? Number(v) : v,
      )
    }
    if (sets.length) this.roda(`UPDATE agentes SET ${sets.join(', ')} WHERE id = ?`, ...vals, id)
    return this.agente(id)
  }

  defineEstado(id: Id, estado: EstadoAgente, atividade = '') {
    this.roda(
      'UPDATE agentes SET estado = ?, estado_desde = ?, atividade = ? WHERE id = ?',
      estado,
      Date.now(),
      atividade,
      id,
    )
    return this.agente(id)
  }

  // ---- conversas

  criaConversa(
    workspaceId: Id,
    tipo: Conversa['tipo'],
    nome: string,
    participantes: Participante[],
    d: { descricao?: string; agenteId?: Id | null } = {},
  ) {
    const c: Conversa = {
      id: novoId(),
      workspaceId,
      tipo,
      nome: nome.trim(),
      descricao: d.descricao ?? '',
      agenteId: d.agenteId ?? null,
      criadoEm: Date.now(),
    }
    this.sql.transaction(() => {
      this.roda(
        'INSERT INTO conversas (id, workspace_id, tipo, nome, descricao, agente_id, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?)',
        c.id,
        workspaceId,
        tipo,
        c.nome,
        c.descricao,
        c.agenteId,
        c.criadoEm,
      )
      for (const p of participantes) this.adicionaParticipante(c.id, p)
    })()
    return c
  }

  adicionaParticipante(conversaId: Id, p: Participante) {
    this.roda('INSERT OR IGNORE INTO participantes VALUES (?, ?, ?)', conversaId, p.tipo, p.id)
  }

  removeParticipante(conversaId: Id, p: Participante) {
    this.roda(
      'DELETE FROM participantes WHERE conversa_id = ? AND tipo = ? AND ref_id = ?',
      conversaId,
      p.tipo,
      p.id,
    )
  }

  /** Os canais do workspace (para conferir nome repetido), sem olhar quem participa. */
  canais(workspaceId: Id): Conversa[] {
    return this.todos("SELECT * FROM conversas WHERE workspace_id = ? AND tipo = 'canal'", workspaceId).map(
      paraConversa,
    )
  }

  conversa(id: Id): Conversa | null {
    const l = this.um('SELECT * FROM conversas WHERE id = ?', id)
    return l ? paraConversa(l) : null
  }

  /** Agentes das conversas em que a pessoa está (uma consulta só, para a visibilidade). */
  agentesDasConversasDe(workspaceId: Id, pessoaId: Id): Id[] {
    return this.todos(
      `SELECT DISTINCT a.ref_id FROM participantes a JOIN participantes eu ON eu.conversa_id = a.conversa_id
       JOIN conversas c ON c.id = a.conversa_id
       WHERE c.workspace_id = ? AND eu.tipo = 'pessoa' AND eu.ref_id = ? AND a.tipo = 'agente'`,
      workspaceId,
      pessoaId,
    ).map((l) => s(l.ref_id))
  }

  participantes(conversaId: Id): Participante[] {
    return this.todos('SELECT tipo, ref_id FROM participantes WHERE conversa_id = ?', conversaId).map(
      (l) => ({
        tipo: s(l.tipo) as Participante['tipo'],
        id: s(l.ref_id),
      }),
    )
  }

  /** Conversas que a pessoa vê, com não lidas e a hora da última mensagem. */
  conversasDe(workspaceId: Id, pessoaId: Id): Conversa[] {
    return this.todos(
      `SELECT c.*,
        (SELECT max(criado_em) FROM mensagens m WHERE m.conversa_id = c.id AND m.thread_id IS NULL) AS ultima_em,
        (SELECT texto FROM mensagens m WHERE m.conversa_id = c.id AND m.thread_id IS NULL
          ORDER BY m.criado_em DESC LIMIT 1) AS previa_texto,
        (SELECT autor_tipo FROM mensagens m WHERE m.conversa_id = c.id AND m.thread_id IS NULL
          ORDER BY m.criado_em DESC LIMIT 1) AS previa_autor_tipo,
        (SELECT autor_id FROM mensagens m WHERE m.conversa_id = c.id AND m.thread_id IS NULL
          ORDER BY m.criado_em DESC LIMIT 1) AS previa_autor_id,
        (SELECT count(*) FROM mensagens m WHERE m.conversa_id = c.id AND m.thread_id IS NULL
          AND m.criado_em > coalesce((SELECT lida_em FROM leituras l WHERE l.conversa_id = c.id AND l.pessoa_id = ?), 0)
          AND NOT (m.autor_tipo = 'pessoa' AND m.autor_id = ?)) AS nao_lidas
      FROM conversas c
      WHERE c.workspace_id = ? AND EXISTS (
        SELECT 1 FROM participantes p WHERE p.conversa_id = c.id AND p.tipo = 'pessoa' AND p.ref_id = ?)
      ORDER BY c.tipo, c.nome`,
      pessoaId,
      pessoaId,
      workspaceId,
      pessoaId,
    ).map(paraConversa)
  }

  diretaComAgente(workspaceId: Id, pessoaId: Id, agenteId: Id): Conversa | null {
    const l = this.um(
      `SELECT c.* FROM conversas c JOIN participantes p ON p.conversa_id = c.id
       WHERE c.workspace_id = ? AND c.tipo = 'direta' AND c.rapida = 0 AND c.agente_id = ? AND p.tipo = 'pessoa' AND p.ref_id = ?`,
      workspaceId,
      agenteId,
      pessoaId,
    )
    return l ? paraConversa(l) : null
  }

  /** A Conversa rápida da pessoa neste workspace, achada pela marca (nunca pelo título). */
  conversaRapida(workspaceId: Id, pessoaId: Id): Conversa | null {
    const l = this.um(
      `SELECT c.* FROM conversas c JOIN participantes p ON p.conversa_id = c.id
       WHERE c.workspace_id = ? AND c.rapida = 1 AND p.tipo = 'pessoa' AND p.ref_id = ?
       ORDER BY c.criado_em LIMIT 1`,
      workspaceId,
      pessoaId,
    )
    return l ? paraConversa(l) : null
  }

  /** Cria a Conversa rápida (direta com o agente) já marcada. */
  criaConversaRapida(workspaceId: Id, pessoaId: Id, agente: Agente): Conversa {
    const c = this.criaConversa(
      workspaceId,
      'direta',
      'Conversa rápida',
      [
        { tipo: 'pessoa', id: pessoaId },
        { tipo: 'agente', id: agente.id },
      ],
      { agenteId: agente.id },
    )
    this.roda('UPDATE conversas SET rapida = 1 WHERE id = ?', c.id)
    return { ...c, rapida: true }
  }

  marcaLida(conversaId: Id, pessoaId: Id) {
    this.roda(
      'INSERT INTO leituras VALUES (?, ?, ?) ON CONFLICT (conversa_id, pessoa_id) DO UPDATE SET lida_em = excluded.lida_em',
      conversaId,
      pessoaId,
      Date.now(),
    )
  }

  atualizaConversa(
    id: Id,
    d: {
      nome?: string
      descricao?: string
      permissoes?: ExcecaoCanal[]
      arquivada?: boolean
      respostas?: Record<Id, ModoResposta>
    },
  ) {
    const c = this.conversa(id)
    if (!c) return null
    this.roda(
      'UPDATE conversas SET nome = ?, descricao = ?, permissoes = ?, arquivada = ?, respostas = ? WHERE id = ?',
      d.nome?.trim() || c.nome,
      d.descricao ?? c.descricao,
      JSON.stringify(d.permissoes ?? c.permissoes ?? []),
      (d.arquivada ?? c.arquivada) ? 1 : 0,
      JSON.stringify(d.respostas ?? c.respostas ?? {}),
      id,
    )
    return this.conversa(id)
  }

  apagaConversa(id: Id) {
    this.roda('DELETE FROM conversas WHERE id = ?', id)
  }

  // ---- escopo da Conversa (#294)

  /** Reduções desta conversa para o agente. null quando não deu para ler: vale o mais restrito. */
  reducoesConversa(conversaId: Id, agenteId: Id): ReducoesConversa | null {
    try {
      const linhas = this.todos(
        'SELECT grupo, acesso FROM conversa_escopo WHERE conversa_id = ? AND agente_id = ?',
        conversaId,
        agenteId,
      )
      return reducoesValidas(Object.fromEntries(linhas.map((l) => [s(l.grupo), s(l.acesso)])))
    } catch {
      return null
    }
  }

  reducaoConversa(
    conversaId: Id,
    agenteId: Id,
    grupo: string,
  ): { acesso: Acesso; anterior: Acesso | null; pessoaId: Id | null; criadoEm: number } | null {
    const l = this.um(
      'SELECT * FROM conversa_escopo WHERE conversa_id = ? AND agente_id = ? AND grupo = ?',
      conversaId,
      agenteId,
      grupo,
    )
    if (!l) return null
    return {
      acesso: s(l.acesso) as Acesso,
      anterior: ou(l.anterior) as Acesso | null,
      pessoaId: ou(l.pessoa_id),
      criadoEm: n(l.criado_em),
    }
  }

  /** Guarda a redução, lembrando a anterior (null: não havia) para o desfazer. */
  reduzConversa(conversaId: Id, agenteId: Id, grupo: string, acesso: Acesso, pessoaId: Id) {
    const antes = this.reducaoConversa(conversaId, agenteId, grupo)
    this.roda(
      `INSERT INTO conversa_escopo (conversa_id, agente_id, grupo, acesso, anterior, pessoa_id, criado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (conversa_id, agente_id, grupo)
       DO UPDATE SET acesso = excluded.acesso, anterior = excluded.anterior,
         pessoa_id = excluded.pessoa_id, criado_em = excluded.criado_em`,
      conversaId,
      agenteId,
      grupo,
      acesso,
      antes?.acesso ?? null,
      pessoaId,
      Date.now(),
    )
  }

  /** Volta a redução para a anterior (ou tira, se não havia). */
  voltaReducaoConversa(conversaId: Id, agenteId: Id, grupo: string) {
    const r = this.reducaoConversa(conversaId, agenteId, grupo)
    if (!r) return
    if (r.anterior)
      this.roda(
        'UPDATE conversa_escopo SET acesso = ?, anterior = NULL, pessoa_id = NULL, criado_em = 0 WHERE conversa_id = ? AND agente_id = ? AND grupo = ?',
        r.anterior,
        conversaId,
        agenteId,
        grupo,
      )
    else
      this.roda(
        'DELETE FROM conversa_escopo WHERE conversa_id = ? AND agente_id = ? AND grupo = ?',
        conversaId,
        agenteId,
        grupo,
      )
  }

  // ---- mensagens

  criaMensagem(
    d: Omit<Mensagem, 'id' | 'criadoEm' | 'partes' | 'threadId' | 'execucaoId'> &
      Partial<Pick<Mensagem, 'partes' | 'threadId' | 'execucaoId'>>,
  ): Mensagem {
    const m: Mensagem = {
      id: novoId(),
      conversaId: d.conversaId,
      threadId: d.threadId ?? null,
      autorTipo: d.autorTipo,
      autorId: d.autorId,
      texto: d.texto,
      partes: d.partes ?? [],
      execucaoId: d.execucaoId ?? null,
      criadoEm: Date.now(),
    }
    this.roda(
      'INSERT INTO mensagens VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      m.id,
      m.conversaId,
      m.threadId,
      m.autorTipo,
      m.autorId,
      m.texto,
      JSON.stringify(m.partes),
      m.execucaoId,
      m.criadoEm,
    )
    return m
  }

  /**
   * Busca nas mensagens que a pessoa vê (ADR 0067): todas as palavras, por prefixo, sem acento.
   * Mais novas primeiro. O trecho marca os achados entre \u0002 e \u0003.
   */
  buscaMensagens(
    workspaceId: Id,
    pessoaId: Id,
    consulta: string,
    o: { autorId?: Id; conversaId?: Id; limite?: number } = {},
  ): { mensagem: Mensagem; trecho: string }[] {
    const palavras = consulta
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((x) => x.length > 1)
      .slice(0, 12)
    if (!palavras.length) return []
    const filtros: string[] = []
    const args: unknown[] = []
    if (o.autorId) {
      filtros.push('AND m.autor_id = ?')
      args.push(o.autorId)
    }
    if (o.conversaId) {
      filtros.push('AND m.conversa_id = ?')
      args.push(o.conversaId)
    }
    return this.todos(
      `SELECT m.*, snippet(mensagens_busca, 0, char(2), char(3), '…', 16) AS trecho
       FROM mensagens_busca b JOIN mensagens m ON m.rowid = b.rowid
       JOIN conversas c ON c.id = m.conversa_id
       WHERE mensagens_busca MATCH ? AND c.workspace_id = ? AND m.autor_tipo != 'sistema'
         AND EXISTS (SELECT 1 FROM participantes p
                     WHERE p.conversa_id = m.conversa_id AND p.tipo = 'pessoa' AND p.ref_id = ?)
         ${filtros.join(' ')}
       ORDER BY m.criado_em DESC, m.rowid DESC LIMIT ?`,
      palavras.map((x) => `"${x}"*`).join(' '),
      workspaceId,
      pessoaId,
      ...args,
      Math.min(o.limite ?? 30, 100),
    ).map((l) => ({ mensagem: paraMensagem(l), trecho: s(l.trecho).replace(/\s+/g, ' ').trim() }))
  }

  /** Mensagens com enquete ainda aberta (ADR 0078), para fechar no prazo. */
  mensagensComEnqueteAberta(): Mensagem[] {
    return this.todos(
      `SELECT * FROM mensagens WHERE partes LIKE '%"tipo":"enquete"%' AND partes LIKE '%"fechada":false%'`,
    ).map(paraMensagem)
  }

  // ---- vigias (ADR 0080)

  criaVigia(v: Omit<Vigia, 'id' | 'estado' | 'criadoEm' | 'disparouEm'> & { tokenHash?: string }): Vigia {
    const id = novoId()
    this.roda(
      `INSERT INTO vigias (id, workspace_id, agente_id, conversa_id, thread_id, pessoa_id, tipo, alvo, motivo, estado,
         proxima_em, expira_em, token_hash, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'ativa', ?, ?, ?, ?)`,
      id,
      v.workspaceId,
      v.agenteId,
      v.conversaId,
      v.threadId,
      v.pessoaId,
      v.tipo,
      JSON.stringify(v.alvo),
      v.motivo,
      v.proximaEm,
      v.expiraEm,
      v.tokenHash ?? null,
      Date.now(),
    )
    return this.vigia(id) as Vigia
  }

  vigia(id: Id): Vigia | null {
    const l = this.um('SELECT * FROM vigias WHERE id = ?', id)
    return l ? paraVigia(l) : null
  }

  /** A vigia ativa de um link de gancho, pelo hash do token. */
  vigiaDoToken(tokenHash: string): Vigia | null {
    const l = this.um("SELECT * FROM vigias WHERE token_hash = ? AND estado = 'ativa'", tokenHash)
    return l ? paraVigia(l) : null
  }

  /** As vigias ativas que já devem ser conferidas. */
  vigiasVencidas(agora: number, limite = 100): Vigia[] {
    return this.todos(
      "SELECT * FROM vigias WHERE estado = 'ativa' AND proxima_em <= ? ORDER BY proxima_em LIMIT ?",
      agora,
      limite,
    ).map(paraVigia)
  }

  vigiasDoAgente(agenteId: Id, soAtivas = true): Vigia[] {
    return this.todos(
      `SELECT * FROM vigias WHERE agente_id = ? ${soAtivas ? "AND estado = 'ativa'" : ''} ORDER BY criado_em DESC LIMIT 50`,
      agenteId,
    ).map(paraVigia)
  }

  atualizaVigia(id: Id, d: Partial<Pick<Vigia, 'estado' | 'proximaEm' | 'alvo' | 'disparouEm'>>) {
    const campos: string[] = []
    const args: unknown[] = []
    if (d.estado) campos.push('estado = ?') && args.push(d.estado)
    if (d.proximaEm !== undefined) campos.push('proxima_em = ?') && args.push(d.proximaEm)
    if (d.alvo) campos.push('alvo = ?') && args.push(JSON.stringify(d.alvo))
    if (d.disparouEm !== undefined) campos.push('disparou_em = ?') && args.push(d.disparouEm)
    if (campos.length) this.roda(`UPDATE vigias SET ${campos.join(', ')} WHERE id = ?`, ...args, id)
    return this.vigia(id)
  }

  // ---- reuniões

  criaReuniao(
    d: Pick<Reuniao, 'workspaceId' | 'pessoaId' | 'titulo' | 'inicio' | 'evento'> &
      Partial<Pick<Reuniao, 'modelo' | 'notas' | 'serie'>>,
  ): Reuniao {
    const id = novoId()
    const notas = d.notas ?? ''
    this.roda(
      `INSERT INTO reunioes (id, workspace_id, pessoa_id, titulo, inicio, evento, criada_em, modelo, notas,
        notas_inicio, serie) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      d.pessoaId,
      d.titulo,
      d.inicio,
      d.evento ? JSON.stringify(d.evento) : null,
      Date.now(),
      d.modelo ?? 'geral',
      notas,
      notas,
      d.serie ?? null,
    )
    return this.reuniao(id) as Reuniao
  }

  reuniao(id: Id): Reuniao | null {
    const l = this.um('SELECT * FROM reunioes WHERE id = ?', id)
    return l ? paraReuniao(l) : null
  }

  /** As reuniões da pessoa no workspace, da mais nova para a mais antiga. */
  reunioesDa(workspaceId: Id, pessoaId: Id, limite = 200): Reuniao[] {
    return this.todos(
      'SELECT * FROM reunioes WHERE workspace_id = ? AND pessoa_id = ? ORDER BY inicio DESC LIMIT ?',
      workspaceId,
      pessoaId,
      limite,
    ).map(paraReuniao)
  }

  /** Reuniões num estado, de todos: na subida, as que ficaram gravando ou resumindo. */
  reunioesEm(estado: Reuniao['estado']): Reuniao[] {
    return this.todos('SELECT * FROM reunioes WHERE estado = ?', estado).map(paraReuniao)
  }

  mudaReuniao(
    id: Id,
    d: Partial<Pick<Reuniao, 'titulo' | 'fim' | 'estado' | 'notas' | 'resumo' | 'erro' | 'modelo'>>,
  ): Reuniao | null {
    const mapa = {
      titulo: 'titulo',
      fim: 'fim',
      estado: 'estado',
      notas: 'notas',
      resumo: 'resumo',
      erro: 'erro',
      modelo: 'modelo',
    } as const
    const campos: string[] = []
    const args: unknown[] = []
    for (const [k, col] of Object.entries(mapa)) {
      const v = d[k as keyof typeof d]
      if (v === undefined) continue
      campos.push(`${col} = ?`)
      args.push(v)
    }
    if (campos.length) this.roda(`UPDATE reunioes SET ${campos.join(', ')} WHERE id = ?`, ...args, id)
    return this.reuniao(id)
  }

  apagaReuniao(id: Id) {
    this.roda('DELETE FROM reunioes WHERE id = ?', id)
  }

  criaTrecho(d: Omit<TrechoReuniao, 'id'>): TrechoReuniao {
    const t = { id: novoId(), ...d }
    this.roda(
      'INSERT INTO reuniao_trechos (id, reuniao_id, quem, inicio_ms, fim_ms, texto) VALUES (?, ?, ?, ?, ?, ?)',
      t.id,
      t.reuniaoId,
      t.quem,
      t.inicioMs,
      t.fimMs,
      t.texto,
    )
    return t
  }

  trechosDa(reuniaoId: Id): TrechoReuniao[] {
    return this.todos(
      'SELECT * FROM reuniao_trechos WHERE reuniao_id = ? ORDER BY inicio_ms, quem',
      reuniaoId,
    ).map(paraTrecho)
  }

  apagaTrecho(id: Id) {
    this.roda('DELETE FROM reuniao_trechos WHERE id = ?', id)
  }

  mudaTextoDoTrecho(id: Id, texto: string) {
    this.roda('UPDATE reuniao_trechos SET texto = ? WHERE id = ?', texto, id)
  }

  // ---- ações (próximos passos) das reuniões

  /**
   * Troca as ações de uma reunião pelas do resumo novo, guardando o "feita" e a tarefa das que
   * continuam (mesmo texto).
   */
  trocaAcoesDaReuniao(
    r: Pick<Reuniao, 'id' | 'workspaceId' | 'pessoaId'>,
    acoes: { texto: string; dono: string | null; prazo: string | null; feita: boolean }[],
  ): AcaoDeReuniao[] {
    const antes = new Map(this.acoesDaReuniao(r.id).map((a) => [a.texto.toLowerCase(), a]))
    this.roda('DELETE FROM reuniao_acoes WHERE reuniao_id = ?', r.id)
    const agora = Date.now()
    for (const [ordem, a] of acoes.entries()) {
      const velha = antes.get(a.texto.toLowerCase())
      this.roda(
        `INSERT INTO reuniao_acoes (id, reuniao_id, workspace_id, pessoa_id, texto, dono, prazo, feita, tarefa_id,
          ordem, criada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        velha?.id ?? novoId(),
        r.id,
        r.workspaceId,
        r.pessoaId,
        a.texto.slice(0, 500),
        a.dono?.slice(0, 120) ?? null,
        a.prazo?.slice(0, 120) ?? null,
        velha?.feita || a.feita ? 1 : 0,
        velha?.tarefaId ?? null,
        ordem,
        velha?.criadaEm ?? agora,
      )
    }
    return this.acoesDaReuniao(r.id)
  }

  acoesDaReuniao(reuniaoId: Id): AcaoDeReuniao[] {
    return this.todos('SELECT * FROM reuniao_acoes WHERE reuniao_id = ? ORDER BY ordem', reuniaoId).map(
      paraAcao,
    )
  }

  acao(id: Id): (AcaoDeReuniao & { pessoaId: Id; workspaceId: Id }) | null {
    const l = this.um('SELECT * FROM reuniao_acoes WHERE id = ?', id)
    return l ? { ...paraAcao(l), pessoaId: s(l.pessoa_id), workspaceId: s(l.workspace_id) } : null
  }

  /** As ações abertas da pessoa no workspace, das reuniões mais novas para as mais velhas. */
  acoesAbertas(workspaceId: Id, pessoaId: Id, limite = 100): (AcaoDeReuniao & { titulo: string })[] {
    return this.todos(
      `SELECT a.*, r.titulo AS titulo FROM reuniao_acoes a JOIN reunioes r ON r.id = a.reuniao_id
       WHERE a.workspace_id = ? AND a.pessoa_id = ? AND a.feita = 0 ORDER BY r.inicio DESC, a.ordem LIMIT ?`,
      workspaceId,
      pessoaId,
      limite,
    ).map((l) => ({ ...paraAcao(l), titulo: s(l.titulo) }))
  }

  mudaAcao(id: Id, d: { feita?: boolean; tarefaId?: Id }) {
    if (d.feita !== undefined)
      this.roda('UPDATE reuniao_acoes SET feita = ? WHERE id = ?', d.feita ? 1 : 0, id)
    if (d.tarefaId !== undefined)
      this.roda('UPDATE reuniao_acoes SET tarefa_id = ? WHERE id = ?', d.tarefaId, id)
  }

  // ---- versões das notas da IA, uma por formato

  guardaResumo(reuniaoId: Id, modelo: string, texto: string) {
    this.roda('DELETE FROM reuniao_resumos WHERE reuniao_id = ? AND modelo = ?', reuniaoId, modelo)
    this.roda(
      'INSERT INTO reuniao_resumos (id, reuniao_id, modelo, texto, criado_em) VALUES (?, ?, ?, ?, ?)',
      novoId(),
      reuniaoId,
      modelo,
      texto,
      Date.now(),
    )
  }

  resumosDa(reuniaoId: Id): ResumoDeReuniao[] {
    return this.todos(
      'SELECT * FROM reuniao_resumos WHERE reuniao_id = ? ORDER BY criado_em DESC',
      reuniaoId,
    ).map((l) => ({
      id: s(l.id),
      modelo: s(l.modelo) as ResumoDeReuniao['modelo'],
      texto: s(l.texto),
      criadoEm: n(l.criado_em),
    }))
  }

  // ---- o formato das notas por série da agenda

  modeloDaSerie(workspaceId: Id, pessoaId: Id, serie: string): string | null {
    const l = this.um(
      'SELECT modelo FROM modelos_por_serie WHERE workspace_id = ? AND pessoa_id = ? AND serie = ?',
      workspaceId,
      pessoaId,
      serie,
    )
    return l ? s(l.modelo) : null
  }

  guardaModeloDaSerie(workspaceId: Id, pessoaId: Id, serie: string, modelo: string) {
    this.roda(
      `INSERT INTO modelos_por_serie (workspace_id, pessoa_id, serie, modelo) VALUES (?, ?, ?, ?)
       ON CONFLICT (workspace_id, pessoa_id, serie) DO UPDATE SET modelo = excluded.modelo`,
      workspaceId,
      pessoaId,
      serie,
      modelo,
    )
  }

  // ---- o dicionário de nomes da voz (o time, os clientes, os produtos)

  dicionarioDaVoz(workspaceId: Id): string[] {
    return this.todos(
      'SELECT termo FROM dicionario_voz WHERE workspace_id = ? ORDER BY termo',
      workspaceId,
    ).map((l) => s(l.termo))
  }

  poeNoDicionario(workspaceId: Id, termo: string) {
    const t = termo.trim().slice(0, 80)
    if (!t) return
    this.roda(
      'INSERT OR IGNORE INTO dicionario_voz (workspace_id, termo, criado_em) VALUES (?, ?, ?)',
      workspaceId,
      t,
      Date.now(),
    )
  }

  tiraDoDicionario(workspaceId: Id, termo: string) {
    this.roda('DELETE FROM dicionario_voz WHERE workspace_id = ? AND termo = ?', workspaceId, termo)
  }

  // ---- o áudio dos trechos de reunião

  criaAudioDeReuniao(
    d: Pick<AudioDeReuniao, 'reuniaoId' | 'quem' | 'inicioMs' | 'fimMs' | 'tipo'>,
  ): AudioDeReuniao {
    const id = novoId()
    this.roda(
      `INSERT INTO reuniao_audios (id, reuniao_id, quem, inicio_ms, fim_ms, tipo, criado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      id,
      d.reuniaoId,
      d.quem,
      d.inicioMs,
      d.fimMs,
      d.tipo,
      Date.now(),
    )
    return this.audioDeReuniao(id) as AudioDeReuniao
  }

  audioDeReuniao(id: Id): AudioDeReuniao | null {
    const l = this.um('SELECT * FROM reuniao_audios WHERE id = ?', id)
    return l ? paraAudioDeReuniao(l) : null
  }

  audiosDaReuniao(reuniaoId: Id): AudioDeReuniao[] {
    return this.todos(
      'SELECT * FROM reuniao_audios WHERE reuniao_id = ? ORDER BY inicio_ms, quem',
      reuniaoId,
    ).map(paraAudioDeReuniao)
  }

  /** Os trechos que ainda não viraram texto, de todas as reuniões, do mais velho ao mais novo. */
  audiosPendentes(limite = 50): AudioDeReuniao[] {
    return this.todos(
      "SELECT * FROM reuniao_audios WHERE estado = 'pendente' ORDER BY criado_em LIMIT ?",
      limite,
    ).map(paraAudioDeReuniao)
  }

  mudaAudioDeReuniao(id: Id, d: Partial<Pick<AudioDeReuniao, 'estado' | 'tentativas' | 'erro'>>) {
    const atual = this.audioDeReuniao(id)
    if (!atual) return
    this.roda(
      'UPDATE reuniao_audios SET estado = ?, tentativas = ?, erro = ? WHERE id = ?',
      d.estado ?? atual.estado,
      d.tentativas ?? atual.tentativas,
      d.erro === undefined ? atual.erro : d.erro,
      id,
    )
  }

  /** Reuniões terminadas antes de `antes` que ainda têm áudio guardado. */
  reunioesComAudioAntigo(antes: number): Id[] {
    return this.todos(
      `SELECT DISTINCT a.reuniao_id AS id FROM reuniao_audios a JOIN reunioes r ON r.id = a.reuniao_id
       WHERE r.fim IS NOT NULL AND r.fim < ?`,
      antes,
    ).map((l) => s(l.id))
  }

  esqueceAudiosDaReuniao(reuniaoId: Id) {
    this.roda('DELETE FROM reuniao_audios WHERE reuniao_id = ?', reuniaoId)
  }

  // ---- mensagens agendadas

  criaAgendada(
    d: Pick<MensagemAgendada, 'workspaceId' | 'conversaId' | 'threadId' | 'pessoaId' | 'texto' | 'quando'>,
  ) {
    const id = novoId()
    this.roda(
      `INSERT INTO mensagens_agendadas (id, workspace_id, conversa_id, thread_id, pessoa_id, texto, quando, criado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      d.conversaId,
      d.threadId,
      d.pessoaId,
      d.texto,
      d.quando,
      Date.now(),
    )
    return this.agendada(id) as MensagemAgendada
  }

  agendada(id: Id): MensagemAgendada | null {
    const l = this.um('SELECT * FROM mensagens_agendadas WHERE id = ?', id)
    return l ? paraAgendada(l) : null
  }

  /** As da pessoa no workspace: as que ainda vão sair e as dos últimos 7 dias. */
  agendadasDa(workspaceId: Id, pessoaId: Id, desde = Date.now() - 7 * 86_400_000): MensagemAgendada[] {
    return this.todos(
      `SELECT * FROM mensagens_agendadas WHERE workspace_id = ? AND pessoa_id = ?
       AND (estado = 'agendada' OR coalesce(enviada_em, criado_em) >= ?) ORDER BY quando LIMIT 200`,
      workspaceId,
      pessoaId,
      desde,
    ).map(paraAgendada)
  }

  agendadasVencidas(agora: number, limite = 50): MensagemAgendada[] {
    return this.todos(
      "SELECT * FROM mensagens_agendadas WHERE estado = 'agendada' AND quando <= ? ORDER BY quando LIMIT ?",
      agora,
      limite,
    ).map(paraAgendada)
  }

  /** Troca de estado só se ainda estiver como `de`: com dois servidores, só um envia. */
  mudaAgendada(
    id: Id,
    de: MensagemAgendada['estado'],
    para: Partial<
      Pick<MensagemAgendada, 'estado' | 'motivo' | 'mensagemId' | 'enviadaEm' | 'texto' | 'quando'>
    >,
  ) {
    const campos: string[] = []
    const args: unknown[] = []
    const mapa = {
      estado: 'estado',
      motivo: 'motivo',
      mensagemId: 'mensagem_id',
      enviadaEm: 'enviada_em',
      texto: 'texto',
      quando: 'quando',
    } as const
    for (const [k, col] of Object.entries(mapa)) {
      const v = para[k as keyof typeof para]
      if (v !== undefined) {
        campos.push(`${col} = ?`)
        args.push(v)
      }
    }
    if (!campos.length) return false
    const r = this.roda(
      `UPDATE mensagens_agendadas SET ${campos.join(', ')} WHERE id = ? AND estado = ?`,
      ...args,
      id,
      de,
    )
    return r.changes > 0
  }

  mensagem(id: Id): Mensagem | null {
    const l = this.um('SELECT * FROM mensagens WHERE id = ?', id)
    return l ? (this.comReacoes([paraMensagem(l)])[0] ?? null) : null
  }

  /** Junta as reações a uma lista de mensagens, numa consulta só. */
  private comReacoes(ms: Mensagem[]): Mensagem[] {
    if (ms.length === 0) return ms
    const por = new Map<Id, Reacao[]>()
    for (let i = 0; i < ms.length; i += 500) {
      const ids = ms.slice(i, i + 500).map((m) => m.id)
      const linhas = this.todos(
        `SELECT mensagem_id, autor_tipo, autor_id, emoji FROM reacoes
         WHERE mensagem_id IN (${ids.map(() => '?').join(',')}) ORDER BY criado_em, rowid`,
        ...ids,
      )
      for (const l of linhas) {
        const lista = por.get(s(l.mensagem_id)) ?? []
        const emoji = s(l.emoji) as Reacao['emoji']
        let r = lista.find((x) => x.emoji === emoji)
        if (!r) {
          r = { emoji, quem: [] }
          lista.push(r)
        }
        r.quem.push({ tipo: s(l.autor_tipo) as 'pessoa' | 'agente', id: s(l.autor_id) })
        por.set(s(l.mensagem_id), lista)
      }
    }
    return ms.map((m) => {
      const r = por.get(m.id)
      return r ? { ...m, reacoes: r } : m
    })
  }

  /** Se o agente reagiu a alguma mensagem da conversa desde um momento. */
  agenteReagiuDesde(agenteId: Id, conversaId: Id, desde: number) {
    return Boolean(
      this.um(
        `SELECT 1 AS x FROM reacoes r JOIN mensagens m ON m.id = r.mensagem_id
         WHERE r.autor_tipo = 'agente' AND r.autor_id = ? AND m.conversa_id = ? AND r.criado_em >= ? LIMIT 1`,
        agenteId,
        conversaId,
        desde,
      ),
    )
  }

  /** Põe ou tira a reação de um autor. Devolve true quando pôs. */
  alternaReacao(mensagemId: Id, autor: { tipo: 'pessoa' | 'agente'; id: Id }, emoji: string, por?: boolean) {
    const tem = this.um(
      'SELECT 1 AS x FROM reacoes WHERE mensagem_id = ? AND autor_tipo = ? AND autor_id = ? AND emoji = ?',
      mensagemId,
      autor.tipo,
      autor.id,
      emoji,
    )
    const quer = por ?? !tem
    if (quer && !tem)
      this.roda(
        'INSERT INTO reacoes (mensagem_id, autor_tipo, autor_id, emoji, criado_em) VALUES (?, ?, ?, ?, ?)',
        mensagemId,
        autor.tipo,
        autor.id,
        emoji,
        Date.now(),
      )
    else if (!quer && tem)
      this.roda(
        'DELETE FROM reacoes WHERE mensagem_id = ? AND autor_tipo = ? AND autor_id = ? AND emoji = ?',
        mensagemId,
        autor.tipo,
        autor.id,
        emoji,
      )
    return quer
  }

  atualizaMensagem(id: Id, d: { texto?: string; partes?: Parte[] }) {
    const m = this.mensagem(id)
    if (!m) return null
    this.roda(
      'UPDATE mensagens SET texto = ?, partes = ? WHERE id = ?',
      d.texto ?? m.texto,
      JSON.stringify(d.partes ?? m.partes),
      id,
    )
    return this.mensagem(id)
  }

  /** Mensagens do topo (sem thread) ou de uma thread, da mais antiga para a mais nova. */
  mensagens(
    conversaId: Id,
    opcoes: { threadId?: Id | null; antes?: number; limite?: number } = {},
  ): Mensagem[] {
    const limite = opcoes.limite ?? 100
    const antes = opcoes.antes ?? Number.MAX_SAFE_INTEGER
    const linhas = opcoes.threadId
      ? this.todos(
          'SELECT * FROM mensagens WHERE conversa_id = ? AND (thread_id = ? OR id = ?) ORDER BY criado_em',
          conversaId,
          opcoes.threadId,
          opcoes.threadId,
        )
      : this.todos(
          `SELECT m.*, (SELECT count(*) FROM mensagens r WHERE r.thread_id = m.id) AS respostas
           FROM mensagens m WHERE m.conversa_id = ? AND m.thread_id IS NULL AND m.criado_em < ?
           ORDER BY m.criado_em DESC, m.rowid DESC LIMIT ?`,
          conversaId,
          antes,
          limite,
        ).reverse()
    return this.comReacoes(linhas.map(paraMensagem))
  }

  /** Mensagens do workspace com @ desde um momento (a caixa de entrada procura menções nelas). */
  mensagensComMencao(workspaceId: Id, desde: number, limite = 400): Mensagem[] {
    return this.todos(
      `SELECT m.* FROM mensagens m JOIN conversas c ON c.id = m.conversa_id
       WHERE c.workspace_id = ? AND m.criado_em >= ? AND m.texto LIKE '%@%'
       ORDER BY m.criado_em DESC, m.rowid DESC LIMIT ?`,
      workspaceId,
      desde,
      limite,
    ).map(paraMensagem)
  }

  // ---- caixa de entrada

  /**
   * Respostas de agente com opções que ninguém escolheu e que nenhuma pessoa respondeu depois, na
   * mesma conversa e thread (ADR 0086).
   */
  mensagensComEscolhaAberta(workspaceId: Id, desde: number, limite = 100): Mensagem[] {
    return this.todos(
      `SELECT m.* FROM mensagens m JOIN conversas c ON c.id = m.conversa_id
       WHERE c.workspace_id = ? AND m.criado_em >= ? AND m.autor_tipo = 'agente'
         AND m.partes LIKE '%"tipo":"escolhas"%' AND m.partes NOT LIKE '%"resposta":%'
         AND NOT EXISTS (SELECT 1 FROM mensagens x WHERE x.conversa_id = m.conversa_id
           AND coalesce(x.thread_id, '') = coalesce(m.thread_id, '') AND x.autor_tipo = 'pessoa'
           AND x.criado_em > m.criado_em)
       ORDER BY m.criado_em DESC LIMIT ?`,
      workspaceId,
      desde,
      limite,
    ).map(paraMensagem)
  }

  /** Respostas nas threads em que a pessoa escreveu (ou que ela abriu), desde um momento. */
  respostasNasThreadsDa(workspaceId: Id, pessoaId: Id, desde: number, limite = 300): Mensagem[] {
    return this.todos(
      `SELECT m.* FROM mensagens m JOIN conversas c ON c.id = m.conversa_id
       WHERE c.workspace_id = ? AND m.thread_id IS NOT NULL AND m.criado_em >= ?
         AND NOT (m.autor_tipo = 'pessoa' AND m.autor_id = ?)
         AND EXISTS (SELECT 1 FROM mensagens x WHERE x.autor_tipo = 'pessoa' AND x.autor_id = ?
           AND (x.id = m.thread_id OR x.thread_id = m.thread_id))
       ORDER BY m.criado_em DESC LIMIT ?`,
      workspaceId,
      desde,
      pessoaId,
      pessoaId,
      limite,
    ).map(paraMensagem)
  }

  estadoCaixa(workspaceId: Id, pessoaId: Id): { vistaEm: number; arquivadas: string[] } {
    const l = this.um('SELECT * FROM caixas WHERE workspace_id = ? AND pessoa_id = ?', workspaceId, pessoaId)
    return l ? { vistaEm: n(l.vista_em), arquivadas: json(l.arquivadas, []) } : { vistaEm: 0, arquivadas: [] }
  }

  mudaCaixa(workspaceId: Id, pessoaId: Id, d: Partial<{ vistaEm: number; arquivadas: string[] }>) {
    const x = { ...this.estadoCaixa(workspaceId, pessoaId), ...d }
    this.roda(
      `INSERT INTO caixas (workspace_id, pessoa_id, vista_em, arquivadas) VALUES (?, ?, ?, ?)
       ON CONFLICT (workspace_id, pessoa_id) DO UPDATE SET vista_em = excluded.vista_em, arquivadas = excluded.arquivadas`,
      workspaceId,
      pessoaId,
      x.vistaEm,
      JSON.stringify(x.arquivadas.slice(-500)),
    )
    return this.estadoCaixa(workspaceId, pessoaId)
  }

  // ---- resumo de volta (#293)

  visita(
    workspaceId: Id,
    pessoaId: Id,
    dispositivo: string,
  ): { ultimaVisita: number; dispensadoEm: number } | null {
    const l = this.um(
      'SELECT * FROM visitas WHERE workspace_id = ? AND pessoa_id = ? AND dispositivo = ?',
      workspaceId,
      pessoaId,
      dispositivo,
    )
    return l ? { ultimaVisita: n(l.ultima_visita), dispensadoEm: n(l.dispensado_em) } : null
  }

  marcaVisita(
    workspaceId: Id,
    pessoaId: Id,
    dispositivo: string,
    d: { ultimaVisita?: number; dispensadoEm?: number },
  ) {
    const x = { ultimaVisita: 0, dispensadoEm: 0, ...this.visita(workspaceId, pessoaId, dispositivo), ...d }
    this.roda(
      `INSERT INTO visitas (workspace_id, pessoa_id, dispositivo, ultima_visita, dispensado_em) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (workspace_id, pessoa_id, dispositivo) DO UPDATE SET ultima_visita = excluded.ultima_visita, dispensado_em = excluded.dispensado_em`,
      workspaceId,
      pessoaId,
      dispositivo,
      x.ultimaVisita,
      x.dispensadoEm,
    )
  }

  // ---- execuções

  criaExecucao(
    d: Pick<Execucao, 'workspaceId' | 'agenteId' | 'pedido'> &
      Partial<
        Pick<
          Execucao,
          'conversaId' | 'threadId' | 'tarefaId' | 'rotinaId' | 'titulo' | 'pessoaId' | 'segundoPlano'
        >
      >,
  ): Execucao {
    const id = novoId()
    const agora = Date.now()
    // sem quem pediu (rotina, retorno): conta para quem cuida do agente
    const pessoaId =
      d.pessoaId ??
      (this.um('SELECT responsavel_id FROM agentes WHERE id = ?', d.agenteId)?.responsavel_id as Id | null) ??
      null
    const cerebro = this.um('SELECT provedor, modelo FROM agentes WHERE id = ?', d.agenteId)
    this.roda(
      `INSERT INTO execucoes (id, workspace_id, agente_id, conversa_id, thread_id, tarefa_id, rotina_id, pedido, titulo, estado, criado_em, atualizado_em, pessoa_id, provedor, modelo, segundo_plano)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'na_fila', ?, ?, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      d.agenteId,
      d.conversaId ?? null,
      d.threadId ?? null,
      d.tarefaId ?? null,
      d.rotinaId ?? null,
      d.pedido,
      d.titulo ?? d.pedido.slice(0, 80),
      agora,
      agora,
      pessoaId,
      ou(cerebro?.provedor),
      ou(cerebro?.modelo),
      d.segundoPlano ? 1 : 0,
    )
    return this.execucao(id) as Execucao
  }

  execucao(id: Id): Execucao | null {
    const l = this.um('SELECT * FROM execucoes WHERE id = ?', id)
    return l ? paraExecucao(l) : null
  }

  historico<T>(id: Id): T[] {
    return json<T[]>(this.um('SELECT historico FROM execucoes WHERE id = ?', id)?.historico, [])
  }

  atualizaExecucao(
    id: Id,
    d: Partial<
      Pick<
        Execucao,
        | 'estado'
        | 'passos'
        | 'titulo'
        | 'erro'
        | 'delegacaoId'
        | 'tentativas'
        | 'tentarEm'
        | 'contaId'
        | 'provedor'
        | 'modelo'
      >
    > & {
      historico?: unknown[]
      tokens?: { entrada: number; saida: number }
    },
  ) {
    const e = this.execucao(id)
    if (!e) return null
    this.roda(
      `UPDATE execucoes SET estado = ?, passos = ?, titulo = ?, erro = ?, delegacao_id = ?, tentativas = ?, tentar_em = ?,
        conta_id = ?, provedor = ?, modelo = ?, historico = coalesce(?, historico),
        tokens_entrada = tokens_entrada + ?, tokens_saida = tokens_saida + ?, atualizado_em = ? WHERE id = ?`,
      d.estado ?? e.estado,
      JSON.stringify(d.passos ?? e.passos),
      d.titulo ?? e.titulo,
      d.erro === undefined ? e.erro : d.erro,
      d.delegacaoId === undefined ? e.delegacaoId : d.delegacaoId,
      d.tentativas ?? e.tentativas,
      d.tentarEm === undefined ? e.tentarEm : d.tentarEm,
      d.contaId === undefined ? e.contaId : d.contaId,
      d.provedor === undefined ? e.provedor : d.provedor,
      d.modelo === undefined ? e.modelo : d.modelo,
      d.historico ? JSON.stringify(d.historico) : null,
      d.tokens?.entrada ?? 0,
      d.tokens?.saida ?? 0,
      Date.now(),
      id,
    )
    return this.execucao(id)
  }

  execucoes(
    workspaceId: Id,
    filtro: { estados?: EstadoExecucao[]; agenteId?: Id; rotinaId?: Id; limite?: number } = {},
  ): Execucao[] {
    const cond = ['workspace_id = ?']
    const p: unknown[] = [workspaceId]
    if (filtro.rotinaId) {
      cond.push('rotina_id = ?')
      p.push(filtro.rotinaId)
    }
    if (filtro.estados?.length) {
      cond.push(`estado IN (${filtro.estados.map(() => '?').join(', ')})`)
      p.push(...filtro.estados)
    }
    if (filtro.agenteId) {
      cond.push('agente_id = ?')
      p.push(filtro.agenteId)
    }
    return this.todos(
      `SELECT * FROM execucoes WHERE ${cond.join(' AND ')} ORDER BY criado_em DESC LIMIT ?`,
      ...p,
      filtro.limite ?? 50,
    ).map(paraExecucao)
  }

  /** Próxima execução na fila de um agente que não esteja rodando outra. */
  proximaNaFila(): Execucao | null {
    const l = this.um(
      `SELECT * FROM execucoes e WHERE e.estado = 'na_fila' AND (e.tentar_em IS NULL OR e.tentar_em <= ?)
         AND NOT EXISTS (SELECT 1 FROM execucoes o WHERE o.agente_id = e.agente_id AND o.estado = 'rodando')
       ORDER BY e.criado_em LIMIT 1`,
      Date.now(),
    )
    return l ? paraExecucao(l) : null
  }

  // ---- delegações entre agentes

  criaDelegacao(
    d: Pick<
      Delegacao,
      | 'workspaceId'
      | 'deAgenteId'
      | 'paraAgenteId'
      | 'origemExecucaoId'
      | 'chamadaId'
      | 'conversaId'
      | 'pedido'
      | 'contexto'
      | 'espera'
      | 'profundidade'
      | 'cadeia'
      | 'prazoEm'
    >,
  ): Delegacao {
    const id = novoId()
    const agora = Date.now()
    this.roda(
      `INSERT INTO delegacoes (id, workspace_id, de_agente_id, para_agente_id, origem_execucao_id, chamada_id, conversa_id,
        pedido, contexto, espera, estado, profundidade, cadeia, prazo_em, criado_em, atualizado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'enviada', ?, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      d.deAgenteId,
      d.paraAgenteId,
      d.origemExecucaoId,
      d.chamadaId,
      d.conversaId,
      d.pedido,
      d.contexto,
      Number(d.espera),
      d.profundidade,
      JSON.stringify(d.cadeia),
      d.prazoEm,
      agora,
      agora,
    )
    return this.delegacao(id) as Delegacao
  }

  delegacao(id: Id): Delegacao | null {
    const l = this.um('SELECT * FROM delegacoes WHERE id = ?', id)
    return l ? paraDelegacao(l) : null
  }

  delegacoesDaOrigem(execucaoId: Id): Delegacao[] {
    return this.todos(
      'SELECT * FROM delegacoes WHERE origem_execucao_id = ? ORDER BY criado_em',
      execucaoId,
    ).map(paraDelegacao)
  }

  delegacoes(workspaceId: Id, opcoes: { abertas?: boolean; limite?: number } = {}): Delegacao[] {
    return this.todos(
      `SELECT * FROM delegacoes WHERE workspace_id = ? ${
        opcoes.abertas ? "AND estado IN ('enviada', 'trabalhando', 'precisa_info')" : ''
      } ORDER BY criado_em DESC LIMIT ?`,
      workspaceId,
      opcoes.limite ?? 200,
    ).map(paraDelegacao)
  }

  /** Delegações abertas com o prazo vencido (todas as empresas). */
  delegacoesVencidas(t = Date.now()): Delegacao[] {
    return this.todos(
      `SELECT * FROM delegacoes WHERE estado IN ('enviada', 'trabalhando', 'precisa_info') AND prazo_em <= ?`,
      t,
    ).map(paraDelegacao)
  }

  atualizaDelegacao(
    id: Id,
    d: Partial<Pick<Delegacao, 'estado' | 'resultado' | 'erro' | 'execucaoId' | 'prazoEm'>>,
  ): Delegacao | null {
    const atual = this.delegacao(id)
    if (!atual) return null
    const v = { ...atual, ...d }
    this.roda(
      'UPDATE delegacoes SET estado = ?, resultado = ?, erro = ?, execucao_id = ?, prazo_em = ?, atualizado_em = ? WHERE id = ?',
      v.estado,
      v.resultado,
      v.erro,
      v.execucaoId,
      v.prazoEm,
      Date.now(),
      id,
    )
    return this.delegacao(id)
  }

  // ---- resumo de conversa (memória de longo prazo de uma conversa ou thread)

  resumoConversa(conversaId: Id, threadId: Id | null) {
    const l = this.um(
      'SELECT * FROM resumos_conversa WHERE conversa_id = ? AND thread_id = ?',
      conversaId,
      threadId ?? '',
    )
    return l ? { texto: s(l.texto), ateEm: n(l.ate_em), ateId: s(l.ate_id), mensagens: n(l.mensagens) } : null
  }

  salvaResumoConversa(
    conversaId: Id,
    threadId: Id | null,
    texto: string,
    ate: { em: number; id: Id },
    mensagens: number,
  ) {
    this.roda(
      `INSERT INTO resumos_conversa (conversa_id, thread_id, texto, ate_em, ate_id, mensagens, atualizado_em) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (conversa_id, thread_id) DO UPDATE SET texto = excluded.texto, ate_em = excluded.ate_em,
         ate_id = excluded.ate_id, mensagens = excluded.mensagens, atualizado_em = excluded.atualizado_em`,
      conversaId,
      threadId ?? '',
      texto,
      ate.em,
      ate.id,
      mensagens,
      Date.now(),
    )
  }

  /** Mensagens antigas de uma conversa que contêm um termo (para o agente lembrar o que já foi dito). */
  buscaNaConversa(conversaId: Id, termo: string, limite = 8) {
    const palavras = termo
      .toLowerCase()
      .split(/\s+/)
      .filter((p) => p.length > 2)
      .slice(0, 5)
    if (!palavras.length) return []
    return this.todos(
      `SELECT * FROM mensagens WHERE conversa_id = ? AND ${palavras.map(() => 'lower(texto) LIKE ?').join(' AND ')}
       ORDER BY criado_em DESC LIMIT ?`,
      conversaId,
      ...palavras.map((p) => `%${p.replace(/[%_]/g, '')}%`),
      limite,
    ).map(paraMensagem)
  }

  /**
   * Pega a próxima execução da fila para este worker, de forma atômica: só um worker ganha, e
   * nunca duas do mesmo agente ao mesmo tempo. O lease vence se o worker morrer.
   */
  /** Pega o próximo trabalho: pedido numa conversa primeiro, depois tarefa, depois o resto. */
  pegaDaFila(dono: string, leaseMs: number): Execucao | null {
    const agora = Date.now()
    const l = this.um(
      `UPDATE execucoes SET estado = 'rodando', dono = ?, lease_ate = ?, atualizado_em = ?
       WHERE id = (
         SELECT e.id FROM execucoes e WHERE e.estado = 'na_fila' AND (e.tentar_em IS NULL OR e.tentar_em <= ?)
           AND NOT EXISTS (SELECT 1 FROM execucoes o WHERE o.agente_id = e.agente_id AND o.estado = 'rodando')
         ORDER BY ${ORDEM_DA_FILA} LIMIT 1
       ) AND estado = 'na_fila'
       RETURNING *`,
      dono,
      agora + leaseMs,
      agora,
      agora,
    )
    return l ? paraExecucao(l) : null
  }

  /** Roda tudo dentro de uma transação que trava a escrita desde o começo (vale entre processos). */
  transacao<T>(fn: () => T): T {
    return this.sql.transaction(fn).immediate()
  }

  /** Agentes com trabalho na fila ou rodando: a caixa deles espera. */
  /** Os trabalhos em segundo plano de um agente, os mais novos primeiro (ADR 0084). */
  trabalhosDoAgente(agenteId: Id, limite = 10): Execucao[] {
    return this.todos(
      'SELECT * FROM execucoes WHERE agente_id = ? AND segundo_plano = 1 ORDER BY criado_em DESC LIMIT ?',
      agenteId,
      limite,
    ).map(paraExecucao)
  }

  agentesOcupados(): Set<Id> {
    return new Set(
      this.todos(
        "SELECT DISTINCT agente_id FROM execucoes WHERE estado IN ('na_fila', 'rodando') AND segundo_plano = 0",
      ).map((l) => String(l.agente_id)),
    )
  }

  /** O worker segue vivo: estende o lease do que está rodando com ele. */
  renovaLeases(dono: string, ids: Id[], leaseMs: number) {
    if (!ids.length) return
    this.roda(
      `UPDATE execucoes SET lease_ate = ? WHERE dono = ? AND estado = 'rodando' AND id IN (${ids.map(() => '?').join(',')})`,
      Date.now() + leaseMs,
      dono,
      ...ids,
    )
  }

  /** Execuções rodando cujo lease já venceu (o worker sumiu): as que `recuperaExecucoes` devolve à fila. */
  execucoesSemDono(t = Date.now()): Execucao[] {
    return this.todos(
      `SELECT * FROM execucoes WHERE estado = 'rodando' AND (lease_ate IS NULL OR lease_ate < ?)`,
      t,
    ).map(paraExecucao)
  }

  /**
   * Devolve à fila execuções que este worker parou de propósito (disco quase cheio): voltam como
   * se o worker tivesse caído, e a próxima vez retoma do histórico salvo.
   */
  devolveParaFila(ids: Id[]) {
    let n = 0
    for (const id of ids)
      n += this.roda(
        `UPDATE execucoes SET estado = 'na_fila', dono = NULL, lease_ate = NULL WHERE id = ? AND estado = 'rodando'`,
        id,
      ).changes
    return n
  }

  /**
   * Execuções rodando cujo worker sumiu (lease vencido, ou sem lease) voltam para a fila. Seguro
   * com vários workers: quem está vivo renova o lease antes de vencer.
   */
  recuperaExecucoes(t = Date.now()) {
    return this.roda(
      `UPDATE execucoes SET estado = 'na_fila', dono = NULL WHERE estado = 'rodando' AND (lease_ate IS NULL OR lease_ate < ?)`,
      t,
    ).changes
  }

  // ---- caixa de entrada dos agentes

  /** Grava um evento; com chave repetida, devolve o que já existe e não grava de novo. */
  criaEvento(
    d: Pick<EventoEntrada, 'workspaceId' | 'agenteId' | 'tipo' | 'texto'> &
      Partial<
        Pick<
          EventoEntrada,
          'chave' | 'conversaId' | 'threadId' | 'pessoaId' | 'tarefaId' | 'rotinaId' | 'titulo' | 'prontoEm'
        >
      >,
  ): { evento: EventoEntrada; novo: boolean } {
    const existente = () =>
      d.chave
        ? this.um(
            'SELECT * FROM eventos_entrada WHERE workspace_id = ? AND chave = ?',
            d.workspaceId,
            d.chave,
          )
        : null
    const ja = existente()
    if (ja) return { evento: paraEventoEntrada(ja), novo: false }
    const id = novoId()
    const agora = Date.now()
    const r = this.roda(
      `INSERT OR IGNORE INTO eventos_entrada (id, workspace_id, agente_id, tipo, chave, conversa_id, thread_id, pessoa_id,
        tarefa_id, rotina_id, texto, titulo, pronto_em, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      d.agenteId,
      d.tipo,
      d.chave ?? null,
      d.conversaId ?? null,
      d.threadId ?? null,
      d.pessoaId ?? null,
      d.tarefaId ?? null,
      d.rotinaId ?? null,
      d.texto,
      d.titulo ?? '',
      d.prontoEm ?? agora,
      agora,
    )
    if (!r.changes) {
      const outro = existente()
      if (outro) return { evento: paraEventoEntrada(outro), novo: false }
    }
    return {
      evento: paraEventoEntrada(this.um('SELECT * FROM eventos_entrada WHERE id = ?', id) as Linha),
      novo: true,
    }
  }

  // ---- gestão: histórico de mudanças e propostas

  registraMudanca(d: Omit<Mudanca, 'id' | 'desfeitaEm' | 'desfeitaPor' | 'criadoEm'>): Mudanca {
    const id = novoId()
    this.roda(
      `INSERT INTO mudancas (id, workspace_id, alvo_tipo, alvo_id, alvo_nome, acao, antes, depois, autor_tipo, autor_id,
        em_nome_de, execucao_id, proposta_id, motivo, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      d.alvoTipo,
      d.alvoId,
      d.alvoNome,
      d.acao,
      d.antes === null ? null : JSON.stringify(d.antes),
      JSON.stringify(d.depois),
      d.autorTipo,
      d.autorId,
      d.emNomeDe,
      d.execucaoId,
      d.propostaId,
      d.motivo.slice(0, 2000),
      Date.now(),
    )
    return this.mudanca(id) as Mudanca
  }

  mudanca(id: Id): Mudanca | null {
    const l = this.um('SELECT * FROM mudancas WHERE id = ?', id)
    return l ? paraMudanca(l) : null
  }

  mudancas(workspaceId: Id, f: { alvoId?: Id; alvoTipo?: string; limite?: number } = {}): Mudanca[] {
    const onde = ['workspace_id = ?']
    const vals: unknown[] = [workspaceId]
    if (f.alvoId) {
      onde.push('alvo_id = ?')
      vals.push(f.alvoId)
    }
    if (f.alvoTipo) {
      onde.push('alvo_tipo = ?')
      vals.push(f.alvoTipo)
    }
    vals.push(Math.min(f.limite ?? 100, 500))
    return this.todos(
      `SELECT * FROM mudancas WHERE ${onde.join(' AND ')} ORDER BY criado_em DESC LIMIT ?`,
      ...vals,
    ).map(paraMudanca)
  }

  marcaDesfeita(id: Id, pessoaId: Id | null) {
    this.roda(
      'UPDATE mudancas SET desfeita_em = ?, desfeita_por = ? WHERE id = ? AND desfeita_em IS NULL',
      Date.now(),
      pessoaId,
      id,
    )
  }

  criaProposta(
    d: Pick<
      Proposta,
      'workspaceId' | 'agenteId' | 'execucaoId' | 'conversaId' | 'titulo' | 'porque' | 'itens'
    >,
  ) {
    const id = novoId()
    this.roda(
      `INSERT INTO propostas (id, workspace_id, agente_id, execucao_id, conversa_id, titulo, porque, itens, criado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      d.agenteId,
      d.execucaoId,
      d.conversaId,
      d.titulo.slice(0, 200),
      d.porque.slice(0, 4000),
      JSON.stringify(d.itens),
      Date.now(),
    )
    return this.proposta(id) as Proposta
  }

  proposta(id: Id): Proposta | null {
    const l = this.um('SELECT * FROM propostas WHERE id = ?', id)
    return l ? paraProposta(l) : null
  }

  propostas(workspaceId: Id, estado?: Proposta['estado']): Proposta[] {
    return (
      estado
        ? this.todos(
            'SELECT * FROM propostas WHERE workspace_id = ? AND estado = ? ORDER BY criado_em DESC',
            workspaceId,
            estado,
          )
        : this.todos(
            'SELECT * FROM propostas WHERE workspace_id = ? ORDER BY criado_em DESC LIMIT 100',
            workspaceId,
          )
    ).map(paraProposta)
  }

  /** Decide uma proposta aberta (troca condicional: dois cliques não aplicam duas vezes). */
  decideProposta(
    id: Id,
    estado: 'aplicada' | 'recusada' | 'falhou',
    pessoaId: Id,
    erro: string | null = null,
  ) {
    return (
      this.roda(
        "UPDATE propostas SET estado = ?, decidida_por = ?, decidida_em = ?, erro = ? WHERE id = ? AND estado = 'aberta'",
        estado,
        pessoaId,
        Date.now(),
        erro,
        id,
      ).changes > 0
    )
  }

  // ---- usos das conexões: o que os agentes fizeram por cada app

  /** Anota uma chamada a uma ferramenta de app. Guarda 90 dias. */
  anotaUsoDeConexao(d: Omit<UsoDeConexao, 'id' | 'em'> & { workspaceId: Id; em?: number }) {
    const em = d.em ?? Date.now()
    this.roda(
      `INSERT INTO conexao_usos (id, workspace_id, conexao_id, ferramenta, titulo, agente_id, execucao_id,
        conversa_id, nivel, ok, erro, duracao_ms, em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      novoId(),
      d.workspaceId,
      d.conexaoId,
      d.ferramenta.slice(0, 200),
      d.titulo.slice(0, 300),
      d.agenteId,
      d.execucaoId,
      d.conversaId,
      d.nivel,
      d.ok ? 1 : 0,
      d.erro ? d.erro.slice(0, 500) : null,
      Math.max(0, Math.round(d.duracaoMs)),
      em,
    )
    this.roda('DELETE FROM conexao_usos WHERE conexao_id = ? AND em < ?', d.conexaoId, em - 90 * DIA_MS)
  }

  /** As últimas chamadas a uma conexão, da mais nova para a mais antiga. */
  usosDaConexao(conexaoId: Id, limite = 50): UsoDeConexao[] {
    return this.todos(
      'SELECT * FROM conexao_usos WHERE conexao_id = ? ORDER BY em DESC LIMIT ?',
      conexaoId,
      Math.min(Math.max(1, limite), 200),
    ).map(paraUsoDeConexao)
  }

  /** Por conexão do workspace: o último uso de sempre, e usos e falhas desde `desde`. */
  resumoDeUsos(workspaceId: Id, desde: number): Record<Id, ResumoDeUsos> {
    const saida: Record<Id, ResumoDeUsos> = {}
    for (const l of this.todos(
      `SELECT conexao_id, MAX(em) AS ultimo, SUM(CASE WHEN em >= ? THEN 1 ELSE 0 END) AS usos,
        SUM(CASE WHEN em >= ? AND ok = 0 THEN 1 ELSE 0 END) AS falhas
        FROM conexao_usos WHERE workspace_id = ? GROUP BY conexao_id`,
      desde,
      desde,
      workspaceId,
    ))
      saida[s(l.conexao_id)] = { ultimo: n(l.ultimo), usos: n(l.usos ?? 0), falhas: n(l.falhas ?? 0) }
    return saida
  }

  // ---- efeitos: o que as ferramentas que escrevem já fizeram

  /** Anota o efeito antes de rodar; se já existe (retomada), devolve o que está anotado. */
  comecaEfeito(d: {
    workspaceId: Id
    execucaoId: Id
    chamadaId: string
    ferramenta: string
    argumentos: unknown
  }) {
    const agora = Date.now()
    this.roda(
      `INSERT OR IGNORE INTO efeitos (id, workspace_id, execucao_id, chamada_id, ferramenta, argumentos, estado,
        criado_em, atualizado_em) VALUES (?, ?, ?, ?, ?, ?, 'fazendo', ?, ?)`,
      novoId(),
      d.workspaceId,
      d.execucaoId,
      d.chamadaId,
      d.ferramenta,
      JSON.stringify(d.argumentos ?? {}).slice(0, 20_000),
      agora,
      agora,
    )
    return this.efeito(d.execucaoId, d.chamadaId) as Efeito
  }

  efeito(execucaoId: Id, chamadaId: string): Efeito | null {
    const l = this.um('SELECT * FROM efeitos WHERE execucao_id = ? AND chamada_id = ?', execucaoId, chamadaId)
    return l ? paraEfeito(l) : null
  }

  efeitosDaExecucao(execucaoId: Id): Efeito[] {
    return this.todos('SELECT * FROM efeitos WHERE execucao_id = ? ORDER BY criado_em', execucaoId).map(
      paraEfeito,
    )
  }

  fechaEfeito(id: Id, estado: 'feito' | 'falhou', resultado: string) {
    this.roda(
      'UPDATE efeitos SET estado = ?, resultado = ?, atualizado_em = ? WHERE id = ?',
      estado,
      resultado.slice(0, 20_000),
      Date.now(),
      id,
    )
  }

  /** Eventos da caixa que acordaram uma execução (o "por que rodou"). */
  eventosDaExecucao(execucaoId: Id): EventoEntrada[] {
    return this.todos(
      'SELECT * FROM eventos_entrada WHERE execucao_id = ? ORDER BY criado_em',
      execucaoId,
    ).map(paraEventoEntrada)
  }

  /** Agentes ativos com pelo menos `minimo` lembranças ativas. */
  agentesComMemoria(minimo: number): Id[] {
    return this.todos(
      `SELECT m.agente_id FROM memorias m JOIN agentes a ON a.id = m.agente_id
       WHERE m.estado = 'ativa' AND a.arquivado = 0 GROUP BY m.agente_id HAVING count(*) >= ?`,
      minimo,
    ).map((l) => s(l.agente_id))
  }

  memoriaCuradaEm(agenteId: Id): number | null {
    const l = this.um('SELECT memoria_curada_em FROM agentes WHERE id = ?', agenteId)
    return l?.memoria_curada_em == null ? null : n(l.memoria_curada_em)
  }

  marcaMemoriaCurada(agenteId: Id, t = Date.now()) {
    this.roda('UPDATE agentes SET memoria_curada_em = ? WHERE id = ?', t, agenteId)
  }

  /** Evento que não vai virar execução (agente arquivado). */
  descartaEvento(id: Id) {
    this.roda("UPDATE eventos_entrada SET estado = 'descartado' WHERE id = ? AND estado = 'pendente'", id)
  }

  /** Eventos prontos para virar execução, do mais antigo para o mais novo. */
  eventosProntos(t = Date.now(), limite = 500): EventoEntrada[] {
    return this.todos(
      "SELECT * FROM eventos_entrada WHERE estado = 'pendente' AND pronto_em <= ? ORDER BY criado_em LIMIT ?",
      t,
      limite,
    ).map(paraEventoEntrada)
  }

  /** Há eventos esperando (prontos ou ainda juntando). */
  temEventosPendentes() {
    return Boolean(this.um("SELECT 1 FROM eventos_entrada WHERE estado = 'pendente' LIMIT 1"))
  }

  /** Liga eventos pendentes a uma execução, só se ainda estiverem pendentes (outro worker pode ter pegado). */
  ligaEventos(ids: Id[], execucaoId: Id): number {
    if (!ids.length) return 0
    return this.roda(
      `UPDATE eventos_entrada SET estado = 'processando', execucao_id = ? WHERE estado = 'pendente' AND id IN (${ids.map(() => '?').join(',')})`,
      execucaoId,
      ...ids,
    ).changes
  }

  fechaEventos(execucaoId: Id, estado: 'feito' | 'falhou') {
    this.roda(
      "UPDATE eventos_entrada SET estado = ? WHERE execucao_id = ? AND estado = 'processando'",
      estado,
      execucaoId,
    )
  }

  eventosEntrada(workspaceId: Id, opcoes: { agenteId?: Id; limite?: number } = {}): EventoEntrada[] {
    return this.todos(
      `SELECT * FROM eventos_entrada WHERE workspace_id = ? ${opcoes.agenteId ? 'AND agente_id = ?' : ''}
       ORDER BY criado_em DESC LIMIT ?`,
      workspaceId,
      ...(opcoes.agenteId ? [opcoes.agenteId] : []),
      opcoes.limite ?? 100,
    ).map(paraEventoEntrada)
  }

  /** Avança a rotina só se ninguém avançou antes (vários workers olhando o mesmo relógio). */
  avancaRotina(
    id: Id,
    esperado: number | null,
    d: { proximaEm: number | null; ativa?: boolean; ultimaEm: number },
  ) {
    return (
      this.roda(
        `UPDATE rotinas SET proxima_em = ?, ativa = coalesce(?, ativa), ultima_em = ?, ultimo_estado = 'na_fila'
         WHERE id = ? AND proxima_em IS ?`,
        d.proximaEm,
        d.ativa === undefined ? null : Number(d.ativa),
        d.ultimaEm,
        id,
        esperado,
      ).changes > 0
    )
  }

  uso(workspaceId: Id, desde: number) {
    return this.todos(
      `SELECT agente_id, count(*) AS execucoes, sum(tokens_entrada) AS entrada, sum(tokens_saida) AS saida
       FROM execucoes WHERE workspace_id = ? AND criado_em >= ? GROUP BY agente_id`,
      workspaceId,
      desde,
    ).map((l) => ({
      agenteId: s(l.agente_id),
      execucoes: n(l.execucoes),
      entrada: n(l.entrada),
      saida: n(l.saida),
    }))
  }

  /**
   * Uso por modelo, agente e conta de IA. Execuções antigas (sem cérebro guardado) caem em
   * provedor e modelo nulos; o servidor mostra só tokens para elas.
   */
  usoAgregado(workspaceId: Id, desde: number) {
    return this.todos(
      `SELECT provedor, modelo, agente_id, conta_id, count(*) AS execucoes,
        sum(tokens_entrada) AS entrada, sum(tokens_saida) AS saida
       FROM execucoes WHERE workspace_id = ? AND criado_em >= ?
       GROUP BY provedor, modelo, agente_id, conta_id ORDER BY execucoes DESC`,
      workspaceId,
      desde,
    ).map((l) => ({
      provedor: ou(l.provedor) as Provedor | null,
      modelo: ou(l.modelo) as string | null,
      agenteId: s(l.agente_id),
      contaId: ou(l.conta_id) as Id | null,
      execucoes: n(l.execucoes),
      entrada: n(l.entrada),
      saida: n(l.saida),
    }))
  }

  /** Execuções e tokens por dia (no fuso do servidor) e por agente. */
  usoDiario(workspaceId: Id, desde: number) {
    return this.todos(
      `SELECT date(criado_em / 1000, 'unixepoch', 'localtime') AS dia, agente_id, count(*) AS execucoes,
        sum(tokens_entrada) AS entrada, sum(tokens_saida) AS saida
       FROM execucoes WHERE workspace_id = ? AND criado_em >= ? GROUP BY dia, agente_id ORDER BY dia`,
      workspaceId,
      desde,
    ).map((l) => ({
      dia: s(l.dia),
      agenteId: s(l.agente_id),
      execucoes: n(l.execucoes),
      entrada: n(l.entrada),
      saida: n(l.saida),
    }))
  }

  // ---- aprovações

  criaAprovacao(
    d: Omit<Aprovacao, 'id' | 'estado' | 'decididaPor' | 'decididaEm' | 'criadoEm'> & { chamadaId: string },
  ) {
    const id = novoId()
    this.roda(
      `INSERT INTO aprovacoes (id, workspace_id, execucao_id, agente_id, conversa_id, ferramenta, argumentos, chamada_id,
        titulo, resumo, risco, motivo, liberavel, irreversivel, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      d.execucaoId,
      d.agenteId,
      d.conversaId,
      d.ferramenta,
      JSON.stringify(d.argumentos),
      d.chamadaId,
      d.titulo,
      d.resumo,
      d.risco,
      d.motivo,
      Number(d.liberavel),
      Number(d.irreversivel ?? false),
      Date.now(),
    )
    return this.aprovacao(id) as Aprovacao & { chamadaId: string }
  }

  aprovacao(id: Id) {
    const l = this.um('SELECT * FROM aprovacoes WHERE id = ?', id)
    return l ? paraAprovacao(l) : null
  }

  /** O pedido de uma chamada de ferramenta (a pergunta que a execução fez). */
  aprovacaoDaChamada(execucaoId: Id, chamadaId: string) {
    const l = this.um(
      'SELECT * FROM aprovacoes WHERE execucao_id = ? AND chamada_id = ? ORDER BY criado_em DESC LIMIT 1',
      execucaoId,
      chamadaId,
    )
    return l ? paraAprovacao(l) : null
  }

  /** Guarda a resposta da pessoa a uma pergunta ainda pendente. */
  respondeAprovacao(id: Id, resposta: string) {
    this.roda("UPDATE aprovacoes SET resposta = ? WHERE id = ? AND estado = 'pendente'", resposta, id)
    return this.aprovacao(id)
  }

  aprovacoes(workspaceId: Id, estado?: Aprovacao['estado']) {
    return (
      estado
        ? this.todos(
            'SELECT * FROM aprovacoes WHERE workspace_id = ? AND estado = ? ORDER BY criado_em DESC',
            workspaceId,
            estado,
          )
        : this.todos(
            'SELECT * FROM aprovacoes WHERE workspace_id = ? ORDER BY criado_em DESC LIMIT 100',
            workspaceId,
          )
    ).map(paraAprovacao)
  }

  /** Pedidos de ok ainda sem resposta, de todos os workspaces (para vencer os esquecidos). */
  aprovacoesPendentes() {
    return this.todos("SELECT * FROM aprovacoes WHERE estado = 'pendente' ORDER BY criado_em LIMIT 500").map(
      paraAprovacao,
    )
  }

  aprovacoesDaExecucao(execucaoId: Id) {
    return this.todos('SELECT * FROM aprovacoes WHERE execucao_id = ? ORDER BY criado_em', execucaoId).map(
      paraAprovacao,
    )
  }

  decide(
    id: Id,
    estado: 'aprovada' | 'recusada',
    pessoaId: Id,
    onde?: LugarDecisao,
    como?: { metodo?: MetodoDecisao; segurouMs?: number },
  ) {
    const r = this.roda(
      `UPDATE aprovacoes SET estado = ?, decidida_por = ?, decidida_em = ?, decidida_onde = ?, decidida_metodo = ?, segurou_ms = ? WHERE id = ? AND estado = 'pendente'`,
      estado,
      pessoaId,
      Date.now(),
      onde ?? null,
      como?.metodo ?? null,
      como?.segurouMs ?? null,
      id,
    )
    return r.changes > 0 ? this.aprovacao(id) : null
  }

  /**
   * Execução que esperava volta para a fila, só se ainda esperava. Duas decisões ao mesmo tempo
   * (ou dois processos) não põem a mesma execução duas vezes na fila (#533).
   */
  retomaExecucao(id: Id) {
    const r = this.roda(
      `UPDATE execucoes SET estado = 'na_fila', atualizado_em = ? WHERE id = ? AND estado = 'esperando'`,
      Date.now(),
      id,
    )
    return r.changes > 0 ? this.execucao(id) : null
  }

  /** Ninguém decidiu a tempo: sem pessoa, com a hora em que expirou. */
  expiraAprovacao(id: Id, t = Date.now()) {
    const r = this.roda(
      `UPDATE aprovacoes SET estado = 'expirada', decidida_por = NULL, decidida_em = ? WHERE id = ? AND estado = 'pendente'`,
      t,
      id,
    )
    return r.changes > 0 ? this.aprovacao(id) : null
  }

  // ---- tarefas

  criaTarefa(
    d: Pick<Tarefa, 'workspaceId' | 'titulo'> &
      Partial<
        Pick<
          Tarefa,
          'descricao' | 'agenteId' | 'criadaPor' | 'conversaId' | 'estado' | 'prazo' | 'prioridade'
        >
      >,
  ): Tarefa {
    const id = novoId()
    const agora = Date.now()
    const numero = n(
      this.um('SELECT coalesce(max(numero), 0) + 1 AS n FROM tarefas WHERE workspace_id = ?', d.workspaceId)
        ?.n,
    )
    this.roda(
      `INSERT INTO tarefas (id, workspace_id, numero, titulo, descricao, estado, agente_id, criada_por, conversa_id,
        criado_em, atualizado_em, prazo, prioridade) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      numero,
      d.titulo.trim(),
      d.descricao ?? '',
      d.estado ?? 'a_fazer',
      d.agenteId ?? null,
      d.criadaPor ?? null,
      d.conversaId ?? null,
      agora,
      agora,
      d.prazo ?? null,
      d.prioridade ?? 'normal',
    )
    return this.tarefa(id) as Tarefa
  }

  tarefa(id: Id): Tarefa | null {
    const l = this.um('SELECT * FROM tarefas WHERE id = ?', id)
    return l ? paraTarefa(l) : null
  }

  tarefas(workspaceId: Id): Tarefa[] {
    return this.todos('SELECT * FROM tarefas WHERE workspace_id = ? ORDER BY numero DESC', workspaceId).map(
      paraTarefa,
    )
  }

  atualizaTarefa(
    id: Id,
    d: Partial<
      Pick<
        Tarefa,
        | 'titulo'
        | 'descricao'
        | 'estado'
        | 'agenteId'
        | 'prazo'
        | 'prioridade'
        | 'arquivada'
        | 'comentarios'
        | 'plano'
        | 'progresso'
        | 'provas'
        | 'continuar'
        | 'voltas'
      >
    >,
  ) {
    const t = this.tarefa(id)
    if (!t) return null
    this.roda(
      `UPDATE tarefas SET titulo = ?, descricao = ?, estado = ?, agente_id = ?, prazo = ?, prioridade = ?,
        arquivada = ?, comentarios = ?, plano = ?, progresso = ?, provas = ?, continuar = ?, voltas = ?, atualizado_em = ?
        WHERE id = ?`,
      d.titulo ?? t.titulo,
      d.descricao ?? t.descricao,
      d.estado ?? t.estado,
      d.agenteId === undefined ? t.agenteId : d.agenteId,
      d.prazo === undefined ? t.prazo : d.prazo,
      d.prioridade ?? t.prioridade,
      Number(d.arquivada ?? t.arquivada),
      JSON.stringify(d.comentarios ?? t.comentarios),
      JSON.stringify(d.plano ?? t.plano),
      JSON.stringify((d.progresso ?? t.progresso).slice(-200)),
      JSON.stringify((d.provas ?? t.provas).slice(-40)),
      Number(d.continuar ?? t.continuar),
      d.voltas ?? t.voltas,
      Date.now(),
      id,
    )
    return this.tarefa(id)
  }

  /** Comentário numa tarefa (de pessoa ou de agente). */
  comentaTarefa(id: Id, c: Omit<ComentarioTarefa, 'id' | 'em'>) {
    const t = this.tarefa(id)
    if (!t) return null
    const novo: ComentarioTarefa = { ...c, id: novoId(), em: Date.now() }
    return this.atualizaTarefa(id, { comentarios: [...t.comentarios, novo] })
  }

  apagaTarefa(id: Id) {
    this.roda('DELETE FROM tarefas WHERE id = ?', id)
  }

  // ---- rotinas

  criaRotina(
    d: Pick<Rotina, 'workspaceId' | 'agenteId' | 'nome' | 'quando' | 'instrucao'> &
      Partial<Pick<Rotina, 'conversaId' | 'proximaEm' | 'gatilho' | 'token'>>,
  ): Rotina {
    const id = novoId()
    this.roda(
      `INSERT INTO rotinas (id, workspace_id, agente_id, nome, quando, instrucao, conversa_id, ativa, proxima_em, criado_em, gatilho, token_hash)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      d.agenteId,
      d.nome.trim(),
      d.quando.trim(),
      d.instrucao,
      d.conversaId ?? null,
      d.proximaEm ?? null,
      Date.now(),
      d.gatilho ?? 'agenda',
      d.token ? hashDoGatilho(d.token) : null,
    )
    // o segredo só volta aqui, uma vez: depois só existe o hash
    return { ...(this.rotina(id) as Rotina), token: d.token ?? null }
  }

  /** Troca o segredo do endereço: o antigo deixa de valer. Devolve a rotina com o segredo novo, uma vez. */
  trocaTokenDaRotina(id: Id, token: string): Rotina | null {
    const r = this.um("SELECT id FROM rotinas WHERE id = ? AND gatilho = 'webhook'", id)
    if (!r) return null
    this.roda('UPDATE rotinas SET token_hash = ?, token = NULL WHERE id = ?', hashDoGatilho(token), id)
    return { ...(this.rotina(id) as Rotina), token }
  }

  rotinaPorToken(token: string): Rotina | null {
    const l = this.um(
      "SELECT * FROM rotinas WHERE token_hash = ? AND gatilho = 'webhook'",
      hashDoGatilho(token),
    )
    return l ? paraRotina(l) : null
  }

  rotina(id: Id): Rotina | null {
    const l = this.um('SELECT * FROM rotinas WHERE id = ?', id)
    return l ? paraRotina(l) : null
  }

  rotinas(workspaceId: Id): Rotina[] {
    return this.todos('SELECT * FROM rotinas WHERE workspace_id = ? ORDER BY proxima_em', workspaceId).map(
      paraRotina,
    )
  }

  /** As rotinas do GitHub ligadas, de todos os workspaces (o leitor de eventos as segue). */
  rotinasGithubAtivas(): Rotina[] {
    return this.todos("SELECT * FROM rotinas WHERE gatilho = 'github' AND ativa = 1").map(paraRotina)
  }

  rotinasVencidas(agora: number): Rotina[] {
    return this.todos(
      'SELECT * FROM rotinas WHERE ativa = 1 AND proxima_em IS NOT NULL AND proxima_em <= ?',
      agora,
    ).map(paraRotina)
  }

  atualizaRotina(
    id: Id,
    d: Partial<
      Pick<
        Rotina,
        'nome' | 'quando' | 'instrucao' | 'ativa' | 'proximaEm' | 'ultimaEm' | 'ultimoEstado' | 'conversaId'
      >
    >,
  ) {
    const r = this.rotina(id)
    if (!r) return null
    const x = { ...r, ...Object.fromEntries(Object.entries(d).filter(([, v]) => v !== undefined)) }
    this.roda(
      `UPDATE rotinas SET nome = ?, quando = ?, instrucao = ?, ativa = ?, proxima_em = ?, ultima_em = ?, ultimo_estado = ?, conversa_id = ?
       WHERE id = ?`,
      x.nome,
      x.quando,
      x.instrucao,
      Number(x.ativa),
      x.proximaEm,
      x.ultimaEm,
      x.ultimoEstado,
      x.conversaId,
      id,
    )
    return this.rotina(id)
  }

  apagaRotina(id: Id) {
    this.roda('DELETE FROM rotinas WHERE id = ?', id)
  }

  // ---- entregas

  /** Um chat do Telegram ligado a uma pessoa e a um agente (ADR 0071); ligar de novo troca o anterior. */
  ligaTelegram(
    d: Omit<ChatTelegram, 'id' | 'criadoEm'> & { tokenCifrado: string; tokenHash: string },
  ): ChatTelegram {
    const id = novoId()
    this.roda('DELETE FROM telegram_chats WHERE workspace_id = ? AND chat_id = ?', d.workspaceId, d.chatId)
    this.roda(
      `INSERT INTO telegram_chats (id, workspace_id, pessoa_id, agente_id, conversa_id, chat_id, nome_chat, token_cifrado, token_hash, criado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      d.pessoaId,
      d.agenteId,
      d.conversaId,
      d.chatId,
      d.nomeChat,
      d.tokenCifrado,
      d.tokenHash,
      Date.now(),
    )
    return this.chatsTelegram(d.workspaceId).find((x) => x.id === id) as ChatTelegram
  }

  chatsTelegram(workspaceId: Id): (ChatTelegram & { tokenCifrado: string; tokenHash: string })[] {
    return this.todos(
      'SELECT * FROM telegram_chats WHERE workspace_id = ? ORDER BY criado_em',
      workspaceId,
    ).map((l) => ({
      id: s(l.id),
      workspaceId: s(l.workspace_id),
      pessoaId: s(l.pessoa_id),
      agenteId: s(l.agente_id),
      conversaId: s(l.conversa_id),
      chatId: s(l.chat_id),
      nomeChat: s(l.nome_chat),
      tokenCifrado: s(l.token_cifrado),
      tokenHash: s(l.token_hash),
      criadoEm: n(l.criado_em),
    }))
  }

  desligaTelegram(id: Id) {
    this.roda('DELETE FROM telegram_chats WHERE id = ?', id)
  }

  criaAnexo(d: Omit<Anexo, 'id' | 'criadoEm' | 'mensagemId'>): Anexo {
    const id = novoId()
    this.roda(
      `INSERT INTO anexos (id, workspace_id, conversa_id, pessoa_id, nome, mime, tamanho, criado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      d.conversaId,
      d.pessoaId,
      d.nome,
      d.mime,
      d.tamanho,
      Date.now(),
    )
    return this.anexo(id) as Anexo
  }

  anexo(id: Id): Anexo | null {
    const l = this.um('SELECT * FROM anexos WHERE id = ?', id)
    return l
      ? {
          id: s(l.id),
          workspaceId: s(l.workspace_id),
          conversaId: s(l.conversa_id),
          pessoaId: s(l.pessoa_id),
          mensagemId: ou(l.mensagem_id),
          nome: s(l.nome),
          mime: s(l.mime),
          tamanho: n(l.tamanho),
          criadoEm: n(l.criado_em),
        }
      : null
  }

  /** Liga os anexos à mensagem em que foram enviados: daí em diante, não vão em outra. */
  usaAnexos(ids: Id[], mensagemId: Id) {
    for (const id of ids)
      this.roda('UPDATE anexos SET mensagem_id = ? WHERE id = ? AND mensagem_id IS NULL', mensagemId, id)
  }

  criaEntrega(d: Omit<Entrega, 'id' | 'criadoEm' | 'fixada'>): Entrega {
    const id = novoId()
    this.roda(
      `INSERT INTO entregas (id, workspace_id, agente_id, execucao_id, titulo, formato, caminho, tamanho, criado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      d.agenteId,
      d.execucaoId,
      d.titulo,
      d.formato,
      d.caminho,
      d.tamanho,
      Date.now(),
    )
    return this.entrega(id) as Entrega
  }

  entrega(id: Id): Entrega | null {
    const l = this.um('SELECT * FROM entregas WHERE id = ?', id)
    return l ? paraEntrega(l) : null
  }

  entregas(workspaceId: Id, limite = 30): Entrega[] {
    return this.todos(
      'SELECT * FROM entregas WHERE workspace_id = ? ORDER BY fixada DESC, criado_em DESC LIMIT ?',
      workspaceId,
      limite,
    ).map(paraEntrega)
  }

  fixaEntrega(id: Id, fixada: boolean) {
    this.roda('UPDATE entregas SET fixada = ? WHERE id = ?', Number(fixada), id)
    return this.entrega(id)
  }

  // ---- conexões com apps (MCP)

  criaConexao(
    d: Pick<
      Conexao,
      'workspaceId' | 'app' | 'nome' | 'slug' | 'transporte' | 'url' | 'args' | 'autenticacao'
    >,
  ): Conexao {
    const id = novoId()
    const agora = Date.now()
    this.roda(
      `INSERT INTO conexoes (id, workspace_id, app, nome, slug, transporte, url, args, autenticacao, criado_em, atualizado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      d.app,
      d.nome.trim(),
      d.slug,
      d.transporte,
      d.url.trim(),
      JSON.stringify(d.args),
      d.autenticacao,
      agora,
      agora,
    )
    return this.conexao(id) as Conexao
  }

  conexao(id: Id): Conexao | null {
    const l = this.um('SELECT * FROM conexoes WHERE id = ?', id)
    return l ? paraConexao(l) : null
  }

  conexoes(workspaceId: Id): Conexao[] {
    return this.todos('SELECT * FROM conexoes WHERE workspace_id = ? ORDER BY criado_em', workspaceId).map(
      paraConexao,
    )
  }

  slugLivre(workspaceId: Id, base: string) {
    const usados = new Set(this.conexoes(workspaceId).map((c) => c.slug))
    let slug = base || 'app'
    for (let i = 2; usados.has(slug); i++) slug = `${base}${i}`
    return slug
  }

  atualizaConexao(
    id: Id,
    d: Partial<
      Pick<
        Conexao,
        'nome' | 'url' | 'args' | 'estado' | 'erro' | 'ferramentas' | 'cabecalhos' | 'autenticacao'
      >
    > & {
      oauthEstado?: string | null
    },
  ) {
    const c = this.conexao(id)
    if (!c) return null
    const atual = this.um('SELECT oauth_estado FROM conexoes WHERE id = ?', id)
    this.roda(
      `UPDATE conexoes SET nome = ?, url = ?, args = ?, estado = ?, erro = ?, ferramentas = ?, oauth_estado = ?,
       cabecalhos = ?, autenticacao = ?, atualizado_em = ?
       WHERE id = ?`,
      d.nome ?? c.nome,
      d.url ?? c.url,
      JSON.stringify(d.args ?? c.args),
      d.estado ?? c.estado,
      d.erro === undefined ? c.erro : d.erro,
      JSON.stringify(d.ferramentas ?? c.ferramentas),
      d.oauthEstado === undefined ? (atual?.oauth_estado ?? null) : d.oauthEstado,
      JSON.stringify(d.cabecalhos ?? c.cabecalhos),
      d.autenticacao ?? c.autenticacao,
      Date.now(),
      id,
    )
    return this.conexao(id)
  }

  conexaoPorEstadoOAuth(estado: string): Conexao | null {
    const l = this.um('SELECT * FROM conexoes WHERE oauth_estado = ?', estado)
    return l ? paraConexao(l) : null
  }

  apagaConexao(id: Id) {
    this.roda('DELETE FROM conexoes WHERE id = ?', id)
    this.roda('DELETE FROM segredos WHERE nome LIKE ?', `conexao:${id}%`)
  }

  // ---- memória dos agentes

  criaMemoria(
    d: Pick<Memoria, 'workspaceId' | 'agenteId' | 'texto' | 'origem'> & Partial<Pick<Memoria, 'estado'>>,
  ) {
    const id = novoId()
    this.roda(
      'INSERT INTO memorias (id, workspace_id, agente_id, texto, origem, estado, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?)',
      id,
      d.workspaceId,
      d.agenteId,
      d.texto.trim(),
      d.origem,
      d.estado ?? 'ativa',
      Date.now(),
    )
    return this.memoria(id) as Memoria
  }

  // ---- o que importações de time trouxeram

  /** O que esta pessoa já trouxe deste pacote: tipo:chave -> alvo, impressão e se só adotou. */
  importados(workspaceId: Id, pessoaId: Id, app: string, ref: string) {
    const m = new Map<string, { alvoId: Id; impressao: string; adotado: boolean }>()
    for (const l of this.todos(
      'SELECT tipo, chave, alvo_id, impressao, adotado FROM importados WHERE workspace_id = ? AND pessoa_id = ? AND origem_app = ? AND origem_ref = ?',
      workspaceId,
      pessoaId,
      app,
      ref,
    ) as { tipo: string; chave: string; alvo_id: string; impressao: string; adotado: number }[])
      m.set(`${l.tipo}:${l.chave}`, { alvoId: l.alvo_id, impressao: l.impressao, adotado: l.adotado === 1 })
    return m
  }

  marcaImportado(d: {
    workspaceId: Id
    pessoaId: Id
    app: string
    ref: string
    tipo: string
    chave: string
    alvoId: Id
    impressao: string
    adotado?: boolean
  }) {
    this.roda(
      `INSERT INTO importados (workspace_id, pessoa_id, origem_app, origem_ref, tipo, chave, alvo_id, impressao, adotado, criado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (workspace_id, pessoa_id, origem_app, origem_ref, tipo, chave)
       DO UPDATE SET alvo_id = excluded.alvo_id, impressao = excluded.impressao, adotado = excluded.adotado`,
      d.workspaceId,
      d.pessoaId,
      d.app,
      d.ref,
      d.tipo,
      d.chave,
      d.alvoId,
      d.impressao,
      d.adotado ? 1 : 0,
      Date.now(),
    )
  }

  /** Os pacotes que este workspace já importou, com quantos itens de cada tipo. */
  pacotesImportados(workspaceId: Id) {
    return this.todos(
      `SELECT origem_app AS app, origem_ref AS ref, tipo, COUNT(*) AS n, MAX(criado_em) AS em
       FROM importados WHERE workspace_id = ? AND adotado = 0 GROUP BY origem_app, origem_ref, tipo`,
      workspaceId,
    ) as { app: string; ref: string; tipo: string; n: number; em: number }[]
  }

  memoria(id: Id): Memoria | null {
    const l = this.um('SELECT * FROM memorias WHERE id = ?', id)
    return l ? paraMemoria(l) : null
  }

  memorias(agenteId: Id, estado?: Memoria['estado']): Memoria[] {
    return this.todos(
      `SELECT * FROM memorias WHERE agente_id = ? ${estado ? 'AND estado = ?' : ''} ORDER BY criado_em`,
      ...(estado ? [agenteId, estado] : [agenteId]),
    ).map(paraMemoria)
  }

  memoriasSugeridas(workspaceId: Id): Memoria[] {
    return this.todos(
      "SELECT * FROM memorias WHERE workspace_id = ? AND estado = 'sugerida' ORDER BY criado_em",
      workspaceId,
    ).map(paraMemoria)
  }

  atualizaMemoria(id: Id, d: Partial<Pick<Memoria, 'texto' | 'estado'>>) {
    const m = this.memoria(id)
    if (!m) return null
    this.roda(
      'UPDATE memorias SET texto = ?, estado = ? WHERE id = ?',
      d.texto ?? m.texto,
      d.estado ?? m.estado,
      id,
    )
    return this.memoria(id)
  }

  apagaMemoria(id: Id) {
    this.roda('DELETE FROM memorias WHERE id = ?', id)
  }

  // ---- habilidades

  criaHabilidade(
    d: Pick<Habilidade, 'workspaceId' | 'nome' | 'titulo' | 'instrucao'> &
      Partial<Pick<Habilidade, 'agenteId' | 'descricao'>>,
  ) {
    const id = novoId()
    const agora = Date.now()
    this.roda(
      `INSERT INTO habilidades (id, workspace_id, agente_id, nome, titulo, descricao, instrucao, criado_em, atualizado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      d.agenteId ?? null,
      d.nome,
      d.titulo.trim(),
      d.descricao ?? '',
      d.instrucao,
      agora,
      agora,
    )
    return this.habilidade(id) as Habilidade
  }

  habilidade(id: Id): Habilidade | null {
    const l = this.um('SELECT * FROM habilidades WHERE id = ?', id)
    return l ? paraHabilidade(l) : null
  }

  /** Por padrão só habilidade ativa: proposta não é usada por agente nenhum (ADR 0031). */
  habilidadePorNome(workspaceId: Id, nome: string, incluiPropostas = false): Habilidade | null {
    const l = this.um('SELECT * FROM habilidades WHERE workspace_id = ? AND nome = ?', workspaceId, nome)
    const h = l ? paraHabilidade(l) : null
    return h && (incluiPropostas || h.estado !== 'proposta') ? h : null
  }

  habilidades(workspaceId: Id, incluiPropostas = false): Habilidade[] {
    return this.todos(
      'SELECT * FROM habilidades WHERE workspace_id = ? ORDER BY usos DESC, titulo',
      workspaceId,
    )
      .map(paraHabilidade)
      .filter((h) => incluiPropostas || h.estado !== 'proposta')
  }

  // ---- cartões nativos na Conversa (ADR 0032)

  private paraCartao(l: Linha): CartaoGravado {
    const vencido = n(l.expira_em) <= Date.now()
    const estado = s(l.estado) as CartaoGravado['estado']
    return {
      id: s(l.id),
      workspaceId: s(l.workspace_id),
      conversaId: s(l.conversa_id),
      mensagemId: ou(l.mensagem_id),
      pessoaId: s(l.pessoa_id),
      estado: estado === 'aberto' && vencido ? 'expirado' : estado,
      cartao: JSON.parse(s(l.conteudo)) as Cartao,
      criadoEm: n(l.criado_em),
      expiraEm: n(l.expira_em),
    }
  }

  /** O servidor gera o id; o cartão já chega validado por `validaCartao`. */
  criaCartao(d: {
    workspaceId: Id
    conversaId: Id
    mensagemId?: Id | null
    pessoaId: Id
    cartao: Cartao
  }): CartaoGravado {
    const id = novoId()
    const agora = Date.now()
    this.roda(
      'INSERT INTO cartoes (id, workspace_id, conversa_id, mensagem_id, pessoa_id, estado, conteudo, criado_em, expira_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      id,
      d.workspaceId,
      d.conversaId,
      d.mensagemId ?? null,
      d.pessoaId,
      'aberto',
      JSON.stringify(d.cartao),
      agora,
      agora + EXPIRA_CARTAO_MS,
    )
    return this.cartao(id) as CartaoGravado
  }

  cartao(id: Id): CartaoGravado | null {
    const l = this.um('SELECT * FROM cartoes WHERE id = ?', id)
    return l ? this.paraCartao(l) : null
  }

  ligaCartaoMensagem(id: Id, mensagemId: Id) {
    this.roda('UPDATE cartoes SET mensagem_id = ? WHERE id = ?', mensagemId, id)
  }

  /**
   * Executa a ação do cartão uma vez só. Repetir o mesmo par devolve o resultado da primeira vez
   * (`repetida: true`). Cartão resolvido ou expirado recusa (`motivo`). Tudo em uma transação.
   */
  executaAcaoCartao(
    cartaoId: Id,
    acaoId: string,
    pessoaId: Id,
    calcula: (c: CartaoGravado) => ResultadoAcaoCartao | null,
    resolve: boolean,
  ):
    | { ok: true; resultado: ResultadoAcaoCartao; repetida: boolean }
    | { ok: false; motivo: 'sem_cartao' | 'sem_acao' | 'fechado' } {
    return this.sql.transaction(() => {
      const c = this.cartao(cartaoId)
      if (!c) return { ok: false as const, motivo: 'sem_cartao' as const }
      const antes = this.um(
        'SELECT resultado FROM cartao_acoes WHERE cartao_id = ? AND acao_id = ?',
        cartaoId,
        acaoId,
      )
      if (antes)
        return {
          ok: true as const,
          resultado: JSON.parse(s(antes.resultado)) as ResultadoAcaoCartao,
          repetida: true,
        }
      if (c.estado !== 'aberto') return { ok: false as const, motivo: 'fechado' as const }
      const r = calcula(c)
      if (!r) return { ok: false as const, motivo: 'sem_acao' as const }
      this.roda(
        'INSERT INTO cartao_acoes (cartao_id, acao_id, pessoa_id, resultado, criado_em) VALUES (?, ?, ?, ?, ?)',
        cartaoId,
        acaoId,
        pessoaId,
        JSON.stringify(r),
        Date.now(),
      )
      if (resolve) this.roda("UPDATE cartoes SET estado = 'resolvido' WHERE id = ?", cartaoId)
      return { ok: true as const, resultado: r, repetida: false }
    })()
  }

  // ---- gravações (ADR 0031): o bruto existe só até aprovar, descartar ou expirar em 24 horas

  criaGravacao(d: { workspaceId: Id; pessoaId: Id; titulo: string; passos: PassoGravado[] }): Gravacao {
    const id = novoId()
    const agora = Date.now()
    this.roda(
      'INSERT INTO gravacoes (id, workspace_id, pessoa_id, titulo, passos, criado_em, expira_em) VALUES (?, ?, ?, ?, ?, ?, ?)',
      id,
      d.workspaceId,
      d.pessoaId,
      d.titulo,
      JSON.stringify(d.passos),
      agora,
      agora + EXPIRA_GRAVACAO_MS,
    )
    return this.gravacao(id) as Gravacao
  }

  /** Apaga as vencidas e devolve quantas foram. Roda antes de toda leitura. */
  expiraGravacoes(agora = Date.now()): { id: Id; workspaceId: Id }[] {
    const venceu = this.todos('SELECT id, workspace_id FROM gravacoes WHERE expira_em <= ?', agora).map(
      (l) => ({
        id: s(l.id),
        workspaceId: s(l.workspace_id),
      }),
    )
    if (venceu.length) this.roda('DELETE FROM gravacoes WHERE expira_em <= ?', agora)
    return venceu
  }

  gravacao(id: Id): Gravacao | null {
    this.expiraGravacoes()
    const l = this.um('SELECT * FROM gravacoes WHERE id = ?', id)
    if (!l) return null
    return {
      id: s(l.id),
      workspaceId: s(l.workspace_id),
      pessoaId: s(l.pessoa_id),
      titulo: s(l.titulo),
      passos: JSON.parse(s(l.passos)) as PassoGravado[],
      criadoEm: n(l.criado_em),
      expiraEm: n(l.expira_em),
    }
  }

  apagaGravacao(id: Id) {
    this.roda('DELETE FROM gravacoes WHERE id = ?', id)
  }

  /** Aprova: guarda só a habilidade (proposta ou nova versão) e apaga o bruto, na mesma transação. */
  aprovaGravacao(id: Id, d: { nome: string; titulo: string; descricao: string; instrucao: string }) {
    const g = this.gravacao(id)
    if (!g) return null
    let h: Habilidade | null = null
    this.sql.transaction(() => {
      h = this.criaHabilidade({ workspaceId: g.workspaceId, ...d })
      this.roda("UPDATE habilidades SET estado = 'proposta' WHERE id = ?", h.id)
      this.roda(
        'INSERT INTO habilidade_versoes (habilidade_id, versao, titulo, descricao, instrucao, criado_em) VALUES (?, 1, ?, ?, ?, ?)',
        h.id,
        d.titulo,
        d.descricao,
        d.instrucao,
        Date.now(),
      )
      this.apagaGravacao(id)
    })()
    return h ? this.habilidade((h as Habilidade).id) : null
  }

  /** Habilidade que nasce de uma execução pronta: entra como proposta, na versão 1 (ADR 0031). */
  propoeHabilidade(d: {
    workspaceId: Id
    nome: string
    titulo: string
    descricao: string
    instrucao: string
  }) {
    let id = ''
    this.sql.transaction(() => {
      const h = this.criaHabilidade(d)
      id = h.id
      this.roda("UPDATE habilidades SET estado = 'proposta' WHERE id = ?", h.id)
      this.roda(
        'INSERT INTO habilidade_versoes (habilidade_id, versao, titulo, descricao, instrucao, criado_em) VALUES (?, 1, ?, ?, ?, ?)',
        h.id,
        d.titulo,
        d.descricao,
        d.instrucao,
        Date.now(),
      )
    })()
    return this.habilidade(id) as Habilidade
  }

  atualizaHabilidade(
    id: Id,
    d: Partial<Pick<Habilidade, 'nome' | 'titulo' | 'descricao' | 'instrucao' | 'agenteId'>>,
  ) {
    const h = this.habilidade(id)
    if (!h) return null
    const x = { ...h, ...Object.fromEntries(Object.entries(d).filter(([, v]) => v !== undefined)) }
    this.roda(
      `UPDATE habilidades SET nome = ?, titulo = ?, descricao = ?, instrucao = ?, agente_id = ?, atualizado_em = ?
       WHERE id = ?`,
      x.nome,
      x.titulo,
      x.descricao,
      x.instrucao,
      x.agenteId,
      Date.now(),
      id,
    )
    return this.habilidade(id)
  }

  ativaHabilidade(id: Id) {
    this.roda("UPDATE habilidades SET estado = 'ativa', atualizado_em = ? WHERE id = ?", Date.now(), id)
    return this.habilidade(id)
  }

  usaHabilidade(id: Id) {
    this.roda('UPDATE habilidades SET usos = usos + 1 WHERE id = ?', id)
  }

  apagaHabilidade(id: Id) {
    this.roda('DELETE FROM habilidades WHERE id = ?', id)
  }

  // ---- wiki

  criaPagina(
    d: Pick<PaginaWiki, 'workspaceId' | 'slug' | 'titulo' | 'corpo' | 'autorTipo' | 'autorId'> &
      Partial<Pick<PaginaWiki, 'tipo' | 'resumo' | 'tags' | 'setorId' | 'estado'>>,
  ): PaginaWiki {
    const id = novoId()
    const agora = Date.now()
    this.roda(
      `INSERT INTO paginas (id, workspace_id, slug, titulo, corpo, autor_tipo, autor_id, editor_tipo, editor_id,
        criado_em, atualizado_em, tipo, resumo, tags, setor_id, estado, revisada_em)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      d.slug,
      d.titulo.trim(),
      d.corpo,
      d.autorTipo,
      d.autorId,
      d.autorTipo,
      d.autorId,
      agora,
      agora,
      d.tipo ?? 'nota',
      (d.resumo ?? '').trim(),
      JSON.stringify(d.tags ?? []),
      d.setorId ?? null,
      d.estado ?? 'ativa',
      agora,
    )
    const p = this.pagina(id) as PaginaWiki
    this.indexa(p)
    return p
  }

  /** Mantém a busca em dia com a nota (a tabela de busca não tem gatilho próprio). */
  private indexa(p: PaginaWiki | null, apaga = false) {
    if (!p) return
    this.roda('DELETE FROM paginas_busca WHERE id = ?', p.id)
    if (!apaga)
      this.roda(
        'INSERT INTO paginas_busca (id, workspace_id, titulo, resumo, tags, corpo) VALUES (?, ?, ?, ?, ?, ?)',
        p.id,
        p.workspaceId,
        p.titulo,
        p.resumo,
        p.tags.join(' '),
        p.corpo,
      )
  }

  /**
   * Busca no cérebro por relevância (BM25): título pesa 6, resumo e marcadores 3, corpo 1.
   * Todas as palavras primeiro; sem resultado, qualquer uma. Devolve um trecho em volta do achado.
   */
  buscaCerebro(
    workspaceId: Id,
    consulta: string,
    o: { tipo?: string; limite?: number; estados?: PaginaWiki['estado'][] } = {},
  ): { nota: PaginaWiki; trecho: string }[] {
    const palavras = consulta
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((x) => x.length > 1)
      .slice(0, 12)
    if (!palavras.length) return []
    const estados = o.estados ?? ['ativa']
    const roda = (junta: string) =>
      this.todos(
        `SELECT p.*, snippet(paginas_busca, 5, '', '', '…', 18) AS trecho
         FROM paginas_busca b JOIN paginas p ON p.id = b.id
         WHERE paginas_busca MATCH ? AND b.workspace_id = ?
           AND p.estado IN (${estados.map(() => '?').join(', ')}) ${o.tipo ? 'AND p.tipo = ?' : ''}
         ORDER BY bm25(paginas_busca, 0, 0, 6, 3, 3, 1) LIMIT ?`,
        palavras.map((x) => `"${x}"*`).join(junta),
        workspaceId,
        ...estados,
        ...(o.tipo ? [o.tipo] : []),
        o.limite ?? 8,
      )
    let ls = roda(' ')
    if (!ls.length && palavras.length > 1) ls = roda(' OR ')
    return ls.map((l) => ({ nota: paraPagina(l), trecho: s(l.trecho).replace(/\s+/g, ' ').trim() }))
  }

  pagina(id: Id): PaginaWiki | null {
    const l = this.um('SELECT * FROM paginas WHERE id = ?', id)
    return l ? paraPagina(l) : null
  }

  paginaPorSlug(workspaceId: Id, slug: string): PaginaWiki | null {
    const l = this.um('SELECT * FROM paginas WHERE workspace_id = ? AND slug = ?', workspaceId, slug)
    return l ? paraPagina(l) : null
  }

  /** Fixadas primeiro, depois as mexidas por último. */
  paginas(workspaceId: Id): PaginaWiki[] {
    return this.todos(
      'SELECT * FROM paginas WHERE workspace_id = ? ORDER BY fixada DESC, atualizado_em DESC',
      workspaceId,
    ).map(paraPagina)
  }

  /** Busca simples (a busca rápida da tela): a mesma do cérebro, só as notas. */
  buscaPaginas(workspaceId: Id, termo: string, limite = 8): PaginaWiki[] {
    return this.buscaCerebro(workspaceId, termo, { limite }).map((x) => x.nota)
  }

  atualizaPagina(
    id: Id,
    d: Partial<
      Pick<
        PaginaWiki,
        | 'slug'
        | 'titulo'
        | 'corpo'
        | 'fixada'
        | 'tipo'
        | 'resumo'
        | 'tags'
        | 'setorId'
        | 'estado'
        | 'revisadaEm'
        | 'proposta'
      >
    > &
      Pick<PaginaWiki, 'editorTipo' | 'editorId'>,
  ): PaginaWiki | null {
    const p = this.pagina(id)
    if (!p) return null
    const x = {
      ...p,
      ...Object.fromEntries(Object.entries(d).filter(([, v]) => v !== undefined)),
    } as PaginaWiki
    // mudar o conteúdo conta como revisão
    const conteudo = d.corpo !== undefined || d.titulo !== undefined || d.resumo !== undefined
    this.roda(
      `UPDATE paginas SET slug = ?, titulo = ?, corpo = ?, fixada = ?, editor_tipo = ?, editor_id = ?,
        atualizado_em = ?, tipo = ?, resumo = ?, tags = ?, setor_id = ?, estado = ?, revisada_em = ?, proposta = ?
        WHERE id = ?`,
      x.slug,
      x.titulo,
      x.corpo,
      x.fixada ? 1 : 0,
      x.editorTipo,
      x.editorId,
      Date.now(),
      x.tipo,
      x.resumo,
      JSON.stringify(x.tags),
      x.setorId,
      x.estado,
      d.revisadaEm ?? (conteudo ? Date.now() : x.revisadaEm),
      x.proposta ? JSON.stringify(x.proposta) : null,
      id,
    )
    const nova = this.pagina(id)
    this.indexa(nova)
    return nova
  }

  apagaPagina(id: Id) {
    this.indexa(this.pagina(id), true)
    this.roda('DELETE FROM paginas WHERE id = ?', id)
  }

  // ---- máquinas

  /** O token só existe na hora de criar; o banco guarda o hash. */
  criaMaquina(d: Pick<Maquina, 'workspaceId' | 'nome' | 'tipo'>, tokenHash: string): Maquina {
    const id = novoId()
    this.roda(
      'INSERT INTO maquinas (id, workspace_id, nome, tipo, token_hash, criado_em) VALUES (?, ?, ?, ?, ?, ?)',
      id,
      d.workspaceId,
      d.nome.trim(),
      d.tipo,
      tokenHash,
      Date.now(),
    )
    return this.maquina(id) as Maquina
  }

  /** Grava o momento em que a pessoa devolveu a tela do agente (só o último vale). */
  registraDevolucaoTela(d: { workspaceId: Id; maquinaId: Id; agenteId: Id; pessoaId: Id; em: number }) {
    this.roda(
      `INSERT INTO tela_devolucoes (maquina_id, agente_id, workspace_id, pessoa_id, devolvida_em)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT (maquina_id, agente_id) DO UPDATE SET workspace_id = excluded.workspace_id,
        pessoa_id = excluded.pessoa_id, devolvida_em = excluded.devolvida_em`,
      d.maquinaId,
      d.agenteId,
      d.workspaceId,
      d.pessoaId,
      d.em,
    )
  }

  /** A última devolução da tela deste agente nesta máquina; só dentro do workspace pedido. */
  devolucaoTela(workspaceId: Id, maquinaId: Id, agenteId: Id): DevolucaoTela | null {
    const l = this.um(
      'SELECT pessoa_id, devolvida_em FROM tela_devolucoes WHERE workspace_id = ? AND maquina_id = ? AND agente_id = ?',
      workspaceId,
      maquinaId,
      agenteId,
    ) as { pessoa_id: string | null; devolvida_em: number } | null
    return l ? { pessoaId: l.pessoa_id, em: l.devolvida_em } : null
  }

  maquina(id: Id): Maquina | null {
    const l = this.um('SELECT * FROM maquinas WHERE id = ?', id)
    return l ? paraMaquina(l) : null
  }

  maquinaPorToken(tokenHash: string): Maquina | null {
    const l = this.um('SELECT * FROM maquinas WHERE token_hash = ?', tokenHash)
    return l ? paraMaquina(l) : null
  }

  maquinas(workspaceId: Id): Maquina[] {
    return this.todos('SELECT * FROM maquinas WHERE workspace_id = ? ORDER BY criado_em', workspaceId).map(
      paraMaquina,
    )
  }

  atualizaMaquina(
    id: Id,
    d: Partial<Pick<Maquina, 'nome' | 'estado' | 'sistema' | 'ultimoSinal' | 'erro' | 'nuvem'>> & {
      tokenHash?: string
    },
  ): Maquina | null {
    const m = this.maquina(id)
    if (!m) return null
    const x = { ...m, ...Object.fromEntries(Object.entries(d).filter(([, v]) => v !== undefined)) }
    this.roda(
      'UPDATE maquinas SET nome = ?, estado = ?, sistema = ?, ultimo_sinal = ?, erro = ?, nuvem = ? WHERE id = ?',
      x.nome,
      x.estado,
      x.sistema ? JSON.stringify(x.sistema) : null,
      x.ultimoSinal,
      x.erro,
      x.nuvem ? JSON.stringify(x.nuvem) : null,
      id,
    )
    if (d.tokenHash) this.roda('UPDATE maquinas SET token_hash = ? WHERE id = ?', d.tokenHash, id)
    return this.maquina(id)
  }

  apagaMaquina(id: Id) {
    this.roda('UPDATE agentes SET maquina_id = NULL WHERE maquina_id = ?', id)
    this.roda('DELETE FROM maquinas WHERE id = ?', id)
  }

  // ---- cofre (o valor já chega cifrado e só sai cifrado)

  criaItemCofre(
    d: Pick<
      ItemCofre,
      'workspaceId' | 'tipo' | 'nome' | 'site' | 'usuario' | 'descricao' | 'agentes' | 'criadoPor'
    > &
      Partial<Pick<ItemCofre, 'expiraEm'>>,
    valorCifrado: string,
  ): ItemCofre {
    const id = novoId()
    const agora = Date.now()
    this.roda(
      `INSERT INTO cofre (id, workspace_id, tipo, nome, site, usuario, descricao, valor, agentes, criado_por, criado_em,
        atualizado_em, expira_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      d.tipo,
      d.nome.trim(),
      d.site,
      d.usuario,
      d.descricao,
      valorCifrado,
      d.agentes ? JSON.stringify(d.agentes) : null,
      d.criadoPor,
      agora,
      agora,
      d.expiraEm ?? null,
    )
    return this.itemCofre(id) as ItemCofre
  }

  itemCofre(id: Id): ItemCofre | null {
    const l = this.um('SELECT * FROM cofre WHERE id = ?', id)
    return l ? paraItemCofre(l) : null
  }

  itemCofrePorNome(workspaceId: Id, nome: string): ItemCofre | null {
    const l = this.um(
      'SELECT * FROM cofre WHERE workspace_id = ? AND lower(nome) = lower(?)',
      workspaceId,
      nome,
    )
    return l ? paraItemCofre(l) : null
  }

  cofre(workspaceId: Id): ItemCofre[] {
    return this.todos('SELECT * FROM cofre WHERE workspace_id = ? ORDER BY tipo, nome', workspaceId).map(
      paraItemCofre,
    )
  }

  /** O valor cifrado, para o servidor decifrar na hora de usar. */
  valorCofre(id: Id): string | null {
    const l = this.um('SELECT valor FROM cofre WHERE id = ?', id)
    return l ? s(l.valor) : null
  }

  atualizaItemCofre(
    id: Id,
    d: Partial<Pick<ItemCofre, 'nome' | 'site' | 'usuario' | 'descricao' | 'agentes' | 'expiraEm'>> & {
      valorCifrado?: string
    },
  ): ItemCofre | null {
    const it = this.itemCofre(id)
    if (!it) return null
    const x = { ...it, ...Object.fromEntries(Object.entries(d).filter(([, v]) => v !== undefined)) }
    this.roda(
      'UPDATE cofre SET nome = ?, site = ?, usuario = ?, descricao = ?, agentes = ?, atualizado_em = ? WHERE id = ?',
      x.nome,
      x.site,
      x.usuario,
      x.descricao,
      x.agentes ? JSON.stringify(x.agentes) : null,
      Date.now(),
      id,
    )
    if (d.valorCifrado) this.roda('UPDATE cofre SET valor = ? WHERE id = ?', d.valorCifrado, id)
    if (d.expiraEm !== undefined) this.roda('UPDATE cofre SET expira_em = ? WHERE id = ?', d.expiraEm, id)
    return this.itemCofre(id)
  }

  marcaUsoCofre(id: Id) {
    this.roda('UPDATE cofre SET usado_em = ? WHERE id = ?', Date.now(), id)
  }

  apagaItemCofre(id: Id) {
    this.roda('DELETE FROM cofre WHERE id = ?', id)
  }

  // ---- contas de IA (a credencial mora em `segredos`, nome conta-ia:<id>; aqui só os dados da conta)

  criaContaIa(
    d: Pick<ContaIa, 'workspaceId' | 'provedor' | 'apelido' | 'email' | 'plano' | 'ultimos4' | 'criadoPor'> &
      Partial<Pick<ContaIa, 'runtime' | 'enderecoBase' | 'modelo'>>,
  ): ContaIa {
    const id = novoId()
    const agora = Date.now()
    const ordem = n(
      this.um(
        'SELECT COALESCE(MAX(ordem), -1) + 1 AS o FROM contas_ia WHERE workspace_id = ? AND removida_em IS NULL',
        d.workspaceId,
      )?.o ?? 0,
    )
    this.roda(
      `INSERT INTO contas_ia (id, workspace_id, provedor, apelido, email, plano, ordem, ultimos4, criado_por, criado_em, atualizado_em, runtime, endereco_base, modelo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      d.provedor,
      d.apelido.trim(),
      d.email,
      d.plano,
      ordem,
      d.ultimos4,
      d.criadoPor,
      agora,
      agora,
      d.runtime ?? '',
      d.enderecoBase ?? '',
      d.modelo ?? '',
    )
    return this.contaIa(id) as ContaIa
  }

  contaIa(id: Id): ContaIa | null {
    const l = this.um('SELECT * FROM contas_ia WHERE id = ?', id)
    return l ? paraContaIa(l) : null
  }

  /** As contas em uso, na ordem. As removidas (que ainda podem voltar) ficam de fora. */
  // ---- integrações (ADR 0057)

  criaIntegracao(
    d: Pick<Integracao, 'workspaceId' | 'nome' | 'descricao' | 'canais' | 'prefixo' | 'criadoPor'>,
    tokenHash: string,
  ): Integracao {
    const id = novoId()
    this.roda(
      `INSERT INTO integracoes (id, workspace_id, nome, descricao, canais, token_hash, prefixo, criado_por, criado_em)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      d.workspaceId,
      d.nome,
      d.descricao,
      JSON.stringify(d.canais),
      tokenHash,
      d.prefixo,
      d.criadoPor,
      Date.now(),
    )
    return this.integracao(id) as Integracao
  }

  integracao(id: Id): Integracao | null {
    const l = this.um('SELECT * FROM integracoes WHERE id = ?', id)
    return l ? paraIntegracao(l) : null
  }

  /** As integrações do workspace, sem as revogadas. */
  integracoes(workspaceId: Id): Integracao[] {
    return this.todos(
      'SELECT * FROM integracoes WHERE workspace_id = ? AND revogada_em IS NULL ORDER BY criado_em',
      workspaceId,
    ).map(paraIntegracao)
  }

  /** A integração dona de um token (pelo hash), se ainda vale. */
  integracaoDoToken(tokenHash: string): Integracao | null {
    const l = this.um('SELECT * FROM integracoes WHERE token_hash = ? AND revogada_em IS NULL', tokenHash)
    return l ? paraIntegracao(l) : null
  }

  atualizaIntegracao(
    id: Id,
    d: Partial<Pick<Integracao, 'nome' | 'descricao' | 'canais'>>,
  ): Integracao | null {
    const c = this.integracao(id)
    if (!c) return null
    const x = { ...c, ...Object.fromEntries(Object.entries(d).filter(([, v]) => v !== undefined)) }
    this.roda(
      'UPDATE integracoes SET nome = ?, descricao = ?, canais = ? WHERE id = ?',
      x.nome,
      x.descricao,
      JSON.stringify(x.canais),
      id,
    )
    return this.integracao(id)
  }

  usouIntegracao(id: Id) {
    this.roda('UPDATE integracoes SET usada_em = ? WHERE id = ?', Date.now(), id)
  }

  revogaIntegracao(id: Id) {
    this.roda('UPDATE integracoes SET revogada_em = ? WHERE id = ? AND revogada_em IS NULL', Date.now(), id)
  }

  contasIa(workspaceId: Id): ContaIa[] {
    return this.todos(
      'SELECT * FROM contas_ia WHERE workspace_id = ? AND removida_em IS NULL ORDER BY ordem, criado_em',
      workspaceId,
    ).map(paraContaIa)
  }

  atualizaContaIa(
    id: Id,
    d: Partial<Pick<ContaIa, 'apelido' | 'email' | 'plano' | 'estado' | 'limiteAte' | 'motivo'>>,
  ): ContaIa | null {
    const c = this.contaIa(id)
    if (!c) return null
    const x = { ...c, ...Object.fromEntries(Object.entries(d).filter(([, v]) => v !== undefined)) }
    // voltou a valer (ou foi pausada pela pessoa): o motivo antigo não vale mais
    const motivo =
      d.motivo !== undefined
        ? d.motivo
        : x.estado === 'ativa' || x.estado === 'desativada'
          ? null
          : (c.motivo ?? null)
    this.roda(
      'UPDATE contas_ia SET apelido = ?, email = ?, plano = ?, estado = ?, limite_ate = ?, motivo = ?, atualizado_em = ? WHERE id = ?',
      x.apelido,
      x.email,
      x.plano,
      x.estado,
      x.limiteAte,
      motivo,
      Date.now(),
      id,
    )
    return this.contaIa(id)
  }

  /** Credencial nova: guarda os últimos 4 e a conta volta a valer (ativa, sem limite). */
  trocaCredencialContaIa(id: Id, ultimos4: string): ContaIa | null {
    this.roda(
      "UPDATE contas_ia SET ultimos4 = ?, estado = 'ativa', limite_ate = NULL, motivo = NULL, atualizado_em = ? WHERE id = ?",
      ultimos4,
      Date.now(),
      id,
    )
    return this.contaIa(id)
  }

  /** Reordena as contas em uso: `ids` é a ordem nova e tem de trazer todas elas, sem repetir. */
  reordenaContasIa(workspaceId: Id, ids: Id[]): boolean {
    const atuais = this.contasIa(workspaceId).map((c) => c.id)
    if (
      ids.length !== atuais.length ||
      new Set(ids).size !== ids.length ||
      !ids.every((i) => atuais.includes(i))
    )
      return false
    ids.forEach((id, i) => {
      this.roda('UPDATE contas_ia SET ordem = ?, atualizado_em = ? WHERE id = ?', i, Date.now(), id)
    })
    return true
  }

  /** Remove com volta: some da lista, a credencial só é apagada depois (purgaContasIaRemovidas). */
  removeContaIa(id: Id) {
    this.roda('UPDATE contas_ia SET removida_em = ? WHERE id = ?', Date.now(), id)
  }

  /** Traz de volta, para o fim da ordem. */
  restauraContaIa(id: Id): ContaIa | null {
    const c = this.contaIa(id)
    if (!c) return null
    const ordem = n(
      this.um(
        'SELECT COALESCE(MAX(ordem), -1) + 1 AS o FROM contas_ia WHERE workspace_id = ? AND removida_em IS NULL',
        c.workspaceId,
      )?.o ?? 0,
    )
    this.roda(
      'UPDATE contas_ia SET removida_em = NULL, ordem = ?, atualizado_em = ? WHERE id = ?',
      ordem,
      Date.now(),
      id,
    )
    return this.contaIa(id)
  }

  /** Apaga de vez as contas removidas antes de `antesDe`; devolve as apagadas para o servidor limpar o segredo. */
  purgaContasIaRemovidas(antesDe: number): ContaIa[] {
    const velhas = this.todos(
      'SELECT * FROM contas_ia WHERE removida_em IS NOT NULL AND removida_em < ?',
      antesDe,
    ).map(paraContaIa)
    for (const c of velhas) this.roda('DELETE FROM contas_ia WHERE id = ?', c.id)
    return velhas
  }

  // ---- segredos (já chegam cifrados)

  guardaSegredo(workspaceId: Id, nome: string, valorCifrado: string) {
    this.roda(
      'INSERT INTO segredos VALUES (?, ?, ?, ?) ON CONFLICT (workspace_id, nome) DO UPDATE SET valor = excluded.valor, atualizado_em = excluded.atualizado_em',
      workspaceId,
      nome,
      valorCifrado,
      Date.now(),
    )
  }

  segredo(workspaceId: Id, nome: string): string | null {
    const l = this.um('SELECT valor FROM segredos WHERE workspace_id = ? AND nome = ?', workspaceId, nome)
    return l ? s(l.valor) : null
  }

  nomesDeSegredos(workspaceId: Id): string[] {
    return this.todos('SELECT nome FROM segredos WHERE workspace_id = ?', workspaceId).map((l) => s(l.nome))
  }

  apagaSegredo(workspaceId: Id, nome: string) {
    this.roda('DELETE FROM segredos WHERE workspace_id = ? AND nome = ?', workspaceId, nome)
  }

  // ---- auditoria

  /**
   * Quem iniciou a ação, decidido aqui no servidor (nunca pelo que o modelo escreve):
   * pelo que foi dado, senão pela execução ligada ao evento, senão pelo ator.
   */
  private iniciadorDe(d: Pick<Evento, 'workspaceId' | 'tipo' | 'atorTipo' | 'atorId' | 'dados'>): {
    iniciador: IniciadorEvento
    iniciadorId: Id | null
  } {
    if (d.atorTipo === 'pessoa') return { iniciador: 'pessoa', iniciadorId: d.atorId }
    if (d.tipo.startsWith('memoria.')) return { iniciador: 'memoria', iniciadorId: d.atorId }
    // Só vale o que existe neste workspace: id de outro workspace ou inventado é ignorado.
    const ws = d.workspaceId
    const xDado = typeof d.dados.execucaoId === 'string' ? this.execucao(d.dados.execucaoId) : null
    const x = xDado && xDado.workspaceId === ws ? xDado : null
    const delegacaoDoWs = (id: unknown) => {
      const l = typeof id === 'string' ? this.delegacao(id) : null
      return l && l.workspaceId === ws ? l.id : null
    }
    const rotinaDoWs = (id: unknown) => {
      const l = typeof id === 'string' ? this.rotina(id) : null
      return l && l.workspaceId === ws ? l.id : null
    }
    if (x) {
      const dl = delegacaoDoWs(x.delegacaoId)
      if (dl) return { iniciador: 'passagem', iniciadorId: dl }
      const rt = rotinaDoWs(x.rotinaId)
      if (rt) return { iniciador: 'rotina', iniciadorId: rt }
      if (x.pessoaId) return { iniciador: 'pessoa', iniciadorId: x.pessoaId }
    }
    const dl = delegacaoDoWs(d.dados.delegacaoId)
    if (dl) return { iniciador: 'passagem', iniciadorId: dl }
    const rt = rotinaDoWs(d.dados.rotinaId)
    if (rt) return { iniciador: 'rotina', iniciadorId: rt }
    if (d.atorTipo === 'sistema') return { iniciador: 'sistema', iniciadorId: null }
    return { iniciador: 'nao_registrado', iniciadorId: null }
  }

  registra(d: Omit<Evento, 'id' | 'criadoEm' | 'iniciador' | 'iniciadorId'>): Evento {
    const e: Evento = { ...d, ...this.iniciadorDe(d), id: novoId(), criadoEm: Date.now() }
    this.roda(
      `INSERT INTO eventos (id, workspace_id, tipo, ator_tipo, ator_id, resumo, dados, criado_em, iniciador, iniciador_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      e.id,
      e.workspaceId,
      e.tipo,
      e.atorTipo,
      e.atorId,
      e.resumo,
      JSON.stringify(e.dados),
      e.criadoEm,
      e.iniciador,
      e.iniciadorId,
    )
    return e
  }

  eventos(
    workspaceId: Id,
    limite = 100,
    f: {
      desde?: number
      ate?: number
      atorId?: Id
      tipo?: string
      dado?: [string, string]
      iniciadores?: readonly IniciadorEvento[]
    } = {},
  ): Evento[] {
    const onde = ['workspace_id = ?']
    const vals: unknown[] = [workspaceId]
    if (f.desde) {
      onde.push('criado_em >= ?')
      vals.push(f.desde)
    }
    if (f.ate) {
      onde.push('criado_em < ?')
      vals.push(f.ate)
    }
    if (f.atorId) {
      onde.push('ator_id = ?')
      vals.push(f.atorId)
    }
    if (f.iniciadores?.length) {
      onde.push(`iniciador IN (${f.iniciadores.map(() => '?').join(',')})`)
      vals.push(...f.iniciadores)
    }
    if (f.tipo) {
      onde.push('tipo LIKE ?')
      vals.push(`${f.tipo}%`)
    }
    if (f.dado) {
      onde.push(`json_extract(dados, '$.' || ?) = ?`)
      vals.push(f.dado[0], f.dado[1])
    }
    return this.todos(
      `SELECT * FROM eventos WHERE ${onde.join(' AND ')} ORDER BY criado_em DESC LIMIT ?`,
      ...vals,
      limite,
    ).map(paraEvento)
  }
}
