// Lleva y trae bytes por USB. No sabe qué significan: el protocolo está en web/editor/usb.js.
import Foundation
import IOKit
import IOUSBHost

struct FallaUSB: LocalizedError { let texto: String; var errorDescription: String? { texto } }

/// Una conexión con la calculadora. Se usa desde una sola cola, fuera de la principal: leer y escribir esperan.
final class EnlaceUSB {
    private var interfaz: IOUSBHostInterface?, entrada: IOUSBHostPipe?, salida: IOUSBHostPipe?

    func abrir(reiniciar: Bool) throws {
        cerrar()
        if reiniciar {  // reinicia solo la conexión, no la memoria: limpia una sesión que quedó a medias
            let s = try aparato(); defer { IOObjectRelease(s) }
            let d = try IOUSBHostDevice(__ioService: s, options: [], queue: nil, interestHandler: nil)
            defer { d.destroy() }
            try d.reset()
            Thread.sleep(forTimeInterval: 1.5)
        }
        var s = interfazDe(try aparato())
        if s == 0 {  // macOS no la configuró
            let a = try aparato(); defer { IOObjectRelease(a) }
            let d = try IOUSBHostDevice(__ioService: a, options: [], queue: nil, interestHandler: nil)
            defer { d.destroy() }
            try d.__configure(withValue: 1, matchInterfaces: true)
            for _ in 0..<20 where s == 0 { Thread.sleep(forTimeInterval: 0.1); s = interfazDe(try aparato()) }
        }
        guard s != 0 else { throw FallaUSB(texto: "macOS no pudo abrir la calculadora.") }
        defer { IOObjectRelease(s) }
        do {
            let i = try IOUSBHostInterface(__ioService: s, options: [], queue: nil, interestHandler: nil)
            interfaz = i; entrada = try i.copyPipe(withAddress: 0x81); salida = try i.copyPipe(withAddress: 0x02)
        } catch { cerrar(); throw FallaUSB(texto: "Otro programa está usando la calculadora. Ciérralo y vuelve a intentar.") }
    }
    func escribir(_ datos: Data) throws {
        guard let salida = salida else { throw FallaUSB(texto: "La calculadora se desconectó.") }
        var n = 0; try mover { try salida.__sendIORequest(with: NSMutableData(data: datos), bytesTransferred: &n, completionTimeout: 5) }
        if n != datos.count { throw FallaUSB(texto: "La calculadora se desconectó.") }
    }
    func leer(espera: Double) throws -> Data {
        guard let entrada = entrada, let b = NSMutableData(length: 512) else { throw FallaUSB(texto: "La calculadora se desconectó.") }
        var n = 0; try mover { try entrada.__sendIORequest(with: b, bytesTransferred: &n, completionTimeout: espera) }
        return Data((b as Data).prefix(n))
    }
    func cerrar() { entrada = nil; salida = nil; interfaz?.destroy(); interfaz = nil }

    private func mover(_ f: () throws -> Void) throws {
        do { try f() } catch let e as NSError {
            // 0xE0004051: se acabó el tiempo; 0xE00002D6: lo mismo, dicho por IOKit
            throw FallaUSB(texto: [0xE0004051, 0xE00002D6].contains(UInt32(truncatingIfNeeded: e.code)) ? "tiempo" : "La calculadora se desconectó.")
        }
    }
    private func aparato() throws -> io_service_t {
        guard let s = Vigia.buscar() else { throw FallaUSB(texto: "No encuentro la calculadora.") }
        return s
    }
    /// La primera interfaz del aparato, o 0. Suelta el aparato.
    private func interfazDe(_ aparato: io_service_t) -> io_service_t {
        defer { IOObjectRelease(aparato) }
        var lista: io_iterator_t = 0
        guard IORegistryEntryGetChildIterator(aparato, kIOServicePlane, &lista) == KERN_SUCCESS else { return 0 }
        defer { IOObjectRelease(lista) }
        while case let s = IOIteratorNext(lista), s != 0 { if IOObjectConformsTo(s, "IOUSBHostInterface") != 0 { return s }; IOObjectRelease(s) }
        return 0
    }
}
