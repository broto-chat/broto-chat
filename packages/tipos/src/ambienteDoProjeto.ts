export interface PassoDoAmbiente {
  nome: string
  confere: string
  instala: string
}

export interface AmbienteDoProjeto {
  node?: string
  preparar?: PassoDoAmbiente[]
}

export const MARCA_DO_PATH = '@@broto-path '
export const MAX_PASSOS_DO_AMBIENTE = 20

const VERSAO_NODE = /^\d{1,3}(\.\d{1,3}){0,2}$/
const NOME_DO_PASSO = /^[\w.+-]{1,40}$/

const texto = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0

export function problemasNoAmbiente(bruto: unknown): string[] {
  if (!bruto || typeof bruto !== 'object' || Array.isArray(bruto)) return ['ambiente precisa ser um objeto']
  const a = bruto as Record<string, unknown>
  const erros: string[] = []
  if (a.node !== undefined && !(typeof a.node === 'string' && VERSAO_NODE.test(a.node)))
    erros.push('ambiente.node é uma versão como "22", "22.11" ou "22.11.0"')
  if (a.preparar === undefined) return erros
  if (!Array.isArray(a.preparar)) return [...erros, 'ambiente.preparar precisa ser uma lista']
  if (a.preparar.length > MAX_PASSOS_DO_AMBIENTE)
    erros.push(`ambiente.preparar tem no máximo ${MAX_PASSOS_DO_AMBIENTE} passos`)
  a.preparar.forEach((p, i) => {
    const x = (p ?? {}) as Record<string, unknown>
    if (!(typeof x.nome === 'string' && NOME_DO_PASSO.test(x.nome)))
      erros.push(`ambiente.preparar[${i}]: nome curto, sem espaço, como "jq"`)
    if (!texto(x.confere))
      erros.push(`ambiente.preparar[${i}]: falta o confere (comando que dá 0 quando já está pronto)`)
    if (!texto(x.instala)) erros.push(`ambiente.preparar[${i}]: falta o instala`)
  })
  return erros
}

const scriptDoNode = (versao: string) => `
broto_node() {
  v='${versao}'
  case "$(uname -s)" in Linux) so=linux ;; Darwin) so=darwin ;; *) echo "ambiente: o Node oficial não tem versão para $(uname -s)"; return 3 ;; esac
  case "$(uname -m)" in x86_64|amd64) arq=x64 ;; aarch64|arm64) arq=arm64 ;; *) echo "ambiente: o Node oficial não tem versão para $(uname -m)"; return 3 ;; esac
  atual="$(node --version 2>/dev/null || true)"
  case "$atual." in "v$v."*) return 0 ;; esac
  base="\${BROTO_CACHE:-\${XDG_CACHE_HOME:-$HOME/.cache}/broto}/node"
  mkdir -p "$base" || return 4
  for d in "$base"/node-v*-"$so-$arq"; do
    [ -x "$d/bin/node" ] || continue
    n="\${d##*/node-}"; n="\${n%-$so-$arq}"
    case "$n." in "v$v."*) achado="$d" ;; esac
  done
  if [ -z "\${achado:-}" ]; then
    command -v curl >/dev/null 2>&1 || { echo "ambiente: falta o curl para baixar o Node $v"; return 4; }
    ver="$(curl -fsSL https://nodejs.org/dist/index.tab | awk -v p="v$v." 'NR > 1 && index($1 ".", p) == 1 { print $1; exit }')"
    [ -n "$ver" ] || { echo "ambiente: o nodejs.org não tem a versão $v"; return 4; }
    arquivo="node-$ver-$so-$arq.tar.gz"
    soma="$(curl -fsSL "https://nodejs.org/dist/$ver/SHASUMS256.txt" | awk -v a="$arquivo" '$2 == a { print $1 }')"
    [ -n "$soma" ] || { echo "ambiente: o nodejs.org não publicou o hash de $arquivo"; return 4; }
    tmp="$base/.$arquivo.$$"
    curl -fsSL -o "$tmp" "https://nodejs.org/dist/$ver/$arquivo" || { rm -f "$tmp"; echo "ambiente: não deu para baixar $arquivo"; return 4; }
    if command -v sha256sum >/dev/null 2>&1; then lida="$(sha256sum "$tmp" | cut -d' ' -f1)"; else lida="$(shasum -a 256 "$tmp" | cut -d' ' -f1)"; fi
    [ "$lida" = "$soma" ] || { rm -f "$tmp"; echo "ambiente: $arquivo não confere com o SHASUMS256.txt do nodejs.org"; return 4; }
    tar -xzf "$tmp" -C "$base" || { rm -f "$tmp"; echo "ambiente: não deu para abrir $arquivo"; return 4; }
    rm -f "$tmp"
    achado="$base/node-$ver-$so-$arq"
  fi
  PATH="$achado/bin:$PATH"
  echo "${MARCA_DO_PATH}$achado/bin"
  echo "ambiente: Node $("$achado/bin/node" --version) em $achado"
}
broto_node || exit $?
`

const aspasSimples = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`

const scriptDoPasso = (p: PassoDoAmbiente) => `
if ! ( ${p.confere} ) >/dev/null 2>&1; then
  echo ${aspasSimples(`ambiente: preparando ${p.nome}`)}
  ( ${p.instala} ) || { echo ${aspasSimples(`ambiente: o instala de ${p.nome} falhou`)}; exit 5; }
  ( ${p.confere} ) >/dev/null 2>&1 || { echo ${aspasSimples(`ambiente: depois do instala, o confere de ${p.nome} continua falhando`)}; exit 5; }
fi
`

export function scriptDoAmbiente(a: AmbienteDoProjeto): string {
  return [a.node ? scriptDoNode(a.node) : '', ...(a.preparar ?? []).map(scriptDoPasso)].join('')
}

export const pathDoAmbiente = (saida: string) =>
  saida
    .split('\n')
    .filter((l) => l.startsWith(MARCA_DO_PATH))
    .map((l) => l.slice(MARCA_DO_PATH.length).trim())
    .filter(Boolean)

export const comPathDoAmbiente = (comando: string, path: string[]) =>
  path.length ? `export PATH=${path.map(aspasSimples).join(':')}:"$PATH" && ${comando}` : comando
