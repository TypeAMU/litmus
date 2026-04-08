@AGENTS.md

# Litmus

AI-powered QA test engineering assistant with a hero card (branding + AI chat) and three feature panels: PRD Analysis, Log Analysis, and API Testing. Powered by Claude Opus with RAG grounding.

## Stack

- **Next.js 16.2.2** (App Router) + **React 19** + **TypeScript 5** (strict)
- **Tailwind CSS 4** + **@base-ui/react** + **shadcn/ui** (base-nova style)
- **@anthropic-ai/sdk** — Claude Opus streaming via Route Handlers
- **Document parsing**: unpdf (PDF), mammoth (DOCX), plain text/markdown
- **RAG**: In-memory TF-IDF indexing + cosine similarity retrieval (no vector DB)

## Commands

```bash
npm run dev       # Start dev server (localhost:3000)
npm run build     # Production build
npm run start     # Production server
npm run lint      # ESLint
```

## Architecture

```
src/
├── app/
│   ├── page.tsx                    # Single-page: hero card + 3-column panel grid
│   ├── layout.tsx                  # Root layout (Geist font, dark mode)
│   ├── globals.css                 # Theme (silver/purple/gold oklch), animations
│   └── api/
│       ├── upload/route.ts         # POST — parse PDF/DOCX/TXT/MD, chunk, index
│       ├── chat/route.ts           # POST — RAG retrieval + Claude streaming (sections, copilot, api-testing)
│       ├── analyze-logs/route.ts   # POST — Log analysis streaming per category
│       └── proxy/route.ts          # POST — Server-side HTTP proxy (domain allow-listed)
├── components/
│   ├── copilot-chat.tsx            # Inline AI chat assistant (in hero card, floating dropdown for messages)
│   ├── section-card.tsx            # Expandable QA section with refinement chat
│   ├── panels/
│   │   ├── prd-panel.tsx           # PRD upload + 6-section QA generation
│   │   ├── log-panel.tsx           # Log paste/upload + 4-category analysis
│   │   └── api-panel.tsx           # Request builder + test case generation + execution
│   └── ui/                         # Base UI / shadcn primitives
└── lib/
    ├── documents.ts                # In-memory document store + getRelevantContext()
    ├── chunker.ts                  # Paragraph-aware overlapping chunker (~800 chars)
    ├── retrieval.ts                # TF-IDF indexing + similarity search (top 6 chunks)
    ├── sections.ts                 # 6 QA section definitions + system prompts
    ├── log-analysis.ts             # 4 log analysis categories + prompts
    ├── api-testing.ts              # API presets, URL allow-list, test gen prompt
    └── utils.ts                    # cn() class merge utility
```

## Layout

4-box layout centered on page:
- **Hero card** (top, full width): Litmus gradient title + feature indicators (left), CopilotChat AI agent (right). Frosted glass `.header-card`.
- **3 feature panels** (below, equal width): Compact height `min(480px, 55vh)`. Each has a colored accent strip at top via `--panel-accent` CSS variable.
  - PRD panel: purple accent `oklch(0.55 0.20 285)`
  - Log panel: gold accent `oklch(0.75 0.14 85)`
  - API panel: silver accent `oklch(0.72 0.03 270)`

## Three Panels

### PRD Analysis
- Upload PRD (PDF/DOCX/TXT/MD) → auto-generates 6 QA sections
- Sections: Feature Overview, Entry/Exit Criteria, Test Strategy, Test Cases, Risk Assessment, Traceability Matrix
- RAG-grounded via TF-IDF, prompts align to IEEE 829, ISTQB CTFL v4.0, ISO/IEC 25010
- Each section supports multi-turn refinement

### Log Analysis
- Paste logs or upload .log/.txt/.json files
- Streams 4 analysis categories: Error Patterns, Root Cause, Anomalies, Suggested Fixes
- Logs sent directly as context (no RAG — ephemeral)
- Includes sample logs for demo

### API Testing
- Presets for JSONPlaceholder and Reqres public APIs
- Request builder: method, URL, headers, body
- Claude generates 8-12 test cases (happy path, validation, security, edge cases)
- "Run" executes via server-side proxy → shows pass/fail with status + duration
- Proxy is domain allow-listed (security): only jsonplaceholder.typicode.com, reqres.in

## Key Patterns

- **4-box centered layout**: hero card + 3 panel containers, vertically centered with breathing room
- **Client components** (`"use client"`): page.tsx, all panels, copilot-chat
- **API routes** are POST-only, streaming text/plain responses
- **No persistent DB** — documents stored in-memory Maps, lost on restart
- **Path alias**: `@/*` → `./src/*`
- **Panel containers**: `.panel-container` class with frosted glass, accent strip top border
- **Header card**: `.header-card` class with frosted glass, deeper shadows
- **Color palette**: Silver/purple/gold oklch — hue 285 (purple), 85 (gold), 270 (silver)
- **CopilotChat**: Input in hero card, messages in floating absolute dropdown with close button

## Environment

- `ANTHROPIC_API_KEY` in `.env.local` (required)
- Model: `claude-opus-4-20250514`

## No Tests Yet

No test framework configured. No test files exist.
