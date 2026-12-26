package main

// Berichtendienst voor mensen op hetzelfde wifi-netwerk of dezelfde hotspot:
// groepschat, prikbord en aanwezigheid. Staat alleen aan met --hotspot. Alles
// blijft in het geheugen van dit programma, tenzij --berichten-bewaren gebruikt
// wordt. Er is geen verbinding naar buiten.
//
//   GET  /api/nabij/status    staat de dienst aan, op welke adressen
//   GET  /api/nabij/stroom    Server-Sent Events: eerst alles, daarna elke wijziging
//   POST /api/nabij/bericht   bericht of prikbordbriefje plaatsen
//   POST /api/nabij/naam      naam voor de aanwezigheidslijst
//   POST /api/nabij/wis       eigen bericht wissen; de beheerder mag elk bericht
//   POST /api/nabij/leeg      alles wissen (alleen de beheerder)
//
// Beheerder is wie de pagina op de computer zelf opent, via 127.0.0.1.
// Zie docs/nabij.md voor het beveiligingsmodel.

import (
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"mime"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"
	"unicode"
	"unicode/utf8"
)

const (
	apiPad = "/api/nabij/"

	maxChat         = 300  // oudste valt weg
	maxBord         = 200  // oudste valt weg
	maxBordPerIP    = 15   // zodat één toestel het prikbord niet kan vullen
	maxTekst        = 1000 // tekens
	maxNaam         = 40
	maxPlaats       = 120
	maxAanvraag     = 16 << 10 // bytes
	maxStromen      = 250
	maxStromenPerIP = 10
	maxEmmers       = 4096

	emmerInhoud = 10.0      // berichten na elkaar
	emmerPerSec = 1.0 / 3.0 // daarna twintig per minuut

	hartslag     = 20 * time.Second
	schrijfTijd  = 15 * time.Second
	bewaarWachte = 2 * time.Second
)

// Vaste rubrieken van het prikbord. Leeg betekent groepschat.
var rubrieken = map[string]bool{"gevraagd": true, "aangeboden": true, "mededeling": true, "vermist": true}

type bericht struct {
	ID      uint64 `json:"id"`
	T       int64  `json:"t"` // tijd van deze computer, in milliseconden
	Naam    string `json:"naam"`
	Tekst   string `json:"tekst"`
	Rubriek string `json:"rubriek,omitempty"`
	Plaats  string `json:"plaats,omitempty"`
	Beheer  bool   `json:"beheer,omitempty"` // geplaatst op de computer van het baken zelf

	sleutel [32]byte // sha256 van de geheime sleutel van de afzender
	ip      string   // alleen in het geheugen, voor de limiet per toestel
}

type stroom struct {
	sessie string
	naam   string
	ip     string
	uit    chan []byte
	weg    chan struct{} // gesloten als de ontvanger niet kan volgen
}

type emmer struct {
	inhoud float64
	laatst time.Time
}

type berichtendienst struct {
	mu       sync.Mutex
	reeks    string // verandert als er van nul begonnen wordt
	volgend  uint64
	chat     []bericht
	bord     []bericht
	stromen  map[*stroom]struct{}
	emmers   map[string]*emmer
	nu       func() time.Time
	adressen func() []string
	hostnaam string

	bewaarPad string
	vuil      chan struct{}
	bewaarMu  sync.Mutex

	dichtEens sync.Once
	dicht     chan struct{}
}

func nieuweDienst(adressen func() []string) *berichtendienst {
	naam, _ := os.Hostname()
	return &berichtendienst{
		reeks:    willekeurig(),
		volgend:  1,
		stromen:  map[*stroom]struct{}{},
		emmers:   map[string]*emmer{},
		nu:       time.Now,
		adressen: adressen,
		hostnaam: strings.ToLower(naam),
		vuil:     make(chan struct{}, 1),
		dicht:    make(chan struct{}),
	}
}

func willekeurig() string {
	b := make([]byte, 16)
	_, _ = rand.Read(b) // geeft sinds Go 1.24 nooit een fout
	return hex.EncodeToString(b)
}

// sluit beëindigt alle open stromen, zodat het programma meteen kan stoppen.
func (d *berichtendienst) sluit() { d.dichtEens.Do(func() { close(d.dicht) }) }

// ---------- Toegang ----------

func alleenHost(hostPoort string) string {
	h := hostPoort
	if hh, _, err := net.SplitHostPort(hostPoort); err == nil {
		h = hh
	}
	return strings.Trim(strings.ToLower(h), "[]")
}

// hostToegestaan weert DNS-rebinding: een vreemde website kan haar eigen naam
// naar dit adres laten wijzen, maar dan staat die naam in de Host-header. Een
// IP-adres, localhost of de naam van deze computer kan ze niet gebruiken.
func (d *berichtendienst) hostToegestaan(hostPoort string) bool {
	h := alleenHost(hostPoort)
	if net.ParseIP(h) != nil || h == "localhost" {
		return true
	}
	kort := strings.TrimSuffix(d.hostnaam, ".local")
	return kort != "" && (h == d.hostnaam || h == kort || h == kort+".local")
}

// zelfdeHerkomst weert andere websites (CSRF). Browsers sturen Origin mee bij
// elke POST en bij elke aanvraag van een andere herkomst.
func zelfdeHerkomst(r *http.Request) bool {
	if s := r.Header.Get("Sec-Fetch-Site"); s != "" && s != "same-origin" && s != "none" {
		return false
	}
	o := r.Header.Get("Origin")
	if o == "" {
		return r.Method == http.MethodGet
	}
	return o == "http://"+r.Host
}

func ipVan(r *http.Request) string {
	h, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return h
}

// isBeheerder: alleen wie op deze computer zelf zit, via het lokale adres.
func isBeheerder(r *http.Request) bool {
	ip := net.ParseIP(ipVan(r))
	return ip != nil && ip.IsLoopback() && lokaleHost(r.Host)
}

// magNog is een emmer met een lek per IP-adres.
func (d *berichtendienst) magNog(ip string) bool {
	d.mu.Lock()
	defer d.mu.Unlock()
	nu := d.nu()
	e := d.emmers[ip]
	if e == nil {
		if len(d.emmers) >= maxEmmers {
			for k, v := range d.emmers {
				if nu.Sub(v.laatst).Seconds()*emmerPerSec >= emmerInhoud {
					delete(d.emmers, k)
				}
			}
			if len(d.emmers) >= maxEmmers {
				return false
			}
		}
		e = &emmer{inhoud: emmerInhoud, laatst: nu}
		d.emmers[ip] = e
	}
	e.inhoud = min(emmerInhoud, e.inhoud+nu.Sub(e.laatst).Seconds()*emmerPerSec)
	e.laatst = nu
	if e.inhoud < 1 {
		return false
	}
	e.inhoud--
	return true
}

// schoon haalt stuurtekens weg, ook tekens die de leesrichting omkeren, en kapt
// af op een aantal tekens. Regeleinden blijven alleen met regels=true.
func schoon(s string, max int, regels bool) string {
	s = strings.ReplaceAll(strings.ToValidUTF8(s, ""), "\r\n", "\n")
	s = strings.Map(func(r rune) rune {
		switch {
		case r == '\n' && regels:
			return r
		case r == '\n' || r == '\t' || r == '\r':
			return ' '
		case unicode.IsControl(r), r >= 0x202A && r <= 0x202E, r >= 0x2066 && r <= 0x2069:
			return -1
		}
		return r
	}, s)
	s = strings.TrimSpace(s)
	if utf8.RuneCountInString(s) > max {
		s = strings.TrimSpace(string([]rune(s)[:max]))
	}
	return s
}

// ---------- HTTP ----------

func antwoord(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(v)
}

func weiger(w http.ResponseWriter, code int, reden string) {
	antwoord(w, code, map[string]string{"fout": reden})
}

// lees leest een klein JSON-lichaam. Het type application/json kan een vreemd
// formulier niet sturen; dat is een extra slot naast de controle van Origin.
func lees(w http.ResponseWriter, r *http.Request, v any) bool {
	if t, _, err := mime.ParseMediaType(r.Header.Get("Content-Type")); err != nil || t != "application/json" {
		weiger(w, http.StatusUnsupportedMediaType, "type")
		return false
	}
	_ = http.NewResponseController(w).SetReadDeadline(time.Now().Add(10 * time.Second))
	lichaam, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxAanvraag))
	if err != nil {
		var groot *http.MaxBytesError
		if errors.As(err, &groot) {
			weiger(w, http.StatusRequestEntityTooLarge, "te-groot")
		} else {
			weiger(w, http.StatusBadRequest, "ongeldig")
		}
		return false
	}
	if json.Unmarshal(lichaam, v) != nil {
		weiger(w, http.StatusBadRequest, "ongeldig")
		return false
	}
	return true
}

// metNabij zet de berichtendienst voor de site. Zonder dienst (geen --hotspot)
// antwoordt alleen /status, zodat de pagina kan uitleggen hoe je hem aanzet.
func metNabij(site http.Handler, d *berichtendienst) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !strings.HasPrefix(r.URL.Path, apiPad) {
			site.ServeHTTP(w, r)
			return
		}
		h := w.Header()
		h.Set("Cache-Control", "no-store")
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Cross-Origin-Resource-Policy", "same-origin")
		actie := strings.TrimPrefix(r.URL.Path, apiPad)

		if d == nil {
			if !lokaleHost(r.Host) || !zelfdeHerkomst(r) {
				weiger(w, http.StatusForbidden, "herkomst")
			} else if actie == "status" && r.Method == http.MethodGet {
				antwoord(w, http.StatusOK, map[string]any{"dienst": "planb72-nabij", "aan": false})
			} else {
				weiger(w, http.StatusNotFound, "uit")
			}
			return
		}
		if !d.hostToegestaan(r.Host) || !zelfdeHerkomst(r) {
			weiger(w, http.StatusForbidden, "herkomst")
			return
		}
		d.behandel(w, r, actie)
	})
}

func (d *berichtendienst) behandel(w http.ResponseWriter, r *http.Request, actie string) {
	methode := http.MethodPost
	if actie == "status" || actie == "stroom" {
		methode = http.MethodGet
	}
	if r.Method != methode {
		w.Header().Set("Allow", methode)
		weiger(w, http.StatusMethodNotAllowed, "methode")
		return
	}
	baas := isBeheerder(r)

	switch actie {
	case "status":
		uit := map[string]any{"dienst": "planb72-nabij", "aan": true, "beheerder": baas, "bewaard": d.bewaarPad != "", "maxTekst": maxTekst}
		if baas {
			uit["adressen"] = d.adressen()
		}
		antwoord(w, http.StatusOK, uit)
		return
	case "stroom":
		d.stuurStroom(w, r)
		return
	}

	if !d.magNog(ipVan(r)) {
		w.Header().Set("Retry-After", "3")
		weiger(w, http.StatusTooManyRequests, "te-snel")
		return
	}

	switch actie {
	case "bericht":
		var in struct{ Naam, Tekst, Rubriek, Plaats, Sleutel string }
		if !lees(w, r, &in) {
			return
		}
		b := bericht{
			T: d.nu().UnixMilli(), Naam: schoon(in.Naam, maxNaam, false), Tekst: schoon(in.Tekst, maxTekst, true),
			Rubriek: in.Rubriek, Plaats: schoon(in.Plaats, maxPlaats, false), Beheer: baas, ip: ipVan(r),
		}
		if b.Tekst == "" || b.Naam == "" || (b.Rubriek != "" && !rubrieken[b.Rubriek]) || len(in.Sleutel) < 16 || len(in.Sleutel) > 128 {
			weiger(w, http.StatusBadRequest, "ongeldig")
			return
		}
		if b.Rubriek == "" {
			b.Plaats = ""
		}
		b.sleutel = sha256.Sum256([]byte(in.Sleutel))
		id, ok := d.plaats(b)
		if !ok {
			weiger(w, http.StatusConflict, "prikbord-vol")
			return
		}
		antwoord(w, http.StatusOK, map[string]uint64{"id": id})
	case "naam":
		var in struct{ Sessie, Naam string }
		if !lees(w, r, &in) {
			return
		}
		if !d.zetNaam(in.Sessie, schoon(in.Naam, maxNaam, false)) {
			weiger(w, http.StatusNotFound, "sessie")
			return
		}
		antwoord(w, http.StatusOK, map[string]bool{"ok": true})
	case "wis":
		var in struct {
			ID      uint64
			Sleutel string
		}
		if !lees(w, r, &in) {
			return
		}
		if !d.wis(in.ID, sha256.Sum256([]byte(in.Sleutel)), baas) {
			weiger(w, http.StatusForbidden, "niet-toegestaan")
			return
		}
		antwoord(w, http.StatusOK, map[string]bool{"ok": true})
	case "leeg":
		var in struct{}
		if !lees(w, r, &in) {
			return
		}
		if !baas {
			weiger(w, http.StatusForbidden, "niet-toegestaan")
			return
		}
		d.leeg()
		antwoord(w, http.StatusOK, map[string]bool{"ok": true})
	default:
		weiger(w, http.StatusNotFound, "onbekend")
	}
}

// ---------- Berichten ----------

func (d *berichtendienst) plaats(b bericht) (uint64, bool) {
	d.mu.Lock()
	defer d.mu.Unlock()
	if b.Rubriek != "" {
		van := 0
		for _, x := range d.bord {
			if x.ip == b.ip {
				van++
			}
		}
		if van >= maxBordPerIP {
			return 0, false
		}
	}
	b.ID = d.volgend
	d.volgend++
	if b.Rubriek == "" {
		d.chat = voegToe(d.chat, b, maxChat)
	} else {
		d.bord = voegToe(d.bord, b, maxBord)
	}
	d.zend(map[string]any{"soort": "bericht", "bericht": b})
	d.markeer()
	return b.ID, true
}

// voegToe houdt de lijst op max; de pagina past dezelfde grens zelf toe.
func voegToe(l []bericht, b bericht, max int) []bericht {
	l = append(l, b)
	if len(l) > max {
		l = append([]bericht(nil), l[len(l)-max:]...)
	}
	return l
}

func (d *berichtendienst) wis(id uint64, sleutel [32]byte, baas bool) bool {
	d.mu.Lock()
	defer d.mu.Unlock()
	for _, l := range []*[]bericht{&d.chat, &d.bord} {
		for i, b := range *l {
			if b.ID != id {
				continue
			}
			if !baas && subtle.ConstantTimeCompare(b.sleutel[:], sleutel[:]) != 1 {
				return false
			}
			*l = append((*l)[:i:i], (*l)[i+1:]...)
			d.zend(map[string]any{"soort": "weg", "id": id})
			d.markeer()
			return true
		}
	}
	return false
}

func (d *berichtendienst) leeg() {
	d.mu.Lock()
	defer d.mu.Unlock()
	d.chat, d.bord = nil, nil
	d.zend(map[string]any{"soort": "leeg"})
	d.markeer()
}

// ---------- Stroom en aanwezigheid ----------

// zend vraagt dat d.mu vast is.
func (d *berichtendienst) zend(v any) {
	data, err := json.Marshal(v)
	if err != nil {
		return
	}
	for s := range d.stromen {
		s.duw(data)
	}
}

// duw wacht nooit: wie niet kan volgen, wordt losgekoppeld en krijgt bij het
// opnieuw verbinden de volledige stand.
func (s *stroom) duw(data []byte) {
	select {
	case s.uit <- data:
	default:
		select {
		case <-s.weg:
		default:
			close(s.weg)
		}
	}
}

// aanwezig vraagt dat d.mu vast is.
func (d *berichtendienst) aanwezig() map[string]any {
	namen := []string{}
	for s := range d.stromen {
		if s.naam != "" {
			namen = append(namen, s.naam)
		}
	}
	sort.Strings(namen)
	return map[string]any{"soort": "aanwezig", "namen": namen, "aantal": len(d.stromen)}
}

func (d *berichtendienst) zetNaam(sessie, naam string) bool {
	d.mu.Lock()
	defer d.mu.Unlock()
	for s := range d.stromen {
		if subtle.ConstantTimeCompare([]byte(s.sessie), []byte(sessie)) == 1 {
			if s.naam != naam {
				s.naam = naam
				d.zend(d.aanwezig())
			}
			return true
		}
	}
	return false
}

func (d *berichtendienst) meldAan(ip string) *stroom {
	d.mu.Lock()
	defer d.mu.Unlock()
	van := 0
	for s := range d.stromen {
		if s.ip == ip {
			van++
		}
	}
	if len(d.stromen) >= maxStromen || van >= maxStromenPerIP {
		return nil
	}
	s := &stroom{sessie: willekeurig(), ip: ip, uit: make(chan []byte, 64), weg: make(chan struct{})}
	d.stromen[s] = struct{}{}
	begin, err := json.Marshal(map[string]any{
		"soort": "begin", "sessie": s.sessie, "reeks": d.reeks,
		"chat": append([]bericht{}, d.chat...), "bord": append([]bericht{}, d.bord...),
	})
	if err == nil {
		s.duw(begin)
	}
	d.zend(d.aanwezig())
	return s
}

func (d *berichtendienst) meldAf(s *stroom) {
	d.mu.Lock()
	defer d.mu.Unlock()
	delete(d.stromen, s)
	d.zend(d.aanwezig())
}

func (d *berichtendienst) stuurStroom(w http.ResponseWriter, r *http.Request) {
	s := d.meldAan(ipVan(r))
	if s == nil {
		w.Header().Set("Retry-After", "10")
		weiger(w, http.StatusServiceUnavailable, "vol")
		return
	}
	defer d.meldAf(s)

	w.Header().Set("Content-Type", "text/event-stream")
	rc := http.NewResponseController(w)
	schrijf := func(tekst string) bool {
		_ = rc.SetWriteDeadline(time.Now().Add(schrijfTijd))
		if _, err := io.WriteString(w, tekst); err != nil {
			return false
		}
		return rc.Flush() == nil
	}
	if !schrijf("retry: 3000\n\n") {
		return
	}
	klok := time.NewTicker(hartslag)
	defer klok.Stop()
	for {
		ok := true
		select {
		case data := <-s.uit:
			ok = schrijf("data: " + string(data) + "\n\n")
		case <-klok.C:
			ok = schrijf(": \n\n")
		case <-s.weg:
			ok = false
		case <-r.Context().Done():
			ok = false
		case <-d.dicht:
			ok = false
		}
		if !ok {
			return
		}
	}
}

// ---------- Bewaren (alleen met --berichten-bewaren) ----------

type bewaardBericht struct {
	bericht
	Sleutel string `json:"sleutel"`
}

type bewaardeStand struct {
	Versie  int              `json:"versie"`
	Reeks   string           `json:"reeks"`
	Volgend uint64           `json:"volgend"`
	Chat    []bewaardBericht `json:"chat"`
	Bord    []bewaardBericht `json:"bord"`
}

// bewaarIn leest een eerder bestand en houdt het voortaan bij. Het bestand mag
// niet in de map met de site staan: dan zou iedereen het kunnen ophalen.
func (d *berichtendienst) bewaarIn(pad, siteMap string) error {
	abs, err := filepath.Abs(pad)
	if err != nil {
		return err
	}
	map_, err := filepath.EvalSymlinks(filepath.Dir(abs))
	if err != nil {
		return fmt.Errorf("de map voor --berichten-bewaren bestaat niet: %s", filepath.Dir(abs))
	}
	abs = filepath.Join(map_, filepath.Base(abs))
	site := siteMap
	if echt, err := filepath.EvalSymlinks(siteMap); err == nil {
		site = echt
	}
	if rel, err := filepath.Rel(site, abs); err == nil && rel != ".." && !strings.HasPrefix(rel, ".."+string(filepath.Separator)) {
		return errors.New("--berichten-bewaren mag niet in de map met de site staan: iedereen op het netwerk zou het bestand kunnen lezen")
	}

	inhoud, err := os.ReadFile(abs)
	switch {
	case errors.Is(err, os.ErrNotExist):
	case err != nil:
		return err
	default:
		var st bewaardeStand
		if err := json.Unmarshal(inhoud, &st); err != nil || st.Versie != 1 {
			return fmt.Errorf("%s is geen berichtenbestand van PlanB72; kies een andere naam", abs)
		}
		d.reeks, d.volgend = st.Reeks, max(st.Volgend, 1)
		d.chat, d.bord = terug(st.Chat, maxChat, &d.volgend), terug(st.Bord, maxBord, &d.volgend)
	}
	d.bewaarPad = abs
	// Meteen proberen te schrijven, zodat een fout nu blijkt en niet later.
	if err := d.bewaar(); err != nil {
		return fmt.Errorf("kan %s niet schrijven: %v", abs, err)
	}
	return nil
}

func terug(l []bewaardBericht, max int, volgend *uint64) []bericht {
	if len(l) > max {
		l = l[len(l)-max:]
	}
	uit := make([]bericht, 0, len(l))
	for _, x := range l {
		b := x.bericht
		if k, err := hex.DecodeString(x.Sleutel); err == nil {
			copy(b.sleutel[:], k)
		}
		if b.ID >= *volgend {
			*volgend = b.ID + 1
		}
		uit = append(uit, b)
	}
	return uit
}

// markeer vraagt een bewaarbeurt aan, zonder te wachten.
func (d *berichtendienst) markeer() {
	select {
	case d.vuil <- struct{}{}:
	default:
	}
}

func (d *berichtendienst) bewaar() error {
	if d.bewaarPad == "" {
		return nil
	}
	d.bewaarMu.Lock()
	defer d.bewaarMu.Unlock()
	heen := func(l []bericht) []bewaardBericht {
		uit := make([]bewaardBericht, 0, len(l))
		for _, b := range l {
			uit = append(uit, bewaardBericht{b, hex.EncodeToString(b.sleutel[:])})
		}
		return uit
	}
	d.mu.Lock()
	st := bewaardeStand{Versie: 1, Reeks: d.reeks, Volgend: d.volgend, Chat: heen(d.chat), Bord: heen(d.bord)}
	d.mu.Unlock()
	data, err := json.MarshalIndent(st, "", " ")
	if err != nil {
		return err
	}
	// Eerst naast het bestand schrijven, dan hernoemen: nooit een half bestand.
	tijdelijk := d.bewaarPad + ".nieuw"
	if err := os.WriteFile(tijdelijk, data, 0o600); err != nil {
		return err
	}
	return os.Rename(tijdelijk, d.bewaarPad)
}

// bewaarLus schrijft wijzigingen gebundeld weg tot de dienst sluit.
func (d *berichtendienst) bewaarLus(meld func(error)) {
	if d.bewaarPad == "" {
		return
	}
	for {
		select {
		case <-d.dicht:
			return
		case <-d.vuil:
		}
		select {
		case <-d.dicht:
			return
		case <-time.After(bewaarWachte):
		}
		if err := d.bewaar(); err != nil {
			meld(err)
		}
	}
}
