import { ferramentas as arquivos } from './arquivos'
import { ferramentas as cofre } from './cofre'
import { ferramentas as comandos } from './comandos'
import type { Ferramenta } from './comum'
import { ferramentas as conversas } from './conversas'
import { ferramentas as memoria } from './memoria'
import { ferramentas as navegador } from './navegador'
import { ferramentas as processos } from './processos'
import { ferramentas as retorno } from './retorno'
import { ferramentas as tarefas } from './tarefas'
import { ferramentas as tela } from './tela'
import { ferramentas as web } from './web'
import { ferramentas as wiki } from './wiki'

export const GRUPOS: readonly (readonly Ferramenta[])[] = [
  arquivos,
  comandos,
  processos,
  web,
  tarefas,
  retorno,
  conversas,
  memoria,
  wiki,
  tela,
  cofre,
  navegador,
]
