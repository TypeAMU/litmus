"use client";

import { useState } from "react";
import { HubView } from "@/components/hub-view";
import { PanelShell } from "@/components/panel-shell";
import { PrdPanel } from "@/components/panels/prd-panel";
import { LogPanel } from "@/components/panels/log-panel";
import { TestPanel } from "@/components/panels/test-panel";
import { PrdIcon, LogsIcon, TestIcon } from "@/components/icons";

type ActivePanel = null | "prd" | "logs" | "test";

const PANEL_CONFIG = {
  prd: {
    title: "PRD Review",
    icon: <PrdIcon />,
    accentColor: "#a78bfa",
    component: PrdPanel,
  },
  logs: {
    title: "Log Analysis",
    icon: <LogsIcon />,
    accentColor: "#f59e0b",
    component: LogPanel,
  },
  test: {
    title: "Test Automation",
    icon: <TestIcon />,
    accentColor: "#34d399",
    component: TestPanel,
  },
} as const;

export default function Home() {
  const [activePanel, setActivePanel] = useState<ActivePanel>(null);

  if (activePanel) {
    const config = PANEL_CONFIG[activePanel];
    const PanelComponent = config.component;

    return (
      <div className="min-h-screen">
        <PanelShell
          title={config.title}
          icon={config.icon}
          accentColor={config.accentColor}
          onBack={() => setActivePanel(null)}
        >
          <PanelComponent />
        </PanelShell>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center">
      <HubView onOpenPanel={setActivePanel} />
    </div>
  );
}
