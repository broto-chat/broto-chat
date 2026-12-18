import type { OpcoesBusca } from './codigo'
import type { Id } from './id'

/**
 * O protocolo entre o servidor e uma máquina (`apps/maquina`). A máquina liga para o servidor
 * por WebSocket (nunca o contrário: funciona atrás de roteador e firewall) e obedece às ordens.
 */
export const VERSAO_PROTOCOLO = 1

/** Uma ordem do servidor para a máquina, sempre em nome de um agente (cada um tem a sua pasta e a sua tela). */
export type Ordem =
  | {
      tipo: 'exec'
      agente: Id
      comando: string
      env?: Record<string, string>
      segundos?: number
      maxSaidaKb?: number
    }
  | { tipo: 'tela'; agente: Id; conversa?: Id }
  /** miniatura leve da tela já ligada: nunca liga a tela e não conta como uso */
  | { tipo: 'miniatura'; agente: Id; largura?: number }
  | {
      tipo: 'mouse'
      agente: Id
      conversa?: Id
      acao: 'clicar' | 'duplo' | 'direito' | 'mover' | 'rolar' | 'arrastar'
      x?: number
      y?: number
      ate?: { x: number; y: number }
      direcao?: 'cima' | 'baixo' | 'esquerda' | 'direita'
      quantidade?: number
    }
  | { tipo: 'teclado'; agente: Id; conversa?: Id; texto?: string; teclas?: string }
  | { tipo: 'navegador'; agente: Id; conversa?: Id; url: string }
  /** fecha o navegador do agente (travado, ou para começar de novo); o próximo abrir liga outro */
  | { tipo: 'navegador-fecha'; agente: Id }
  | ({ tipo: 'pagina'; agente: Id; conversa?: Id } & (
      | { acao: 'ler' }
      | { acao: 'clicar'; alvo: string }
      | {
          acao: 'preencher'
          alvo: string
          texto: string
          enviar?: boolean
          campo?: 'senha' | 'usuario'
          site?: string
        }
    ))
  | { tipo: 'desliga-tela'; agente: Id }
  /** pontos de volta da pasta do agente: listar, ver o que muda ao voltar, voltar e apagar todos */
  | ({ tipo: 'retratos'; agente: Id } & (
      | { acao: 'listar' }
      | { acao: 'mudancas'; id: string }
      | { acao: 'voltar'; id: string }
      | { acao: 'apagar' }
    ))
  /** o que o navegador do agente baixou (ADR 0060) */
  | { tipo: 'baixados'; agente: Id }
  /** um arquivo baixado, pelo nome, em base64 (até 10 MB) */
  | { tipo: 'baixado'; agente: Id; nome: string }
  /** quem usou a tela do agente (último uso e usos dos últimos 120 s), só para aviso */
  | { tipo: 'uso-tela'; agente: Id }
  /** processos em segundo plano do agente (ADR 0080): servidor de desenvolvimento, build longo */
  | ({ tipo: 'processo'; agente: Id } & (
      | {
          acao: 'iniciar'
          comando: string
          nome?: string
          env?: Record<string, string>
          segredos?: string[]
          github?: boolean
        }
      | { acao: 'ver'; id: string; linhas?: number }
      | { acao: 'parar'; id: string }
      | { acao: 'listar' }
    ))
  /** como a máquina está agora: carga, memória e disco */
  /** os arquivos da pasta do agente na máquina (ADR 0083); o conteúdo vai em base64, até 10 MB */
  | ({ tipo: 'arquivo'; agente: Id } & (
      | { acao: 'listar'; caminho: string }
      | { acao: 'ler'; caminho: string }
      | { acao: 'escrever'; caminho: string; base64: string }
      | { acao: 'existe'; caminho: string }
      | ({ acao: 'buscar'; caminho: string } & OpcoesBusca)
      | { acao: 'achar'; caminho: string; padrao: string }
    ))
  | { tipo: 'saude' }
  /** fecha todas as telas e navegadores e reconecta (os agentes voltam limpos) */
  | { tipo: 'reinicia' }

/** Um arquivo que o navegador do agente baixou. */
export interface ArquivoBaixado {
  nome: string
  tamanho: number
  em: number
}

/** O que as ordens baixados e baixado devolvem. */
export type RespostaBaixados = { arquivos: ArquivoBaixado[] }
export type RespostaBaixado = ArquivoBaixado & { base64: string }

export interface RespostaSaude {
  /** carga média do último minuto dividida pelos núcleos (1 = todos ocupados) */
  carga: number
  memoriaUsadaMb: number
  memoriaMb: number
  disco: { usadoGb: number; totalGb: number } | null
  /** há quantos segundos o computador está ligado */
  ligadaHa: number
  /** telas abertas agora (agentes com área de trabalho ligada) */
  telas: number
}

/** Uma ordem que a máquina recebeu, para o registro (sem os textos digitados nem segredos). */
export interface OrdemRegistrada {
  em: number
  agenteId: Id | null
  tipo: Ordem['tipo']
  resumo: string
  ok: boolean
  erro: string | null
  ms: number
}

/** O que a ordem `pagina` devolve: o que fez e como a página ficou. */
export interface RespostaPagina {
  feito: string
  pagina: {
    url: string
    titulo: string
    texto: string
    links: { texto: string; href: string }[]
    campos: { tipo: string; nome: string; rotulo: string; valor?: string }[]
  }
}

/** O que cada ordem devolve. */
export interface RespostaExec {
  saida: string
  codigo: number
  /** o comando foi encerrado por passar do tempo ou da saída permitida */
  estouro?: 'tempo' | 'saida'
  /** id do retrato da pasta tirado antes do comando (ponto de volta) */
  retrato?: string
}
export interface RespostaTela {
  /** PNG em base64 */
  png: string
  largura: number
  altura: number
}

/** A miniatura: JPEG em base64, ou null quando a tela está desligada. */
export type RespostaMiniatura = { jpg: string; largura: number; altura: number } | null

export type DoServidor =
  /** nomeAgente: para a área de trabalho mostrar "Computador de Lia" */
  | { t: 'pede'; id: string; ordem: Ordem; nomeAgente?: string }
  | { t: 'abre-tela'; sessao: string; agente: Id; somenteVer: boolean }
  | { t: 'fecha-tela'; sessao: string }
  | { t: 'tchau'; motivo: string }
  /** resposta ao ping: a conexão está viva */
  | { t: 'pong'; n: number }

export type DaMaquina =
  | { t: 'ola'; versao: number; sistema: NonNullable<Maquina['sistema']> }
  | { t: 'resposta'; id: string; ok: boolean; dados?: unknown; erro?: string }
  | { t: 'tela-fechou'; sessao: string }
  /** a máquina confere se a conexão ainda está viva (o relógio dela pulou) */
  | { t: 'ping'; n: number }

export interface Maquina {
  id: Id
  workspaceId: Id
  nome: string
  tipo: 'servidor' | 'docker' | 'conectada' | 'nuvem'
  estado: 'nova' | 'ligada' | 'desligada' | 'erro'
  sistema: {
    so: string
    host: string
    cpus: number
    memoriaMb: number
    tela: boolean
    navegador: boolean
    versao: string
    programas?: string[]
  } | null
  ultimoSinal: number | null
  erro: string | null
  nuvem: NuvemDaMaquina | null
  criadoEm: number
}

export interface NuvemDaMaquina {
  provedor: 'digitalocean' | 'hetzner'
  idExterno: string
  regiao: string
  tamanho: string
  ip: string | null
}

export interface DevolucaoTela {
  pessoaId: Id | null
  em: number
}

export interface EstadoTela {
  maquinaId: Id
  agenteId: Id
  assumidaPor: Id | null
  assistindo: number
  devolucao?: DevolucaoTela | null
}

export interface UsoDaTelaVisto {
  conversaId: Id | null
  conversaTitulo?: string
  agenteId: Id
  em: number
  acoes: number
}

export interface UsosDaTelaVistos {
  agora: number
  janelaMs: number
  atual: UsoDaTelaVisto | null
  ultimo: UsoDaTelaVisto | null
  recentes: UsoDaTelaVisto[]
}
