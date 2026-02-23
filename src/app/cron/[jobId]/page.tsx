"use client";

import { use } from "react";
import cronstrue from "cronstrue";
import { usePolling } from "@/hooks/use-polling";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RunHistoryTable } from "@/components/cron/run-history-table";
import { StatusDot } from "@/components/shared/status-dot";
import { RelativeTime } from "@/components/shared/relative-time";
import { CardSkeleton } from "@/components/shared/loading-skeleton";
import type { CronJob, CronRun } from "@/lib/types";

interface RunsData {
  runs: CronRun[];
  total: number;
}

export default function CronJobDetailPage({
  params,
}: {
  params: Promise<{ jobId: string }>;
}) {
  const { jobId } = use(params);

  const { data: job, isLoading: jobLoading } = usePolling<CronJob>(
    `/api/cron/jobs/${jobId}`,
    15000
  );

  const { data: runsData, isLoading: runsLoading } = usePolling<RunsData>(
    `/api/cron/jobs/${jobId}/runs?limit=50`,
    15000
  );

  if (jobLoading) {
    return (
      <div className="space-y-6">
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }

  if (!job) {
    return <p className="text-muted-foreground">Job not found.</p>;
  }

  let schedule = job.schedule.expr;
  try {
    schedule = cronstrue.toString(job.schedule.expr, { locale: "nl" });
  } catch {
    // fallback
  }

  const errorRate =
    runsData?.runs && runsData.runs.length > 0
      ? Math.round(
          (runsData.runs.filter((r) => r.status !== "ok").length /
            runsData.runs.length) *
            100
        )
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <StatusDot
          status={
            job.state.lastStatus === "ok"
              ? "ok"
              : job.state.lastStatus === "error"
                ? "error"
                : "unknown"
          }
        />
        <div>
          <h1 className="text-2xl font-bold">{job.name}</h1>
          <p className="text-muted-foreground text-sm">{schedule}</p>
        </div>
        <Badge
          variant={job.enabled ? "secondary" : "outline"}
          className="ml-auto"
        >
          {job.enabled ? "Enabled" : "Disabled"}
        </Badge>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Last Run</p>
            {job.state.lastRunAtMs ? (
              <RelativeTime timestamp={job.state.lastRunAtMs} />
            ) : (
              <p className="text-sm">-</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Next Run</p>
            {job.state.nextRunAtMs ? (
              <RelativeTime timestamp={job.state.nextRunAtMs} />
            ) : (
              <p className="text-sm">-</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Last Duration</p>
            <p className="text-sm">
              {job.state.lastDurationMs
                ? `${Math.round(job.state.lastDurationMs / 1000)}s`
                : "-"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Error Rate</p>
            <p className="text-sm">{errorRate}%</p>
          </CardContent>
        </Card>
      </div>

      {/* Config */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Configuration</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Schedule</span>
            <code className="font-mono text-xs">{job.schedule.expr}</code>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Timezone</span>
            <span>{job.schedule.tz || "UTC"}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Session Target</span>
            <span>{job.sessionTarget || "-"}</span>
          </div>
          {job.agentId && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Agent</span>
              <Badge variant="outline" className="text-xs">
                {job.agentId}
              </Badge>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-muted-foreground">Consecutive Errors</span>
            <span>{job.state.consecutiveErrors || 0}</span>
          </div>
        </CardContent>
      </Card>

      {/* Run History */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">
            Run History ({runsData?.total || 0} total)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {runsLoading ? (
            <CardSkeleton />
          ) : (
            <RunHistoryTable runs={runsData?.runs || []} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
