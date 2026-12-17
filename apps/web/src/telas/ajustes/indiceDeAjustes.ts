/**
 * Os ajustes que a busca das Configurações acha, item por item: o nome, a seção (o caminho depois
 * de /ajustes) e outras palavras que alguém usaria para procurar.
 */
export interface AjusteNoIndice {
  titulo: string
  caminho: string
  termos?: string
}

export const INDICE_DE_AJUSTES: AjusteNoIndice[] = [
  { titulo: 'Foto e ícone', caminho: 'conta', termos: 'perfil avatar imagem' },
  { titulo: 'Nome e e-mail', caminho: 'conta', termos: 'perfil' },
  { titulo: 'Senha', caminho: 'conta', termos: 'trocar senha login' },
  { titulo: 'Verificação em duas etapas', caminho: 'conta', termos: '2fa autenticador totp segurança' },
  { titulo: 'Sessões abertas', caminho: 'conta', termos: 'aparelhos sair dispositivos' },
  { titulo: 'Tokens pessoais', caminho: 'conta', termos: 'api chave acesso' },
  { titulo: 'Língua dos agentes', caminho: 'conta', termos: 'idioma português inglês' },
  { titulo: 'Tema claro ou escuro', caminho: 'conta', termos: 'aparência modo escuro dark' },
  { titulo: 'Parear celular', caminho: 'onde', termos: 'qr telefone app' },
  { titulo: 'Onde o broto roda', caminho: 'onde', termos: 'servidor computador vps máquinas instalar' },
  { titulo: 'Avisos no navegador', caminho: 'notificacoes', termos: 'notificação push' },
  { titulo: 'Avisos por e-mail', caminho: 'notificacoes', termos: 'notificação email' },
  { titulo: 'Horário de silêncio', caminho: 'notificacoes', termos: 'não perturbe noite' },
  { titulo: 'Conectar ao Claude', caminho: 'claude', termos: 'mcp conector claude.ai' },
  { titulo: 'Visão geral', caminho: 'inicio', termos: 'começar pronto checklist resumo' },
  { titulo: 'Nome do workspace', caminho: 'geral', termos: 'time renomear' },
  { titulo: 'Logo e símbolo', caminho: 'geral', termos: 'marca imagem ícone' },
  { titulo: 'Cor do workspace', caminho: 'geral', termos: 'tema marca' },
  { titulo: 'Fuso horário', caminho: 'geral', termos: 'hora horário relógio' },
  { titulo: 'Braço direito', caminho: 'agentes', termos: 'agente principal seiva' },
  { titulo: 'Como os agentes falam', caminho: 'agentes', termos: 'linguagem simples técnico' },
  { titulo: 'Como fiz aberto', caminho: 'agentes', termos: 'passos' },
  { titulo: 'Autonomia e aprovações', caminho: 'autonomia', termos: 'pedir ok regras permissão' },
  { titulo: 'Contas de IA', caminho: 'ia', termos: 'claude openai anthropic chave modelo provedor' },
  { titulo: 'Ordem de uso das contas', caminho: 'ia', termos: 'limite próxima conta' },
  { titulo: 'Voz e ditado', caminho: 'ia/voz', termos: 'transcrição parakeet whisper microfone' },
  { titulo: 'Uso e custo', caminho: 'ia/uso', termos: 'gasto dinheiro tokens' },
  { titulo: 'Teto do mês', caminho: 'ia/uso', termos: 'limite gasto orçamento' },
  { titulo: 'Loja de apps', caminho: 'apps/loja', termos: 'conectar github notion slack mcp' },
  { titulo: 'Quem acessa cada app', caminho: 'apps/acesso', termos: 'agentes acesso permissão' },
  { titulo: 'Integrações', caminho: 'apps', termos: 'bots webhook telegram token' },
  { titulo: 'App do GitHub', caminho: 'apps/github', termos: 'repositório' },
  {
    titulo: 'Máquinas dos agentes',
    caminho: 'maquinas',
    termos: 'computador docker vps nuvem tela navegador',
  },
  { titulo: 'Cofre de senhas e chaves', caminho: 'cofre', termos: 'segredo login credencial' },
  { titulo: 'Importar e exportar o time', caminho: 'time', termos: 'trazer levar claude code backup' },
  { titulo: 'Convidar pessoas', caminho: 'pessoas', termos: 'convite membro time' },
  { titulo: 'O que um membro vê', caminho: 'pessoas', termos: 'visibilidade' },
  { titulo: 'Cargos e permissões', caminho: 'cargos', termos: 'admin dono acesso' },
  { titulo: 'Login com a conta da empresa', caminho: 'sso', termos: 'sso saml oidc google microsoft' },
  { titulo: 'Histórico de mudanças', caminho: 'historico', termos: 'desfazer' },
  { titulo: 'Auditoria', caminho: 'auditoria', termos: 'registro log quem fez' },
  { titulo: 'Baixar o backup', caminho: 'workspace', termos: 'exportar cópia json dados' },
  { titulo: 'Apagar o workspace', caminho: 'workspace', termos: 'excluir zona de perigo' },
  { titulo: 'Novo workspace', caminho: 'workspace', termos: 'criar outro time' },
  { titulo: 'Atualizar o servidor', caminho: 'servidor', termos: 'versão nova' },
  { titulo: 'Cópia do servidor', caminho: 'servidor', termos: 'backup disco espaço' },
  { titulo: 'Domínio e HTTPS', caminho: 'servidor', termos: 'instalar vps tailscale' },
  { titulo: 'Quem alcança este computador', caminho: 'computador', termos: 'rede alcance celular endereço' },
  { titulo: 'Cópias deste computador', caminho: 'computador', termos: 'backup restaurar' },
  { titulo: 'Broto no notch', caminho: 'computador', termos: 'mac barra' },
]

const normaliza = (t: string) =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

/**
 * Os ajustes que batem com o que a pessoa digitou (todas as palavras, em qualquer ordem), só das
 * seções que ela pode abrir. Os que batem no título vêm antes.
 */
export function buscaAjustes(termo: string, podeAbrir: (secao: string) => boolean): AjusteNoIndice[] {
  const palavras = normaliza(termo).split(/\s+/).filter(Boolean)
  if (!palavras.length) return []
  const achados: { a: AjusteNoIndice; noTitulo: boolean }[] = []
  for (const a of INDICE_DE_AJUSTES) {
    if (!podeAbrir(a.caminho)) continue
    const titulo = normaliza(a.titulo)
    const tudo = `${titulo} ${normaliza(a.termos ?? '')}`
    if (!palavras.every((p) => tudo.includes(p))) continue
    achados.push({ a, noTitulo: palavras.every((p) => titulo.includes(p)) })
  }
  return achados.sort((x, y) => Number(y.noTitulo) - Number(x.noTitulo)).map((x) => x.a)
}
