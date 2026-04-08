"use client";

import {
  useState,
  useRef,
  useCallback,
  useEffect,
} from "react";
import { Loader2, Play, ChevronDown, ChevronRight } from "lucide-react";
import type {
  TestPlan,
  TestGroup,
  TestStep,
  CommandMessage,
  ResultMessage,
  AppSnapshot,
} from "@/lib/test-automation";

// ─── Execution Engine ────────────────────────────────────────────────────────

function useExecutionEngine(iframeRef: React.RefObject<HTMLIFrameElement | null>) {
  const pendingRef = useRef<Map<string, (result: ResultMessage) => void>>(new Map());
  const counterRef = useRef(0);

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      const msg = event.data;
      if (!msg || msg.type !== "result") return;
      const resolver = pendingRef.current.get(msg.id);
      if (resolver) {
        pendingRef.current.delete(msg.id);
        resolver(msg as ResultMessage);
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const sendCommand = useCallback(
    (cmd: Omit<CommandMessage, "type" | "id">): Promise<ResultMessage> => {
      return new Promise((resolve, reject) => {
        const id = `cmd-${++counterRef.current}-${Date.now()}`;
        const message: CommandMessage = { type: "command", id, ...cmd } as CommandMessage;

        const timeout = setTimeout(() => {
          pendingRef.current.delete(id);
          reject(new Error(`Command timed out: ${cmd.action}`));
        }, 5000);

        pendingRef.current.set(id, (result) => {
          clearTimeout(timeout);
          resolve(result);
        });

        iframeRef.current?.contentWindow?.postMessage(message, window.location.origin);
      });
    },
    [iframeRef]
  );

  const getSnapshot = useCallback(async (): Promise<AppSnapshot> => {
    const result = await sendCommand({ action: "snapshot" });
    return {
      screen: result.screen ?? "",
      url: result.url ?? "",
      elements: result.elements ?? [],
      errors: result.errors ?? [],
    };
  }, [sendCommand]);

  return { sendCommand, getSnapshot };
}

// ─── Status Icons ────────────────────────────────────────────────────────────

const STATUS_COLORS = {
  passed: "#34d399",
  failed: "#ef4444",
  running: "#f59e0b",
  pending: "#33334a",
} as const;

function StatusIcon({ status }: { status: TestStep["status"] }) {
  if (status === "running") {
    return <Loader2 className="h-3 w-3 animate-spin" style={{ color: STATUS_COLORS.running }} />;
  }
  if (status === "passed") {
    return (
      <span className="text-[11px] font-bold" style={{ color: STATUS_COLORS.passed }}>
        &#10003;
      </span>
    );
  }
  if (status === "failed") {
    return (
      <span className="text-[11px] font-bold" style={{ color: STATUS_COLORS.failed }}>
        &#10007;
      </span>
    );
  }
  return (
    <span className="text-[11px]" style={{ color: STATUS_COLORS.pending }}>
      &#9675;
    </span>
  );
}

// ─── Step Detail Text ────────────────────────────────────────────────────────

function stepDetail(step: TestStep): string {
  switch (step.action) {
    case "navigate":
      return step.path ?? "";
    case "fill":
      return `${step.selector ?? ""} \u2192 "${step.value ?? ""}"`;
    case "click":
      return step.selector ?? "";
    case "clear":
      return step.selector ?? "";
    case "assert":
      if (step.text) return `${step.selector ?? ""} = "${step.text}"`;
      if (step.exists === true) return `${step.selector ?? ""} exists`;
      if (step.exists === false) return `${step.selector ?? ""} absent`;
      return step.selector ?? "";
    case "wait":
      return `${step.ms ?? 0}ms`;
    case "snapshot":
      return "capture state";
    default:
      return "";
  }
}

// ─── StepRow ─────────────────────────────────────────────────────────────────

function StepRow({ step }: { step: TestStep }) {
  return (
    <div className="flex items-center gap-2 px-3 py-1.5">
      <div className="w-4 flex items-center justify-center shrink-0">
        <StatusIcon status={step.status} />
      </div>
      <span
        className="text-[11px] font-mono font-medium shrink-0"
        style={{ color: "#d0d0e0" }}
      >
        {step.action}
      </span>
      <span
        className="text-[10px] font-mono truncate"
        style={{ color: "#48485e" }}
      >
        {stepDetail(step)}
      </span>
      {step.duration != null && (
        <span
          className="text-[10px] font-mono tabular-nums ml-auto shrink-0"
          style={{ color: "#33334a" }}
        >
          {step.duration}ms
        </span>
      )}
    </div>
  );
}

// ─── GroupRow ─────────────────────────────────────────────────────────────────

function GroupRow({
  group,
  index,
  expanded,
  onToggle,
}: {
  group: TestGroup;
  index: number;
  expanded: boolean;
  onToggle: (index: number) => void;
}) {
  const failedCount = group.steps.filter((s) => s.status === "failed").length;
  const isFailed = group.status === "failed";
  const isRunning = group.status === "running";

  return (
    <div
      className="rounded-md overflow-hidden"
      style={{
        background: isFailed ? "rgba(239, 68, 68, 0.06)" : "transparent",
        border: `1px solid ${isFailed ? "rgba(239, 68, 68, 0.15)" : "#1a1a2e"}`,
      }}
    >
      {/* Header */}
      <button
        onClick={() => onToggle(index)}
        className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-[#ffffff04] transition-colors"
      >
        <div className="w-4 flex items-center justify-center shrink-0">
          <StatusIcon status={group.status} />
        </div>
        <span className="text-[11px] font-medium text-[#d0d0e0] truncate flex-1">
          {group.label}
        </span>
        {group.status === "passed" && (
          <span className="text-[10px] tabular-nums text-[#48485e]">
            {group.steps.length} steps
          </span>
        )}
        {failedCount > 0 && (
          <span className="text-[10px] tabular-nums" style={{ color: STATUS_COLORS.failed }}>
            {failedCount} failed
          </span>
        )}
        {isRunning && (
          <span className="text-[10px] tabular-nums" style={{ color: STATUS_COLORS.running }}>
            running
          </span>
        )}
        {group.duration != null && (
          <span className="text-[10px] font-mono tabular-nums text-[#33334a]">
            {group.duration}ms
          </span>
        )}
        <div className="shrink-0 text-[#48485e]">
          {expanded ? (
            <ChevronDown className="h-3 w-3" />
          ) : (
            <ChevronRight className="h-3 w-3" />
          )}
        </div>
      </button>

      {/* Expanded Content */}
      {expanded && (
        <div className="border-t border-[#1a1a2e]">
          {group.steps.map((step, i) => (
            <StepRow key={i} step={step} />
          ))}
          {group.bugDetail && (
            <div
              className="px-3 py-2 text-[10px] font-mono border-t"
              style={{
                color: STATUS_COLORS.failed,
                borderColor: "rgba(239, 68, 68, 0.12)",
                background: "rgba(239, 68, 68, 0.04)",
              }}
            >
              <strong>BUG:</strong> {group.bugDetail}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────

export function TestPanel() {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const { sendCommand, getSnapshot } = useExecutionEngine(iframeRef);

  const [input, setInput] = useState("");
  const [plan, setPlan] = useState<TestPlan | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [expandedGroup, setExpandedGroup] = useState<number | null>(null);
  const [iframeUrl, setIframeUrl] = useState("/login");

  // Auto-expand running or failed groups
  useEffect(() => {
    if (!plan) return;
    const runningIdx = plan.groups.findIndex((g) => g.status === "running");
    if (runningIdx !== -1) {
      setExpandedGroup(runningIdx);
      return;
    }
    const failedIdx = plan.groups.findIndex((g) => g.status === "failed");
    if (failedIdx !== -1) {
      setExpandedGroup(failedIdx);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan]);

  const updateStep = useCallback(
    (groupIdx: number, stepIdx: number, updates: Partial<TestStep>) => {
      setPlan((prev) => {
        if (!prev) return prev;
        const newGroups = prev.groups.map((g, gi) => {
          if (gi !== groupIdx) return g;
          const newSteps = g.steps.map((s, si) => {
            if (si !== stepIdx) return s;
            return { ...s, ...updates };
          });
          return { ...g, steps: newSteps };
        });
        return { ...prev, groups: newGroups };
      });
    },
    []
  );

  const updateGroup = useCallback(
    (groupIdx: number, updates: Partial<TestGroup>) => {
      setPlan((prev) => {
        if (!prev) return prev;
        const newGroups = prev.groups.map((g, gi) => {
          if (gi !== groupIdx) return g;
          return { ...g, ...updates };
        });
        return { ...prev, groups: newGroups };
      });
    },
    []
  );

  const handleSubmit = useCallback(async () => {
    const trimmed = input.trim();
    if (!trimmed || isGenerating || isRunning) return;

    setIsGenerating(true);
    setPlan(null);
    setExpandedGroup(null);

    try {
      // 1. Get snapshot from iframe
      let snapshot: AppSnapshot | null = null;
      try {
        snapshot = await getSnapshot();
        if (snapshot.url) {
          setIframeUrl(snapshot.url.replace("#", "") || "/login");
        }
      } catch {
        // iframe may not be ready; proceed without snapshot
      }

      // 2. POST to /api/test-agent
      const res = await fetch("/api/test-agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: trimmed, snapshot }),
      });

      if (!res.ok) throw new Error("Agent request failed");

      // 3. Read full streamed response
      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let fullText = "";

      while (reader) {
        const { done, value } = await reader.read();
        if (done) break;
        fullText += decoder.decode(value, { stream: true });
      }

      // 4. Parse JSON — strip markdown fences if present
      let cleaned = fullText.trim();
      if (cleaned.startsWith("```")) {
        cleaned = cleaned.replace(/^```(?:json)?\s*\n?/, "").replace(/\n?```\s*$/, "");
      }

      const parsed = JSON.parse(cleaned) as {
        plan: string;
        groups: Array<{
          label: string;
          steps: Array<{
            action: string;
            selector?: string;
            path?: string;
            value?: string;
            exists?: boolean;
            text?: string;
            ms?: number;
          }>;
        }>;
      };

      // 5. Build TestPlan with all steps set to "pending"
      const testPlan: TestPlan = {
        plan: parsed.plan,
        groups: parsed.groups.map((g) => ({
          label: g.label,
          status: "pending" as const,
          steps: g.steps.map((s) => ({
            ...s,
            action: s.action as TestStep["action"],
            status: "pending" as const,
          })),
        })),
      };

      setPlan(testPlan);
      setIsGenerating(false);

      // 6. Execute plan
      setIsRunning(true);

      for (let gi = 0; gi < testPlan.groups.length; gi++) {
        const group = testPlan.groups[gi];
        updateGroup(gi, { status: "running" });
        const groupStart = Date.now();
        let groupFailed = false;
        let bugDetail = "";

        for (let si = 0; si < group.steps.length; si++) {
          const step = group.steps[si];
          updateStep(gi, si, { status: "running" });
          const stepStart = Date.now();

          try {
            const result = await sendCommand({
              action: step.action,
              selector: step.selector,
              path: step.path,
              value: step.value,
              exists: step.exists,
              text: step.text,
              ms: step.ms,
            });

            const duration = Date.now() - stepStart;

            if (result.status === "ok") {
              updateStep(gi, si, {
                status: "passed",
                detail: result.detail,
                duration,
              });
              // Update iframe URL if available
              if (result.url) {
                setIframeUrl(result.url.replace("#", "") || "/login");
              }
            } else {
              updateStep(gi, si, {
                status: "failed",
                detail: result.detail,
                duration,
              });
              groupFailed = true;
              bugDetail = result.detail ?? "Assertion failed";
            }
          } catch (err) {
            const duration = Date.now() - stepStart;
            const errMsg = err instanceof Error ? err.message : "Unknown error";
            updateStep(gi, si, {
              status: "failed",
              detail: errMsg,
              duration,
            });
            groupFailed = true;
            bugDetail = errMsg;
          }

          // 300ms delay between steps
          await new Promise((r) => setTimeout(r, 300));
        }

        const groupDuration = Date.now() - groupStart;
        updateGroup(gi, {
          status: groupFailed ? "failed" : "passed",
          duration: groupDuration,
          ...(groupFailed ? { bugDetail } : {}),
        });
      }

      setIsRunning(false);
    } catch (err) {
      console.error("Test execution failed:", err);
      setIsGenerating(false);
      setIsRunning(false);
    }
  }, [input, isGenerating, isRunning, getSnapshot, sendCommand, updateStep, updateGroup]);

  // Summary
  const passedGroups = plan?.groups.filter((g) => g.status === "passed").length ?? 0;
  const failedGroups = plan?.groups.filter((g) => g.status === "failed").length ?? 0;
  const totalDuration = plan?.groups.reduce((sum, g) => sum + (g.duration ?? 0), 0) ?? 0;
  const allDone = plan != null && !isGenerating && !isRunning && plan.groups.every((g) => g.status === "passed" || g.status === "failed");

  return (
    <div className="flex flex-col gap-3">
      {/* ── Mock App Iframe with Browser Chrome ── */}
      <div
        className="litmus-card overflow-hidden"
        style={{ "--card-accent": "#34d399" } as React.CSSProperties}
      >
        {/* Browser chrome */}
        <div className="flex items-center gap-2 px-3 py-2 bg-[#0a0a14] border-b border-[#1a1a2e]">
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-[#33334a]" />
            <div className="w-2 h-2 rounded-full bg-[#33334a]" />
            <div className="w-2 h-2 rounded-full bg-[#33334a]" />
          </div>
          <div className="flex-1 ml-2">
            <div className="bg-[#08080f] border border-[#1a1a2e] rounded px-2 py-0.5 text-[10px] font-mono text-[#48485e] truncate">
              localhost:3000{iframeUrl}
            </div>
          </div>
        </div>

        {/* Iframe */}
        <iframe
          ref={iframeRef}
          src="/mock-app.html"
          sandbox="allow-scripts allow-same-origin"
          className="w-full border-0"
          style={{ height: 280, background: "#ffffff" }}
          title="Mock application under test"
        />
      </div>

      {/* ── Chat Input ── */}
      <div
        className="litmus-card p-3"
        style={{ "--card-accent": "#34d399" } as React.CSSProperties}
      >
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSubmit();
              }
            }}
            placeholder="Describe what to test..."
            disabled={isGenerating || isRunning}
            className="flex-1 bg-[#08080f] border border-[#1a1a2e] rounded px-3 py-2 text-[12px] text-[#d0d0e0] placeholder:text-[#33334a] outline-none focus:border-[#34d399]/40 transition-colors disabled:opacity-50"
          />
          <button
            onClick={handleSubmit}
            disabled={!input.trim() || isGenerating || isRunning}
            aria-label="Run tests"
            className="shrink-0 w-8 h-8 rounded-md flex items-center justify-center transition-colors disabled:opacity-30"
            style={{ background: "linear-gradient(135deg, #34d399, #2ab383)" }}
          >
            {isGenerating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#07070c]" />
            ) : (
              <Play className="h-3.5 w-3.5 text-[#07070c]" />
            )}
          </button>
        </div>
      </div>

      {/* ── Results Card ── */}
      {plan && (
        <div
          className="litmus-card p-3"
          style={{ "--card-accent": "#34d399" } as React.CSSProperties}
        >
          {/* Plan description */}
          <p className="text-[10px] text-[#48485e] mb-2 font-mono">{plan.plan}</p>

          {/* Progress bar (multiple groups only) */}
          {plan.groups.length > 1 && (
            <div className="flex gap-0.5 mb-2">
              {plan.groups.map((g, i) => (
                <div
                  key={i}
                  className="h-1 flex-1 rounded-full transition-colors duration-300"
                  style={{
                    background:
                      g.status === "passed"
                        ? STATUS_COLORS.passed
                        : g.status === "failed"
                          ? STATUS_COLORS.failed
                          : g.status === "running"
                            ? STATUS_COLORS.running
                            : "#1a1a2e",
                  }}
                />
              ))}
            </div>
          )}

          {/* Groups */}
          <div className="space-y-1.5">
            {plan.groups.map((group, i) => (
              <GroupRow
                key={i}
                group={group}
                index={i}
                expanded={expandedGroup === i}
                onToggle={(idx) =>
                  setExpandedGroup(expandedGroup === idx ? null : idx)
                }
              />
            ))}
          </div>

          {/* Summary bar — live during execution */}
          {(passedGroups > 0 || failedGroups > 0) && (
            <div className="flex items-center justify-between mt-3 pt-2 border-t border-[#1a1a2e]">
              <div className="flex items-center gap-3 text-[10px] font-mono tabular-nums">
                <span style={{ color: STATUS_COLORS.passed }}>
                  {passedGroups} passed
                </span>
                {failedGroups > 0 && (
                  <span style={{ color: STATUS_COLORS.failed }}>
                    {failedGroups} bug{failedGroups !== 1 ? "s" : ""} found
                  </span>
                )}
              </div>
              <span className="text-[10px] font-mono tabular-nums text-[#33334a]">
                {(totalDuration / 1000).toFixed(1)}s
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
