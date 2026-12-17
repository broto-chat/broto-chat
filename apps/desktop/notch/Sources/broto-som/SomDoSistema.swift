// O som do sistema (os outros da chamada) por uma "tap" do CoreAudio (macOS 14.2 ou mais novo).
//
// - Tap privada de todo o Mac menos este processo, mono, sem calar o som para a pessoa.
// - Um dispositivo agregado privado só com a tap (sem a saída): trocar de saída nunca tira um
//   aparelho de baixo dele. A tap liga sozinha e compensa a diferença de relógio.
// - Refeita quando a saída padrão muda (fone, AirPods), quando o formato da tap muda (fone
//   Bluetooth trocando de perfil), quando o serviço de áudio do Mac reinicia, e quando ela para
//   de entregar áudio com algum app tocando. Espera 250 ms para assentar; se não abrir, tenta a
//   cada 1 s até a gravação parar. A gravação nunca para por isso: o buraco é silêncio.

import AVFoundation
import CoreAudio
import Foundation
import SomPonte

@available(macOS 14.2, *)
final class SomDoSistema {
  private let fila = DispatchQueue(label: "broto-som.captura")
  private let manda: (String) -> Void

  private var tap = AudioObjectID(kAudioObjectUnknown)
  private var agregado = AudioObjectID(kAudioObjectUnknown)
  private var proc: AudioDeviceIOProcID?
  private var conversor: AVAudioConverter?
  private var formatoEntrada: AVAudioFormat?
  private let formatoSaida = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: 16_000, channels: 1, interleaved: false)!

  private var ligado = false
  private var inicioNs: UInt64 = 0
  private var entregou = false
  private var ultimoMs: Double = 0
  private var refazendo = false
  private var refazerDeNovo = false
  private var vigia: DispatchSourceTimer?
  private var ouvintes: [(AudioObjectID, AudioObjectPropertyAddress, AudioObjectPropertyListenerBlock)] = []
  private var ultimoEstado = ""

  init(manda: @escaping (String) -> Void) {
    self.manda = manda
  }

  // MARK: ligar e desligar

  func comeca() {
    fila.async {
      guard !self.ligado else { return }
      self.ligado = true
      self.inicioNs = agoraNs()
      self.ouveSistema()
      self.abreOuTentaDeNovo()
      self.ligaVigia()
    }
  }

  func para() {
    fila.sync {
      guard self.ligado else { return }
      self.ligado = false
      self.vigia?.cancel()
      self.vigia = nil
      for (obj, endereco, bloco) in self.ouvintes {
        var e = endereco
        AudioObjectRemovePropertyListenerBlock(obj, &e, self.fila, bloco)
      }
      self.ouvintes = []
      self.fecha()
    }
  }

  // MARK: abrir e fechar a tap

  private func abreOuTentaDeNovo() {
    guard ligado else { return }
    switch abre() {
    case .ok:
      avisa("ouvindo")
    case .semPermissao:
      avisa("sem-permissao", motivo: "O Mac não deixou gravar o áudio do sistema.")
      fila.asyncAfter(deadline: .now() + Vigia.tentarDeNovoMs / 1000) { self.abreOuTentaDeNovo() }
    case .falhou(let motivo):
      avisa("religando", motivo: motivo)
      fila.asyncAfter(deadline: .now() + Vigia.tentarDeNovoMs / 1000) { self.abreOuTentaDeNovo() }
    }
  }

  private enum Abertura { case ok, semPermissao, falhou(String) }

  private func abre() -> Abertura {
    fecha()
    let descricao = CATapDescription(monoGlobalTapButExcludeProcesses: processoDesteApp().map { [$0] } ?? [])
    descricao.isPrivate = true
    descricao.muteBehavior = .unmuted
    descricao.name = "broto.chat"
    var novaTap = AudioObjectID(kAudioObjectUnknown)
    var st = AudioHardwareCreateProcessTap(descricao, &novaTap)
    if st != noErr {
      // sem a permissão "Gravação de áudio do sistema", criar a tap falha
      return Permissao.audioDoSistema() == "negado" ? .semPermissao : .falhou("tap \(st)")
    }
    tap = novaTap

    let uidDaTap = descricao.uuid.uuidString
    let config: [String: Any] = [
      kAudioAggregateDeviceNameKey: "broto.chat",
      kAudioAggregateDeviceUIDKey: "chat.broto.som.\(UUID().uuidString)",
      kAudioAggregateDeviceIsPrivateKey: true,
      kAudioAggregateDeviceTapAutoStartKey: true,
      kAudioAggregateDeviceTapListKey: [
        [kAudioSubTapUIDKey: uidDaTap, kAudioSubTapDriftCompensationKey: true]
      ],
    ]
    var novoAgregado = AudioObjectID(kAudioObjectUnknown)
    st = AudioHardwareCreateAggregateDevice(config as CFDictionary, &novoAgregado)
    if st != noErr { fecha(); return .falhou("agregado \(st)") }
    agregado = novoAgregado

    guard var asbd = formatoDaTap(), let entrada = AVAudioFormat(streamDescription: &asbd) else {
      fecha()
      return .falhou("formato")
    }
    formatoEntrada = entrada
    conversor = AVAudioConverter(from: AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: entrada.sampleRate, channels: 1, interleaved: false)!, to: formatoSaida)
    ouveFormatoDaTap()

    var novoProc: AudioDeviceIOProcID?
    st = AudioDeviceCreateIOProcIDWithBlock(&novoProc, agregado, fila) { [weak self] _, entrada, horaDaEntrada, _, _ in
      self?.recebe(entrada, hora: horaDaEntrada.pointee)
    }
    guard st == noErr, let novoProc else { fecha(); return .falhou("ioproc \(st)") }
    proc = novoProc
    st = AudioDeviceStart(agregado, novoProc)
    if st != noErr { fecha(); return .falhou("start \(st)") }
    entregou = false
    ultimoMs = msDesdeOComeco()
    return .ok
  }

  private func fecha() {
    if let proc, agregado != kAudioObjectUnknown {
      AudioDeviceStop(agregado, proc)
      AudioDeviceDestroyIOProcID(agregado, proc)
    }
    proc = nil
    if agregado != kAudioObjectUnknown { AudioHardwareDestroyAggregateDevice(agregado) }
    agregado = AudioObjectID(kAudioObjectUnknown)
    if tap != kAudioObjectUnknown { AudioHardwareDestroyProcessTap(tap) }
    tap = AudioObjectID(kAudioObjectUnknown)
    conversor = nil
  }

  /// Refaz a captura: fecha, espera assentar e abre de novo. Pedido no meio vira mais uma volta.
  private func refaz(_ motivo: String) {
    guard ligado else { return }
    if refazendo { refazerDeNovo = true; return }
    refazendo = true
    avisa("religando", motivo: motivo)
    fecha()
    fila.asyncAfter(deadline: .now() + Vigia.assentarMs / 1000) {
      self.refazendo = false
      if self.refazerDeNovo {
        self.refazerDeNovo = false
        return self.refaz(motivo)
      }
      self.abreOuTentaDeNovo()
    }
  }

  // MARK: o áudio que chega

  private func recebe(_ lista: UnsafePointer<AudioBufferList>, hora: AudioTimeStamp) {
    guard ligado, hora.mFlags.contains(.hostTimeValid), let entrada = formatoEntrada else { return }
    let buffers = UnsafeMutableAudioBufferListPointer(UnsafeMutablePointer(mutating: lista))
    guard let primeiro = buffers.first, let dados = primeiro.mData else { return }
    let canais = Int(max(1, entrada.channelCount))
    let intercalado = buffers.count == 1 && canais > 1
    let quadros = min(65_536, Int(primeiro.mDataByteSize) / MemoryLayout<Float>.size / (intercalado ? canais : 1))
    guard quadros > 0 else { return }

    // várias saídas viram uma: média dos canais
    var mono = [Float](repeating: 0, count: quadros)
    if intercalado {
      let p = dados.assumingMemoryBound(to: Float.self)
      for i in 0..<quadros {
        var s: Float = 0
        for c in 0..<canais { s += p[i * canais + c] }
        mono[i] = s / Float(canais)
      }
    } else {
      for b in buffers {
        guard let d = b.mData else { continue }
        let p = d.assumingMemoryBound(to: Float.self)
        for i in 0..<quadros { mono[i] += p[i] }
      }
      if buffers.count > 1 { for i in 0..<quadros { mono[i] /= Float(buffers.count) } }
    }

    let ms = Int((Double(hostParaNs(hora.mHostTime)) - Double(inicioNs)) / 1_000_000)
    entregou = true
    ultimoMs = msDesdeOComeco()
    guard let convertido = converte(mono, taxa: entrada.sampleRate), !convertido.isEmpty else { return }
    manda(MensagemSom.audio(ms: max(0, ms), amostras: paraInt16(convertido)))
  }

  private func converte(_ mono: [Float], taxa: Double) -> [Float]? {
    guard let conversor,
      let origem = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: taxa, channels: 1, interleaved: false),
      let entrada = AVAudioPCMBuffer(pcmFormat: origem, frameCapacity: AVAudioFrameCount(mono.count))
    else { return nil }
    entrada.frameLength = AVAudioFrameCount(mono.count)
    mono.withUnsafeBufferPointer { entrada.floatChannelData![0].update(from: $0.baseAddress!, count: mono.count) }
    let capacidade = AVAudioFrameCount(Double(mono.count) * 16_000 / taxa) + 32
    guard let saida = AVAudioPCMBuffer(pcmFormat: formatoSaida, frameCapacity: capacidade) else { return nil }
    var entregue = false
    var erro: NSError?
    conversor.convert(to: saida, error: &erro) { _, status in
      if entregue { status.pointee = .noDataNow; return nil }
      entregue = true
      status.pointee = .haveData
      return entrada
    }
    guard erro == nil, let p = saida.floatChannelData?[0] else { return nil }
    return Array(UnsafeBufferPointer(start: p, count: Int(saida.frameLength)))
  }

  // MARK: vigias

  private func ouveSistema() {
    let sistema = AudioObjectID(kAudioObjectSystemObject)
    ouve(sistema, kAudioHardwarePropertyDefaultOutputDevice) { [weak self] in self?.refaz("a saída de som mudou") }
    ouve(sistema, kAudioHardwarePropertyServiceRestarted) { [weak self] in self?.refaz("o áudio do Mac reiniciou") }
  }

  private func ouveFormatoDaTap() {
    // a tap é nova a cada abertura: tira o ouvinte da anterior
    ouvintes.removeAll { item in
      guard item.1.mSelector == kAudioTapPropertyFormat else { return false }
      var e = item.1
      AudioObjectRemovePropertyListenerBlock(item.0, &e, fila, item.2)
      return true
    }
    ouve(tap, kAudioTapPropertyFormat) { [weak self] in self?.refaz("o formato do som mudou") }
  }

  private func ouve(_ objeto: AudioObjectID, _ seletor: AudioObjectPropertySelector, _ faz: @escaping () -> Void) {
    var endereco = AudioObjectPropertyAddress(
      mSelector: seletor, mScope: kAudioObjectPropertyScopeGlobal, mElement: kAudioObjectPropertyElementMain)
    let bloco: AudioObjectPropertyListenerBlock = { _, _ in faz() }
    if AudioObjectAddPropertyListenerBlock(objeto, &endereco, fila, bloco) == noErr {
      ouvintes.append((objeto, endereco, bloco))
    }
  }

  private func ligaVigia() {
    let t = DispatchSource.makeTimerSource(queue: fila)
    t.schedule(deadline: .now() + 0.5, repeating: 0.5)
    t.setEventHandler { [weak self] in
      guard let self, self.ligado, !self.refazendo, self.tap != kAudioObjectUnknown else { return }
      if Vigia.parou(
        entregou: self.entregou, ultimoMs: self.ultimoMs, agoraMs: self.msDesdeOComeco(),
        algoTocando: algumAppTocando())
      {
        self.refaz("o som do computador parou")
      }
      // o fone pode ter entrado sem trocar a saída padrão (fone no plugue do Mac)
      self.avisa(self.ultimoEstado.isEmpty ? "ouvindo" : self.ultimoEstado, repete: false)
    }
    t.resume()
    vigia = t
  }

  // MARK: apoio

  private var ultimoFone: Bool?

  private func avisa(_ estado: String, motivo: String? = nil, repete: Bool = true) {
    let fone = saidaEhFone()
    if !repete && estado == ultimoEstado && fone == ultimoFone { return }
    ultimoEstado = estado
    ultimoFone = fone
    manda(MensagemSom.estado(estado, fone: fone, motivo: motivo))
  }

  private func formatoDaTap() -> AudioStreamBasicDescription? {
    var endereco = AudioObjectPropertyAddress(
      mSelector: kAudioTapPropertyFormat, mScope: kAudioObjectPropertyScopeGlobal, mElement: kAudioObjectPropertyElementMain)
    var asbd = AudioStreamBasicDescription()
    var tamanho = UInt32(MemoryLayout<AudioStreamBasicDescription>.size)
    guard AudioObjectGetPropertyData(tap, &endereco, 0, nil, &tamanho, &asbd) == noErr,
      asbd.mFormatID == kAudioFormatLinearPCM, asbd.mFormatFlags & kAudioFormatFlagIsFloat != 0
    else { return nil }
    return asbd
  }

  private func msDesdeOComeco() -> Double { Double(agoraNs() - inicioNs) / 1_000_000 }
}

// MARK: CoreAudio sem estado

func agoraNs() -> UInt64 { hostParaNs(mach_absolute_time()) }

func hostParaNs(_ t: UInt64) -> UInt64 {
  var base = mach_timebase_info_data_t()
  mach_timebase_info(&base)
  return t &* UInt64(base.numer) / UInt64(base.denom)
}

func propriedade<T: BitwiseCopyable>(_ objeto: AudioObjectID, _ seletor: AudioObjectPropertySelector, _ padrao: T, escopo: AudioObjectPropertyScope = kAudioObjectPropertyScopeGlobal) -> T {
  var endereco = AudioObjectPropertyAddress(mSelector: seletor, mScope: escopo, mElement: kAudioObjectPropertyElementMain)
  var valor = padrao
  var tamanho = UInt32(MemoryLayout<T>.size)
  return AudioObjectGetPropertyData(objeto, &endereco, 0, nil, &tamanho, &valor) == noErr ? valor : padrao
}

func lista(_ objeto: AudioObjectID, _ seletor: AudioObjectPropertySelector) -> [AudioObjectID] {
  var endereco = AudioObjectPropertyAddress(
    mSelector: seletor, mScope: kAudioObjectPropertyScopeGlobal, mElement: kAudioObjectPropertyElementMain)
  var tamanho: UInt32 = 0
  guard AudioObjectGetPropertyDataSize(objeto, &endereco, 0, nil, &tamanho) == noErr, tamanho > 0 else { return [] }
  var ids = [AudioObjectID](repeating: 0, count: Int(tamanho) / MemoryLayout<AudioObjectID>.size)
  guard AudioObjectGetPropertyData(objeto, &endereco, 0, nil, &tamanho, &ids) == noErr else { return [] }
  return ids
}

/// O objeto de processo do CoreAudio deste ajudante, para a tap não ouvir a si mesma.
func processoDesteApp() -> AudioObjectID? {
  var endereco = AudioObjectPropertyAddress(
    mSelector: kAudioHardwarePropertyTranslatePIDToProcessObject, mScope: kAudioObjectPropertyScopeGlobal,
    mElement: kAudioObjectPropertyElementMain)
  var pid = getpid()
  var obj = AudioObjectID(kAudioObjectUnknown)
  var tamanho = UInt32(MemoryLayout<AudioObjectID>.size)
  let st = AudioObjectGetPropertyData(
    AudioObjectID(kAudioObjectSystemObject), &endereco, UInt32(MemoryLayout<pid_t>.size), &pid, &tamanho, &obj)
  return st == noErr && obj != kAudioObjectUnknown ? obj : nil
}

/// Algum app está tocando som agora (a tap só fica quieta de verdade quando nada toca).
@available(macOS 14.2, *)
func algumAppTocando() -> Bool {
  lista(AudioObjectID(kAudioObjectSystemObject), kAudioHardwarePropertyProcessObjectList).contains { p in
    propriedade(p, kAudioProcessPropertyIsRunningOutput, UInt32(0)) != 0
  }
}

/// A saída padrão é um fone (Bluetooth ou USB com nome de fone, ou o plugue do Mac com fone).
func saidaEhFone() -> Bool {
  let saida: AudioObjectID = propriedade(
    AudioObjectID(kAudioObjectSystemObject), kAudioHardwarePropertyDefaultOutputDevice, AudioObjectID(kAudioObjectUnknown))
  guard saida != kAudioObjectUnknown else { return false }
  let transporte: UInt32 = propriedade(saida, kAudioDevicePropertyTransportType, UInt32(0))
  var nomeLido: Unmanaged<CFString>?
  var endereco = AudioObjectPropertyAddress(
    mSelector: kAudioObjectPropertyName, mScope: kAudioObjectPropertyScopeGlobal, mElement: kAudioObjectPropertyElementMain)
  var tamanho = UInt32(MemoryLayout<Unmanaged<CFString>?>.size)
  _ = AudioObjectGetPropertyData(saida, &endereco, 0, nil, &tamanho, &nomeLido)
  let nome = nomeLido?.takeRetainedValue() ?? ("" as CFString)
  // 'hdpn': fone no plugue do próprio Mac
  let fonte: UInt32 = propriedade(saida, kAudioDevicePropertyDataSource, UInt32(0), escopo: kAudioDevicePropertyScopeOutput)
  return Saida.ehFone(
    nome: nome as String,
    bluetooth: transporte == kAudioDeviceTransportTypeBluetooth || transporte == kAudioDeviceTransportTypeBluetoothLE,
    usb: transporte == kAudioDeviceTransportTypeUSB,
    embutidaComFone: transporte == kAudioDeviceTransportTypeBuiltIn && fonte == 0x6864_706E)
}
