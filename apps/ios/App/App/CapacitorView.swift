import Capacitor
import SwiftUI
import WebKit

struct CapacitorView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> CAPBridgeViewController { Scherm() }
    func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

final class Scherm: CAPBridgeViewController {
    override func webViewConfiguration(for instanceConfiguration: InstanceConfiguration) -> WKWebViewConfiguration {
        let van = super.webViewConfiguration(for: instanceConfiguration), c = Webinstellingen()
        c.allowsInlineMediaPlayback = van.allowsInlineMediaPlayback
        c.mediaTypesRequiringUserActionForPlayback = van.mediaTypesRequiringUserActionForPlayback
        c.preferences = van.preferences
        #if DEBUG
        // Offline nakijken in de simulator, die altijd het netwerk van de Mac heeft (docs/apps.md).
        if ProcessInfo.processInfo.environment["PB72_OFFLINE"] == "1" {
            c.offline = true
        }
        #endif
        return c
    }

    override func webView(with frame: CGRect, configuration: WKWebViewConfiguration) -> WKWebView {
        #if DEBUG
        // Een testscript op elke pagina, bijvoorbeeld tests/toestel/online.js.
        if let f = ProcessInfo.processInfo.environment["PB72_PROEF"], let js = try? String(contentsOfFile: f, encoding: .utf8) {
            configuration.userContentController.addUserScript(WKUserScript(source: js, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        }
        if (configuration as? Webinstellingen)?.offline == true {
            configuration.userContentController.addUserScript(WKUserScript(
                source: "Object.defineProperty(Navigator.prototype,'onLine',{get:()=>false})", injectionTime: .atDocumentStart, forMainFrameOnly: false))
        }
        #endif
        return super.webView(with: frame, configuration: configuration)
    }

    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(PlanB72Plugin())
        // Van de rand vegen om terug te gaan, zoals in elke app.
        webView?.allowsBackForwardNavigationGestures = true
    }
}

/// Capacitor zet zijn eigen server klaar voor capacitor://; hier komt die van PlanB72 in de plaats.
final class Webinstellingen: WKWebViewConfiguration {
    var offline = false
    private static let server = Server()

    override func setURLSchemeHandler(_ urlSchemeHandler: (any WKURLSchemeHandler)?, forURLScheme urlScheme: String) {
        super.setURLSchemeHandler(Self.server, forURLScheme: urlScheme)
    }
}
