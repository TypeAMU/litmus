"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  FileUp,
  Loader2,
  ChevronDown,
  ChevronUp,
  Play,
} from "lucide-react";

function cleanMarkdown(text: string) {
  return text.replace(/<br\s*\/?>/gi, "\n");
}

const markdownComponents = {
  table: ({ children, ...props }: React.ComponentProps<"table">) => (
    <div className="overflow-x-auto rounded-lg">
      <table {...props}>{children}</table>
    </div>
  ),
};

const LOG_CATEGORIES = [
  { id: "patterns", title: "Error Patterns & Frequency", description: "Recurring errors grouped by type" },
  { id: "root-cause", title: "Root Cause Analysis", description: "Trace error chains to root causes" },
  { id: "anomalies", title: "Anomaly Detection", description: "Unusual patterns and timing issues" },
  { id: "fixes", title: "Suggested Fixes", description: "Actionable recommendations per issue" },
];

interface CategoryResult {
  id: string;
  title: string;
  description: string;
  status: "pending" | "generating" | "complete" | "error";
  content: string;
}

const SAMPLE_LOGS = `2026-04-08T10:15:32.001Z [ERROR] ConnectionPool - Failed to acquire connection: pool exhausted (max=10, active=10, idle=0)
2026-04-08T10:15:32.003Z [WARN] RequestHandler - Retry attempt 1/3 for POST /api/orders
2026-04-08T10:15:32.450Z [ERROR] ConnectionPool - Failed to acquire connection: pool exhausted (max=10, active=10, idle=0)
2026-04-08T10:15:32.452Z [WARN] RequestHandler - Retry attempt 2/3 for POST /api/orders
2026-04-08T10:15:33.100Z [ERROR] ConnectionPool - Failed to acquire connection: pool exhausted (max=10, active=10, idle=0)
2026-04-08T10:15:33.102Z [ERROR] RequestHandler - All retries exhausted for POST /api/orders - returning 503
2026-04-08T10:15:33.105Z [ERROR] OrderService - Failed to create order for user_id=8842: ServiceUnavailable
2026-04-08T10:15:34.200Z [INFO] HealthCheck - Database ping: 2450ms (threshold: 500ms)
2026-04-08T10:15:34.201Z [WARN] HealthCheck - Database response time exceeds threshold
2026-04-08T10:15:35.000Z [ERROR] PaymentGateway - Timeout after 30000ms calling https://payments.stripe.com/v1/charges
2026-04-08T10:15:35.002Z [ERROR] OrderService - Payment processing failed for order_id=ORD-29481: TimeoutError
2026-04-08T10:15:36.100Z [WARN] RateLimiter - Client 192.168.1.42 exceeded rate limit (150 req/min, limit=100)
2026-04-08T10:15:36.500Z [ERROR] AuthMiddleware - JWT token expired for user_id=3391, token_exp=2026-04-08T09:15:00Z
2026-04-08T10:15:37.000Z [ERROR] ConnectionPool - Failed to acquire connection: pool exhausted (max=10, active=10, idle=0)
2026-04-08T10:15:37.200Z [INFO] GarbageCollector - Major GC pause: 850ms
2026-04-08T10:15:38.000Z [ERROR] QueryExecutor - Query timeout after 5000ms: SELECT * FROM orders WHERE created_at > ? ORDER BY created_at DESC
2026-04-08T10:15:38.001Z [WARN] QueryExecutor - Slow query detected: missing index on orders.created_at?`;

export function LogPanel() {
  const [logs, setLogs] = useState("");
  const [results, setResults] = useState<CategoryResult[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const analyzingRef = useRef(false);

  const hasResults = results.length > 0;

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result;
      if (typeof text === "string") {
        setLogs(text.length > 100_000 ? text.slice(-100_000) : text);
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result;
      if (typeof text === "string") {
        setLogs(text.length > 100_000 ? text.slice(-100_000) : text);
      }
    };
    reader.readAsText(file);
  }

  const analyzeCategory = useCallback(async (categoryId: string, logContent: string) => {
    setResults((prev) =>
      prev.map((r) =>
        r.id === categoryId ? { ...r, status: "generating" as const, content: "" } : r
      )
    );

    try {
      const res = await fetch("/api/analyze-logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ logs: logContent, categoryId }),
      });

      if (!res.ok) throw new Error("Analysis failed");

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let content = "";

      while (reader) {
        const { done, value } = await reader.read();
        if (done) break;
        content += decoder.decode(value, { stream: true });
        setResults((prev) =>
          prev.map((r) =>
            r.id === categoryId ? { ...r, content } : r
          )
        );
      }

      setResults((prev) =>
        prev.map((r) =>
          r.id === categoryId ? { ...r, status: "complete" as const } : r
        )
      );
    } catch {
      setResults((prev) =>
        prev.map((r) =>
          r.id === categoryId
            ? { ...r, status: "error" as const, content: "Analysis failed. Please try again." }
            : r
        )
      );
    }
  }, []);

  async function startAnalysis() {
    if (!logs.trim() || analyzingRef.current) return;

    analyzingRef.current = true;
    setIsAnalyzing(true);

    const initialResults: CategoryResult[] = LOG_CATEGORIES.map((c) => ({
      ...c,
      status: "pending" as const,
      content: "",
    }));
    setResults(initialResults);
    setExpandedId(null);

    for (const cat of LOG_CATEGORIES) {
      await analyzeCategory(cat.id, logs.trim());
    }

    setIsAnalyzing(false);
    analyzingRef.current = false;
  }

  useEffect(() => {
    if (expandedId) return;
    const firstComplete = results.find((r) => r.status === "complete");
    if (firstComplete) setExpandedId(firstComplete.id);
  }, [results, expandedId]);

  const completedCount = results.filter((r) => r.status === "complete").length;

  return (
    <div className="h-full flex flex-col">
      {/* Input section */}
      {!hasResults && (
        <div className="flex flex-col p-4 gap-3">
          <div
            className={`relative ${dragOver ? "ring-2 ring-[oklch(0.55_0.18_285_/_0.50)] rounded-lg" : ""}`}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
          >
            <Textarea
              value={logs}
              onChange={(e) => setLogs(e.target.value)}
              placeholder="Paste your logs here..."
              className="min-h-[140px] max-h-[240px] resize-y text-[11px] font-mono leading-relaxed"
              rows={8}
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                className="text-[11px] h-7 px-2"
              >
                <FileUp className="h-3 w-3 mr-1" />
                Upload
              </Button>
              <button
                onClick={() => setLogs(SAMPLE_LOGS)}
                className="text-[11px] text-muted-foreground/50 hover:text-foreground/70 transition-colors underline underline-offset-2"
              >
                Try sample
              </button>
            </div>
            <Button
              onClick={startAnalysis}
              disabled={!logs.trim() || isAnalyzing}
              size="sm"
              className="text-[11px] h-7 px-3"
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
      )}

      {/* Results */}
      {hasResults && (
        <ScrollArea className="flex-1">
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] tabular-nums text-muted-foreground/50">
                {completedCount}/{results.length} analyzed
              </span>
              <button
                onClick={() => setResults([])}
                className="text-[11px] text-muted-foreground/50 hover:text-foreground/70 transition-colors underline underline-offset-2"
              >
                New analysis
              </button>
            </div>

            {completedCount < results.length && (
              <div className="w-full bg-muted/40 rounded-full h-1 overflow-hidden">
                <div
                  className="h-1 rounded-full transition-all duration-500"
                  style={{
                    width: `${(completedCount / results.length) * 100}%`,
                    background: "linear-gradient(90deg, oklch(0.58 0.16 285), oklch(0.65 0.12 278))",
                  }}
                />
              </div>
            )}

            <div className="space-y-2">
              {results.map((result) => (
                <div
                  key={result.id}
                  className="section-card card-textured overflow-hidden rounded-lg border border-[oklch(0.72_0.08_285_/_0.15)]"
                >
                  <button
                    onClick={() => result.status === "complete" && setExpandedId(expandedId === result.id ? null : result.id)}
                    className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-muted/30 transition-colors"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-xs">{result.title}</h3>
                        {result.status === "generating" && (
                          <Badge className="text-[10px] h-4 bg-[oklch(0.60_0.16_285_/_0.10)] text-[oklch(0.50_0.18_285)] border-[oklch(0.70_0.12_285_/_0.25)]">
                            <Loader2 className="h-2 w-2 animate-spin mr-0.5" />
                            Analyzing
                          </Badge>
                        )}
                        {result.status === "complete" && (
                          <Badge className="text-[10px] h-4 bg-[oklch(0.65_0.12_285_/_0.08)] text-[oklch(0.50_0.14_285)] border-[oklch(0.70_0.10_285_/_0.20)]">
                            Done
                          </Badge>
                        )}
                        {result.status === "error" && (
                          <Badge variant="destructive" className="text-[10px] h-4">Error</Badge>
                        )}
                      </div>
                    </div>
                    {result.status === "complete" && (
                      <div className="shrink-0 text-muted-foreground">
                        {expandedId === result.id ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                      </div>
                    )}
                  </button>

                  {expandedId === result.id && result.status === "complete" && (
                    <div className="border-t border-[oklch(0.72_0.08_285_/_0.12)]">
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
        </ScrollArea>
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
}
