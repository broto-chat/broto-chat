import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, extname } from 'node:path'
import { type RespostaBaixado, type RespostaBaixados, resumoDeArquivo } from '@broto/tipos'
import {
  type Contexto,
  dentro,
  type Ferramenta,
  foto,
  maquinaLivre,
  obj,
  str,
  tamanhoLegivel,
  texto,
} from './comum'

const nomeDeArquivo = (n: string) =>
  n
    .replace(/[/\\\0]/g, '_')
    .replace(/^\.+/, '')
    .slice(0, 120) || 'arquivo'

async function esperaTelaLivre(ctx: Contexto, ms = 15_000) {
  const m = ctx.maquina
  if (!m) return false
  const fim = Date.now() + ms
  while (Date.now() < fim) {
    if (!m.central.assumidaPor(m.id, ctx.agente.id)) return true
    await Bun.sleep(500)
  }
  return !m.central.assumidaPor(m.id, ctx.agente.id)
}

export const ORDEM = 12

export const ferramentas: Ferramenta[] = [
  {
    nome: 'navegador_reiniciar',
    grupo: 'computador',
    nivel: 'escrever',
    descricao:
      'Fecha o seu navegador quando ele travar, não responder ou ficar cheio de abas, para abrir de novo com navegador_abrir. Os logins ficam: o perfil é o mesmo.',
    parametros: obj({}),
    risco: () => 'baixo',
    titulo: () => 'Reiniciar o navegador',
    async executa(ctx) {
      const m = maquinaLivre(ctx)
      await m.central.pede(m.id, { tipo: 'navegador-fecha', agente: ctx.agente.id }, 20_000)
      return 'Navegador fechado. Abra de novo com navegador_abrir; os logins continuam.'
    },
  },
  {
    nome: 'navegador_baixados',
    grupo: 'computador',
    nivel: 'ler',
    descricao:
      'Lista o que o seu navegador baixou (planilhas, PDFs, relatórios), do mais novo ao mais velho. Depois de clicar em baixar, espere uns segundos e confira aqui.',
    parametros: obj({}),
    risco: () => 'baixo',
    deFora: () => 'lista de downloads do navegador',
    titulo: () => 'Ver os downloads',
    async executa(ctx) {
      const m = ctx.maquina
      if (!m) throw new Error('você não tem uma máquina')
      const r = await m.central.pede<RespostaBaixados>(
        m.id,
        { tipo: 'baixados', agente: ctx.agente.id },
        20_000,
      )
      if (!r.arquivos.length)
        return 'Nenhum download terminado ainda. Se acabou de clicar em baixar, espere uns segundos e olhe de novo.'
      const agora = Date.now()
      return r.arquivos
        .map(
          (a) =>
            `- ${a.nome} · ${tamanhoLegivel(a.tamanho)} · há ${Math.max(0, Math.round((agora - a.em) / 60_000))} min`,
        )
        .join('\n')
    },
  },
  {
    nome: 'entregar_baixado',
    grupo: 'computador',
    nivel: 'ler',
    descricao:
      'Entrega na conversa um arquivo que o seu navegador baixou (veja o nome em navegador_baixados). Ele vira um cartão para a pessoa abrir e baixar, e fica também na sua pasta, em baixados/. Até 10 MB.',
    parametros: obj(
      { nome: str('o nome do arquivo, como aparece em navegador_baixados'), titulo: str('título curto') },
      ['nome'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Entregar ${texto(a.titulo, texto(a.nome))}`,
    async executa(ctx, a) {
      const m = ctx.maquina
      if (!m) throw new Error('você não tem uma máquina')
      const r = await m.central.pede<RespostaBaixado>(
        m.id,
        { tipo: 'baixado', agente: ctx.agente.id, nome: texto(a.nome) },
        60_000,
      )
      const caminho = `baixados/${nomeDeArquivo(r.nome)}`
      const alvo = dentro(ctx.pasta, caminho)
      await mkdir(dirname(alvo), { recursive: true })
      const bytes = Buffer.from(r.base64, 'base64')
      await writeFile(alvo, bytes)
      const formato = extname(caminho).slice(1).toLowerCase() || 'bin'
      const e = ctx.db.criaEntrega({
        workspaceId: ctx.agente.workspaceId,
        agenteId: ctx.agente.id,
        execucaoId: ctx.execucao.id,
        titulo: texto(a.titulo, r.nome),
        formato,
        caminho,
        tamanho: bytes.length,
      })
      ctx.partes.push({
        tipo: 'entrega',
        entregaId: e.id,
        titulo: e.titulo,
        formato,
        resumo: resumoDeArquivo(formato, bytes, bytes.length),
      })
      ctx.avisa({ tipo: 'entrega', entrega: e })
      return `Entrega criada: ${e.titulo} (${tamanhoLegivel(bytes.length)}). A pessoa já pode abrir na conversa.`
    },
  },
  {
    nome: 'pedir_ajuda_na_tela',
    grupo: 'computador',
    nivel: 'ler',
    pedePessoa: true,
    categoria: 'agentes',
    descricao:
      'Pede a uma pessoa que assuma a sua tela e faça algo que só ela pode: entrar numa conta, um código que chegou no celular dela, uma verificação "não sou um robô", aceitar um termo, escolher entre contas. ' +
      'Ela abre a sua tela pela conversa, faz e devolve; você espera e depois segue do ponto onde ela deixou. ' +
      'Deixe a tela na página certa antes de pedir e diga exatamente o que precisa. Nunca tente resolver verificação de robô sozinho.',
    parametros: obj(
      {
        o_que: str('o que a pessoa precisa fazer, numa frase: "Entrar na conta Google da empresa"'),
        detalhe: str('opcional: onde está, o que já tentou, o que fazer depois'),
      },
      ['o_que'],
    ),
    risco: () => 'baixo',
    titulo: (a) => `Preciso de você na tela: ${texto(a.o_que).slice(0, 160)}`,
    async executa(ctx) {
      const ap = ctx.chamadaId ? ctx.db.aprovacaoDaChamada(ctx.execucao.id, ctx.chamadaId) : null
      const quem = ap?.decididaPor ? (ctx.db.pessoa(ap.decididaPor)?.nome ?? 'A pessoa') : 'A pessoa'
      const nota = ap?.resposta && ap.resposta !== 'feito' ? ` Recado: ${ap.resposta}` : ''
      const base = `${quem} fez o que você pediu na tela e devolveu o controle.${nota} Olhe de novo antes de seguir: a página pode ter mudado.`
      if (!(await esperaTelaLivre(ctx)))
        return `${base} A tela ainda está com ${quem}; espere ou siga só com comandos.`
      try {
        return await foto(ctx, base)
      } catch {
        return base
      }
    },
  },
]
