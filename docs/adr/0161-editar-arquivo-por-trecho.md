# 0161. Editar arquivo por trecho

Data: 17/12/2026 · Estado: aceito (continua o ADR 0160)

## Contexto

Para mudar uma linha, o agente reescrevia o arquivo inteiro com `escrever_arquivo`: lia tudo e mandava tudo de volta, e cada passo seguinte carregava as duas cópias no contexto. O Claude Code com máquina tem a própria ferramenta de edição desligada (ADR 0083), então não tinha outro jeito.

## Decisão

- **`editar_arquivo`** troca um trecho exato (`trocar`) por outro (`por`) e não mexe no resto. O trecho tem de aparecer uma vez só; com `todas`, troca todas as vezes.
- **O erro ensina o próximo passo**: trecho ausente pede para copiá-lo como está, lendo ou buscando antes; trecho repetido diz quantas vezes e em que linhas, e pede mais linhas em volta.
- Num arquivo com fim de linha do Windows, o trecho escrito com `\n` também vale.
- Usa a leitura e a escrita que já existem, então funciona na máquina e no servidor sem ordem nova no protocolo. Na máquina, o arquivo vai e volta inteiro pela rede (até 10 MB), mas só o trecho passa pelo modelo.
- `escrever_arquivo` fica para criar ou substituir um arquivo inteiro.

## Consequências

- Uma mudança pequena custa ao modelo o tamanho da mudança, não o do arquivo.
- Duas edições seguidas do mesmo arquivo, com a pessoa mexendo no meio, podem falhar porque o trecho mudou; o erro diz para ler de novo.
