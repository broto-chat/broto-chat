import type {
  Agente,
  AppCatalogo,
  CargoTime,
  Conexao,
  Entrega,
  EstadoTela,
  Evento,
  Habilidade,
  ItemCofre,
  Maquina,
  Memoria,
  Mudanca,
  MudancaDaNota,
  OrdemRegistrada,
  PaginaWiki,
  PainelOperacao,
  PreviaSkillsDoGithub,
  Proposta,
  RegrasCerebro,
  RespostaLaco,
  RespostaSaude,
  ResumoDeUsos,
  Setor,
  UsoDeConexao,
} from '@broto/tipos'
import {
  type Caixa,
  type DadosHabilidade,
  type Ligacao,
  type MapaEquipe,
  type MudancaLote,
  type NovaConexao,
  type Nuvens,
  type Provedores,
  pede,
  type ResumoDeVolta,
  type UsoDia,
  type UsoEquipe,
  type UsoTela,
  w,
} from '../api'

export const apiAdministracao = {
  provedores: (ws: string) => pede<Provedores>('GET', w(ws, '/provedores')),
  salvaSegredo: (ws: string, nome: string, valor: string) =>
    pede('PUT', w(ws, `/segredos/${nome}`), { valor }),
  apagaSegredo: (ws: string, nome: string) => pede('DELETE', w(ws, `/segredos/${nome}`)),
  uso: (ws: string, dias = 7) =>
    pede<{ agenteId: string; execucoes: number; entrada: number; saida: number }[]>(
      'GET',
      w(ws, `/uso?dias=${dias}`),
    ),
  auditoria: (ws: string, f: { desde?: number; ate?: number; ator?: string } = {}) =>
    pede<Evento[]>(
      'GET',
      w(
        ws,
        `/auditoria?${Object.entries(f)
          .filter(([, v]) => v !== undefined && v !== '')
          .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
          .join('&')}`,
      ),
    ),
  usoDiario: (ws: string, dias = 30) => pede<UsoDia[]>('GET', w(ws, `/uso/diario?dias=${dias}`)),

  mudancas: (ws: string, alvo?: string) =>
    pede<Mudanca[]>('GET', w(ws, `/mudancas${alvo ? `?alvo=${encodeURIComponent(alvo)}` : ''}`)),
  desfazMudanca: (ws: string, id: string) => pede<Mudanca>('POST', w(ws, `/mudancas/${id}/desfazer`)),
  propostas: (ws: string) => pede<Proposta[]>('GET', w(ws, '/propostas')),
  aplicaProposta: (ws: string, id: string) => pede<Proposta>('POST', w(ws, `/propostas/${id}/aplicar`)),
  recusaProposta: (ws: string, id: string) => pede<Proposta>('POST', w(ws, `/propostas/${id}/recusar`)),
  organizaMemoria: (ws: string, agenteId: string) =>
    pede<{ antes: number; depois: number; juntadas: number; removidas: number }>(
      'POST',
      w(ws, `/agentes/${agenteId}/memoria/organizar`),
    ),
  detalheExecucao: (ws: string, id: string) =>
    pede<import('../respostas').DetalheDaExecucao>('GET', w(ws, `/execucoes/${id}/detalhe`)),
  memorias: (ws: string, agenteId: string) => pede<Memoria[]>('GET', w(ws, `/agentes/${agenteId}/memorias`)),
  criaMemoria: (ws: string, agenteId: string, texto: string) =>
    pede<Memoria>('POST', w(ws, `/agentes/${agenteId}/memorias`), { texto }),
  mudaMemoria: (ws: string, id: string, d: Partial<Pick<Memoria, 'texto' | 'estado'>>) =>
    pede<Memoria>('PATCH', w(ws, `/memorias/${id}`), d),
  apagaMemoria: (ws: string, id: string) => pede('DELETE', w(ws, `/memorias/${id}`)),

  habilidades: (ws: string) => pede<Habilidade[]>('GET', w(ws, '/habilidades')),
  criaHabilidade: (
    ws: string,
    d: Partial<DadosHabilidade> & Pick<DadosHabilidade, 'nome' | 'titulo' | 'instrucao'>,
  ) => pede<Habilidade>('POST', w(ws, '/habilidades'), d),
  mudaHabilidade: (ws: string, id: string, d: Partial<DadosHabilidade>) =>
    pede<Habilidade>('PATCH', w(ws, `/habilidades/${id}`), d),
  apagaHabilidade: (ws: string, id: string) => pede('DELETE', w(ws, `/habilidades/${id}`)),
  importaSkill: (ws: string, texto: string) =>
    pede<Habilidade>('POST', w(ws, '/habilidades/importar'), { texto }),
  previaSkillsGithub: (ws: string, url: string) =>
    pede<PreviaSkillsDoGithub>('POST', w(ws, '/habilidades/github/previa'), { url }),
  importaSkillsGithub: (ws: string, url: string, caminhos: string[]) =>
    pede<{ criadas: Habilidade[]; puladas: { nome: string; motivo: string }[] }>(
      'POST',
      w(ws, '/habilidades/github/importar'),
      { url, caminhos },
    ),
  maquinas: (ws: string) => pede<Maquina[]>('GET', w(ws, '/maquinas')),
  nuvens: (ws: string) => pede<Nuvens>('GET', w(ws, '/nuvens')),
  precosNuvem: (ws: string, provedor: string) =>
    pede<Record<string, number>>('GET', w(ws, `/nuvens/${provedor}/precos`)),
  criaMaquina: (
    ws: string,
    d: {
      nome: string
      tipo: Maquina['tipo']
      provedor?: string
      regiao?: string
      tamanho?: string
    },
  ) => pede<{ maquina: Maquina; token?: string; comando?: string }>('POST', w(ws, '/maquinas'), d),
  novoTokenMaquina: (ws: string, id: string) =>
    pede<{ token: string; comando: string }>('POST', w(ws, `/maquinas/${id}/token`)),
  mudaMaquina: (ws: string, id: string, d: { nome: string }) =>
    pede<Maquina>('PATCH', w(ws, `/maquinas/${id}`), d),
  apagaMaquina: (ws: string, id: string) => pede('DELETE', w(ws, `/maquinas/${id}`)),
  saudeMaquina: (ws: string, id: string) => pede<RespostaSaude>('GET', w(ws, `/maquinas/${id}/saude`)),
  reiniciaMaquina: (ws: string, id: string) => pede('POST', w(ws, `/maquinas/${id}/reiniciar`)),
  registroMaquina: (ws: string, id: string) =>
    pede<{ eventos: Evento[]; ordens: OrdemRegistrada[] }>('GET', w(ws, `/maquinas/${id}/registro`)),
  estadoTela: (ws: string, maquina: string, agente: string) =>
    pede<EstadoTela>('GET', w(ws, `/maquinas/${maquina}/tela/${agente}`)),
  usoTela: (ws: string, maquina: string, agente: string) =>
    pede<UsoTela>('GET', w(ws, `/maquinas/${maquina}/tela/${agente}/uso`)),
  urlFotoTela: (ws: string, maquina: string, agente: string) =>
    `/api/w/${ws}/maquinas/${maquina}/tela/${agente}/foto?t=${Date.now()}`,
  urlMiniaturaTela: (ws: string, maquina: string, agente: string, largura = 480) =>
    `/api/w/${ws}/maquinas/${maquina}/tela/${agente}/miniatura?largura=${largura}&t=${Date.now()}`,
  urlTelaAoVivo: (ws: string, maquina: string, agente: string, assumir: boolean) =>
    `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/w/${ws}/maquinas/${maquina}/tela/${agente}?modo=${assumir ? 'assumir' : 'assistir'}`,
  cofre: (ws: string) => pede<ItemCofre[]>('GET', w(ws, '/cofre')),
  criaItemCofre: (
    ws: string,
    d: Pick<ItemCofre, 'tipo' | 'nome' | 'site' | 'usuario' | 'descricao' | 'agentes'> &
      Partial<Pick<ItemCofre, 'expiraEm'>> & { valor: string },
  ) => pede<ItemCofre>('POST', w(ws, '/cofre'), d),
  mudaItemCofre: (
    ws: string,
    id: string,
    d: Partial<
      Pick<ItemCofre, 'nome' | 'site' | 'usuario' | 'descricao' | 'agentes' | 'expiraEm'> & { valor: string }
    >,
  ) => pede<ItemCofre>('PATCH', w(ws, `/cofre/${id}`), d),
  historicoCofre: (ws: string, id: string) => pede<Evento[]>('GET', w(ws, `/cofre/${id}/historico`)),
  apagaItemCofre: (ws: string, id: string) => pede('DELETE', w(ws, `/cofre/${id}`)),
  caixa: (ws: string) => pede<Caixa>('GET', w(ws, '/caixa')),
  operacao: (ws: string) => pede<PainelOperacao>('GET', w(ws, '/operacao')),
  lacoDoProjeto: (ws: string, repo: string) =>
    pede<RespostaLaco>('GET', w(ws, `/operacao/laco?repo=${encodeURIComponent(repo)}`)),
  caixaVista: (ws: string) => pede<Caixa>('POST', w(ws, '/caixa/vista')),
  caixaArquiva: (ws: string, chaves: string[]) => pede<Caixa>('POST', w(ws, '/caixa/arquiva'), { chaves }),
  resumo: (ws: string, dispositivo: string) =>
    pede<ResumoDeVolta>('GET', w(ws, `/resumo?dispositivo=${encodeURIComponent(dispositivo)}`)),
  resumoVisita: (ws: string, dispositivo: string) => pede('POST', w(ws, '/resumo/visita'), { dispositivo }),
  resumoDispensa: (ws: string, dispositivo: string) =>
    pede('POST', w(ws, '/resumo/dispensa'), { dispositivo }),
  wiki: (ws: string) => pede<PaginaWiki[]>('GET', w(ws, '/wiki')),
  criaPagina: (
    ws: string,
    d: { titulo: string; corpo: string } & Partial<Pick<PaginaWiki, 'tipo' | 'resumo' | 'tags' | 'setorId'>>,
  ) => pede<PaginaWiki>('POST', w(ws, '/wiki'), d),
  mudaPagina: (ws: string, id: string, d: MudancaDaNota) =>
    pede<PaginaWiki>('PATCH', w(ws, `/wiki/${id}`), d),
  buscaCerebro: (ws: string, q: string, tipo?: string) =>
    pede<{ id: string; trecho: string }[]>(
      'GET',
      w(ws, `/cerebro/busca?q=${encodeURIComponent(q)}${tipo ? `&tipo=${encodeURIComponent(tipo)}` : ''}`),
    ),
  revisaNota: (ws: string, id: string, acao: 'aceitar' | 'descartar') =>
    pede<PaginaWiki | { ok: true }>('POST', w(ws, `/wiki/${id}/revisao`), { acao }),
  confirmaNota: (ws: string, id: string) => pede<PaginaWiki>('POST', w(ws, `/wiki/${id}/confirmar`)),
  exportaCerebro: (ws: string) =>
    pede<{ regras: RegrasCerebro; arquivos: { caminho: string; conteudo: string }[] }>(
      'GET',
      w(ws, '/cerebro/exportar'),
    ),
  importaCerebro: (ws: string, arquivos: { caminho: string; conteudo: string }[]) =>
    pede<{ criadas: number; atualizadas: number; recusadas: { caminho: string; motivo: string }[] }>(
      'POST',
      w(ws, '/cerebro/importar'),
      { arquivos },
    ),
  apagaPagina: (ws: string, id: string) => pede('DELETE', w(ws, `/wiki/${id}`)),

  fixaEntrega: (ws: string, id: string, fixada: boolean) =>
    pede<Entrega>('POST', w(ws, `/entregas/${id}/fixar`), { fixada }),
  conexoes: (ws: string) => pede<Conexao[]>('GET', w(ws, '/conexoes')),
  catalogoApps: (ws: string) => pede<{ stdio: boolean; apps: AppCatalogo[] }>('GET', w(ws, '/catalogo-apps')),
  criaConexao: (ws: string, d: NovaConexao) => pede<Ligacao>('POST', w(ws, '/conexoes'), d),
  mudaConexao: (
    ws: string,
    id: string,
    d: Partial<Pick<NovaConexao, 'nome' | 'url' | 'args' | 'token' | 'clienteId' | 'clienteSegredo'>> & {
      ligada?: boolean
    },
  ) => pede<Conexao>('PATCH', w(ws, `/conexoes/${id}`), d),
  testaConexao: (ws: string, id: string) => pede<Ligacao>('POST', w(ws, `/conexoes/${id}/testar`)),
  usosDasConexoes: (ws: string) => pede<Record<string, ResumoDeUsos>>('GET', w(ws, '/conexoes/usos')),
  usosDaConexao: (ws: string, id: string) => pede<UsoDeConexao[]>('GET', w(ws, `/conexoes/${id}/usos`)),
  marcaLeitura: (ws: string, id: string, nome: string, soLeitura: boolean, impressao: string) =>
    pede<Conexao>('PUT', w(ws, `/conexoes/${id}/ferramentas/${encodeURIComponent(nome)}/leitura`), {
      soLeitura,
      impressao,
    }),
  reconectaConexao: (
    ws: string,
    id: string,
    d: Pick<NovaConexao, 'token' | 'email' | 'clienteId' | 'clienteSegredo' | 'cabecalhos'>,
  ) => pede<Ligacao>('POST', w(ws, `/conexoes/${id}/reconectar`), d),
  apagaConexao: (ws: string, id: string) => pede('DELETE', w(ws, `/conexoes/${id}`)),

  criaSetor: (
    ws: string,
    d: Pick<Setor, 'nome'> & Partial<Pick<Setor, 'cor' | 'responsavelId'>> & { agentes?: string[] },
  ) => pede<Setor>('POST', w(ws, '/setores'), d),
  mudaSetor: (
    ws: string,
    id: string,
    d: Partial<Pick<Setor, 'nome' | 'cor' | 'responsavelId' | 'substitutoId' | 'supervisorId' | 'autonomia'>>,
  ) => pede<Setor>('PATCH', w(ws, `/setores/${id}`), d),
  ordenaSetores: (ws: string, ids: string[]) => pede<Setor[]>('POST', w(ws, '/setores/ordem'), { ids }),
  apagaSetor: (ws: string, id: string) => pede('DELETE', w(ws, `/setores/${id}`)),
  lote: (ws: string, itens: MudancaLote[]) =>
    pede<{ feitos: Agente[]; recusados: { id: string; nome: string; motivo: string }[] }>(
      'POST',
      w(ws, '/agentes/lote'),
      { itens },
    ),
  criaCargoTime: (
    ws: string,
    d: Pick<CargoTime, 'nome'> & Partial<Pick<CargoTime, 'cor' | 'descricao' | 'permissoes'>>,
  ) => pede<CargoTime>('POST', w(ws, '/cargos'), d),
  mudaCargoTime: (
    ws: string,
    id: string,
    d: Partial<Pick<CargoTime, 'nome' | 'cor' | 'descricao' | 'permissoes'>>,
  ) => pede<CargoTime>('PATCH', w(ws, `/cargos/${id}`), d),
  apagaCargoTime: (ws: string, id: string) => pede('DELETE', w(ws, `/cargos/${id}`)),
  mapa: (ws: string) => pede<MapaEquipe>('GET', w(ws, '/equipe/mapa')),
  moveNoMapa: (ws: string, d: { agenteId: string; de: string | null; para: string | null }) =>
    pede('POST', w(ws, '/equipe/mapa/mover'), d),
  usoEquipe: (ws: string, dias = 0) =>
    pede<UsoEquipe>('GET', w(ws, `/equipe/uso${dias ? `?dias=${dias}` : ''}`)),
}
