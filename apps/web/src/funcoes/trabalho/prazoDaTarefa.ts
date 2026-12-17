export function textoPrazo(prazo: number) {
  const hoje = new Date().setHours(0, 0, 0, 0)
  const dias = Math.round((new Date(prazo).setHours(0, 0, 0, 0) - hoje) / 86_400_000)
  if (dias < 0) return { texto: `atrasada ${-dias} ${dias === -1 ? 'dia' : 'dias'}`, papel: 'erro' }
  if (dias === 0) return { texto: 'hoje', papel: 'atencao' }
  if (dias === 1) return { texto: 'amanhã', papel: 'atencao' }
  return {
    texto: new Date(prazo)
      .toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' })
      .replace(/\./g, ''),
    papel: 'neutro',
  }
}
export const diaDoInput = (t: number | null) => {
  if (!t) return ''
  const d = new Date(t)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
