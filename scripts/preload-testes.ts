import { afterAll } from 'bun:test'
import { tmpdir } from 'node:os'
import { abreRodada } from './rodada-de-testes'

afterAll(abreRodada(tmpdir()).fecha)
