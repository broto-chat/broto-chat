# Terceiros

## Coucou (Louis-CFM/coucou), MIT

Copyright (c) 2026 Louis Raillé

O notch do broto.chat segue as medidas e a organização de tela do Coucou (largura aberta de 640 pt,
cabeçalho de 34 pt, cartões de raio 20, duas colunas de 322 + 288, mola 0,5 / 0,72, fechamento em
15 s e 0,6 s depois de o mouse sair). Foi escrito do zero, em HTML e Swift nossos: nenhum arquivo
de código do Coucou foi copiado. Os valores de cor estão em `packages/tokens` (grupo `notch`).

O Broto vivo do notch (#788) usa tempos e regras do `BotEngine` do Coucou, reescritos por nós em
`apps/desktop/notch/web/vivo.js`, cada um como constante nomeada: piscar a cada 1,5 s mais 0 a 2 s
(200 ms), respirar 1 a 1,02 em 4 s, olhar com yaw 0,62 e pitch 0,5 a 30 quadros por segundo, cutucar
(squash 0,78 por 1,16 em 370 ms), tonto após 3 cutucadas em 1,7 s por 3,3 s e a sequência do
cumprimento. O desenho, as expressões e as animações do Broto são nossos.

Não usamos o nome Coucou, o Mochi, os ícones nem os sons dele (ver `LICENSE-ASSETS.md` do projeto
original): o mascote é o Broto e os textos são nossos.

A licença MIT do Coucou: https://github.com/Louis-CFM/coucou/blob/main/LICENSE

## Motor de voz local: sherpa-onnx (Apache-2.0) e modelos abertos

O modo "neste servidor" da voz usa o sherpa-onnx (k2-fsa/sherpa-onnx, Apache-2.0), com o ONNX Runtime
que vem no pacote nativo (MIT). Os modelos são o Parakeet TDT v3 da NVIDIA (CC-BY-4.0, convertido pelo
projeto sherpa-onnx) e o Whisper Small da OpenAI (MIT). Nenhum deles vem no repositório nem na imagem: o
servidor baixa na primeira vez, com versão e hash fixos.

A voz falada usa o Supertonic 3 da Supertone (modelo sob a licença OpenRAIL-M, código de exemplo sob MIT,
convertido pelo projeto sherpa-onnx). Ele também não vem no repositório: o servidor baixa quando alguém
liga a voz falada, com revisão e hash fixos. A OpenRAIL-M proíbe certos usos do modelo (por exemplo,
enganar alguém se passando por outra pessoa); quem baixa aceita esses termos.
