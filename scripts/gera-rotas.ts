import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export const PASTA_DAS_ROTAS = join(import.meta.dir, '..', 'apps', 'server', 'src', 'rotas')
export const INDICE_DAS_ROTAS = join(PASTA_DAS_ROTAS, 'indice.ts')

export function areasDaPasta(arquivos: string[]) {
  return arquivos
    .filter((a) => /^[a-z][A-Za-z0-9]*\.ts$/.test(a) && a !== 'indice.ts')
    .map((a) => a.slice(0, -'.ts'.length))
    .sort()
}

const LARGURA_DO_BIOME = 110

function listaDasAreas(areas: string[]) {
  const umaLinha = `export const AREAS = [${areas.join(', ')}] as const satisfies readonly Area[]`
  if (umaLinha.length <= LARGURA_DO_BIOME) return umaLinha
  return [
    'export const AREAS = [',
    ...areas.map((a) => `  ${a},`),
    '] as const satisfies readonly Area[]',
  ].join('\n')
}

export function indiceDasRotas(areas: string[]) {
  return [
    "import type { Area } from '../http/contexto'",
    ...areas.map((a) => `import { rotas as ${a} } from './${a}'`),
    '',
    listaDasAreas(areas),
    '',
  ].join('\n')
}

export const indiceEsperado = () => indiceDasRotas(areasDaPasta(readdirSync(PASTA_DAS_ROTAS)))

export const indiceGravado = () => readFileSync(INDICE_DAS_ROTAS, 'utf8')

if (import.meta.main) {
  writeFileSync(INDICE_DAS_ROTAS, indiceEsperado())
  console.log(`rotas/indice.ts: ${areasDaPasta(readdirSync(PASTA_DAS_ROTAS)).length} área(s)`)
}
