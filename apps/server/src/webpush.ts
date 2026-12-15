import {
  createCipheriv,
  createECDH,
  createHmac,
  createPrivateKey,
  createSign,
  randomBytes,
} from 'node:crypto'
import type { Banco } from '@broto/db'
import type { Cifra } from './cifra'

/**
 * Web Push (#478) sem dependência nova: chaves VAPID (RFC 8292), corpo cifrado com aes128gcm
 * (RFC 8188 e 8291) e envio por HTTPS. A chave privada VAPID mora cifrada no banco (mesma cifra
 * dos outros segredos), nunca em arquivo de repositório, em log ou em resposta da API.
 */
export interface ChavesVapid {
  /** ponto P-256 não comprimido, em base64url: é o applicationServerKey do navegador */
  publica: string
  /** escalar de 32 bytes, em base64url (só na memória do servidor) */
  privada: string
}

export interface Inscricao {
  endpoint: string
  p256dh: string
  auth: string
}

export interface AvisoPush {
  titulo: string
  texto: string
  /** caminho aberto ao tocar no aviso (sempre do mesmo domínio) */
  url: string
  /** avisos com a mesma etiqueta se substituem */
  etiqueta?: string
}

const b64 = (b: Buffer | Uint8Array) => Buffer.from(b).toString('base64url')
const desb64 = (s: string) => Buffer.from(s, 'base64url')

const CHAVE_ESTADO = 'vapid'

/** Lê as chaves do banco (cifradas) ou gera um par novo na primeira vez. */
export async function chavesVapid(db: Banco, cifra: Cifra): Promise<ChavesVapid> {
  const guardada = db.estadoServidor<{ publica: string; privada: string }>(CHAVE_ESTADO)?.valor
  if (guardada) {
    try {
      return { publica: guardada.publica, privada: await cifra.decifra(guardada.privada) }
    } catch {
      // segredo mestre trocado: as inscrições antigas valem para a chave antiga, então gera outra
    }
  }
  const ecdh = createECDH('prime256v1')
  ecdh.generateKeys()
  const novas = { publica: b64(ecdh.getPublicKey()), privada: b64(ecdh.getPrivateKey()) }
  db.defineEstadoServidor(CHAVE_ESTADO, { publica: novas.publica, privada: await cifra.cifra(novas.privada) })
  return novas
}

/** Só os serviços de push dos navegadores: o endereço vem do cliente e nunca vira pedido a um IP interno. */
const SERVICOS = [
  /^fcm\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/,
  /(^|\.)push\.apple\.com$/,
  /(^|\.)notify\.windows\.com$/,
  /(^|\.)push\.services\.mozilla\.com$/,
]
export function endpointValido(endpoint: string): boolean {
  if (endpoint.length > 2048) return false
  let u: URL
  try {
    u = new URL(endpoint)
  } catch {
    return false
  }
  if (u.protocol !== 'https:' || u.username || u.password || u.port) return false
  return SERVICOS.some((r) => r.test(u.hostname.toLowerCase()))
}

function hkdf(sal: Buffer, ikm: Buffer, info: Buffer, tam: number) {
  const prk = createHmac('sha256', sal).update(ikm).digest()
  return createHmac('sha256', prk)
    .update(Buffer.concat([info, Buffer.from([1])]))
    .digest()
    .subarray(0, tam)
}

/** Cifra o corpo para a inscrição (RFC 8291). `efemera` e `sal` só existem para teste com vetor fixo. */
export function cifraCorpo(
  insc: Inscricao,
  texto: Buffer,
  efemera?: { privada: Buffer; sal: Buffer },
): Buffer {
  const ua = desb64(insc.p256dh)
  const autenticacao = desb64(insc.auth)
  if (ua.length !== 65 || ua[0] !== 4 || autenticacao.length !== 16) throw new Error('inscrição inválida')
  const ecdh = createECDH('prime256v1')
  if (efemera) ecdh.setPrivateKey(efemera.privada)
  else ecdh.generateKeys()
  const publicaAs = ecdh.getPublicKey()
  const sal = efemera?.sal ?? randomBytes(16)
  const segredo = ecdh.computeSecret(ua)
  const ikm = hkdf(autenticacao, segredo, Buffer.concat([Buffer.from('WebPush: info\0'), ua, publicaAs]), 32)
  const chave = hkdf(sal, ikm, Buffer.from('Content-Encoding: aes128gcm\0'), 16)
  const nonce = hkdf(sal, ikm, Buffer.from('Content-Encoding: nonce\0'), 12)
  // um registro só: texto + 0x02 (delimitador do último registro)
  const c = createCipheriv('aes-128-gcm', chave, nonce)
  const cifrado = Buffer.concat([
    c.update(Buffer.concat([texto, Buffer.from([2])])),
    c.final(),
    c.getAuthTag(),
  ])
  const tamanhoRegistro = Buffer.alloc(4)
  tamanhoRegistro.writeUInt32BE(4096)
  return Buffer.concat([sal, tamanhoRegistro, Buffer.from([publicaAs.length]), publicaAs, cifrado])
}

/** O cabeçalho Authorization do VAPID (JWT ES256, vale 12 h). */
export function autorizacaoVapid(
  endpoint: string,
  k: ChavesVapid,
  contato: string,
  agora = Date.now(),
): string {
  const u = new URL(endpoint)
  const cab = b64(Buffer.from(JSON.stringify({ typ: 'JWT', alg: 'ES256' })))
  const corpo = b64(
    Buffer.from(JSON.stringify({ aud: u.origin, exp: Math.floor(agora / 1000) + 12 * 3600, sub: contato })),
  )
  const pub = desb64(k.publica)
  const chavePrivada = createPrivateKey({
    key: {
      kty: 'EC',
      crv: 'P-256',
      d: k.privada,
      x: b64(pub.subarray(1, 33)),
      y: b64(pub.subarray(33, 65)),
    },
    format: 'jwk',
  })
  const assinatura = createSign('SHA256')
    .update(`${cab}.${corpo}`)
    .sign({ key: chavePrivada, dsaEncoding: 'ieee-p1363' })
  return `vapid t=${cab}.${corpo}.${b64(assinatura)}, k=${k.publica}`
}

export type Envio = 'enviado' | 'expirada' | 'falhou'
type Busca = (url: string, init: RequestInit) => Promise<Response>

/** Envia um aviso. 404 e 410 dizem que a inscrição morreu: quem chama apaga. */
export async function enviaPush(
  insc: Inscricao,
  aviso: AvisoPush,
  k: ChavesVapid,
  contato: string,
  busca: Busca = fetch,
): Promise<Envio> {
  if (!endpointValido(insc.endpoint)) return 'expirada'
  try {
    const corpo = cifraCorpo(insc, Buffer.from(JSON.stringify(aviso)))
    const r = await busca(insc.endpoint, {
      method: 'POST',
      headers: {
        authorization: autorizacaoVapid(insc.endpoint, k, contato),
        'content-encoding': 'aes128gcm',
        'content-type': 'application/octet-stream',
        ttl: '3600',
        urgency: 'high',
      },
      body: corpo,
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
    })
    if (r.status === 404 || r.status === 410) return 'expirada'
    return r.ok ? 'enviado' : 'falhou'
  } catch {
    return 'falhou'
  }
}
