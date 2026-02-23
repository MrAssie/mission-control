"use client";

import Link from "next/link";
import { usePolling } from "@/hooks/use-polling";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { CardSkeleton } from "@/components/shared/loading-skeleton";

interface AgentIdentity {
  displayName?: string;
  emoji?: string;
  role?: string;
  mission?: string;
}

interface AgentData {
  id: string;
  name: string;
  model: string;
  sessionCount: number;
  channel?: { type: string; accountId: string };
  canControl?: string[];
  controlledBy?: string[];
  identity?: AgentIdentity;
}

export default function TeamPage() {
  const { data: agents, isLoading } = usePolling<AgentData[]>(
    "/api/agents",
    30000
  );

  if (isLoading || !agents) {
    return (
      <div className="space-y-6">
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }

  // Find the "boss" (user/owner) and top-level agents (not controlled by other agents)
  const topAgents = agents.filter(
    (a) => !a.controlledBy || a.controlledBy.length === 0
  );
  const subAgents = agents.filter(
    (a) => a.controlledBy && a.controlledBy.length > 0
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Team</h1>
        <p className="text-muted-foreground text-sm">
          Agent organogram en relaties
        </p>
      </div>

      {/* Org chart */}
      <div className="flex flex-col items-center gap-6">
        {/* Owner */}
        <Card className="w-64">
          <CardContent className="p-5 text-center">
            <div className="text-4xl mb-2">👤</div>
            <h3 className="font-semibold text-lg">Marten</h3>
            <p className="text-xs text-muted-foreground">Owner - Pontifexx</p>
          </CardContent>
        </Card>

        {/* Connector line down */}
        <div className="w-px h-8 bg-border" />

        {/* Top-level agents row */}
        <div className="flex items-start gap-8">
          {topAgents.map((agent, i) => {
            const controlled = agents.filter(
              (a) => a.controlledBy?.includes(agent.id)
            );
            return (
              <div key={agent.id} className="flex flex-col items-center gap-6">
                <AgentNode agent={agent} />

                {/* Sub-agents connected below */}
                {controlled.length > 0 && (
                  <>
                    <div className="w-px h-6 bg-border" />
                    {controlled.length === 1 ? (
                      <AgentNode agent={controlled[0]} />
                    ) : (
                      <div className="flex flex-col items-center">
                        {/* Horizontal connector */}
                        <div
                          className="h-px bg-border"
                          style={{
                            width: `${(controlled.length - 1) * 272 + 48}px`,
                          }}
                        />
                        <div className="flex gap-8">
                          {controlled.map((sub) => (
                            <div
                              key={sub.id}
                              className="flex flex-col items-center"
                            >
                              <div className="w-px h-6 bg-border" />
                              <AgentNode agent={sub} />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>

        {/* Orphan sub-agents (controlled by someone not in topAgents — shouldn't happen but safety) */}
        {subAgents.filter(
          (a) => !topAgents.some((t) => a.controlledBy?.includes(t.id))
        ).length > 0 && (
          <div className="flex gap-8">
            {subAgents
              .filter(
                (a) => !topAgents.some((t) => a.controlledBy?.includes(t.id))
              )
              .map((agent) => (
                <AgentNode key={agent.id} agent={agent} />
              ))}
          </div>
        )}
      </div>

      {/* Legend */}
      <Separator />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {agents.map((agent) => (
          <Card key={agent.id}>
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center gap-3">
                <span className="text-2xl">
                  {agent.identity?.emoji || "🤖"}
                </span>
                <div>
                  <h3 className="font-semibold">
                    {agent.identity?.displayName || agent.name}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {agent.identity?.role || agent.id}
                  </p>
                </div>
              </div>
              {agent.identity?.mission && (
                <p className="text-sm text-muted-foreground">
                  {agent.identity.mission}
                </p>
              )}
              <div className="flex flex-wrap gap-1.5 pt-1">
                <Badge variant="secondary" className="text-xs font-mono">
                  {agent.model.split("/").pop()}
                </Badge>
                {agent.channel && (
                  <Badge variant="outline" className="text-xs">
                    {agent.channel.type}:{agent.channel.accountId}
                  </Badge>
                )}
                {agent.canControl?.map((a) => (
                  <Badge key={a} variant="default" className="text-xs">
                    controls {a}
                  </Badge>
                ))}
                {agent.controlledBy?.map((a) => (
                  <Badge key={a} variant="outline" className="text-xs">
                    ← {a}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

function AgentNode({ agent }: { agent: AgentData }) {
  return (
    <Link href={`/agents/${agent.id}`}>
      <Card className="w-56 transition-colors hover:border-foreground/20 cursor-pointer">
        <CardContent className="p-4 text-center">
          <div className="text-4xl mb-2">
            {agent.identity?.emoji || "🤖"}
          </div>
          <h3 className="font-semibold">
            {agent.identity?.displayName || agent.name}
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            {agent.identity?.role || agent.id}
          </p>
          <div className="flex justify-center gap-1.5 mt-2">
            <Badge variant="secondary" className="text-xs">
              {agent.sessionCount} sessions
            </Badge>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
