"use client";

import { usePolling } from "@/hooks/use-polling";
import { AgentCard } from "@/components/agents/agent-card";
import { CardSkeleton } from "@/components/shared/loading-skeleton";

interface AgentData {
  id: string;
  name: string;
  model: string;
  sessionCount: number;
  channel?: { type: string; accountId: string };
}

export default function AgentsPage() {
  const { data: agents, isLoading } = usePolling<AgentData[]>(
    "/api/agents",
    30000
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Agents</h1>
        <p className="text-muted-foreground text-sm">
          All registered agents and their status
        </p>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {agents?.map((agent) => (
            <AgentCard key={agent.id} {...agent} />
          ))}
        </div>
      )}
    </div>
  );
}
