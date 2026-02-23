"use client";

import { usePolling } from "@/hooks/use-polling";
import { JobCard } from "@/components/cron/job-card";
import { CardSkeleton } from "@/components/shared/loading-skeleton";
import type { CronJob } from "@/lib/types";

interface CronJobsData {
  jobs: CronJob[];
}

export default function CronPage() {
  const { data, isLoading, mutate } = usePolling<CronJobsData>(
    "/api/cron/jobs",
    15000
  );

  const handleToggle = async (jobId: string, enabled: boolean) => {
    await fetch(`/api/cron/jobs/${jobId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled }),
    });
    mutate();
  };

  const handleTrigger = async (jobId: string) => {
    await fetch(`/api/cron/jobs/${jobId}/trigger`, { method: "POST" });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Cron Jobs</h1>
        <p className="text-muted-foreground text-sm">
          Scheduled tasks and their status
        </p>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data?.jobs?.map((job) => (
            <JobCard
              key={job.id}
              job={job}
              onToggle={handleToggle}
              onTrigger={handleTrigger}
            />
          ))}
        </div>
      )}
    </div>
  );
}
