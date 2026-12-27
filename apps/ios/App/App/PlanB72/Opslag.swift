import CryptoKit
import Foundation

/// De opslag van de app: Application Support/planb72, buiten de reservekopie in iCloud (alles is opnieuw te downloaden).
///
/// - `data/`: volledige, nagekeken bestanden, met dezelfde paden als onder /data/ op de website;
/// - `bezig/`: per onafgewerkte download de stand, de gegevens om te hervatten en het bestand dat nagekeken wordt;
/// - `lijsten/`: de nieuwste catalogus, kaarten.json en routes.json (de versie in de app zelf is de terugval).
enum Opslag {
    static let wortel: URL = {
        let fm = FileManager.default
        var u = fm.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("planb72", isDirectory: true)
        for map in ["data", "bezig", "lijsten"] {
            try? fm.createDirectory(at: u.appendingPathComponent(map, isDirectory: true), withIntermediateDirectories: true)
        }
        var waarden = URLResourceValues()
        waarden.isExcludedFromBackup = true
        try? u.setResourceValues(waarden)
        return u
    }()
    static let data = wortel.appendingPathComponent("data", isDirectory: true)
    static let bezig = wortel.appendingPathComponent("bezig", isDirectory: true)
    static let lijsten = wortel.appendingPathComponent("lijsten", isDirectory: true)

    /// Alleen gewone namen, hoogstens vier mappen diep; elk deel begint met een letter of cijfer, dus nooit '..'.
    static func geldig(_ pad: String) -> Bool {
        pad.range(of: "^[A-Za-z0-9][A-Za-z0-9._-]*(/[A-Za-z0-9][A-Za-z0-9._-]*){0,3}$", options: .regularExpression) != nil
    }

    static func bestand(_ pad: String) -> URL { data.appendingPathComponent(pad) }

    static func grootte(_ u: URL) -> Int64? {
        guard let a = try? FileManager.default.attributesOfItem(atPath: u.path), a[.type] as? FileAttributeType == .typeRegular else { return nil }
        return (a[.size] as? NSNumber)?.int64Value
    }

    /// Volledige bestanden met hun grootte.
    static func volledig() -> [String: Int64] {
        var uit: [String: Int64] = [:]
        // Zonder symbolische koppelingen, anders kloppen de voorvoegsels niet (/var en /private/var).
        let basis = data.resolvingSymlinksInPath().path + "/"
        guard let e = FileManager.default.enumerator(at: data, includingPropertiesForKeys: [.isRegularFileKey, .fileSizeKey]) else { return uit }
        for case let u as URL in e {
            guard let w = try? u.resourceValues(forKeys: [.isRegularFileKey, .fileSizeKey]), w.isRegularFile == true else { continue }
            let pad = u.resolvingSymlinksInPath().path
            if pad.hasPrefix(basis) { uit[String(pad.dropFirst(basis.count))] = Int64(w.fileSize ?? 0) }
        }
        return uit
    }

    /// Controlesom in stukken van 4 MB: ook een bestand van gigabytes past zo in het geheugen.
    static func sha256(_ u: URL) throws -> String {
        let h = try FileHandle(forReadingFrom: u)
        defer { try? h.close() }
        var som = SHA256()
        while try autoreleasepool(invoking: {
            guard let stuk = try h.read(upToCount: 4 << 20), !stuk.isEmpty else { return false }
            som.update(data: stuk)
            return true
        }) {}
        return som.finalize().map { String(format: "%02x", $0) }.joined()
    }

    static func vrij() -> Int64 {
        (try? wortel.resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey]))?.volumeAvailableCapacityForImportantUsage ?? 0
    }
}

/// Wat scripts/www.mjs voor de native kant klaarzet.
enum Instellingen {
    static let inhoud = Bundle.main.resourceURL!.appendingPathComponent("public", isDirectory: true)

    private static let schil: [String: String] = {
        guard let d = try? Data(contentsOf: inhoud.appendingPathComponent("_app/schil.json")),
              let j = try? JSONSerialization.jsonObject(with: d) as? [String: String] else { return [:] }
        return j
    }()

    static let beleid = schil["csp"] ?? "default-src 'self'"

    /// Waar de downloads vandaan komen. In een testversie te vervangen met PB72_WEB.
    static let web: URL = {
        #if DEBUG
        if let w = ProcessInfo.processInfo.environment["PB72_WEB"], let u = URL(string: w) { return u }
        #endif
        return URL(string: schil["web"] ?? "https://planb72.org")!
    }()
}
