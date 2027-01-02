// Brisa para Mac: una ventana que muestra el editor (carpeta web) y guarda los datos en un archivo.
// No usa la red. La calculadora se reconoce en Calculadora.swift y se le habla en Enlace.swift.
import Cocoa
import UniformTypeIdentifiers
import WebKit

#if PRUEBA
let entorno = ProcessInfo.processInfo.environment
var despierta: NSObjectProtocol?
#endif

// MARK: - Archivos

/// Guarda en ~/Library/Application Support/Brisa: datos.json y la copia de como estaba al abrir.
struct Almacen {
    let carpeta: URL
    var datos: URL { carpeta.appendingPathComponent("datos.json") }
    var anterior: URL { carpeta.appendingPathComponent("anterior.json") }

    init() throws {
        #if PRUEBA
        carpeta = URL(fileURLWithPath: entorno["BRISA_CARPETA"]!, isDirectory: true)
        #else
        carpeta = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true).appendingPathComponent("Brisa", isDirectory: true)
        #endif
        try FileManager.default.createDirectory(at: carpeta, withIntermediateDirectories: true)
    }
    func leer(_ url: URL) throws -> String? {
        guard FileManager.default.fileExists(atPath: url.path) else { return nil }
        // Un archivo que no es texto se entrega como dañado, para que el editor use la copia anterior
        return String(data: try Data(contentsOf: url), encoding: .utf8) ?? "\u{FFFD}"
    }
    // .atomic: escribe aparte y cambia de golpe, así un corte de luz no deja el archivo a medias
    func guardar(_ texto: String, en url: URL) throws { try Data(texto.utf8).write(to: url, options: .atomic) }
}

// MARK: - Editor

/// Entrega los archivos de la carpeta web como brisa://app/...
final class Archivos: NSObject, WKURLSchemeHandler {
    private let raiz = Bundle.main.resourceURL!.appendingPathComponent("web", isDirectory: true).standardizedFileURL
    private let tipos = ["html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8", "css": "text/css; charset=utf-8", "json": "application/json", "svg": "image/svg+xml", "png": "image/png", "asm": "text/plain; charset=utf-8", "webmanifest": "application/manifest+json"]

    func webView(_ v: WKWebView, start tarea: WKURLSchemeTask) {
        let url = tarea.request.url!, archivo = raiz.appendingPathComponent(url.path == "/" ? "index.html" : url.path).standardizedFileURL
        guard url.host == "app", archivo.path.hasPrefix(raiz.path + "/"), let datos = try? Data(contentsOf: archivo) else { return tarea.didFailWithError(URLError(.fileDoesNotExist)) }
        let r = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": tipos[archivo.pathExtension] ?? "application/octet-stream", "Content-Length": String(datos.count), "Cache-Control": "no-store"])!
        tarea.didReceive(r); tarea.didReceive(datos); tarea.didFinish()
    }
    func webView(_ v: WKWebView, stop tarea: WKURLSchemeTask) {}
}

final class App: NSObject, NSApplicationDelegate, WKScriptMessageHandlerWithReply, WKNavigationDelegate, WKUIDelegate, NSWindowDelegate {
    private var ventana: NSWindow!, web: WKWebView!, vigia: Vigia!, almacen: Almacen!
    private var ultima: String?, cerrando = false
    private let enlace = EnlaceUSB(), cola = DispatchQueue(label: "usb")  // una cosa a la vez, sin trabar la ventana

    func applicationDidFinishLaunching(_ n: Notification) {
        do { almacen = try Almacen() } catch {
            let a = NSAlert(error: error); a.messageText = "Brisa no pudo crear su carpeta para guardar."; a.runModal(); return NSApp.terminate(nil)
        }
        let c = WKWebViewConfiguration()
        c.setURLSchemeHandler(Archivos(), forURLScheme: "brisa")
        c.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "brisa")
        c.websiteDataStore = .nonPersistent()
        web = WKWebView(frame: .zero, configuration: c)
        web.navigationDelegate = self; web.uiDelegate = self; web.allowsMagnification = false

        ventana = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1320, height: 840), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        ventana.title = "Brisa"; ventana.minSize = NSSize(width: 960, height: 620); ventana.contentView = web; ventana.isReleasedWhenClosed = false; ventana.delegate = self
        ventana.appearance = NSAppearance(named: .aqua)
        ventana.center(); ventana.setFrameAutosaveName("Brisa"); ventana.makeKeyAndOrderFront(nil)
        #if PRUEBA
        // Tapada, macOS frena la página y la prueba se queda sin tiempo: siempre al frente, en cualquier escritorio
        ventana.level = .floating; ventana.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]; ventana.orderFrontRegardless()
        despierta = ProcessInfo.processInfo.beginActivity(options: .userInitiated, reason: "prueba")
        #endif
        web.load(URLRequest(url: URL(string: "brisa://app/")!))
        ventana.makeFirstResponder(web)
        ultima = Vigia.conectada()
        vigia = Vigia { [weak self] in self?.revisarCalculadora() }
        NSApp.activate(ignoringOtherApps: true)
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ s: NSApplication) -> Bool { true }
    // Cerrar la ventana es salir: así la pregunta sale con la ventana todavía a la vista
    func windowShouldClose(_ v: NSWindow) -> Bool { NSApp.terminate(nil); return false }

    // Antes de cerrar espera a que el editor termine de guardar (como mucho 3 segundos)
    func applicationShouldTerminate(_ s: NSApplication) -> NSApplication.TerminateReply {
        guard web != nil, !cerrando else { return .terminateNow }
        cerrando = true
        var listo = false
        let fin = { (bien: Bool) in
            if listo { return }; listo = true
            if !bien {
                let a = NSAlert(); a.messageText = "No se guardaron los últimos cambios."; a.informativeText = "Puedes volver al editor y exportar un respaldo."
                a.addButton(withTitle: "Volver"); a.addButton(withTitle: "Cerrar de todos modos")
                if a.runModal() == .alertFirstButtonReturn { self.cerrando = false; self.ventana.makeKeyAndOrderFront(nil); return s.reply(toApplicationShouldTerminate: false) }
            }
            self.preguntar(s)
        }
        web.callAsyncJavaScript("return globalThis.brisa ? (await brisa.guardarYa()) !== false : true", arguments: [:], in: nil, in: .page) { r in
            if case .success(let v) = r { fin((v as? Bool) ?? true) } else { fin(false) }
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 3) { fin(false) }
        return .terminateLater
    }

    // Lo escrito ya está a salvo en esta Mac; falta saber si también llegó a la calculadora
    private func preguntar(_ s: NSApplication) {
        let seguir = { (salir: Bool) in if !salir { self.cerrando = false; self.ventana.makeKeyAndOrderFront(nil) }; s.reply(toApplicationShouldTerminate: salir) }
        web.callAsyncJavaScript("return globalThis.brisa?.pendiente?.() === true", arguments: [:], in: nil, in: .page) { r in
            guard case .success(let v) = r, v as? Bool == true else { return seguir(true) }
            switch self.respuesta() {
            case .alertFirstButtonReturn:  // si algo falla, el editor dice qué pasó y Brisa sigue abierta
                self.web.callAsyncJavaScript("return (await brisa.mandar()) === true && (await brisa.guardarYa()) !== false", arguments: [:], in: nil, in: .page) { r in
                    if case .success(let v) = r { seguir(v as? Bool == true) } else { seguir(false) }
                }
            case .alertSecondButtonReturn: seguir(false)
            default: seguir(true)
            }
        }
    }
    private func respuesta() -> NSApplication.ModalResponse {
        #if PRUEBA
        print("PREGUNTA al salir"); return entorno["BRISA_SALIR"] == "guardar" ? .alertFirstButtonReturn : entorno["BRISA_SALIR"] == "cancelar" ? .alertSecondButtonReturn : .alertThirdButtonReturn
        #else
        let a = NSAlert(); a.messageText = "Tienes cambios sin guardar en la calculadora."; a.informativeText = "En esta Mac quedan guardados, pero tu calculadora todavía no los tiene. Para pasarlos, conéctala y enciéndela."
        a.addButton(withTitle: "Guardar cambios"); a.addButton(withTitle: "Cancelar"); a.addButton(withTitle: "Salir sin guardar")
        return a.runModal()
        #endif
    }

    private func revisarCalculadora() {
        let ahora = Vigia.conectada(); if ahora == ultima { return }; ultima = ahora
        web.callAsyncJavaScript("dispatchEvent(new CustomEvent('brisa-usb', {detail: nombre ? {nombre} : null}))", arguments: ["nombre": ahora ?? ""], in: nil, in: .page, completionHandler: nil)
    }

    // Lo que el editor puede pedir
    func userContentController(_ u: WKUserContentController, didReceive m: WKScriptMessage, replyHandler responder: @escaping (Any?, String?) -> Void) {
        guard m.frameInfo.isMainFrame, m.frameInfo.securityOrigin.protocol == "brisa", let d = m.body as? [String: Any], let accion = d["accion"] as? String else { return responder(nil, "Pedido no válido.") }
        let texto = d["texto"] as? String
        do {
            switch (accion, texto) {
            case ("leer", _):
                var r: [String: String] = [:]
                r["actual"] = try almacen.leer(almacen.datos); r["anterior"] = try? almacen.leer(almacen.anterior)
                responder(r, nil)
            case ("guardar", let t?): try almacen.guardar(t, en: almacen.datos); responder(true, nil)
            case ("respaldar", let t?): try almacen.guardar(t, en: almacen.anterior); responder(true, nil)
            case ("calculadora", _): responder(Vigia.conectada().map { ["nombre": $0] } ?? NSNull(), nil)
            case ("usb-abrir", _): let r = d["reiniciar"] as? Bool ?? false; usb(responder) { try $0.abrir(reiniciar: r); return true }
            case ("usb-escribir", _):
                guard let b = (d["datos"] as? String).flatMap({ Data(base64Encoded: $0) }), !b.isEmpty else { return responder(nil, "Pedido no válido.") }
                usb(responder) { try $0.escribir(b); return true }
            case ("usb-leer", _): let e = min(max(d["espera"] as? Double ?? 5, 0.1), 60); usb(responder) { try $0.leer(espera: e).base64EncodedString() }
            case ("usb-cerrar", _): usb(responder) { $0.cerrar(); return true }
            case ("exportar", let t?):
                let p = NSSavePanel(); p.nameFieldStringValue = d["nombre"] as? String ?? "Brisa.json"; p.allowedContentTypes = [.json]
                p.beginSheetModal(for: ventana) { r in
                    guard r == .OK, let url = p.url else { return responder(false, nil) }
                    do { try Data(t.utf8).write(to: url, options: .atomic); responder(true, nil) } catch { responder(nil, "No pude guardar el respaldo ahí.") }
                }
            default: responder(nil, "Pedido no válido.")
            }
        } catch { responder(nil, "No pude usar la carpeta de Brisa: \(error.localizedDescription)") }
    }

    private func usb(_ responder: @escaping (Any?, String?) -> Void, _ f: @escaping (EnlaceUSB) throws -> Any) {
        cola.async { [enlace] in
            let r = Result { try f(enlace) }
            DispatchQueue.main.async { switch r { case .success(let v): responder(v, nil); case .failure(let e): responder(nil, e.localizedDescription) } }
        }
    }

    // El editor vive en brisa://app/. Un enlace web se abre en el navegador.
    func webView(_ v: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if a.request.url?.scheme == "brisa" { return decisionHandler(.allow) }
        if a.navigationType == .linkActivated, let u = a.request.url, u.scheme == "https" { NSWorkspace.shared.open(u) }
        decisionHandler(.cancel)
    }
    func webViewWebContentProcessDidTerminate(_ v: WKWebView) { v.load(URLRequest(url: URL(string: "brisa://app/")!)) }
    func webView(_ v: WKWebView, runOpenPanelWith p: WKOpenPanelParameters, initiatedByFrame f: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        let o = NSOpenPanel(); o.allowsMultipleSelection = p.allowsMultipleSelection
        o.beginSheetModal(for: ventana) { r in completionHandler(r == .OK ? o.urls : nil) }
    }

    #if PRUEBA
    // Corre pruebas/interfaz.js dentro de la app y escribe el resultado
    func webView(_ v: WKWebView, didFinish n: WKNavigation!) {
        guard let ruta = entorno["BRISA_GUION"], let guion = try? String(contentsOfFile: ruta) else { return }
        v.callAsyncJavaScript(guion, arguments: [:], in: nil, in: .page) { r in
            switch r { case .success(let x): print(x as? String ?? "sin respuesta"); case .failure(let e): print("FALLA", e) }
            fflush(stdout)
            guard let foto = entorno["BRISA_FOTO"] else { return NSApp.terminate(nil) }
            v.takeSnapshot(with: nil) { i, _ in
                if let i = i, let t = i.tiffRepresentation, let b = NSBitmapImageRep(data: t) { try? b.representation(using: .png, properties: [:])?.write(to: URL(fileURLWithPath: foto)) }
                NSApp.terminate(nil)
            }
        }
    }
    #endif
}

// MARK: - Menú

func menu() -> NSMenu {
    let barra = NSMenu()
    func grupo(_ titulo: String, _ filas: [(String, Selector, String)?]) -> NSMenu {
        let m = NSMenu(title: titulo), i = NSMenuItem()
        for f in filas { if let (t, s, k) = f { m.addItem(withTitle: t, action: s, keyEquivalent: k) } else { m.addItem(.separator()) } }
        i.submenu = m; barra.addItem(i); return m
    }
    _ = grupo("Brisa", [("Acerca de Brisa", #selector(NSApplication.orderFrontStandardAboutPanel(_:)), ""), nil, ("Ocultar Brisa", #selector(NSApplication.hide(_:)), "h"), nil, ("Salir de Brisa", #selector(NSApplication.terminate(_:)), "q")])
    _ = grupo("Edición", [("Deshacer", Selector(("undo:")), "z"), ("Rehacer", Selector(("redo:")), "Z"), nil, ("Cortar", #selector(NSText.cut(_:)), "x"), ("Copiar", #selector(NSText.copy(_:)), "c"), ("Pegar", #selector(NSText.paste(_:)), "v"), ("Seleccionar todo", #selector(NSText.selectAll(_:)), "a")])
    NSApp.windowsMenu = grupo("Ventana", [("Minimizar", #selector(NSWindow.performMiniaturize(_:)), "m"), ("Ampliar", #selector(NSWindow.performZoom(_:)), ""), ("Cerrar", #selector(NSWindow.performClose(_:)), "w")])
    return barra
}

let app = NSApplication.shared, delegado = App()
app.setActivationPolicy(.regular); app.delegate = delegado; app.mainMenu = menu(); app.run()
