/** Menor app de computador que este servidor aceita. Sobe só quando o servidor muda algo que app antigo não entende. */
export const VERSAO_MINIMA_APP = '0.0.0'

/** Menor servidor com que este app conversa. Sobe só quando o app passa a depender de algo novo do servidor. */
export const VERSAO_MINIMA_SERVIDOR = '0.0.0'

/** Compara versões `1.2.3` (sufixo `-rc` é ignorado). Negativo: a < b; 0: iguais; positivo: a > b. */
export function comparaVersoes(a: string, b: string): number {
  const p = (v: string) =>
    v
      .split('-')[0]
      ?.split('.')
      .map((n) => Number.parseInt(n, 10) || 0) ?? []
  const x = p(a)
  const y = p(b)
  for (let i = 0; i < Math.max(x.length, y.length, 3); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0)
    if (d !== 0) return d
  }
  return 0
}

export type SaudeServidor = { versao?: string; versaoMinimaApp?: string }

/**
 * O que dizer quando app e servidor não combinam, ou null se está tudo certo. Servidor sem
 * `versaoMinimaApp` (mais antigo que este campo) não bloqueia: só a versão do app contra o mínimo
 * de servidor que o app exige.
 */
export function avisoDeVersao(
  app: string,
  saude: SaudeServidor,
  minimaServidor: string = VERSAO_MINIMA_SERVIDOR,
): { quem: 'app' | 'servidor'; texto: string } | null {
  if (saude.versaoMinimaApp && comparaVersoes(app, saude.versaoMinimaApp) < 0)
    return {
      quem: 'app',
      texto: `Este app (${app}) é antigo para este servidor. Atualize para a versão ${saude.versaoMinimaApp} ou mais nova.`,
    }
  if (saude.versao && comparaVersoes(saude.versao, minimaServidor) < 0)
    return {
      quem: 'servidor',
      texto: `O servidor (${saude.versao}) é antigo para este app. Quem cuida dele precisa atualizar para a versão ${minimaServidor} ou mais nova.`,
    }
  return null
}

export interface PassoDepois {
  tipo: string
  texto: string
  ir?: string
}

export interface NotasDaVersao {
  versao: string
  desde: string | null
  notas: string[]
  versoes: { versao: string; notas: string[] }[]
  passos: PassoDepois[]
  visto: boolean
}

export interface VersaoClaudeCode {
  instalada: string | null
  maisNova: string | null
  atrasada: boolean
}

export type NivelDoDisco = 'ok' | 'quase'

export interface LivreNoDisco {
  livre: number
  total: number
  nivel: NivelDoDisco
}

export function nivelDoDisco(livre: number, total: number): NivelDoDisco {
  return livre < Math.min(total * 0.1, 5 * 1024 ** 3) ? 'quase' : 'ok'
}
