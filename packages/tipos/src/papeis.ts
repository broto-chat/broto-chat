import type { Acesso } from './ferramentas'

/**
 * Quem programa ou testa precisa do terminal: clonar, instalar, rodar os testes, abrir o PR. Um
 * time criado sem dizer os acessos nascia com comandos desligados, e só um dos devs conseguia
 * trabalhar (MASP, 16/12/2026). A função diz o papel; os acessos pedidos explicitamente vencem.
 */
const PROGRAMA_OU_TESTA =
  /\b(dev|desenvolvedora?|programadora?|engenheira?|engenheiro|full[\s-]?stack|front[\s-]?end|back[\s-]?end|mobile|qa|q\.a|quality|testes?|tester|sre|devops)\b/i

/**
 * Só o papel, o trecho antes do primeiro ":" ou ",": "PM: distribui entre os devs" é PM, não dev.
 */
export function programaOuTesta(funcao: string) {
  const papel = funcao.split(/[:;,.(—–]|\s-\s/)[0] ?? ''
  return PROGRAMA_OU_TESTA.test(papel.normalize('NFD').replace(/[̀-ͯ]/g, ''))
}

/** Os acessos que o papel pede, por baixo dos que vieram escritos. */
export function acessosDoPapel(funcao: string, pedidos: Record<string, Acesso> = {}): Record<string, Acesso> {
  if (!programaOuTesta(funcao)) return pedidos
  return { comandos: 'escrever', arquivos: 'escrever', ...pedidos }
}
