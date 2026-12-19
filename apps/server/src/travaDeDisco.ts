/**
 * A trava de disco do servidor. Com o disco quase cheio, o banco começa a falhar no meio de uma
 * gravação ("disk I/O error"): uma mensagem sai cortada, uma execução fica pela metade, o servidor
 * cai e volta. Antes disso, o broto para os agentes de propósito, com espaço de sobra para fechar
 * o que estava aberto, e diz por quê. Com espaço de volta, tudo segue de onde parou.
 *
 * Níveis, pelo espaço livre na pasta de dados:
 * - abaixo de 5 GB: aviso (Problemas e o cartão "Espaço em disco");
 * - abaixo de 2 GB: trava (agentes parados, pedidos que gravam recusados com 507);
 * - a trava só sai com 3 GB livres, para não ligar e desligar na beira.
 *
 * Funções puras e uma classe sem banco: o app liga as pontas.
 */

const GB = 1024 ** 3

export const DISCO_AVISO = 5 * GB
export const DISCO_TRAVA = 2 * GB
export const DISCO_DESTRAVA = 3 * GB

export type Disco = { livre: number; total: number } | null

/** Se o servidor deve ficar travado, dado o espaço livre e se ele já está travado. */
export function deveTravar(livre: number | null, travadoAgora: boolean): boolean {
  // sem leitura (o sistema não disse): fica como está, nunca trava nem destrava no escuro
  if (livre === null || !Number.isFinite(livre)) return travadoAgora
  return travadoAgora ? livre < DISCO_DESTRAVA : livre < DISCO_TRAVA
}

export const emGb = (b: number) => `${(b / GB).toFixed(1).replace('.', ',')} GB`

/** O texto para quem esbarra na trava. */
export function textoDaTrava(livre: number) {
  return `O disco do servidor está quase cheio (${emGb(livre)} livres). Os agentes pararam para nada ser gravado pela metade, e nada que muda dados é aceito até liberar espaço. Com ${emGb(DISCO_DESTRAVA)} livres, tudo volta sozinho de onde parou.`
}

/** Pedidos que podem passar mesmo travado: entrar, sair, liberar espaço e o que só lê ou apaga. */
export function passaTravado(metodo: string, caminho: string) {
  if (metodo === 'GET' || metodo === 'HEAD' || metodo === 'OPTIONS' || metodo === 'DELETE') return true
  return [
    '/api/conta/entrar',
    '/api/conta/sair',
    '/api/conta/entrar-neste-computador',
    '/api/servidor/disco/copias-antigas',
  ].includes(caminho)
}

export interface OpcoesTrava {
  ler: () => Disco
  aoTravar: (livre: number) => void
  aoDestravar: (livre: number) => void
}

export class TravaDeDisco {
  private travadoEm: number | null = null
  private ultimo: Disco = null
  constructor(private readonly o: OpcoesTrava) {}

  get travado() {
    return this.travadoEm !== null
  }

  /** O estado para a tela: travado, quanto há livre e a partir de quanto destrava. */
  get estado() {
    return {
      travado: this.travado,
      desde: this.travadoEm,
      livre: this.ultimo?.livre ?? null,
      total: this.ultimo?.total ?? null,
      destravaCom: DISCO_DESTRAVA,
    }
  }

  /** Lê o disco e trava ou destrava. Devolve se mudou. */
  confere(agora = Date.now()) {
    const d = this.o.ler()
    if (d) this.ultimo = d
    const travar = deveTravar(d?.livre ?? null, this.travado)
    if (travar === this.travado) return false
    if (travar) {
      this.travadoEm = agora
      this.o.aoTravar(d?.livre ?? 0)
    } else {
      this.travadoEm = null
      this.o.aoDestravar(d?.livre ?? 0)
    }
    return true
  }
}
