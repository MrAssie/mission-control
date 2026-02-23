"use client";

import { use } from "react";
import { usePolling } from "@/hooks/use-polling";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { StatusDot } from "@/components/shared/status-dot";
import { MarkdownContent } from "@/components/shared/markdown-content";
import { MemoryViewer } from "@/components/memory/memory-viewer";
import { RelativeTime } from "@/components/shared/relative-time";
import { CardSkeleton } from "@/components/shared/loading-skeleton";

interface AgentIdentity {
  displayName?: string;
  emoji?: string;
  role?: string;
  mission?: string;
}

interface AgentDetail {
  id: string;
  name: string;
  workspace: string;
  model: string;
  sessionCount: number;
  activeSessionId?: string;
  channel?: { type: string; accountId: string };
  canControl?: string[];
  controlledBy?: string[];
  identity?: AgentIdentity;
  identityFiles: {
    soul?: string;
    identity?: string;
    user?: string;
  };
}

interface SessionsData {
  agentId: string;
  sessions: Record<
    string,
    {
      sessionId: string;
      updatedAt: number;
      systemSent?: boolean;
    }
  >;
}

export default function AgentDetailPage({
  params,
}: {
  params: Promise<{ agentId: string }>;
}) {
  const { agentId } = use(params);

  const { data: agent, isLoading } = usePolling<AgentDetail>(
    `/api/agents/${agentId}`,
    30000
  );

  const { data: sessionsData } = usePolling<SessionsData>(
    `/api/agents/${agentId}/sessions`,
    30000
  );

  if (isLoading) {
    return (
      <div className="space-y-6">
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }

  if (!agent) {
    return <p className="text-muted-foreground">Agent not found.</p>;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <span className="text-4xl">
          {agent.identity?.emoji || "\uD83E\uDD16"}
        </span>
        <div>
          <h1 className="text-2xl font-bold">{agent.identity?.displayName || agent.name}</h1>
          <p className="text-muted-foreground text-sm">
            {agent.identity?.role || agent.id}
          </p>
        </div>
        <StatusDot status="ok" pulse className="ml-auto" />
      </div>

      {/* Quick Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Sessions</p>
            <p className="text-2xl font-bold">{agent.sessionCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Model</p>
            <p className="text-sm font-mono">{agent.model}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Channel</p>
            <p className="text-sm">
              {agent.channel
                ? `${agent.channel.type}:${agent.channel.accountId}`
                : "None"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Active Session</p>
            <p className="text-sm font-mono truncate">
              {agent.activeSessionId?.slice(0, 8) || "-"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Agent Relations */}
      {(agent.canControl?.length || agent.controlledBy?.length) && (
        <Card>
          <CardContent className="p-4 flex flex-wrap gap-6">
            {agent.canControl && agent.canControl.length > 0 && (
              <div className="flex items-center gap-2 text-sm">
                <span className="text-muted-foreground">Controls:</span>
                {agent.canControl.map((a) => (
                  <Badge key={a} variant="secondary">{a}</Badge>
                ))}
              </div>
            )}
            {agent.controlledBy && agent.controlledBy.length > 0 && (
              <div className="flex items-center gap-2 text-sm">
                <span className="text-muted-foreground">Controlled by:</span>
                {agent.controlledBy.map((a) => (
                  <Badge key={a} variant="outline">{a}</Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Tabs */}
      <Tabs defaultValue="identity">
        <TabsList>
          <TabsTrigger value="identity">Identity</TabsTrigger>
          <TabsTrigger value="sessions">Sessions</TabsTrigger>
          <TabsTrigger value="memory">Memory</TabsTrigger>
        </TabsList>

        <TabsContent value="identity" className="space-y-4 mt-4">
          {agent.identityFiles.soul && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">SOUL.md</CardTitle>
              </CardHeader>
              <CardContent>
                <MarkdownContent
                  content={agent.identityFiles.soul}
                  maxHeight="400px"
                />
              </CardContent>
            </Card>
          )}
          {agent.identityFiles.identity && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">IDENTITY.md</CardTitle>
              </CardHeader>
              <CardContent>
                <MarkdownContent
                  content={agent.identityFiles.identity}
                  maxHeight="400px"
                />
              </CardContent>
            </Card>
          )}
          {agent.identityFiles.user && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">USER.md</CardTitle>
              </CardHeader>
              <CardContent>
                <MarkdownContent
                  content={agent.identityFiles.user}
                  maxHeight="400px"
                />
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="sessions" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <div className="divide-y">
                {sessionsData?.sessions &&
                  Object.entries(sessionsData.sessions)
                    .sort(([, a], [, b]) => b.updatedAt - a.updatedAt)
                    .map(([key, session]) => (
                      <div
                        key={key}
                        className="flex items-center justify-between px-4 py-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-mono truncate">{key}</p>
                          <p className="text-xs text-muted-foreground font-mono">
                            {session.sessionId.slice(0, 8)}...
                          </p>
                        </div>
                        <RelativeTime timestamp={session.updatedAt} />
                      </div>
                    ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="memory" className="mt-4">
          <MemoryViewer agentId={agentId} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
