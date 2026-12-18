import { describe, expect, test } from 'bun:test'
import { EXPRESSOES_BROTO } from './aparencia'
import {
  DORME_APOS_MS,
  ESTADOS_VIVO,
  estadoVivo,
  expressaoDoEstado,
  GESTO_DO_AVISO_NOTCH,
  GESTOS_VIVO,
  gestoDeEntrada,
  gestosDoMapa,
  interrompe,
  rotuloDoBroto,
  vence,
} from './brotoVivo'

describe('Broto vivo', () => {
  test('cada um dos seis estados tem gesto, expressão do mascote e rótulo', () => {
    expect(ESTADOS_VIVO).toHaveLength(6)
    for (const e of ESTADOS_VIVO) {
      const g = GESTOS_VIVO[e]
      expect((EXPRESSOES_BROTO as readonly string[]).includes(g.expressao)).toBe(true)
      expect(g.rotulo.length).toBeGreaterThan(0)
    }
    expect(gestoDeEntrada('ocioso')).toBeNull()
  })

  test('prioridade: pedido > erro > trabalhando > terminou > ocioso > dormindo', () => {
    expect(vence(['dormindo', 'terminou', 'pedido'])).toBe('pedido')
    expect(vence(['trabalhando', 'erro'])).toBe('erro')
    expect(vence(['terminou', 'trabalhando'])).toBe('trabalhando')
    expect(vence(['dormindo', 'ocioso'])).toBe('ocioso')
    expect(vence([])).toBe('ocioso')
  })

  test('só o pedido interrompe o gesto que está tocando', () => {
    expect(ESTADOS_VIVO.filter(interrompe)).toEqual(['pedido'])
  })

  test('o estado do agente vira o estado vivo', () => {
    expect(estadoVivo({ estado: 'esperando' })).toBe('pedido')
    expect(estadoVivo({ estado: 'trabalhando', pedeOk: true })).toBe('pedido')
    expect(estadoVivo({ estado: 'falhou' })).toBe('erro')
    expect(estadoVivo({ estado: 'pensando' })).toBe('trabalhando')
    expect(estadoVivo({ estado: 'respondeu' })).toBe('terminou')
    expect(estadoVivo({ estado: 'parado' })).toBe('ocioso')
    expect(estadoVivo({ estado: 'dormindo' })).toBe('dormindo')
  })

  test('dorme depois de 10 minutos parado, e não antes', () => {
    expect(estadoVivo({ estado: 'parado', paradoHaMs: DORME_APOS_MS - 1 })).toBe('ocioso')
    expect(estadoVivo({ estado: 'parado', paradoHaMs: DORME_APOS_MS })).toBe('dormindo')
    // quem está trabalhando não dorme, por mais que ninguém mexa na tela
    expect(estadoVivo({ estado: 'trabalhando', paradoHaMs: DORME_APOS_MS * 3 })).toBe('trabalhando')
  })

  test('entrega pequena concorda; grande fica orgulhosa', () => {
    expect(gestoDeEntrada('terminou')).toBe('orgulhoso')
    expect(gestoDeEntrada('terminou', { pequena: true })).toBe('concorda')
    expect(expressaoDoEstado('terminou', { pequena: true })).toBe('heureux')
    expect(gestoDeEntrada('erro', { pequena: true })).toBe('murcha')
  })

  test('o notch toca o mesmo gesto que o app no pedido, na entrega e na falha', () => {
    expect(GESTO_DO_AVISO_NOTCH).toEqual({ pedido: 'percebe-alerta', entrega: 'orgulhoso', falha: 'murcha' })
  })

  test('rótulo para quem não vê a animação', () => {
    expect(rotuloDoBroto('Davi', 'pedido')).toBe('Davi, pede seu ok')
    expect(rotuloDoBroto('Lia', 'ocioso')).toBe('Lia, parado')
  })

  test('a lista de gestos do mapa não repete', () => {
    const ids = gestosDoMapa()
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toContain('cochila')
  })
})
