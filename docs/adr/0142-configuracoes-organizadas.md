# 0142. Configurações organizadas por dono: você, o workspace e os agentes, com visão geral, busca e desfazer

Data: 17/12/2026 · Estado: aceito

## Contexto

As configurações misturavam donos: o nome, a logo e a cor do workspace moravam em "Geral", dentro do grupo Agentes, junto com o tema (que é de cada pessoa) e com padrões dos agentes; "Workspace" ficava no grupo Time e só tinha a lista, o backup e a zona de perigo, e os atalhos da troca de workspace levavam para lá. O agente principal existia no servidor, mas nenhuma tela o mudava. Não havia busca, nem uma entrada que dissesse o que falta, e as mudanças salvavam sem dizer nada.

## Decisão

1. **Três grupos, pelo dono do ajuste:**
   - **Você:** Sua conta (com Aparência, onde mora o tema), Notificações, Conectar ao Claude.
   - **Workspace:** Visão geral, Identidade (nome, logo, símbolo, cor e fuso), Pessoas, Cargos, Login e SSO, Histórico, Auditoria, Dados e exclusão.
   - **Agentes:** Padrões dos agentes (o braço direito, como falam, o "Como fiz", o atalho da autonomia), Autonomia, IA e uso, Apps, Máquinas, Cofre, Importar e exportar.
   Servidor e Este computador seguem à parte. Os endereços antigos continuam valendo.
2. **A entrada é a Visão geral:** os passos para o workspace ficar pronto (conta de IA, convidar o time, um app, um computador para os agentes, a marca), que somem quando todos estão feitos, e o que pede atenção agora (o seu uso do mês, contas de IA com problema, a saúde do servidor), cada um levando para onde se resolve.
3. **Busca no topo da navegação:** acha seções e ajustes de dentro delas por nome e por palavras próximas ("2FA", "orçamento"), só do que a pessoa pode abrir; Enter abre o primeiro.
4. **Toda mudança de workspace diz o que mudou, com Desfazer** (volta ao valor de antes, que também fica no Histórico).
5. **Ações sem volta pedem confirmação que diz o que se perde:** tirar alguém do time ou sair dele; apagar o workspace oferece baixar o backup antes.
6. **Convites em lote:** vários e-mails de uma vez, com quantos foram e quais falharam.

## Consequências

- Quem procurava "Geral" acha "Identidade" no grupo Workspace; a busca leva lá por "nome", "logo" ou "cor".
- O braço direito agora se troca pela tela: o Início, o notch e as notas das reuniões passam a usar o novo.
