"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { SectionCard } from "@/components/section-card";
import { CopilotChat } from "@/components/copilot-chat";
import {
  FileText,
  Loader2,
  FileUp,
  ArrowLeft,
  Download,
} from "lucide-react";

const DEMO_PRDS = [
  { label: "Banking App", file: "/demos/banking-prd.pdf", desc: "Round-Up Savings" },
  { label: "Fitness System", file: "/demos/fitness-prd.pdf", desc: "Adaptive Difficulty" },
  { label: "Music App", file: "/demos/music-prd.pdf", desc: "Party Mode" },
];

interface UploadedFile {
  id: string;
  name: string;
  length: number;
  chunkCount: number;
  preview: string;
}

interface SectionState {
  id: string;
  title: string;
  description: string;
  status: "pending" | "generating" | "complete" | "error";
  content: string;
  deeperPrompts: string[];
}

const SECTION_DEFS = [
  {
    id: "overview",
    title: "Feature Overview",
    description: "Scope, objectives, and system-under-test analysis",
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
    deeperPrompts: [
      "Identify all untestable or ambiguous requirements",
      "Map non-functional requirements to test approaches",
      "Create a bidirectional trace (test cases back to requirements)",
      "Prioritize coverage gaps by business impact",
      "Suggest rewrites for vague requirements",
    ],
  },
];

type View = "landing" | "upload" | "analysis";

export default function Home() {
  const [file, setFile] = useState<UploadedFile | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [view, setView] = useState<View>("landing");
  const [sections, setSections] = useState<SectionState[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const generatingRef = useRef(false);

  async function uploadFile(f: File) {
    setIsUploading(true);
    const formData = new FormData();
    formData.append("file", f);

    try {
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (res.ok) {
        setFile(data);
        setSections(
          SECTION_DEFS.map((s) => ({
            ...s,
            status: "pending" as const,
            content: "",
          }))
        );
        setView("analysis");
      } else {
        alert(data.error || "Upload failed");
      }
    } catch {
      alert("Upload failed. Please try again.");
    } finally {
      setIsUploading(false);
    }
  }

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (f) uploadFile(f);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files[0];
    if (f) uploadFile(f);
  }

  const generateSection = useCallback(
    async (sectionId: string) => {
      if (!file) return;

      setSections((prev) =>
        prev.map((s) =>
          s.id === sectionId ? { ...s, status: "generating" as const, content: "" } : s
        )
      );

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: [{ role: "user", content: "Generate this section based on the uploaded document." }],
            sectionId,
            documentId: file.id,
          }),
        });

        if (!res.ok) throw new Error("Generation failed");

        const reader = res.body?.getReader();
        const decoder = new TextDecoder();
        let content = "";

        while (reader) {
          const { done, value } = await reader.read();
          if (done) break;
          content += decoder.decode(value, { stream: true });
          setSections((prev) =>
            prev.map((s) =>
              s.id === sectionId ? { ...s, content } : s
            )
          );
        }

        setSections((prev) =>
          prev.map((s) =>
            s.id === sectionId ? { ...s, status: "complete" as const } : s
          )
        );
      } catch {
        setSections((prev) =>
          prev.map((s) =>
            s.id === sectionId
              ? { ...s, status: "error" as const, content: "Failed to generate. Click to retry." }
              : s
          )
        );
      }
    },
    [file]
  );

  useEffect(() => {
    if (view !== "analysis" || !file || generatingRef.current) return;
    if (sections.length === 0 || sections.some((s) => s.status !== "pending")) return;

    generatingRef.current = true;

    async function generateAll() {
      for (const sectionDef of SECTION_DEFS) {
        await generateSection(sectionDef.id);
      }
      generatingRef.current = false;
    }

    generateAll();
  }, [view, file, sections, generateSection]);

  const completedCount = sections.filter((s) => s.status === "complete").length;
  const totalCount = sections.length;

  return (
    <div className="flex flex-col h-screen">
      <div className="flex-1 overflow-hidden">
        {/* ── Landing ── */}
        {view === "landing" && (
          <div className="landing-bg landing-grid h-full">
            <div className="flex flex-col items-center justify-center h-full px-6">
              {/* Glow-bordered center panel */}
              <div className="glow-border glow-border-shadow w-full max-w-xl">
                <div className="rounded-[1.25rem] bg-background card-textured px-8 py-10 md:px-10 md:py-12 flex flex-col items-center">
                  {/* Eyebrow */}
                  <span className="text-[10px] font-medium tracking-[0.25em] uppercase text-muted-foreground/50 mb-5">
                    AI-Powered Test Engineering
                  </span>

                  {/* Hero */}
                  <h1 className="text-hero text-5xl md:text-6xl font-bold tracking-[-0.03em] text-center leading-[1.08]">
                    Tests Assured
                    <br />
                    Copilot
                  </h1>

                  <p className="text-sm text-muted-foreground/70 mt-4 max-w-sm text-center leading-relaxed">
                    Upload a requirements document. Get a complete
                    QA package in minutes.
                  </p>

                  {/* Copilot chat — directly under hero */}
                  <div className="w-full mt-7">
                    <CopilotChat />
                  </div>

                  {/* Upload zone */}
                  <div
                    className={`w-full mt-6 rounded-xl cursor-pointer transition-all duration-300 drop-border ${
                      dragOver ? "drop-active" : ""
                    }`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOver(true);
                    }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <div className="px-6 py-7 flex flex-col items-center gap-3">
                      {isUploading ? (
                        <>
                          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground/50" />
                          <p className="text-sm text-muted-foreground/60">Parsing document...</p>
                        </>
                      ) : (
                        <>
                          <FileUp className="h-5 w-5 text-muted-foreground/30" />
                          <p className="text-sm font-medium text-muted-foreground/60">
                            Drop your PRD here
                          </p>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Demo PRDs */}
                  <div className="w-full mt-6">
                    <p className="text-[10px] font-medium tracking-[0.2em] uppercase text-muted-foreground/40 text-center mb-3">
                      No PRD? Try a demo
                    </p>
                    <div className="grid grid-cols-3 gap-2.5">
                      {DEMO_PRDS.map((prd) => (
                        <a
                          key={prd.file}
                          href={prd.file}
                          download
                          className="group flex flex-col items-center gap-1.5 px-3 py-3 rounded-lg border border-[oklch(0.72_0.08_272_/_0.12)] hover:border-[oklch(0.60_0.14_272_/_0.30)] hover:bg-[oklch(0.70_0.08_272_/_0.03)] transition-all"
                        >
                          <Download className="h-3.5 w-3.5 text-muted-foreground/30 group-hover:text-[oklch(0.50_0.16_272)] transition-colors" />
                          <span className="text-xs font-medium text-muted-foreground/70 group-hover:text-foreground/80 transition-colors">
                            {prd.label}
                          </span>
                          <span className="text-[10px] text-muted-foreground/40">
                            {prd.desc}
                          </span>
                        </a>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── Upload ── */}
        {view === "upload" && (
          <div className="landing-bg landing-grid h-full">
            <div className="flex flex-col items-center justify-center h-full px-6">
              <div className="glow-border glow-border-shadow w-full max-w-xl">
                <div className="rounded-[1.25rem] bg-background card-textured px-8 py-10 md:px-10 md:py-12 flex flex-col items-center">
                  <button
                    onClick={() => setView("landing")}
                    className="self-start flex items-center gap-1.5 text-xs text-muted-foreground/50 hover:text-foreground/70 transition-colors mb-6"
                  >
                    <ArrowLeft className="h-3 w-3" />
                    Back
                  </button>

                  <h2 className="text-2xl font-bold tracking-tight text-center">
                    Add your document
                  </h2>
                  <p className="text-sm text-muted-foreground/60 mt-2 max-w-sm text-center">
                    Upload a PRD, functional spec, or user stories.
                  </p>

                  <div
                    className={`w-full mt-8 rounded-xl cursor-pointer transition-all duration-300 drop-border ${
                      dragOver ? "!border-solid !border-[oklch(0.65_0.14_285_/_0.5)] bg-[oklch(0.80_0.06_285_/_0.06)]" : ""
                    }`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOver(true);
                    }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <div className="px-6 py-10 flex flex-col items-center gap-3">
                      {isUploading ? (
                        <>
                          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground/50" />
                          <p className="text-sm text-muted-foreground/60">Parsing document...</p>
                        </>
                      ) : (
                        <>
                          <FileUp className="h-5 w-5 text-muted-foreground/30" />
                          <p className="text-sm font-medium text-muted-foreground/60">
                            Drop your PRD here
                          </p>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="w-full mt-6">
                    <CopilotChat />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── Analysis Dashboard ── */}
        {view === "analysis" && (
          <div className="landing-bg landing-grid h-full">
            <ScrollArea className="h-full">
              <div className="max-w-4xl mx-auto p-6 md:p-8 space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h1 className="text-hero text-base font-semibold tracking-[-0.01em]">
                      Tests Assured Copilot
                    </h1>
                    <p className="text-[11px] text-muted-foreground/50 tracking-wide uppercase mt-0.5">
                      AI-powered test engineering
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    {file && (
                      <Badge
                        variant="secondary"
                        className="flex items-center gap-1.5 px-2.5 py-1 bg-background/60 border border-border/20"
                      >
                        <FileText className="h-3 w-3 text-muted-foreground/60" />
                        <span className="max-w-40 truncate text-xs font-normal">{file.name}</span>
                      </Badge>
                    )}
                    {totalCount > 0 && (
                      <Badge variant="outline" className="text-[11px] tabular-nums font-normal border-border/20">
                        {completedCount}/{totalCount}
                      </Badge>
                    )}
                  </div>
                </div>

                {totalCount > 0 && completedCount < totalCount && (
                  <div className="w-full bg-muted/40 rounded-full h-1 overflow-hidden">
                    <div
                      className="h-1 rounded-full transition-all duration-500"
                      style={{
                        width: `${(completedCount / totalCount) * 100}%`,
                        background: "linear-gradient(90deg, oklch(0.58 0.16 272), oklch(0.65 0.12 278))",
                      }}
                    />
                  </div>
                )}

                <div className="space-y-3">
                  {sections.map((section) => (
                    <SectionCard
                      key={section.id}
                      id={section.id}
                      title={section.title}
                      description={section.description}
                      status={section.status}
                      content={section.content}
                      deeperPrompts={section.deeperPrompts}
                      documentId={file?.id || ""}
                      onRegenerate={() => generateSection(section.id)}
                    />
                  ))}
                </div>

                {completedCount === totalCount && totalCount > 0 && (
                  <p className="text-center text-xs text-muted-foreground/50 py-6">
                    Expand any section to refine or go deeper.
                  </p>
                )}
              </div>
            </ScrollArea>
          </div>
        )}
      </div>

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.doc,.docx,.txt,.md"
        className="hidden"
        onChange={handleFileSelect}
      />
    </div>
  );
}
