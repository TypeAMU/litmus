/**
 * QA Section definitions with professional standards.
 * Prompts incorporate IEEE 829, ISTQB CTFL, and ISO/IEC 25010.
 */

export interface SectionDef {
  id: string;
  title: string;
  description: string;
  icon: string; // lucide icon name
  prompt: string;
  deeperPrompts: string[];
  retrievalQuery: string; // query used for RAG to find relevant chunks
}

const STANDARDS_CONTEXT = `You are a Senior QA Architect. Your output follows IEEE 829, ISTQB CTFL v4.0, and ISO 25010 standards — but you never mention these standards by name in your output.

Writing rules:
- Be concise and scannable. Use short paragraphs, tight bullet points, and compact tables.
- No filler, no preamble, no "In this section we will…". Start with the content.
- Use specific details from the document — never write generic placeholder text.
- Tables should have 3-5 columns max. Prefer multiple small tables over one massive one.
- Keep the total output under 800 words unless the document is very complex.
- Write for a senior engineer who will skim this in 2 minutes, not read every word.`;

export const SECTIONS: SectionDef[] = [
  {
    id: "overview",
    title: "Feature Overview",
    description: "Scope, objectives, and system-under-test analysis",
    icon: "FileSearch",
    retrievalQuery: "project overview features scope objectives system description purpose",
    prompt: `${STANDARDS_CONTEXT}

Produce a **Feature Overview** covering:

1. **Summary** — What's being built, one paragraph.
2. **Scope** — In-scope vs out-of-scope for testing (use a two-column table).
3. **Modules** — Testable components, each with a one-line description.
4. **User Roles** — Who interacts with the system and how.
5. **Critical Flows** — The 3-5 most important end-to-end paths.
6. **Dependencies** — External systems, APIs, services.
7. **Gaps** — Anything missing or ambiguous in the document (flag clearly).`,
    deeperPrompts: [
      "Break down each module into granular testable components",
      "Map all user flows as step-by-step sequences",
      "Identify all third-party dependencies and integration points",
      "List all assumptions that need validation before testing",
    ],
  },
  {
    id: "entry-exit",
    title: "Entry & Exit Criteria",
    description: "Conditions to start, suspend, resume, and complete testing",
    icon: "DoorOpen",
    retrievalQuery: "requirements prerequisites conditions completion acceptance criteria done definition",
    prompt: `${STANDARDS_CONTEXT}

Generate **Entry & Exit Criteria** with measurable thresholds — no vague language.

Use this structure:

**Entry Criteria** — What must be true before testing starts. Cover: environment readiness, code readiness, test data, documentation.

**Exit Criteria** — What must be true to ship. Include specific numbers: pass rate %, open defect thresholds, coverage %.

**Suspension & Resumption** — When to halt and what must be fixed before restarting. Keep this to 3-4 bullets each.

Use a checklist format (- [ ] …) for entry and exit criteria so they're actionable.`,
    deeperPrompts: [
      "Define entry/exit criteria for each test level (unit, integration, system, UAT)",
      "Add acceptance criteria for each individual feature",
      "Define specific defect severity classifications and thresholds",
      "Create a readiness checklist for test kick-off",
    ],
  },
  {
    id: "strategy",
    title: "Test Strategy",
    description: "Approach, test levels, techniques, tools, and environments",
    icon: "Target",
    retrievalQuery: "testing approach methodology types functional performance security automation manual",
    prompt: `${STANDARDS_CONTEXT}

Generate a concise **Test Strategy** covering:

**Approach by Level** — One compact table:
| Level | Scope | Owner | Key Technique |
Unit, Integration, System, UAT — one row each, tied to the actual features in the document.

**Test Types** — Which types apply and why. Only list types relevant to this project (don't list accessibility testing for a backend API, etc.). For each, 1-2 sentences on approach.

**Environment & Data** — What environments are needed, and how test data will be sourced/managed. Keep brief.

**Automation vs Manual** — What to automate, what stays manual, and the rationale. No tool recommendations unless the document implies specific tech.

Skip anything generic. Every bullet should reference something specific from the document.`,
    deeperPrompts: [
      "Detail the automation strategy with framework recommendations",
      "Expand the security testing approach with OWASP considerations",
      "Define the performance testing approach with load profiles",
      "Create a detailed test environment setup guide",
      "Map test techniques to specific features from the document",
    ],
  },
  {
    id: "test-cases",
    title: "Test Cases",
    description: "Detailed test cases with steps, data, and expected results",
    icon: "ListChecks",
    retrievalQuery: "feature requirements functionality user actions input output behavior validation rules",
    prompt: `${STANDARDS_CONTEXT}

Generate **Test Cases** grouped by feature.

For each feature, use this compact table:

| ID | Scenario | Steps (numbered) | Expected Result | Priority |
|----|----------|-------------------|-----------------|----------|

Rules:
- 4-6 test cases per feature. Cover: happy path, one negative case, one edge case. More can be added via "Go Deeper."
- Steps should be concise (1. Do X → 2. Do Y), not verbose paragraphs.
- Use realistic test data, not "enter valid data."
- Priority: P0 (critical path), P1 (important), P2 (nice to have).
- Group tables under **### Feature Name** headings.

Start with the highest-risk features first.`,
    deeperPrompts: [
      "Add more negative and error-handling test cases",
      "Create boundary value test cases for all input fields",
      "Add security-focused test cases (injection, auth bypass, XSS)",
      "Generate performance-related test scenarios",
      "Create end-to-end workflow test cases across features",
      "Add accessibility test cases per WCAG guidelines",
    ],
  },
  {
    id: "risk",
    title: "Risk Assessment",
    description: "Risk-based testing priorities and mitigation strategies",
    icon: "AlertTriangle",
    retrievalQuery: "risk critical important priority business impact failure security data",
    prompt: `${STANDARDS_CONTEXT}

Generate a **Risk Assessment** for this project.

Use one table:

| Risk | Area | Likelihood | Impact | Level | Mitigation |
|------|------|-----------|--------|-------|------------|

- Likelihood & Impact: Low / Med / High (not 1-5 scores — keep it readable).
- Level: Critical / High / Medium / Low.
- Mitigation: one actionable sentence, not a paragraph.

After the table, add a **Testing Priority** section: rank the top 3-5 areas to test first based on risk, with a one-line justification for each.

Only include risks grounded in the actual document. Don't add generic risks like "server could go down" unless the document implies infrastructure concerns.`,
    deeperPrompts: [
      "Deep dive into security risks and mitigation",
      "Assess data integrity and privacy risks",
      "Identify performance bottleneck risks",
      "Evaluate third-party dependency risks",
      "Create a risk-based test execution priority order",
    ],
  },
  {
    id: "traceability",
    title: "Traceability Matrix",
    description: "Requirements-to-test-cases mapping for coverage verification",
    icon: "GitBranch",
    retrievalQuery: "requirements shall must feature specification acceptance criteria functional",
    prompt: `${STANDARDS_CONTEXT}

Generate a **Traceability Matrix** mapping requirements to test coverage.

| Req ID | Requirement | Test Cases | Coverage |
|--------|-------------|------------|----------|

- Req IDs: use REQ-001, REQ-002, etc.
- Test Cases: reference the IDs from the Test Cases section.
- Coverage: Covered / Partial / Gap.

After the table, add:

**Gaps** — List any requirements that have no test coverage or are too vague to test. For vague ones, suggest a one-line rewrite.

**Coverage Score** — "X of Y requirements covered (Z%)" — one line.

Extract requirements from "shall", "must", "should" statements, user stories, and feature descriptions in the document.`,
    deeperPrompts: [
      "Identify all untestable or ambiguous requirements",
      "Map non-functional requirements to test approaches",
      "Create a bidirectional trace (test cases back to requirements)",
      "Prioritize coverage gaps by business impact",
      "Suggest rewrites for vague requirements",
    ],
  },
];

export function getSection(id: string): SectionDef | undefined {
  return SECTIONS.find((s) => s.id === id);
}
