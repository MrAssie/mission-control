"use client";

import { useState } from "react";
import { usePolling } from "@/hooks/use-polling";
import { MemoryViewer } from "@/components/memory/memory-viewer";
import { CardSkeleton } from "@/components/shared/loading-skeleton";

interface AgentData {
  id: string;
  name: string;
  identity?: { displayName?: string; emoji?: string; role?: string };
}

export default function MemoryPage() {
  const { data: agents, isLoading } = usePolling<AgentData[]>(
    "/api/agents",
    60000
  );
  const [selectedAgent, setSelectedAgent] = useState<string>("main");

  if (isLoading) {
    return (
      <div className="space-y-6">
        <CardSkeleton />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Memory</h1>
        <p className="text-muted-foreground text-sm">
          Daily logs and curated memory per agent
        </p>
      </div>

      {/* Agent Selector */}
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
            <span>{agent.identity?.emoji || "\uD83E\uDD16"}</span>
            <span>{agent.identity?.displayName || agent.name}</span>
          </button>
        ))}
      </div>

      <MemoryViewer agentId={selectedAgent} />
    </div>
  );
}
