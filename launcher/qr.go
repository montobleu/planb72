package main

// Kleine QR-generator voor het adres in de console: alleen bytes, foutcorrectie
// M, versie 1 tot 10 (hoogstens 213 bytes) en een vast masker. De website heeft
// een volledige generator in site/src/lib/qr.ts; de test vergelijkt beide.

import (
	"errors"
	"strings"
)

var (
	qrEC      = [11]int{0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26}
	qrBlokken = [11]int{0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5}
)

func qrRuw(v int) int {
	n := (16*v+128)*v + 64
	if v >= 2 {
		u := v/7 + 2
		n -= (25*u-10)*u - 55
		if v >= 7 {
			n -= 36
		}
	}
	return n
}

func qrMaal(x, y int) int {
	z := 0
	for i := 7; i >= 0; i-- {
		z = (z << 1) ^ ((z >> 7) * 0x11d)
		z ^= ((y >> i) & 1) * x
	}
	return z
}

func qrRest(data []int, graad int) []int {
	deler := make([]int, graad)
	deler[graad-1] = 1
	wortel := 1
	for range graad {
		for j := range deler {
			deler[j] = qrMaal(deler[j], wortel)
			if j+1 < graad {
				deler[j] ^= deler[j+1]
			}
		}
		wortel = qrMaal(wortel, 2)
	}
	rest := make([]int, graad)
	for _, b := range data {
		f := b ^ rest[0]
		copy(rest, rest[1:])
		rest[graad-1] = 0
		for i, c := range deler {
			rest[i] ^= qrMaal(c, f)
		}
	}
	return rest
}

// qrMatrix geeft de vakjes (true = zwart), zonder witte rand.
func qrMatrix(tekst string) ([][]bool, error) {
	v, teller := 0, 8
	for k := 1; k <= 10; k++ {
		if k == 10 {
			teller = 16
		}
		if 4+teller+8*len(tekst) <= (qrRuw(k)/8-qrEC[k]*qrBlokken[k])*8 {
			v = k
			break
		}
	}
	if v == 0 {
		return nil, errors.New("tekst te lang voor deze QR-code")
	}
	ruw, ec, blokken := qrRuw(v)/8, qrEC[v], qrBlokken[v]
	ruimte := (ruw - ec*blokken) * 8

	var bits []int
	duw := func(waarde, lengte int) {
		for i := lengte - 1; i >= 0; i-- {
			bits = append(bits, (waarde>>i)&1)
		}
	}
	duw(4, 4)
	duw(len(tekst), teller)
	for i := range len(tekst) {
		duw(int(tekst[i]), 8)
	}
	duw(0, min(4, ruimte-len(bits)))
	duw(0, (8-len(bits)%8)%8)
	for vul := 0xec; len(bits) < ruimte; vul ^= 0xec ^ 0x11 {
		duw(vul, 8)
	}
	data := make([]int, ruimte/8)
	for i, b := range bits {
		data[i/8] = data[i/8]<<1 | b
	}

	kort, korte := ruw/blokken-ec, blokken-ruw%blokken
	var stukken, rest [][]int
	for i, k := 0, 0; i < blokken; i++ {
		n := kort
		if i >= korte {
			n++
		}
		stukken = append(stukken, data[k:k+n])
		rest = append(rest, qrRest(data[k:k+n], ec))
		k += n
	}
	var woorden []int
	for i := 0; i <= kort; i++ {
		for _, s := range stukken {
			if i < len(s) {
				woorden = append(woorden, s[i])
			}
		}
	}
	for i := range ec {
		for _, r := range rest {
			woorden = append(woorden, r[i])
		}
	}

	maat := v*4 + 17
	m, vast := make([][]bool, maat), make([][]bool, maat)
	for i := range m {
		m[i], vast[i] = make([]bool, maat), make([]bool, maat)
	}
	zet := func(x, y int, aan bool) { m[y][x], vast[y][x] = aan, true }
	ver := func(dx, dy int) int { return max(dx, -dx, dy, -dy) }
	for i := range maat {
		zet(6, i, i%2 == 0)
		zet(i, 6, i%2 == 0)
	}
	for _, c := range [][2]int{{3, 3}, {maat - 4, 3}, {3, maat - 4}} {
		for dy := -4; dy <= 4; dy++ {
			for dx := -4; dx <= 4; dx++ {
				x, y, d := c[0]+dx, c[1]+dy, ver(dx, dy)
				if x >= 0 && x < maat && y >= 0 && y < maat {
					zet(x, y, d != 2 && d != 4)
				}
			}
		}
	}
	var plekken []int
	if v >= 2 {
		plekken = []int{6, maat - 7}
		if v >= 7 {
			plekken = []int{6, (maat - 1) / 2, maat - 7}
		}
	}
	for i, cx := range plekken {
		for j, cy := range plekken {
			l := len(plekken) - 1
			if (i == 0 && j == 0) || (i == 0 && j == l) || (i == l && j == 0) {
				continue
			}
			for dy := -2; dy <= 2; dy++ {
				for dx := -2; dx <= 2; dx++ {
					zet(cx+dx, cy+dy, ver(dx, dy) != 1)
				}
			}
		}
	}
	// Formaat: niveau M (bits 00) en masker 0, met foutcorrectie en vast patroon.
	const formaat = 0x5412
	bit := func(i int) bool { return formaat>>i&1 == 1 }
	for i := 0; i <= 5; i++ {
		zet(8, i, bit(i))
	}
	zet(8, 7, bit(6))
	zet(8, 8, bit(7))
	zet(7, 8, bit(8))
	for i := 9; i < 15; i++ {
		zet(14-i, 8, bit(i))
	}
	for i := range 8 {
		zet(maat-1-i, 8, bit(i))
	}
	for i := 8; i < 15; i++ {
		zet(8, maat-15+i, bit(i))
	}
	zet(8, maat-8, true)
	if v >= 7 {
		r := v
		for range 12 {
			r = (r << 1) ^ ((r >> 11) * 0x1f25)
		}
		b := v<<12 | r
		for i := range 18 {
			aan := b>>i&1 == 1
			zet(maat-11+i%3, i/3, aan)
			zet(i/3, maat-11+i%3, aan)
		}
	}
	i := 0
	for rechts := maat - 1; rechts >= 1; rechts -= 2 {
		if rechts == 6 {
			rechts = 5
		}
		for stap := range maat {
			y := stap
			if (rechts+1)&2 == 0 {
				y = maat - 1 - stap
			}
			for _, x := range []int{rechts, rechts - 1} {
				if vast[y][x] {
					continue
				}
				if i < len(woorden)*8 {
					m[y][x] = woorden[i/8]>>(7-i%8)&1 == 1
					i++
				}
				if (x+y)%2 == 0 {
					m[y][x] = !m[y][x]
				}
			}
		}
	}
	return m, nil
}

// qrConsole tekent de code met halve blokken, twee rijen per regel. Met kleur
// is ze altijd zwart op wit; zonder kleur zijn de witte vakjes gevuld, wat
// klopt in een venster met donkere achtergrond (de oude Windows-console).
func qrConsole(tekst string, kleur bool) string {
	m, err := qrMatrix(tekst)
	if err != nil {
		return ""
	}
	const rand = 2 // vakjes; het venster zelf geeft de rest van de rand
	vol := func(x, y int) bool {
		x, y = x-rand, y-rand
		zwart := y >= 0 && y < len(m) && x >= 0 && x < len(m) && m[y][x]
		return zwart == kleur
	}
	var b strings.Builder
	n := len(m) + 2*rand
	for y := 0; y < n; y += 2 {
		b.WriteString("  ")
		if kleur {
			b.WriteString("\x1b[30;107m")
		}
		for x := range n {
			boven, onder := vol(x, y), y+1 < n && vol(x, y+1)
			switch {
			case boven && onder:
				b.WriteRune('█')
			case boven:
				b.WriteRune('▀')
			case onder:
				b.WriteRune('▄')
			default:
				b.WriteByte(' ')
			}
		}
		if kleur {
			b.WriteString("\x1b[0m")
		}
		b.WriteByte('\n')
	}
	return b.String()
}
