"use client";

import { usePolling } from "@/hooks/use-polling";
import { AgentCard } from "@/components/agents/agent-card";
import { JobCard } from "@/components/cron/job-card";
import { StatusDot } from "@/components/shared/status-dot";
import { RelativeTime } from "@/components/shared/relative-time";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CardSkeleton } from "@/components/shared/loading-skeleton";
import type { CronJob } from "@/lib/types";

interface AgentData {
  id: string;
  name: string;
  model: string;
  sessionCount: number;
  channel?: { type: string; accountId: string };
}

interface CronJobsData {
  jobs: CronJob[];
}

interface GatewayStatus {
  online: boolean;
  port: number;
  mode?: string;
}

interface ConfigData {
  model: string;
  modelAlias: string;
  gatewayPort: number;
  gatewayMode: string;
  agents: { id: string; name: string }[];
  cronJobCount: number;
  memoryBackend: string;
}

export default function DashboardPage() {
  const { data: agents, isLoading: agentsLoading } = usePolling<AgentData[]>(
    "/api/agents",
    30000
  );
  const { data: cronData, isLoading: cronLoading } = usePolling<CronJobsData>(
    "/api/cron/jobs",
    30000
  );
  const { data: gateway } = usePolling<GatewayStatus>(
    "/api/gateway/status",
    15000
  );
  const { data: config } = usePolling<ConfigData>("/api/config", 60000);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-400 via-violet-400 to-purple-400 bg-clip-text text-transparent">Dashboard</h1>
        <p className="text-muted-foreground text-sm">
          OpenClaw Multi-Agent System
        </p>
      </div>

      {/* System Status */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium uppercase tracking-wider text-muted-foreground">
            System Status
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-6">
            <div className="flex items-center gap-2">
              <StatusDot
                status={gateway?.online ? "ok" : "offline"}
                pulse={gateway?.online}
              />
              <span className="text-sm">
                Gateway :{gateway?.port || "..."}
              </span>
            </div>
            {config && (
              <>
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-muted-foreground">Model:</span>
                  <Badge variant="secondary" className="font-mono text-xs">
                    {config.modelAlias}
                  </Badge>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-muted-foreground">Agents:</span>
                  <span>{config.agents.length}</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-muted-foreground">Cron jobs:</span>
                  <span>{config.cronJobCount}</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-muted-foreground">Memory:</span>
                  <span>{config.memoryBackend}</span>
                </div>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Agents */}
      <section>
        <h2 className="text-lg font-semibold mb-4">Agents</h2>
        {agentsLoading ? (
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
      </section>

      {/* Cron Jobs + Recent Activity */}
      <div className="grid gap-8 lg:grid-cols-2">
        <section>
          <h2 className="text-lg font-semibold mb-4">Cron Jobs</h2>
          {cronLoading ? (
            <div className="space-y-4">
              <CardSkeleton />
              <CardSkeleton />
            </div>
          ) : (
            <div className="grid gap-4">
              {cronData?.jobs?.map((job) => (
                <JobCard key={job.id} job={job} />
              ))}
            </div>
          )}
        </section>

        <section>
          <h2 className="text-lg font-semibold mb-4">Recent Activity</h2>
          <Card>
            <CardContent className="p-0">
              <div className="divide-y">
                {cronData?.jobs
                  ?.filter((j) => j.state.lastRunAtMs)
                  .sort(
                    (a, b) =>
                      (b.state.lastRunAtMs || 0) - (a.state.lastRunAtMs || 0)
                  )
                  .map((job) => (
                    <div
                      key={job.id}
                      className="flex items-center gap-3 px-4 py-3"
                    >
                      <StatusDot
                        status={
                          job.state.lastStatus === "ok" ? "ok" : "error"
                        }
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm truncate">{job.name}</p>
                        <RelativeTime
                          timestamp={job.state.lastRunAtMs || 0}
                        />
                      </div>
                      <Badge
                        variant={
                          job.state.lastStatus === "ok"
                            ? "secondary"
                            : "destructive"
                        }
                        className="text-xs"
                      >
                        {job.state.lastStatus}
                      </Badge>
                    </div>
                  ))}
              </div>
            </CardContent>
          </Card>
        </section>
      </div>
    </div>
  );
}
