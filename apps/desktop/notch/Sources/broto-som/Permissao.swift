// A permissão "Gravação de áudio do sistema" sem abrir nada: o Mac não tem pergunta pública para
// ela, então lê o que o TCC já decidiu. "permitido", "negado", "nao-perguntado" ou "desconhecido".

import Foundation

enum Permissao {
  static func audioDoSistema() -> String {
    typealias Preflight = @convention(c) (CFString, CFDictionary?) -> Int32
    guard let tcc = dlopen("/System/Library/PrivateFrameworks/TCC.framework/Versions/A/TCC", RTLD_NOW) else {
      return "desconhecido"
    }
    defer { dlclose(tcc) }
    guard let simbolo = dlsym(tcc, "TCCAccessPreflight") else { return "desconhecido" }
    let preflight = unsafeBitCast(simbolo, to: Preflight.self)
    switch preflight("kTCCServiceAudioCapture" as CFString, nil) {
    case 0: return "permitido"
    case 1: return "negado"
    case 2: return "nao-perguntado"
    default: return "desconhecido"
    }
  }
}
