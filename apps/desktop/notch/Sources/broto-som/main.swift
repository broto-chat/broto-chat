// O som do sistema para as reuniões do app de Mac. Um programa pequeno que o app liga quando uma
// reunião começa e desliga quando ela termina. Lê do stdin um JSON por linha ("comeca", "para",
// "encerra") e escreve no stdout o estado da captura e o áudio, PCM de 16 bits a 16 kHz, mono.
// Não abre rede, não grava arquivo, não guarda nada.
//
// `broto-som --permissao` responde a permissão "Gravação de áudio do sistema" e sai.
// `broto-som --suporta` responde 1 (macOS 14.2 ou mais novo) ou 0 e sai.

import Foundation
import SomPonte

let argumento = CommandLine.arguments.dropFirst().first
if argumento == "--permissao" {
  print(Permissao.audioDoSistema())
  exit(0)
}
if argumento == "--suporta" {
  if #available(macOS 14.2, *) { print("1") } else { print("0") }
  exit(0)
}

signal(SIGPIPE, SIG_IGN)
let saida = FileHandle.standardOutput
let escreve = DispatchQueue(label: "broto-som.saida")
func manda(_ linha: String) {
  escreve.async {
    do { try saida.write(contentsOf: Data(linha.utf8)) } catch { exit(0) }
  }
}

@available(macOS 14.2, *)
func roda() -> Never {
  let som = SomDoSistema(manda: manda)
  while let linha = readLine() {
    switch MensagemSom.pedido(linha) {
    case "comeca": som.comeca()
    case "para": som.para()
    case "encerra":
      som.para()
      escreve.sync {}
      exit(0)
    default: continue
    }
  }
  // o app fechou o stdin: acabou
  som.para()
  escreve.sync {}
  exit(0)
}

if #available(macOS 14.2, *) {
  roda()
}
manda(MensagemSom.estado("indisponivel", fone: false, motivo: "Precisa do macOS 14.2 ou mais novo."))
escreve.sync {}
exit(0)
