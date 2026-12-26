package main

import (
	"bufio"
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
	"sync"
	"testing"
	"time"
)

const proefSleutel = "sleutel-van-minstens-16"

func proefBaken(t *testing.T) (*httptest.Server, *berichtendienst, string) {
	t.Helper()
	dir := t.TempDir()
	maakBestand(t, filepath.Join(dir, "index.html"), "<h1>site</h1>")
	d := nieuweDienst(func() []string { return []string{"192.168.2.1"} })
	srv := httptest.NewServer(metNabij(nieuweHandler(dir, false), d))
	t.Cleanup(func() { d.sluit(); srv.Close() })
	return srv, d, dir
}

type kop map[string]string

// stuur doet een POST zoals de pagina zelf; koppen overschrijven de standaard.
func stuur(t *testing.T, srv *httptest.Server, actie string, lichaam any, k kop) (int, map[string]any) {
	t.Helper()
	data, _ := json.Marshal(lichaam)
	r, _ := http.NewRequest("POST", srv.URL+apiPad+actie, bytes.NewReader(data))
	r.Header.Set("Content-Type", "application/json")
	r.Header.Set("Origin", srv.URL)
	for n, w := range k {
		switch {
		case n == "Host":
			r.Host = w
		case w == "":
			r.Header.Del(n)
		default:
			r.Header.Set(n, w)
		}
	}
	res, err := http.DefaultClient.Do(r)
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	uit := map[string]any{}
	_ = json.NewDecoder(res.Body).Decode(&uit)
	return res.StatusCode, uit
}

// luister opent een stroom en geeft een functie die op een soort gebeurtenis wacht.
func luister(t *testing.T, srv *httptest.Server) (func(soort string) map[string]any, func()) {
	t.Helper()
	res, err := http.Get(srv.URL + apiPad + "stroom")
	if err != nil {
		t.Fatal(err)
	}
	if res.StatusCode != 200 || res.Header.Get("Content-Type") != "text/event-stream" {
		t.Fatalf("stroom: %d %s", res.StatusCode, res.Header.Get("Content-Type"))
	}
	regels := make(chan map[string]any, 256)
	go func() {
		defer close(regels)
		sc := bufio.NewScanner(res.Body)
		sc.Buffer(nil, 4<<20)
		for sc.Scan() {
			if data, ok := strings.CutPrefix(sc.Text(), "data: "); ok {
				v := map[string]any{}
				if json.Unmarshal([]byte(data), &v) == nil {
					regels <- v
				}
			}
		}
	}()
	t.Cleanup(func() { res.Body.Close() })
	return func(soort string) map[string]any {
		t.Helper()
		klok := time.After(5 * time.Second)
		for {
			select {
			case v, ok := <-regels:
				if !ok {
					t.Fatalf("stroom gesloten, wachtte op %q", soort)
				}
				if v["soort"] == soort {
					return v
				}
			case <-klok:
				t.Fatalf("geen %q ontvangen", soort)
			}
		}
	}, func() { res.Body.Close() }
}

func TestChatEnPrikbord(t *testing.T) {
	srv, d, _ := proefBaken(t)
	wacht, _ := luister(t, srv)
	begin := wacht("begin")
	if len(begin["chat"].([]any)) != 0 || begin["sessie"] == "" {
		t.Fatalf("begin: %v", begin)
	}
	code, uit := stuur(t, srv, "bericht", map[string]string{"naam": " An\n", "tekst": "<b>hallo</b>\r\nregel 2\x07\u202e", "sleutel": proefSleutel}, nil)
	if code != 200 {
		t.Fatalf("bericht: %d %v", code, uit)
	}
	b := wacht("bericht")["bericht"].(map[string]any)
	if b["naam"] != "An" || b["tekst"] != "<b>hallo</b>\nregel 2" || b["beheer"] != true {
		t.Errorf("bericht: %v", b)
	}
	if _, lek := b["sleutel"]; lek || b["ip"] != nil {
		t.Errorf("geheim veld verstuurd: %v", b)
	}
	stuur(t, srv, "bericht", map[string]string{"naam": "An", "tekst": "water nodig", "rubriek": "gevraagd", "plaats": "Kerkstraat 5", "sleutel": proefSleutel}, nil)
	if b := wacht("bericht")["bericht"].(map[string]any); b["rubriek"] != "gevraagd" || b["plaats"] != "Kerkstraat 5" {
		t.Errorf("prikbord: %v", b)
	}
	if len(d.chat) != 1 || len(d.bord) != 1 {
		t.Errorf("chat %d, bord %d", len(d.chat), len(d.bord))
	}
	// Wie later komt, krijgt alles.
	wacht2, _ := luister(t, srv)
	if b := wacht2("begin"); len(b["chat"].([]any)) != 1 || len(b["bord"].([]any)) != 1 {
		t.Errorf("tweede begin: %v", b)
	}
	if code, _ := stuur(t, srv, "leeg", struct{}{}, nil); code != 200 {
		t.Errorf("leeg: %d", code)
	}
	wacht("leeg")
}

func TestOngeldigeBerichten(t *testing.T) {
	srv, d, _ := proefBaken(t)
	d.nu = func() time.Time { return time.Now().Add(time.Hour) }
	for naam, in := range map[string]map[string]string{
		"zonder naam":        {"tekst": "x", "sleutel": proefSleutel},
		"zonder tekst":       {"naam": "a", "tekst": " \n ", "sleutel": proefSleutel},
		"onbekende rubriek":  {"naam": "a", "tekst": "x", "rubriek": "reclame", "sleutel": proefSleutel},
		"te korte sleutel":   {"naam": "a", "tekst": "x", "sleutel": "kort"},
		"alleen stuurtekens": {"naam": "\u202e", "tekst": "x", "sleutel": proefSleutel},
	} {
		if code, _ := stuur(t, srv, "bericht", in, nil); code != 400 {
			t.Errorf("%s: %d, wil 400", naam, code)
		}
	}
	if code, _ := stuur(t, srv, "bericht", map[string]string{"naam": "a", "tekst": strings.Repeat("x", maxAanvraag), "sleutel": proefSleutel}, nil); code != 413 {
		t.Errorf("te groot: %d", code)
	}
	if code, _ := stuur(t, srv, "bericht", map[string]string{"naam": "a", "tekst": strings.Repeat("é", 1500), "sleutel": proefSleutel}, nil); code != 200 {
		t.Errorf("lang: %d", code)
	}
	if n := len([]rune(d.chat[0].Tekst)); n != maxTekst {
		t.Errorf("tekst afgekapt op %d tekens", n)
	}
}

func TestHerkomst(t *testing.T) {
	srv, d, _ := proefBaken(t)
	d.nu = func() time.Time { return time.Now() }
	goed := map[string]string{"naam": "a", "tekst": "x", "sleutel": proefSleutel}
	for naam, k := range map[string]kop{
		"andere herkomst":            {"Origin": "http://kwaad.example"},
		"andere poort":               {"Origin": "http://127.0.0.1:1"},
		"https op zelfde host":       {"Origin": strings.Replace(srv.URL, "http:", "https:", 1)},
		"herkomst null":              {"Origin": "null"},
		"geen herkomst":              {"Origin": ""},
		"cross-site":                 {"Sec-Fetch-Site": "cross-site"},
		"same-site":                  {"Sec-Fetch-Site": "same-site"},
		"DNS-rebinding":              {"Host": "kwaad.example:7272", "Origin": "http://kwaad.example:7272"},
		"rebinding op localhost.x":   {"Host": "localhost.kwaad.example", "Origin": "http://localhost.kwaad.example"},
		"IP-adres als deel van naam": {"Host": "127.0.0.1.kwaad.example", "Origin": "http://127.0.0.1.kwaad.example"},
	} {
		if code, _ := stuur(t, srv, "bericht", goed, k); code != 403 {
			t.Errorf("%s: %d, wil 403", naam, code)
		}
	}
	if code, _ := stuur(t, srv, "bericht", goed, kop{"Content-Type": "text/plain"}); code != 415 {
		t.Errorf("formuliertype: %d, wil 415", code)
	}
	if len(d.chat) != 0 {
		t.Fatalf("%d berichten doorgelaten", len(d.chat))
	}
	for _, h := range []string{"192.168.2.1:7272", "[::1]:7272", "localhost:7272"} {
		if code, _ := stuur(t, srv, "bericht", goed, kop{"Host": h, "Origin": "http://" + h}); code != 200 {
			t.Errorf("host %s: %d, wil 200", h, code)
		}
	}
	// Lezen mag ook niet vanaf een vreemde naam of herkomst.
	for _, k := range []kop{{"Host": "kwaad.example"}, {"Origin": "http://kwaad.example"}, {"Sec-Fetch-Site": "cross-site"}} {
		for _, actie := range []string{"status", "stroom"} {
			r, _ := http.NewRequest("GET", srv.URL+apiPad+actie, nil)
			for n, w := range k {
				if n == "Host" {
					r.Host = w
				} else {
					r.Header.Set(n, w)
				}
			}
			res, err := http.DefaultClient.Do(r)
			if err != nil {
				t.Fatal(err)
			}
			res.Body.Close()
			if res.StatusCode != 403 || res.Header.Get("Access-Control-Allow-Origin") != "" {
				t.Errorf("%s met %v: %d", actie, k, res.StatusCode)
			}
		}
	}
	// Een voorafgaande CORS-vraag krijgt geen toestemming.
	r, _ := http.NewRequest("OPTIONS", srv.URL+apiPad+"bericht", nil)
	r.Header.Set("Origin", "http://kwaad.example")
	res, err := http.DefaultClient.Do(r)
	if err != nil {
		t.Fatal(err)
	}
	res.Body.Close()
	if res.StatusCode != 403 {
		t.Errorf("OPTIONS: %d", res.StatusCode)
	}
}

func TestWissenEnBeheer(t *testing.T) {
	srv, d, _ := proefBaken(t)
	lan := kop{"Host": "192.168.2.1:7272", "Origin": "http://192.168.2.1:7272"} // via het netwerkadres: geen beheerder
	_, a := stuur(t, srv, "bericht", map[string]string{"naam": "a", "tekst": "een", "sleutel": proefSleutel}, lan)
	_, b := stuur(t, srv, "bericht", map[string]string{"naam": "a", "tekst": "twee", "sleutel": proefSleutel}, lan)
	if d.chat[0].Beheer {
		t.Error("bericht via het netwerkadres kreeg het beheerdersmerk")
	}
	if code, _ := stuur(t, srv, "wis", map[string]any{"id": a["id"], "sleutel": "een-andere-sleutel"}, lan); code != 403 {
		t.Errorf("andermans bericht wissen: %d", code)
	}
	if code, _ := stuur(t, srv, "leeg", struct{}{}, lan); code != 403 {
		t.Errorf("alles wissen als bezoeker: %d", code)
	}
	if code, _ := stuur(t, srv, "wis", map[string]any{"id": a["id"], "sleutel": proefSleutel}, lan); code != 200 {
		t.Errorf("eigen bericht wissen: %d", code)
	}
	if code, _ := stuur(t, srv, "wis", map[string]any{"id": b["id"]}, nil); code != 200 {
		t.Errorf("beheerder wist: %d", code)
	}
	if len(d.chat) != 0 {
		t.Errorf("nog %d berichten", len(d.chat))
	}
	status := func(host string) map[string]any {
		r, _ := http.NewRequest("GET", srv.URL+apiPad+"status", nil)
		r.Host = host
		res, err := http.DefaultClient.Do(r)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		uit := map[string]any{}
		_ = json.NewDecoder(res.Body).Decode(&uit)
		return uit
	}
	if s := status("127.0.0.1:7272"); s["beheerder"] != true || s["adressen"] == nil {
		t.Errorf("status beheerder: %v", s)
	}
	if s := status("192.168.2.1:7272"); s["beheerder"] != false || s["adressen"] != nil {
		t.Errorf("status bezoeker: %v", s)
	}
}

func TestLimieten(t *testing.T) {
	srv, d, _ := proefBaken(t)
	nu := time.Unix(1000, 0)
	var mu sync.Mutex
	d.nu = func() time.Time { mu.Lock(); defer mu.Unlock(); return nu }
	vooruit := func(s time.Duration) { mu.Lock(); nu = nu.Add(s); mu.Unlock() }
	in := map[string]string{"naam": "a", "tekst": "x", "sleutel": proefSleutel}
	for i := range int(emmerInhoud) {
		if code, _ := stuur(t, srv, "bericht", in, nil); code != 200 {
			t.Fatalf("bericht %d: %d", i, code)
		}
	}
	if code, _ := stuur(t, srv, "bericht", in, nil); code != 429 {
		t.Errorf("te snel: %d, wil 429", code)
	}
	vooruit(4 * time.Second)
	if code, _ := stuur(t, srv, "bericht", in, nil); code != 200 {
		t.Errorf("na wachten: %d", code)
	}
	// Prikbord: hoogstens maxBordPerIP per toestel.
	for i := range maxBordPerIP + 1 {
		vooruit(4 * time.Second)
		code, _ := stuur(t, srv, "bericht", map[string]string{"naam": "a", "tekst": "x", "rubriek": "mededeling", "sleutel": proefSleutel}, nil)
		if wil := map[bool]int{true: 200, false: 409}[i < maxBordPerIP]; code != wil {
			t.Errorf("briefje %d: %d, wil %d", i, code, wil)
		}
	}
	for i := range maxChat + 20 {
		d.plaats(bericht{Tekst: fmt.Sprint(i)})
	}
	if len(d.chat) != maxChat || d.chat[maxChat-1].Tekst != fmt.Sprint(maxChat+19) {
		t.Errorf("chat: %d berichten", len(d.chat))
	}
	// Stromen per toestel.
	for range maxStromenPerIP {
		luister(t, srv)
	}
	res, err := http.Get(srv.URL + apiPad + "stroom")
	if err != nil {
		t.Fatal(err)
	}
	res.Body.Close()
	if res.StatusCode != 503 {
		t.Errorf("te veel stromen: %d, wil 503", res.StatusCode)
	}
}

func TestAanwezigheid(t *testing.T) {
	srv, _, _ := proefBaken(t)
	wacht, _ := luister(t, srv)
	wacht("begin")
	wacht2, stop := luister(t, srv)
	sessie := wacht2("begin")["sessie"]
	if code, _ := stuur(t, srv, "naam", map[string]any{"sessie": sessie, "naam": "Bea"}, nil); code != 200 {
		t.Fatalf("naam: %d", code)
	}
	if code, _ := stuur(t, srv, "naam", map[string]any{"sessie": "verzonnen", "naam": "Kwaad"}, nil); code != 404 {
		t.Errorf("onbekende sessie: %d", code)
	}
	for {
		if a := wacht("aanwezig"); a["aantal"] == 2.0 && len(a["namen"].([]any)) == 1 {
			break
		}
	}
	stop()
	for {
		if a := wacht("aanwezig"); a["aantal"] == 1.0 && len(a["namen"].([]any)) == 0 {
			break
		}
	}
}

func TestTraagToestelHoudtNietsOp(t *testing.T) {
	d := nieuweDienst(nil)
	s := d.meldAan("192.168.2.9") // leest nooit
	klaar := make(chan struct{})
	go func() {
		for range 500 {
			d.plaats(bericht{Tekst: "x"})
		}
		close(klaar)
	}()
	select {
	case <-klaar:
	case <-time.After(5 * time.Second):
		t.Fatal("een trage ontvanger blokkeert de anderen")
	}
	select {
	case <-s.weg:
	default:
		t.Error("trage ontvanger niet losgekoppeld")
	}
}

func TestGelijktijdig(t *testing.T) {
	srv, d, _ := proefBaken(t)
	var wg sync.WaitGroup
	for i := range 8 {
		wg.Go(func() {
			res, err := http.Get(srv.URL + apiPad + "stroom")
			if err != nil {
				t.Error(err)
				return
			}
			defer res.Body.Close()
			for j := range 40 {
				d.plaats(bericht{Tekst: "x", ip: fmt.Sprint(i), Rubriek: map[bool]string{true: "mededeling"}[j%4 == 0]})
				d.magNog(fmt.Sprint(i))
				d.wis(uint64(j), [32]byte{}, true)
			}
			_, _ = io.CopyN(io.Discard, res.Body, 2000)
		})
	}
	wg.Wait()
}

func TestSluitenStoptStromen(t *testing.T) {
	srv, d, _ := proefBaken(t)
	res, err := http.Get(srv.URL + apiPad + "stroom")
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	d.sluit()
	klaar := make(chan struct{})
	go func() { _, _ = io.Copy(io.Discard, res.Body); close(klaar) }()
	select {
	case <-klaar:
	case <-time.After(3 * time.Second):
		t.Fatal("stroom bleef open")
	}
}

func TestBewaren(t *testing.T) {
	siteMap, elders := t.TempDir(), t.TempDir()
	pad := filepath.Join(elders, "berichten.json")
	d := nieuweDienst(nil)
	if err := d.bewaarIn(filepath.Join(siteMap, "berichten.json"), siteMap); err == nil {
		t.Error("bewaren in de map met de site werd toegelaten")
	}
	if err := d.bewaarIn(pad, siteMap); err != nil {
		t.Fatal(err)
	}
	d.plaats(bericht{Naam: "An", Tekst: "blijft", ip: "192.168.2.77", sleutel: [32]byte{1, 2}})
	d.plaats(bericht{Naam: "An", Tekst: "briefje", Rubriek: "vermist"})
	if err := d.bewaar(); err != nil {
		t.Fatal(err)
	}
	inhoud, _ := os.ReadFile(pad)
	if bytes.Contains(inhoud, []byte("192.168.2.77")) {
		t.Error("IP-adres op schijf")
	}
	if st, _ := os.Stat(pad); runtime.GOOS != "windows" && st.Mode().Perm() != 0o600 {
		t.Errorf("rechten %v", st.Mode())
	}
	e := nieuweDienst(nil)
	if err := e.bewaarIn(pad, siteMap); err != nil {
		t.Fatal(err)
	}
	if len(e.chat) != 1 || len(e.bord) != 1 || e.chat[0].Tekst != "blijft" || e.reeks != d.reeks || e.volgend != 3 {
		t.Errorf("terug: %+v", e.chat)
	}
	if !e.wis(1, [32]byte{1, 2}, false) {
		t.Error("eigen bericht na herstart niet te wissen")
	}
	// Een vreemd bestand wordt niet overschreven.
	vreemd := filepath.Join(elders, "vreemd.txt")
	maakBestand(t, vreemd, "belangrijk")
	if err := nieuweDienst(nil).bewaarIn(vreemd, siteMap); err == nil {
		t.Error("vreemd bestand aanvaard")
	}
	if b, _ := os.ReadFile(vreemd); string(b) != "belangrijk" {
		t.Error("vreemd bestand overschreven")
	}
}

func TestZonderHotspot(t *testing.T) {
	dir := t.TempDir()
	maakBestand(t, filepath.Join(dir, "index.html"), "site")
	srv := httptest.NewServer(metNabij(nieuweHandler(dir, true), nil))
	defer srv.Close()
	res, err := http.Get(srv.URL + apiPad + "status")
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	uit := map[string]any{}
	_ = json.NewDecoder(res.Body).Decode(&uit)
	if uit["aan"] != false || uit["dienst"] != "planb72-nabij" {
		t.Errorf("status: %v", uit)
	}
	if code, _ := stuur(t, srv, "bericht", map[string]string{"naam": "a", "tekst": "x", "sleutel": proefSleutel}, nil); code != 404 {
		t.Errorf("bericht zonder baken: %d", code)
	}
}

// Het inhoudsbeleid moet gelijk lopen met dat van de website, op de statistiek na.
func TestInhoudBeleid(t *testing.T) {
	koppen, err := os.ReadFile("../site/public/_headers")
	if err != nil {
		t.Skip("site niet aanwezig")
	}
	m := regexp.MustCompile(`Content-Security-Policy: (.*)`).FindSubmatch(koppen)
	if m == nil {
		t.Fatal("geen beleid in _headers")
	}
	if wil := strings.ReplaceAll(strings.TrimSpace(string(m[1])), " https://nviv.io", ""); wil != inhoudBeleid {
		t.Errorf("beleid wijkt af\n website: %s\n  baken: %s", wil, inhoudBeleid)
	}
}

func TestAdresRang(t *testing.T) {
	for _, g := range []struct {
		ip  string
		vpn bool
		wil int
	}{{"192.168.137.1", false, 0}, {"192.168.0.12", false, 1}, {"100.64.0.3", false, 2}, {"10.8.0.2", true, 3}} {
		if r := adresRang(netIP(g.ip), g.vpn); r != g.wil {
			t.Errorf("%s: %d, wil %d", g.ip, r, g.wil)
		}
	}
}

// De verwachte codes komen uit site/src/lib/qr.ts (niveau M, masker 0), dat zelf
// tegen een onafhankelijke lezer getest is: node --test site/tests/nabij-qr-go.test.ts
func TestQRGelijkAanWebsite(t *testing.T) {
	data, err := os.ReadFile("testdata/qr.json")
	if err != nil {
		t.Fatal(err)
	}
	var gevallen []struct {
		Tekst string
		Rijen []string
	}
	if err := json.Unmarshal(data, &gevallen); err != nil {
		t.Fatal(err)
	}
	if len(gevallen) < 10 {
		t.Fatalf("%d gevallen", len(gevallen))
	}
	for _, g := range gevallen {
		m, err := qrMatrix(g.Tekst)
		if err != nil {
			t.Fatal(err)
		}
		if len(m) != len(g.Rijen) {
			t.Errorf("%d bytes: maat %d, wil %d", len(g.Tekst), len(m), len(g.Rijen))
			continue
		}
		for y, rij := range m {
			s := ""
			for _, k := range rij {
				s += map[bool]string{true: "1", false: "0"}[k]
			}
			if s != g.Rijen[y] {
				t.Errorf("%d bytes: rij %d verschilt", len(g.Tekst), y)
				break
			}
		}
	}
	if _, err := qrMatrix(strings.Repeat("x", 214)); err == nil {
		t.Error("te lange tekst aanvaard")
	}
	if s := qrConsole("http://192.168.2.1:7272/app/nabij/", true); strings.Count(s, "\n") != 17 {
		t.Errorf("console: %d regels", strings.Count(s, "\n"))
	}
}
