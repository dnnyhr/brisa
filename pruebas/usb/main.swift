// Muestra en vivo cuándo aparece y desaparece la calculadora, con el mismo código de la app:
//   swiftc mac/Calculadora.swift pruebas/usb/main.swift -o salida/usb && salida/usb
import Foundation

setvbuf(stdout, nil, _IOLBF, 0)
func di() { print(ISO8601DateFormatter().string(from: Date()), Vigia.conectada() ?? "sin calculadora") }
di()
let vigia = Vigia(cambio: di)
RunLoop.main.run()
