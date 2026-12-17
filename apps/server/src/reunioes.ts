import { MODELOS_REUNIAO, type ModeloReuniao, type Reuniao, type TrechoReuniao } from '@broto/tipos'

/** m:ss (ou h:mm:ss) de um ponto da gravação. */
export const marcaDeTempo = (ms: number) => {
  const s = Math.floor(ms / 1000)
  const h = Math.floor(s / 3600)
  const mm = String(Math.floor((s % 3600) / 60)).padStart(h ? 2 : 1, '0')
  const ss = String(s % 60).padStart(2, '0')
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

/** Título de uma reunião começada sem nome: "Reunião de 16/12, 14:30", no fuso de quem gravou. */
export const tituloPadrao = (inicio: number, fuso?: string) =>
  `Reunião de ${new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    ...(fuso ? { timeZone: fuso } : {}),
  }).format(inicio)}`

const palavras = (t: string) =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((p) => p.length > 2)

/**
 * Sem fone, o microfone também capta a voz dos outros saindo do alto-falante, e o mesmo trecho
 * apareceria duas vezes. É eco quando os dois lados se cruzam no tempo e o texto do microfone é,
 * na maior parte, o mesmo do sistema.
 */
export function ehEco(
  microfone: Pick<TrechoReuniao, 'inicioMs' | 'fimMs' | 'texto'>,
  sistema: typeof microfone,
) {
  const folga = 1500
  if (microfone.fimMs + folga < sistema.inicioMs || sistema.fimMs + folga < microfone.inicioMs) return false
  const doMic = palavras(microfone.texto)
  if (!doMic.length) return false
  const doSistema = new Set(palavras(sistema.texto))
  const iguais = doMic.filter((p) => doSistema.has(p)).length
  return iguais / doMic.length >= 0.6
}

/** A transcrição como o modelo lê: uma fala por linha, com a hora e quem falou. */
export function transcricaoEmTexto(trechos: TrechoReuniao[], nome: string): string {
  const linhas: string[] = []
  let ultimo: { quem: string; texto: string[]; em: number } | null = null
  const fecha = () => {
    if (ultimo) linhas.push(`[${marcaDeTempo(ultimo.em)}] ${ultimo.quem}: ${ultimo.texto.join(' ')}`)
  }
  for (const t of [...trechos].sort((a, b) => a.inicioMs - b.inicioMs)) {
    const quem = t.quem === 'eu' ? nome : 'Outros'
    // falas seguidas da mesma pessoa viram uma linha só
    if (ultimo && ultimo.quem === quem) ultimo.texto.push(t.texto.trim())
    else {
      fecha()
      ultimo = { quem, texto: [t.texto.trim()], em: t.inicioMs }
    }
  }
  fecha()
  return linhas.join('\n')
}

/** As instruções do resumo, no formato do modelo escolhido. */
export function sistemaDoResumo(modelo: ModeloReuniao = 'geral'): string {
  const m =
    MODELOS_REUNIAO.find((x) => x.id === modelo) ?? (MODELOS_REUNIAO[0] as (typeof MODELOS_REUNIAO)[number])
  return `Você escreve as notas finais de uma reunião, em português do Brasil, a partir das notas que a pessoa tomou e da transcrição.

Regras:
- As notas da pessoa são o esqueleto: mantenha o que ela anotou, com as palavras dela sempre que der, completando com o que a transcrição mostra. O que ela anotou importa mais do que o resto.
- Na transcrição, "Outros" é o som da chamada: pode ser mais de uma pessoa. Quando os participantes forem conhecidos e der para saber quem falou pelo contexto, use o nome; na dúvida, não invente.
- Seja fiel: nada que não esteja nas notas ou na transcrição. Números, datas e nomes exatamente como foram ditos.
- Escreva em markdown, curto e direto: tópicos com "- " e, para detalhes, "  - " embaixo.
- Comece com uma linha de abertura com o assunto da reunião (sem título antes dela). Depois, nesta ordem: ${m.secoes}.
- Seção sem conteúdo não aparece.
- Próximos passos sempre como "- [ ] Responsável: ação (prazo, se dito)"; sem responsável claro, só a ação.
- Não repita a transcrição, não cite marcações de tempo, não escreva conclusão nem despedida.
- Na última linha, escreva "Título: " e um título curto (até 6 palavras) para a reunião.`
}

export const SISTEMA_PERGUNTA_REUNIAO = `Você responde perguntas sobre reuniões, em português do Brasil, só com o que está nas notas, nos resumos e nas transcrições que vêm junto.

Regras:
- Curto e direto, em markdown. Tópicos quando a resposta for uma lista.
- Quando ajudar a conferir, diga de que reunião veio e, se for da transcrição, o momento entre colchetes, como [12:30].
- Se a resposta não estiver no material, diga que não aparece nas reuniões. Não invente.
- Pedidos de texto (e-mail de retorno, mensagem para o time, plano) vêm prontos para copiar, sem comentário antes ou depois.`

/** O material de uma reunião para perguntas: contexto, notas, resumo e transcrição. */
export function materialDaReuniao(r: Reuniao, trechos: TrechoReuniao[], nome: string): string {
  return [pedidoDeResumo(r, trechos, nome), '', '## Resumo', r.resumo?.trim() || '(sem resumo)'].join('\n')
}

/** Várias reuniões, das mais novas: só os resumos (ou as notas), para caber. */
export function materialDeVarias(rs: Reuniao[]): string {
  return rs
    .map((r) =>
      [
        `# ${r.titulo} (${new Date(r.inicio).toISOString().slice(0, 10)})`,
        r.resumo?.trim() || r.notas.trim() || '(sem resumo nem notas)',
      ].join('\n'),
    )
    .join('\n\n')
    .slice(0, 60_000)
}

/** A conversa até aqui e a pergunta nova, para a IA entender o "e quem ficou com isso?". */
export function pedidoDePergunta(
  material: string,
  historico: { pergunta: string; resposta: string }[],
  pergunta: string,
) {
  const antes = historico
    .slice(-4)
    .map((h) => `Pergunta: ${h.pergunta}\nResposta: ${h.resposta}`)
    .join('\n\n')
  return [
    material,
    ...(antes ? ['', '## Perguntas anteriores', antes] : []),
    '',
    '## Pergunta',
    pergunta,
  ].join('\n')
}

/** O pedido ao modelo: o contexto da reunião, as notas e a transcrição. */
export function pedidoDeResumo(r: Reuniao, trechos: TrechoReuniao[], nome: string): string {
  const partes = [`Reunião: ${r.titulo}`, `Quem gravou: ${nome}`]
  if (r.evento?.participantes.length)
    partes.push(
      `Participantes convidados: ${r.evento.participantes.map((p) => (p.nome ? `${p.nome} <${p.email}>` : p.email)).join(', ')}`,
    )
  if (r.fim) partes.push(`Duração: ${marcaDeTempo(r.fim - r.inicio)}`)
  partes.push('', '## Notas da pessoa', r.notas.trim() || '(nenhuma)')
  partes.push('', '## Transcrição', transcricaoEmTexto(trechos, nome) || '(vazia)')
  return partes.join('\n')
}

/** Separa a última linha "Título: …" do resto do resumo. */
export function separaTitulo(texto: string): { resumo: string; titulo: string | null } {
  const linhas = texto.trim().split('\n')
  const ultima = linhas[linhas.length - 1]?.trim() ?? ''
  const m = ultima.match(/^\**t[íi]tulo\**:\**\s*\**(.+?)\**$/i)
  if (!m?.[1]) return { resumo: texto.trim(), titulo: null }
  return {
    resumo: linhas.slice(0, -1).join('\n').trim(),
    titulo:
      m[1]
        .replace(/^["“]|["”]$/g, '')
        .trim()
        .slice(0, 120) || null,
  }
}

/**
 * Sem IA (modo demonstração): as notas da pessoa e as primeiras falas, para a tela ter o que
 * mostrar. Não inventa decisões.
 */
export function resumoSemIa(r: Reuniao, trechos: TrechoReuniao[], nome: string): string {
  const partes: string[] = []
  if (r.notas.trim()) partes.push('### Suas notas', r.notas.trim())
  const falas = transcricaoEmTexto(trechos, nome).split('\n').filter(Boolean)
  if (falas.length)
    partes.push(
      '### O que foi dito',
      ...falas.slice(0, 8).map((l) => `- ${l.replace(/^\[[\d:]+\] /, '')}`),
      ...(falas.length > 8 ? [`- e mais ${falas.length - 8} falas na transcrição`] : []),
    )
  partes.push(
    '',
    '_Resumo sem IA: ligue um provedor em Ajustes › IA e uso para as decisões e os próximos passos._',
  )
  return partes.join('\n')
}
