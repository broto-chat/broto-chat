import { describe, expect, test } from 'bun:test'
import { fonteDoSegredo } from './fonteDoSegredo'

const base = { temArquivo: false, temKeychain: false, adhoc: false, cofreDisponivel: () => true }

describe('fonteDoSegredo', () => {
  test('arquivo existente vence tudo e não toca no cofre', () => {
    const cofre = () => {
      throw new Error('não podia chamar')
    }
    expect(fonteDoSegredo({ ...base, temArquivo: true, adhoc: true, cofreDisponivel: cofre })).toBe('arquivo')
  })
  test('ad-hoc nunca consulta o cofre do sistema', () => {
    const cofre = () => {
      throw new Error('não podia chamar')
    }
    expect(fonteDoSegredo({ ...base, adhoc: true, cofreDisponivel: cofre })).toBe('servidor')
    expect(fonteDoSegredo({ ...base, adhoc: true, temKeychain: true, cofreDisponivel: cofre })).toBe('migrar')
  })
  test('app assinado usa o Keychain', () => {
    expect(fonteDoSegredo(base)).toBe('keychain-novo')
    expect(fonteDoSegredo({ ...base, temKeychain: true })).toBe('keychain-ler')
    expect(fonteDoSegredo({ ...base, cofreDisponivel: () => false })).toBe('indisponivel')
  })
})
