# Test Automation Panel

## Overview

Replace the current API Testing panel with a browser automation demo panel. An embedded mock SaaS web app runs inside an iframe; a dedicated AI Test Agent takes natural language prompts ("test login 10 times", "find all the bugs", "try to break the settings form") and generates executable test plans. The execution engine runs steps against the mock app visually in real-time while streaming results as a step-by-step test runner log.

Same panel slot in the hub (emerald accent `#34d399`), same PanelShell wrapper, same hub card position. Replaces `api-panel.tsx` and `lib/api-testing.ts`. The proxy route (`/api/proxy`) can be removed or left dormant.

## Mock SaaS App

A self-contained vanilla HTML/CSS/JS application running in an iframe. No React - keeps it isolated and lightweight.

### Screens

**Login** (`#/login`, default)
- Email input, password input, "Sign In" button, "Forgot password?" link
- Valid credentials: `admin@litmus.io` / `password123`
- Invalid credentials show a red error banner: "Invalid email or password"

**Dashboard** (`#/dashboard`)
- Top nav bar: DemoApp logo, links (Dashboard, Settings, Profile), user avatar (circle with initial "A"), Logout button (red text)
- Welcome message: "Welcome back, Admin" with subtitle "Here's your overview for today"
- 3 stat cards in a row: Users (2,847, +12.5%), Revenue ($48.2K, +8.1%), Uptime (99.9%, Last 30 days)
- Recent Activity table: Event, User, Date columns, 4 rows of data

**Settings** (`#/settings`)
- Form fields: Display Name (text input, prefilled "Admin"), Email (text input, prefilled "admin@litmus.io"), Notifications (toggle, on by default), Timezone (dropdown, "UTC-8 Pacific" selected)
- "Save Changes" button (blue)
- Success toast appears on save: "Settings saved successfully"

**Profile** (`#/profile`)
- Read-only display: Name ("Admin"), Email ("admin@litmus.io"), Role ("Administrator"), Member Since ("January 2024")
- "Edit Profile" button

### Seeded Bugs (5)

1. **Settings email: no validation** - The email field accepts any string ("notanemail", empty, "x"). No client-side validation. A real app would reject these.

2. **Logout doesn't work** - Clicking Logout does not navigate to `/login` and does not clear the session. User stays on the current page. The nav still shows the logged-in state.

3. **Profile Edit button disabled with no explanation** - The "Edit Profile" button has `disabled` attribute but no tooltip, no aria-label, and no visible explanation of why it's disabled. Accessibility and usability issue.

4. **Inconsistent date formats** - The Dashboard activity table uses 4 different date formats across its 4 rows: "Apr 8, 2026", "2026-04-07", "Apr 7", "04/06/2026". No consistent formatting.

5. **Settings Save with no changes** - Clicking "Save Changes" without modifying any field still shows the success toast "Settings saved successfully". No dirty-check. Misleading feedback.

### Technical Details

- Hash-based routing: `#/login`, `#/dashboard`, `#/settings`, `#/profile`
- State: `{ loggedIn: boolean, user: { name, email, role } | null, screen: string }`
- Login sets `loggedIn: true`, stores user, navigates to `#/dashboard`
- Each screen is a render function that writes HTML into the iframe body
- Light theme (white/gray) to visually contrast with Litmus dark UI
- Fake browser chrome above the iframe: three dots + URL bar showing current path

### Visual Feedback During Execution

- Elements being interacted with get a green outline (`2px solid #34d399`, 500ms)
- Fill actions animate character by character (~50ms per character)
- Click actions show a brief flash/highlight on the element
- Navigation transitions use a subtle fade

## Command Protocol (iframe + postMessage)

Parent window sends commands to the iframe. Iframe executes against its DOM and posts results back.

### Commands

| Command | Params | Behavior |
|---------|--------|----------|
| `navigate` | `{ path: "/login" }` | Switch screen by updating hash |
| `fill` | `{ selector: "email", value: "admin@litmus.io" }` | Type into input with character animation |
| `click` | `{ selector: "Sign In" }` | Click element by text/name |
| `clear` | `{ selector: "email" }` | Clear an input field |
| `assert` | `{ selector: "Welcome", exists: true }` | Check element exists |
| `assert` | `{ selector: ".error", text: "Invalid credentials" }` | Check element text content |
| `wait` | `{ ms: 300 }` | Pause for visual pacing |
| `snapshot` | `{}` | Return current DOM state |

### Message Format

Parent to iframe:
```json
{ "type": "command", "id": "cmd-1", "action": "fill", "selector": "email", "value": "admin@litmus.io" }
```

Iframe to parent:
```json
{ "type": "result", "id": "cmd-1", "status": "ok", "detail": "Filled 'email' with 'admin@litmus.io'" }
```

Snapshot response:
```json
{
  "type": "result",
  "id": "cmd-2",
  "status": "ok",
  "screen": "/dashboard",
  "url": "app.litmus-demo.local/dashboard",
  "elements": [
    { "type": "button", "text": "Logout", "enabled": true },
    { "type": "link", "text": "Settings", "enabled": true },
    { "type": "text", "content": "Welcome back, Admin" }
  ],
  "errors": []
}
```

### Selector Resolution Order

1. Button/link by text content (case-insensitive)
2. Input by `name` or `placeholder` attribute
3. Element by `data-testid`
4. CSS selector as fallback

## Test Agent

A dedicated AI agent for this panel. New API route `/api/test-agent`, separate from `/api/chat`.

### System Prompt

The agent's system prompt includes:
- Full description of the mock app: all screens, all elements on each screen, valid credentials, expected behaviors
- The complete command protocol with all available actions and params
- The current DOM snapshot (injected per request)
- QA testing instincts: test boundaries, negative cases, check for missing validation, accessibility, visual consistency, data formatting

The agent interprets user intent rather than parsing commands literally:
- "log in and out 10 times" → 10 login/logout cycles with session verification
- "try to break the settings form" → empty fields, invalid email, XSS strings, very long input, SQL injection
- "find all the bugs" → systematic exploration of every screen checking for issues
- "check if logout works" → login, logout, then verify session is actually cleared
- "test accessibility" → check for missing labels, disabled elements without explanation, keyboard navigation

### API Contract

**Request:**
```json
{
  "prompt": "test login with 5 invalid passwords then 1 valid",
  "snapshot": {
    "screen": "/login",
    "elements": [
      { "type": "input", "name": "email", "value": "", "placeholder": "Email" },
      { "type": "input", "name": "password", "value": "", "placeholder": "Password" },
      { "type": "button", "text": "Sign In" },
      { "type": "link", "text": "Forgot password?" }
    ],
    "errors": [],
    "url": "app.litmus-demo.local/login"
  }
}
```

**Response:** Streaming JSON. The agent returns a test plan with a plan description and grouped steps:

```json
{
  "plan": "Login validation test - 5 invalid attempts followed by 1 valid login",
  "groups": [
    {
      "label": "Invalid login 1/5",
      "steps": [
        { "action": "navigate", "path": "/login" },
        { "action": "fill", "selector": "email", "value": "wrong@test.com" },
        { "action": "fill", "selector": "password", "value": "badpass1" },
        { "action": "click", "selector": "Sign In" },
        { "action": "assert", "selector": ".error", "text": "Invalid email or password", "exists": true }
      ]
    }
  ]
}
```

Single-step commands (no cycles) use a single group with an appropriate label.

## Panel Layout

Lives inside PanelShell (max-width 640px, centered, emerald accent).

### Structure (top to bottom)

1. **PanelShell header** - Back button + "Test Automation" + panel icon + Litmus wordmark (existing pattern)

2. **Mock app card** (`litmus-card`, emerald accent line)
   - Browser chrome bar: three gray dots + URL bar (monospace, shows current mock app path)
   - Iframe content below: the mock SaaS app (light theme)
   - Minimum height: ~220px for login, ~300px for dashboard

3. **Chat input card** (`litmus-card`, subtle emerald accent)
   - Single-line text input: "Describe what to test..."
   - Emerald play/send button (32x32, gradient `#34d399` to `#2ab383`)
   - Disabled while a test run is active

4. **Results card** (`litmus-card`, subtle emerald accent) - appears after first test run
   - **Plan header**: one-line description + detail text
   - **Progress bar**: visual progress across groups (only if multiple groups)
   - **Group list**: collapsible groups, each showing:
     - Collapsed: status icon (checkmark/X/spinner/circle) + label + step count + duration
     - Expanded: individual steps with status, command, detail, duration
   - **Failed groups**: auto-expanded with bug detail (red background)
   - **Active group**: auto-expanded showing step-by-step progress
   - **Pending groups**: dimmed
   - **Summary bar** (bottom): "N passed, N bugs found" + total elapsed time. Updates live during execution.

### Step Status Indicators

| State | Icon | Color |
|-------|------|-------|
| Passed | Checkmark `✓` | `#34d399` (emerald) |
| Failed | X `✗` | `#ef4444` (red) |
| Running | Spinner | `#f59e0b` (amber) |
| Pending | Circle `○` | `#33334a` (dimmed) |

### Bug Detail (inline, below failed step or group)

Red-tinted background (`#ef444406`), shows:
- **BUG:** one-line summary
- Evidence: what was expected vs what was found
- Specific values/elements involved

## Execution Engine

Client-side JavaScript that orchestrates test plan execution. Lives in the panel component (or a dedicated hook).

### Flow

1. User types prompt, clicks send
2. Engine sends `snapshot` command to iframe
3. Iframe returns current DOM state
4. Engine calls `/api/test-agent` with prompt + snapshot
5. Receives complete test plan JSON
6. Iterates through groups and steps sequentially:
   - Send command to iframe via postMessage
   - Wait for result
   - Update results UI (step status, duration)
   - 300ms delay between steps for visual pacing
7. After all steps complete, show summary

### Error Handling

- If iframe doesn't respond within 5 seconds: mark step as failed with "Timeout - element not found or app unresponsive"
- If agent returns invalid JSON: show "Failed to generate test plan. Try rephrasing your request."
- If a step fails: mark it failed, continue remaining steps (don't abort the run)

## Hub View Changes

Update the hub card for this panel:
- Title: "Test Automation" (was "API Testing")
- Description: "AI-powered browser test automation" (was "Build, test, and validate API endpoints")
- Icon: keep the existing API/checkmark icon or update to a browser-test themed SVG
- Accent: `#34d399` (unchanged)

## Files to Create

- `src/components/panels/test-panel.tsx` - Main panel component (replaces api-panel.tsx)
- `public/mock-app.html` - The mock SaaS app (vanilla HTML/CSS/JS, served as static file via iframe `src="/mock-app.html"`)
- `src/lib/test-automation.ts` - Command protocol types, execution engine, agent system prompt
- `src/app/api/test-agent/route.ts` - Dedicated API route for the test agent

## Files to Modify

- `src/app/page.tsx` - Update PANEL_CONFIG: swap api-panel for test-panel, update title/description
- `src/components/hub-view.tsx` - Update the card title and description for the third panel

## Files to Remove (or leave dormant)

- `src/components/panels/api-panel.tsx` - Replaced by test-panel.tsx
- `src/lib/api-testing.ts` - No longer needed (presets, domain allowlist, test gen prompt)
- `src/app/api/proxy/route.ts` - No longer needed (was for proxying API requests)

## Scope

- Replaces the API Testing panel entirely
- No new npm dependencies (mock app is vanilla JS, postMessage is native)
- No Playwright or external browser automation
- Dark mode only, desktop only (matching existing panels)
- Same streaming pattern as other panels (fetch + ReadableStream)
