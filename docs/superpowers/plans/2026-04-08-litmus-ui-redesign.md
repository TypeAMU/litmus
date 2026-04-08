# Litmus UI Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign Litmus from a single-page 4-box layout into a hub-and-spoke navigation with inline agent chat, shared panel shells, new dark color palette, and new typography — same features, new UI.

**Architecture:** Client-side state in `page.tsx` tracks which panel is active (hub or one of 4 panels). New `hub-view.tsx` renders the landing page with branding + agent card + 3 tool cards. New `panel-shell.tsx` wraps each tool panel with a shared top bar (back button, panel identity, Litmus wordmark). `copilot-chat.tsx` is refactored for inline expand/collapse in the hub agent card.

**Tech Stack:** Next.js 16, React 19, Tailwind CSS 4, shadcn/ui, DM Sans + JetBrains Mono (next/font/google)

---

## File Structure

**New files:**
- `src/components/hub-view.tsx` — Hub landing page: branding header, agent card with inline chat, 3 tool cards
- `src/components/panel-shell.tsx` — Shared wrapper for inner panel views (top bar, back button, accent color)
- `src/components/icons.tsx` — All inline SVG icon components (tuning fork, agent, PRD, logs, API)

**Modified files:**
- `src/app/layout.tsx` — Replace Geist fonts with DM Sans + JetBrains Mono
- `src/app/globals.css` — Replace entire theme: new color palette, remove all decorative CSS
- `src/app/page.tsx` — Orchestrate hub vs active panel via client-side state
- `src/components/copilot-chat.tsx` — Refactor from dropdown to inline expand/collapse chat
- `src/components/panels/prd-panel.tsx` — Restyle for new card pattern, remove old CSS classes
- `src/components/panels/log-panel.tsx` — Restyle for new card pattern, remove old CSS classes
- `src/components/panels/api-panel.tsx` — Restyle for new card pattern, remove old CSS classes
- `src/components/section-card.tsx` — Restyle to new card pattern, remove `card-textured`/oklch border classes

**Unchanged:**
- `src/app/api/*` — All API routes untouched
- `src/lib/*` — All library modules untouched
- `src/components/ui/*` — shadcn primitives untouched

---

### Task 1: Replace fonts in layout.tsx

**Files:**
- Modify: `src/app/layout.tsx`

- [ ] **Step 1: Replace Geist imports with DM Sans + JetBrains Mono**

Replace the entire `src/app/layout.tsx` with:

```tsx
import type { Metadata } from "next";
import { DM_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  title: "Litmus — AI-Powered QA Engineering",
  description:
    "Upload your requirements and generate test plans, test cases, and more with AI.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`dark ${dmSans.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
```

- [ ] **Step 2: Verify the dev server starts without errors**

Run: `cd /home/ahmad/qa-copilot && npm run dev`
Expected: Server starts on localhost:3000 (page will look broken — that's fine, CSS comes next)

- [ ] **Step 3: Commit**

```bash
git add src/app/layout.tsx
git commit -m "feat: replace Geist fonts with DM Sans + JetBrains Mono"
```

---

### Task 2: Replace globals.css with new theme

**Files:**
- Modify: `src/app/globals.css`

- [ ] **Step 1: Replace entire globals.css**

Replace the entire `src/app/globals.css` with:

```css
@import "tailwindcss";
@import "tw-animate-css";
@import "shadcn/tailwind.css";

@custom-variant dark (&:is(.dark *));

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --font-sans: var(--font-dm-sans);
  --font-mono: var(--font-jetbrains);
  --font-heading: var(--font-dm-sans);
  --color-sidebar-ring: var(--sidebar-ring);
  --color-sidebar-border: var(--sidebar-border);
  --color-sidebar-accent-foreground: var(--sidebar-accent-foreground);
  --color-sidebar-accent: var(--sidebar-accent);
  --color-sidebar-primary-foreground: var(--sidebar-primary-foreground);
  --color-sidebar-primary: var(--sidebar-primary);
  --color-sidebar-foreground: var(--sidebar-foreground);
  --color-sidebar: var(--sidebar);
  --color-chart-5: var(--chart-5);
  --color-chart-4: var(--chart-4);
  --color-chart-3: var(--chart-3);
  --color-chart-2: var(--chart-2);
  --color-chart-1: var(--chart-1);
  --color-ring: var(--ring);
  --color-input: var(--input);
  --color-border: var(--border);
  --color-destructive: var(--destructive);
  --color-accent-foreground: var(--accent-foreground);
  --color-accent: var(--accent);
  --color-muted-foreground: var(--muted-foreground);
  --color-muted: var(--muted);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-secondary: var(--secondary);
  --color-primary-foreground: var(--primary-foreground);
  --color-primary: var(--primary);
  --color-popover-foreground: var(--popover-foreground);
  --color-popover: var(--popover);
  --color-card-foreground: var(--card-foreground);
  --color-card: var(--card);
  --radius-sm: calc(var(--radius) * 0.6);
  --radius-md: calc(var(--radius) * 0.8);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) * 1.4);
  --radius-2xl: calc(var(--radius) * 1.8);
  --radius-3xl: calc(var(--radius) * 2.2);
  --radius-4xl: calc(var(--radius) * 2.6);

  /* Panel accent colors */
  --color-accent-gold: #b8960c;
  --color-accent-violet: #a78bfa;
  --color-accent-amber: #f59e0b;
  --color-accent-emerald: #34d399;
}

:root {
  --background: #07070c;
  --foreground: #d8d8e8;
  --card: #0b0b16;
  --card-foreground: #d0d0e0;
  --popover: #0b0b16;
  --popover-foreground: #d0d0e0;
  --primary: #b8960c;
  --primary-foreground: #07070c;
  --secondary: #12122a;
  --secondary-foreground: #d0d0e0;
  --muted: #12122a;
  --muted-foreground: #48485e;
  --accent: #1a1a2e;
  --accent-foreground: #d8d8e8;
  --destructive: #ef4444;
  --border: #1a1a2e;
  --input: #1a1a2e;
  --ring: #b8960c;
  --chart-1: #b8960c;
  --chart-2: #a78bfa;
  --chart-3: #f59e0b;
  --chart-4: #34d399;
  --chart-5: #48485e;
  --radius: 0.75rem;
  --sidebar: #0b0b16;
  --sidebar-foreground: #d8d8e8;
  --sidebar-primary: #b8960c;
  --sidebar-primary-foreground: #07070c;
  --sidebar-accent: #1a1a2e;
  --sidebar-accent-foreground: #d8d8e8;
  --sidebar-border: #1a1a2e;
  --sidebar-ring: #b8960c;
}

@layer base {
  * {
    @apply border-border outline-ring/50;
  }
  body {
    @apply bg-background text-foreground font-mono;
  }
  html {
    @apply font-sans;
  }
}

/* ── Card pattern ── */
.litmus-card {
  background: #0b0b16;
  border: 1px solid #1a1a2e;
  border-radius: 12px;
  position: relative;
  overflow: hidden;
}

.litmus-card::before {
  content: "";
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 1.5px;
  background: linear-gradient(90deg, var(--card-accent, #b8960c) 0%, var(--card-accent, #b8960c) 40%, transparent 100%);
}

/* ── Icon box ── */
.icon-box {
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 9px;
  border: 1px solid #24243e;
}

.icon-box-sm {
  width: 36px;
  height: 36px;
  border-radius: 8px;
}

.icon-box-md {
  width: 40px;
  height: 40px;
}

/* ── Section content styling ── */
.section-content h2 {
  font-size: 0.8rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--foreground);
  margin-top: 1.5rem;
  margin-bottom: 0.5rem;
  padding-bottom: 0.35rem;
  border-bottom: 1px solid var(--border);
}

.section-content h2:first-child {
  margin-top: 0;
}

.section-content h3 {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--foreground);
  margin-top: 1.25rem;
  margin-bottom: 0.4rem;
}

.section-content p {
  font-size: 0.8125rem;
  line-height: 1.6;
}

.section-content ul,
.section-content ol {
  font-size: 0.8125rem;
  padding-left: 1.25rem;
}

.section-content li {
  margin-top: 0.15rem;
  margin-bottom: 0.15rem;
}

/* ── Tables ── */
.section-content .table-wrapper {
  overflow-x: auto;
}

.section-content table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 0.75rem;
  margin: 0.75rem 0;
  border: 1px solid var(--border);
  border-radius: 0.5rem;
  overflow: hidden;
}

.section-content thead {
  background: var(--muted);
}

.section-content th {
  font-size: 0.675rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--muted-foreground);
  padding: 0.5rem 0.75rem;
  text-align: left;
  border-bottom: 1px solid var(--border);
}

.section-content td {
  padding: 0.5rem 0.75rem;
  color: var(--foreground);
  border-bottom: 1px solid var(--border);
  vertical-align: top;
}

.section-content tbody tr:last-child td {
  border-bottom: none;
}

.section-content tbody tr:hover {
  background: #ffffff06;
}

/* ── Checklists ── */
.section-content input[type="checkbox"] {
  appearance: none;
  width: 0.875rem;
  height: 0.875rem;
  border: 1.5px solid var(--border);
  border-radius: 3px;
  vertical-align: middle;
  margin-right: 0.4rem;
  position: relative;
  top: -1px;
}

.section-content strong {
  font-weight: 600;
  color: var(--foreground);
}

/* ── Drop zone ── */
.drop-border {
  border: 1.5px dashed #28244a;
  border-radius: 10px;
  transition: border-color 0.3s, background 0.3s;
}

.drop-border:hover {
  border-color: #3a3a5e;
  background: #0b0b1680;
}

.drop-border.drop-active {
  border-style: solid;
  border-color: #b8960c60;
  background: #b8960c08;
}
```

- [ ] **Step 2: Verify dev server renders with the new theme (dark background, no glow effects)**

Run: `cd /home/ahmad/qa-copilot && npm run dev`
Expected: Page loads with dark `#07070c` background. All glow/glass/blob effects are gone. Layout will be broken since page.tsx still references old classes — that's expected.

- [ ] **Step 3: Commit**

```bash
git add src/app/globals.css
git commit -m "feat: replace theme with new dark palette, remove all decorative CSS"
```

---

### Task 3: Create SVG icon components

**Files:**
- Create: `src/components/icons.tsx`

- [ ] **Step 1: Create icons.tsx with all SVG icons**

Create `src/components/icons.tsx`:

```tsx
export function TuningForkIcon({ className }: { className?: string }) {
  return (
    <svg
      width="22"
      height="26"
      viewBox="0 0 22 26"
      fill="none"
      className={className}
    >
      <path
        d="M7 2v12a4 4 0 004 4 4 4 0 004-4V2"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        fill="none"
      />
      <line
        x1="11"
        y1="18"
        x2="11"
        y2="23"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function AgentIcon({ className }: { className?: string }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 18 18"
      fill="none"
      className={className}
    >
      <path
        d="M9 2L11.5 7H6.5L9 2Z"
        stroke="currentColor"
        strokeWidth="1.2"
        fill="none"
      />
      <circle cx="9" cy="12" r="3.5" stroke="currentColor" strokeWidth="1.2" fill="none" />
      <line x1="9" y1="8.5" x2="9" y2="7" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

export function PrdIcon({ className }: { className?: string }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      className={className}
    >
      <rect x="3" y="2" width="10" height="12" rx="1.5" stroke="currentColor" strokeWidth="1.2" fill="none" />
      <line x1="5.5" y1="5.5" x2="10.5" y2="5.5" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
      <line x1="5.5" y1="8" x2="10.5" y2="8" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
      <line x1="5.5" y1="10.5" x2="8.5" y2="10.5" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}

export function LogsIcon({ className }: { className?: string }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      className={className}
    >
      <path
        d="M3 4h10M3 7h7M3 10h10M3 13h5"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ApiIcon({ className }: { className?: string }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      className={className}
    >
      <path
        d="M4 6l4-3 4 3"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <path
        d="M4 10l4 3 4-3"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/icons.tsx
git commit -m "feat: add SVG icon components for all panels"
```

---

### Task 4: Create panel-shell.tsx

**Files:**
- Create: `src/components/panel-shell.tsx`

- [ ] **Step 1: Create the shared panel shell wrapper**

Create `src/components/panel-shell.tsx`:

```tsx
"use client";

import { TuningForkIcon } from "@/components/icons";

interface PanelShellProps {
  title: string;
  icon: React.ReactNode;
  accentColor: string;
  onBack: () => void;
  children: React.ReactNode;
}

export function PanelShell({
  title,
  icon,
  accentColor,
  onBack,
  children,
}: PanelShellProps) {
  return (
    <div className="w-full max-w-[640px] mx-auto px-6 py-8">
      {/* Top bar */}
      <div className="flex items-center justify-between mb-7">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-[#0b0b16] border border-[#1a1a2e] text-[#4a4a5e] hover:text-[#d0d0e0] transition-colors"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M8.5 3L4.5 7L8.5 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <div className="flex items-center gap-2.5">
            <div
              className="icon-box icon-box-sm"
              style={{
                background: `linear-gradient(135deg, ${accentColor}10, ${accentColor}18)`,
                borderColor: `${accentColor}30`,
              }}
            >
              <div style={{ color: accentColor }}>{icon}</div>
            </div>
            <span className="text-[15px] font-semibold font-heading text-[#d8d8e8]">
              {title}
            </span>
          </div>
        </div>

        {/* Faded Litmus wordmark */}
        <button
          onClick={onBack}
          className="flex items-baseline gap-1 opacity-40 hover:opacity-60 transition-opacity"
        >
          <TuningForkIcon className="text-[#b8960c] w-3 h-3.5 relative top-[2px]" />
          <span className="text-[13px] font-semibold font-heading text-[#e4e4f0]">
            Litmus
          </span>
        </button>
      </div>

      {/* Panel content */}
      {children}
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/panel-shell.tsx
git commit -m "feat: add shared PanelShell wrapper for inner panel views"
```

---

### Task 5: Refactor copilot-chat.tsx for inline expand/collapse

**Files:**
- Modify: `src/components/copilot-chat.tsx`

- [ ] **Step 1: Rewrite copilot-chat.tsx with inline expand/collapse behavior**

Replace the entire `src/components/copilot-chat.tsx` with:

```tsx
"use client";

import { useState, useRef, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Loader2, X } from "lucide-react";

interface Message {
  role: "user" | "assistant";
  content: string;
}

export function CopilotChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function sendMessage() {
    const content = input.trim();
    if (!content || isLoading) return;

    const userMessage: Message = { role: "user", content };
    const allMessages = [...messages, userMessage];
    setMessages(allMessages);
    setInput("");
    setIsLoading(true);
    setExpanded(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: allMessages,
          sectionId: "__copilot__",
        }),
      });

      if (!res.ok) throw new Error("Request failed");

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let assistantContent = "";

      setMessages([...allMessages, { role: "assistant", content: "" }]);

      while (reader) {
        const { done, value } = await reader.read();
        if (done) break;
        assistantContent += decoder.decode(value, { stream: true });
        setMessages([
          ...allMessages,
          { role: "assistant", content: assistantContent },
        ]);
      }
    } catch {
      setMessages([
        ...allMessages,
        { role: "assistant", content: "Something went wrong. Please try again." },
      ]);
    } finally {
      setIsLoading(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  return (
    <div>
      {/* Expanded conversation */}
      {expanded && messages.length > 0 && (
        <>
          {/* Header with close */}
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#12122a]">
            <span className="text-[11px] font-medium text-[#48485e] uppercase tracking-wider">
              Conversation
            </span>
            <button
              onClick={() => setExpanded(false)}
              className="text-[10px] text-[#33334a] px-2 py-1 border border-[#1a1a2e] rounded-[5px] hover:text-[#d0d0e0] transition-colors flex items-center gap-1"
            >
              <X className="h-3 w-3" /> Close
            </button>
          </div>

          {/* Messages */}
          <div className="space-y-3.5 mb-4 max-h-[60vh] overflow-y-auto">
            {messages.map((msg, i) => (
              <div
                key={i}
                className={msg.role === "user" ? "flex justify-end" : "flex justify-start"}
              >
                {msg.role === "user" ? (
                  <div className="bg-[#14142e] border border-[#22224a] rounded-[10px_10px_4px_10px] px-3.5 py-2.5 max-w-[80%] text-[12px] text-[#c8c8dc] leading-relaxed">
                    {msg.content}
                  </div>
                ) : (
                  <div className="bg-[#0e0e1a] border border-[#1a1a2e] rounded-[10px_10px_10px_4px] px-3.5 py-2.5 max-w-[85%] text-[12px] text-[#9a9ab0] leading-relaxed [&_p]:my-1 [&_p:first-child]:mt-0 [&_p:last-child]:mb-0">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {msg.content}
                    </ReactMarkdown>
                    {isLoading && i === messages.length - 1 && (
                      <span className="inline-block w-1.5 h-3.5 bg-[#b8960c] animate-pulse ml-0.5 opacity-50" />
                    )}
                  </div>
                )}
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
        </>
      )}

      {/* Input bar */}
      <div className="flex items-center gap-2.5 bg-[#08080f] border border-[#1a1a2e] rounded-lg px-3.5 py-2.5">
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask about your PRDs, logs, APIs..."
          className="flex-1 bg-transparent text-[12px] text-[#d0d0e0] placeholder:text-[#33334a] outline-none"
        />
        <button
          onClick={sendMessage}
          disabled={!input.trim() || isLoading}
          className="w-7 h-7 flex items-center justify-center rounded-md bg-gradient-to-br from-[#b8960c] to-[#9a7d0a] text-[#08080f] font-bold text-[12px] disabled:opacity-20 transition-opacity"
        >
          {isLoading ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
              <path d="M5 8V2M2 5l3-3 3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/copilot-chat.tsx
git commit -m "feat: refactor CopilotChat for inline expand/collapse in hub"
```

---

### Task 6: Create hub-view.tsx

**Files:**
- Create: `src/components/hub-view.tsx`

- [ ] **Step 1: Create the hub view component**

Create `src/components/hub-view.tsx`:

```tsx
"use client";

import { CopilotChat } from "@/components/copilot-chat";
import { TuningForkIcon, AgentIcon, PrdIcon, LogsIcon, ApiIcon } from "@/components/icons";

type Panel = "prd" | "logs" | "api";

interface HubViewProps {
  onOpenPanel: (panel: Panel) => void;
}

const TOOL_CARDS: { id: Panel; title: string; description: string; icon: React.ReactNode; accent: string; iconBg: string; iconBorder: string }[] = [
  {
    id: "prd",
    title: "PRD Review",
    description: "Requirements \u2192 test artifacts",
    icon: <PrdIcon />,
    accent: "#a78bfa",
    iconBg: "linear-gradient(135deg, #0e0c18, #14112a)",
    iconBorder: "#28244a",
  },
  {
    id: "logs",
    title: "Log Analysis",
    description: "Patterns & root causes",
    icon: <LogsIcon />,
    accent: "#f59e0b",
    iconBg: "linear-gradient(135deg, #12110a, #18160e)",
    iconBorder: "#2e2812",
  },
  {
    id: "api",
    title: "API Testing",
    description: "Build, generate, execute",
    icon: <ApiIcon />,
    accent: "#34d399",
    iconBg: "linear-gradient(135deg, #0a120e, #0e1812)",
    iconBorder: "#1a2e22",
  },
];

export function HubView({ onOpenPanel }: HubViewProps) {
  return (
    <div className="w-full max-w-[620px] mx-auto px-6 py-12">
      {/* Branding */}
      <div className="mb-8">
        <div className="flex items-baseline gap-[7px]">
          <TuningForkIcon className="text-[#b8960c] relative top-[4px]" />
          <span className="text-[32px] font-bold font-heading text-[#e4e4f0] tracking-[-1px]">
            Litmus
          </span>
        </div>
        <p className="text-[10px] text-[#3e3e54] tracking-[1px] uppercase mt-1">
          QA Engineering AI Platform - by Ahmad Dhanani
        </p>
      </div>

      {/* Agent card */}
      <div
        className="litmus-card p-5 mb-3"
        style={{ "--card-accent": "#b8960c" } as React.CSSProperties}
      >
        <div className="flex items-center gap-3.5 mb-3.5">
          <div
            className="icon-box icon-box-md"
            style={{
              background: "linear-gradient(135deg, #12110a, #18160e)",
              borderColor: "#2e2812",
            }}
          >
            <AgentIcon className="text-[#b8960c]" />
          </div>
          <div>
            <h2 className="text-[14px] font-semibold font-heading text-[#d8d8e8]">
              AI Agent
            </h2>
            <p className="text-[11px] text-[#48485e] mt-0.5">
              Orchestrates across all tools
            </p>
          </div>
        </div>
        <CopilotChat />
      </div>

      {/* Tool cards */}
      <div className="grid grid-cols-3 gap-3">
        {TOOL_CARDS.map((card) => (
          <button
            key={card.id}
            onClick={() => onOpenPanel(card.id)}
            className="litmus-card p-[18px] text-left hover:border-[#2a2a44] transition-colors group"
            style={{ "--card-accent": card.accent } as React.CSSProperties}
          >
            <div
              className="icon-box icon-box-sm mb-2.5"
              style={{
                background: card.iconBg,
                borderColor: card.iconBorder,
              }}
            >
              <div style={{ color: card.accent }}>{card.icon}</div>
            </div>
            <h3 className="text-[13px] font-semibold font-heading text-[#d0d0e0] group-hover:text-[#e4e4f0] transition-colors">
              {card.title}
            </h3>
            <p className="text-[10px] text-[#42425a] mt-1">
              {card.description}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add src/components/hub-view.tsx
git commit -m "feat: add HubView with branding, agent card, and tool cards"
```

---

### Task 7: Rewrite page.tsx as hub/panel orchestrator

**Files:**
- Modify: `src/app/page.tsx`

- [ ] **Step 1: Replace page.tsx with hub/panel state management**

Replace the entire `src/app/page.tsx` with:

```tsx
"use client";

import { useState } from "react";
import { HubView } from "@/components/hub-view";
import { PanelShell } from "@/components/panel-shell";
import { PrdPanel } from "@/components/panels/prd-panel";
import { LogPanel } from "@/components/panels/log-panel";
import { ApiPanel } from "@/components/panels/api-panel";
import { PrdIcon, LogsIcon, ApiIcon } from "@/components/icons";

type ActivePanel = null | "prd" | "logs" | "api";

const PANEL_CONFIG = {
  prd: {
    title: "PRD Review",
    icon: <PrdIcon />,
    accentColor: "#a78bfa",
    component: PrdPanel,
  },
  logs: {
    title: "Log Analysis",
    icon: <LogsIcon />,
    accentColor: "#f59e0b",
    component: LogPanel,
  },
  api: {
    title: "API Testing",
    icon: <ApiIcon />,
    accentColor: "#34d399",
    component: ApiPanel,
  },
} as const;

export default function Home() {
  const [activePanel, setActivePanel] = useState<ActivePanel>(null);

  if (activePanel) {
    const config = PANEL_CONFIG[activePanel];
    const PanelComponent = config.component;

    return (
      <div className="min-h-screen">
        <PanelShell
          title={config.title}
          icon={config.icon}
          accentColor={config.accentColor}
          onBack={() => setActivePanel(null)}
        >
          <PanelComponent />
        </PanelShell>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center">
      <HubView onOpenPanel={setActivePanel} />
    </div>
  );
}
```

- [ ] **Step 2: Verify the hub renders correctly**

Run: `cd /home/ahmad/qa-copilot && npm run dev`
Open: http://localhost:3000
Expected: Hub view with Litmus branding, agent card with input, 3 tool cards below. Clicking a tool card should switch to that panel's inner view with back button.

- [ ] **Step 3: Commit**

```bash
git add src/app/page.tsx
git commit -m "feat: rewrite page.tsx as hub/panel orchestrator"
```

---

### Task 8: Restyle prd-panel.tsx for new design

**Files:**
- Modify: `src/components/panels/prd-panel.tsx`

- [ ] **Step 1: Update PrdPanel to use new card pattern**

In `src/components/panels/prd-panel.tsx`, replace the return statement (the JSX starting at `return (` through the final `);`) with:

```tsx
  return (
    <div className="flex flex-col gap-3">
      {/* Upload view */}
      {!hasFile && (
        <div className="flex flex-col gap-3">
          <div
            className="litmus-card p-6"
            style={{ "--card-accent": "#a78bfa" } as React.CSSProperties}
          >
            <div
              className={`drop-border cursor-pointer ${dragOver ? "drop-active" : ""}`}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <div className="px-4 py-8 flex flex-col items-center gap-2">
                {isUploading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-[#48485e]" />
                    <p className="text-xs text-[#48485e]">Parsing...</p>
                  </>
                ) : (
                  <>
                    <FileUp className="h-4 w-4 text-[#33334a]" />
                    <p className="text-[13px] text-[#5a5a6e]">
                      Drop PRD here or click to upload
                    </p>
                    <p className="text-[10px] text-[#33334a]">PDF, DOCX, TXT, Markdown</p>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-center gap-2">
            <span className="text-[11px] text-[#33334a]">Demo:</span>
            {DEMO_PRDS.map((prd) => (
              <a
                key={prd.file}
                href={prd.file}
                download
                className="inline-flex items-center gap-1 text-[11px] text-[#42425a] hover:text-[#d0d0e0] transition-colors"
              >
                <Download className="h-2.5 w-2.5" />
                {prd.label}
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Analysis results */}
      {hasFile && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <Badge
              variant="secondary"
              className="flex items-center gap-1.5 px-2 py-0.5 bg-[#12122a] border border-[#1a1a2e]"
            >
              <FileText className="h-2.5 w-2.5 text-[#48485e]" />
              <span className="max-w-28 truncate text-[11px] font-normal">{file.name}</span>
            </Badge>
            {totalCount > 0 && (
              <span className="text-[11px] tabular-nums text-[#48485e]">
                {completedCount}/{totalCount}
              </span>
            )}
          </div>

          {totalCount > 0 && completedCount < totalCount && (
            <div className="w-full bg-[#12122a] rounded-full h-1 overflow-hidden">
              <div
                className="h-1 rounded-full transition-all duration-500"
                style={{
                  width: `${(completedCount / totalCount) * 100}%`,
                  background: "linear-gradient(90deg, #a78bfa, #8b6ff0)",
                }}
              />
            </div>
          )}

          <div className="space-y-2">
            {sections.map((section) => (
              <SectionCard
                key={section.id}
                id={section.id}
                title={section.title}
                description={section.description}
                status={section.status}
                content={section.content}
                deeperPrompts={section.deeperPrompts}
                documentId={file.id}
                onRegenerate={() => generateSection(section.id)}
              />
            ))}
          </div>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.doc,.docx,.txt,.md"
        className="hidden"
        onChange={handleFileSelect}
      />
    </div>
  );
```

Also remove the `ScrollArea` import from the top of the file since it's no longer used. Remove the `{ ScrollArea }` from the import line.

- [ ] **Step 2: Verify PRD panel renders in the new shell**

Run: `cd /home/ahmad/qa-copilot && npm run dev`
Open: http://localhost:3000, click PRD Review
Expected: Panel shell with back button, drop zone card with violet accent line, demo links below

- [ ] **Step 3: Commit**

```bash
git add src/components/panels/prd-panel.tsx
git commit -m "feat: restyle PrdPanel for new card pattern"
```

---

### Task 9: Restyle log-panel.tsx for new design

**Files:**
- Modify: `src/components/panels/log-panel.tsx`

- [ ] **Step 1: Update LogPanel to use new card pattern**

In `src/components/panels/log-panel.tsx`, replace the return statement (the JSX starting at `return (` through the final `);`) with:

```tsx
  return (
    <div className="flex flex-col gap-3">
      {/* Input section */}
      {!hasResults && (
        <div className="flex flex-col gap-3">
          <div
            className="litmus-card p-5"
            style={{ "--card-accent": "#f59e0b" } as React.CSSProperties}
          >
            <div
              className={`relative ${dragOver ? "ring-2 ring-[#f59e0b50] rounded-lg" : ""}`}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
            >
              <Textarea
                value={logs}
                onChange={(e) => setLogs(e.target.value)}
                placeholder="Paste your logs here..."
                className="min-h-[140px] max-h-[240px] resize-y text-[11px] font-mono leading-relaxed bg-[#08080f] border-[#1a1a2e]"
                rows={8}
              />
            </div>

            <div className="flex items-center justify-between mt-3">
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-[11px] h-7 px-2 border-[#1a1a2e] bg-transparent"
                >
                  <FileUp className="h-3 w-3 mr-1" />
                  Upload
                </Button>
                <button
                  onClick={() => setLogs(SAMPLE_LOGS)}
                  className="text-[11px] text-[#42425a] hover:text-[#d0d0e0] transition-colors underline underline-offset-2"
                >
                  Try sample
                </button>
              </div>
              <Button
                onClick={startAnalysis}
                disabled={!logs.trim() || isAnalyzing}
                size="sm"
                className="text-[11px] h-7 px-3 bg-[#f59e0b] text-[#07070c] hover:bg-[#d4890a]"
              >
                {isAnalyzing ? (
                  <Loader2 className="h-3 w-3 animate-spin mr-1" />
                ) : (
                  <Play className="h-3 w-3 mr-1" />
                )}
                Analyze
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Results */}
      {hasResults && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] tabular-nums text-[#48485e]">
              {completedCount}/{results.length} analyzed
            </span>
            <button
              onClick={() => setResults([])}
              className="text-[11px] text-[#42425a] hover:text-[#d0d0e0] transition-colors underline underline-offset-2"
            >
              New analysis
            </button>
          </div>

          {completedCount < results.length && (
            <div className="w-full bg-[#12122a] rounded-full h-1 overflow-hidden">
              <div
                className="h-1 rounded-full transition-all duration-500"
                style={{
                  width: `${(completedCount / results.length) * 100}%`,
                  background: "linear-gradient(90deg, #f59e0b, #d4890a)",
                }}
              />
            </div>
          )}

          <div className="space-y-2">
            {results.map((result) => (
              <div
                key={result.id}
                className="litmus-card overflow-hidden"
                style={{ "--card-accent": "#f59e0b" } as React.CSSProperties}
              >
                <button
                  onClick={() => result.status === "complete" && setExpandedId(expandedId === result.id ? null : result.id)}
                  className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-[#ffffff06] transition-colors"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-[#f59e0b] opacity-60" />
                      <h3 className="font-semibold text-xs text-[#d0d0e0]">{result.title}</h3>
                      {result.status === "generating" && (
                        <Badge className="text-[10px] h-4 bg-[#f59e0b10] text-[#f59e0b] border-[#f59e0b30]">
                          <Loader2 className="h-2 w-2 animate-spin mr-0.5" />
                          Analyzing
                        </Badge>
                      )}
                      {result.status === "complete" && (
                        <Badge className="text-[10px] h-4 bg-[#f59e0b08] text-[#f59e0b90] border-[#f59e0b20]">
                          Done
                        </Badge>
                      )}
                      {result.status === "error" && (
                        <Badge variant="destructive" className="text-[10px] h-4">Error</Badge>
                      )}
                    </div>
                  </div>
                  {result.status === "complete" && (
                    <div className="shrink-0 text-[#48485e]">
                      {expandedId === result.id ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                    </div>
                  )}
                </button>

                {expandedId === result.id && result.status === "complete" && (
                  <div className="border-t border-[#12122a]">
                    <div className="px-4 py-3">
                      <div className="section-content prose prose-sm max-w-none dark:prose-invert">
                        <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                          {cleanMarkdown(result.content)}
                        </ReactMarkdown>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept=".log,.txt,.json,.csv"
        className="hidden"
        onChange={handleFileUpload}
      />
    </div>
  );
```

Also remove the `ScrollArea` import from the top of the file.

- [ ] **Step 2: Verify Log panel renders correctly**

Run: `cd /home/ahmad/qa-copilot && npm run dev`
Open: http://localhost:3000, click Log Analysis
Expected: Panel shell with amber accent, textarea input, upload/sample buttons, analyze button in amber

- [ ] **Step 3: Commit**

```bash
git add src/components/panels/log-panel.tsx
git commit -m "feat: restyle LogPanel for new card pattern"
```

---

### Task 10: Restyle api-panel.tsx for new design

**Files:**
- Modify: `src/components/panels/api-panel.tsx`

- [ ] **Step 1: Update ApiPanel to use new card pattern**

In `src/components/panels/api-panel.tsx`, replace the return statement (the JSX starting at `return (` through the final `);`) with:

```tsx
  return (
    <div className="flex flex-col gap-3">
      {/* Request builder */}
      <div
        className="litmus-card p-5 space-y-3"
        style={{ "--card-accent": "#34d399" } as React.CSSProperties}
      >
        {/* Presets */}
        <div className="flex flex-wrap gap-1.5">
          {API_PRESETS.map((preset) => (
            <button
              key={preset.id}
              onClick={() => applyPreset(preset.id)}
              className="text-[11px] px-2 py-1 rounded border border-[#1a1a2e] hover:border-[#34d39950] hover:bg-[#34d39908] transition-all text-[#42425a] hover:text-[#d0d0e0]"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* Method + URL */}
        <div className="flex gap-1.5">
          <select
            value={method}
            onChange={(e) => {
              setMethod(e.target.value);
              if (!["POST", "PUT", "PATCH"].includes(e.target.value)) setShowBody(false);
            }}
            className="h-8 w-24 rounded-md border border-[#1a1a2e] bg-[#08080f] px-2 text-xs font-medium text-[#d0d0e0] focus:outline-none focus:ring-2 focus:ring-[#34d39950]"
          >
            {METHODS.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
          <Input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://api.example.com/endpoint"
            className="flex-1 text-xs font-mono h-8 bg-[#08080f] border-[#1a1a2e]"
          />
        </div>

        {/* Collapsible headers/body */}
        <div className="flex gap-3">
          <button
            onClick={() => setShowHeaders(!showHeaders)}
            className="flex items-center gap-1 text-[11px] text-[#42425a] hover:text-[#d0d0e0] transition-colors"
          >
            {showHeaders ? <ChevronUp className="h-2.5 w-2.5" /> : <ChevronDown className="h-2.5 w-2.5" />}
            Headers
          </button>
          {hasBody && (
            <button
              onClick={() => setShowBody(!showBody)}
              className="flex items-center gap-1 text-[11px] text-[#42425a] hover:text-[#d0d0e0] transition-colors"
            >
              {showBody ? <ChevronUp className="h-2.5 w-2.5" /> : <ChevronDown className="h-2.5 w-2.5" />}
              Body
            </button>
          )}
        </div>
        {showHeaders && (
          <Textarea
            value={headers}
            onChange={(e) => setHeaders(e.target.value)}
            placeholder="Content-Type: application/json"
            className="min-h-[48px] max-h-20 resize-y text-[11px] font-mono bg-[#08080f] border-[#1a1a2e]"
            rows={2}
          />
        )}
        {showBody && hasBody && (
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder='{"key": "value"}'
            className="min-h-[60px] max-h-28 resize-y text-[11px] font-mono bg-[#08080f] border-[#1a1a2e]"
            rows={3}
          />
        )}

        <Button
          onClick={generateTests}
          disabled={!url.trim() || isGenerating}
          size="sm"
          className="text-[11px] h-7 px-3 w-full bg-[#34d399] text-[#07070c] hover:bg-[#2ab383]"
        >
          {isGenerating ? (
            <Loader2 className="h-3 w-3 animate-spin mr-1" />
          ) : (
            <Zap className="h-3 w-3 mr-1" />
          )}
          Generate Test Cases
        </Button>
      </div>

      {/* Test case results */}
      {hasTests && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] tabular-nums text-[#48485e]">
              {totalRan > 0
                ? `${passCount} pass, ${failCount} fail, ${testCases.length - totalRan} pending`
                : `${testCases.length} tests generated`
              }
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={runAll}
              disabled={runAllActive || !!executingId}
              className="text-[11px] h-6 px-2 border-[#1a1a2e] bg-transparent"
            >
              {runAllActive ? (
                <Loader2 className="h-2.5 w-2.5 animate-spin mr-1" />
              ) : (
                <Play className="h-2.5 w-2.5 mr-1" />
              )}
              Run All
            </Button>
          </div>

          <div className="space-y-1.5">
            {testCases.map((tc) => {
              const result = results.get(tc.id);
              const verdict = getPassFail(tc);
              const isExpanded = expandedId === tc.id;

              return (
                <div
                  key={tc.id}
                  className="litmus-card overflow-hidden"
                  style={{ "--card-accent": "#34d399" } as React.CSSProperties}
                >
                  <button
                    onClick={() => setExpandedId(isExpanded ? null : tc.id)}
                    className="w-full px-3 py-2 flex items-center justify-between text-left hover:bg-[#ffffff06] transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="shrink-0">
                        {verdict === "pass" && (
                          <div className="h-4 w-4 rounded-full bg-emerald-500/10 flex items-center justify-center">
                            <Check className="h-2.5 w-2.5 text-emerald-400" />
                          </div>
                        )}
                        {verdict === "fail" && (
                          <div className="h-4 w-4 rounded-full bg-red-500/10 flex items-center justify-center">
                            <X className="h-2.5 w-2.5 text-red-400" />
                          </div>
                        )}
                        {verdict === "pending" && (
                          <div className="h-4 w-4 rounded-full bg-[#12122a] flex items-center justify-center">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#33334a]" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-[11px] font-medium truncate text-[#d0d0e0]">{tc.name}</h4>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <Badge variant="outline" className="text-[10px] font-mono px-1 py-0 h-3.5 border-[#1a1a2e] text-[#48485e]">
                            {tc.method}
                          </Badge>
                          <span className="text-[10px] text-[#33334a]">
                            {tc.expectedStatus}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {result && (
                        <span className="text-[10px] tabular-nums text-[#48485e]">
                          {result.duration}ms
                        </span>
                      )}
                      {isExpanded ? <ChevronUp className="h-3 w-3 text-[#48485e]" /> : <ChevronDown className="h-3 w-3 text-[#48485e]" />}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-[#12122a] px-3 py-2.5 space-y-2">
                      <p className="text-[11px] text-[#48485e]">{tc.description}</p>

                      <div className="text-[11px] font-mono bg-[#08080f] rounded p-2 space-y-0.5 text-[#42425a]">
                        <div className="truncate"><span className="text-[#33334a]">URL:</span> {tc.url}</div>
                        {tc.body && (
                          <div className="truncate"><span className="text-[#33334a]">Body:</span> {typeof tc.body === "string" ? tc.body : JSON.stringify(tc.body)}</div>
                        )}
                      </div>

                      {result && (
                        <div className={`text-[11px] rounded p-2 space-y-1 ${
                          verdict === "pass"
                            ? "bg-emerald-500/5 border border-emerald-500/15"
                            : "bg-red-500/5 border border-red-500/15"
                        }`}>
                          <div className="flex items-center justify-between">
                            <span className="font-medium text-[#d0d0e0]">{result.status} {result.statusText}</span>
                            <span className="text-[#48485e]">{result.duration}ms</span>
                          </div>
                          {result.body && (
                            <pre className="max-h-20 overflow-auto text-[10px] text-[#42425a] whitespace-pre-wrap">
                              {result.body.slice(0, 300)}{result.body.length > 300 ? "..." : ""}
                            </pre>
                          )}
                          {verdict === "fail" && (
                            <p className="text-red-400 text-[10px]">
                              Expected {tc.expectedStatus}, got {result.status}
                            </p>
                          )}
                        </div>
                      )}

                      {!result && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={(e) => { e.stopPropagation(); runTest(tc); }}
                          disabled={!!executingId}
                          className="text-[11px] h-6 px-2 border-[#1a1a2e] bg-transparent"
                        >
                          {executingId === tc.id ? (
                            <Loader2 className="h-2.5 w-2.5 animate-spin mr-1" />
                          ) : (
                            <Play className="h-2.5 w-2.5 mr-1" />
                          )}
                          Run
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
```

Also remove the `ScrollArea` import from the top of the file.

- [ ] **Step 2: Verify API panel renders correctly**

Run: `cd /home/ahmad/qa-copilot && npm run dev`
Open: http://localhost:3000, click API Testing
Expected: Panel shell with emerald accent, preset buttons, request builder, generate button in emerald

- [ ] **Step 3: Commit**

```bash
git add src/components/panels/api-panel.tsx
git commit -m "feat: restyle ApiPanel for new card pattern"
```

---

### Task 11: Restyle section-card.tsx for new design

**Files:**
- Modify: `src/components/section-card.tsx`

- [ ] **Step 1: Update SectionCard styles**

In `src/components/section-card.tsx`, replace the outer div and header button classes. Change the opening `<div>` of the component (line 190) from:

```tsx
    <div className="section-card card-textured overflow-hidden rounded-xl border border-[oklch(0.72_0.08_285_/_0.15)]">
```

to:

```tsx
    <div className="litmus-card overflow-hidden" style={{ "--card-accent": "#a78bfa" } as React.CSSProperties}>
```

Replace the header button className from:

```tsx
        className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-muted/30 transition-colors"
```

to:

```tsx
        className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[#ffffff06] transition-colors"
```

Replace all instances of `border-[oklch(0.72_0.08_285_/_0.12)]` with `border-[#12122a]`.

Replace all instances of `bg-[oklch(0.60_0.16_285_/_0.10)]` with `bg-[#a78bfa10]`.
Replace all instances of `text-[oklch(0.50_0.18_285)]` with `text-[#a78bfa]`.
Replace all instances of `border-[oklch(0.70_0.12_285_/_0.25)]` with `border-[#a78bfa30]`.
Replace all instances of `bg-[oklch(0.65_0.12_285_/_0.08)]` with `bg-[#a78bfa08]`.
Replace all instances of `text-[oklch(0.50_0.14_285)]` with `text-[#a78bfa90]`.
Replace all instances of `border-[oklch(0.70_0.10_285_/_0.20)]` with `border-[#a78bfa20]`.

In the GeneratingProgress component, replace the progress bar background from:

```tsx
                    background: "linear-gradient(90deg, oklch(0.58 0.16 285), oklch(0.65 0.12 278))",
```

to:

```tsx
                    background: "linear-gradient(90deg, #a78bfa, #8b6ff0)",
```

Replace `bg-muted/10` with `bg-[#12122a]`.
Replace `hover:bg-muted/30` with `hover:bg-[#ffffff06]` (if any remain).
Replace `bg-muted/40` with `bg-[#12122a]`.
Replace `bg-primary` with `bg-[#a78bfa]` for the user refinement bubble.
Replace `text-primary-foreground` with `text-[#07070c]` for the user refinement bubble.
Replace `bg-primary animate-pulse` with `bg-[#a78bfa] animate-pulse` for the typing indicator.

- [ ] **Step 2: Verify section cards render in PRD panel**

Run: `cd /home/ahmad/qa-copilot && npm run dev`
Open: http://localhost:3000, click PRD Review, upload a document
Expected: Section cards use new litmus-card style with violet accent line, no card-textured background, no oklch borders

- [ ] **Step 3: Commit**

```bash
git add src/components/section-card.tsx
git commit -m "feat: restyle SectionCard for new card pattern"
```

---

### Task 12: Build verification

**Files:** None (verification only)

- [ ] **Step 1: Run production build**

Run: `cd /home/ahmad/qa-copilot && npm run build`
Expected: Build succeeds with no errors

- [ ] **Step 2: Run lint**

Run: `cd /home/ahmad/qa-copilot && npm run lint`
Expected: No lint errors

- [ ] **Step 3: Manual smoke test**

Open: http://localhost:3000
Verify:
1. Hub renders: branding with tuning fork icon, agent card with input, 3 tool cards
2. Agent chat: type a message, card expands to show conversation, close button collapses
3. Click PRD Review: panel shell with back button, drop zone, clicking back returns to hub
4. Click Log Analysis: panel shell with amber accent, textarea, sample logs button works
5. Click API Testing: panel shell with emerald accent, presets load, request builder works
6. All three panels: back button and Litmus wordmark both return to hub

- [ ] **Step 4: Commit any remaining fixes**

```bash
git add -A
git commit -m "fix: address any issues found during smoke test"
```

(Only if fixes were needed)
