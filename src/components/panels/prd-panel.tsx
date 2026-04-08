"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { SectionCard } from "@/components/section-card";
import {
  FileText,
  Loader2,
  FileUp,
  Download,
} from "lucide-react";

const DEMO_PRDS = [
  {
    label: "Banking App",
    file: "/demos/banking-prd.pdf",
    description: "Mobile banking with transfers, bill pay, and biometric auth",
  },
  {
    label: "Fitness Tracker",
    file: "/demos/fitness-prd.pdf",
    description: "Workout logging, progress tracking, and social features",
  },
  {
    label: "Music Streaming",
    file: "/demos/music-prd.pdf",
    description: "Playback, playlists, offline mode, and recommendations",
  },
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

export function PrdPanel() {
  const [file, setFile] = useState<UploadedFile | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [sections, setSections] = useState<SectionState[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const generatingRef = useRef(false);

  const hasFile = !!file;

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
    if (!hasFile || generatingRef.current) return;
    if (sections.length === 0 || sections.some((s) => s.status !== "pending")) return;

    generatingRef.current = true;

    async function generateAll() {
      for (const sectionDef of SECTION_DEFS) {
        await generateSection(sectionDef.id);
      }
      generatingRef.current = false;
    }

    generateAll();
  }, [hasFile, sections, generateSection]);

  const completedCount = sections.filter((s) => s.status === "complete").length;
  const totalCount = sections.length;

  return (
    <div className="flex flex-col gap-3">
      {/* Upload view */}
      {!hasFile && (
        <div className="flex flex-col gap-3">
          <div
            className="litmus-card p-6"
            style={{ "--card-accent": "#a78bfa" } as React.CSSProperties}
          >
            <div
              className={`drop-border cursor-pointer ${dragOver ? "drop-active" : ""}`}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <div className="px-4 py-8 flex flex-col items-center gap-2">
                {isUploading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-[#48485e]" />
                    <p className="text-xs text-[#48485e]">Parsing...</p>
                  </>
                ) : (
                  <>
                    <FileUp className="h-4 w-4 text-[#33334a]" />
                    <p className="text-[13px] text-[#5a5a6e]">
                      Drop PRD here or click to upload
                    </p>
                    <p className="text-[10px] text-[#33334a]">PDF, DOCX, TXT, Markdown</p>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Demo PRDs */}
          <div>
            <p className="text-[11px] text-[#33334a] mb-2">Or try a sample PRD:</p>
            <div className="space-y-2">
              {DEMO_PRDS.map((prd) => (
                <div
                  key={prd.file}
                  className="flex items-center justify-between px-3.5 py-2.5 rounded-lg border border-[#1a1a2e] bg-[#0b0b16] hover:border-[#28244a] transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-[12px] font-medium text-[#d0d0e0]">{prd.label}</p>
                    <p className="text-[10px] text-[#42425a] mt-0.5">{prd.description}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 ml-3">
                    <button
                      onClick={async () => {
                        const res = await fetch(prd.file);
                        const blob = await res.blob();
                        const file = new File([blob], prd.file.split("/").pop() || "demo.pdf", { type: blob.type });
                        uploadFile(file);
                      }}
                      className="text-[11px] px-2.5 py-1 rounded-md bg-[#a78bfa] text-[#07070c] font-medium hover:bg-[#9678e6] transition-colors"
                    >
                      Try it
                    </button>
                    <a
                      href={prd.file}
                      download
                      onClick={(e) => e.stopPropagation()}
                      className="text-[#42425a] hover:text-[#d0d0e0] transition-colors"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Analysis results */}
      {hasFile && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <Badge
              variant="secondary"
              className="flex items-center gap-1.5 px-2 py-0.5 bg-[#12122a] border border-[#1a1a2e]"
            >
              <FileText className="h-2.5 w-2.5 text-[#48485e]" />
              <span className="max-w-28 truncate text-[11px] font-normal">{file.name}</span>
            </Badge>
            {totalCount > 0 && (
              <span className="text-[11px] tabular-nums text-[#48485e]">
                {completedCount}/{totalCount}
              </span>
            )}
          </div>

          {totalCount > 0 && completedCount < totalCount && (
            <div className="w-full bg-[#12122a] rounded-full h-1 overflow-hidden">
              <div
                className="h-1 rounded-full transition-all duration-500"
                style={{
                  width: `${(completedCount / totalCount) * 100}%`,
                  background: "linear-gradient(90deg, #a78bfa, #8b6ff0)",
                }}
              />
            </div>
          )}

          <div className="space-y-2">
            {sections.map((section) => (
              <SectionCard
                key={section.id}
                id={section.id}
                title={section.title}
                description={section.description}
                status={section.status}
                content={section.content}
                deeperPrompts={section.deeperPrompts}
                documentId={file.id}
                onRegenerate={() => generateSection(section.id)}
              />
            ))}
          </div>
        </div>
      )}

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
