# 0072. Assinar o SHA256SUMS de cada lançamento (minisign)

- Status: proposto. A chave é do Enrick: só passa a valer depois que ele gerar o par e guardar a
  chave secreta no GitHub (passos abaixo). Até lá nada muda para quem instala ou atualiza.
- Data: 2026-12-15
- Tarefa: #462
- Completa: [0043](0043-assinatura-developer-id-e-notarizacao-do-mac.md)

## Contexto

O app de computador e o `instalar.sh` conferem o SHA-256 do arquivo contra o `SHA256SUMS` da
release. Mas o `SHA256SUMS` vem do mesmo lançamento do GitHub que o arquivo. Quem consegue trocar
a release (conta ou token roubado) troca os dois juntos, e a conferência passa. A soma prova que o
download chegou inteiro, não quem o fez. O ADR 0043 resolve isso só no Mac, e só com a conta da
Apple. Servidor da VPS, Linux e Windows ficam sem prova de origem.

## Decisão

**Assinar o `SHA256SUMS` com minisign (Ed25519) e verificar a assinatura antes de confiar na soma.**

- O job de publicação gera `SHA256SUMS.minisig` com `scripts/assina-somas.sh`, a partir do segredo
  `MINISIGN_CHAVE_SECRETA` do GitHub (chave sem senha). Sem o segredo, o lançamento sai como hoje,
  sem assinatura, e o script avisa.
- A **chave pública** fica no código (`CHAVE_PUBLICA` em `apps/desktop/src/assinatura.ts`, e a mesma
  no `instalar.sh`), não numa configuração: trocá-la passa por revisão.
- `confereAssinaturaDasSomas` usa só `node:crypto` (sem dependência nova). Aceita as duas formas do
  minisign (`Ed`, sobre o arquivo, e `ED`, sobre o BLAKE2b-512) e confere também o comentário
  assinado. Recusa soma alterada, chave de outro id, assinatura de outra chave com o mesmo id,
  comentário adulterado e assinatura ausente. Com a chave pública vazia recusa tudo.
- O `SHA256SUMS.minisig` é refeito junto com o `SHA256SUMS` quando os zips do Mac entram.

## Em etapas

1. Este ADR, o módulo de verificação com testes e o passo de assinatura no lançamento. Nada é
   ligado ao atualizador nem ao `instalar.sh`: nenhum comportamento muda.
2. O Enrick gera a chave (abaixo) e põe a pública no código.
3. Ligar a verificação no `atualiza.ts` e no `instalar.sh`, recusando release sem assinatura que
   bata. Só depois da primeira release assinada, para não travar quem atualiza hoje.

## Como o Enrick gera a chave

1. Num computador seu: `minisign -G -W -p broto.pub -s broto.key` (`-W` = sem senha, para o CI usar).
2. Em GitHub › Settings › Secrets › Actions, crie `MINISIGN_CHAVE_SECRETA` com o conteúdo de `broto.key`.
3. Guarde `broto.key` fora do computador do dia a dia (cofre de senhas) e apague a cópia solta.
4. Mande a segunda linha de `broto.pub` (a chave pública) para entrar no código.

## Consequências

- Quem troca a release sem a chave secreta não consegue fazer o app ou a VPS aceitar o arquivo.
- Perder a chave obriga a lançar uma versão nova do app com outra chave pública, à mão. Por isso
  a cópia no cofre.
- Quem roubar o segredo do GitHub assina em nome do projeto. O segredo fica só no job de
  publicação, que roda em tag.
- Não cobre a primeira instalação: quem baixa o `instalar.sh` ou o app já vai confiar na chave que
  vem junto. Conferir a chave pública por fora (site, README) fica como passo do leitor cuidadoso.
