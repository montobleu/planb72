// PlanB72 startprogramma: een minuscule lokale webserver die de site van de
// offline noodbibliotheek serveert. Browsers mogen grote kaartbestanden
// (PMTiles) niet rechtstreeks van schijf lezen; via http://127.0.0.1 wel,
// inclusief Range-aanvragen. Alleen de standaardbibliotheek, geen installatie,
// geen beheerdersrechten.
package main

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io/fs"
	"mime"
	"net"
	"net/http"
	"os"
	"os/exec"
	"os/signal"
	"path"
	"path/filepath"
	"runtime"
	"sort"
	"strconv"
	"strings"
	"syscall"
	"time"
)

const (
	standaardPoort   = 7272
	maxPoortPogingen = 100
)

// Extra MIME-types, zodat het resultaat niet afhangt van het besturingssysteem
// (Windows leest ze anders uit het register).
var mimeTypes = map[string]string{
	".pmtiles":     "application/octet-stream",
	".webmanifest": "application/manifest+json",
	".js":          "text/javascript; charset=utf-8",
	".mjs":         "text/javascript; charset=utf-8",
	".wasm":        "application/wasm",
	".json":        "application/json",
	".geojson":     "application/geo+json",
	".svg":         "image/svg+xml",
	".avif":        "image/avif",
	".html":        "text/html; charset=utf-8",
	".css":         "text/css; charset=utf-8",
}

func init() {
	for ext, t := range mimeTypes {
		_ = mime.AddExtensionType(ext, t)
	}
}

func main() {
	os.Exit(run(os.Args[1:], os.Stdin, os.Stdout, os.Stderr))
}

func run(args []string, stdin *os.File, uit, fout *os.File) int {
	fl := flag.NewFlagSet("planb72-start", flag.ContinueOnError)
	fl.SetOutput(fout)
	mapFlag := fl.String("map", "", "map met de site (standaard: map 'planb72' of 'site' naast dit programma)")
	poort := fl.Int("poort", standaardPoort, "poort om op te luisteren; bij een bezette poort de volgende vrije")
	hotspot := fl.Bool("hotspot", false, "baken: luister op alle netwerkinterfaces zodat anderen in de buurt kunnen meelezen, met groepschat en prikbord")
	bewaren := fl.String("berichten-bewaren", "", "met --hotspot: bewaar groepschat en prikbord in dit `bestand` (standaard alleen in het geheugen)")
	geenBrowser := fl.Bool("geen-browser", false, "open de browser niet automatisch")
	pakketten := fl.String("pakketten", "", "`manifest` (JSON) van planb72.org/download/: haal eerst de gekozen pakketten op naar <site>/data")
	var bronnen bronLijst
	fl.Var(&bronnen, "bron-toestaan", "extra toegestane downloadbron (`host`) naast planb72.org (bv. een spiegel, of http://127.0.0.1:<poort>); herhaalbaar of komma-gescheiden")
	alleenOphalen := fl.Bool("alleen-ophalen", false, "met --pakketten: alleen ophalen en daarna stoppen (foutcode 1 als iets mislukte)")
	fl.Usage = func() {
		fmt.Fprint(fout, `PlanB72 startprogramma / launcher

Start een lokale webserver voor de PlanB72-site en opent de browser.
Starts a local web server for the PlanB72 site and opens your browser.

Gebruik / Usage: planb72-start [opties]

`)
		fl.PrintDefaults()
		fmt.Fprint(fout, `
Voorbeeld / Example:
  planb72-start --hotspot          (baken: anderen op hetzelfde wifi/hotspot lezen en chatten mee)
  planb72-start --map D:\planb72 --geen-browser
  planb72-start --pakketten planb72-pakketten.json   (eerst ophalen / download first)
`)
	}
	if err := fl.Parse(args); err != nil {
		if errors.Is(err, flag.ErrHelp) {
			return 0
		}
		return 2
	}
	if *poort < 1 || *poort > 65535 {
		return fataal(stdin, fout, fmt.Errorf("ongeldige poort %d (kies 1-65535)", *poort))
	}

	exe, err := exePad()
	if err != nil && *mapFlag == "" {
		return fataal(stdin, fout, fmt.Errorf("kan de locatie van dit programma niet bepalen: %v\nGebruik --map <map met de site>", err))
	}
	siteMap, err := zoekMap(*mapFlag, exe)
	if err != nil {
		return fataal(stdin, fout, err)
	}

	// Zonder opdracht: ligt er een keuze van de website naast het programma of de site, haal die dan op.
	if *pakketten == "" && !*alleenOphalen {
		if m := zoekManifest(siteMap, exe); m != "" && !alBinnen(m, siteMap) {
			fmt.Fprintf(uit, "Keuze gevonden / Selection found: %s\n", m)
			// Lukt dit niet (geen internet, onleesbaar bestand), dan start PlanB72 met wat er al staat.
			if code, stoppen := voerPakkettenUit(m, siteMap, bronnen, false, nil, uit, fout); stoppen && code == afgebroken {
				return code
			}
		}
	}
	if *pakketten != "" {
		if code, stoppen := voerPakkettenUit(*pakketten, siteMap, bronnen, *alleenOphalen, stdin, uit, fout); stoppen {
			return code
		}
	} else if *alleenOphalen {
		return fataal(stdin, fout, errors.New("--alleen-ophalen werkt alleen samen met --pakketten <manifest>"))
	}

	var dienst *berichtendienst
	host := "127.0.0.1"
	if *hotspot {
		host = "0.0.0.0"
		dienst = nieuweDienst(lanAdressen)
		if *bewaren != "" {
			if err := dienst.bewaarIn(*bewaren, siteMap); err != nil {
				return fataal(stdin, fout, err)
			}
		}
	} else if *bewaren != "" {
		return fataal(stdin, fout, errors.New("--berichten-bewaren werkt alleen samen met --hotspot"))
	}
	ln, gekozen, err := luisterVanaf(host, *poort)
	if err != nil {
		return fataal(stdin, fout, fmt.Errorf("kan geen poort openen: %v", err))
	}
	if gekozen != *poort {
		fmt.Fprintf(uit, "Poort %d is bezet, gebruik poort %d.\n", *poort, gekozen)
	}

	srv := &http.Server{
		Handler:           metNabij(nieuweHandler(siteMap, !*hotspot), dienst),
		ReadHeaderTimeout: 10 * time.Second,
		IdleTimeout:       60 * time.Second,
		// Bewust geen WriteTimeout: kaartbestanden kunnen groot zijn.
	}

	url := fmt.Sprintf("http://127.0.0.1:%d", gekozen)
	fmt.Fprintf(uit, "PlanB72 draait op %s — sluit dit venster om te stoppen.\n", url)
	fmt.Fprintf(uit, "Site: %s\n", siteMap)
	if dienst != nil {
		toonBaken(uit, lanAdressen(), gekozen)
		srv.RegisterOnShutdown(dienst.sluit)
		go dienst.bewaarLus(func(err error) { fmt.Fprintf(fout, "Kon de berichten niet bewaren: %v\n", err) })
		defer func() {
			dienst.sluit()
			if err := dienst.bewaar(); err != nil {
				fmt.Fprintf(fout, "Kon de berichten niet bewaren: %v\n", err)
			}
		}()
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	fouten := make(chan error, 1)
	go func() { fouten <- srv.Serve(ln) }()

	if !*geenBrowser {
		go func() {
			if err := openBrowser(url); err != nil {
				fmt.Fprintf(uit, "Kon de browser niet openen (%v). Open zelf: %s\n", err, url)
			}
		}()
	}

	select {
	case err := <-fouten:
		if err != nil && !errors.Is(err, http.ErrServerClosed) {
			return fataal(stdin, fout, fmt.Errorf("serverfout: %v", err))
		}
	case <-ctx.Done():
		fmt.Fprintln(uit, "\nPlanB72 stopt...")
		sctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
		defer cancel()
		if err := srv.Shutdown(sctx); err != nil {
			_ = srv.Close() // lopende grote downloads afkappen
		}
	}
	return 0
}

// fataal toont de fout en wacht op Enter, zodat het venster bij dubbelklikken
// niet meteen sluit.
func fataal(stdin *os.File, fout *os.File, err error) int {
	fmt.Fprintf(fout, "\nFout: %v\n\nDruk op Enter om te sluiten.\n", err)
	if stdin != nil {
		_, _ = bufio.NewReader(stdin).ReadString('\n')
	}
	return 1
}

// exePad geeft het echte pad van het uitvoerbare bestand (symlinks opgelost).
func exePad() (string, error) {
	p, err := os.Executable()
	if err != nil {
		return "", err
	}
	if r, err := filepath.EvalSymlinks(p); err == nil {
		p = r
	}
	return filepath.Abs(p)
}

func isMap(p string) bool {
	st, err := os.Stat(p)
	return err == nil && st.IsDir()
}

func isBestand(p string) bool {
	st, err := os.Stat(p)
	return err == nil && st.Mode().IsRegular()
}

// zoekMap bepaalt de map met de site: eerst de --map-flag, anders `planb72`
// of `site` naast het uitvoerbare bestand, anders de map van het bestand zelf
// als daar een index.html staat. Binnen een macOS .app-bundel wordt ook naast
// de .app gezocht.
func zoekMap(flagWaarde, exe string) (string, error) {
	if flagWaarde != "" {
		abs, err := filepath.Abs(flagWaarde)
		if err != nil {
			return "", err
		}
		if !isMap(abs) {
			return "", fmt.Errorf("de map uit --map bestaat niet: %s", abs)
		}
		return abs, nil
	}

	exeMap := filepath.Dir(exe)
	bases := []string{exeMap}
	// Binnen Naam.app/Contents/MacOS/: ook naast de .app zoeken.
	if i := strings.Index(exeMap, ".app"+string(filepath.Separator)+"Contents"); i >= 0 {
		bases = append(bases, filepath.Dir(exeMap[:i+len(".app")]))
	}
	for _, b := range bases {
		for _, naam := range []string{"planb72", "site"} {
			if p := filepath.Join(b, naam); isMap(p) {
				return p, nil
			}
		}
		if isBestand(filepath.Join(b, "index.html")) {
			return b, nil
		}
	}

	msg := fmt.Sprintf("de map met de PlanB72-site is niet gevonden.\n"+
		"Gezocht naast het programma (%s) naar een map `planb72` of `site`, of een index.html.\n"+
		"Zet het programma naast de map `planb72`, of start met: --map <pad naar de map>.", exeMap)
	if strings.Contains(exeMap, "AppTranslocation") {
		msg += "\n\nmacOS draait dit programma vanuit een tijdelijke, afgeschermde locatie (Gatekeeper)." +
			"\nSleep het programma samen met de map `planb72` eerst naar een gewone map (bv. Bureaublad)," +
			"\nof start het via de Terminal met --map."
	}
	return "", errors.New(msg)
}

// zoekManifest geeft de nieuwste planb72-pakketten*.json naast de map met de
// site of naast het programma. Browsers zetten bij een tweede download " (1)"
// in de naam; daarom een patroon.
func zoekManifest(siteMap, exe string) string {
	var beste string
	var tijd time.Time
	for _, m := range []string{filepath.Dir(siteMap), filepath.Dir(exe)} {
		lijst, _ := filepath.Glob(filepath.Join(m, "planb72-pakketten*.json"))
		for _, p := range lijst {
			if st, err := os.Stat(p); err == nil && st.Mode().IsRegular() && st.ModTime().After(tijd) {
				beste, tijd = p, st.ModTime()
			}
		}
	}
	return beste
}

// luisterVanaf luistert op host:start, of de eerstvolgende vrije poort.
func luisterVanaf(host string, start int) (net.Listener, int, error) {
	var laatste error
	for p := start; p < start+maxPoortPogingen && p <= 65535; p++ {
		ln, err := net.Listen("tcp", net.JoinHostPort(host, strconv.Itoa(p)))
		if err == nil {
			return ln, p, nil
		}
		laatste = err
	}
	return nil, 0, laatste
}

// toonBaken zet in de console hoe anderen meedoen, met een QR-code.
func toonBaken(uit *os.File, adressen []string, poort int) {
	if len(adressen) == 0 {
		fmt.Fprintln(uit, "Hotspot-modus, maar geen netwerkadres gevonden. Zet eerst wifi of de hotspot aan en start opnieuw.")
		return
	}
	fmt.Fprintln(uit, "\nBaken aan. Anderen op hetzelfde wifi-netwerk of dezelfde hotspot openen in hun browser:")
	for _, a := range adressen {
		fmt.Fprintf(uit, "  http://%s:%d\n", a, poort)
	}
	if st, err := uit.Stat(); err == nil && st.Mode()&os.ModeCharDevice != 0 {
		link := fmt.Sprintf("http://%s:%d/app/nabij/", adressen[0], poort)
		fmt.Fprintf(uit, "\nOf ze scannen deze code (%s):\n\n%s", link, qrConsole(link, runtime.GOOS != "windows"))
	}
	fmt.Fprint(uit, "\nGroepschat en prikbord staan op /app/nabij/. Iedereen op het netwerk kan ze lezen.\n\n")
}

// lanAdressen geeft de IPv4-adressen van alle actieve LAN-interfaces, het
// waarschijnlijkste adres eerst: eigen hotspots, dan gewone thuisnetwerken,
// en VPN-verbindingen als laatste.
func lanAdressen() []string {
	type adres struct {
		ip   string
		rang int
	}
	var lijst []adres
	ifs, err := net.Interfaces()
	if err != nil {
		return nil
	}
	for _, i := range ifs {
		if i.Flags&net.FlagUp == 0 || i.Flags&net.FlagLoopback != 0 {
			continue
		}
		addrs, err := i.Addrs()
		if err != nil {
			continue
		}
		for _, a := range addrs {
			ipn, ok := a.(*net.IPNet)
			if !ok {
				continue
			}
			if ip4 := ipn.IP.To4(); ip4 != nil && !ip4.IsLinkLocalUnicast() {
				lijst = append(lijst, adres{ip4.String(), adresRang(ip4, i.Flags&net.FlagPointToPoint != 0)})
			}
		}
	}
	sort.SliceStable(lijst, func(a, b int) bool { return lijst[a].rang < lijst[b].rang })
	uit := make([]string, 0, len(lijst))
	for _, a := range lijst {
		uit = append(uit, a.ip)
	}
	return uit
}

// adresRang: 0 voor de vaste adressen van een eigen hotspot (Windows, macOS,
// NetworkManager), 1 voor andere privé-adressen, 2 voor de rest, 3 voor VPN.
func adresRang(ip net.IP, vpn bool) int {
	switch s := ip.String(); {
	case vpn:
		return 3
	case s == "192.168.137.1" || s == "192.168.2.1" || s == "10.42.0.1":
		return 0
	case ip.IsPrivate():
		return 1
	}
	return 2
}

func openBrowser(url string) error {
	var cmd *exec.Cmd
	switch runtime.GOOS {
	case "darwin":
		cmd = exec.Command("open", url)
	case "windows":
		cmd = exec.Command("rundll32", "url.dll,FileProtocolHandler", url)
	default:
		cmd = exec.Command("xdg-open", url)
	}
	if err := cmd.Start(); err != nil {
		return err
	}
	go func() { _ = cmd.Wait() }()
	return nil
}

// veiligFS verbergt verborgen bestanden (.git e.d.) en mappen zonder
// index.html, zodat er nooit een mapoverzicht getoond wordt.
type veiligFS struct{ root http.Dir }

func (v veiligFS) Open(naam string) (http.File, error) {
	for _, deel := range strings.Split(path.Clean("/"+naam), "/") {
		if strings.HasPrefix(deel, ".") {
			return nil, fs.ErrNotExist
		}
	}
	f, err := v.root.Open(naam)
	if err != nil {
		return nil, err
	}
	st, err := f.Stat()
	if err != nil {
		f.Close()
		return nil, err
	}
	if st.IsDir() {
		idx, err := v.root.Open(path.Join(naam, "index.html"))
		if err != nil {
			f.Close()
			return nil, fs.ErrNotExist
		}
		idx.Close()
	}
	return f, nil
}

const pagina404 = `<!doctype html>
<html lang="nl"><head><meta charset="utf-8"><title>Niet gevonden</title>
<meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="font-family:sans-serif;max-width:32em;margin:3em auto;padding:0 1em">
<h1>Niet gevonden</h1><p>Deze pagina bestaat niet. <a href="/">Terug naar PlanB72</a></p>
</body></html>
`

// Zelfde beleid als site/public/_headers, maar zonder de bezoekersstatistiek: het
// baken heeft vaak geen internet, en een script dat blijft wachten op een server
// die er niet is, houdt de andere scripts van de pagina op.
const inhoudBeleid = "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; " +
	"style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:; " +
	"child-src 'self' blob:; font-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"

// nieuweHandler serveert de map. Met alleenLokaal wordt een Host-header die
// niet naar de eigen machine wijst geweigerd (bescherming tegen DNS-rebinding).
func nieuweHandler(dir string, alleenLokaal bool) http.Handler {
	fsys := veiligFS{http.Dir(dir)}
	files := http.FileServer(fsys)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Security-Policy", inhoudBeleid)
		if alleenLokaal && !lokaleHost(r.Host) {
			http.Error(w, "Verboden / Forbidden", http.StatusForbidden)
			return
		}
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			w.Header().Set("Allow", "GET, HEAD")
			http.Error(w, "Methode niet toegestaan", http.StatusMethodNotAllowed)
			return
		}
		p := path.Clean("/" + r.URL.Path)
		if p == "/data/aanwezig.json" {
			w.Header().Set("Content-Type", "application/json")
			w.Header().Set("Cache-Control", "no-store")
			_ = json.NewEncoder(w).Encode(map[string]any{"formaat": "planb72-aanwezig", "bestanden": aanwezig(dir)})
			return
		}
		f, err := fsys.Open(p)
		if err != nil {
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			w.Header().Set("Cache-Control", "no-cache")
			w.WriteHeader(http.StatusNotFound)
			if r.Method != http.MethodHead {
				_, _ = w.Write([]byte(pagina404))
			}
			return
		}
		f.Close()

		h := w.Header()
		h.Set("X-Content-Type-Options", "nosniff")
		ext := strings.ToLower(path.Ext(p))
		if ext == ".html" || ext == ".htm" || ext == "" || strings.HasSuffix(r.URL.Path, "/") {
			h.Set("Cache-Control", "no-cache")
		}
		files.ServeHTTP(w, r)
	})
}

// aanwezig geeft de kaarten, routes, lagen en naslagwerken onder <site>/data, met
// hun grootte. De app weet zo wat zonder internet werkt (site/src/lib/schijf.ts).
func aanwezig(dir string) map[string]int64 {
	uit := map[string]int64{}
	basis := filepath.Join(dir, "data")
	_ = filepath.WalkDir(basis, func(p string, d fs.DirEntry, err error) error {
		if err != nil {
			return nil // een onleesbare map overslaan, de rest wel tonen
		}
		if strings.HasPrefix(d.Name(), ".") {
			if d.IsDir() {
				return filepath.SkipDir
			}
			return nil
		}
		switch strings.ToLower(filepath.Ext(p)) {
		case ".pmtiles", ".pb72r", ".zim", ".geojson":
		default:
			return nil
		}
		if st, err := os.Stat(p); err == nil && st.Mode().IsRegular() {
			if rel, err := filepath.Rel(basis, p); err == nil {
				uit[filepath.ToSlash(rel)] = st.Size()
			}
		}
		return nil
	})
	return uit
}

func lokaleHost(hostPoort string) bool {
	h := alleenHost(hostPoort)
	return h == "127.0.0.1" || h == "localhost" || h == "::1"
}
