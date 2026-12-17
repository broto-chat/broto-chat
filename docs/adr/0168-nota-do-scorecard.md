# 0168. Nota do OpenSSF Scorecard: proveniência na release, imagens por hash, fuzz e vulnerabilidade com prazo

- Status: aceito
- Data: 2026-12-17
- Relacionados: 0072 (assinatura do SHA256SUMS), 0146 (atestado de procedência)

## Contexto

O Scorecard da OpenSSF dá 5,9 ao repositório. É a nota que quem pensa em instalar o broto.chat
consulta primeiro. Parte do que falta é configuração do GitHub ou tempo de vida do projeto. Outra
parte é do repositório e se resolve aqui:

- **Signed-Releases (0):** os arquivos têm atestado desde o ADR 0146, mas ele fica só na API do
  GitHub. O Scorecard olha os arquivos da release.
- **Pinned-Dependencies (7):** as imagens base dos dois Dockerfiles vão por tag, e o instalador
  baixa o script do Tailscale e roda sem fixar versão.
- **Vulnerabilities (5):** cinco avisos em `css-what` e `minimatch`, que só chegam por dependências
  do app de celular.
- **Fuzzing (0):** nenhum teste com entrada gerada.

## Decisão

- O atestado de cada lançamento entra na release como `broto-chat.intoto.jsonl` (Windows, Linux e
  servidor) e `broto-chat-mac.intoto.jsonl` (Mac). É o mesmo pacote Sigstore que o
  `gh attestation verify --bundle` aceita.
- Imagens base por tag e hash (`oven/bun:1.4@sha256:...`). O Dependabot de Docker passa a olhar
  também `apps/maquina`, e sobe tag e hash juntos.
- O instalador do Tailscale vem de um commit fixo do repositório deles. O do Bun e o
  `scripts/instalar-vps.sh` continuam como estão: o primeiro não tem endereço por commit, e o
  segundo existe justamente para buscar o instalador mais novo.
- Vulnerabilidade que não alcança o produto vai para o `osv-scanner.toml`, com o motivo e um prazo
  de três meses. Vencido o prazo, volta a ser acusada e a decisão é revista.
- Testes de propriedade com `fast-check` (arquivos `*.fuzz.test.ts`), começando pelo que tira
  segredo do log e pelo cron, que recebem texto de fora. Rodam no `bun test`, sem rede.

## Fora do repositório

Ficam com quem administra o GitHub: releases imutáveis, proteção da `main` (aprovação obrigatória,
CODEOWNERS, valer para administradores) e o selo da OpenSSF Best Practices. A revisão em todo PR
sobe o Code-Review com o tempo. Maintained e Contributors sobem sozinhos com a idade e com quem
contribui.

## Consequências

- Uma dependência de desenvolvimento a mais (`fast-check`, MIT).
- Atualizar imagem base é PR do Dependabot, não mais efeito colateral de um build.
