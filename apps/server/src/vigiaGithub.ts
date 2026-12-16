/**
 * Leitor dos eventos dos repositórios que têm rotina do GitHub. Num servidor local o
 * webhook do GitHub não chega; então, a cada minuto, o servidor lê `GET /repos/{repo}/events` com o
 * token do GitHub do time e entrega os fatos novos às rotinas. A primeira leitura de um repositório
 * só marca onde estamos: nada do passado dispara. O ETag poupa a cota (resposta 304 não conta).
 *
 * Só fala com api.github.com, e o repositório passa pela mesma regra estreita das rotinas.
 */
import { type EventoGithub, leEventoGithub, repoValido } from '@broto/tipos'

const API = 'https://api.github.com'
/** o GitHub pede pelo menos este intervalo entre leituras da lista de eventos */
export const INTERVALO_MIN_MS = 60_000
/** a branch principal é relida de tempos em tempos (muda pouco) */
const BRANCH_VALE_MS = 6 * 60 * 60_000

interface EstadoRepo {
  etag: string
  /** o maior id de evento já visto; vazio antes da primeira leitura */
  ultimo: string
  proximaEm: number
  branch: string
  branchEm: number
  /** o último erro, para a tela dizer por que a rotina não dispara */
  erro: string
  /** o repositório é público: qualquer pessoa pode escrever o que o agente vai ler */
  publico: boolean
}

export interface OpcoesVigia {
  busca: typeof fetch
  /** os repositórios com rotina do GitHub ativa, por workspace */
  repos: () => Map<string, Set<string>>
  token: (ws: string) => Promise<string | null>
  entrega: (ws: string, e: EventoGithub) => void
  agora?: () => number
}

/** Compara ids de evento (números grandes em texto). */
const maior = (a: string, b: string) => (a.length !== b.length ? a.length > b.length : a > b)

export class VigiaGithub {
  private estados = new Map<string, EstadoRepo>()
  private rodando = false

  constructor(private o: OpcoesVigia) {}

  private agora() {
    return this.o.agora ? this.o.agora() : Date.now()
  }

  /** O estado de um repositório, para a tela (último erro, se já começou a ler). */
  estado(ws: string, repo: string) {
    const e = this.estados.get(`${ws}|${repo}`)
    return e ? { lendo: e.ultimo !== '' || e.etag !== '', erro: e.erro, publico: e.publico } : null
  }

  /** Uma volta: lê os repositórios vencidos. Não roda duas ao mesmo tempo. */
  async passo() {
    if (this.rodando) return
    this.rodando = true
    try {
      const vivos = new Set<string>()
      for (const [ws, repos] of this.o.repos()) {
        let token: string | null | undefined
        for (const repo of repos) {
          if (!repoValido(repo)) continue
          const k = `${ws}|${repo}`
          vivos.add(k)
          const e = this.estados.get(k) ?? {
            etag: '',
            ultimo: '',
            proximaEm: 0,
            branch: '',
            branchEm: 0,
            erro: '',
            publico: false,
          }
          this.estados.set(k, e)
          if (e.proximaEm > this.agora()) continue
          if (token === undefined) token = await this.o.token(ws).catch(() => null)
          await this.le(ws, repo, e, token)
        }
      }
      // repositório sem rotina ativa sai da memória
      for (const k of this.estados.keys()) if (!vivos.has(k)) this.estados.delete(k)
    } finally {
      this.rodando = false
    }
  }

  private cabecalhos(token: string | null, etag = '') {
    return {
      accept: 'application/vnd.github+json',
      'user-agent': 'broto.chat',
      'x-github-api-version': '2022-11-28',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(etag ? { 'if-none-match': etag } : {}),
    }
  }

  private async le(ws: string, repo: string, e: EstadoRepo, token: string | null) {
    const caminho = repo.split('/').map(encodeURIComponent).join('/')
    e.proximaEm = this.agora() + INTERVALO_MIN_MS
    try {
      if (!e.branch || this.agora() - e.branchEm > BRANCH_VALE_MS) {
        const r = await this.o.busca(`${API}/repos/${caminho}`, {
          headers: this.cabecalhos(token),
          redirect: 'error',
          signal: AbortSignal.timeout(15_000),
        })
        if (r.ok) {
          const j = (await r.json()) as { default_branch?: unknown; private?: unknown }
          e.publico = j.private === false
          if (typeof j.default_branch === 'string') e.branch = j.default_branch
          e.branchEm = this.agora()
        }
      }
      const r = await this.o.busca(`${API}/repos/${caminho}/events?per_page=50`, {
        headers: this.cabecalhos(token, e.etag),
        redirect: 'error',
        signal: AbortSignal.timeout(15_000),
      })
      const pede = Number(r.headers.get('x-poll-interval'))
      if (Number.isFinite(pede) && pede * 1000 > INTERVALO_MIN_MS) e.proximaEm = this.agora() + pede * 1000
      if (r.status === 304) {
        e.erro = ''
        return
      }
      if (r.status === 404)
        throw new Error(
          token ? 'repositório não encontrado ou sem acesso' : 'repositório privado: conecte o GitHub',
        )
      if (r.status === 403 || r.status === 429) throw new Error('o GitHub limitou as leituras agora')
      if (!r.ok) throw new Error(`o GitHub respondeu ${r.status}`)
      e.etag = r.headers.get('etag') ?? ''
      const lista = (await r.json()) as {
        id?: unknown
        type?: unknown
        payload?: unknown
        repo?: { name?: unknown }
      }[]
      e.erro = ''
      const itens = (Array.isArray(lista) ? lista : []).filter((x) => typeof x.id === 'string')
      const maiorId = itens.reduce((m, x) => (maior(String(x.id), m) ? String(x.id) : m), e.ultimo)
      // a primeira leitura só marca o ponto de partida
      if (!e.ultimo) {
        e.ultimo = maiorId || '0'
        return
      }
      const novos = itens.filter((x) => maior(String(x.id), e.ultimo)).reverse()
      e.ultimo = maiorId
      for (const x of novos) {
        const ev = leEventoGithub(
          String(x.type ?? ''),
          x.payload,
          typeof x.repo?.name === 'string' ? x.repo.name : repo,
          e.branch,
        )
        if (ev && ev.repo === repo) this.o.entrega(ws, ev)
      }
    } catch (erro) {
      e.erro = (erro as Error).message.slice(0, 200)
    }
  }
}
