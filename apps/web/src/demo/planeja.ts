import {
  type Acesso,
  type Agente,
  type Execucao,
  GRUPOS_FERRAMENTAS,
  type Proposta,
  pontuaNota,
  type Risco,
} from '@broto/tipos'
import {
  agente,
  agentePorNome,
  conexaoDoApp,
  criaEntrega,
  criaHabilidade,
  criaMemoria,
  criaPagina,
  criaRotina,
  criaTarefa,
  disco,
  nomeDeHabilidade,
  nomeDeSlug,
  ordenaPaginas,
  registra,
  resumoDe,
} from './criadores'
import {
  agentes,
  agora,
  aprovacoes,
  avisa,
  DIA,
  entregas,
  execucoes,
  HORA,
  habilidades,
  mensagens,
  novoId,
  paginas,
  pessoas,
  propostasDemo,
  ws,
} from './estado'
import { hora, type Plano } from './execucao'

export function planeja(e: Execucao, a: Agente): Plano {
  const pedido = (e.pedido.split(/(?:^|\n)(?:Pedido|Tarefa #\d+|Rotina agendada): /).pop() ?? e.pedido).trim()
  const baixo = pedido.toLowerCase()
  const acesso = (g: string): Acesso => a.acessos[g] ?? 'nenhum'
  const pedeA = pedido.match(
    /^(?:@\w+\s+)?(?:peça|pede|pedir|pergunte|pergunta)\s+(?:ao|à|a|para o|para a)\s+([A-ZÀ-Ú][\wÀ-ú]+)\s+(?:para |que |se )?(.+)$/is,
  )
  const alvoPedido = pedeA?.[1] ? agentes.find((x) => x.nome.toLowerCase() === pedeA[1]?.toLowerCase()) : null
  if (pedeA?.[2] && alvoPedido && alvoPedido.id !== a.id && acesso('conversas') !== 'nenhum')
    return {
      passos: [`Entendi que é com ${alvoPedido.nome}`],
      delega: { para: alvoPedido, pedido: pedeA[2].trim() },
      conclui: () => ({ texto: '' }),
    }
  const sem = (grupo: string, nome: string): Plano => ({
    passos: [],
    conclui: () => ({
      texto: `Não tenho acesso a ${nome}. Se quiser que eu faça isso, libere em **${a.nome} › Acesso › ${GRUPOS_FERRAMENTAS.find((g) => g.id === grupo)?.nome}**.`,
    }),
  })

  if (e.rotinaId) {
    return {
      passos: ['Li as instruções da rotina', 'Juntei o que mudou desde a última vez', 'Escrevi o resumo'],
      conclui: () => ({
        texto: `Rotina feita às ${hora(agora())}.\n\n- 3 tarefas andaram desde ontem (#2 foi para revisão)\n- 1 aprovação ainda espera você\n- Nenhum erro nas rotinas da noite\n\nSe quiser o detalhe de algum item, me chame na thread.`,
      }),
    }
  }

  if (/\b(entr[ae]|logue|captcha)\b.*\b(conta|painel)\b/.test(baixo)) {
    return {
      passos: ['Abri o painel no navegador', 'O site pediu para entrar na conta'],
      textoAntes:
        'O painel pede para entrar na conta da empresa, e isso só você pode fazer. Deixei a página de entrada aberta na minha tela.',
      aprova: {
        ferramenta: 'pedir_ajuda_na_tela',
        titulo: 'Preciso de você na tela: Entrar na conta da empresa no painel',
        resumo: '',
        risco: 'baixo',
        argumentos: {
          o_que: 'Entrar na conta da empresa no painel',
          detalhe: 'A página de entrada já está aberta. Se pedir um código, ele chega no seu celular.',
        },
      },
      conclui: () => ({
        texto:
          'Obrigada! Já estou dentro do painel e continuo daqui: olhei a tela de novo e sigo com o que você pediu.',
      }),
    }
  }

  if (/\b(peça|pede|pedir|precisa d[ae])\b.*\b(chave|senha|login|token)\b/.test(baixo)) {
    if (acesso('cofre') === 'nenhum') return sem('cofre', 'o cofre')
    const login = /\b(senha|login)\b/.test(baixo)
    const endereco = pedido.match(/https?:\/\/[^\s)]+/)?.[0]
    const nome = login
      ? endereco
        ? new URL(endereco).host
        : 'Login do site'
      : (pedido.match(/\b[A-Z][A-Z0-9_]{2,}\b/)?.[0] ?? 'CHAVE_API')
    return {
      passos: ['Olhei o cofre', `Não achei ${nome}`],
      textoAntes: `Não tenho ${login ? 'esse login' : 'essa chave'} no cofre. Pode guardar para mim? Vai direto para o cofre; eu não vejo o valor.`,
      aprova: {
        ferramenta: 'cofre_pedir',
        titulo: `Pedir ${login ? 'o login' : 'a chave'} "${nome}"`,
        resumo: '',
        risco: 'medio',
        argumentos: {
          tipo: login ? 'login' : 'chave',
          nome,
          ...(endereco ? { site: endereco } : {}),
          motivo: 'para fazer o que você pediu',
        },
      },
      conclui: () => ({
        texto: `Obrigada! ${nome} está no cofre e eu já posso usar ${login ? 'para entrar no site, digitando na minha tela' : 'nos meus comandos'}, sem ver o valor.`,
      }),
    }
  }

  if (a.id === ws.ajustes.principalId && /\b(convid|cargo|acesso)/.test(baixo)) {
    const email = pedido.match(/[\w.+-]+@[\w-]+\.[\w.]+/)?.[0] ?? 'marina@broto.chat'
    const julia = pessoas.find((x) => x.id === 'p-julia')
    return {
      passos: ['Vi quem pode o quê (ver_acessos)', 'Montei a proposta'],
      conclui: () => {
        const pr: Proposta = {
          id: novoId('pr'),
          workspaceId: ws.id,
          agenteId: a.id,
          execucaoId: e.id,
          conversaId: e.conversaId,
          titulo: 'Organizar o acesso do financeiro',
          porque: `Ninguém além de você vê os gastos. Um cargo Financeiro resolve; convido ${email} e dou o cargo de líder à Júseiva, que já aprova o trabalho de vendas.`,
          itens: [
            {
              tipo: 'criar_cargo',
              dados: {
                nome: 'Financeiro',
                cor: 'vert',
                descricao: 'Vê os gastos de todos e a auditoria',
                permissoes: ['custos.ver', 'auditoria.ver'],
              },
            },
            { tipo: 'convidar_pessoa', dados: { email, cargo: 'membro' } },
            ...(julia
              ? [
                  {
                    tipo: 'alterar_pessoa' as const,
                    pessoaId: julia.id,
                    alvo: julia.nome,
                    dados: { cargos: [...julia.cargos, 'ct-lider'] },
                  },
                ]
              : []),
          ],
          estado: 'aberta',
          decididaPor: null,
          decididaEm: null,
          erro: null,
          criadoEm: agora(),
        }
        propostasDemo.unshift(pr)
        avisa({ tipo: 'proposta', proposta: pr })
        return {
          texto:
            'Montei uma proposta: um cargo Financeiro, o convite e mais acesso para a Júseiva. Nada muda até você aplicar, e tudo fica no histórico para desfazer.',
          partes: [{ tipo: 'proposta', propostaId: pr.id }],
        }
      },
    }
  }

  if (a.id === ws.ajustes.principalId && /\b(crie|cria|criar|monte|contrate)\b.*\bagente/.test(baixo)) {
    const nome =
      pedido.match(/chamad[oa]\s+([A-ZÀ-Ú][\wÀ-ú]+)/)?.[1] ??
      pedido.match(/agente\s+([A-ZÀ-Ú][\wÀ-ú]+)/)?.[1] ??
      'Nina'
    const funcao = pedido.match(/\b(?:de|para)\s+([\wÀ-ú ]{3,30})$/i)?.[1]?.trim() ?? 'Atendimento'
    return {
      passos: ['Vi como o time está (ver_time)', 'Montei a proposta'],
      conclui: () => {
        const pr: Proposta = {
          id: novoId('pr'),
          workspaceId: ws.id,
          agenteId: a.id,
          execucaoId: e.id,
          conversaId: e.conversaId,
          titulo: `Criar ${nome} (${funcao})`,
          porque: `Hoje ninguém cuida de ${funcao.toLowerCase()}. ${nome} começa no modo automático.`,
          itens: [
            {
              tipo: 'criar_agente',
              dados: {
                nome,
                funcao,
                cor: 'turquoise',
                instrucoes: `Você é ${nome}, de ${funcao.toLowerCase()}. Responda curto e resolva sozinho o que der; o que envolver dinheiro, passe para uma pessoa.`,
                autonomia: { modo: 'automatico' },
              },
            },
            {
              tipo: 'alterar_agente',
              agenteId: a.id,
              dados: {
                instrucoes:
                  `${a.instrucoes}\n\n${nome} cuida de ${funcao.toLowerCase()}: mande para ele.`.trim(),
              },
            },
          ],
          estado: 'aberta',
          decididaPor: null,
          decididaEm: null,
          erro: null,
          criadoEm: agora(),
        }
        propostasDemo.unshift(pr)
        avisa({ tipo: 'proposta', proposta: pr })
        return {
          texto: `Montei uma proposta: criar ${nome} para ${funcao.toLowerCase()} e me avisar de mandar esses pedidos para ele. Nada muda até você aplicar.`,
          partes: [{ tipo: 'proposta', propostaId: pr.id }],
        }
      },
    }
  }

  const skill = pedido.match(/^Habilidade \/([a-z0-9-]+)/)?.[1]
  if (skill === 'o-que-ha-de-novo' || /o que h[aá] de novo|novidades|como est[aã]o as coisas/.test(baixo)) {
    return {
      passos: skill
        ? ['Segui /o-que-ha-de-novo', 'Li o que o time fez nas últimas 24 horas']
        : ['Li o que o time fez nas últimas 24 horas'],
      conclui: () => ({ texto: novidades(a) }),
    }
  }

  if (/\b(documente|registre|coloque|escreva|anote|atualize)\b.*\b(wiki|c[ée]rebro)\b/.test(baixo)) {
    if (acesso('wiki') !== 'escrever') return sem('wiki', 'escrever no cérebro')
    const assunto =
      pedido
        .replace(
          /^.*?\b(documente|registre|coloque|escreva|anote|atualize)( n[oa] (wiki|c[ée]rebro))?( que| sobre| o| a)?\s*/i,
          '',
        )
        .replace(/\s*(n[oa]|d[oa]) (wiki|c[ée]rebro).*$/i, '')
        .replace(/[.!]+$/, '') || 'Notas do time'
    const titulo = assunto.charAt(0).toUpperCase() + assunto.slice(1, 60)
    return {
      passos: [`Buscar "${titulo}" no cérebro`, `Registrar "${titulo}" como lição`],
      conclui: () => {
        const existe = paginas.find((p) => p.slug === nomeDeSlug(titulo))
        const corpo = `## O que aconteceu\n\n${pedido}\n\n## Causa\n\n## O que mudou\n\nRegistrado por ${a.nome} em ${new Date().toLocaleDateString('pt-BR')}. Ver [[como-o-time-trabalha]].`
        const p = existe
          ? Object.assign(existe, {
              corpo,
              editorTipo: 'agente' as const,
              editorId: a.id,
              atualizadoEm: agora(),
              revisadaEm: agora(),
            })
          : criaPagina(titulo, corpo, { tipo: 'agente', id: a.id }, { tipo: 'licao', resumo: titulo })
        ordenaPaginas()
        avisa({ tipo: 'pagina', pagina: p })
        registra('wiki.escrita', `${a.nome} escreveu ${p.titulo} na wiki`, { tipo: 'agente', id: a.id })
        return {
          texto: existe
            ? `Atualizei **${p.titulo}** no cérebro. Todo o time (e os outros agentes) já vê.`
            : `Registrei **${p.titulo}** no cérebro, como lição aprendida. Todo o time (e os outros agentes) já vê.`,
          partes: [{ tipo: 'pagina', paginaId: p.id, titulo: p.titulo, nova: !existe }],
        }
      },
    }
  }

  if (/\b(wiki|c[ée]rebro)\b/.test(baixo) || /\b(deploy|guia de estilo|clientes?)\b.*\?/.test(baixo)) {
    if (acesso('wiki') === 'nenhum') return sem('wiki', 'ler o cérebro')
    const termo = (
      pedido.match(/sobre ([^?.!]+)/i)?.[1] ??
      pedido.match(/\b(deploy|estilo|clientes?)\b/i)?.[1] ??
      ''
    )
      .trim()
      .toLowerCase()
    const achadas = termo
      ? paginas
          .filter((p) => p.estado === 'ativa')
          .map((p) => ({ p, n: pontuaNota(p, termo) }))
          .filter((x) => x.n > 0)
          .sort((x, y) => y.n - x.n)
          .map((x) => x.p)
      : paginas
    const p = achadas[0]
    return {
      passos: [
        termo ? `Buscar "${termo}" no cérebro` : 'Ler o índice do cérebro',
        ...(p ? [`Ler ${p.slug}`] : []),
      ],
      conclui: () => ({
        texto: p
          ? `Segundo **${p.titulo}**, no cérebro do time:\n\n${p.corpo
              .split('\n')
              .filter((l) => /^(\s*[-*]|\s*\d+\.)\s/.test(l))
              .slice(0, 5)
              .join('\n')}\n\nQuer que eu atualize alguma coisa nela?`
          : 'Não achei nada sobre isso no cérebro. Quer que eu registre?',
      }),
    }
  }

  if (/\b(lembre que|lembra que|guarde que|memorize|anote que|prefiro|sempre que)\b/.test(baixo)) {
    if (acesso('memoria') === 'nenhum') return sem('memoria', 'memória')
    const fato = pedido
      .replace(/^.*?\b(lembre que|lembra que|guarde que|memorize( que)?|anote que)\s*/i, '')
      .replace(/[.!]+$/, '')
    return {
      passos: ['Guardar na memória'],
      conclui: () => {
        const m = criaMemoria(a, fato.charAt(0).toUpperCase() + fato.slice(1), 'agente')
        avisa({ tipo: 'memoria', memoria: m })
        return {
          texto: 'Anotado. Vou lembrar disso nas próximas conversas.',
          partes: [{ tipo: 'memoria', memoriaId: m.id, texto: m.texto }],
        }
      },
    }
  }

  if (/salv[ae] (isso |isto )?como habilidade|vira(r)? (uma )?habilidade/.test(baixo)) {
    if (acesso('memoria') !== 'escrever') return sem('memoria', 'memória')
    const nome = nomeDeHabilidade(pedido.match(/\/([a-z0-9-]+)/i)?.[1] ?? `jeito-da-${a.nome}`)
    return {
      passos: [`Salvar a habilidade /${nome}`],
      conclui: () => {
        const anterior = mensagens
          .filter((m) => m.conversaId === e.conversaId && m.autorTipo === 'pessoa' && m.texto !== e.pedido)
          .at(-1)
        const h = criaHabilidade({
          nome,
          titulo: nome.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase()),
          descricao: `Ensinada a ${a.nome}`,
          instrucao: anterior?.texto ?? pedido,
        })
        avisa({ tipo: 'habilidade', habilidade: h })
        return {
          texto: `Pronto: salvei como **/${h.nome}**. Chame com /${h.nome} em qualquer conversa ou use numa rotina.`,
        }
      },
    }
  }

  const gh = /\b(github|issues?|pull request|pr|commits?)\b/.test(baixo)
    ? conexaoDoApp(a, 'github')
    : undefined
  if (gh) {
    const criar = /\b(crie|criar|abra|abrir|nova)\b/.test(baixo)
    if (criar) {
      const titulo =
        resumoDe(pedido.replace(/^.*?(issue|tarefa)( no github)?( para| sobre)?:?\s*/i, '')) || 'Nova issue'
      return {
        passos: [`${gh.nome}: Buscar issues`],
        textoAntes: `Vou abrir uma issue no ${gh.nome}. Como cria algo lá, preciso do seu ok.`,
        aprova: {
          ferramenta: `${gh.slug}__create_issue`,
          titulo: `${gh.nome}: Criar issue`,
          resumo: `repo: broto-chat/broto-chat\ntítulo: ${titulo}`,
          risco: 'medio',
          argumentos: { repo: 'broto-chat/broto-chat', title: titulo },
        },
        conclui: () => ({
          texto: `Abri a issue **#58 ${titulo}** no broto-chat/broto-chat e marquei com o rótulo \`beta\`.`,
        }),
      }
    }
    return {
      passos: [`${gh.nome}: Buscar issues`, `${gh.nome}: Ler pull request`],
      conclui: () => ({
        texto:
          'No **broto-chat/broto-chat** agora:\n\n- **#57** Composer some atrás do teclado no iPhone · fechada ontem pelo PR #61\n- **#55** Arrastar e soltar no quadro · PR #63 aberto, testes passando\n- **#52** Convites por e-mail · sem dono\n\nO PR #63 está pronto para revisão. Quer que eu comente nele?',
      }),
    }
  }

  const sl = /\bslack\b/.test(baixo) ? conexaoDoApp(a, 'slack') : undefined
  if (sl) {
    if (/\b(mande|mandar|poste|postar|avise|avisar|escreva)\b/.test(baixo)) {
      const texto = pedido.replace(/^.*?(slack)[^:]*:?\s*/i, '').slice(0, 200) || 'Atualização do time'
      return {
        passos: [`${sl.nome}: Ler canal`],
        textoAntes: `Vou mandar no #produto do ${sl.nome}. Como sai em nome do time, preciso do seu ok.`,
        aprova: {
          ferramenta: `${sl.slug}__slack_send_message`,
          titulo: `${sl.nome}: Mandar mensagem`,
          resumo: `canal: #produto\n${texto}`,
          risco: 'medio',
          argumentos: { channel: '#produto', text: texto },
        },
        conclui: () => ({ texto: 'Mandei no #produto do Slack. Duas pessoas já reagiram com 👍.' }),
      }
    }
    return {
      passos: [`${sl.nome}: Buscar mensagens`, `${sl.nome}: Ler thread`],
      conclui: () => ({
        texto:
          'No Slack, desde ontem:\n\n- **#produto**: Marina aprovou as cores novas; falta o ícone do app\n- **#suporte**: 3 clientes pediram convite para o beta\n- **DM do Caio**: ainda sem resposta sobre o contrato',
      }),
    }
  }

  const no = /\bnotion\b/.test(baixo) ? conexaoDoApp(a, 'notion') : undefined
  if (no) {
    return {
      passos: [`${no.nome}: Buscar no Notion`, `${no.nome}: Ler página`],
      conclui: () => ({
        texto:
          'Achei no Notion a página **Roadmap do beta** (editada ontem pela Marina). Os três marcos: aprovações no celular, convites por e-mail e conexões com apps. Quer que eu atualize o status lá?',
      }),
    }
  }

  if (skill === 'ata' || skill === 'plano-da-semana') {
    const titulo = skill === 'ata' ? 'Ata da reunião' : 'Plano da semana'
    const caminho = `${skill}.md`
    const conteudo =
      skill === 'ata'
        ? `# Ata da reunião\n\n${a.nome} · ${new Date().toLocaleDateString('pt-BR')}\n\n## Decisões\n\n- Beta fecha na sexta\n- Ouro só para "precisa de você"\n\n## Responsáveis\n\n| Quem | O quê | Até |\n|---|---|---|\n| Teo | Arrastar e soltar | quinta |\n| Bia | Teste no celular | sexta |\n\n## Pendências\n\n- Convites por e-mail\n`
        : documento(titulo, 'Organize a semana', a)
    return {
      passos: [`Segui /${skill}`, 'Li as tarefas e as conversas', `Escrevi ${caminho}`],
      conclui: (ex) => {
        const en = criaEntrega(a, caminho, titulo, conteudo, ex.id)
        return {
          texto: `Feito, seguindo /${skill}.`,
          partes: [
            {
              tipo: 'entrega',
              entregaId: en.id,
              titulo: en.titulo,
              formato: 'md',
              resumo: 'Pronto para revisar.',
            },
          ],
        }
      },
    }
  }

  if (skill) {
    const h = habilidades.find((x) => x.nome === skill)
    return {
      passos: [
        `Segui /${skill}`,
        ...(h?.instrucao
          .split('\n')
          .filter(Boolean)
          .slice(0, 3)
          .map((l) => l.replace(/^\d+\.\s*/, '')) ?? []),
      ],
      conclui: () => ({
        texto: `Segui **${h?.titulo ?? skill}** passo a passo. ${h?.descricao ? `${h.descricao}.` : ''}\n\n_Na demonstração o resultado é ilustrativo; com um provedor de IA ligado, o agente faz de verdade._`,
      }),
    }
  }

  if (/\b(rode|roda|rodar|execute|executar|comando|instale|instalar|deploy|build|testes?)\b/.test(baixo)) {
    if (acesso('comandos') === 'nenhum') return sem('comandos', 'o terminal')
    const comando =
      pedido.match(/`([^`]+)`/)?.[1] ??
      (/\btestes?\b/.test(baixo) ? 'bun test' : /deploy/.test(baixo) ? 'bun run deploy' : 'bun run build')
    return {
      passos: ['Abri a pasta do projeto', `Preparei o comando ${comando}`],
      textoAntes: `Vou rodar \`${comando}\` no meu computador. Como roda programas, preciso do seu ok.`,
      aprova: {
        ferramenta: 'rodar_comando',
        titulo: `Rodar ${comando}`,
        resumo: `${comando}\n(na pasta do agente)`,
        risco: 'alto',
        argumentos: { comando },
      },
      conclui: () => ({
        texto: /test/.test(comando)
          ? `Rodei \`${comando}\`. Tudo passou:\n\n\`\`\`\n 36 pass\n 0 fail\n 102 expect() calls\nRan 36 tests across 5 files. [612ms]\n\`\`\``
          : `Rodei \`${comando}\` sem erro:\n\n\`\`\`\n$ ${comando}\nvite v7.2.6 building for production...\n✓ 214 modules transformed.\ndist/index.html   0.62 kB\ndist/assets/index.js  241.18 kB │ gzip: 74.02 kB\n✓ built in 1.84s\n\`\`\``,
      }),
    }
  }

  if (
    /\b(relat[oó]rio|documento|escreva|escrever|resumo|plano|proposta|ata|briefing|roteiro|arquivo)\b/.test(
      baixo,
    )
  ) {
    if (acesso('arquivos') !== 'escrever') return sem('arquivos', 'escrita de arquivos')
    const assunto =
      resumoDe(pedido)
        .replace(
          /^(por favor,?\s*)?(me\s+)?(escreva|escrever|escreve|faça|faz|crie|cria|monte|monta|prepare|prepara|mande|manda)\s+(um|uma|o|a)?\s*/i,
          '',
        )
        .replace(/[.?!…]+$/, '') || 'documento'
    const titulo = assunto.charAt(0).toUpperCase() + assunto.slice(1)
    const slug = assunto
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40)
    const caminho = `${slug || 'documento'}.md`
    const conteudo = documento(titulo, pedido, a)
    return {
      passos: ['Entendi o pedido', 'Juntei o contexto da conversa e das tarefas', `Escrevi ${caminho}`],
      aprova: {
        ferramenta: 'escrever_arquivo',
        titulo: `Escrever ${caminho}`,
        resumo: `${conteudo.slice(0, 160)}…`,
        risco: 'baixo' as Risco,
        argumentos: { caminho },
      },
      conclui: (ex) => {
        const en = criaEntrega(a, caminho, titulo, conteudo, ex.id)
        return {
          texto: 'Pronto. Deixei o documento como entrega aqui embaixo; ele também fica no meu computador.',
          partes: [
            {
              tipo: 'entrega',
              entregaId: en.id,
              titulo: en.titulo,
              formato: en.formato,
              resumo: 'Resumo, o que mudou e os próximos passos.',
            },
          ],
        }
      },
    }
  }

  if (/\b(pesquis\w*|concorrent\w*|mercado|compare|comparar|benchmark)\b/.test(baixo)) {
    if (acesso('web') === 'nenhum') return sem('web', 'internet')
    return {
      passos: [
        'Busquei fontes recentes',
        'Abri nimbo.dev/precos',
        'Abri orbita.dev/docs',
        'Cruzei o que cada um oferece',
      ],
      conclui: () => ({
        texto:
          'Resumo do que encontrei:\n\n- **Nimbo** cobra por assento e por agente ativo; forte em canais e aprovações.\n- **Orbita** roda local primeiro, com computador por agente; fraco em trabalho em equipe.\n- **Construct** foca em automações agendadas; a conversa é secundária.\n\nO espaço livre é juntar as três coisas: conversa de time, computador local e rotinas. Quer que eu transforme isso num documento?',
      }),
    }
  }

  if (/\btarefa\b/.test(baixo)) {
    if (acesso('tarefas') !== 'escrever') return sem('tarefas', 'tarefas')
    const titulo = pedido.replace(/^.*?tarefa( para)?:?\s*/i, '').slice(0, 80) || pedido
    return {
      passos: ['Criei a tarefa no quadro'],
      conclui: (ex) => {
        const t = criaTarefa({
          titulo: titulo.charAt(0).toUpperCase() + titulo.slice(1),
          agenteId: a.id,
          conversaId: ex.conversaId,
        })
        avisa({ tipo: 'tarefa', tarefa: t })
        return { texto: `Criei a tarefa **#${t.numero}** e deixei comigo. Está em Trabalho › Tarefas.` }
      },
    }
  }

  if (/\b(lembr\w*|retorno|volte|depois|amanh[ãa])\b/.test(baixo)) {
    if (acesso('tarefas') !== 'escrever') return sem('tarefas', 'rotinas')
    const em = /amanh/.test(baixo)
      ? new Date(new Date().setHours(9, 0, 0, 0) + DIA).getTime()
      : agora() + HORA
    return {
      passos: ['Marquei um retorno'],
      conclui: (ex) => {
        const r = criaRotina({
          agenteId: a.id,
          nome: `Retorno: ${resumoDe(pedido)}`,
          quando: 'uma vez',
          instrucao: pedido,
          conversaId: ex.conversaId,
          proximaEm: em,
        })
        avisa({ tipo: 'rotina', rotina: r })
        return { texto: `Combinado. Volto ${/amanh/.test(baixo) ? 'amanhã às 09:00' : `às ${hora(em)}`}.` }
      },
    }
  }

  if (/\b(pasta|arquivos|computador)\b/.test(baixo)) {
    const lista = [...disco(a.id).keys()].sort()
    return {
      passos: ['Listei minha pasta'],
      conclui: () => ({
        texto: lista.length
          ? `Isto é o que tenho no meu computador:\n\n${lista.map((l) => `- \`${l}\``).join('\n')}`
          : 'Minha pasta ainda está vazia.',
      }),
    }
  }

  const outro = [...pedido.matchAll(/@([\p{L}\d_-]+)/gu)]
    .map((m) => agentePorNome(m[1] ?? ''))
    .find((x) => x && x.id !== a.id)
  if (outro && acesso('conversas') === 'escrever') {
    return {
      passos: [`Chamei ${outro.nome}`],
      conclui: () => ({
        texto: `Passei para ${outro.nome}, que cuida de ${outro.funcao.toLowerCase() || 'isso'}. Ela responde aqui mesmo.`,
      }),
    }
  }

  return {
    passos: [],
    conclui: () => ({ texto: respostaLivre(a, pedido) }),
  }
}

function novidades(a: Agente) {
  const desde = agora() - DIA
  const nome = (id: string) => agente(id)?.nome ?? '?'
  const pend = aprovacoes.filter((x) => x.estado === 'pendente')
  const feitas = execucoes.filter((x) => x.criadoEm >= desde && x.estado === 'pronta' && x.agenteId !== a.id)
  const rodando = execucoes.filter((x) => x.estado === 'rodando' && x.agenteId !== a.id)
  const ents = entregas.filter((x) => x.criadoEm >= desde)
  const porAgente = new Map<string, number>()
  for (const x of feitas) porAgente.set(x.agenteId, (porAgente.get(x.agenteId) ?? 0) + 1)
  const linhas: string[] = []
  if (pend.length)
    linhas.push(`**Esperando você:** ${pend.map((x) => `${nome(x.agenteId)} (${x.titulo})`).join(', ')}.`)
  if (porAgente.size)
    linhas.push(
      `**Feito nas últimas 24 h:** ${[...porAgente].map(([id, n]) => `${nome(id)} ${n} ${n === 1 ? 'pedido' : 'pedidos'}`).join(', ')}.`,
    )
  if (ents.length)
    linhas.push(
      `**Entregas:** ${ents
        .slice(0, 4)
        .map((x) => x.titulo)
        .join(', ')}.`,
    )
  if (rodando.length)
    linhas.push(`**Agora:** ${rodando.map((x) => `${nome(x.agenteId)} em ${x.titulo}`).join(', ')}.`)
  return linhas.length
    ? linhas.map((l) => `- ${l}`).join('\n')
    : 'Tudo calmo: ninguém trabalhou nas últimas 24 horas.'
}

function respostaLivre(a: Agente, pedido: string) {
  const f = a.funcao.toLowerCase()
  if (/^(oi|olá|ola|bom dia|boa tarde|boa noite|e aí)\b/i.test(pedido.trim()))
    return `Oi! Aqui é ${a.nome}, de ${f || 'tudo um pouco'}. Posso escrever documentos, criar tarefas, marcar retornos${a.acessos.comandos !== 'nenhum' ? ', rodar comandos' : ''} e chamar colegas. O que você precisa?`
  return `Entendi: "${resumoDe(pedido)}". ${
    f.includes('dev')
      ? 'Posso abrir uma tarefa, escrever um plano técnico ou rodar os testes. Por onde começo?'
      : f.includes('pesquisa')
        ? 'Posso pesquisar fontes e montar um comparativo. Quer que eu comece?'
        : f.includes('finan')
          ? 'Posso montar um relatório com os números da semana. Quer?'
          : 'Posso transformar isso num documento, numa tarefa ou num lembrete. O que fica melhor?'
  }\n\n_Esta é a versão de demonstração: os agentes seguem roteiros, sem IA de verdade._`
}

export function documento(titulo: string, pedido: string, a: Agente) {
  const data = new Date().toLocaleDateString('pt-BR')
  return `# ${titulo}\n\n${a.nome} · ${data}\n\nPedido: ${pedido}\n\n## Resumo\n\nO broto.chat avançou nas três frentes da semana: o motor dos agentes ficou estável, as telas principais estão prontas e o primeiro uso funciona sem nenhuma chave de IA.\n\n## O que mudou\n\n- Aprovações agora param a execução e retomam do mesmo ponto\n- Rotinas aceitam cron e retornos de uma vez só\n- Entregas aparecem como cartão na conversa\n\n## Próximos passos\n\n- Convite por e-mail para o time\n- Conectores (Slack, Gmail)\n- Memória de longo prazo dos agentes\n`
}
