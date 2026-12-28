// Reconoce la calculadora por USB leyendo el registro de dispositivos de macOS. No abre la conexión ni le manda nada.
import Foundation
import IOKit

let puertoUSB = mach_port_t(MACH_PORT_NULL)  // el puerto principal de IOKit; su nombre cambió entre macOS 11 y 12

/// Avisa cuando se conecta o desconecta una calculadora de Texas Instruments. Solo lee el registro de dispositivos de macOS.
final class Vigia {
    private let puerto = IONotificationPortCreate(puertoUSB)
    private var avisos: [io_iterator_t] = []
    private let cambio: () -> Void
    static let marca = 0x0451  // Texas Instruments
    static let productos = 0xE000...0xEFFF  // sus calculadoras; los demás números son hubs y otros chips

    init(cambio: @escaping () -> Void) {
        self.cambio = cambio
        guard let puerto = puerto else { return }
        IONotificationPortSetDispatchQueue(puerto, .main)
        for aviso in [kIOFirstMatchNotification, kIOTerminatedNotification] {
            var lista: io_iterator_t = 0
            let yo = Unmanaged.passUnretained(self).toOpaque()
            let r = IOServiceAddMatchingNotification(puerto, aviso, Vigia.filtro(), { yo, lista in
                Vigia.vaciar(lista)
                let vigia = Unmanaged<Vigia>.fromOpaque(yo!).takeUnretainedValue()
                // el registro tarda un instante en ponerse al día
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { vigia.cambio() }
            }, yo, &lista)
            if r == KERN_SUCCESS { Vigia.vaciar(lista); avisos.append(lista) }  // hay que vaciarla para que avise la próxima vez
        }
    }
    private static func filtro() -> CFDictionary {
        let f = IOServiceMatching("IOUSBHostDevice") as NSMutableDictionary
        f["idVendor"] = marca; f["idProduct"] = "*"
        return f
    }
    private static func vaciar(_ lista: io_iterator_t) { while case let s = IOIteratorNext(lista), s != 0 { IOObjectRelease(s) } }

    /// Nombre de la calculadora conectada, o nil
    static func conectada() -> String? {
        var lista: io_iterator_t = 0
        guard IOServiceGetMatchingServices(puertoUSB, filtro(), &lista) == KERN_SUCCESS else { return nil }
        defer { IOObjectRelease(lista) }
        var nombre: String?
        while case let s = IOIteratorNext(lista), s != 0 {
            defer { IOObjectRelease(s) }
            func dato(_ k: String) -> Any? { IORegistryEntryCreateCFProperty(s, k as CFString, kCFAllocatorDefault, 0)?.takeRetainedValue() }
            guard nombre == nil, let p = dato("idProduct") as? Int, productos.contains(p) else { continue }
            nombre = (dato("USB Product Name") as? String) ?? "Calculadora TI"
        }
        return nombre
    }
}
