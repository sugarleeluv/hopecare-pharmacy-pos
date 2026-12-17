---
name: Clinical Clarity
version: '2.0'
brand: HOPECARE APOTEK
domain: Multi-Branch Digital Pharmacy, Tele-Pharmacy & Perpetual Accounting POS
accessibilityTarget: WCAG 2.2 AA (4.5:1 normal text, 3:1 large text/UI/focus)
colors:
  # Brand Anchors
  navy-900: '#0B2545'       # Deep Navy: primary headings, structural chrome, POS sidebar, high-contrast ink on Cyan CTA (15.39:1 on #FFFFFF)
  navy-800: '#0A4D7C'       # Ocean Blue: hover state for Deep Navy buttons, tabular emphasis (8.88:1 on #FFFFFF)
  royal-600: '#0077B6'      # Royal Blue: secondary actions, active nav borders, progressive highlights (4.87:1 on #FFFFFF)
  royal-700: '#005F94'      # Royal Blue Hover/Text: high-contrast link/border hover (6.85:1 on #FFFFFF)
  cyan-500: '#00B4D8'       # Primary Cyan CTA: interactive trigger paired ONLY with #0B2545 text (6.24:1)
  cyan-400: '#22C6E5'       # Primary Cyan Hover: paired with #0B2545 text (7.53:1)

  # Tonal Surfaces (60-30-10 Calm Clinical Hierarchy)
  canvas-base: '#FFFFFF'    # Pure white root canvas, modals, POS inputs, primary data tables
  surface-tint: '#F4F9FC'   # Soft clinical blue tint for alternating sections, cart/POS summaries, system chat bubbles
  surface-muted: '#E8F2F8'  # Subtle elevated container for active filter bars & secondary table headers
  border-subtle: '#E2E8F0'  # Default 1px structural card & table divider
  border-strong: '#CBD5E1'  # Input field & interactive control resting border

  # Typography Ink
  ink-primary: '#0B2545'    # Display & section headings
  ink-body: '#1E293B'       # Primary body copy & clinical instructions (13.79:1 on #F4F9FC)
  ink-secondary: '#475569'  # Supporting metadata, timestamps, branch addresses (7.58:1 on #FFFFFF)
  ink-muted: '#64748B'      # Placeholders & subtle captions — minimum passing gray on #FFFFFF (4.76:1)

  # Semantic Clinical & Accounting States (Accessible Text + Tint Pairs >= 5.2:1)
  success-text: '#047857'   # In-stock, BPOM Bebas, balanced journal, branch open (5.21:1 on #ECFDF5)
  success-bg: '#ECFDF5'
  success-accent: '#06D6A0' # Live indicator dots & border accents ONLY (never pair with white text)
  warning-text: '#92400E'   # Low stock, scheduled order, pending verification (6.37:1 on #FEF3C7)
  warning-bg: '#FEF3C7'
  warning-accent: '#FFB703' # Indicator dots & chart accents ONLY (never pair with white text)
  danger-text: '#B91C1C'    # Hard prescription (Rx), expired/out-of-stock, unbalanced ledger, destructive actions (5.30:1 on #FEE2E2)
  danger-bg: '#FEE2E2'
  danger-accent: '#E63946'
  info-text: '#005F94'      # Bebas Terbatas, digital bank/QRIS channels (6.85:1 on #E0F2FE)
  info-bg: '#E0F2FE'

typography:
  font-sans: Inter, system-ui, -apple-system, sans-serif
  font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace
  numeric-variant: tabular-nums
  headline-xl: { size: 40px, weight: 700, lineHeight: 48px, letterSpacing: -0.02em }
  headline-xl-mobile: { size: 30px, weight: 700, lineHeight: 38px, letterSpacing: -0.02em }
  headline-lg: { size: 32px, weight: 700, lineHeight: 40px, letterSpacing: -0.015em }
  headline-md: { size: 24px, weight: 600, lineHeight: 32px, letterSpacing: -0.01em }
  headline-sm: { size: 20px, weight: 600, lineHeight: 28px }
  title-md: { size: 16px, weight: 600, lineHeight: 24px }
  title-sm: { size: 14px, weight: 600, lineHeight: 20px }
  body-lg: { size: 16px, weight: 400, lineHeight: 24px }
  body-md: { size: 14px, weight: 400, lineHeight: 20px }
  body-sm: { size: 12px, weight: 400, lineHeight: 16px, letterSpacing: 0.01em }
  label-md: { size: 12px, weight: 600, lineHeight: 16px, letterSpacing: 0.01em }
  label-sm: { size: 11px, weight: 600, lineHeight: 14px, letterSpacing: 0.015em }

rounded:
  xs: 0.25rem     # 4px: checkboxes, dense table tags
  sm: 0.5rem      # 8px: inputs, compact POS buttons
  md: 0.75rem     # 12px: form cards, dropdown panels
  lg: 1rem        # 16px: storefront cards, modals, drawers
  xl: 1.5rem      # 24px: hero container
  full: 9999px    # pill CTAs, BPOM/status chips, floating launcher

spacing:
  # 8pt base rhythm with 4pt micro-step
  space-xs: 0.25rem   # 4px
  space-sm: 0.5rem    # 8px
  space-md: 1rem      # 16px
  space-lg: 1.5rem    # 24px
  space-xl: 2.5rem    # 40px
  storefront-gutter: 1.5rem
  pos-dense-gutter: 1rem

motion:
  duration-instant: 120ms   # button press, POS quantity step
  duration-fast: 150ms      # hover state, border/color transition
  duration-modal: 220ms     # drawer & modal enter
  duration-exit: 160ms      # exit faster than enter
  easing-standard: cubic-bezier(0.22, 1, 0.36, 1)
  reduced-motion: honor '@media (prefers-reduced-motion: reduce)'

zIndex:
  sticky-header: 40
  floating-assistant: 50
  drawer: 60
  modal-backdrop: 70
  modal-nested: 80
  toast-alert: 90
---

## Brand & Style
**Clinical Clarity v2.0** defines the visual and interaction system for **HOPECARE APOTEK** across two distinct surfaces:
1. **Patient Storefront & Tele-Pharmacy:** Calm, trustworthy, high-clarity browsing, symptom search, and pharmacist verification without promotional clutter.
2. **Internal Operations Portal (POS, Inventory, Accounting):** High-density, fatigue-free workspaces engineered for speed, numerical precision (`tabular-nums`), and zero misreads on drug classifications or financial ledgers.

### Aesthetic Philosophy
The system combines **Modern Corporate Authority** (`#0B2545`) with **Tonal Healthcare Minimalism** (`#F4F9FC` / `#FFFFFF`). Avoid AI-slop gradients (neon/purple/pink) or ungrounded glassmorphism. Depth comes from crisp 1px borders (`#E2E8F0`) and subtle Navy-tinted elevation rather than heavy drop shadows.

### Non-Negotiable Pharmacy & UX Rules
- **No Color-Only Indicators:** Drug classifications, stock alerts, branch status, and journal balance checks must always combine **color + icon/glyph + explicit text label** (e.g., red dot with `K` + `Obat Keras (Rx)`).
- **Zero Critical Text Truncation:** Never truncate medication names, active ingredients, dosage instructions (*aturan pakai*), expiry dates, batch numbers, or error messages behind single-line ellipsis without an inline wrap or full-detail view.
- **Vector Icons Only:** Use a consistent stroke icon family (`lucide-react` at `1.75px–2px` stroke); never use emojis in navigation, badges, or clinical labels. Mark decorative icons beside visible text with `aria-hidden="true"`.

---

## Colors & WCAG Contrast Discipline

### Surface & Brand Hierarchy
- **Canvas Base (`#FFFFFF`):** Root application canvas, active modals, data tables, and input controls.
- **Surface Tint (`#F4F9FC`):** Alternating page bands, POS order baskets, chat system bubbles, and summary strips.
- **Deep Navy (`#0B2545`):** Primary headings, persistent admin POS sidebar, table headers, and **ink color on Cyan CTAs**.
- **Royal Blue (`#0077B6` / hover `#005F94`):** Secondary outline buttons, active tab indicators, links, and active input focus rings.
- **Primary Cyan (`#00B4D8` / hover `#22C6E5`):** Reserved exclusively for primary triggers (**Bayar Sekarang**, **Checkout**, **Bayar POS**, **Chatbot FAB**).

> **Critical Contrast Rule:** Never place `#FFFFFF` text on `#00B4D8` (`2.46:1`, fails WCAG AA). Always pair `#00B4D8` backgrounds with **Deep Navy (`#0B2545`)** text (`6.24:1` resting, `7.53:1` hover `#22C6E5`), or use **Deep Navy (`#0B2545`)** background with **`#FFFFFF`** text (`15.39:1`) for authority CTAs.

### Verified Functional & BPOM Status Pairs
- **Obat Bebas / In-Stock / Open / Balanced:** `#ECFDF5` background + `#047857` text (`5.21:1`) + green indicator dot (`#06D6A0`).
- **Bebas Terbatas / Digital Transfer:** `#E0F2FE` background + `#005F94` text (`6.85:1`) + blue dot (`#0077B6`).
- **Caution / Low Stock / Scheduled Order:** `#FEF3C7` background + `#92400E` text (`6.37:1`) + amber clock/warning icon.
- **Obat Keras (Rx) / Out-of-Stock / Unbalanced / Destructive:** `#FEE2E2` background + `#B91C1C` text (`5.30:1`) + red `K` badge or alert icon.

---

## Typography & Numerical Precision
- **Primary Font:** `Inter` across all viewports (`font-feature-settings: "cv02", "cv03", "cv04", "cv11"` when supported).
- **Mandatory `tabular-nums`:** Every price (`Rp`), stock quantity, SKU, COA account code, debit/credit column, invoice number, and countdown/clock MUST apply `font-variant-numeric: tabular-nums` (`tabular-nums` in Tailwind) so financial ledgers and POS totals align vertically.
- **Accessible Ink Floors:** Body copy uses `#1E293B`; secondary metadata uses `#475569` (`7.58:1`); placeholders and subtle captions use `#64748B` (`4.76:1`). Do not use `#94A3B8` for readable text (`2.56:1`).

---

## Dual-Density Layout & Safe Layering

### 1. Customer Storefront Density (Spacious / Touch-Friendly)
- **Desktop (`1280px+`):** 12 columns, `max-w-7xl`, `24px` gutters, generous card padding (`16px–24px`).
- **Touch Targets:** Minimum `44x44px` hit area on all interactive controls (cart steppers, category chips, mobile drawer triggers, floating widget launcher).
- **Sticky Offset & Bottom Clearance:** Apply `scroll-padding-top: 88px` so anchor/error focus never hides behind the sticky header; reserve `pb-24` on footers so the floating chatbot (`z-50`) never obscures SIPA credentials or legal copy.

### 2. Internal Admin POS & Accounting Density (Compact / High-Efficiency)
- **Workspace Shell:** Persistent `#0B2545` left rail (`256px` on desktop) paired with a sticky `#FFFFFF` operational header (`z-30`) showing active branch, operational open/closed status, and cashier shift status.
- **Data Tables:** `36px–40px` row height, sticky `#0B2545` headers, right-aligned `tabular-nums` financial columns, alternating hover state `#F8FAFC`, and explicit empty/error states with recovery actions.

---

## Interaction, Motion & Accessibility

### Keyboard Focus & Form Validation
- **Visible Focus Ring (WCAG 2.2):** Every button, link, input, and modal control must preserve a visible `:focus-visible` indicator (`outline: 2px solid #0077B6; outline-offset: 2px;` or `focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2`). Never use `outline-none` without a replacement ring.
- **Inline Validation & Error Summary:** Form fields must show field-level errors (`aria-describedby` + `role="alert"`) and preserve user input on failure. Checkout and accounting submissions must clearly show busy state (`aria-busy="true"`) and display persistent inline errors alongside toast alerts.
- **Destructive & Period-Lock Confirmations:** Cancelling paid orders, deleting held POS carts, or closing monthly accounting periods (`CLOSED`) requires an explicit confirmation modal detailing financial/inventory impact.

### Motion & Reduced-Motion Discipline
- Animate only `transform` and `opacity` (`120ms–220ms`, `cubic-bezier(0.22, 1, 0.36, 1)`), with exit animations faster than entrances (`160ms`).
- Avoid layout-shifting scale/padding changes on hover or press (`scale` only on isolated thumbnails/buttons inside fixed bounds).
- Wrap continuous decorative motion (pulse dots, subtle hero float) in `@media (prefers-reduced-motion: reduce) { animation: none; transition: none; }`.

---

## Print Specifications (`@media print`)
Pharmacy operations depend on reliable paper output. All print targets (`#printable-receipt`, `#printable-labels`, `#printable-report`) must enforce:
- **High-Contrast Ink:** `#000000` / `#0B2545` text on pure `#FFFFFF` background; hide all navigation, sidebars, filter bars, and modal buttons via `.print-hidden`.
- **80mm Thermal POS Receipt (`#printable-receipt`):** Monospace alignment, `width: 80mm`, explicit subtotal, discount, PPN 11%, payment method, cashier name, and branch SIA/SIPA footer.
- **Medication Dosage Labels / Etiket Obat (`#printable-labels`):** `break-inside: avoid` per sticker card, containing pharmacy branch, date, patient name, quantity, and highlighted *Aturan Pakai*.
- **Financial & Stock Reports (`#printable-report`):** `width: 100%`, report title header, branch scope, and date range printed at top of page 1.
