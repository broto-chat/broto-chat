import { describe, expect, test } from 'bun:test'
import { jsPreencher } from './pagina'

/** Roda o script da página num DOM mínimo: um só campo, do tipo dado. */
function roda(
  js: string,
  tipo: string,
  hostname = 'x.com',
  como: { select?: boolean; editavel?: boolean } = {},
) {
  class Campo {
    _v = ''
    get value() {
      return this._v
    }
    set value(v: string) {
      this._v = v
    }
    type = tipo
    name = 'q'
    placeholder = ''
    form = null
    isContentEditable = como.editavel ?? false
    labels = null
    innerText = ''
    getAttribute() {
      return null
    }
    getBoundingClientRect() {
      return { width: 10, height: 10 }
    }
    scrollIntoView() {}
    focus() {}
    dispatchEvent() {}
  }
  class Outro {}
  const campo = new Campo()
  const document = { querySelector: () => campo, querySelectorAll: () => [campo] }
  const corpo = `const HTMLInputElement = ${como.select ? 'Outro' : 'Campo'}; const HTMLTextAreaElement = Outro; const HTMLSelectElement = Outro
    return ${js}`
  const r = new Function('document', 'location', 'Campo', 'Outro', 'Event', 'KeyboardEvent', corpo)(
    document,
    { hostname },
    Campo,
    Outro,
    Event,
    Event,
  )
  return { r, campo }
}

describe('jsPreencher com tipo (cofre_digitar)', () => {
  test('a senha só entra em campo de senha', () => {
    expect(() => roda(jsPreencher('q', 'segredo', false, 'senha'), 'text')).toThrow(
      'a senha só vai em campo de senha',
    )
    const ok = roda(jsPreencher('q', 'segredo', false, 'senha'), 'password')
    expect(ok.campo.value).toBe('segredo')
  })

  test('o usuário não entra em campo de senha', () => {
    expect(() => roda(jsPreencher('q', 'ana', false, 'usuario'), 'password')).toThrow(
      'o usuário não vai em campo de senha',
    )
    expect(roda(jsPreencher('q', 'ana', false, 'usuario'), 'text').campo.value).toBe('ana')
  })

  test('sem tipo (navegador_preencher) nada muda', () => {
    expect(roda(jsPreencher('q', 'x', false), 'text').campo.value).toBe('x')
  })

  test('o item do cofre só vale no site dele', () => {
    const js = jsPreencher('q', 'segredo', false, 'senha', 'banco.com')
    expect(() => roda(js, 'password', 'evil.com')).toThrow('não vale para o site')
    expect(() => roda(js, 'password', 'banco.com.evil.com')).toThrow('não vale para o site')
    expect(roda(js, 'password', 'banco.com').campo.value).toBe('segredo')
    expect(roda(js, 'password', 'www.banco.com').campo.value).toBe('segredo')
  })

  test('select, textarea e contenteditable não recebem valor do cofre', () => {
    const js = jsPreencher('q', 'segredo', false, 'senha')
    expect(() => roda(js, 'password', 'x.com', { select: true })).toThrow(
      'só preenche campo de texto ou de senha',
    )
    expect(() => roda(js, 'password', 'x.com', { editavel: true })).toThrow(
      'só preenche campo de texto ou de senha',
    )
    const u = jsPreencher('q', 'ana', false, 'usuario')
    expect(() => roda(u, 'text', 'x.com', { select: true })).toThrow('só preenche campo de texto ou de senha')
    expect(() => roda(u, 'text', 'x.com', { editavel: true })).toThrow(
      'só preenche campo de texto ou de senha',
    )
  })
})
