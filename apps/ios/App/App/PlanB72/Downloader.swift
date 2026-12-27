import Foundation

/// Haalt grote bestanden op met een achtergrondsessie van iOS: het systeem downloadt rechtstreeks naar schijf, wacht
/// zelf op een verbinding en gaat door als het scherm uit is of de app is afgesloten door iOS. Na een pauze of een
/// geforceerde afsluiting gaat een download verder met de hervatgegevens van het systeem (Range en ETag).
/// Een bestand komt pas in `Opslag.data` als grootte en controlesom kloppen.
final class Downloader: NSObject, URLSessionDownloadDelegate {
    struct Bestand: Codable, Equatable {
        let pad: String
        let bytes: Int64
        let sha256: String?
    }
    struct Stand: Codable {
        var bestand: Bestand
        var binnen: Int64
    }
    enum Soort: String { case voortgang, klaar, gestopt, fout }
    struct Gebeurtenis {
        let pad: String
        let soort: Soort
        var binnen: Int64 = 0
        var code: String?
        var detail: String?
    }

    static let ik = Downloader()
    static let naam = "org.planb72.app.downloads"

    /// Naar de plug-in, en zo naar de pagina die nu open is.
    var melding: ((Gebeurtenis) -> Void)?
    /// Van de AppDelegate, als iOS de app op de achtergrond wekt.
    var achtergrondKlaar: (() -> Void)?

    // Alles hieronder alleen op `rij`; het nakijken van grote bestanden op een eigen rij.
    private let rij = DispatchQueue(label: "org.planb72.downloads")
    private let kijkrij = DispatchQueue(label: "org.planb72.nakijken", qos: .utility)
    private var sessie: URLSession!
    private var taken: [String: URLSessionDownloadTask] = [:]
    private var binnen: [String: Int64] = [:]
    private var gemeld: [String: Date] = [:]
    private var nakijken = Set<String>()
    /// Wordt gestopt; het systeem geeft de hervatgegevens pas even later. Wat er daarna moet gebeuren:
    private enum Daarna { case niets, opnieuw(Bestand), weg }
    private var stoppend: [String: Daarna] = [:]
    /// Tot het systeem gezegd heeft wat er nog loopt, wachten opdrachten.
    private var wachtend: [() -> Void]? = []
    /// Taken die in die tijd al afgehandeld zijn.
    private var vroeg = Set<Int>()

    override private init() {
        super.init()
        let c = URLSessionConfiguration.background(withIdentifier: Self.naam)
        c.sessionSendsLaunchEvents = true
        c.isDiscretionary = false
        c.httpMaximumConnectionsPerHost = 2
        c.urlCache = nil
        c.httpCookieStorage = nil
        let wachtrij = OperationQueue()
        wachtrij.maxConcurrentOperationCount = 1
        wachtrij.underlyingQueue = rij
        sessie = URLSession(configuration: c, delegate: self, delegateQueue: wachtrij)
    }

    /// Bij elke start van de app: oppikken wat het systeem nog aan het ophalen was.
    func begin() {
        sessie.getAllTasks { alle in
            self.rij.async {
                // Ook wat intussen klaar is: het systeem downloadt verder als de app weg is, en meldt dat pas hierna.
                for case let t as URLSessionDownloadTask in alle where t.state != .canceling && !self.vroeg.contains(t.taskIdentifier) {
                    if let b = Self.bestand(t) { self.taken[b.pad] = t }
                }
                self.vroeg = []
                // Afgesloten tijdens het nakijken: opnieuw nakijken.
                for u in (try? FileManager.default.contentsOfDirectory(at: Opslag.bezig, includingPropertiesForKeys: nil)) ?? [] where u.pathExtension == "json" {
                    if let s = Self.leesStand(u), Opslag.grootte(Self.plek(s.bestand.pad, "nakijken")) != nil { self.kijkNa(s.bestand) }
                }
                let klaar = self.wachtend ?? []
                self.wachtend = nil
                klaar.forEach { $0() }
            }
        }
    }

    private func doe(_ f: @escaping () -> Void) {
        rij.async { if self.wachtend != nil { self.wachtend!.append(f) } else { f() } }
    }

    // MARK: - Opdrachten

    func haal(_ bestanden: [Bestand]) {
        doe { bestanden.forEach(self.start) }
    }

    func pauzeer(_ paden: [String]?) {
        doe { for pad in paden ?? Array(self.taken.keys) { self.stop(pad) } }
    }

    func lopend(_ klaar: @escaping ([String]) -> Void) {
        doe { klaar(Array(Set(self.taken.keys).union(self.nakijken))) }
    }

    func lijst(_ klaar: @escaping ([String: (bytes: Int64, binnen: Int64)]) -> Void) {
        doe {
            var uit = Opslag.volledig().mapValues { (bytes: $0, binnen: $0) }
            for u in (try? FileManager.default.contentsOfDirectory(at: Opslag.bezig, includingPropertiesForKeys: nil)) ?? [] where u.pathExtension == "json" {
                guard let s = Self.leesStand(u), uit[s.bestand.pad] == nil else { continue }
                // Nooit gelijk aan de grootte: pas na het nakijken is een bestand volledig.
                uit[s.bestand.pad] = (s.bestand.bytes, min(self.binnen[s.bestand.pad] ?? s.binnen, s.bestand.bytes - 1))
            }
            klaar(uit)
        }
    }

    func weg(_ pad: String, _ klaar: @escaping (Error?) -> Void) {
        doe {
            self.taken.removeValue(forKey: pad)?.cancel()
            if self.stoppend[pad] != nil { self.stoppend[pad] = .weg }
            self.wisBezig(pad)
            let u = Opslag.bestand(pad)
            do {
                if FileManager.default.fileExists(atPath: u.path) { try FileManager.default.removeItem(at: u) }
                klaar(nil)
            } catch { klaar(error) }
        }
    }

    // MARK: - Eén bestand

    private func start(_ b: Bestand) {
        guard Opslag.geldig(b.pad), b.bytes > 0 else { return meld(b.pad, .fout, code: "opslag", detail: "ongeldig pad") }
        if Opslag.grootte(Opslag.bestand(b.pad)) == b.bytes { return meld(b.pad, .klaar, binnen: b.bytes) }
        if stoppend[b.pad] != nil { stoppend[b.pad] = .opnieuw(b); return }
        if taken[b.pad] != nil || nakijken.contains(b.pad) { return meld(b.pad, .voortgang, binnen: binnen[b.pad] ?? 0) }

        let hervat = Self.plek(b.pad, "hervat")
        let oud = Self.leesStand(Self.plek(b.pad, "json"))
        let taak: URLSessionDownloadTask
        if let oud, oud.bestand == b, let d = try? Data(contentsOf: hervat) {
            taak = sessie.downloadTask(withResumeData: d)
            binnen[b.pad] = oud.binnen
        } else {
            var r = URLRequest(url: Instellingen.web.appendingPathComponent("data").appendingPathComponent(b.pad))
            // Niets onderweg inpakken: dan kloppen grootte en bereiken.
            r.setValue("identity", forHTTPHeaderField: "Accept-Encoding")
            taak = sessie.downloadTask(with: r)
            taak.countOfBytesClientExpectsToReceive = b.bytes
            binnen[b.pad] = 0
        }
        try? FileManager.default.removeItem(at: hervat)
        taak.taskDescription = (try? JSONEncoder().encode(b)).flatMap { String(data: $0, encoding: .utf8) }
        schrijfStand(b)
        taken[b.pad] = taak
        taak.resume()
        meld(b.pad, .voortgang, binnen: binnen[b.pad] ?? 0)
    }

    private func stop(_ pad: String) {
        guard let t = taken.removeValue(forKey: pad), let b = Self.bestand(t) else { return }
        stoppend[pad] = .niets
        t.cancel { d in
            self.rij.async {
                let daarna = self.stoppend.removeValue(forKey: pad) ?? .niets
                if case .weg = daarna { return self.wisBezig(pad) }
                self.bewaarHervat(b, d)
                self.meld(pad, .gestopt, binnen: self.binnen[pad] ?? 0)
                if case .opnieuw(let b) = daarna { self.start(b) }
            }
        }
    }

    private func bewaarHervat(_ b: Bestand, _ d: Data?) {
        if let d { try? d.write(to: Self.plek(b.pad, "hervat"), options: .atomic) } else { binnen[b.pad] = 0 }
        schrijfStand(b)
    }

    private func kijkNa(_ b: Bestand) {
        guard nakijken.insert(b.pad).inserted else { return }
        kijkrij.async {
            let deel = Self.plek(b.pad, "nakijken"), doel = Opslag.bestand(b.pad)
            var fout: (String, String)?
            do {
                if Opslag.grootte(deel) != b.bytes {
                    fout = ("som", "\(b.pad): \(Opslag.grootte(deel) ?? 0) in plaats van \(b.bytes) bytes")
                } else if let som = b.sha256, try Opslag.sha256(deel) != som {
                    fout = ("som", b.pad)
                } else {
                    let fm = FileManager.default
                    try fm.createDirectory(at: doel.deletingLastPathComponent(), withIntermediateDirectories: true)
                    if fm.fileExists(atPath: doel.path) { _ = try fm.replaceItemAt(doel, withItemAt: deel) } else { try fm.moveItem(at: deel, to: doel) }
                }
            } catch { fout = (Self.code(error), error.localizedDescription) }
            self.rij.async {
                // Intussen verwijderd (weg): dan ook geen bestand achterlaten.
                let gewenst = self.nakijken.remove(b.pad) != nil
                self.wisBezig(b.pad)
                if !gewenst { try? FileManager.default.removeItem(at: doel); return }
                if let fout { self.meld(b.pad, .fout, code: fout.0, detail: fout.1) } else { self.meld(b.pad, .klaar, binnen: b.bytes) }
            }
        }
    }

    // MARK: - Van het systeem

    func urlSession(_ s: URLSession, downloadTask t: URLSessionDownloadTask, didWriteData _: Int64, totalBytesWritten n: Int64, totalBytesExpectedToWrite _: Int64) {
        guard let b = Self.bestand(t), taken[b.pad]?.taskIdentifier == t.taskIdentifier else { return }
        binnen[b.pad] = n
        guard Date().timeIntervalSince(gemeld[b.pad] ?? .distantPast) > 0.3 else { return }
        gemeld[b.pad] = Date()
        schrijfStand(b)
        meld(b.pad, .voortgang, binnen: n)
    }

    func urlSession(_ s: URLSession, downloadTask t: URLSessionDownloadTask, didFinishDownloadingTo plek: URL) {
        guard let b = Self.bestand(t) else { return }
        // Intussen verwijderd (weg): dan hoeft het bestand niet meer.
        guard Self.leesStand(Self.plek(b.pad, "json"))?.bestand == b else { return }
        let status = (t.response as? HTTPURLResponse)?.statusCode ?? 0
        if wachtend != nil { vroeg.insert(t.taskIdentifier) }
        if let ander = taken.removeValue(forKey: b.pad), ander.taskIdentifier != t.taskIdentifier { ander.cancel() }
        guard status == 200 || status == 206 else {
            wisBezig(b.pad)
            return meld(b.pad, .fout, code: status == 404 ? "weg" : "server", detail: "\(b.pad): \(status)")
        }
        // Het tijdelijke bestand verdwijnt zodra deze functie klaar is.
        let deel = Self.plek(b.pad, "nakijken")
        do {
            try? FileManager.default.removeItem(at: deel)
            try FileManager.default.moveItem(at: plek, to: deel)
            schrijfStand(b)
            meld(b.pad, .voortgang, binnen: b.bytes)
            kijkNa(b)
        } catch {
            wisBezig(b.pad)
            meld(b.pad, .fout, code: Self.code(error), detail: error.localizedDescription)
        }
    }

    func urlSession(_ s: URLSession, task t: URLSessionTask, didCompleteWithError fout: Error?) {
        guard let fout = fout as NSError?, let b = Self.bestand(t) else { return }
        // Zelf gestopt: dat handelt stop() af. Bij het opstarten kent `taken` de taak nog niet.
        if wachtend != nil { vroeg.insert(t.taskIdentifier) }
        if wachtend == nil, taken[b.pad]?.taskIdentifier != t.taskIdentifier { return }
        taken.removeValue(forKey: b.pad)
        bewaarHervat(b, fout.userInfo[NSURLSessionDownloadTaskResumeData] as? Data)
        // De app werd weggeveegd: verdergaan nu ze weer open is.
        if fout.userInfo[NSURLErrorBackgroundTaskCancelledReasonKey] != nil { return doe { self.start(b) } }
        meld(b.pad, .fout, code: Self.code(fout), detail: fout.localizedDescription)
    }

    func urlSessionDidFinishEvents(forBackgroundURLSession _: URLSession) {
        // Eerst nakijken wat binnen is, dan mag iOS de app weer stilleggen.
        kijkrij.async {
            self.rij.async {
                let klaar = self.achtergrondKlaar
                self.achtergrondKlaar = nil
                if let klaar { DispatchQueue.main.async(execute: klaar) }
            }
        }
    }

    // MARK: - Hulp

    private func meld(_ pad: String, _ soort: Soort, binnen: Int64 = 0, code: String? = nil, detail: String? = nil) {
        melding?(Gebeurtenis(pad: pad, soort: soort, binnen: binnen, code: code, detail: detail))
    }

    private static func code(_ e: Error) -> String {
        let n = e as NSError
        let onder = n.userInfo[NSUnderlyingErrorKey] as? NSError
        if [n, onder].contains(where: { ($0?.domain == NSCocoaErrorDomain && $0?.code == NSFileWriteOutOfSpaceError) || ($0?.domain == NSPOSIXErrorDomain && $0?.code == Int(ENOSPC)) }) { return "vol" }
        return n.domain == NSURLErrorDomain ? "verbinding" : "opslag"
    }

    private static func bestand(_ t: URLSessionTask) -> Bestand? {
        t.taskDescription?.data(using: .utf8).flatMap { try? JSONDecoder().decode(Bestand.self, from: $0) }
    }

    private static func plek(_ pad: String, _ soort: String) -> URL {
        Opslag.bezig.appendingPathComponent(pad.replacingOccurrences(of: "/", with: "~") + "." + soort)
    }

    private static func leesStand(_ u: URL) -> Stand? {
        (try? Data(contentsOf: u)).flatMap { try? JSONDecoder().decode(Stand.self, from: $0) }
    }

    private func schrijfStand(_ b: Bestand) {
        try? JSONEncoder().encode(Stand(bestand: b, binnen: binnen[b.pad] ?? 0)).write(to: Self.plek(b.pad, "json"), options: .atomic)
    }

    private func wisBezig(_ pad: String) {
        binnen[pad] = nil
        gemeld[pad] = nil
        nakijken.remove(pad)
        for s in ["json", "hervat", "nakijken"] { try? FileManager.default.removeItem(at: Self.plek(pad, s)) }
    }
}
