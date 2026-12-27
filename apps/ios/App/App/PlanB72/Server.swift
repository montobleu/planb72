import Foundation
import WebKit

/// Bedient elke aanvraag van de WebView (capacitor://localhost), in plaats van de server van Capacitor.
///
/// - /data/…: eerst de opslag van de app, dan de inhoud die bij de app zit, dan de website als er verbinding is;
/// - al de rest: alleen de inhoud die bij de app zit. Een map geeft zijn index.html.
///
/// Van grote bestanden leest de webapp stukken met ?van=<eerste byte>&tot=<na de laatste byte>.
final class Server: NSObject, WKURLSchemeHandler {
    private final class Taak {
        let taak: WKURLSchemeTask
        var gestopt = false
        var net: URLSessionDataTask?
        init(_ t: WKURLSchemeTask) { taak = t }
    }

    private struct Fout: Error { let status: Int }

    private let rij = DispatchQueue(label: "org.planb72.server", qos: .userInitiated, attributes: .concurrent)
    // Alleen op de hoofdthread, waar WebKit start en stop aanroept.
    private var lopend: [ObjectIdentifier: Taak] = [:]

    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        let t = Taak(urlSchemeTask)
        lopend[ObjectIdentifier(urlSchemeTask)] = t
        rij.async { self.verwerk(t) }
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {
        guard let t = lopend.removeValue(forKey: ObjectIdentifier(urlSchemeTask)) else { return }
        t.gestopt = true
        t.net?.cancel()
    }

    /// Na een stop mag WebKit niets meer krijgen. Synchroon: zo leest de schijf niet sneller dan de pagina verwerkt.
    @discardableResult
    private func geef(_ t: Taak, _ f: (WKURLSchemeTask) -> Void) -> Bool {
        DispatchQueue.main.sync {
            if t.gestopt { return false }
            f(t.taak)
            return true
        }
    }

    private func klaar(_ t: Taak) {
        geef(t) { $0.didFinish(); self.lopend.removeValue(forKey: ObjectIdentifier($0)) }
    }

    private func verwerk(_ t: Taak) {
        guard let url = t.taak.request.url else { return }
        do {
            guard t.taak.request.httpMethod ?? "GET" == "GET" else { throw Fout(status: 405) }
            let delen = url.path.split(separator: "/", omittingEmptySubsequences: true).map(String.init)
            if delen.contains("..") || delen.contains(".") { throw Fout(status: 404) }
            if delen.first == "data" { return try data(t, url, delen.dropFirst().joined(separator: "/")) }
            var pad = delen.joined(separator: "/")
            if url.path.hasSuffix("/") || pad.isEmpty { pad += "/index.html" } else if !(delen.last ?? "").contains(".") { pad += "/index.html" }
            let u = Instellingen.inhoud.appendingPathComponent(pad)
            guard let n = Opslag.grootte(u) else { throw Fout(status: 404) }
            try stuur(t, url, u, 0, n)
        } catch {
            let status = (error as? Fout)?.status ?? 500
            geef(t) { $0.didReceive(Self.antwoord(url, status, 0)) }
            klaar(t)
        }
    }

    private func data(_ t: Taak, _ url: URL, _ pad: String) throws {
        guard Opslag.geldig(pad) else { throw Fout(status: 404) }
        let vragen = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
        let van = vragen.first { $0.name == "van" }?.value.flatMap(Int64.init)
        let tot = vragen.first { $0.name == "tot" }?.value.flatMap(Int64.init)
        var plekken = [Opslag.bestand(pad), Instellingen.inhoud.appendingPathComponent("data").appendingPathComponent(pad)]
        if Lijsten.namen.contains(pad) { plekken.insert(Opslag.lijsten.appendingPathComponent(pad), at: 0) }
        for u in plekken {
            guard let n = Opslag.grootte(u) else { continue }
            let begin = van ?? 0, eind = min(tot ?? n, n)
            guard begin >= 0, begin <= eind else { throw Fout(status: 416) }
            return try stuur(t, url, u, begin, eind)
        }
        online(t, url, pad, van, tot)
    }

    private func stuur(_ t: Taak, _ url: URL, _ u: URL, _ begin: Int64, _ eind: Int64) throws {
        let h = try FileHandle(forReadingFrom: u)
        defer { try? h.close() }
        if begin > 0 { try h.seek(toOffset: UInt64(begin)) }
        guard geef(t, { $0.didReceive(Self.antwoord(url, 200, eind - begin, type: u.pathExtension)) }) else { return }
        var rest = eind - begin
        while rest > 0 {
            let door = try autoreleasepool { () -> Bool in
                guard let stuk = try h.read(upToCount: Int(min(rest, 1 << 20))), !stuk.isEmpty else { throw Fout(status: 500) }
                rest -= Int64(stuk.count)
                return geef(t) { $0.didReceive(stuk) }
            }
            if !door { return }
        }
        klaar(t)
    }

    /// Nog niet op het toestel: met verbinding van de website. Een bereik past in het geheugen; de lagen ook.
    private func online(_ t: Taak, _ url: URL, _ pad: String, _ van: Int64?, _ tot: Int64?) {
        var r = URLRequest(url: Instellingen.web.appendingPathComponent("data").appendingPathComponent(pad))
        if let van, let tot { r.setValue("bytes=\(van)-\(tot - 1)", forHTTPHeaderField: "Range") }
        let net = Net.ik.sessie.dataTask(with: r) { d, a, _ in
            self.rij.async {
                let status = (a as? HTTPURLResponse)?.statusCode ?? 504
                let goed = van == nil ? status == 200 : status == 206
                self.geef(t) {
                    $0.didReceive(Self.antwoord(url, goed ? 200 : status == 200 ? 502 : status, goed ? Int64(d?.count ?? 0) : 0, type: (pad as NSString).pathExtension))
                    if goed, let d { $0.didReceive(d) }
                }
                self.klaar(t)
            }
        }
        if geef(t, { _ in t.net = net }) { net.resume() }
    }

    private static let types = [
        "html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8", "mjs": "text/javascript; charset=utf-8",
        "css": "text/css; charset=utf-8", "json": "application/json", "geojson": "application/geo+json", "svg": "image/svg+xml",
        "png": "image/png", "jpg": "image/jpeg", "woff2": "font/woff2", "woff": "font/woff", "wasm": "application/wasm", "txt": "text/plain; charset=utf-8"
    ]

    private static func antwoord(_ url: URL, _ status: Int, _ lengte: Int64, type: String = "") -> HTTPURLResponse {
        var koppen = [
            "Content-Type": types[type] ?? "application/octet-stream", "Content-Length": String(lengte),
            "Cache-Control": url.path.hasPrefix("/data/") ? "no-store" : "no-cache", "X-Content-Type-Options": "nosniff"
        ]
        if type == "html" {
            koppen["Content-Security-Policy"] = Instellingen.beleid
            koppen["Referrer-Policy"] = "no-referrer"
        }
        return HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: koppen)!
    }
}
