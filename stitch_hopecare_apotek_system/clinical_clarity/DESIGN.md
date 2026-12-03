---
name: Clinical Clarity
colors:
  surface: '#f5fafd'
  surface-dim: '#d6dbde'
  surface-bright: '#f5fafd'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#eff4f7'
  surface-container: '#eaeff2'
  surface-container-high: '#e4e9ec'
  surface-container-highest: '#dee3e6'
  on-surface: '#171c1f'
  on-surface-variant: '#3d494d'
  inverse-surface: '#2c3134'
  inverse-on-surface: '#ecf1f4'
  outline: '#6d797e'
  outline-variant: '#bcc9ce'
  surface-tint: '#00677d'
  primary: '#00677d'
  on-primary: '#ffffff'
  primary-container: '#00b4d8'
  on-primary-container: '#00414f'
  inverse-primary: '#4cd6fb'
  secondary: '#006399'
  on-secondary: '#ffffff'
  secondary-container: '#67bafd'
  on-secondary-container: '#004972'
  tertiary: '#495f82'
  on-tertiary: '#ffffff'
  tertiary-container: '#90a6cd'
  on-tertiary-container: '#253b5d'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#b3ebff'
  primary-fixed-dim: '#4cd6fb'
  on-primary-fixed: '#001f27'
  on-primary-fixed-variant: '#004e5f'
  secondary-fixed: '#cde5ff'
  secondary-fixed-dim: '#94ccff'
  on-secondary-fixed: '#001d32'
  on-secondary-fixed-variant: '#004b74'
  tertiary-fixed: '#d5e3ff'
  tertiary-fixed-dim: '#b1c7f0'
  on-tertiary-fixed: '#001c3b'
  on-tertiary-fixed-variant: '#314769'
  background: '#f5fafd'
  on-background: '#171c1f'
  surface-variant: '#dee3e6'
typography:
  headline-xl:
    fontFamily: Inter
    fontSize: 40px
    fontWeight: '700'
    lineHeight: 48px
  headline-xl-mobile:
    fontFamily: Inter
    fontSize: 30px
    fontWeight: '700'
    lineHeight: 38px
  headline-lg:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
  headline-lg-mobile:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  headline-md:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  headline-sm:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
  title-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '600'
    lineHeight: 24px
  title-sm:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 16px
  label-lg:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
  label-md:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
  label-sm:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '600'
    lineHeight: 14px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1.5rem
  gutter-sm: 0.75rem
  margin: 2rem
  margin-sm: 1rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.5rem
---

## Brand & Style
The design system establishes a clinical, precise, and reassuring interface tailored for digital healthcare, pharmacy management (POS), and tele-pharmacy consultations. It balances medical rigor with approachable digital convenience. 

### Aesthetic Philosophy
The visual language merges **Modern Corporate** reliability with **Tonal Healthcare Minimalism**. It rejects decorative clutter in favor of high-legibility typographic hierarchies, calm structured surfaces, and purposeful focal accents. The primary atmosphere evokes clinical sterility without coldness—delivering trust, calm efficiency, and clear pharmaceutical transparency.

### Emotional Target
- **Authority & Trust:** Users and pharmacy operators feel secure regarding medicine dosages, interactions, and financial transactions.
- **Speed & Calm:** Pharmacists operating in high-volume environments experience zero cognitive fatigue, supported by high-contrast labels and logical groupings.
- **Accessible Care:** Patients engaging with consultation services or prescription trackers encounter a supportive, unambiguous digital space.

## Colors
The palette is built around structured blue spectrums to establish clinical authority and high-contrast usability across retail operations and patient workflows.

### Color Hierarchy & Roles
- **Canvas Base (`#FFFFFF`):** Pure white reserved for the root application canvas, active modal interiors, and primary data tables.
- **Surface & Cards (`#F4F9FC`):** A soft clinical blue tint used for underlying page background structures, neutral card containers, inactive rows, and subtle structural dividers.
- **Deep Navy (`#0B2545`):** Structural foundation anchor. Used for primary typography, application headers, persistent POS navigation sidebars, and critical state indicators. Never used as a generic background for interactive components.
- **Royal Blue (`#0077B6`):** Secondary structural accent. Employed for navigational active indicators, progressive data highlights, secondary button borders, and gradient bridges between the primary CTA and navy chrome.
- **Cyan / Bright Blue (`#00B4D8`):** Dominant interactive trigger. Dedicated exclusively to primary calls-to-action (CTAs), checkout triggers, floating chatbot widgets, and confirmed status points.

### Functional Alerts
- **Medical Warning / Prescription Alert:** `#E63946` for contraindications, expired stock, and destructive actions.
- **Verification / In-Stock:** `#06D6A0` for approved prescriptions, dispensed medication, and successful payments.
- **Caution / Expiry Notice:** `#FFB703` for near-expiry medications and pending lab verifications.

## Typography
Typographic clarity directly influences patient safety and error prevention in medication management. Inter is deployed systematically across all viewports for its tall x-height, neutral tone, and exceptional numerical distinction.

### Numerical Treatment
All tabular data, including medication stock, prices, SKUs, and dosage schedules, must leverage tabular figures (`tnum`) to maintain vertical alignment and prevent misinterpretation during rapid POS entries.

### Hierarchy & Scale Rules
- **Headlines:** Set exclusively in Deep Navy (`#0B2545`) with medium-tight line-heights for structured header blocks.
- **Body:** Uses `#1E293B` for high contrast against white/soft-blue canvases, reserving lighter grays strictly for non-critical metadata.
- **Labels & Microcopy:** Used extensively on dosage tags, batch numbers, and stock status indicators. Tracking is slightly loosened (+0.01em) on sizes 12px and below for enhanced print and screen legibility.

## Layout & Spacing
The layout model employs a responsive 12-column grid optimized for complex data entry, inventory views, and rapid-response consultation flows.

### Grid & Breakpoints
- **Desktop (1280px+):** 12 columns, 32px margins, 24px gutters. Standard configuration for the main pharmacy POS terminal, stock reconciliation tables, and consultation split-screens.
- **Tablet (768px - 1279px):** 8 columns, 24px margins, 16px gutters. Optimized for pharmacist tablet counters, inventory handhelds, and mobile checkout.
- **Mobile (< 768px):** 4 columns, 16px margins, 12px gutters. Single-column stacks for patient-facing prescription tracking and chat.

### Spacing Rhythm
Spacing is governed by an 8pt base grid with a 4pt micro-increment (`space-xs`). Component padding never crowds data; cards utilize `space-md` internally for compact POS tiles and `space-lg` for customer-facing views.

## Elevation & Depth
Depth in the system is achieved predominantly through **Tonal Layering** supplemented by crisp, low-opacity ambient shadows. The design avoids heavy, muddy drop shadows to maintain a clean clinical environment.

### Surface Stacking Tiers
1. **Base Layer (Level 0):** Canvas `#F4F9FC` with inner panels set to `#FFFFFF`. Flat, un-elevated.
2. **Structural Panels (Level 1):** Prescription cards, product tiles, and catalog items. Defined by a 1px border (`#E2E8F0` or `#E0EFF7`) paired with a diffused ambient shadow: `0 1px 3px 0 rgba(11, 37, 69, 0.04), 0 1px 2px -1px rgba(11, 37, 69, 0.04)`.
3. **Hover & Interactive (Level 2):** Focused table rows, interactive drug search dropdowns, floating summary panels: `0 4px 12px -2px rgba(11, 37, 69, 0.08), 0 2px 6px -2px rgba(11, 37, 69, 0.04)`.
4. **Persistent Overlays & Modals (Level 3):** Telehealth consultation modals, prescription verification sheets: `0 20px 25px -5px rgba(11, 37, 69, 0.12), 0 8px 10px -6px rgba(11, 37, 69, 0.08)`.
5. **Floating Assistant / Chatbot (Level 4):** Floating action buttons (FAB) and live consultation widgets: `0 12px 28px -4px rgba(0, 180, 216, 0.35)`. Subtle cyan ambient radiance separates the floating entry point from background operational data.

## Shapes
A roundedness level of `2` provides a controlled, approachable geometry. It softens technical interfaces without reducing screen real estate or compromising precision.

### Geometric Application
- **Base Components (Inputs, Buttons, Badges):** 0.5rem (8px). Ensures comfortable touch targets and clearly delineated input bounds.
- **Cards & Data Groups:** 0.75rem to 1rem (12px - 16px). Encapsulates information clusters (e.g., patient prescriptions, invoice summaries) into digestible visual units.
- **Pill Exceptions:** Interactive filter chips, status badges, and the chatbot entry bubble use fully rounded pill silhouettes (`9999px`) to immediately distinguish active controls from structural content.

## Components

### Buttons
- **Primary CTA:** Solid Cyan (`#00B4D8`) background, white text (`#FFFFFF`), `font-weight: 600`, radius `0.5rem`. Hover shifts to `#0096B4`. Focus ring: 3px solid `rgba(0, 180, 216, 0.35)`.
- **Secondary Action:** Transparent fill, 1.5px solid border in Royal Blue (`#0077B6`), text `#0077B6`. Hover adds `#F4F9FC` background.
- **Tertiary / Ghost:** Text Deep Navy (`#0B2545`), no border, subtle `#F4F9FC` fill on hover.

### Inputs & Dosage Selectors
- **Text Fields:** Canvas `#FFFFFF`, 1px solid border `#CBD5E1`, text `#0B2545`, placeholder `#94A3B8`, radius `0.5rem`, internal padding `0.625rem 1rem`. Active focus shifts border to `#0077B6` with an inner shadow ring.
- **Prescription Numeric Controls:** Integrated increment/decrement touch targets for rapid tablet counts and unit calculations.

### Chips & Prescription Badges
- **Status Chips:** Pill-shaped, `padding: 0.25rem 0.75rem`, `font-size: 12px`, `font-weight: 600`.
  - *In Stock / Approved:* Background `#E6FBF5`, Text `#059669`.
  - *Hard Prescription Required (Rx):* Background `#FEE2E2`, Text `#DC2626`.
  - *Pending Verification:* Background `#FEF3C7`, Text `#D97706`.

### Cards
- **Product & Medicine Cards:** White canvas (`#FFFFFF`), 1px solid `#E2E8F0`, radius `0.75rem`, interior padding `1rem`. Hover applies Level 2 elevation and a subtle border shift to `#00B4D8`.
- **POS Order Basket Card:** Soft Blue Tint (`#F4F9FC`), no border, flush edges, interior separator borders in `#E2E8F0`.

### Checkboxes & Radio Controls
- **Checkboxes:** 18x18px, 4px corner radius, border 1.5px `#94A3B8`. Checked state transitions to Royal Blue (`#0077B6`) with a crisp white checkmark icon.
- **Radio Buttons:** Concentric circles, active center filled with Royal Blue (`#0077B6`).

### Chatbot & Tele-Pharmacy Widget
- **Launcher:** Fixed position, 56x56px circular floating button, background Bright Blue (`#00B4D8`), icon white (`#FFFFFF`), surrounded by a gentle pulsing cyan glow.
- **Dialog Container:** Canvas `#FFFFFF`, Level 4 shadow, 1rem border radius. Header styled in Deep Navy (`#0B2545`) with active pharmacist/bot status indicator in green (`#06D6A0`).