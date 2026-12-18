# 0158. Desempenho medido com catraca e pilotagem por função no mapa

- Status: aceito
- Data: 2026-12-17
- Relacionados: 0088 (mapa de funções e provas), 0090 (provas na tarefa), 0094 (explorador de versão)

## Contexto

Times que juntam milhares de PRs de agentes por mês mostram que velocidade não precisa custar
desempenho: medem a cada versão a abertura a frio, a latência de digitação numa conversa longa e a
memória ociosa, e o número não piora. O broto.chat não media nada disso. O `bun run prova` só abria
as telas e tirava prints, e a verificação de uma função dependia de quem lia o print saber como se
chega nela.

O mapa de funções já era o vocabulário comum (0088). Faltava dizer, para cada função, como uma
pessoa chega lá e o que ela vê no fim, num formato que um script siga e que um agente reaproveite
em vez de gastar tokens descobrindo a tela de novo.

## Decisão

1. **Medidas sobre a demonstração, no Chrome sem tela**, pelo mesmo protocolo de depuração do
   explorador (`packages/motor/src/piloto.ts`), cada rodada num Chrome novo, com perfil vazio:
   - `abertura-ms`: do início da navegação até a primeira tela útil, o momento em que o alvo
     `abertura.pronta` (no Início, o botão "Pede você", que só aparece com os dados) está visível.
     Conferido a cada mudança da página, por um observador de mudanças, não por espera fixa nem a
     cada quadro (requestAnimationFrame fica para animação, regra `remendo-de-ordem`).
   - `digitacao-ms`: mediana do tempo entre a tecla e o fim do trabalho que ela causa (o React, os
     efeitos síncronos e o layout forçado), em 40 teclas no campo de mensagem do #geral. A
     demonstração ganhou 160 mensagens antigas no #geral; a tela carrega as últimas 100. O p90 vai
     no relatório, fora da catraca.
   - `memoria-js-bytes`: heap JS usado na conversa longa depois de assentar e de duas coletas de lixo.
   - `bundle-bytes` e `bundle-gzip-bytes`: os `.js` e `.css` do build de produção do web
     (`apps/web/dist/assets`), sem a demonstração.

   O `--desempenho` roda 5 rodadas e usa a mediana, e grava tudo em `prova/desempenho.json`: as
   rodadas, mínimo, máximo e espalhamento de cada medida, o bundle por arquivo e a máquina.
   "Assentar" é esperar 300 ms sem mudança no DOM (até 6 s), nunca um sono fixo.
2. **A catraca fica em `broto.desempenho.json`**, ao lado do contrato, e o `broto.json` aponta para
   ela (`desempenho`), como faz com o mapa. Arquivo à parte porque `--descer` reescreve as
   referências, e o diff de desempenho fica separado do diff das regras. Ele diz o que medir (rotas
   e alvos), quantas rodadas e, por medida, `referencia` e `folga` (fração). É arquivo de confiança:
   PR que mexe nele nunca junta sozinho.
3. **Folgas** (medidas nesta máquina, quatro rodadas de 5): a mediana da abertura variou de 982 a
   1200 ms entre rodadas (22%), a da digitação de 14,0 a 15,0 ms (7%) e a da memória de 13,9 a
   14,7 MB (6%). O bundle é igual a cada build.
   - abertura: 35%. É a mais barulhenta: depende da carga da máquina, e outros agentes rodam nela.
   - digitação: 30%. Pega um custo novo de uns 4 ms por tecla, o tamanho de uma renderização a mais
     da lista inteira.
   - memória: 15%. A demonstração sorteia dados e a coleta de lixo não é exata.
   - bundle: 2%. Não tem barulho; a folga só deixa passar mudança pequena. Crescer mais que isso
     pede subir a referência no PR, com o motivo.

   `--descer` grava o valor medido quando ele fica abaixo da referência. Uma mediana de sorte pode
   apertar a catraca; a folga percentual cobre isso, e quem precisar sobe a referência à mão, com
   motivo.
4. **No laço do CI** (atualizado em 18/12/2026, #747). Antes a medida rodava só à mão.
   - **Bundle nos portões e em todo PR.** `bun run prova --bundle` monta só o web e compara
     `bundle-bytes` e `bundle-gzip-bytes`, em uns 7 s. É o portão `bundle` do `broto.json` e o job
     `tamanho do bundle` do `ci.yml`. O runner dá o mesmo número que a máquina local, byte a byte.
     Na entrada, a main já estava 5% acima da referência por PRs de produto (voz, novidades,
     zeladoria, conectores); a referência subiu para 1.620.244 bytes (469.213 com gzip).
   - **Desempenho e pilotagem no `provas.yml`**, no job `desempenho e pilotagem`: nos PRs que mexem
     no web ou na própria medida, toda noite e à mão. Roda `--desempenho --ambiente ci` e depois
     `--pilotar` nas funções da prova de todo PR, e guarda `desempenho.json` e `pilotagem.json`
     no artefato `desempenho`. Rodadas pedidas à mão não cancelam umas às outras.
   - **Referência por ambiente no mesmo arquivo.** `ambientes.<nome>` em `broto.desempenho.json`
     tem `medidas` (só as que mudam; o resto vale a da raiz) e `aviso`. `--ambiente ci` usa essas
     referências, e `--descer --ambiente ci` desce só as do ambiente. A raiz continua sendo a
     máquina local. Um arquivo só porque é a mesma catraca, com a mesma confiança (0092), e quem
     sobe uma referência vê a outra no mesmo diff. Para gravar a do runner: rode o workflow à mão
     algumas vezes, leia as medianas no artefato e escreva-as no PR, com o motivo.
   - **Números do runner** (ubuntu-latest, 4 núcleos; seis rodadas de 5): abertura de 670 a 898 ms
     (28%), digitação de 15,7 a 16,3 ms (4%), memória de 14,05 a 14,61 MB (4%). Referências:
     abertura 815 ms com folga de 50%, digitação 16,2 ms com 25%, memória 14,6 MB com 15%.
   - **Começa como aviso** (`aviso: true`): a abertura no runner é barulhenta demais para derrubar
     PR. Piorar além da folga vira um aviso no PR (`::warning`), e o job passa. A pilotagem não é
     tempo e já derruba o job. Depois de umas duas semanas de rodadas da noite sem alarme falso, o
     `aviso` sai e o job pode virar check obrigatório.
   - Na máquina local nada muda: sem `--ambiente`, vale a referência da raiz.

5. **Pilotagem por função no mapa.** Cada função pode ter `pilotagem`:
   - `comoChegar`: o caminho do ponto de vista de quem usa ("Ajustes na barra da esquerda",
     "Identidade");
   - `partida`: a rota de onde começa (padrão `/`);
   - `passos`: `clicar`, `digitar` (com `em`), `tecla` (Enter, Escape, Tab e as setas), `esperar` e
     `retrato`. O alvo é um entre `papel` (com `nome`, o nome acessível), `rotulo`
     (aria-label, placeholder, title ou label), `acao` (o atributo `data-acao`) ou `texto`. Nada de
     seletor CSS nem de espera em milissegundos: depois de cada passo a tela assenta;
   - `efeito`: `oQue` diz o que se vê, `rota` e `ver` conferem.

   `validaMapa` confere o formato. As funções de `provas.funcoes` já têm pilotagem, e um teste
   cobra isso. `bun run prova --funcao <id> --pilotar` clica com o mouse de verdade, digita com
   teclas de verdade, grava os retratos em `prova/pilotagem/` e o resultado em
   `prova/pilotagem.json`; sai com 1 se um passo falha, se o efeito não aparece ou se o console deu
   erro. Nenhuma tela precisou de `data-acao`: os nomes acessíveis bastaram. Na demonstração a rota
   fica em memória, e o roteador agora escreve a rota em `data-rota` no `<html>` para o piloto
   conferir.

## Consequências

- O mesmo piloto serve à pessoa, ao agente e ao CI. Um agente que vai conferir uma função lê a
  pilotagem do mapa e roda o comando, em vez de descobrir a tela.
- Os números desta versão: abertura 997 ms, digitação 14,6 ms por tecla, memória 13,9 MB, bundle
  1.542.250 bytes (444.781 com gzip). Os 14,6 ms por tecla numa conversa de 100 mensagens já
  apontam um alvo de melhora.
- A abertura medida é a da demonstração, num arquivo só, com o servidor em memória: compara uma
  versão com a outra, não com o app servido de verdade.
- Tela nova pode ganhar pilotagem no mesmo PR; tela da prova de todo PR precisa ter.
- A demonstração não traz os chapéus do Broto: num arquivo só, aberto por `file://`, eles teriam de
  ir dentro do HTML (de 1,78 para 2,45 MB, uns 100 ms a mais na abertura e 0,5 MB de memória). O
  `fetch` da demonstração responde que não há chapéu, e o Broto aparece sem ele, sem erro no
  console.
- A prova com servidor (`provas.iniciar`) sonda o endereço até ele responder, em vez de esperar um
  tempo fixo.
