# 0133. Segurança do repositório: main protegida, versões imutáveis e pipeline de lançamento fechado

Data: 16/12/2026 · Estado: aceito

## Contexto

O repositório é público e o que sai dele vai para o computador e o servidor das pessoas: o app se
atualiza sozinho a partir das releases. Até aqui, a `main` aceitava push direto e force push, uma
tag `v*` podia ser apagada e recriada apontando para outro commit, o pipeline de lançamento tinha
escrita no repositório em todos os jobs, usava cache e actions presas por tag, e o ambiente
`lancamento-mac` não tinha regra nenhuma, embora o workflow dissesse que pedia aprovação.

O risco não é só alguém de fora: é uma conta de quem mantém roubada, uma action de terceiros
comprometida (uma tag movida para código malicioso) ou um PR de fork que roda código no CI.

## Decisão

- **A `main` só muda por PR com o CI verde.** Ruleset sem apagar e sem force push, PR obrigatório
  com conversas resolvidas, checagens obrigatórias presas ao GitHub Actions e CodeQL barrando
  alerta alto. O admin pode fazer merge com checagem vermelha, nunca push direto. Aprovação
  obrigatória fica em 0 enquanto houver só uma pessoa mantendo.
- **Versão publicada não muda.** Tag `v*` sem apagar nem mover, só admin cria, e release imutável.
  A release nasce em rascunho e é publicada pelo job `finaliza` quando está completa.
- **O pipeline só roda código que conhecemos.** Lista fechada de actions, todas presas por SHA,
  permissão mínima por job, checkout sem credencial guardada e build de lançamento sem cache. O
  zizmor confere os workflows em todo PR.
- **Procedência verificável.** Cada arquivo da release e a imagem levam atestado de procedência
  do GitHub (SLSA, Sigstore), além do `SHA256SUMS` e da assinatura minisign (ADR 0072).
- **O ambiente do Mac pede aprovação** e só aceita tags `v*`, sem exceção para admin.
- **PR de fork só roda o CI com aprovação**, em todo PR.
- **Segredos e dependências:** varredura de segredos com bloqueio no push, Dependabot com PR de
  correção, revisão de dependências no PR, além da auditoria e das licenças que já existiam.
- **OpenSSF Scorecard** mede o repositório toda semana.
- **2FA obrigatório** na organização. Wiki desligada (estava vazia e é mais um lugar para editar).

O que está ligado e como mexer: [docs/seguranca-do-repositorio.md](../seguranca-do-repositorio.md).

## Consequências

- Todo lançamento espera a aprovação no ambiente `lancamento-mac` antes do job do Mac.
- Uma action nova precisa entrar na lista do repositório e ser presa por SHA, senão o workflow nem
  começa.
- Release errada não se conserta trocando arquivo: sai a versão seguinte.
- O Dependabot passa a abrir PR de SHA das actions, com a versão no comentário.
- Quem contribui de fora espera a aprovação para ver o CI rodar no PR.
- Ficou de fora, por ora: commit assinado obrigatório (exige chave de assinatura em toda máquina
  que faz commit) e aprovação obrigatória no PR (só há uma pessoa mantendo). Os dois entram quando
  houver a segunda pessoa com escrita.
