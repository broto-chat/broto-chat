// O microfone deste Mac está em uso? Ouve a propriedade "rodando em algum lugar" do
// dispositivo de entrada padrão: qualquer app que grave (Zoom, Meet no navegador, Teams) a liga.
// Não abre o microfone e não pede permissão: só lê se ele está ligado. Quem decide se é uma
// chamada (quanto tempo, se o broto mesmo está gravando) é o app.

import CoreAudio
import Foundation

final class Microfone {
  private let fila: DispatchQueue
  private let aoMudar: (Bool) -> Void
  private var dispositivo = AudioObjectID(kAudioObjectUnknown)
  private var emUso: Bool?
  private var ouvinteDoDispositivo: AudioObjectPropertyListenerBlock?

  private var padrao = AudioObjectPropertyAddress(
    mSelector: kAudioHardwarePropertyDefaultInputDevice,
    mScope: kAudioObjectPropertyScopeGlobal,
    mElement: kAudioObjectPropertyElementMain)
  private var rodando = AudioObjectPropertyAddress(
    mSelector: kAudioDevicePropertyDeviceIsRunningSomewhere,
    mScope: kAudioObjectPropertyScopeGlobal,
    mElement: kAudioObjectPropertyElementMain)

  init(fila: DispatchQueue, aoMudar: @escaping (Bool) -> Void) {
    self.fila = fila
    self.aoMudar = aoMudar
  }

  func comeca() {
    // trocou o microfone padrão (fone que liga): passa a ouvir o novo
    AudioObjectAddPropertyListenerBlock(AudioObjectID(kAudioObjectSystemObject), &padrao, fila) { [weak self] _, _ in
      self?.trocaDispositivo()
    }
    fila.async { self.trocaDispositivo() }
  }

  private func trocaDispositivo() {
    if dispositivo != kAudioObjectUnknown, let o = ouvinteDoDispositivo {
      AudioObjectRemovePropertyListenerBlock(dispositivo, &rodando, fila, o)
    }
    var id = AudioObjectID(kAudioObjectUnknown)
    var tamanho = UInt32(MemoryLayout<AudioObjectID>.size)
    let st = AudioObjectGetPropertyData(AudioObjectID(kAudioObjectSystemObject), &padrao, 0, nil, &tamanho, &id)
    dispositivo = st == noErr ? id : AudioObjectID(kAudioObjectUnknown)
    guard dispositivo != kAudioObjectUnknown else { return confere() }
    let o: AudioObjectPropertyListenerBlock = { [weak self] _, _ in self?.confere() }
    ouvinteDoDispositivo = o
    AudioObjectAddPropertyListenerBlock(dispositivo, &rodando, fila, o)
    confere()
  }

  private func confere() {
    var valor: UInt32 = 0
    var tamanho = UInt32(MemoryLayout<UInt32>.size)
    let ligado =
      dispositivo != kAudioObjectUnknown
      && AudioObjectGetPropertyData(dispositivo, &rodando, 0, nil, &tamanho, &valor) == noErr && valor != 0
    guard ligado != emUso else { return }
    emUso = ligado
    aoMudar(ligado)
  }
}
