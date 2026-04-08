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
  ShieldCheck,
  FileUp,
  ArrowLeft,
} from "lucide-react";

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
          <div className="bg-mesh bg-dots bg-noise h-full relative">
            <div className="flex flex-col items-center justify-center h-full px-6">
              {/* Hero — upper center */}
              <div className="text-center mb-10">
                <h1 className="text-4xl font-bold tracking-tight">
                  Tests Assured Copilot
                </h1>
                <p className="text-base text-muted-foreground mt-3 max-w-lg mx-auto">
                  Upload a requirements document. Get a complete QA
                  package — test plans, test cases, risk assessments,
                  and traceability matrices.
                </p>
              </div>

              {/* Upload action — centered */}
              <div className="w-full max-w-xl">
                <div
                  className={`rounded-2xl border bg-background/70 backdrop-blur-md shadow-lg transition-all cursor-pointer ${
                    dragOver
                      ? "border-primary bg-primary/5 shadow-xl"
                      : "border-border/40 hover:border-border/60 hover:shadow-xl"
                  }`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <div className="px-6 py-8 flex flex-col items-center gap-3">
                    {isUploading ? (
                      <>
                        <Loader2 className="h-6 w-6 animate-spin text-primary" />
                        <p className="text-sm text-muted-foreground">Parsing document...</p>
                      </>
                    ) : (
                      <>
                        <FileUp className="h-6 w-6 text-muted-foreground/60" />
                        <div className="text-center">
                          <p className="text-sm font-medium">
                            Drop your document here, or click to browse
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            PDF, DOCX, TXT, or Markdown
                          </p>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Chat — below upload */}
              <div className="w-full max-w-xl mt-6">
                <CopilotChat />
              </div>
            </div>
          </div>
        )}

        {/* ── Upload ── */}
        {view === "upload" && (
          <div className="bg-mesh bg-dots bg-noise h-full relative">
            <div className="flex flex-col items-center justify-center h-full px-6">
              <div className="w-full max-w-xl space-y-6">
                <button
                  onClick={() => setView("landing")}
                  className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back
                </button>

                <div className="text-center space-y-2">
                  <h2 className="text-2xl font-bold tracking-tight">
                    Add your document
                  </h2>
                  <p className="text-sm text-muted-foreground max-w-sm mx-auto">
                    Upload a PRD, functional spec, user stories, or any
                    document that describes what needs to be tested.
                  </p>
                </div>

                <div
                  className={`rounded-2xl border bg-background/70 backdrop-blur-md shadow-lg transition-all cursor-pointer ${
                    dragOver
                      ? "border-primary bg-primary/5 shadow-xl"
                      : "border-border/40 hover:border-border/60 hover:shadow-xl"
                  }`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <div className="px-6 py-12 flex flex-col items-center gap-3">
                    {isUploading ? (
                      <>
                        <Loader2 className="h-7 w-7 animate-spin text-primary" />
                        <p className="text-sm text-muted-foreground">Parsing document...</p>
                      </>
                    ) : (
                      <>
                        <FileUp className="h-7 w-7 text-muted-foreground/60" />
                        <div className="text-center">
                          <p className="text-sm font-medium">
                            Drop your document here, or click to browse
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            PDF, DOCX, TXT, or Markdown
                          </p>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Chat */}
                <CopilotChat />
              </div>
            </div>
          </div>
        )}

        {/* ── Analysis Dashboard ── */}
        {view === "analysis" && (
          <ScrollArea className="h-full">
            <div className="max-w-4xl mx-auto p-6 space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="text-lg font-semibold tracking-tight">
                    Tests Assured Copilot
                  </h1>
                  <p className="text-xs text-muted-foreground">
                    AI-powered test engineering
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  {file && (
                    <Badge
                      variant="secondary"
                      className="flex items-center gap-1.5 pl-2.5 pr-2.5 py-1"
                    >
                      <FileText className="h-3 w-3" />
                      <span className="max-w-40 truncate text-xs">{file.name}</span>
                    </Badge>
                  )}
                  {totalCount > 0 && (
                    <Badge variant="outline" className="text-xs">
                      {completedCount}/{totalCount}
                    </Badge>
                  )}
                </div>
              </div>

              {totalCount > 0 && completedCount < totalCount && (
                <div className="w-full bg-muted rounded-full h-1">
                  <div
                    className="bg-primary h-1 rounded-full transition-all duration-500"
                    style={{ width: `${(completedCount / totalCount) * 100}%` }}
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
                <p className="text-center text-xs text-muted-foreground py-6">
                  Expand any section to refine or go deeper.
                </p>
              )}
            </div>
          </ScrollArea>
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
