# CertGen — Project Reference

## What this is
A single-page web app for generating print-ready certificates for events. No build step, no backend, no framework — pure HTML, CSS, and vanilla JS. Everything runs in the browser.

## Files
| File | Purpose |
|---|---|
| `index.html` | App shell, modal markup, off-screen certificate template |
| `styles.css` | All styling — two-panel layout, modal, certificate, responsive |
| `app.js` | All logic — state, storage, rendering, CSV parsing, PDF+ZIP generation |

## Tech (all via CDN, no install)
| Library | Version | CDN | Purpose |
|---|---|---|---|
| PapaParse | 5.4.1 | jsdelivr | CSV parsing |
| jsPDF | 2.5.1 | jsdelivr | PDF creation |
| html2canvas | 1.4.1 | jsdelivr | Renders HTML certificate → canvas |
| JSZip | 3.10.1 | jsdelivr | Bundles PDFs into a ZIP |
| FileSaver.js | 2.0.5 | jsdelivr | Triggers ZIP download |
| Inter | — | Google Fonts | UI font |
| Playfair Display | — | Google Fonts | Certificate font |

## Data model
```js
Event {
  id:            string,   // crypto.randomUUID()
  name:          string,
  description:   string,
  startDate:     string,   // "YYYY-MM-DD"
  endDate:       string,   // "YYYY-MM-DD"
  certTitle:     string,   // e.g. "Participation", "Achievement"
  organizerName: string,
  logo:          string | null,  // base64 dataURL
  participants:  string[],       // names from CSV
  createdAt:     number,         // Date.now()
}
```
Persisted to `localStorage` under key `certgen_v1`.

## Certificate design
- **Style:** Elegant Classic — gold double border, corner ornaments, cream background (#FFFEF7)
- **Font:** Playfair Display (serif) throughout
- **Colors:** `#B8860B` (gold), `#D4A017` (gold light), `#2C1A07` (dark brown text)
- **Dimensions:** 1122 × 794 px (A4 landscape at 96 dpi)
- **Generation:** html2canvas (scale:2) → jsPDF landscape → JSZip → FileSaver download

## Layout & UX decisions
- **Two-panel:** 272px dark sidebar (event list) + flexible main panel
- **Color palette:** Slate-900 sidebar, amber/gold accents, white cards
- **Certificate title** is per-event customizable (not fixed to "Participation")
- **Logo + organizer name** both appear on certificates
- **Dummy seed data** auto-loads on first visit (3 events) — see `SEED` array in `app.js`
- **Mobile:** sidebar becomes a slide-in drawer, triggered by hamburger button

## CSV format
- One participant name per row
- First column is used — all other columns ignored
- Whitespace trimmed, duplicates removed
- PapaParse called with `{ skipEmptyLines: true }`

## Generation flow (app.js → `startGeneration`)
1. `document.fonts.ready` — wait for Playfair Display to load
2. Loop participants sequentially (same DOM element reused):
   - `setCertData(ev, name)` — update certificate DOM
   - `requestAnimationFrame` × 2 — let browser paint
   - `html2canvas(certEl, { scale:2 })` → canvas
   - `new jsPDF(...)` + `pdf.addImage(...)` → PDF arraybuffer
   - `zip.file(name, arraybuffer)`
3. `zip.generateAsync({ type:'blob' })` → `saveAs(blob, filename)`

## Key CSS variables
```css
--gold: #B8860B     /* primary accent */
--gold-lt: #D4A017  /* hover state */
--gold-pale: #FBF5E6 /* backgrounds */
--sidebar-w: 272px
--s900: #0F172A     /* sidebar bg */
```

## User preferences (confirmed)
- Layout: two-panel
- Certificate style: Elegant Classic (gold border, serif)
- Certificate title: per-event customizable
- Branding: logo upload + organizer name on each certificate

## How to run
Open `index.html` directly in a browser — no server needed.
