# Litmus UI Redesign

## Overview

Redesign the Litmus QA Copilot from a single-page 4-box layout into a hub-and-spoke navigation model. The hub shows all 4 panels as entry points; clicking one opens it full-screen. Same features, new UI.

## Navigation Model: Hub & Spoke

### Hub View (Landing Page)

**Branding header:**
- Tuning fork SVG icon (gold `#b8960c`, inline with text baseline) + "Litmus" wordmark (32px, 700 weight)
- Tagline below: "QA Engineering AI Platform - by Ahmad Dhanani" (10px, uppercase tracking)

**AI Agent card (full width, top):**
- Card with gold accent line (1.5px gradient, left-fade)
- SVG icon in dark gold-tinted box (40x40px)
- Title "AI Agent" + subtitle "Orchestrates across all tools"
- Inline text input bar with gold send button
- On message send: card expands into full chat view (user bubbles right, agent left), input pins to bottom, close button in header collapses back
- Long conversations: internal scroll after ~60vh, tool cards remain visible below

**Three tool cards (equal row below, 12px gap):**
- PRD Review - violet accent (`#a78bfa`)
- Log Analysis - amber accent (`#f59e0b`)
- API Testing - emerald accent (`#34d399`)
- Each: SVG line-art icon (36x36 tinted box), title, 3-4 word description
- Click navigates to full-screen inner panel view

### Inner Panel View (Full Screen)

**Shared layout for all 3 tool panels:**
- Top bar: back arrow button (32x32) + panel SVG icon/name (left), faded Litmus wordmark (right, 0.4 opacity)
- Primary card: main action area with panel's accent color on top line
  - PRD: file drop zone (PDF/DOCX/TXT/MD)
  - Log Analysis: log paste textarea / file upload
  - API Testing: request builder (method, URL, headers, body)
- Results card below: expandable sections with dot indicators in panel's accent color

**Navigation:** Back button or Litmus wordmark returns to hub. No sidebar, no tabs.

## Visual Language

### Color Palette (Dark Theme Only)

- Background: `#07070c`
- Card surface: `#0b0b16`
- Card border: `#1a1a2e`
- Dividers: `#12122a`
- Input surface: `#08080f`
- Input border: `#1a1a2e`
- Primary text: `#d8d8e8` / `#d0d0e0`
- Secondary text: `#48485e` / `#42425a`
- Muted text: `#33334a`
- Gold accent: `#b8960c` (agent, send buttons, branding icon)
- Violet accent: `#a78bfa` (PRD)
- Amber accent: `#f59e0b` (Logs)
- Emerald accent: `#34d399` (API)

### Icon System

All SVG, stroke-only, no fill, 1.2px stroke weight. Each icon has a tinted background box matching its accent color:
- Agent: compass/beacon geometric mark
- PRD: document with text lines
- Logs: staggered horizontal lines
- API: send/receive chevrons
- Litmus brand: tuning fork

Icon box backgrounds use subtle gradients tinted to the accent hue with a 1px border in the same family.

### Card Pattern

- Background: `#0b0b16`
- Border: 1px solid `#1a1a2e`
- Border radius: 12px
- Accent line: 1.5px at top, gradient from accent color to transparent (left to right)
- Padding: 18-24px depending on card type
- Gap between cards: 12px

### Typography

- Font family: DM Sans for headings/titles, JetBrains Mono for body/UI text (both via next/font/google)
- Heading: 32px, DM Sans weight 700, letter-spacing -1px, color `#e4e4f0`
- Card titles: 13-15px, DM Sans weight 600, color `#d0d0e0` to `#d8d8e8`
- Descriptions: 10-12px, JetBrains Mono, color `#42425a` to `#48485e`
- Tagline: 10px, JetBrains Mono, uppercase, letter-spacing 1px, color `#3e3e54`

### Removals

Strip from the current codebase:
- Frosted glass / backdrop-filter effects
- Animated glow borders and breathing halos
- Radial gradient blob backgrounds
- Grid overlay pattern
- Geist font (replace with JetBrains Mono for code/UI text, DM Sans for headings - both available via next/font/google)
- Light mode variables (dark only for now)
- `landing-bg`, `landing-grid`, `glow-border`, `glow-border-shadow`, `card-textured`, `text-hero` CSS classes

## Architecture

### Routing

Currently everything is in `page.tsx`. Change to:
- `/` - Hub view (new component)
- Client-side state to track active panel (no file-based routing needed - use state + conditional rendering to keep it SPA-like with smooth transitions)

### Components

**New:**
- `hub-view.tsx` - Hub layout: branding, agent card with inline chat, 3 tool cards
- `panel-shell.tsx` - Shared wrapper for inner panel views (top bar with back, accent color, Litmus wordmark)

**Modified:**
- `page.tsx` - Orchestrates hub vs active panel state
- `copilot-chat.tsx` - Refactor to work inline in the agent card (expand/collapse behavior)
- `prd-panel.tsx` - Adapt to fill panel-shell
- `log-panel.tsx` - Adapt to fill panel-shell
- `api-panel.tsx` - Adapt to fill panel-shell
- `globals.css` - Replace current theme with new color palette, remove all decorative CSS

**Unchanged (internal logic):**
- All API routes (`upload`, `chat`, `analyze-logs`, `proxy`)
- `lib/` modules (documents, chunker, retrieval, sections, log-analysis, api-testing)
- `section-card.tsx` - Restyle to match new card pattern but same expand/collapse behavior

## Scope

- Same features, new UI
- No new API routes or backend changes
- No new dependencies (SVG icons are inline, no icon library)
- Dark mode only
- Desktop only (no mobile responsive for now)
