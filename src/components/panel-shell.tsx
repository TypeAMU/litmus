"use client";

import { TuningForkIcon } from "@/components/icons";

interface PanelShellProps {
  title: string;
  icon: React.ReactNode;
  accentColor: string;
  onBack: () => void;
  children: React.ReactNode;
}

export function PanelShell({
  title,
  icon,
  accentColor,
  onBack,
  children,
}: PanelShellProps) {
  return (
    <div className="w-full max-w-[640px] mx-auto px-6 py-8">
      {/* Top bar */}
      <div className="flex items-center justify-between mb-7">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-[#0b0b16] border border-[#1a1a2e] text-[#4a4a5e] hover:text-[#d0d0e0] transition-colors"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M8.5 3L4.5 7L8.5 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <div className="flex items-center gap-2.5">
            <div
              className="icon-box icon-box-sm"
              style={{
                background: `linear-gradient(135deg, ${accentColor}10, ${accentColor}18)`,
                borderColor: `${accentColor}30`,
              }}
            >
              <div style={{ color: accentColor }}>{icon}</div>
            </div>
            <span className="text-[15px] font-semibold font-heading text-[#d8d8e8]">
              {title}
            </span>
          </div>
        </div>

        {/* Faded Litmus wordmark */}
        <button
          onClick={onBack}
          className="flex items-baseline gap-1 opacity-40 hover:opacity-60 transition-opacity"
        >
          <TuningForkIcon className="text-[#b8960c] w-3 h-3.5 relative top-[2px]" />
          <span className="text-[13px] font-semibold font-heading text-[#e4e4f0]">
            Litmus
          </span>
        </button>
      </div>

      {/* Panel content */}
      {children}
    </div>
  );
}
