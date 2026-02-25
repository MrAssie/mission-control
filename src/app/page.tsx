"use client";

import Link from "next/link";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { useConvexReady } from "./providers";
import { usePolling } from "@/hooks/use-polling";
import { StatusDot } from "@/components/shared/status-dot";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { CronJob } from "@/lib/types";

// --- Helpers ---

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 6) return "Goedenacht";
  if (hour < 12) return "Goedemorgen";
  if (hour < 18) return "Goedemiddag";
  return "Goedenavond";
}

function formatDate(): string {
  return new Date().toLocaleDateString("nl-NL", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

type TaskStatus = "open" | "in_progress" | "done" | "cancelled";

const PRIORITY_DOT: Record<string, string> = {
  high: "bg-red-500",
  medium: "bg-amber-500",
  low: "bg-blue-500",
};

const STATUS_LABELS: Record<TaskStatus, string> = {
  open: "Open",
  in_progress: "Bezig",
  done: "Klaar",
  cancelled: "Geannuleerd",
};

// --- Types ---

interface GatewayStatus {
  online: boolean;
  port: number;
}

interface ConfigData {
  modelAlias: string;
  agents: { id: string; name: string }[];
  cronJobCount: number;
}

interface CronJobsData {
  jobs: CronJob[];
}

// --- Page ---

export default function DashboardPage() {
  const convexReady = useConvexReady();

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Greeting */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-blue-400 via-violet-400 to-purple-400 bg-clip-text text-transparent">
          {getGreeting()}, Marten
        </h1>
        <p className="text-muted-foreground text-sm mt-0.5 capitalize">
          {formatDate()}
        </p>
      </div>

      {convexReady ? <ConvexDashboard /> : <FallbackDashboard />}
    </div>
  );
}

function ConvexDashboard() {
  const taskStats = useQuery(api.tasks.stats);
  const activeTasks = useQuery(api.tasks.list, {});
  const newsStats = useQuery(api.newsfeed.stats);
  const contentStats = useQuery(api.content.stats);
  const latestDigests = useQuery(api.newsfeed.listDigests, { limit: 1 });
  const unreadNews = useQuery(api.newsfeed.listNewsItems, { unreadOnly: true });
  const updateTask = useMutation(api.tasks.update);

  const topTasks = activeTasks
    ?.filter((t) => t.status === "open" || t.status === "in_progress")
    .slice(0, 6);

  const highRelevanceNews = unreadNews
    ?.filter((n) => n.relevance === "high")
    .slice(0, 5);

  const latestDigest = latestDigests?.[0];

  const nextStatus: Record<TaskStatus, TaskStatus> = {
    open: "in_progress",
    in_progress: "done",
    done: "open",
    cancelled: "open",
  };

  return (
    <>
      {/* Quick stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <QuickStat
          label="Openstaand"
          value={taskStats ? taskStats.open + taskStats.inProgress : null}
          href="/tasks"
          color="text-blue-400"
        />
        <QuickStat
          label="Urgent"
          value={taskStats?.highPriority ?? null}
          href="/tasks"
          color="text-red-400"
        />
        <QuickStat
          label="Ongelezen nieuws"
          value={newsStats?.unread ?? null}
          href="/newsfeed"
          color="text-violet-400"
        />
        <QuickStat
          label="Content in review"
          value={contentStats?.review ?? null}
          href="/content"
          color="text-amber-400"
        />
      </div>

      {/* Two column: tasks + news */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Active tasks */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Actieve taken
            </h2>
            <Link
              href="/tasks"
              className="text-xs text-violet-400 hover:text-violet-300 transition-colors"
            >
              Alles bekijken
            </Link>
          </div>
          <Card>
            <CardContent className="p-0">
              {topTasks === undefined ? (
                <div className="p-4 space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-10 rounded bg-accent/30 animate-pulse" />
                  ))}
                </div>
              ) : topTasks.length === 0 ? (
                <div className="p-6 text-center">
                  <p className="text-sm text-muted-foreground">Geen openstaande taken</p>
                </div>
              ) : (
                <div className="divide-y divide-border/50">
                  {topTasks.map((task) => (
                    <div
                      key={task._id}
                      className="flex items-center gap-3 px-4 py-2.5 group"
                    >
                      <button
                        onClick={() =>
                          updateTask({
                            id: task._id,
                            status: nextStatus[task.status],
                          })
                        }
                        className={`flex-shrink-0 h-4.5 w-4.5 rounded-full border-2 transition-all ${
                          task.status === "in_progress"
                            ? "border-amber-500 bg-amber-500/30"
                            : "border-muted-foreground/40 hover:border-violet-400"
                        }`}
                        title={`${STATUS_LABELS[task.status]} → ${STATUS_LABELS[nextStatus[task.status]]}`}
                      />
                      <div
                        className={`flex-shrink-0 h-1.5 w-1.5 rounded-full ${PRIORITY_DOT[task.priority]}`}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm truncate">{task.name}</p>
                      </div>
                      {task.dueDate && (
                        <span className="text-[10px] text-muted-foreground font-mono flex-shrink-0">
                          {task.dueDate}
                        </span>
                      )}
                      <Badge
                        className={`text-[10px] flex-shrink-0 ${
                          task.status === "in_progress"
                            ? "bg-amber-500/20 border-amber-500/40 text-amber-400"
                            : "bg-blue-500/20 border-blue-500/40 text-blue-400"
                        } border`}
                      >
                        {STATUS_LABELS[task.status]}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </section>

        {/* News highlights */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Nieuws highlights
            </h2>
            <Link
              href="/newsfeed"
              className="text-xs text-violet-400 hover:text-violet-300 transition-colors"
            >
              Alle artikelen
            </Link>
          </div>
          <Card>
            <CardContent className="p-0">
              {/* Latest digest summary */}
              {latestDigest && (
                <div className="px-4 py-3 border-b border-border/50 bg-violet-500/5">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant="outline" className="text-[10px] text-violet-400 border-violet-500/40">
                      Digest {latestDigest.date}
                    </Badge>
                    {latestDigest.itemCount != null && (
                      <span className="text-[10px] text-muted-foreground">
                        {latestDigest.itemCount} artikelen
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground line-clamp-2">
                    {latestDigest.summary}
                  </p>
                </div>
              )}

              {/* High relevance unread items */}
              {highRelevanceNews === undefined ? (
                <div className="p-4 space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-10 rounded bg-accent/30 animate-pulse" />
                  ))}
                </div>
              ) : highRelevanceNews.length === 0 ? (
                <div className="p-6 text-center">
                  <p className="text-sm text-muted-foreground">Geen ongelezen highlights</p>
                </div>
              ) : (
                <div className="divide-y divide-border/50">
                  {highRelevanceNews.map((item) => (
                    <a
                      key={item._id}
                      href={item.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-start gap-3 px-4 py-2.5 hover:bg-accent/30 transition-colors"
                    >
                      <div className="flex-shrink-0 mt-1.5 h-1.5 w-1.5 rounded-full bg-red-500" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium line-clamp-1">{item.title}</p>
                        <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                          {item.summary}
                        </p>
                      </div>
                      <Badge variant="outline" className="text-[10px] flex-shrink-0 mt-0.5">
                        {item.sourceName}
                      </Badge>
                    </a>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </section>
      </div>

      {/* Content pipeline */}
      {contentStats && (contentStats.draft > 0 || contentStats.review > 0 || contentStats.scheduled > 0) && (
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Content pipeline
            </h2>
            <Link
              href="/content"
              className="text-xs text-violet-400 hover:text-violet-300 transition-colors"
            >
              Bekijken
            </Link>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <ContentPipelineCard label="Drafts" count={contentStats.draft} color="text-blue-400" />
            <ContentPipelineCard label="Review" count={contentStats.review} color="text-amber-400" />
            <ContentPipelineCard label="Gepland" count={contentStats.scheduled} color="text-emerald-400" />
          </div>
        </section>
      )}

      {/* System status - compact */}
      <SystemStatus />
    </>
  );
}

function FallbackDashboard() {
  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="rounded-lg border border-border/30 bg-card px-4 py-3">
            <div className="h-3 w-12 rounded bg-accent/30 animate-pulse" />
            <div className="h-7 w-8 rounded bg-accent/30 animate-pulse mt-2" />
          </div>
        ))}
      </div>
      <Card className="border-amber-500/30">
        <CardContent className="py-8 text-center space-y-3">
          <p className="text-lg font-semibold text-amber-400">Convex niet verbonden</p>
          <p className="text-sm text-muted-foreground max-w-md mx-auto">
            Run <code className="bg-accent px-2 py-0.5 rounded text-xs font-mono">npx convex dev</code> om
            taken, nieuws en content te laden.
          </p>
        </CardContent>
      </Card>
      <SystemStatus />
    </>
  );
}

// --- Sub-components ---

function QuickStat({
  label,
  value,
  href,
  color,
}: {
  label: string;
  value: number | null;
  href: string;
  color: string;
}) {
  return (
    <Link href={href} className="group">
      <div className="rounded-lg border border-border/30 bg-card px-3 py-2.5 sm:px-4 sm:py-3 transition-all group-hover:border-violet-500/30">
        <p className="text-[10px] sm:text-xs text-muted-foreground">{label}</p>
        {value !== null ? (
          <p className={`text-xl sm:text-2xl font-bold ${color}`}>{value}</p>
        ) : (
          <div className="h-7 w-8 rounded bg-accent/30 animate-pulse mt-1" />
        )}
      </div>
    </Link>
  );
}

function ContentPipelineCard({
  label,
  count,
  color,
}: {
  label: string;
  count: number;
  color: string;
}) {
  return (
    <div className="rounded-lg border border-border/30 bg-card px-3 py-2.5 sm:px-4 sm:py-3 text-center">
      <p className={`text-lg sm:text-xl font-bold ${color}`}>{count}</p>
      <p className="text-[10px] sm:text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

function SystemStatus() {
  const { data: gateway } = usePolling<GatewayStatus>("/api/gateway/status", 30000);
  const { data: config } = usePolling<ConfigData>("/api/config", 60000);
  const { data: cronData } = usePolling<CronJobsData>("/api/cron/jobs", 60000);

  const recentRuns = cronData?.jobs
    ?.filter((j) => j.state.lastRunAtMs)
    .sort((a, b) => (b.state.lastRunAtMs || 0) - (a.state.lastRunAtMs || 0))
    .slice(0, 3);

  const hasErrors = cronData?.jobs?.some(
    (j) => j.state.lastStatus && j.state.lastStatus !== "ok"
  );

  return (
    <section>
      <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">
        Systeem
      </h2>
      <Card>
        <CardContent className="py-3 px-4">
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <div className="flex items-center gap-2">
              <StatusDot
                status={gateway?.online ? "ok" : "offline"}
                pulse={gateway?.online}
              />
              <span>Gateway</span>
            </div>
            {config && (
              <>
                <div className="flex items-center gap-1.5 text-muted-foreground">
                  <span>Model:</span>
                  <Badge variant="secondary" className="font-mono text-[10px]">
                    {config.modelAlias}
                  </Badge>
                </div>
                <div className="text-muted-foreground">
                  {config.agents.length} agents
                </div>
                <div className="text-muted-foreground">
                  {config.cronJobCount} cron jobs
                </div>
              </>
            )}
            {hasErrors && (
              <Link href="/cron" className="flex items-center gap-1.5 text-red-400 hover:text-red-300">
                <StatusDot status="error" />
                <span>Cron errors</span>
              </Link>
            )}
          </div>

          {/* Last 3 cron runs */}
          {recentRuns && recentRuns.length > 0 && (
            <div className="mt-3 pt-3 border-t border-border/30 flex flex-wrap gap-x-4 gap-y-1">
              {recentRuns.map((job) => (
                <div key={job.id} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <StatusDot
                    status={job.state.lastStatus === "ok" ? "ok" : "error"}
                  />
                  <span className="truncate max-w-[120px]">{job.name}</span>
                  <span className="text-[10px]">
                    {job.state.lastRunAtMs
                      ? timeAgo(job.state.lastRunAtMs)
                      : ""}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}

function timeAgo(ms: number): string {
  const diff = Date.now() - ms;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "zojuist";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}u`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
}
