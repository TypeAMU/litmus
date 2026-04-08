"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Play,
  Loader2,
  ChevronDown,
  ChevronUp,
  Check,
  X,
  Zap,
} from "lucide-react";
import { API_PRESETS } from "@/lib/api-testing";

interface TestCase {
  id: string;
  name: string;
  category: string;
  method: string;
  url: string;
  headers: Record<string, string>;
  body: string | null;
  expectedStatus: number;
  description: string;
}

interface ExecutionResult {
  status: number;
  statusText: string;
  headers: Record<string, string>;
  body: string;
  duration: number;
}

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];

export function ApiPanel() {
  const [method, setMethod] = useState("GET");
  const [url, setUrl] = useState("");
  const [headers, setHeaders] = useState("");
  const [body, setBody] = useState("");
  const [showHeaders, setShowHeaders] = useState(false);
  const [showBody, setShowBody] = useState(false);

  const [isGenerating, setIsGenerating] = useState(false);
  const [testCases, setTestCases] = useState<TestCase[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [executingId, setExecutingId] = useState<string | null>(null);
  const [results, setResults] = useState<Map<string, ExecutionResult>>(new Map());
  const [runAllActive, setRunAllActive] = useState(false);

  function applyPreset(presetId: string) {
    const preset = API_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setMethod(preset.method);
    setUrl(preset.url);
    setHeaders(preset.headers);
    setBody(preset.body);
    setShowHeaders(!!preset.headers);
    setShowBody(!!preset.body);
    setTestCases([]);
    setResults(new Map());
  }

  async function generateTests() {
    if (!url.trim() || isGenerating) return;

    setIsGenerating(true);
    setTestCases([]);
    setResults(new Map());
    setExpandedId(null);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "api-testing",
          messages: [{ role: "user", content: "Generate test cases for this API request." }],
          requestSpec: { method, url, headers, body },
        }),
      });

      if (!res.ok) throw new Error("Generation failed");

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (reader) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
      }

      let jsonStr = buffer.trim();
      if (jsonStr.startsWith("```")) {
        jsonStr = jsonStr.replace(/^```(?:json)?\s*/, "").replace(/\s*```$/, "");
      }

      const parsed = JSON.parse(jsonStr);
      if (Array.isArray(parsed)) {
        setTestCases(parsed);
      }
    } catch (err) {
      console.error("Failed to generate test cases:", err);
      alert("Failed to generate test cases. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  }

  async function runTest(tc: TestCase) {
    setExecutingId(tc.id);

    try {
      const res = await fetch("/api/proxy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          method: tc.method,
          url: tc.url,
          headers: tc.headers,
          body: tc.body,
        }),
      });

      const result: ExecutionResult = await res.json();
      setResults((prev) => new Map(prev).set(tc.id, result));
    } catch {
      setResults((prev) =>
        new Map(prev).set(tc.id, {
          status: 0,
          statusText: "Error",
          headers: {},
          body: "Failed to execute request",
          duration: 0,
        })
      );
    } finally {
      setExecutingId(null);
    }
  }

  async function runAll() {
    setRunAllActive(true);
    for (const tc of testCases) {
      await runTest(tc);
    }
    setRunAllActive(false);
  }

  function getPassFail(tc: TestCase): "pass" | "fail" | "pending" {
    const result = results.get(tc.id);
    if (!result) return "pending";
    return result.status === tc.expectedStatus ? "pass" : "fail";
  }

  const passCount = testCases.filter((tc) => getPassFail(tc) === "pass").length;
  const failCount = testCases.filter((tc) => getPassFail(tc) === "fail").length;
  const totalRan = passCount + failCount;
  const hasBody = ["POST", "PUT", "PATCH"].includes(method);
  const hasTests = testCases.length > 0;

  return (
    <div className="h-full flex flex-col">
      {/* Request builder */}
      <div className="shrink-0 p-4 space-y-3">
        {/* Presets */}
        <div className="flex flex-wrap gap-1.5">
          {API_PRESETS.map((preset) => (
            <button
              key={preset.id}
              onClick={() => applyPreset(preset.id)}
              className="text-[11px] px-2 py-1 rounded border border-[oklch(0.72_0.08_285_/_0.12)] hover:border-[oklch(0.60_0.14_285_/_0.30)] hover:bg-[oklch(0.70_0.08_285_/_0.03)] transition-all text-muted-foreground/60 hover:text-foreground/80"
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
            className="h-8 w-24 rounded-md border border-input bg-background px-2 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-ring/50"
          >
            {METHODS.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
          <Input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://api.example.com/endpoint"
            className="flex-1 text-xs font-mono h-8"
          />
        </div>

        {/* Collapsible headers/body */}
        <div className="flex gap-3">
          <button
            onClick={() => setShowHeaders(!showHeaders)}
            className="flex items-center gap-1 text-[11px] text-muted-foreground/50 hover:text-foreground/70 transition-colors"
          >
            {showHeaders ? <ChevronUp className="h-2.5 w-2.5" /> : <ChevronDown className="h-2.5 w-2.5" />}
            Headers
          </button>
          {hasBody && (
            <button
              onClick={() => setShowBody(!showBody)}
              className="flex items-center gap-1 text-[11px] text-muted-foreground/50 hover:text-foreground/70 transition-colors"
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
            className="min-h-[48px] max-h-20 resize-y text-[11px] font-mono"
            rows={2}
          />
        )}
        {showBody && hasBody && (
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder='{"key": "value"}'
            className="min-h-[60px] max-h-28 resize-y text-[11px] font-mono"
            rows={3}
          />
        )}

        <Button
          onClick={generateTests}
          disabled={!url.trim() || isGenerating}
          size="sm"
          className="text-[11px] h-7 px-3 w-full"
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
        <ScrollArea className="flex-1 border-t border-[oklch(0.72_0.08_285_/_0.10)]">
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] tabular-nums text-muted-foreground/50">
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
                className="text-[11px] h-6 px-2"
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
                    className="section-card card-textured overflow-hidden rounded-lg border border-[oklch(0.72_0.08_285_/_0.15)]"
                  >
                    <button
                      onClick={() => setExpandedId(isExpanded ? null : tc.id)}
                      className="w-full px-3 py-2 flex items-center justify-between text-left hover:bg-muted/30 transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="shrink-0">
                          {verdict === "pass" && (
                            <div className="h-4 w-4 rounded-full bg-emerald-500/10 flex items-center justify-center">
                              <Check className="h-2.5 w-2.5 text-emerald-600" />
                            </div>
                          )}
                          {verdict === "fail" && (
                            <div className="h-4 w-4 rounded-full bg-red-500/10 flex items-center justify-center">
                              <X className="h-2.5 w-2.5 text-red-600" />
                            </div>
                          )}
                          {verdict === "pending" && (
                            <div className="h-4 w-4 rounded-full bg-muted flex items-center justify-center">
                              <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/30" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-[11px] font-medium truncate">{tc.name}</h4>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <Badge variant="outline" className="text-[10px] font-mono px-1 py-0 h-3.5 border-border/20">
                              {tc.method}
                            </Badge>
                            <span className="text-[10px] text-muted-foreground/50">
                              {tc.expectedStatus}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {result && (
                          <span className="text-[10px] tabular-nums text-muted-foreground/50">
                            {result.duration}ms
                          </span>
                        )}
                        {isExpanded ? <ChevronUp className="h-3 w-3 text-muted-foreground" /> : <ChevronDown className="h-3 w-3 text-muted-foreground" />}
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="border-t border-[oklch(0.72_0.08_285_/_0.12)] px-3 py-2.5 space-y-2">
                        <p className="text-[11px] text-muted-foreground">{tc.description}</p>

                        <div className="text-[11px] font-mono bg-muted/30 rounded p-2 space-y-0.5">
                          <div className="truncate"><span className="text-muted-foreground/50">URL:</span> {tc.url}</div>
                          {tc.body && (
                            <div className="truncate"><span className="text-muted-foreground/50">Body:</span> {typeof tc.body === "string" ? tc.body : JSON.stringify(tc.body)}</div>
                          )}
                        </div>

                        {result && (
                          <div className={`text-[11px] rounded p-2 space-y-1 ${
                            verdict === "pass"
                              ? "bg-emerald-500/5 border border-emerald-500/15"
                              : "bg-red-500/5 border border-red-500/15"
                          }`}>
                            <div className="flex items-center justify-between">
                              <span className="font-medium">{result.status} {result.statusText}</span>
                              <span className="text-muted-foreground/50">{result.duration}ms</span>
                            </div>
                            {result.body && (
                              <pre className="max-h-20 overflow-auto text-[10px] text-muted-foreground whitespace-pre-wrap">
                                {result.body.slice(0, 300)}{result.body.length > 300 ? "..." : ""}
                              </pre>
                            )}
                            {verdict === "fail" && (
                              <p className="text-red-600 text-[10px]">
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
                            className="text-[11px] h-6 px-2"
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
        </ScrollArea>
      )}
    </div>
  );
}
