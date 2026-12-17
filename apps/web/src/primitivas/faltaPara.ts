export function faltaPara(ate: number, agora = Date.now()) {
  const min = Math.max(0, Math.round((ate - agora) / 60_000))
  if (min < 60) return `${Math.max(1, min)} min`
  const h = Math.round(min / 60)
  return h < 48 ? `${h} h` : `${Math.round(h / 24)} dias`
}
