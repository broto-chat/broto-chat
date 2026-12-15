import { createHash, createPublicKey, verify } from 'node:crypto'

/**
 * Chave pública minisign (ADR 0072) que assina o SHA256SUMS de cada lançamento. Vazia até o
 * Enrick gerar a chave: enquanto estiver vazia, nenhuma atualização é aceita. O `instalar.sh` ganha o
 * mesmo valor quando a verificação for ligada.
 */
export const CHAVE_PUBLICA = ''

const PREFIXO_ED25519_DER = Buffer.from('302a300506032b6570032100', 'hex')

function base64(linha: string | undefined, tamanho: number, o: string): Buffer {
  const b = Buffer.from((linha ?? '').trim(), 'base64')
  if (b.length !== tamanho) throw new Error(`${o} inválida`)
  return b
}

function confere(msg: Buffer, assinatura: Buffer, pk: Buffer) {
  const chave = createPublicKey({
    key: Buffer.concat([PREFIXO_ED25519_DER, pk]),
    format: 'der',
    type: 'spki',
  })
  return verify(null, msg, chave, assinatura)
}

/**
 * Confere a assinatura minisign (.minisig) do SHA256SUMS. Aceita as duas formas do minisign:
 * "Ed" (sobre o arquivo) e "ED" (sobre o BLAKE2b-512 do arquivo). Confere também a linha de
 * comentário assinado. Qualquer falha lança erro: sem assinatura que bate, nada é instalado.
 */
export function confereAssinaturaDasSomas(
  somas: string,
  minisig: string | null,
  chavePublica = CHAVE_PUBLICA,
) {
  if (!chavePublica)
    throw new Error('o app ainda não tem a chave pública de assinatura; atualização recusada')
  if (!minisig) throw new Error('a versão não traz a assinatura do SHA256SUMS; atualização recusada')
  const pub = base64(chavePublica, 42, 'chave pública')
  if (pub.subarray(0, 2).toString('latin1') !== 'Ed') throw new Error('chave pública inválida')
  const l = minisig.split(/\r?\n/)
  const sig = base64(l[1], 74, 'assinatura')
  const global = base64(l[3], 64, 'assinatura do comentário')
  const comentario = (l[2] ?? '').startsWith('trusted comment: ') ? (l[2] ?? '').slice(17) : null
  if (comentario === null) throw new Error('assinatura inválida')
  const alg = sig.subarray(0, 2).toString('latin1')
  if (alg !== 'Ed' && alg !== 'ED') throw new Error('assinatura inválida')
  if (!sig.subarray(2, 10).equals(pub.subarray(2, 10))) throw new Error('a assinatura é de outra chave')
  const dados = Buffer.from(somas, 'utf8')
  const msg = alg === 'ED' ? createHash('blake2b512').update(dados).digest() : dados
  const pk = pub.subarray(10)
  const raw = sig.subarray(10)
  if (!confere(msg, raw, pk)) throw new Error('a assinatura do SHA256SUMS não confere; atualização recusada')
  if (!confere(Buffer.concat([raw, Buffer.from(comentario, 'utf8')]), global, pk))
    throw new Error('a assinatura do SHA256SUMS não confere; atualização recusada')
}
