"use client";

import { useState } from "react";
import Link from "next/link";
import cronstrue from "cronstrue";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { StatusDot } from "@/components/shared/status-dot";
import { RelativeTime } from "@/components/shared/relative-time";
import type { CronJob } from "@/lib/types";

interface JobCardProps {
  job: CronJob;
  onToggle?: (jobId: string, enabled: boolean) => void;
  onTrigger?: (jobId: string) => void;
}

export function JobCard({ job, onToggle, onTrigger }: JobCardProps) {
  const [triggering, setTriggering] = useState(false);

  let schedule = job.schedule.expr;
  try {
    schedule = cronstrue.toString(job.schedule.expr, { locale: "nl" });
  } catch {
    // fallback to raw expr
  }

  const statusMap: Record<string, "ok" | "error" | "warning"> = {
    ok: "ok",
    error: "error",
    warning: "warning",
  };

  const handleTrigger = async () => {
    setTriggering(true);
    onTrigger?.(job.id);
    setTimeout(() => setTriggering(false), 3000);
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <div className="flex items-center gap-3">
          <StatusDot
            status={statusMap[job.state.lastStatus || "unknown"] || "unknown"}
          />
          <div>
            <Link href={`/cron/${job.id}`}>
              <CardTitle className="text-base hover:underline cursor-pointer">
                {job.name}
              </CardTitle>
            </Link>
            <p className="text-xs text-muted-foreground">{schedule}</p>
          </div>
        </div>
        <Switch
          checked={job.enabled}
          onCheckedChange={(checked) => onToggle?.(job.id, checked)}
        />
      </CardHeader>
      <CardContent className="space-y-2">
        {job.agentId && (
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Agent</span>
            <Badge variant="outline" className="text-xs">
              {job.agentId}
            </Badge>
          </div>
        )}
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Last run</span>
          {job.state.lastRunAtMs ? (
            <RelativeTime timestamp={job.state.lastRunAtMs} />
          ) : (
            <span className="text-muted-foreground">-</span>
          )}
        </div>
        {job.state.lastDurationMs !== undefined && (
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Duration</span>
            <span className="text-muted-foreground">
              {Math.round(job.state.lastDurationMs / 1000)}s
            </span>
          </div>
        )}
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Next run</span>
          {job.state.nextRunAtMs ? (
            <RelativeTime timestamp={job.state.nextRunAtMs} />
          ) : (
            <span className="text-muted-foreground">-</span>
          )}
        </div>
        {job.state.consecutiveErrors ? (
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Errors</span>
            <Badge variant="destructive" className="text-xs">
              {job.state.consecutiveErrors}
            </Badge>
          </div>
        ) : null}
        <Button
          variant="outline"
          size="sm"
          className="w-full mt-2"
          disabled={triggering || !job.enabled}
          onClick={handleTrigger}
        >
          {triggering ? "Triggering..." : "Run Now"}
        </Button>
      </CardContent>
    </Card>
  );
}
