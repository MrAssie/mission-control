"use client";

import { useState } from "react";
import { usePolling } from "@/hooks/use-polling";
import { FileBrowser } from "@/components/files/file-browser";
import { CardSkeleton } from "@/components/shared/loading-skeleton";

interface AgentData {
  id: string;
  name: string;
  identity?: { displayName?: string; emoji?: string; role?: string };
}

export default function FilesPage() {
  const { data: agents, isLoading } = usePolling<AgentData[]>(
    "/api/agents",
    60000
  );
  const [selectedAgent, setSelectedAgent] = useState<string>("main");

  if (isLoading) {
    return (
      <div className="space-y-4">
        <CardSkeleton />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full gap-4">
      {/* Header + agent selector */}
      <div className="flex items-end justify-between shrink-0">
        <div>
          <h1 className="text-2xl font-bold">Bestanden</h1>
          <p className="text-muted-foreground text-sm">
            Bestanden per agent workspace
          </p>
        </div>
        <div className="flex gap-2">
          {agents?.map((agent) => (
            <button
              key={agent.id}
              onClick={() => setSelectedAgent(agent.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm transition-colors ${
                selectedAgent === agent.id
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-accent"
              }`}
            >
              <span>{agent.identity?.emoji || "🤖"}</span>
              <span>{agent.identity?.displayName || agent.name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Browser — fills remaining height */}
      <div className="flex-1 min-h-0">
        <FileBrowser agentId={selectedAgent} />
      </div>
    </div>
  );
}
