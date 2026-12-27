import Capacitor
import CoreLocation
import UIKit

/// De brug naar schil/schil.ts.
@objc(PlanB72Plugin)
final class PlanB72Plugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "PlanB72Plugin"
    let jsName = "PlanB72"
    let pluginMethods: [CAPPluginMethod] = ["lijst", "haal", "pauzeer", "lopend", "weg", "ruimte", "vernieuw", "positie", "moetVragen", "deel", "drukaf", "wakker"]
        .map { CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise) }

    private var plaatsen: [Plaatsbepaling] = []

    override func load() {
        Downloader.ik.melding = { [weak self] g in
            var d: [String: Any] = ["pad": g.pad, "soort": g.soort.rawValue, "binnen": g.binnen]
            if let c = g.code { d["code"] = c }
            if let t = g.detail { d["detail"] = t }
            self?.notifyListeners("download", data: d)
        }
    }

    // MARK: - Opslag en downloads

    @objc func lijst(_ call: CAPPluginCall) {
        Downloader.ik.lijst { l in call.resolve(["bestanden": l.mapValues { ["bytes": $0.bytes, "binnen": $0.binnen] }]) }
    }

    @objc func haal(_ call: CAPPluginCall) {
        let bestanden = (call.getArray("bestanden") ?? []).compactMap { x -> Downloader.Bestand? in
            guard let o = x as? JSObject, let pad = o["pad"] as? String, let bytes = (o["bytes"] as? NSNumber)?.int64Value else { return nil }
            return .init(pad: pad, bytes: bytes, sha256: o["sha256"] as? String)
        }
        Downloader.ik.haal(bestanden)
        call.resolve()
    }

    @objc func pauzeer(_ call: CAPPluginCall) {
        Downloader.ik.pauzeer(call.getArray("paden")?.compactMap { $0 as? String })
        call.resolve()
    }

    @objc func lopend(_ call: CAPPluginCall) {
        Downloader.ik.lopend { call.resolve(["paden": $0]) }
    }

    @objc func weg(_ call: CAPPluginCall) {
        guard let pad = call.getString("pad"), Opslag.geldig(pad) else { return call.reject("ongeldig pad") }
        Downloader.ik.weg(pad) { fout in if let fout { call.reject(fout.localizedDescription) } else { call.resolve() } }
    }

    @objc func ruimte(_ call: CAPPluginCall) {
        call.resolve(["vrij": Opslag.vrij(), "mobiel": Net.ik.mobiel, "spaarstand": Net.ik.spaarstand])
    }

    @objc func vernieuw(_ call: CAPPluginCall) {
        Lijsten.vernieuw { call.resolve() }
    }

    // MARK: - Locatie

    @objc func positie(_ call: CAPPluginCall) {
        let nauwkeurig = call.getBool("nauwkeurig") ?? false
        let leeftijd = (call.getDouble("maxLeeftijd") ?? 0) / 1000, wachttijd = (call.getDouble("wachttijd") ?? 60000) / 1000
        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            let p = Plaatsbepaling(nauwkeurig: nauwkeurig, maxLeeftijd: leeftijd, wachttijd: wachttijd)
            self.plaatsen.append(p)
            p.vraag { [weak self] uit in
                self?.plaatsen.removeAll { $0 === p }
                switch uit {
                case .success(let l):
                    // Ongeldige waarden zijn negatief; de pagina verwacht dan null.
                    call.resolve([
                        "lat": l.coordinate.latitude, "lon": l.coordinate.longitude, "nauwkeurig": l.horizontalAccuracy,
                        "hoogte": l.verticalAccuracy > 0 ? l.altitude : NSNull(), "hoogteNauwkeurig": l.verticalAccuracy > 0 ? l.verticalAccuracy : NSNull(),
                        "richting": l.course >= 0 ? l.course : NSNull(), "snelheid": l.speed >= 0 ? l.speed : NSNull(),
                        "tijd": l.timestamp.timeIntervalSince1970 * 1000
                    ])
                case .failure(let f): call.reject("Geen positie", String(f.rawValue))
                }
            }
        }
    }

    /// iOS toont de uitleg in zijn eigen venster (InfoPlist.strings).
    @objc func moetVragen(_ call: CAPPluginCall) { call.resolve(["vragen": false]) }

    // MARK: - Delen, afdrukken, scherm aan

    @objc func deel(_ call: CAPPluginCall) {
        var dingen: [Any] = []
        let map = FileManager.default.temporaryDirectory.appendingPathComponent("delen", isDirectory: true)
        try? FileManager.default.removeItem(at: map)
        for case let b as JSObject in call.getArray("bestanden") ?? [] {
            guard let naam = b["naam"] as? String, let tekst = b["base64"] as? String, let d = Data(base64Encoded: tekst) else { continue }
            let u = map.appendingPathComponent(naam.replacingOccurrences(of: "/", with: "-"))
            do {
                try FileManager.default.createDirectory(at: map, withIntermediateDirectories: true)
                try d.write(to: u)
                dingen.append(u)
            } catch { return call.reject(error.localizedDescription) }
        }
        if let t = call.getString("tekst"), !t.isEmpty { dingen.append(t) }
        if let s = call.getString("url"), let u = URL(string: s) { dingen.append(u) }
        guard !dingen.isEmpty else { return call.reject("Niets om te delen") }
        DispatchQueue.main.async {
            guard let vc = self.bridge?.viewController else { return call.reject("Geen scherm") }
            let blad = UIActivityViewController(activityItems: dingen, applicationActivities: nil)
            blad.completionWithItemsHandler = { _, gedeeld, _, _ in call.resolve(["gedeeld": gedeeld]) }
            // Op een iPad hangt het blad aan een punt van het scherm.
            blad.popoverPresentationController?.sourceView = vc.view
            blad.popoverPresentationController?.sourceRect = CGRect(x: vc.view.bounds.midX, y: vc.view.bounds.midY, width: 0, height: 0)
            blad.popoverPresentationController?.permittedArrowDirections = []
            vc.present(blad, animated: true)
        }
    }

    @objc func drukaf(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard UIPrintInteractionController.isPrintingAvailable, let web = self.bridge?.webView else { return call.reject("Afdrukken kan niet op dit toestel") }
            let druk = UIPrintInteractionController.shared
            let info = UIPrintInfo.printInfo()
            info.jobName = call.getString("naam") ?? "PlanB72"
            info.outputType = .general
            druk.printInfo = info
            // De opmaak voor papier van de pagina zelf (@media print).
            druk.printFormatter = web.viewPrintFormatter()
            let klaar: UIPrintInteractionController.CompletionHandler = { _, _, _ in call.resolve() }
            if web.traitCollection.userInterfaceIdiom == .pad {
                druk.present(from: CGRect(x: web.bounds.midX, y: web.bounds.midY, width: 0, height: 0), in: web, animated: true, completionHandler: klaar)
            } else {
                druk.present(animated: true, completionHandler: klaar)
            }
        }
    }

    @objc func wakker(_ call: CAPPluginCall) {
        let aan = call.getBool("aan") ?? false
        DispatchQueue.main.async { UIApplication.shared.isIdleTimerDisabled = aan; call.resolve() }
    }
}

/// Eén positie, met toestemming, leeftijd en wachttijd zoals navigator.geolocation. Werkt met gps, dus ook zonder netwerk.
private final class Plaatsbepaling: NSObject, CLLocationManagerDelegate {
    /// Dezelfde nummers als GeolocationPositionError.
    enum Fout: Int, Error { case geweigerd = 1, onbekend = 2, teLang = 3 }

    private let beheer = CLLocationManager()
    private let maxLeeftijd: TimeInterval
    private let wachttijd: TimeInterval
    private var klaar: ((Result<CLLocation, Fout>) -> Void)?
    private var bezig = false

    init(nauwkeurig: Bool, maxLeeftijd: TimeInterval, wachttijd: TimeInterval) {
        self.maxLeeftijd = maxLeeftijd
        self.wachttijd = wachttijd
        super.init()
        beheer.desiredAccuracy = nauwkeurig ? kCLLocationAccuracyBest : kCLLocationAccuracyHundredMeters
    }

    func vraag(_ klaar: @escaping (Result<CLLocation, Fout>) -> Void) {
        self.klaar = klaar
        beheer.delegate = self // meldt meteen de toestemming, zie hieronder
    }

    func locationManagerDidChangeAuthorization(_ m: CLLocationManager) {
        switch m.authorizationStatus {
        case .notDetermined: m.requestWhenInUseAuthorization()
        case .authorizedWhenInUse, .authorizedAlways:
            if bezig { return }
            bezig = true
            if let l = m.location, -l.timestamp.timeIntervalSinceNow <= maxLeeftijd { return af(.success(l)) }
            m.startUpdatingLocation()
            // De wachttijd loopt pas na de toestemming.
            DispatchQueue.main.asyncAfter(deadline: .now() + wachttijd) { [weak self] in self?.af(.failure(.teLang)) }
        default: af(.failure(.geweigerd))
        }
    }

    func locationManager(_ m: CLLocationManager, didUpdateLocations l: [CLLocation]) {
        if let p = l.last, p.horizontalAccuracy >= 0, -p.timestamp.timeIntervalSinceNow <= max(maxLeeftijd, 15) { af(.success(p)) }
    }

    func locationManager(_ m: CLLocationManager, didFailWithError e: Error) {
        // Nog geen positie: iOS blijft zoeken tot de wachttijd om is.
        if (e as? CLError)?.code == .locationUnknown { return }
        af(.failure((e as? CLError)?.code == .denied ? .geweigerd : .onbekend))
    }

    private func af(_ uit: Result<CLLocation, Fout>) {
        beheer.stopUpdatingLocation()
        beheer.delegate = nil
        let k = klaar
        klaar = nil
        k?(uit)
    }
}
