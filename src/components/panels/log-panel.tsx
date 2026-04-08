"use client";

import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  FileUp,
  Loader2,
  ChevronDown,
  ChevronUp,
  Play,
  Smartphone,
} from "lucide-react";
import { isLogcat, parseLogcat, filterLogcat, type LogcatStats } from "@/lib/logcat-parser";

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

const SAMPLE_LOGCAT = `04-08 10:15:32.001  1234  1234 E AndroidRuntime: FATAL EXCEPTION: main
04-08 10:15:32.001  1234  1234 E AndroidRuntime: Process: com.example.myapp, PID: 1234
04-08 10:15:32.001  1234  1234 E AndroidRuntime: java.lang.NullPointerException: Attempt to invoke virtual method 'void android.widget.TextView.setText(java.lang.CharSequence)' on a null object reference
04-08 10:15:32.001  1234  1234 E AndroidRuntime: 	at com.example.myapp.MainActivity.onCreate(MainActivity.java:42)
04-08 10:15:32.001  1234  1234 E AndroidRuntime: 	at android.app.Activity.performCreate(Activity.java:8051)
04-08 10:15:30.100  1234  1250 I Choreographer: Skipped 47 frames!  The application may be doing too much work on its main thread.
04-08 10:15:30.200  1234  1260 D art     : GC_FOR_ALLOC freed 2048K, 25% free 8192K/10240K
04-08 10:15:31.500  1234  1234 W ActivityManager: Force finishing activity com.example.myapp/.MainActivity
04-08 10:15:31.800  1234  1234 E WindowManager: Token null is not valid; is your activity running?
04-08 10:15:29.000  1234  1234 I InputDispatcher: Delivering touch to (1234): action=0
04-08 10:15:29.500  5678  5678 W System.err: at okhttp3.internal.connection.RealCall.execute(RealCall.java:66)
04-08 10:15:33.000  1234  1234 E SQLiteDatabase: Error inserting values ContentValues size=3
04-08 10:15:33.000  1234  1234 E SQLiteDatabase: android.database.sqlite.SQLiteConstraintException: UNIQUE constraint failed: users.email
04-08 10:15:34.000   890   890 E NetworkMonitor: DNS probe failed for connectivitycheck.gstatic.com
04-08 10:15:35.000  1234  1270 W OkHttp  : A]connection was leaked. Did you forget to close a response body?
04-08 10:15:36.000  1234  1234 E SharedPreferences: Couldn't create directory for SharedPreferences file /data/data/com.example.myapp/shared_prefs`;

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

  // Logcat detection + stats (computed from current log input)
  const logcatInfo = useMemo(() => {
    if (!logs.trim()) return null;
    if (!isLogcat(logs)) return null;
    const { entries } = parseLogcat(logs);
    const { stats } = filterLogcat(entries);
    return stats;
  }, [logs]);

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

            {/* Logcat detection banner */}
            {logcatInfo && (
              <LogcatBanner stats={logcatInfo} />
            )}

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
                  Sample logs
                </button>
                <button
                  onClick={() => setLogs(SAMPLE_LOGCAT)}
                  className="text-[11px] text-[#42425a] hover:text-[#d0d0e0] transition-colors underline underline-offset-2"
                >
                  Sample logcat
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
}

function LogcatBanner({ stats }: { stats: LogcatStats }) {
  const errors = (stats.byLevel.E || 0) + (stats.byLevel.F || 0);
  const warnings = stats.byLevel.W || 0;

  return (
    <div className="mt-2 px-3 py-2 rounded-lg border border-[#f59e0b20] bg-[#f59e0b06]">
      <div className="flex items-center gap-2 mb-1.5">
        <Smartphone className="h-3 w-3 text-[#f59e0b]" />
        <span className="text-[11px] font-medium text-[#f59e0b]">ADB Logcat detected</span>
        <span className="text-[10px] text-[#48485e]">- noise will be auto-filtered</span>
      </div>
      <div className="flex items-center gap-3 text-[10px] tabular-nums">
        <span className="text-[#48485e]">{stats.total} entries</span>
        {errors > 0 && (
          <span className="text-red-400">{errors} error{errors !== 1 ? "s" : ""}</span>
        )}
        {warnings > 0 && (
          <span className="text-yellow-500">{warnings} warning{warnings !== 1 ? "s" : ""}</span>
        )}
        {stats.crashCount > 0 && (
          <span className="text-red-400 font-medium">{stats.crashCount} crash{stats.crashCount !== 1 ? "es" : ""}</span>
        )}
        {stats.anrCount > 0 && (
          <span className="text-red-400 font-medium">{stats.anrCount} ANR{stats.anrCount !== 1 ? "s" : ""}</span>
        )}
        {stats.noiseFiltered > 0 && (
          <span className="text-[#42425a]">{stats.noiseFiltered} noise filtered</span>
        )}
      </div>
    </div>
  );
}
