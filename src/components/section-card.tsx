"use client";

import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  ChevronDown,
  ChevronUp,
  Send,
  Loader2,
  RefreshCw,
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

interface SectionCardProps {
  id: string;
  title: string;
  description: string;
  status: "pending" | "generating" | "complete" | "error";
  content: string;
  deeperPrompts: string[];
  documentId: string;
  onRegenerate: () => void;
}

interface RefinementMessage {
  role: "user" | "assistant";
  content: string;
}

function GeneratingProgress({ content }: { content: string }) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    // Simulate progress: fast start, slow middle, fast near end
    const interval = setInterval(() => {
      setProgress((p) => {
        if (p < 30) return p + 2.5;
        if (p < 60) return p + 1.2;
        if (p < 85) return p + 0.6;
        if (p < 95) return p + 0.15;
        return p;
      });
    }, 200);
    return () => clearInterval(interval);
  }, []);

  // Jump to 100 when content is substantial (means we're almost done)
  const displayProgress = content.length > 500 && progress < 90 ? Math.max(progress, 80) : progress;

  const phases = [
    { threshold: 0, label: "Analyzing document..." },
    { threshold: 25, label: "Extracting requirements..." },
    { threshold: 50, label: "Generating content..." },
    { threshold: 75, label: "Refining output..." },
  ];
  const phase = [...phases].reverse().find((p) => displayProgress >= p.threshold)!;

  return (
    <div className="px-6 py-5 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">{phase.label}</span>
        <span className="text-xs tabular-nums text-muted-foreground/60">
          {Math.round(displayProgress)}%
        </span>
      </div>
      <div className="w-full bg-muted/40 rounded-full h-1.5 overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500 ease-out"
          style={{
            width: `${displayProgress}%`,
            background: "linear-gradient(90deg, oklch(0.58 0.16 272), oklch(0.65 0.12 278))",
          }}
        />
      </div>
    </div>
  );
}

export function SectionCard({
  id,
  title,
  description,
  status,
  content,
  documentId,
  onRegenerate,
}: SectionCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [refinements, setRefinements] = useState<RefinementMessage[]>([]);
  const [refineInput, setRefineInput] = useState("");
  const [isRefining, setIsRefining] = useState(false);
  const [justCompleted, setJustCompleted] = useState(false);
  const prevStatusRef = useRef(status);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Auto-expand when generation completes
  useEffect(() => {
    if (prevStatusRef.current === "generating" && status === "complete") {
      setExpanded(true);
      setJustCompleted(true);
      const timer = setTimeout(() => setJustCompleted(false), 600);
      return () => clearTimeout(timer);
    }
    prevStatusRef.current = status;
  }, [status]);

  async function sendRefinement(text?: string) {
    const prompt = text || refineInput.trim();
    if (!prompt || isRefining) return;

    setRefineInput("");
    setIsRefining(true);

    const userMsg: RefinementMessage = { role: "user", content: prompt };
    const newRefinements = [...refinements, userMsg];
    setRefinements(newRefinements);

    // Build messages: original content as context + refinement history
    const messages = [
      {
        role: "user" as const,
        content: "Generate this section.",
      },
      {
        role: "assistant" as const,
        content: content,
      },
      ...newRefinements,
    ];

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages, sectionId: id, documentId }),
      });

      if (!res.ok) throw new Error("Request failed");

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let assistantContent = "";

      setRefinements([...newRefinements, { role: "assistant", content: "" }]);

      while (reader) {
        const { done, value } = await reader.read();
        if (done) break;
        assistantContent += decoder.decode(value, { stream: true });
        setRefinements([
          ...newRefinements,
          { role: "assistant", content: assistantContent },
        ]);
      }

      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
    } catch {
      setRefinements([
        ...newRefinements,
        { role: "assistant", content: "Failed to generate. Please try again." },
      ]);
    } finally {
      setIsRefining(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendRefinement();
    }
  }

  return (
    <div className="section-card card-textured overflow-hidden rounded-xl border border-[oklch(0.72_0.08_272_/_0.15)]">
      {/* Header — always visible, clickable */}
      <button
        onClick={() => status === "complete" && setExpanded(!expanded)}
        className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-muted/30 transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-sm">{title}</h3>
              {status === "pending" && (
                <Badge variant="secondary" className="text-[10px]">Pending</Badge>
              )}
              {status === "generating" && (
                <Badge className="text-[10px] bg-[oklch(0.60_0.16_272_/_0.10)] text-[oklch(0.50_0.18_272)] border-[oklch(0.70_0.12_272_/_0.25)]">
                  <Loader2 className="h-2.5 w-2.5 animate-spin mr-1" />
                  Generating
                </Badge>
              )}
              {status === "complete" && (
                <Badge className="text-[10px] bg-[oklch(0.65_0.12_272_/_0.08)] text-[oklch(0.50_0.14_272)] border-[oklch(0.70_0.10_272_/_0.20)]">
                  Complete
                </Badge>
              )}
              {status === "error" && (
                <Badge variant="destructive" className="text-[10px]">Error</Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
          </div>
        </div>
        {status === "complete" && (
          <div className="shrink-0 text-muted-foreground">
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </div>
        )}
      </button>

      {/* Progress bar during generation */}
      {status === "generating" && (
        <div className="border-t border-[oklch(0.72_0.08_272_/_0.12)]">
          <GeneratingProgress content={content} />
        </div>
      )}

      {/* Expanded content — only shown when complete */}
      {expanded && status === "complete" && (
        <div className={`border-t border-[oklch(0.72_0.08_272_/_0.12)] ${justCompleted ? "animate-in fade-in-0 slide-in-from-top-2 duration-500" : ""}`}>
          {/* Main content */}
          <div className="px-6 py-4">
            <div className="section-content prose prose-sm max-w-none dark:prose-invert">
              <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                {cleanMarkdown(content)}
              </ReactMarkdown>
            </div>
          </div>

          {/* Refinements thread */}
          {refinements.length > 0 && (
            <div className="border-t border-[oklch(0.72_0.08_272_/_0.12)] px-6 py-4 space-y-4 bg-muted/10">
              {refinements.map((msg, i) => (
                <div key={i} className={`${msg.role === "user" ? "text-right" : ""}`}>
                  {msg.role === "user" ? (
                    <div className="inline-block bg-primary text-primary-foreground px-3 py-2 rounded-lg text-sm max-w-[80%] text-left">
                      {msg.content}
                    </div>
                  ) : (
                    <div className="section-content prose prose-sm max-w-none dark:prose-invert">
                      <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
                        {cleanMarkdown(msg.content)}
                      </ReactMarkdown>
                      {isRefining && i === refinements.length - 1 && msg.role === "assistant" && (
                        <span className="inline-block w-2 h-4 bg-primary animate-pulse ml-0.5" />
                      )}
                    </div>
                  )}
                </div>
              ))}
              <div ref={bottomRef} />
            </div>
          )}

          {/* Refine */}
          <div className="border-t border-[oklch(0.72_0.08_272_/_0.12)] px-6 py-3 space-y-2.5">
              <div className="flex gap-2">
                <Textarea
                  value={refineInput}
                  onChange={(e) => setRefineInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={`Refine ${title.toLowerCase()}...`}
                  className="min-h-[40px] max-h-24 resize-none text-sm"
                  rows={1}
                />
                <Button
                  onClick={() => sendRefinement()}
                  disabled={!refineInput.trim() || isRefining}
                  size="icon"
                  className="h-[40px] w-[40px] shrink-0"
                >
                  {isRefining ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                </Button>
              </div>
              <button
                onClick={onRegenerate}
                className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                <RefreshCw className="h-3 w-3" />
                Regenerate
              </button>
          </div>
        </div>
      )}
    </div>
  );
}
