"use client";

import { CopilotChat } from "@/components/copilot-chat";
import { PrdPanel } from "@/components/panels/prd-panel";
import { LogPanel } from "@/components/panels/log-panel";
import { ApiPanel } from "@/components/panels/api-panel";
import { FileSearch, Bug, Globe } from "lucide-react";

export default function Home() {
  return (
    <div className="h-screen overflow-hidden landing-bg landing-grid">
      <div className="h-full flex flex-col items-center justify-center px-8 gap-5">
        <div className="w-full max-w-[1400px] flex flex-col gap-5">
          {/* Hero card — Litmus + AI Agent */}
          <header className="relative z-20 header-card rounded-2xl px-10 py-8 flex items-center gap-12">
            <div className="shrink-0 space-y-3">
              <div>
                <h1 className="text-3xl font-bold tracking-[-0.03em] bg-gradient-to-r from-[oklch(0.92_0.04_285)] via-[oklch(0.82_0.10_285)] to-[oklch(0.78_0.12_85)] bg-clip-text text-transparent">
                  Litmus
                </h1>
                <p className="text-[13px] text-muted-foreground/50 mt-1">
                  AI-powered QA engineering
                </p>
              </div>
              <div className="flex gap-5 pt-1">
                <span className="flex items-center gap-2 text-[11px] text-muted-foreground/35">
                  <span className="h-1.5 w-1.5 rounded-full bg-[oklch(0.55_0.20_285)]" />
                  PRD Analysis
                </span>
                <span className="flex items-center gap-2 text-[11px] text-muted-foreground/35">
                  <span className="h-1.5 w-1.5 rounded-full bg-[oklch(0.75_0.14_85)]" />
                  Log Analysis
                </span>
                <span className="flex items-center gap-2 text-[11px] text-muted-foreground/35">
                  <span className="h-1.5 w-1.5 rounded-full bg-[oklch(0.72_0.03_270)]" />
                  API Testing
                </span>
              </div>
            </div>
            <div className="flex-1">
              <CopilotChat />
            </div>
          </header>

          {/* 3 feature panels — compact, equal height */}
          <div
            className="grid grid-cols-3 gap-5"
            style={{ height: "min(480px, 55vh)" }}
          >
            {/* PRD Analysis */}
            <div
              className="panel-container flex flex-col min-h-0"
              style={{ "--panel-accent": "oklch(0.55 0.20 285)" } as React.CSSProperties}
            >
              <div className="shrink-0 px-5 py-3.5 flex items-center gap-3 border-b border-border/8">
                <div className="h-7 w-7 rounded-lg bg-[oklch(0.55_0.20_285_/_0.10)] flex items-center justify-center">
                  <FileSearch className="h-3.5 w-3.5 text-[oklch(0.68_0.18_285)]" />
                </div>
                <div>
                  <h2 className="text-[13px] font-semibold tracking-[-0.01em]">PRD Analysis</h2>
                  <p className="text-[11px] text-muted-foreground/50">Upload requirements, generate QA artifacts</p>
                </div>
              </div>
              <div className="flex-1 min-h-0 overflow-hidden">
                <PrdPanel />
              </div>
            </div>

            {/* Log Analysis */}
            <div
              className="panel-container flex flex-col min-h-0"
              style={{ "--panel-accent": "oklch(0.75 0.14 85)" } as React.CSSProperties}
            >
              <div className="shrink-0 px-5 py-3.5 flex items-center gap-3 border-b border-border/8">
                <div className="h-7 w-7 rounded-lg bg-[oklch(0.75_0.14_85_/_0.10)] flex items-center justify-center">
                  <Bug className="h-3.5 w-3.5 text-[oklch(0.80_0.12_85)]" />
                </div>
                <div>
                  <h2 className="text-[13px] font-semibold tracking-[-0.01em]">Log Analysis</h2>
                  <p className="text-[11px] text-muted-foreground/50">Paste logs, find patterns and root causes</p>
                </div>
              </div>
              <div className="flex-1 min-h-0 overflow-hidden">
                <LogPanel />
              </div>
            </div>

            {/* API Testing */}
            <div
              className="panel-container flex flex-col min-h-0"
              style={{ "--panel-accent": "oklch(0.72 0.03 270)" } as React.CSSProperties}
            >
              <div className="shrink-0 px-5 py-3.5 flex items-center gap-3 border-b border-border/8">
                <div className="h-7 w-7 rounded-lg bg-[oklch(0.72_0.03_270_/_0.08)] flex items-center justify-center">
                  <Globe className="h-3.5 w-3.5 text-[oklch(0.78_0.03_270)]" />
                </div>
                <div>
                  <h2 className="text-[13px] font-semibold tracking-[-0.01em]">API Testing</h2>
                  <p className="text-[11px] text-muted-foreground/50">Build requests, generate and run tests</p>
                </div>
              </div>
              <div className="flex-1 min-h-0 overflow-hidden">
                <ApiPanel />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
