import { describe, expect, test } from 'bun:test'
import { anexoAceito, filtraAnexos, LIMITES_ANEXOS } from './anexosDaHabilidade'

describe('anexos de uma habilidade', () => {
  test('só texto, num caminho dentro da pasta', () => {
    expect(anexoAceito('scripts/checa.sh')).toBe(true)
    expect(anexoAceito('referencia.md')).toBe(true)
    expect(anexoAceito('SKILL.md')).toBe(false)
    expect(anexoAceito('logo.png')).toBe(false)
    expect(anexoAceito('.env')).toBe(false)
    expect(anexoAceito('scripts/.segredo.sh')).toBe(false)
    expect(anexoAceito('../fora.sh')).toBe(false)
    expect(anexoAceito('/etc/passwd.txt')).toBe(false)
    expect(anexoAceito('a\\b.sh')).toBe(false)
    expect(anexoAceito('Makefile')).toBe(false)
  })

  test('limites de tamanho e quantidade, e binário fora', () => {
    const grande = 'x'.repeat(LIMITES_ANEXOS.bytes + 1)
    const r = filtraAnexos([
      { caminho: 'b.sh', conteudo: 'echo b' },
      { caminho: 'a.sh', conteudo: 'echo a' },
      { caminho: 'grande.txt', conteudo: grande },
      { caminho: 'binario.txt', conteudo: 'a\u0000b' },
      { caminho: 'foto.png', conteudo: 'x' },
    ])
    expect(r.aceitos.map((a) => a.caminho)).toEqual(['a.sh', 'b.sh'])
    expect(r.fora.map((f) => f.caminho).sort()).toEqual(['binario.txt', 'foto.png', 'grande.txt'])
    const muitos = Array.from({ length: LIMITES_ANEXOS.arquivos + 2 }, (_, i) => ({
      caminho: `f${String(i).padStart(2, '0')}.md`,
      conteudo: 'x',
    }))
    expect(filtraAnexos(muitos).aceitos).toHaveLength(LIMITES_ANEXOS.arquivos)
  })
})
