const FALAS_ANTIGAS = [
  'Bom dia, time. Hoje o foco é fechar as telas de configurações.',
  'Subi a correção do composer no celular. Quem puder, testa no iPhone.',
  'O gasto da semana ficou dentro do limite, com folga.',
  'Revisei o texto do onboarding e cortei duas frases longas.',
  'A reunião de quinta mudou para as 15h.',
  'Deixei as notas da pesquisa com clientes na biblioteca.',
  'O deploy de ontem passou sem erro. Vou acompanhar os logs hoje.',
  'Alguém sabe se o beta já tem a lista de convidados final?',
  'Fechei três tarefas do quadro e abri uma nova para o modo escuro.',
  'Atualizei a planilha de preços com os números do mês.',
  'O teste no Android ficou bom, só o teclado cobre o botão de enviar.',
  'Combinado, sigo com a versão B do anúncio.',
]

export function falasAntigasDoGeral<A>(vozes: readonly [A, ...A[]], dia: number, hora: number, total = 160) {
  return Array.from({ length: total }, (_, i) => ({
    autor: vozes[i % vozes.length] ?? vozes[0],
    texto: FALAS_ANTIGAS[i % FALAS_ANTIGAS.length] ?? '',
    atras: 30 * dia - i * 4 * hora,
  }))
}
