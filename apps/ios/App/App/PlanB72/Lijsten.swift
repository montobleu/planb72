import Foundation
import Network

/// De lijsten met downloads. Kaarten worden vaker vernieuwd dan de app zelf; een oude lijst zou naar bestanden wijzen
/// die niet meer bestaan. Ze worden alleen ververst als iemand de downloads opent, en vervangen pas als ze goed zijn.
enum Lijsten {
    static let namen = ["catalogus.json", "kaarten.json", "routes.json"]

    /// Na een update van de app kan de meegeleverde lijst nieuwer zijn dan de bewaarde.
    static func naUpdate() {
        let nu = "\(Bundle.main.infoDictionary?["CFBundleShortVersionString"] ?? "") \(Bundle.main.infoDictionary?["CFBundleVersion"] ?? "")"
        let u = Opslag.lijsten.appendingPathComponent("versie")
        if (try? String(contentsOf: u, encoding: .utf8)) == nu { return }
        for n in namen { try? FileManager.default.removeItem(at: Opslag.lijsten.appendingPathComponent(n)) }
        try? nu.write(to: u, atomically: true, encoding: .utf8)
    }

    static func vernieuw(_ klaar: @escaping () -> Void) {
        guard Net.ik.verbonden else { return klaar() }
        let groep = DispatchGroup()
        for n in namen {
            groep.enter()
            var r = URLRequest(url: Instellingen.web.appendingPathComponent("data").appendingPathComponent(n), timeoutInterval: 6)
            r.cachePolicy = .reloadIgnoringLocalCacheData
            Net.ik.sessie.dataTask(with: r) { d, a, _ in
                defer { groep.leave() }
                guard let d, (a as? HTTPURLResponse)?.statusCode == 200,
                      let j = try? JSONSerialization.jsonObject(with: d) as? [String: Any],
                      j["blokken"] is [Any] || j["pakketten"] is [Any] else { return }
                try? d.write(to: Opslag.lijsten.appendingPathComponent(n), options: .atomic)
            }.resume()
        }
        groep.notify(queue: .main, execute: klaar)
    }
}

/// Is er een netwerk, en is het duur? Zonder cookies en zonder cache.
final class Net {
    static let ik = Net()
    let sessie: URLSession
    private let kijker = NWPathMonitor()

    private init() {
        let c = URLSessionConfiguration.ephemeral
        c.httpCookieStorage = nil
        c.urlCache = nil
        c.timeoutIntervalForRequest = 15
        c.waitsForConnectivity = false
        sessie = URLSession(configuration: c)
        kijker.start(queue: DispatchQueue(label: "org.planb72.net"))
    }

    var verbonden: Bool { kijker.currentPath.status != .unsatisfied }
    var mobiel: Bool { kijker.currentPath.usesInterfaceType(.cellular) }
    var spaarstand: Bool { kijker.currentPath.isConstrained }
}
