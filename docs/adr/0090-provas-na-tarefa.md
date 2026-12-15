# 0090. Provas na tarefa: a revisão olha o trabalho rodando antes do código

- Status: aceito
- Data: 2026-12-15
- Relacionados: 0087 (contrato), 0088 (mapa e provas do broto.chat), 0089 (laço de alta confiança)

## Contexto

Com muitos agentes, revisar diff linha a linha não escala. Quem revisa precisa ver o trabalho
funcionando: um print, um vídeo, o diagrama de estados do ponto de vista de quem usa, a saída dos
testes. Antes, a tarefa em revisão só dizia "pronta para a sua revisão", e a pessoa tinha de abrir o
código para saber se funcionava.

## Decisão

1. **A tarefa guarda provas** (`provas`, uma coluna JSON, até 40): imagem e vídeo viram entregas
   (o arquivo fica na biblioteca), estados e saída guardam o texto. Cada prova diz o que mostra e,
   se o projeto tiver mapa, a função do mapa.
2. **Ferramenta `anexar_prova`**: o agente manda um print ou vídeo da pasta (png, jpg, webp, gif,
   webm, mp4, mov), um diagrama de estados (uma transição por linha, "origem -> destino: ação") ou a
   saída de um teste. A descrição pede ao menos uma prova antes de pôr a tarefa em revisão.
3. **O contrato que passou vira prova sozinho**: `verificar_projeto` com os portões, dentro de uma
   tarefa, anexa "O contrato do projeto passou" com o ramo, o commit e os portões.
4. **Na tela**, o detalhe da tarefa mostra as provas antes do plano, e a revisão na caixa diz
   quantas provas há, ou "sem provas".

## Consequências

- Revisão sem prova fica visível na caixa: é o sinal para pedir uma ao agente.
- O diagrama de estados é texto simples, para o agente escrever e a pessoa ler sem biblioteca nova.
