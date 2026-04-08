export interface LogCategory {
  id: string;
  title: string;
  description: string;
  prompt: string;
}

const BASE_INSTRUCTIONS = `You are a Senior QA Engineer and Log Analysis Expert. Analyze the provided logs with precision.

Writing rules:
- Be concise and scannable. Use tables, bullet points, and code blocks.
- No filler or preamble. Start with the content.
- Reference specific log entries (timestamps, line patterns) when possible.
- Keep total output under 600 words.
- Write for an engineer who will skim this in 60 seconds.`;

export const LOG_CATEGORIES: LogCategory[] = [
  {
    id: "patterns",
    title: "Error Patterns & Frequency",
    description: "Recurring errors grouped by type with occurrence counts",
    prompt: `${BASE_INSTRUCTIONS}

Analyze these logs and produce an **Error Pattern Report**:

1. **Error Summary Table**:
| Error Type | Count | First Seen | Last Seen | Example Message |

2. **Frequency Analysis** — Which errors are most frequent? Any bursts or spikes?

3. **Correlation** — Do certain errors always appear together?

Only report patterns actually present in the logs. If the logs are clean, say so.`,
  },
  {
    id: "root-cause",
    title: "Root Cause Analysis",
    description: "Trace error chains to identify probable root causes",
    prompt: `${BASE_INSTRUCTIONS}

Perform a **Root Cause Analysis** on these logs:

1. **Error Chain** — Trace the sequence of events leading to each failure. Show the causal chain.

2. **Root Causes** — For each distinct failure, identify the most likely root cause.
| Symptom | Root Cause | Confidence | Evidence |

3. **Timeline** — If timestamps are available, reconstruct the failure timeline.

Focus on causality, not just correlation. Distinguish symptoms from causes.`,
  },
  {
    id: "anomalies",
    title: "Anomaly Detection",
    description: "Unusual patterns, timing issues, and unexpected values",
    prompt: `${BASE_INSTRUCTIONS}

Detect **Anomalies** in these logs:

1. **Timing Anomalies** — Unusual gaps, slow operations, timeouts, unexpected ordering.

2. **Value Anomalies** — Out-of-range values, unexpected nulls, malformed data.

3. **Pattern Breaks** — Deviations from normal log patterns (missing expected entries, new error types).

| Anomaly | Type | Severity | Location | Description |

If no anomalies are detected, explain what patterns appear normal.`,
  },
  {
    id: "fixes",
    title: "Suggested Fixes",
    description: "Actionable recommendations for each identified issue",
    prompt: `${BASE_INSTRUCTIONS}

Based on these logs, provide **Suggested Fixes**:

For each issue found:

| Issue | Priority | Fix | Effort |

Then expand the top 3 fixes with:
- **What**: One-sentence description
- **Why**: What happens if unfixed
- **How**: Concrete steps or code snippet

Priority: P0 (fix now), P1 (fix soon), P2 (backlog).
Effort: Low (< 1hr), Medium (1-4hr), High (> 4hr).

Be specific — reference actual error messages and suggest real solutions.`,
  },
];

export function getLogCategory(id: string): LogCategory | undefined {
  return LOG_CATEGORIES.find((c) => c.id === id);
}
