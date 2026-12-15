# 0065. O agente diz numa linha o que vai fazer, antes de um trabalho demorado

- Status: aceito
- Data: 2026-12-14
- Relacionados: 0064 (cartão de opções)

## Contexto

Entre um pedido que leva um ou dois minutos (uma pesquisa, uma página no navegador, alguns
arquivos) e a resposta, a conversa só mostra "Pensando" e o nome do passo. Esse é o app dizendo que
o agente trabalha, não o agente dizendo o que vai fazer. A pessoa não sabe se ele entendeu o pedido
até a resposta chegar.

## Decisão

1. **Nova ferramenta `avisar_agora({ texto })`.** Ela posta na hora, na conversa (e na thread) que
   a execução atende, uma linha do agente dizendo o que ele vai fazer. A descrição proíbe resultado,
   prazo, pergunta e pedido de chave, porque o resultado vai na resposta. Ela também manda não usar
   para coisa rápida.
2. **O que a pessoa lê (`linhaDeAgora`):**
   - uma linha só, até 200 caracteres;
   - sem `@`, para não acordar ninguém;
   - uma linha com cara de chave, senha ou token é recusada inteira, não mascarada.
3. **Uma por execução.** A segunda chamada devolve "siga com o trabalho" e não posta nada.
4. **Só quando há alguém esperando:** a execução precisa ter conversa e uma pessoa por trás. Em
   rotina e em pedido de outro agente, a ferramenta não posta e diz ao agente só para fazer o
   trabalho.
5. A linha é uma mensagem comum do agente, ligada à execução. Ela não chama outros agentes e fica
   no histórico.

## Consequências

- Um agente que não usa a ferramenta continua mudo até a resposta, como antes.
- Uma conversa com muito trabalho demorado ganha uma linha a mais por pedido.
