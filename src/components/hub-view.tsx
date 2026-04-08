"use client";

import { CopilotChat } from "@/components/copilot-chat";
import { TuningForkIcon, AgentIcon, PrdIcon, LogsIcon, TestIcon } from "@/components/icons";

type Panel = "prd" | "logs" | "test";

interface HubViewProps {
  onOpenPanel: (panel: Panel) => void;
}

const TOOL_CARDS: { id: Panel; title: string; description: string; icon: React.ReactNode; accent: string; iconBg: string; iconBorder: string }[] = [
  {
    id: "prd",
    title: "PRD Review",
    description: "Requirements \u2192 test artifacts",
    icon: <PrdIcon />,
    accent: "#a78bfa",
    iconBg: "linear-gradient(135deg, #0e0c18, #14112a)",
    iconBorder: "#28244a",
  },
  {
    id: "logs",
    title: "Log Analysis",
    description: "Patterns & root causes",
    icon: <LogsIcon />,
    accent: "#f59e0b",
    iconBg: "linear-gradient(135deg, #12110a, #18160e)",
    iconBorder: "#2e2812",
  },
  {
    id: "test",
    title: "Test Automation",
    description: "AI-powered browser testing",
    icon: <TestIcon />,
    accent: "#34d399",
    iconBg: "linear-gradient(135deg, #0a120e, #0e1812)",
    iconBorder: "#1a2e22",
  },
];

export function HubView({ onOpenPanel }: HubViewProps) {
  return (
    <div className="w-full max-w-[930px] mx-auto px-6 py-12">
      {/* Branding */}
      <div className="mb-8">
        <div className="flex items-baseline gap-[7px]">
          <TuningForkIcon className="text-[#b8960c] relative top-[4px]" />
          <span className="text-[32px] font-bold font-heading text-[#e4e4f0] tracking-[-1px]">
            Litmus
          </span>
        </div>
        <p className="text-[10px] text-[#3e3e54] tracking-[1px] uppercase mt-1">
          QA Engineering AI Platform - by Ahmad Dhanani
        </p>
      </div>

      {/* Agent card */}
      <div
        className="litmus-card p-5 mb-3"
        style={{ "--card-accent": "#b8960c" } as React.CSSProperties}
      >
        <div className="flex items-center gap-3.5 mb-3.5">
          <div
            className="icon-box icon-box-md"
            style={{
              background: "linear-gradient(135deg, #12110a, #18160e)",
              borderColor: "#2e2812",
            }}
          >
            <AgentIcon className="text-[#b8960c]" />
          </div>
          <div>
            <h2 className="text-[14px] font-semibold font-heading text-[#d8d8e8]">
              AI Agent
            </h2>
            <p className="text-[11px] text-[#48485e] mt-0.5">
              Orchestrates across all tools
            </p>
          </div>
        </div>
        <CopilotChat />
      </div>

      {/* Tool cards */}
      <div className="grid grid-cols-3 gap-3">
        {TOOL_CARDS.map((card) => (
          <button
            key={card.id}
            onClick={() => onOpenPanel(card.id)}
            className="litmus-card p-[18px] text-left hover:border-[#2a2a44] transition-colors group"
            style={{ "--card-accent": card.accent } as React.CSSProperties}
          >
            <div
              className="icon-box icon-box-sm mb-2.5"
              style={{
                background: card.iconBg,
                borderColor: card.iconBorder,
              }}
            >
              <div style={{ color: card.accent }}>{card.icon}</div>
            </div>
            <h3 className="text-[13px] font-semibold font-heading text-[#d0d0e0] group-hover:text-[#e4e4f0] transition-colors">
              {card.title}
            </h3>
            <p className="text-[10px] text-[#42425a] mt-1">
              {card.description}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}
