/** Motor de voz: o que transforma a fala da pessoa em texto (ditado no campo e mensagens de voz). */

/** Até 5 minutos por ditado: em WAV de 16 kHz, cabe no limite de 10 MB de um pedido. */
export const LIMITE_DITADO_MS = 5 * 60_000

export type ModeloVozLocal = 'parakeet-tdt-v3' | 'whisper-small'

export interface ArquivoModeloVoz {
  /** nome do arquivo no repositório e no disco */
  nome: string
  /** tamanho em bytes, para o progresso */
  bytes: number
  /** sha256 em hexadecimal: arquivo que não bate é apagado */
  sha256: string
}

export interface CatalogoVozLocal {
  id: ModeloVozLocal
  nome: string
  descricao: string
  /** repositório no Hugging Face com os arquivos ONNX do sherpa-onnx */
  repositorio: string
  /** revisão fixa: o que baixa hoje é o mesmo que baixa amanhã */
  revisao: string
  tipo: 'transducer' | 'whisper'
  arquivos: ArquivoModeloVoz[]
}

export const MODELOS_VOZ_LOCAIS: CatalogoVozLocal[] = [
  {
    id: 'parakeet-tdt-v3',
    nome: 'Parakeet TDT v3',
    descricao: '25 línguas europeias, português incluído. O mais rápido e o mais preciso daqui.',
    repositorio: 'csukuangfj/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8',
    revisao: '47ae16ffe8296c615b38407145d645adf5f9e8c0',
    tipo: 'transducer',
    arquivos: [
      {
        nome: 'encoder.int8.onnx',
        bytes: 653_312_901,
        sha256: '269c3819b33395c9a85b68afa6378d76cb52ccb2f38cb9e657285c23e0a1ebe8',
      },
      {
        nome: 'decoder.int8.onnx',
        bytes: 11_845_274,
        sha256: '0222a86147299d4dee90edf95b6d13827edb42ad8b7c9cf0b2582f030937c0b5',
      },
      {
        nome: 'joiner.int8.onnx',
        bytes: 6_355_277,
        sha256: 'cbd02f3696e9944970111fb439d9c3fd365a80374565f13f2b9c7007d253fc98',
      },
      {
        nome: 'tokens.txt',
        bytes: 93_939,
        sha256: 'd58544679ea4bc6ac563d1f545eb7d474bd6cfa467f0a6e2c1dc1c7d37e3c35d',
      },
    ],
  },
  {
    id: 'whisper-small',
    nome: 'Whisper Small',
    descricao: 'Quase 100 línguas. Mais lento e erra mais em português.',
    repositorio: 'csukuangfj/sherpa-onnx-whisper-small',
    revisao: '8f3c18b358db4d1f2fc1eae49d75cd20989e4309',
    tipo: 'whisper',
    arquivos: [
      {
        nome: 'small-encoder.int8.onnx',
        bytes: 112_442_483,
        sha256: '4cbe7b22fa9026b843b60a68640c747de05bafb1a11b57edc0e66c232d9f33a9',
      },
      {
        nome: 'small-decoder.int8.onnx',
        bytes: 262_226_114,
        sha256: 'acad50b5c782696e91b55914cc5ab4f756f1532f76e22aa6fc615f39fb69a8ee',
      },
      {
        nome: 'small-tokens.txt',
        bytes: 816_730,
        sha256: 'b34b360dbb493e781e479794586d661700670d65564001f23024971d1f2fa126',
      },
    ],
  },
]

/** Tamanho total de um modelo local, em bytes. */
export const tamanhoDoModeloVoz = (m: CatalogoVozLocal) => m.arquivos.reduce((s, a) => s + a.bytes, 0)

export type ProvedorVoz = 'openai' | 'groq' | 'outro'

/** Serviços de transcrição no formato `/audio/transcriptions` da OpenAI. */
export const PROVEDORES_VOZ: { id: ProvedorVoz; nome: string; url: string; modelos: string[] }[] = [
  {
    id: 'openai',
    nome: 'OpenAI',
    url: 'https://api.openai.com/v1',
    modelos: ['gpt-4o-mini-transcribe', 'gpt-4o-transcribe', 'whisper-1'],
  },
  {
    id: 'groq',
    nome: 'Groq',
    url: 'https://api.groq.com/openai/v1',
    modelos: ['whisper-large-v3-turbo', 'whisper-large-v3'],
  },
  { id: 'outro', nome: 'Outro compatível com OpenAI', url: '', modelos: [] },
]

/** O provedor de um endereço compatível com OpenAI; o OpenRouter não transcreve. */
export function provedorVozDoEndereco(url: string | undefined): ProvedorVoz | null {
  if (!url) return 'openai'
  if (/openrouter\.ai/.test(url)) return null
  if (/groq\.com/.test(url)) return 'groq'
  if (/api\.openai\.com/.test(url)) return 'openai'
  return 'outro'
}

/**
 * O motor escolhido para o workspace. Sem escolha (null), vale o automático: os segredos VOZ_* ou
 * a conta OpenAI ou Groq que o time já pôs.
 */
export type MotorVoz =
  | { tipo: 'local'; modelo: ModeloVozLocal }
  /** uma conta de IA que o time já cadastrou (OpenAI ou compatível) */
  | { tipo: 'conta'; contaId: string; modelo: string }
  /** uma chave só da voz, guardada cifrada no segredo VOZ_API_KEY */
  | { tipo: 'chave'; provedor: ProvedorVoz; url?: string; modelo: string }

export type EstadoModeloVoz =
  | { estado: 'ausente' }
  | { estado: 'baixando'; feitos: number; total: number }
  | { estado: 'pronto' }
  | { estado: 'erro'; motivo: string }

/** O que a tela lê em GET /voz. */
export interface SituacaoVoz {
  /** se o ditado e as mensagens de voz viram texto agora */
  transcreve: boolean
  /** o motor escolhido; null é o automático */
  motor: MotorVoz | null
  /** em texto, o que transcreve de fato (ex. "Parakeet TDT v3, neste servidor") */
  usando: string | null
  /** se quem transcreve roda neste servidor: aí o ditado ao vivo mostra também o texto provisório */
  local: boolean
  /** se este servidor consegue rodar modelos locais (o pacote nativo carregou) */
  localDisponivel: boolean
  locais: { id: ModeloVozLocal; situacao: EstadoModeloVoz }[]
  /** se há uma chave só da voz guardada (o valor nunca volta) */
  chaveGuardada: boolean
}
