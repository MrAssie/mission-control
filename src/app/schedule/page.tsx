"use client";

import { useMemo, useState, useEffect } from "react";
import Link from "next/link";
import { usePolling } from "@/hooks/use-polling";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatusDot } from "@/components/shared/status-dot";
import { RelativeTime } from "@/components/shared/relative-time";
import { CardSkeleton } from "@/components/shared/loading-skeleton";
import type { CronJob } from "@/lib/types";

interface CronJobsData {
  jobs: CronJob[];
}

// Colors per job (consistent assignment)
const JOB_COLORS = [
  { bg: "bg-blue-500/20", border: "border-blue-500/50", text: "text-blue-400", glow: "rgba(59,130,246,0.3)", solid: "#3b82f6" },
  { bg: "bg-violet-500/20", border: "border-violet-500/50", text: "text-violet-400", glow: "rgba(139,92,246,0.3)", solid: "#8b5cf6" },
  { bg: "bg-emerald-500/20", border: "border-emerald-500/50", text: "text-emerald-400", glow: "rgba(16,185,129,0.3)", solid: "#10b981" },
  { bg: "bg-amber-500/20", border: "border-amber-500/50", text: "text-amber-400", glow: "rgba(245,158,11,0.3)", solid: "#f59e0b" },
  { bg: "bg-rose-500/20", border: "border-rose-500/50", text: "text-rose-400", glow: "rgba(244,63,94,0.3)", solid: "#f43f5e" },
  { bg: "bg-cyan-500/20", border: "border-cyan-500/50", text: "text-cyan-400", glow: "rgba(6,182,212,0.3)", solid: "#06b6d4" },
];

const DAYS = ["Ma", "Di", "Wo", "Do", "Vr", "Za", "Zo"];
const DAYS_FULL = ["Maandag", "Dinsdag", "Woensdag", "Donderdag", "Vrijdag", "Zaterdag", "Zondag"];
const HOURS = Array.from({ length: 24 }, (_, i) => i);

interface ParsedSchedule {
  hours: number[];
  days: number[]; // 0=Ma ... 6=Zo (ISO)
}

function parseCronExpr(expr: string): ParsedSchedule {
  const parts = expr.split(" ");
  if (parts.length < 5) return { hours: [], days: [] };

  const [minute, hour, , , dayOfWeek] = parts;

  // Parse hours
  const hours: number[] = [];
  if (hour === "*") {
    for (let i = 0; i < 24; i++) hours.push(i);
  } else {
    for (const segment of hour.split(",")) {
      if (segment.includes("-")) {
        const [start, end] = segment.split("-").map(Number);
        for (let i = start; i <= end; i++) hours.push(i);
      } else if (segment.includes("/")) {
        const [range, step] = segment.split("/");
        const s = Number(step);
        const [rStart, rEnd] = range === "*" ? [0, 23] : range.split("-").map(Number);
        for (let i = rStart; i <= (rEnd ?? 23); i += s) hours.push(i);
      } else {
        hours.push(Number(segment));
      }
    }
  }

  // Parse days (cron: 0=Sun,1=Mon...6=Sat -> convert to 0=Mon...6=Sun)
  const days: number[] = [];
  if (dayOfWeek === "*") {
    for (let i = 0; i < 7; i++) days.push(i);
  } else {
    for (const segment of dayOfWeek.split(",")) {
      if (segment.includes("-")) {
        const [start, end] = segment.split("-").map(Number);
        for (let i = start; i <= end; i++) {
          days.push(i === 0 ? 6 : i - 1); // Sun(0)->6, Mon(1)->0, etc.
        }
      } else {
        const d = Number(segment);
        days.push(d === 0 ? 6 : d - 1);
      }
    }
  }

  return { hours: hours.sort((a, b) => a - b), days: days.sort((a, b) => a - b) };
}

function getMinute(expr: string): number {
  const parts = expr.split(" ");
  return Number(parts[0]) || 0;
}

export default function SchedulePage() {
  const { data, isLoading } = usePolling<CronJobsData>("/api/cron/jobs", 15000);
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  const currentHour = now.getHours();
  const currentMinute = now.getMinutes();
  // JS: 0=Sun -> convert to 0=Mon
  const jsDay = now.getDay();
  const currentDay = jsDay === 0 ? 6 : jsDay - 1;

  const jobsWithSchedule = useMemo(() => {
    if (!data?.jobs) return [];
    return data.jobs.map((job, i) => ({
      job,
      schedule: parseCronExpr(job.schedule.expr),
      minute: getMinute(job.schedule.expr),
      color: JOB_COLORS[i % JOB_COLORS.length],
    }));
  }, [data]);

  // Next runs sorted
  const upcomingRuns = useMemo(() => {
    return jobsWithSchedule
      .filter((j) => j.job.enabled && j.job.state.nextRunAtMs)
      .sort((a, b) => (a.job.state.nextRunAtMs || 0) - (b.job.state.nextRunAtMs || 0));
  }, [jobsWithSchedule]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }

  // Timeline range: 5-24
  const timelineStart = 5;
  const timelineEnd = 24;
  const timelineHours = HOURS.filter((h) => h >= timelineStart && h < timelineEnd);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-400 via-violet-400 to-purple-400 bg-clip-text text-transparent">
          Planbord
        </h1>
        <p className="text-muted-foreground text-sm">
          Visueel overzicht van alle geplande taken
        </p>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-3">
        {jobsWithSchedule.map(({ job, color }) => (
          <Link key={job.id} href={`/cron/${job.id}`}>
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full border ${color.border} ${color.bg} cursor-pointer transition-all hover:scale-105`}>
              <StatusDot status={job.state.lastStatus === "ok" ? "ok" : job.state.lastStatus === "error" ? "error" : "unknown"} />
              <span className={`text-sm font-medium ${color.text}`}>{job.name}</span>
              {!job.enabled && (
                <Badge variant="outline" className="text-xs opacity-50">uit</Badge>
              )}
            </div>
          </Link>
        ))}
      </div>

      {/* Day Timeline */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium uppercase tracking-wider text-muted-foreground">
            Vandaag — {DAYS_FULL[currentDay]}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="relative">
            {/* Hour grid */}
            <div className="flex">
              {/* Labels column */}
              <div className="w-24 flex-shrink-0" />
              {/* Timeline */}
              <div className="flex-1 relative">
                {/* Hour markers */}
                <div className="flex border-b border-border/30">
                  {timelineHours.map((h) => (
                    <div
                      key={h}
                      className="flex-1 text-center text-xs text-muted-foreground pb-2 border-l border-border/20"
                    >
                      {String(h).padStart(2, "0")}:00
                    </div>
                  ))}
                </div>

                {/* Now indicator */}
                {currentHour >= timelineStart && currentHour < timelineEnd && (
                  <div
                    className="absolute top-0 bottom-0 w-px z-20"
                    style={{
                      left: `${((currentHour - timelineStart + currentMinute / 60) / (timelineEnd - timelineStart)) * 100}%`,
                      background: "linear-gradient(180deg, rgba(139,92,246,0.8) 0%, rgba(139,92,246,0.2) 100%)",
                      boxShadow: "0 0 8px rgba(139,92,246,0.5)",
                    }}
                  >
                    <div className="absolute -top-1 -left-1.5 w-3 h-3 rounded-full bg-violet-500" style={{ boxShadow: "0 0 10px rgba(139,92,246,0.7)" }} />
                  </div>
                )}

                {/* Job rows */}
                {jobsWithSchedule.map(({ job, schedule, minute, color }) => {
                  const todayHours = schedule.hours.filter(
                    (h) => h >= timelineStart && h < timelineEnd && schedule.days.includes(currentDay)
                  );

                  return (
                    <div key={job.id} className="flex items-center h-12 relative">
                      {/* Grid lines */}
                      {timelineHours.map((h) => (
                        <div key={h} className="flex-1 border-l border-border/10 h-full" />
                      ))}

                      {/* Job blocks */}
                      {todayHours.map((h) => {
                        const left = ((h - timelineStart + minute / 60) / (timelineEnd - timelineStart)) * 100;
                        const isPast = h < currentHour || (h === currentHour && minute <= currentMinute);
                        return (
                          <div
                            key={h}
                            className="absolute top-1.5 bottom-1.5 rounded-md border"
                            style={{
                              left: `${left}%`,
                              width: `${(1 / (timelineEnd - timelineStart)) * 70}%`,
                              minWidth: "8px",
                              backgroundColor: isPast ? `${color.solid}15` : `${color.solid}30`,
                              borderColor: isPast ? `${color.solid}30` : `${color.solid}60`,
                              boxShadow: isPast ? "none" : `0 0 8px ${color.glow}`,
                              opacity: job.enabled ? 1 : 0.3,
                            }}
                          />
                        );
                      })}

                      {/* No runs today indicator */}
                      {todayHours.length === 0 && (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <span className="text-xs text-muted-foreground/40">niet gepland</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Row labels (positioned absolutely on the left) */}
            <div className="absolute left-0 top-0 w-24">
              {/* Spacer for hour header */}
              <div className="h-[26px]" />
              {jobsWithSchedule.map(({ job, color }) => (
                <div key={job.id} className="h-12 flex items-center">
                  <span className={`text-xs font-medium truncate ${color.text}`}>
                    {job.name}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Week Grid */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium uppercase tracking-wider text-muted-foreground">
            Weekoverzicht
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className="text-left text-xs text-muted-foreground pb-3 w-28" />
                  {DAYS.map((day, i) => (
                    <th
                      key={day}
                      className={`text-center text-xs pb-3 px-1 ${
                        i === currentDay
                          ? "text-violet-400 font-semibold"
                          : "text-muted-foreground font-medium"
                      }`}
                    >
                      <div className={`${i === currentDay ? "bg-violet-500/20 rounded-md px-2 py-1" : ""}`}>
                        {day}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {jobsWithSchedule.map(({ job, schedule, minute, color }) => (
                  <tr key={job.id}>
                    <td className={`text-xs font-medium py-2 ${color.text}`}>
                      {job.name}
                    </td>
                    {DAYS.map((_, dayIdx) => {
                      const active = schedule.days.includes(dayIdx);
                      const hoursToday = active ? schedule.hours : [];
                      const isToday = dayIdx === currentDay;

                      return (
                        <td key={dayIdx} className="text-center py-2 px-1">
                          {active ? (
                            <div
                              className={`inline-flex flex-col items-center gap-0.5 rounded-lg px-2 py-1.5 border ${color.border} ${color.bg} ${
                                isToday ? "ring-1 ring-violet-500/30" : ""
                              }`}
                              style={{
                                boxShadow: isToday ? `0 0 12px ${color.glow}` : undefined,
                                opacity: job.enabled ? 1 : 0.3,
                              }}
                            >
                              <span className={`text-xs font-mono font-medium ${color.text}`}>
                                {hoursToday.length === 1
                                  ? `${String(hoursToday[0]).padStart(2, "0")}:${String(minute).padStart(2, "0")}`
                                  : `${hoursToday.length}x`}
                              </span>
                              {hoursToday.length > 1 && (
                                <span className="text-[10px] text-muted-foreground">
                                  {String(hoursToday[0]).padStart(2, "0")}-{String(hoursToday[hoursToday.length - 1]).padStart(2, "0")}h
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-muted-foreground/20">-</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Upcoming runs */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium uppercase tracking-wider text-muted-foreground">
            Volgende runs
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y divide-border/30">
            {upcomingRuns.map(({ job, color }) => (
              <Link key={job.id} href={`/cron/${job.id}`}>
                <div className="flex items-center gap-3 px-6 py-3 transition-colors hover:bg-accent/30 cursor-pointer">
                  <div
                    className="w-1 h-8 rounded-full"
                    style={{ backgroundColor: color.solid, boxShadow: `0 0 6px ${color.glow}` }}
                  />
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-medium ${color.text}`}>{job.name}</p>
                    <p className="text-xs text-muted-foreground">
                      Laatste: {job.state.lastStatus === "ok" ? "OK" : job.state.lastStatus || "-"}
                      {job.state.lastDurationMs ? ` (${Math.round(job.state.lastDurationMs / 1000)}s)` : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <RelativeTime timestamp={job.state.nextRunAtMs || 0} />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
