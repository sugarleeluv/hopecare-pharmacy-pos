# HopeCare Apotek — Clay-3D Design System (`DESIGN.md`)

> Single source of truth for the HopeCare Apotek Clay-3D landing page and public storefront visual language. Derived from the Clay-3D pharmacy reference and built on Next.js 15, Tailwind CSS, Framer Motion, and Lucide React.

---

## 1. Visual Direction & Principles
- **Aesthetic:** Tactile Clay-3D Pharmacy — friendly, sculpted 3D clay pharmacy objects set against an airy sky-to-royal-blue landscape, paired with a crisp white rounded content sheet (`rounded-t-[28px]`) and soft elevated Bento cards.
- **Clarity & Trust:** Clinical accuracy meets approachable warmth. Real branch addresses, real operational hours (`08:00 - 21:00 WIB`), real BPOM/CDOB/Kemenkes RI credentials, and live open/closed branch status synced with `/admin`.
- **Restraint:** Zero catalog clutter on `/` (product catalog lives on `/katalog`), zero neon/purple glow slop, and zero nested borders. Hierarchy is driven by spacing (4pt/8pt scale) and tonal surface contrast.

---

## 2. Color Tokens (3-Layer OKLCH + Hex Fallback)

| Token | Light Mode | Dark Mode | Usage |
| :--- | :--- | :--- | :--- |
| `--surface-canvas` | `#F3F6FB` / `oklch(0.97 0.008 250)` | `#0A0F1C` / `oklch(0.14 0.025 260)` | Page background & footer |
| `--surface-card` | `#FFFFFF` / `oklch(1 0 0)` | `#11192B` / `oklch(0.19 0.03 260)` | Rounded sheet, Bento cards, Branch cards |
| `--surface-subtle` | `#EBF1FA` / `oklch(0.94 0.015 250)` | `#192338` / `oklch(0.24 0.035 260)` | Pill controls, icon wells, subtle hover fills |
| `--hero-blue-base` | `#0B3D91` / `oklch(0.37 0.16 260)` | `#071633` / `oklch(0.20 0.07 260)` | Full-bleed hero base & diorama bottom blend |
| `--text-primary` | `#0F172A` / `oklch(0.18 0.02 260)` | `#F1F5F9` / `oklch(0.96 0.008 250)` | Headings, primary labels |
| `--text-secondary` | `#475569` / `oklch(0.45 0.02 260)` | `#94A3B8` / `oklch(0.75 0.02 255)` | Body copy, addresses, descriptions |
| `--action-primary` | `#0B57D0` / `oklch(0.50 0.21 260)` | `#3B82F6` / `oklch(0.65 0.19 255)` | Active links, focus rings, accents |
| `--border-control` | `#94A3B8` / `oklch(0.70 0.02 255)` | `#475569` / `oklch(0.50 0.03 255)` | Input/button borders (`>= 3:1` WCAG AA) |

---

## 3. Typography & Layout Grid
- **Font Stack:** `Plus Jakarta Sans` + `Inter` loaded via `next/font/google` (`display: "swap"`).
- **Numeric Precision:** `tabular-nums` on all hours (`08:00 - 21:00 WIB`), SIA, SIPA, and phone/WhatsApp numbers.
- **Scale:**
  - Hero `<h1>`: `text-4xl sm:text-5xl lg:text-[56px] font-extrabold tracking-[-0.03em] leading-[1.08]`
  - Section `<h2>`: `text-2xl sm:text-3xl font-extrabold tracking-tight`
  - Bento Card `<h3>`: `text-lg sm:text-xl font-bold leading-snug`
  - Body: `text-sm sm:text-base leading-relaxed` (`line-height >= 1.5`, WCAG 1.4.12 safe)
- **Container & Grid:** `max-w-7xl mx-auto px-4 sm:px-6 lg:px-8` (12-column responsive grid, 4pt/8pt spacing scale).

---

## 4. Landing Page Architecture (`/`)
1. **Floating Pill Navbar (`CustomerNavbar.tsx`):**
   - Single-row glass pill (`rounded-full`, `h-14`, `backdrop-blur-xl`) floating over the sky band of the Hero on `/`, and sticky on inner pages.
   - Left: Logo HopeCare + 4 links (`Katalog`, `Cabang`, `Lacak`, `Konsultasi`).
   - Right: `⌘K` search modal trigger, Branch selector (`Semarang Tengah`, `Banyumanik`, `Yogyakarta`), Light/Dark toggle, Cart counter, `Masuk` / Account menu, `Unggah Resep` primary pill.
2. **Full-Bleed 3D Clay Hero (`StorefrontView.tsx`):**
   - Upper diorama stage (`/images/hero-clay-light.webp` & `/images/hero-clay-dark.webp`) with poster/CSS fallback and `priority` loading (`LCP <= 2.5s`, `CLS <= 0.1`).
   - Lower 2-column asymmetric band (`lg:grid-cols-12`):
     - Left (`lg:col-span-7`): Operational status badge (icon + text) & `"Apotek terpercaya untuk keluarga Anda."`
     - Right (`lg:col-span-5`): Subtext + 2 aligned pill buttons (`Belanja Obat ->` & `Unggah Resep ->`).
3. **Rounded Content Sheet (`-mt-8 rounded-t-[28px]`):**
   - **Trust Strip:** `"Dipercaya keluarga di Yogyakarta & Semarang. Resmi BPOM, berstandar CDOB & Kemenkes RI."`
   - **4-Card Bento Grid (`grid-cols-1 md:grid-cols-2 gap-5`):**
     1. *Tebus Resep Online* -> triggers `openRxModal(null)`
     2. *Konsultasi Apoteker* -> triggers `openChat("pharmacist_live")`
     3. *Katalog Obat & Vitamin* -> routes to `/katalog`
     4. *Lacak Pengiriman* -> routes to `/pesanan`
   - **3 Branch Cards (`Cabang Terdekat Kami`, `grid-cols-1 md:grid-cols-3 gap-5`):**
     - Semarang Tengah (`SMG`), Banyumanik (`BYM`), Yogyakarta (`YK`) — real DB addresses, live `Buka`/`Tutup` badge, `08:00 - 21:00 WIB`, and direct `Google Maps` external button.
4. **Adaptive 4-Column Footer & Floating `Tanya Apoteker & AI` Pill.**

---

## 5. Motion & Accessibility (WCAG 2.2 AA)
- **Motion:** Wrapped in `<MotionConfig reducedMotion="user">` (`AppShell.tsx`). Bento cards use subtle hover lift (`y: -4`, `duration: 0.18s`) and gentle vertical float (`y: [0, -5, 0]`, `4.8s ease-in-out`) on the 3D clay spot illustrations.
- **Accessibility:**
  - Contrast `>= 4.5:1` for normal text, `>= 3:1` for large text & control boundaries in Light & Dark modes.
  - `scroll-padding-top: 96px` on `html` (WCAG 2.4.11 Focus Not Obscured).
  - Minimum `40px–44px` interactive hit targets with visible focus rings (`outline: 2px solid var(--focus-ring)`).
  - Status badges pair icons with text labels (WCAG 1.4.1 — never color alone).
