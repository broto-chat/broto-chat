# 0123. O notch do Mac é só do braço direito

Data: 16/12/2026 · Estado: aceito (muda o ADR 0039 e o ADR 0105; implementa o ADR 0049)

## Contexto

O notch mostrava o time inteiro: a grade de carinhas, as pílulas de cada agente, a execução de quem trabalhava e um aviso para cada entrega, falha ou pedido. Com 5 agentes já era confuso; com 50, viraria um aviso atrás do outro. Aprovar dava para fazer, mas pergunta com opções e conversa com o braço direito não estavam no notch, e o aviso aparecia atrás da câmera do Mac.

## Decisão

O notch passa a ser do braço direito (o agente principal do workspace, a Seiva por padrão). O desenho aprovado está no protótipo de design "Notch do broto: braço direito".

- **Recolhido:** o braço direito na orelha esquerda e o número do "pede você" na direita, em ouro. Com 5 ou 50 agentes, o notch fica igual.
- **Aviso:** só o braço direito fala, e a frase fica logo abaixo da faixa do notch, nunca atrás dela. A ilha ganha 52 pt de altura no aviso. A reação de qualquer agente vira uma frase dele ("Lia terminou: …", "Rafael pede você: …"), no máximo uma a cada 45 s. O que chega no meio espera e entra no próximo aviso, com o mais importante na frente (pede você, depois falha, depois entrega) e a conta das outras ("+3 novidades").
- **Aberto, aba "pede você":** o mesmo "pede você" do Início, um pedido por vez. A aprovação tem Aprovar e Recusar, com Abrir no app no lugar de Aprovar para o risco alto. A pergunta mostra as opções, e a resposta vai pela mesma rota do cartão de opções. Revisão, proposta e o resto têm Abrir no app. À direita fica a fila, com um Broto pequeno na cor de quem pede. As teclas valem com o painel em foco: 1 a 6 nas perguntas, Y e N nas aprovações, Enter para abrir e Esc para fechar.
- **"Tudo em dia":** um campo grande para pedir algo ao braço direito. Enviar leva à conversa.
- **Aberto, aba conversa:** a conversa rápida do ADR 0049, com as últimas 6 falas desta sessão, só na memória do ajudante. O aviso fixo do cofre fica embaixo do campo.
- **Faixa do aberto:** as abas à esquerda do notch, "N trabalhando" e o fechar à direita. O meio fica livre para a câmera.
- **Tamanhos:** o aberto tem 660 pt de largura. A altura é a da faixa mais 4 pt, mais o cartão (200 pt na aba "pede você", 270 na conversa), mais 10 pt. As orelhas do recolhido têm 44 pt.

### Na ponte (tipos novos no `v: 1`, como no ADR 0049)

- `braco` (app → ajudante): nome, cor e quantos trabalham.
- `pedidos` ganha três campos opcionais: `tipo` (`aprovacao`, `pergunta` ou `abrir`), `opcoes` (só na pergunta, até 6) e `cor`.
- `responder` (ajudante → app): o id da pergunta e o índice da opção. Vale uma vez até o `decisao` voltar, como o permitir.
- `falar` e `fala`: como no ADR 0049.
- A página manda ao ajudante `aba` e `foco`, que não passam pela ponte. Com `foco`, o painel vira chave só enquanto a pessoa escreve. Escrevendo ou esperando a resposta, o mouse que sai não recolhe o notch.

### A regra "parece segredo"

A regra é `pareceSegredo` em `packages/tipos`, com os exemplos de `protocolo/v1.json` montados em pedaços. O app confere de novo antes de enviar. A página do notch tem uma cópia só para desligar o botão e avisar antes. Ela não vai para o Swift, porque a página é que tem o campo e o app é a barreira final. As três listas antigas (`cerebro.ts`, `logSeguro.ts`, `motor/barra.ts`) continuam onde estão; juntar as quatro fica para outro trabalho.

### Fora daqui

- O notch no Windows: mesmo desenho, em janela do Electron, num PR próprio.
- A tela de ajustes para escolher outro braço direito no notch: vale o principal do primeiro workspace que tem um.

## Consequências

- Com muitos agentes, o notch fica calmo: um Broto, um número e, de vez em quando, uma frase.
- Aprovar pelo notch passa a ir de fato ao servidor (até aqui, qualquer clique só abria o app).
- A página é refeita: os elementos nascem uma vez e só mudam, para o campo não perder o foco quando chega uma cena nova. Ficam os gestos do mascote, o olhar que segue o mouse e o movimento conforme a energia. Saem a grade, as pílulas e o fio da execução.
- Ainda não visto num Mac de verdade: as contas do Swift têm teste e a página foi vista num navegador sem tela. O CI compila e testa o Swift no macOS.
