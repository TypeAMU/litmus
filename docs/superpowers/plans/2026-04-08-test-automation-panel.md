# Test Automation Panel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the API Testing panel with an embedded mock SaaS app + AI test agent that executes browser tests visually in real-time.

**Architecture:** A vanilla HTML mock app runs in an iframe inside the panel. The user types natural language prompts, a dedicated Claude-powered test agent generates a structured test plan (JSON), and a client-side execution engine sends commands to the iframe via postMessage. Results stream as a step-by-step log with pass/fail indicators.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript, Anthropic SDK (streaming), vanilla HTML/CSS/JS (mock app), postMessage API

---

## File Structure

| File | Responsibility |
|------|---------------|
| `src/lib/test-automation.ts` | **Create** — Types (commands, test plans, snapshots), agent system prompt, selector resolution docs |
| `public/mock-app.html` | **Create** — Self-contained mock SaaS app (login, dashboard, settings, profile) with postMessage command handler, 5 seeded bugs |
| `src/app/api/test-agent/route.ts` | **Create** — Dedicated API route: receives prompt + snapshot, streams test plan JSON from Claude |
| `src/components/panels/test-panel.tsx` | **Create** — Main panel: iframe with browser chrome, chat input, execution engine, results display |
| `src/components/icons.tsx` | **Modify** — Add `TestIcon` SVG component |
| `src/app/page.tsx` | **Modify** — Swap `ApiPanel` → `TestPanel` in PANEL_CONFIG |
| `src/components/hub-view.tsx` | **Modify** — Update third tool card: title, description, icon |
| `src/app/api/chat/route.ts` | **Modify** — Remove `API_TEST_SYSTEM_PROMPT` import and `isApiTesting` branch |
| `src/components/panels/api-panel.tsx` | **Delete** — Replaced by test-panel.tsx |
| `src/lib/api-testing.ts` | **Delete** — No longer needed |
| `src/app/api/proxy/route.ts` | **Delete** — No longer needed |

---

### Task 1: Types and Agent System Prompt

**Files:**
- Create: `src/lib/test-automation.ts`

- [ ] **Step 1: Create the types and system prompt file**

```typescript
// src/lib/test-automation.ts

// ── Command Protocol Types ─────────────────────────────────────────────

export type CommandAction =
  | "navigate"
  | "fill"
  | "click"
  | "clear"
  | "assert"
  | "wait"
  | "snapshot";

export interface TestCommand {
  action: CommandAction;
  /** Selector: text content, input name/placeholder, data-testid, or CSS selector */
  selector?: string;
  /** For navigate */
  path?: string;
  /** For fill */
  value?: string;
  /** For assert — check element exists */
  exists?: boolean;
  /** For assert — check element text */
  text?: string;
  /** For wait — milliseconds */
  ms?: number;
}

export interface TestStep extends TestCommand {
  status: "pending" | "running" | "passed" | "failed";
  detail?: string;
  duration?: number;
}

export interface TestGroup {
  label: string;
  steps: TestStep[];
  status: "pending" | "running" | "passed" | "failed";
  duration?: number;
  bugDetail?: string;
}

export interface TestPlan {
  plan: string;
  groups: TestGroup[];
}

// ── postMessage Protocol ───────────────────────────────────────────────

export interface CommandMessage {
  type: "command";
  id: string;
  action: CommandAction;
  selector?: string;
  path?: string;
  value?: string;
  exists?: boolean;
  text?: string;
  ms?: number;
}

export interface ResultMessage {
  type: "result";
  id: string;
  status: "ok" | "fail";
  detail: string;
  /** Only present for snapshot responses */
  screen?: string;
  url?: string;
  elements?: SnapshotElement[];
  errors?: string[];
}

export interface SnapshotElement {
  type: "input" | "button" | "link" | "text" | "select" | "toggle";
  name?: string;
  text?: string;
  content?: string;
  placeholder?: string;
  value?: string;
  enabled?: boolean;
  checked?: boolean;
}

export interface AppSnapshot {
  screen: string;
  url: string;
  elements: SnapshotElement[];
  errors: string[];
}

// ── Agent System Prompt ────────────────────────────────────────────────

export const TEST_AGENT_SYSTEM_PROMPT = `You are an expert QA automation agent inside the Litmus testing platform. You generate test plans for a mock SaaS web application.

## The Application Under Test

A simple SaaS app with 4 screens:

**Login (/login)** — default screen
- Input: "email" (placeholder "Email")
- Input: "password" (placeholder "Password")  
- Button: "Sign In"
- Link: "Forgot password?"
- Valid credentials: admin@litmus.io / password123
- Invalid credentials show error banner with text "Invalid email or password"

**Dashboard (/dashboard)** — after login
- Nav bar with links: "Dashboard", "Settings", "Profile"
- Button: "Logout" (red text)
- Welcome text: "Welcome back, Admin"
- 3 stat cards: Users (2,847), Revenue ($48.2K), Uptime (99.9%)
- Recent Activity table with 4 rows (Event, User, Date columns)

**Settings (/settings)**
- Input: "displayName" (prefilled "Admin")
- Input: "settingsEmail" (prefilled "admin@litmus.io")
- Toggle: "notifications" (on by default)
- Select: "timezone" (set to "UTC-8 Pacific")
- Button: "Save Changes"
- Shows success toast "Settings saved successfully" on save

**Profile (/profile)**
- Read-only display: Name, Email, Role, Member Since
- Button: "Edit Profile" (may be disabled)

## Available Commands

You output a JSON test plan. Each step is one command:

| action | params | what it does |
|--------|--------|-------------|
| navigate | path | Go to a screen: "/login", "/dashboard", "/settings", "/profile" |
| fill | selector, value | Type into an input field (by name or placeholder) |
| click | selector | Click a button or link (by visible text, case-insensitive) |
| clear | selector | Clear an input field |
| assert | selector, exists | Check if element with text/name exists (exists: true/false) |
| assert | selector, text | Check element contains specific text |
| wait | ms | Pause in milliseconds |
| snapshot | (none) | Capture current screen state |

Selectors match by: text content first, then input name/placeholder, then data-testid.

## Output Format

Return ONLY valid JSON. No markdown fences, no explanation, no text outside the JSON.

{
  "plan": "One sentence describing the test strategy",
  "groups": [
    {
      "label": "Group label (e.g. 'Login with valid credentials', 'Cycle 1/10')",
      "steps": [
        { "action": "navigate", "path": "/login" },
        { "action": "fill", "selector": "email", "value": "admin@litmus.io" },
        { "action": "click", "selector": "Sign In" },
        { "action": "assert", "selector": "Welcome back", "exists": true }
      ]
    }
  ]
}

## QA Instincts

You are a senior QA engineer. Interpret user intent intelligently:
- "test login 10 times" → 10 login cycles, each as a separate group
- "try to break the settings form" → test empty fields, invalid email like "notanemail", XSS strings like "<script>alert(1)</script>", very long input (200+ chars), SQL injection like "'; DROP TABLE users;--"
- "find all the bugs" → systematically visit every screen, check data consistency, try edge cases, verify all buttons work
- "check if logout works" → login, click logout, verify redirect to login, try navigating back
- "test accessibility" → check for disabled elements without explanation, missing labels, keyboard traps

Always start each group from a known state. If testing something on the dashboard, begin with a login flow if not already logged in.
Use assert commands to verify outcomes — don't just perform actions without checking results.
For repeated tests, vary the group labels (e.g. "Cycle 1/5", "Cycle 2/5").`;
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors (file only exports types and a string constant)

- [ ] **Step 3: Commit**

```bash
git add src/lib/test-automation.ts
git commit -m "feat: add test automation types and agent system prompt"
```

---

### Task 2: Mock SaaS App

**Files:**
- Create: `public/mock-app.html`

This is a self-contained HTML file with inline CSS and JS. It renders 4 screens (login, dashboard, settings, profile), handles hash-based routing, responds to postMessage commands, and contains 5 seeded bugs.

- [ ] **Step 1: Create the mock app HTML file**

```html
<!-- public/mock-app.html -->
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>DemoApp</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f8f9fa; color: #1a1a2e; min-height: 100vh; }

  /* Nav */
  .nav { background: white; border-bottom: 1px solid #e5e7eb; padding: 0 20px; display: flex; align-items: center; justify-content: space-between; height: 44px; }
  .nav-logo { font-size: 13px; font-weight: 700; color: #1a1a2e; }
  .nav-links { display: flex; gap: 16px; align-items: center; }
  .nav-link { font-size: 11px; color: #64748b; cursor: pointer; text-decoration: none; padding-bottom: 12px; margin-bottom: -1px; border-bottom: 2px solid transparent; }
  .nav-link:hover { color: #334155; }
  .nav-link.active { color: #2563eb; font-weight: 500; border-bottom-color: #2563eb; }
  .nav-right { display: flex; align-items: center; gap: 10px; }
  .nav-avatar { width: 24px; height: 24px; border-radius: 50%; background: #e0e7ff; display: flex; align-items: center; justify-content: center; font-size: 10px; color: #4338ca; font-weight: 600; }
  .nav-logout { font-size: 11px; color: #ef4444; cursor: pointer; background: none; border: none; font-family: inherit; }

  /* Pages */
  .page { padding: 20px; max-width: 600px; margin: 0 auto; }
  .page-title { font-size: 16px; font-weight: 600; color: #1a1a2e; margin-bottom: 4px; }
  .page-subtitle { font-size: 11px; color: #64748b; margin-bottom: 16px; }

  /* Login */
  .login-wrapper { display: flex; align-items: center; justify-content: center; min-height: calc(100vh - 20px); padding: 20px; }
  .login-card { width: 320px; background: white; border-radius: 12px; padding: 32px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
  .login-title { font-size: 18px; font-weight: 600; text-align: center; margin-bottom: 24px; }
  .form-group { margin-bottom: 14px; }
  .form-label { font-size: 11px; color: #64748b; display: block; margin-bottom: 4px; }
  .form-input { width: 100%; padding: 8px 12px; border: 1px solid #e5e7eb; border-radius: 6px; font-size: 13px; font-family: inherit; outline: none; transition: border-color 0.15s; }
  .form-input:focus { border-color: #2563eb; }
  .form-select { width: 100%; padding: 8px 12px; border: 1px solid #e5e7eb; border-radius: 6px; font-size: 13px; font-family: inherit; outline: none; background: white; }
  .btn-primary { width: 100%; padding: 10px; background: #2563eb; color: white; border: none; border-radius: 6px; font-size: 13px; font-weight: 500; cursor: pointer; font-family: inherit; transition: background 0.15s; }
  .btn-primary:hover { background: #1d4ed8; }
  .btn-primary:disabled { background: #94a3b8; cursor: not-allowed; }
  .login-forgot { text-align: center; margin-top: 12px; }
  .login-forgot a { font-size: 11px; color: #2563eb; text-decoration: none; }
  .error-banner { background: #fef2f2; border: 1px solid #fecaca; color: #dc2626; padding: 8px 12px; border-radius: 6px; font-size: 12px; margin-bottom: 14px; display: none; }
  .error-banner.visible { display: block; }

  /* Stats */
  .stats-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; margin-bottom: 16px; }
  .stat-card { background: white; border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px; }
  .stat-label { font-size: 10px; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px; }
  .stat-value { font-size: 20px; font-weight: 700; color: #1a1a2e; margin-top: 4px; }
  .stat-change { font-size: 10px; margin-top: 2px; }
  .stat-change.positive { color: #22c55e; }
  .stat-change.neutral { color: #64748b; }

  /* Table */
  .table-card { background: white; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden; }
  .table-header { padding: 10px 14px; border-bottom: 1px solid #e5e7eb; font-size: 12px; font-weight: 600; }
  table { width: 100%; border-collapse: collapse; font-size: 11px; }
  th { text-align: left; padding: 8px 14px; color: #64748b; font-weight: 500; border-bottom: 1px solid #f1f5f9; }
  td { padding: 8px 14px; color: #334155; border-bottom: 1px solid #f8fafc; }
  td.muted { color: #64748b; }

  /* Settings */
  .settings-card { background: white; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; }
  .toggle-wrapper { display: flex; align-items: center; justify-content: space-between; }
  .toggle { width: 36px; height: 20px; border-radius: 10px; background: #e5e7eb; position: relative; cursor: pointer; transition: background 0.2s; }
  .toggle.on { background: #2563eb; }
  .toggle-knob { width: 16px; height: 16px; border-radius: 50%; background: white; position: absolute; top: 2px; left: 2px; transition: left 0.2s; box-shadow: 0 1px 2px rgba(0,0,0,0.2); }
  .toggle.on .toggle-knob { left: 18px; }

  /* Toast */
  .toast { position: fixed; top: 16px; right: 16px; background: #065f46; color: white; padding: 10px 16px; border-radius: 8px; font-size: 12px; display: none; z-index: 100; box-shadow: 0 4px 12px rgba(0,0,0,0.15); }
  .toast.visible { display: block; }

  /* Profile */
  .profile-card { background: white; border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; }
  .profile-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #f1f5f9; font-size: 12px; }
  .profile-row:last-of-type { border-bottom: none; }
  .profile-label { color: #64748b; }
  .profile-value { color: #1a1a2e; font-weight: 500; }

  /* Automation highlight */
  .automation-highlight { outline: 2px solid #34d399; outline-offset: 2px; border-radius: 3px; transition: outline-color 0.3s; }
  .automation-flash { animation: flash 0.3s ease; }
  @keyframes flash { 0%, 100% { background-color: inherit; } 50% { background-color: rgba(52, 211, 153, 0.15); } }
</style>
</head>
<body>
<div id="app"></div>
<div id="toast" class="toast"></div>

<script>
// ── State ──────────────────────────────────────────────────────────────
const state = {
  loggedIn: false,
  user: null,
  screen: '/login',
};

const VALID_EMAIL = 'admin@litmus.io';
const VALID_PASSWORD = 'password123';

// ── Routing ────────────────────────────────────────────────────────────
function navigate(path) {
  state.screen = path;
  window.location.hash = path;
  render();
}

window.addEventListener('hashchange', () => {
  const path = window.location.hash.slice(1) || '/login';
  if (path !== state.screen) {
    state.screen = path;
    render();
  }
});

// ── Screens ────────────────────────────────────────────────────────────
function renderLogin() {
  return `
    <div class="login-wrapper">
      <div class="login-card">
        <h1 class="login-title">Sign In</h1>
        <div id="login-error" class="error-banner">Invalid email or password</div>
        <div class="form-group">
          <label class="form-label" for="email">Email</label>
          <input class="form-input" type="text" id="email" name="email" placeholder="Email" autocomplete="off">
        </div>
        <div class="form-group">
          <label class="form-label" for="password">Password</label>
          <input class="form-input" type="password" id="password" name="password" placeholder="Password" autocomplete="off">
        </div>
        <button class="btn-primary" id="signin-btn" onclick="handleLogin()">Sign In</button>
        <div class="login-forgot"><a href="#" onclick="event.preventDefault()">Forgot password?</a></div>
      </div>
    </div>
  `;
}

function renderDashboard() {
  if (!state.loggedIn) { navigate('/login'); return ''; }
  return `
    ${renderNav('dashboard')}
    <div class="page">
      <h1 class="page-title">Welcome back, Admin</h1>
      <p class="page-subtitle">Here's your overview for today</p>
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-label">Users</div>
          <div class="stat-value">2,847</div>
          <div class="stat-change positive">+12.5%</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Revenue</div>
          <div class="stat-value">$48.2K</div>
          <div class="stat-change positive">+8.1%</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Uptime</div>
          <div class="stat-value">99.9%</div>
          <div class="stat-change neutral">Last 30 days</div>
        </div>
      </div>
      <div class="table-card">
        <div class="table-header">Recent Activity</div>
        <table>
          <thead><tr><th>Event</th><th>User</th><th style="text-align:right">Date</th></tr></thead>
          <tbody>
            <tr><td>User registered</td><td class="muted">jane@test.com</td><td class="muted" style="text-align:right">Apr 8, 2026</td></tr>
            <tr><td>Payment received</td><td class="muted">john@demo.io</td><td class="muted" style="text-align:right">2026-04-07</td></tr>
            <tr><td>Settings updated</td><td class="muted">admin@litmus.io</td><td class="muted" style="text-align:right">Apr 7</td></tr>
            <tr><td>Export completed</td><td class="muted">sarah@corp.net</td><td class="muted" style="text-align:right">04/06/2026</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderSettings() {
  if (!state.loggedIn) { navigate('/login'); return ''; }
  return `
    ${renderNav('settings')}
    <div class="page">
      <h1 class="page-title">Settings</h1>
      <p class="page-subtitle">Manage your account preferences</p>
      <div class="settings-card">
        <div class="form-group">
          <label class="form-label" for="displayName">Display Name</label>
          <input class="form-input" type="text" id="displayName" name="displayName" value="Admin">
        </div>
        <div class="form-group">
          <label class="form-label" for="settingsEmail">Email</label>
          <input class="form-input" type="text" id="settingsEmail" name="settingsEmail" value="admin@litmus.io">
        </div>
        <div class="form-group">
          <div class="toggle-wrapper">
            <label class="form-label" style="margin-bottom:0">Notifications</label>
            <div class="toggle on" id="notifications" data-name="notifications" onclick="toggleNotif(this)">
              <div class="toggle-knob"></div>
            </div>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label" for="timezone">Timezone</label>
          <select class="form-select" id="timezone" name="timezone">
            <option value="utc-8" selected>UTC-8 Pacific</option>
            <option value="utc-5">UTC-5 Eastern</option>
            <option value="utc+0">UTC+0 London</option>
            <option value="utc+1">UTC+1 Berlin</option>
            <option value="utc+9">UTC+9 Tokyo</option>
          </select>
        </div>
        <button class="btn-primary" onclick="handleSaveSettings()" style="margin-top:8px">Save Changes</button>
      </div>
    </div>
  `;
}

function renderProfile() {
  if (!state.loggedIn) { navigate('/login'); return ''; }
  return `
    ${renderNav('profile')}
    <div class="page">
      <h1 class="page-title">Profile</h1>
      <p class="page-subtitle">Your account information</p>
      <div class="profile-card">
        <div class="profile-row"><span class="profile-label">Name</span><span class="profile-value">Admin</span></div>
        <div class="profile-row"><span class="profile-label">Email</span><span class="profile-value">admin@litmus.io</span></div>
        <div class="profile-row"><span class="profile-label">Role</span><span class="profile-value">Administrator</span></div>
        <div class="profile-row"><span class="profile-label">Member Since</span><span class="profile-value">January 2024</span></div>
        <button class="btn-primary" disabled id="edit-profile-btn" style="margin-top:14px">Edit Profile</button>
      </div>
    </div>
  `;
}

function renderNav(active) {
  return `
    <nav class="nav">
      <div style="display:flex;align-items:center;gap:20px">
        <span class="nav-logo">DemoApp</span>
        <div class="nav-links">
          <a class="nav-link ${active === 'dashboard' ? 'active' : ''}" onclick="navigate('/dashboard')">Dashboard</a>
          <a class="nav-link ${active === 'settings' ? 'active' : ''}" onclick="navigate('/settings')">Settings</a>
          <a class="nav-link ${active === 'profile' ? 'active' : ''}" onclick="navigate('/profile')">Profile</a>
        </div>
      </div>
      <div class="nav-right">
        <div class="nav-avatar">A</div>
        <button class="nav-logout" onclick="handleLogout()">Logout</button>
      </div>
    </nav>
  `;
}

// ── Handlers ───────────────────────────────────────────────────────────
function handleLogin() {
  const email = document.getElementById('email').value;
  const password = document.getElementById('password').value;
  const errorEl = document.getElementById('login-error');

  if (email === VALID_EMAIL && password === VALID_PASSWORD) {
    state.loggedIn = true;
    state.user = { name: 'Admin', email: VALID_EMAIL, role: 'Administrator' };
    navigate('/dashboard');
  } else {
    errorEl.classList.add('visible');
  }
}

// BUG #2: Logout does NOT clear session or redirect
function handleLogout() {
  // Intentionally broken: should set state.loggedIn = false and navigate('/login')
  // Instead, does nothing meaningful
  console.log('Logout clicked');
}

// BUG #5: Save shows success toast even with no changes (no dirty check)
// BUG #1: No email validation at all
function handleSaveSettings() {
  showToast('Settings saved successfully');
}

function toggleNotif(el) {
  el.classList.toggle('on');
}

function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('visible');
  setTimeout(() => toast.classList.remove('visible'), 2500);
}

// ── Render ──────────────────────────────────────────────────────────────
function render() {
  const app = document.getElementById('app');
  switch (state.screen) {
    case '/dashboard': app.innerHTML = renderDashboard(); break;
    case '/settings': app.innerHTML = renderSettings(); break;
    case '/profile': app.innerHTML = renderProfile(); break;
    default: app.innerHTML = renderLogin(); break;
  }
}

// ── postMessage Command Handler ────────────────────────────────────────
window.addEventListener('message', async (event) => {
  const msg = event.data;
  if (!msg || msg.type !== 'command') return;

  const { id, action } = msg;

  try {
    let result;
    switch (action) {
      case 'navigate':
        navigate(msg.path || '/login');
        await delay(200);
        result = { status: 'ok', detail: `Navigated to ${msg.path}` };
        break;

      case 'fill':
        result = await handleFill(msg.selector, msg.value);
        break;

      case 'click':
        result = await handleClick(msg.selector);
        break;

      case 'clear':
        result = handleClear(msg.selector);
        break;

      case 'assert':
        result = handleAssert(msg);
        break;

      case 'wait':
        await delay(msg.ms || 300);
        result = { status: 'ok', detail: `Waited ${msg.ms || 300}ms` };
        break;

      case 'snapshot':
        result = buildSnapshot();
        break;

      default:
        result = { status: 'fail', detail: `Unknown action: ${action}` };
    }

    parent.postMessage({ type: 'result', id, ...result }, '*');
  } catch (err) {
    parent.postMessage({ type: 'result', id, status: 'fail', detail: err.message }, '*');
  }
});

// ── Command Implementations ────────────────────────────────────────────

function resolveElement(selector) {
  if (!selector) return null;
  const lower = selector.toLowerCase();

  // 1. Button/link by text content
  const clickables = [...document.querySelectorAll('button, a, .nav-link, .nav-logout, .toggle')];
  for (const el of clickables) {
    if (el.textContent.trim().toLowerCase() === lower) return el;
  }

  // 2. Input by name or placeholder
  const inputs = [...document.querySelectorAll('input, select, textarea')];
  for (const el of inputs) {
    if ((el.name && el.name.toLowerCase() === lower) ||
        (el.placeholder && el.placeholder.toLowerCase() === lower) ||
        (el.id && el.id.toLowerCase() === lower)) return el;
  }

  // 3. data-testid
  const testId = document.querySelector(`[data-testid="${selector}"]`);
  if (testId) return testId;

  // 4. data-name (for toggles etc)
  const dataName = document.querySelector(`[data-name="${selector}"]`);
  if (dataName) return dataName;

  // 5. Text content search (broader)
  const all = [...document.querySelectorAll('*')];
  for (const el of all) {
    if (el.children.length === 0 && el.textContent.trim().toLowerCase().includes(lower)) return el;
  }

  // 6. CSS selector fallback
  try { return document.querySelector(selector); } catch { return null; }
}

async function handleFill(selector, value) {
  const el = resolveElement(selector);
  if (!el || !('value' in el)) return { status: 'fail', detail: `Input "${selector}" not found` };

  highlight(el);
  el.value = '';
  el.focus();

  // Character-by-character animation
  for (let i = 0; i < value.length; i++) {
    el.value += value[i];
    el.dispatchEvent(new Event('input', { bubbles: true }));
    await delay(45);
  }

  return { status: 'ok', detail: `Filled "${selector}" with "${value}"` };
}

async function handleClick(selector) {
  const el = resolveElement(selector);
  if (!el) return { status: 'fail', detail: `Element "${selector}" not found` };

  highlight(el);
  el.classList.add('automation-flash');
  await delay(150);

  el.click();
  await delay(100);

  el.classList.remove('automation-flash');
  return { status: 'ok', detail: `Clicked "${selector}"` };
}

function handleClear(selector) {
  const el = resolveElement(selector);
  if (!el || !('value' in el)) return { status: 'fail', detail: `Input "${selector}" not found` };

  highlight(el);
  el.value = '';
  el.dispatchEvent(new Event('input', { bubbles: true }));
  return { status: 'ok', detail: `Cleared "${selector}"` };
}

function handleAssert(msg) {
  if (msg.text !== undefined) {
    // Check if any element contains the text
    const found = document.body.innerText.includes(msg.text);
    if (msg.exists === false) {
      return found
        ? { status: 'fail', detail: `Text "${msg.text}" should NOT be present but was found` }
        : { status: 'ok', detail: `Confirmed "${msg.text}" is absent` };
    }
    return found
      ? { status: 'ok', detail: `Found text "${msg.text}"` }
      : { status: 'fail', detail: `Text "${msg.text}" not found on screen` };
  }

  if (msg.selector) {
    const el = resolveElement(msg.selector);
    if (msg.exists === false) {
      return el
        ? { status: 'fail', detail: `Element "${msg.selector}" should NOT exist but was found` }
        : { status: 'ok', detail: `Confirmed "${msg.selector}" does not exist` };
    }
    return el
      ? { status: 'ok', detail: `Found element "${msg.selector}"` }
      : { status: 'fail', detail: `Element "${msg.selector}" not found` };
  }

  return { status: 'fail', detail: 'Assert requires selector or text' };
}

function buildSnapshot() {
  const elements = [];

  document.querySelectorAll('input, textarea').forEach(el => {
    elements.push({
      type: 'input',
      name: el.name || el.id || undefined,
      placeholder: el.placeholder || undefined,
      value: el.value || undefined,
      enabled: !el.disabled,
    });
  });

  document.querySelectorAll('select').forEach(el => {
    elements.push({
      type: 'select',
      name: el.name || el.id || undefined,
      value: el.value || undefined,
      enabled: !el.disabled,
    });
  });

  document.querySelectorAll('button').forEach(el => {
    elements.push({
      type: 'button',
      text: el.textContent.trim(),
      enabled: !el.disabled,
    });
  });

  document.querySelectorAll('a, .nav-link').forEach(el => {
    const text = el.textContent.trim();
    if (text) elements.push({ type: 'link', text });
  });

  document.querySelectorAll('.toggle').forEach(el => {
    elements.push({
      type: 'toggle',
      name: el.dataset.name || undefined,
      checked: el.classList.contains('on'),
    });
  });

  // Collect visible text content (headings, paragraphs, stat values, table cells)
  document.querySelectorAll('h1, h2, .page-subtitle, .stat-value, .stat-label, .error-banner.visible, td, .profile-value, .profile-label, .toast.visible').forEach(el => {
    const text = el.textContent.trim();
    if (text) elements.push({ type: 'text', content: text });
  });

  const errors = [];
  const errBanner = document.querySelector('.error-banner.visible');
  if (errBanner) errors.push(errBanner.textContent.trim());
  const toast = document.querySelector('.toast.visible');
  if (toast) errors.push(toast.textContent.trim());

  return {
    status: 'ok',
    detail: `Snapshot of ${state.screen}`,
    screen: state.screen,
    url: `app.litmus-demo.local${state.screen}`,
    elements,
    errors,
  };
}

// ── Helpers ─────────────────────────────────────────────────────────────
function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

function highlight(el) {
  el.classList.add('automation-highlight');
  setTimeout(() => el.classList.remove('automation-highlight'), 500);
}

// ── Init ────────────────────────────────────────────────────────────────
const initial = window.location.hash.slice(1) || '/login';
state.screen = initial;
render();
</script>
</body>
</html>
```

- [ ] **Step 2: Verify the file loads in a browser**

Run: `npx serve public -p 3333 &` then open `http://localhost:3333/mock-app.html` in a browser.
Expected: The login screen renders. Type `admin@litmus.io` / `password123` and click Sign In — you should see the dashboard.
Kill the server: `kill %1`

- [ ] **Step 3: Commit**

```bash
git add public/mock-app.html
git commit -m "feat: add mock SaaS app for test automation panel"
```

---

### Task 3: Test Agent API Route

**Files:**
- Create: `src/app/api/test-agent/route.ts`

- [ ] **Step 1: Create the API route**

```typescript
// src/app/api/test-agent/route.ts
import Anthropic from "@anthropic-ai/sdk";
import { TEST_AGENT_SYSTEM_PROMPT } from "@/lib/test-automation";
import type { AppSnapshot } from "@/lib/test-automation";

const client = new Anthropic();

export async function POST(request: Request) {
  const { prompt, snapshot } = (await request.json()) as {
    prompt: string;
    snapshot: AppSnapshot;
  };

  if (!prompt || typeof prompt !== "string") {
    return Response.json({ error: "Prompt required" }, { status: 400 });
  }

  const snapshotContext = snapshot
    ? `\n\nCurrent app state:\nScreen: ${snapshot.screen}\nURL: ${snapshot.url}\nVisible elements:\n${JSON.stringify(snapshot.elements, null, 2)}\nErrors on screen: ${snapshot.errors.length > 0 ? snapshot.errors.join(", ") : "none"}`
    : "";

  const systemPrompt = TEST_AGENT_SYSTEM_PROMPT + snapshotContext;

  const stream = await client.messages.stream({
    model: "claude-opus-4-20250514",
    max_tokens: 8192,
    system: systemPrompt,
    messages: [{ role: "user", content: prompt }],
  });

  const encoder = new TextEncoder();

  const readableStream = new ReadableStream({
    async start(controller) {
      for await (const event of stream) {
        if (
          event.type === "content_block_delta" &&
          event.delta.type === "text_delta"
        ) {
          controller.enqueue(encoder.encode(event.delta.text));
        }
      }
      controller.close();
    },
  });

  return new Response(readableStream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Transfer-Encoding": "chunked",
    },
  });
}
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/app/api/test-agent/route.ts
git commit -m "feat: add test agent API route for browser automation"
```

---

### Task 4: Add TestIcon

**Files:**
- Modify: `src/components/icons.tsx:39-46`

- [ ] **Step 1: Replace ApiIcon with TestIcon**

The existing `ApiIcon` (lines 39-46 in `icons.tsx`) will be kept for backwards compat but we add a new `TestIcon`. Add this after the `ApiIcon` function:

```typescript
export function TestIcon({ className }: { className?: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className={className}>
      <rect x="2" y="2" width="12" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.2" fill="none" />
      <line x1="2" y1="4.5" x2="14" y2="4.5" stroke="currentColor" strokeWidth="0.8" />
      <circle cx="4" cy="3.25" r="0.6" fill="currentColor" />
      <circle cx="6" cy="3.25" r="0.6" fill="currentColor" />
      <circle cx="8" cy="3.25" r="0.6" fill="currentColor" />
      <path d="M5.5 8.5l2 2 3.5-3.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}
```

This icon represents a browser window with a checkmark inside — browser chrome dots at top, divider line, and a checkmark in the content area.

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/components/icons.tsx
git commit -m "feat: add TestIcon for browser automation panel"
```

---

### Task 5: Test Panel Component

**Files:**
- Create: `src/components/panels/test-panel.tsx`

This is the main panel component. It contains:
1. The iframe with browser chrome
2. Chat input
3. Execution engine (sends commands to iframe, processes results)
4. Results display (groups, steps, pass/fail, bug details)

- [ ] **Step 1: Create the test panel**

```tsx
// src/components/panels/test-panel.tsx
"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { Loader2, Play, ChevronDown, ChevronRight } from "lucide-react";
import type {
  TestPlan,
  TestGroup,
  TestStep,
  CommandMessage,
  ResultMessage,
  AppSnapshot,
} from "@/lib/test-automation";

// ── Execution Engine ───────────────────────────────────────────────────

function generateId() {
  return `cmd-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function useExecutionEngine(iframeRef: React.RefObject<HTMLIFrameElement | null>) {
  const pendingRef = useRef<Map<string, (result: ResultMessage) => void>>(new Map());

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      const msg = event.data as ResultMessage;
      if (!msg || msg.type !== "result") return;
      const resolve = pendingRef.current.get(msg.id);
      if (resolve) {
        pendingRef.current.delete(msg.id);
        resolve(msg);
      }
    }
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  const sendCommand = useCallback(
    (cmd: Omit<CommandMessage, "type" | "id">): Promise<ResultMessage> => {
      return new Promise((resolve, reject) => {
        const id = generateId();
        const iframe = iframeRef.current;
        if (!iframe?.contentWindow) {
          reject(new Error("iframe not available"));
          return;
        }

        pendingRef.current.set(id, resolve);

        // 5 second timeout
        setTimeout(() => {
          if (pendingRef.current.has(id)) {
            pendingRef.current.delete(id);
            resolve({
              type: "result",
              id,
              status: "fail",
              detail: "Timeout - element not found or app unresponsive",
            });
          }
        }, 5000);

        iframe.contentWindow.postMessage({ type: "command", id, ...cmd }, "*");
      });
    },
    [iframeRef]
  );

  const getSnapshot = useCallback(async (): Promise<AppSnapshot> => {
    const result = await sendCommand({ action: "snapshot" });
    return {
      screen: result.screen || "/login",
      url: result.url || "app.litmus-demo.local/login",
      elements: result.elements || [],
      errors: result.errors || [],
    };
  }, [sendCommand]);

  return { sendCommand, getSnapshot };
}

// ── Main Component ─────────────────────────────────────────────────────

export function TestPanel() {
  const [input, setInput] = useState("");
  const [plan, setPlan] = useState<TestPlan | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [expandedGroup, setExpandedGroup] = useState<number | null>(null);
  const [iframeUrl, setIframeUrl] = useState("app.litmus-demo.local/login");

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const { sendCommand, getSnapshot } = useExecutionEngine(iframeRef);

  // Auto-expand active or first failed group
  useEffect(() => {
    if (!plan) return;
    const runningIdx = plan.groups.findIndex((g) => g.status === "running");
    if (runningIdx !== -1) { setExpandedGroup(runningIdx); return; }
    const failedIdx = plan.groups.findIndex((g) => g.status === "failed");
    if (failedIdx !== -1) { setExpandedGroup(failedIdx); return; }
  }, [plan]);

  async function handleSubmit() {
    if (!input.trim() || isGenerating || isRunning) return;

    setIsGenerating(true);
    setPlan(null);
    setExpandedGroup(null);

    try {
      // 1. Get snapshot
      const snapshot = await getSnapshot();

      // 2. Call test agent
      const res = await fetch("/api/test-agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: input.trim(), snapshot }),
      });

      if (!res.ok) throw new Error("Agent failed");

      // 3. Read full response
      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (reader) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
      }

      // 4. Parse JSON
      let jsonStr = buffer.trim();
      if (jsonStr.startsWith("```")) {
        jsonStr = jsonStr.replace(/^```(?:json)?\s*/, "").replace(/\s*```$/, "");
      }

      const parsed = JSON.parse(jsonStr);
      const testPlan: TestPlan = {
        plan: parsed.plan || "Test plan",
        groups: (parsed.groups || []).map((g: { label: string; steps: TestStep[] }) => ({
          label: g.label,
          status: "pending" as const,
          steps: (g.steps || []).map((s: TestStep) => ({
            ...s,
            status: "pending" as const,
          })),
        })),
      };

      setPlan(testPlan);
      setIsGenerating(false);

      // 5. Execute
      await executePlan(testPlan);
    } catch (err) {
      console.error("Test agent error:", err);
      setIsGenerating(false);
    }
  }

  async function executePlan(testPlan: TestPlan) {
    setIsRunning(true);

    for (let gi = 0; gi < testPlan.groups.length; gi++) {
      const group = testPlan.groups[gi];
      group.status = "running";
      setExpandedGroup(gi);
      setPlan({ ...testPlan });

      const groupStart = Date.now();
      let groupFailed = false;

      for (let si = 0; si < group.steps.length; si++) {
        const step = group.steps[si];
        step.status = "running";
        setPlan({ ...testPlan });

        const stepStart = Date.now();

        const result = await sendCommand({
          action: step.action,
          selector: step.selector,
          path: step.path,
          value: step.value,
          exists: step.exists,
          text: step.text,
          ms: step.ms,
        });

        step.duration = Date.now() - stepStart;
        step.detail = result.detail;

        if (result.status === "ok") {
          step.status = "passed";
        } else {
          step.status = "failed";
          groupFailed = true;
          // Store bug detail on the group
          if (!group.bugDetail) {
            group.bugDetail = result.detail;
          }
        }

        // Update iframe URL display
        if (step.action === "navigate" && step.path) {
          setIframeUrl(`app.litmus-demo.local${step.path}`);
        }

        setPlan({ ...testPlan });

        // Visual pacing delay between steps
        await new Promise((r) => setTimeout(r, 300));
      }

      group.duration = Date.now() - groupStart;
      group.status = groupFailed ? "failed" : "passed";
      setPlan({ ...testPlan });
    }

    setIsRunning(false);
  }

  const passedGroups = plan?.groups.filter((g) => g.status === "passed").length || 0;
  const failedGroups = plan?.groups.filter((g) => g.status === "failed").length || 0;
  const runningGroups = plan?.groups.filter((g) => g.status === "running").length || 0;
  const totalGroups = plan?.groups.length || 0;
  const completedGroups = passedGroups + failedGroups;

  return (
    <div className="flex flex-col gap-3">
      {/* Mock app iframe card */}
      <div
        className="litmus-card overflow-hidden"
        style={{ "--card-accent": "#34d399" } as React.CSSProperties}
      >
        {/* Browser chrome */}
        <div className="flex items-center gap-2 px-3 py-2 bg-[#0e0e1a] border-b border-[#1a1a2e]">
          <div className="flex gap-1">
            <div className="w-[7px] h-[7px] rounded-full bg-[#33334a]" />
            <div className="w-[7px] h-[7px] rounded-full bg-[#33334a]" />
            <div className="w-[7px] h-[7px] rounded-full bg-[#33334a]" />
          </div>
          <div className="flex-1 bg-[#08080f] border border-[#1a1a2e] rounded-md px-2.5 py-1 text-[10px] font-mono text-[#42425a]">
            {iframeUrl}
          </div>
        </div>

        {/* iframe */}
        <iframe
          ref={iframeRef}
          src="/mock-app.html"
          className="w-full border-0"
          style={{ height: "280px", background: "#f8f9fa" }}
          sandbox="allow-scripts allow-same-origin"
        />
      </div>

      {/* Chat input card */}
      <div
        className="litmus-card overflow-hidden"
        style={{ "--card-accent": "#34d399", opacity: isRunning ? 0.6 : 1 } as React.CSSProperties}
      >
        <div className="p-3 flex gap-2 items-center">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
            placeholder="Describe what to test..."
            disabled={isGenerating || isRunning}
            className="flex-1 bg-[#08080f] border border-[#1a1a2e] rounded-lg px-3 py-2 text-[12px] text-[#d0d0e0] placeholder:text-[#33334a] outline-none focus:border-[#34d39950] disabled:opacity-50"
          />
          <button
            onClick={handleSubmit}
            disabled={!input.trim() || isGenerating || isRunning}
            className="w-8 h-8 rounded-lg flex items-center justify-center transition-all disabled:opacity-30"
            style={{
              background: input.trim() && !isGenerating && !isRunning
                ? "linear-gradient(135deg, #34d399, #2ab383)"
                : "#1a1a2e",
            }}
          >
            {isGenerating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#34d399]" />
            ) : (
              <Play className="h-3.5 w-3.5 text-[#07070c] fill-current" />
            )}
          </button>
        </div>
      </div>

      {/* Results card */}
      {plan && (
        <div
          className="litmus-card overflow-hidden"
          style={{ "--card-accent": "#34d399" } as React.CSSProperties}
        >
          {/* Plan header */}
          <div className="px-3.5 py-2.5 border-b border-[#12122a]">
            <div className="text-[11px] font-semibold text-[#d0d0e0]">{plan.plan}</div>
          </div>

          {/* Progress bar */}
          {totalGroups > 1 && completedGroups < totalGroups && (
            <div className="px-3.5 py-2 border-b border-[#12122a] flex items-center gap-2.5">
              <div className="flex-1 bg-[#12122a] rounded h-1 overflow-hidden">
                <div
                  className="h-1 rounded transition-all duration-500"
                  style={{
                    width: `${(completedGroups / totalGroups) * 100}%`,
                    background: "linear-gradient(90deg, #34d399, #2ab383)",
                  }}
                />
              </div>
              <span className="text-[10px] font-mono text-[#48485e] whitespace-nowrap">
                {completedGroups}/{totalGroups}
              </span>
            </div>
          )}

          {/* Groups */}
          <div className="text-[11px] font-mono">
            {plan.groups.map((group, gi) => (
              <GroupRow
                key={gi}
                group={group}
                index={gi}
                expanded={expandedGroup === gi}
                onToggle={() => setExpandedGroup(expandedGroup === gi ? null : gi)}
              />
            ))}
          </div>

          {/* Summary bar */}
          {!isRunning && !isGenerating && completedGroups === totalGroups && totalGroups > 0 && (
            <div className="px-3.5 py-2.5 border-t border-[#12122a] bg-[#0a0a14] flex items-center justify-between">
              <div className="flex gap-3 items-center">
                {passedGroups > 0 && (
                  <span className="text-[11px] font-medium text-[#34d399]">
                    {passedGroups} passed
                  </span>
                )}
                {failedGroups > 0 && (
                  <span className="text-[11px] font-medium text-[#ef4444]">
                    {failedGroups} bug{failedGroups !== 1 ? "s" : ""} found
                  </span>
                )}
              </div>
              <span className="text-[10px] font-mono text-[#33334a]">
                {((plan.groups.reduce((sum, g) => sum + (g.duration || 0), 0)) / 1000).toFixed(1)}s total
              </span>
            </div>
          )}

          {/* Running indicator */}
          {(isRunning || isGenerating) && completedGroups < totalGroups && (
            <div className="px-3.5 py-2.5 border-t border-[#12122a] bg-[#0a0a14] flex items-center justify-between">
              <div className="flex gap-3 items-center">
                {passedGroups > 0 && (
                  <span className="text-[11px] font-medium text-[#34d399]">{passedGroups} passed</span>
                )}
                {failedGroups > 0 && (
                  <span className="text-[11px] font-medium text-[#ef4444]">{failedGroups} bug{failedGroups !== 1 ? "s" : ""} found</span>
                )}
                {runningGroups > 0 && (
                  <span className="text-[11px] font-medium text-[#f59e0b]">{runningGroups} running</span>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Group Row ──────────────────────────────────────────────────────────

function GroupRow({
  group,
  index,
  expanded,
  onToggle,
}: {
  group: TestGroup;
  index: number;
  expanded: boolean;
  onToggle: () => void;
}) {
  const isPending = group.status === "pending";

  return (
    <div className={`border-b border-[#12122a08] ${group.status === "failed" ? "bg-[#ef444406]" : ""}`}>
      {/* Group header */}
      <button
        onClick={onToggle}
        className={`w-full px-3.5 py-2 flex items-center gap-2 text-left ${
          isPending ? "opacity-30" : ""
        } ${group.status === "running" ? "bg-[#34d39908]" : ""}`}
      >
        <span className="text-[9px] text-[#48485e]">
          {expanded ? <ChevronDown className="h-2.5 w-2.5" /> : <ChevronRight className="h-2.5 w-2.5" />}
        </span>
        <StatusIcon status={group.status} />
        <span className={`font-medium ${
          group.status === "failed" ? "text-[#ef4444]" :
          group.status === "running" ? "text-[#d0d0e0]" :
          group.status === "passed" ? "text-[#8a8a9e]" : "text-[#33334a]"
        }`}>
          {group.label}
        </span>
        {group.status === "passed" && (
          <span className="text-[10px] text-[#33334a]">{group.steps.length} steps</span>
        )}
        {group.status === "running" && (
          <span className="text-[10px] text-[#42425a]">
            step {group.steps.filter((s) => s.status !== "pending").length}/{group.steps.length}
          </span>
        )}
        {group.status === "failed" && (
          <span className="text-[10px] text-[#ef444480]">
            {group.steps.filter((s) => s.status === "failed").length} failed
          </span>
        )}
        {group.duration != null && (
          <span className="ml-auto text-[#33334a]">{(group.duration / 1000).toFixed(1)}s</span>
        )}
      </button>

      {/* Bug detail */}
      {group.status === "failed" && group.bugDetail && (
        <div className="px-3.5 pb-2 pl-9">
          <div className="text-[10px] text-[#f87171] leading-relaxed">
            <strong>BUG:</strong> {group.bugDetail}
          </div>
        </div>
      )}

      {/* Expanded steps */}
      {expanded && !isPending && (
        <div className="px-3.5 pb-2 pl-7">
          {group.steps.map((step, si) => (
            <StepRow key={si} step={step} />
          ))}
        </div>
      )}
    </div>
  );
}

// ── Step Row ───────────────────────────────────────────────────────────

function StepRow({ step }: { step: TestStep }) {
  const isPending = step.status === "pending";
  const isRunning = step.status === "running";

  let detail = "";
  if (step.action === "navigate") detail = step.path || "";
  else if (step.action === "fill") detail = `${step.selector} → "${step.value}"`;
  else if (step.action === "click") detail = step.selector || "";
  else if (step.action === "clear") detail = step.selector || "";
  else if (step.action === "assert") {
    if (step.text) detail = `"${step.text}" ${step.exists === false ? "absent" : "present"}`;
    else if (step.selector) detail = `"${step.selector}" ${step.exists === false ? "absent" : "exists"}`;
  }
  else if (step.action === "wait") detail = `${step.ms}ms`;

  return (
    <div
      className={`py-1 flex items-center gap-2 ${
        isPending ? "opacity-30" : ""
      } ${isRunning ? "bg-[#34d39908] -mx-1.5 px-1.5 rounded" : ""}`}
    >
      <StatusIcon status={step.status} size="sm" />
      <span className={step.status === "failed" ? "text-[#ef4444]" : "text-[#48485e]"}>
        {step.action}
      </span>
      <span className={step.status === "failed" ? "text-[#ef4444]" : "text-[#6a6a7e]"}>
        {detail}
      </span>
      {step.duration != null && (
        <span className="ml-auto text-[#33334a]">{step.duration}ms</span>
      )}
    </div>
  );
}

// ── Status Icon ────────────────────────────────────────────────────────

function StatusIcon({ status, size = "md" }: { status: string; size?: "sm" | "md" }) {
  const cls = size === "sm" ? "text-[10px]" : "text-[11px]";

  switch (status) {
    case "passed":
      return <span className={`${cls} text-[#34d399]`}>&#10003;</span>;
    case "failed":
      return <span className={`${cls} text-[#ef4444]`}>&#10007;</span>;
    case "running":
      return (
        <span className={cls}>
          <Loader2 className="h-2.5 w-2.5 animate-spin text-[#f59e0b]" />
        </span>
      );
    default:
      return <span className={`${cls} text-[#33334a]`}>&#9675;</span>;
  }
}
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/components/panels/test-panel.tsx
git commit -m "feat: add test automation panel with execution engine"
```

---

### Task 6: Wire Up Page and Hub

**Files:**
- Modify: `src/app/page.tsx:1-32`
- Modify: `src/components/hub-view.tsx:4,12-39`

- [ ] **Step 1: Update page.tsx**

Replace the full content of `src/app/page.tsx`:

```tsx
// src/app/page.tsx
"use client";

import { useState } from "react";
import { HubView } from "@/components/hub-view";
import { PanelShell } from "@/components/panel-shell";
import { PrdPanel } from "@/components/panels/prd-panel";
import { LogPanel } from "@/components/panels/log-panel";
import { TestPanel } from "@/components/panels/test-panel";
import { PrdIcon, LogsIcon, TestIcon } from "@/components/icons";

type ActivePanel = null | "prd" | "logs" | "test";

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
  test: {
    title: "Test Automation",
    icon: <TestIcon />,
    accentColor: "#34d399",
    component: TestPanel,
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

- [ ] **Step 2: Update hub-view.tsx**

In `src/components/hub-view.tsx`, make these changes:

Replace the import line (line 4):
```tsx
import { TuningForkIcon, AgentIcon, PrdIcon, LogsIcon, TestIcon } from "@/components/icons";
```

Replace the `Panel` type (line 6):
```tsx
type Panel = "prd" | "logs" | "test";
```

Replace the third tool card object in the `TOOL_CARDS` array (the one with `id: "api"`, lines 31-39):
```tsx
  {
    id: "test",
    title: "Test Automation",
    description: "AI-powered browser testing",
    icon: <TestIcon />,
    accent: "#34d399",
    iconBg: "linear-gradient(135deg, #0a120e, #0e1812)",
    iconBorder: "#1a2e22",
  },
```

- [ ] **Step 3: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 4: Verify build**

Run: `npm run build`
Expected: Build succeeds with no errors

- [ ] **Step 5: Commit**

```bash
git add src/app/page.tsx src/components/hub-view.tsx
git commit -m "feat: wire test automation panel into hub and navigation"
```

---

### Task 7: Remove Old API Panel Files

**Files:**
- Delete: `src/components/panels/api-panel.tsx`
- Delete: `src/lib/api-testing.ts`
- Delete: `src/app/api/proxy/route.ts`
- Modify: `src/app/api/chat/route.ts:4,9,16-24`

- [ ] **Step 1: Remove old files**

```bash
rm src/components/panels/api-panel.tsx
rm src/lib/api-testing.ts
rm src/app/api/proxy/route.ts
```

- [ ] **Step 2: Clean up chat/route.ts**

In `src/app/api/chat/route.ts`, remove the API testing import (line 4):
```typescript
import { API_TEST_SYSTEM_PROMPT } from "@/lib/api-testing";
```

Remove the `mode` and `requestSpec` from the destructuring (line 9). Change:
```typescript
  const { messages, sectionId, documentId, mode, requestSpec } = await request.json();
```
To:
```typescript
  const { messages, sectionId, documentId } = await request.json();
```

Remove the `isApiTesting` variable and the entire API testing branch (lines 16-24). Remove:
```typescript
  // API testing mode — generate test cases from request spec
  const isApiTesting = mode === "api-testing";
```

And remove the `if (isApiTesting)` block:
```typescript
  if (isApiTesting) {
    const spec = requestSpec || {};
    systemPrompt = `${API_TEST_SYSTEM_PROMPT}\n\nRequest specification:\nMethod: ${spec.method || "GET"}\nURL: ${spec.url || ""}\nHeaders: ${spec.headers || "none"}\nBody: ${spec.body || "none"}`;
  } else if (isCopilot) {
```

Replace with just:
```typescript
  if (isCopilot) {
```

The full updated beginning of the POST function should look like:

```typescript
export async function POST(request: Request) {
  const { messages, sectionId, documentId } = await request.json();

  if (!messages || !Array.isArray(messages)) {
    return Response.json({ error: "Messages required" }, { status: 400 });
  }

  // Copilot assistant mode — no document required
  const isCopilot = sectionId === "__copilot__";

  let systemPrompt: string;

  if (isCopilot) {
```

Also update the copilot system prompt (inside the `if (isCopilot)` block) to reference "Test Automation" instead of "API Testing". Find these two lines:

```
- Litmus is an AI-powered QA engineering tool with three panels: PRD Analysis, Log Analysis, and API Testing.
```
```
- API Testing generates and runs test cases against live APIs.
```

Replace with:
```
- Litmus is an AI-powered QA engineering tool with three panels: PRD Analysis, Log Analysis, and Test Automation.
```
```
- Test Automation uses an AI agent to generate and execute browser tests against a built-in mock app.
```

Everything else in the file stays the same.

- [ ] **Step 3: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 4: Verify build**

Run: `npm run build`
Expected: Build succeeds with no errors

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "chore: remove old API testing panel, proxy route, and clean up chat route"
```

---

### Task 8: Manual Smoke Test

No code changes. This is a verification task.

- [ ] **Step 1: Start dev server**

Run: `npm run dev`

- [ ] **Step 2: Verify hub view**

Open `http://localhost:3000`. Confirm:
- Third card shows "Test Automation" with description "AI-powered browser testing"
- Card has emerald accent and the browser-window icon

- [ ] **Step 3: Verify panel loads**

Click the Test Automation card. Confirm:
- PanelShell shows with "Test Automation" title and back button
- Mock app iframe renders showing the login screen
- Browser chrome bar shows `app.litmus-demo.local/login`
- Chat input is visible below the iframe

- [ ] **Step 4: Test execution**

Type "test login with valid credentials" and press Enter. Confirm:
- Agent generates a test plan (may take a few seconds)
- Steps execute against the mock app: fields get filled, button gets clicked
- Results show as pass/fail steps in the results card
- Mock app navigates to dashboard after successful login

- [ ] **Step 5: Test bug detection**

Type "find all the bugs you can" and press Enter. Confirm:
- Agent explores multiple screens
- At least one seeded bug is detected (e.g., inconsistent date formats, broken logout)
- Failed steps show in red with bug detail

- [ ] **Step 6: Commit (if any fixes needed)**

If any minor fixes were needed during smoke testing, commit them:
```bash
git add -A
git commit -m "fix: smoke test corrections for test automation panel"
```
