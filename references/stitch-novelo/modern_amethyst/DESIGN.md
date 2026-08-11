---
name: Modern Amethyst
colors:
  surface: '#f8f9fa'
  surface-dim: '#d9dadb'
  surface-bright: '#f8f9fa'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f3f4f5'
  surface-container: '#edeeef'
  surface-container-high: '#e7e8e9'
  surface-container-highest: '#e1e3e4'
  on-surface: '#191c1d'
  on-surface-variant: '#484551'
  inverse-surface: '#2e3132'
  inverse-on-surface: '#f0f1f2'
  outline: '#797582'
  outline-variant: '#c9c4d3'
  surface-tint: '#6052a6'
  primary: '#352579'
  on-primary: '#ffffff'
  primary-container: '#4c3e91'
  on-primary-container: '#beb1ff'
  inverse-primary: '#c9beff'
  secondary: '#5e5d69'
  on-secondary: '#ffffff'
  secondary-container: '#e1deed'
  on-secondary-container: '#62616e'
  tertiary: '#312e5f'
  on-tertiary: '#ffffff'
  tertiary-container: '#484577'
  on-tertiary-container: '#b9b5ef'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#e6deff'
  primary-fixed-dim: '#c9beff'
  on-primary-fixed: '#1b0260'
  on-primary-fixed-variant: '#48398c'
  secondary-fixed: '#e3e1ef'
  secondary-fixed-dim: '#c7c5d3'
  on-secondary-fixed: '#1b1b25'
  on-secondary-fixed-variant: '#464651'
  tertiary-fixed: '#e3dfff'
  tertiary-fixed-dim: '#c4c1fb'
  on-tertiary-fixed: '#181445'
  on-tertiary-fixed-variant: '#444173'
  background: '#f8f9fa'
  on-background: '#191c1d'
  surface-variant: '#e1e3e4'
typography:
  display-lg:
    fontFamily: Hanken Grotesk
    fontSize: 48px
    fontWeight: '700'
    lineHeight: '1.1'
    letterSpacing: -0.02em
  headline-xl:
    fontFamily: Hanken Grotesk
    fontSize: 32px
    fontWeight: '700'
    lineHeight: '1.2'
    letterSpacing: -0.01em
  headline-xl-mobile:
    fontFamily: Hanken Grotesk
    fontSize: 24px
    fontWeight: '700'
    lineHeight: '1.2'
  headline-md:
    fontFamily: Hanken Grotesk
    fontSize: 20px
    fontWeight: '600'
    lineHeight: '1.4'
  body-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: '400'
    lineHeight: '1.6'
  body-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 14px
    fontWeight: '400'
    lineHeight: '1.5'
  label-caps:
    fontFamily: Hanken Grotesk
    fontSize: 12px
    fontWeight: '700'
    lineHeight: '1'
    letterSpacing: 0.08em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  base: 8px
  sidebar-width: 280px
  container-margin: 32px
  gutter: 24px
  card-padding: 24px
---

## Brand & Style

The design system is defined by a sophisticated, professional, and high-end aesthetic that leverages the emotional depth of purple. It targets data-driven agencies and professionals who require a sense of "organized intelligence." 

The visual style is **Corporate Modern with a Soft Edge**. It utilizes a "contained-canvas" approach where the UI is structured into clear, elevated modules. The personality is trustworthy yet innovative, using generous white space and soft depth to reduce cognitive load while maintaining a premium feel.

- **Minimalism:** Use high-contrast between deep sidebar colors and light content backgrounds to create clear functional zones.
- **Modernity:** Focus on precision in typography and alignment.
- **Tactility:** Use "soft-touch" visual cues—rounded corners and diffused shadows—to make the interface feel approachable and premium.

## Colors

The palette is built around a "Monochromatic Purple Gradient" logic. 

- **Primary (#4C3E91):** The core brand color. Used for primary actions, selected states, and brand-heavy components.
- **Secondary / Surface (#F3F0FF):** A soft lavender used for light card backgrounds, secondary buttons, and subtle highlights.
- **Tertiary / Deep Navy-Purple (#1E1B4B):** Used exclusively for high-contrast areas like the sidebar and deep-mode cards to provide a sense of stability.
- **Neutral / Background (#F9FAFB):** A very light, cool-grey/white used for the main workspace background to make the purple accents pop.
- **Status Colors:** Use Emerald (#10B981) for "Active" and Rose (#F43F5E) for "Delete/Error" actions, ensuring they are used sparingly to maintain the purple-dominant identity.

## Typography

This design system uses a dual-font strategy. **Hanken Grotesk** provides a sharp, technical look for headings and UI labels, while **Plus Jakarta Sans** brings a friendly, open feel to body text and descriptions.

- **Hierarchical Contrast:** Use `label-caps` for section headers (e.g., "NAVEGAÇÃO") in a muted opacity (60-70%) to create clear separation without visual noise.
- **Display Type:** Headlines should use deep purple or black colors to maintain authority.
- **Readability:** Body text should maintain a 1.6x line height to ensure clarity in data-dense reports.

## Layout & Spacing

The layout follows a **Fixed Sidebar / Fluid Content** model. 

- **Sidebar:** A constant 280px wide container with a deep purple background.
- **Canvas:** The main area utilizes a fluid grid with a maximum content width of 1440px. 
- **Rhythm:** An 8px base grid is used. Cards should have 24px of internal padding.
- **Breakpoints:**
  - **Desktop (1024px+):** Sidebar visible, 32px margins.
  - **Tablet (768px - 1023px):** Sidebar collapses to icons or a burger menu, 24px margins.
  - **Mobile (<768px):** Single column stack, 16px margins, fluid cards.

## Elevation & Depth

This design system avoids harsh borders in favor of **Soft-Depth Tonal Layers**.

- **Level 0 (Background):** Neutral (#F9FAFB), flat.
- **Level 1 (Main Cards):** White background with a "Soft Amethyst Shadow".
  - *Shadow Specs:* `0px 4px 20px rgba(76, 62, 145, 0.06)`.
- **Level 2 (Interactive/Floating):** Used for dropdowns and active tooltips.
  - *Shadow Specs:* `0px 10px 32px rgba(30, 27, 75, 0.12)`.
- **Level 3 (Sidebar Elements):** Deep purple background uses "inner glow" or subtle tonal shifts rather than shadows to show selection.

## Shapes

The shape language is "Generous & Modern." 

- **Standard Elements (Buttons, Inputs):** 0.5rem (8px) for a professional yet soft feel.
- **Large Elements (Cards, Containers):** 1rem (16px) to emphasize the "modular" nature of the dashboard.
- **Sidebar Selection:** Uses a "Pill" shape (32px+) on the right or left edge to create a distinct, organic highlight for the active page.

## Components

### Buttons
- **Primary:** Deep purple background (#4C3E91), white text, 8px radius.
- **Secondary:** Lavender background (#F3F0FF), primary color text.
- **Ghost:** No background, primary color text, used for less critical actions like "Cancelar".

### Cards
- Always white or very light lavender background.
- 16px corner radius.
- Use a 1px border of #E5E7EB only if the shadow is insufficient on very bright displays.

### Input Fields
- 8px radius, 1px light grey border.
- On focus: 2px primary color border with a soft purple outer glow.
- Labels use `label-caps` typography style.

### Navigation Items
- Active state: White pill-shaped background with primary color text.
- Inactive state: Transparent background with high-opacity lavender text.
- Icons should be "Outline" style with a 1.5pt stroke weight for a modern look.

### Chips/Badges
- Small 4px radius or fully rounded (pill).
- Use background tints (e.g., light green for "Ativo") with dark text of the same hue.