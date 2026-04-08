"use client";

import { useState } from "react";
import { HubView } from "@/components/hub-view";
import { PanelShell } from "@/components/panel-shell";
import { PrdPanel } from "@/components/panels/prd-panel";
import { LogPanel } from "@/components/panels/log-panel";
import { ApiPanel } from "@/components/panels/api-panel";
import { PrdIcon, LogsIcon, ApiIcon } from "@/components/icons";

type ActivePanel = null | "prd" | "logs" | "api";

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
  api: {
    title: "API Testing",
    icon: <ApiIcon />,
    accentColor: "#34d399",
    component: ApiPanel,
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
