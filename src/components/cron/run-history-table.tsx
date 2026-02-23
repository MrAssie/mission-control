"use client";

import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { RelativeTime } from "@/components/shared/relative-time";
import type { CronRun } from "@/lib/types";

interface RunHistoryTableProps {
  runs: CronRun[];
}

export function RunHistoryTable({ runs }: RunHistoryTableProps) {
  if (runs.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-4">No runs recorded.</p>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Time</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Duration</TableHead>
          <TableHead className="max-w-md">Summary</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {runs.map((run, i) => (
          <TableRow key={`${run.ts}-${i}`}>
            <TableCell className="whitespace-nowrap">
              <RelativeTime timestamp={run.ts} />
            </TableCell>
            <TableCell>
              <Badge
                variant={run.status === "ok" ? "secondary" : "destructive"}
              >
                {run.status || "unknown"}
              </Badge>
            </TableCell>
            <TableCell>
              {run.durationMs
                ? `${Math.round(run.durationMs / 1000)}s`
                : "-"}
            </TableCell>
            <TableCell className="max-w-md truncate text-sm text-muted-foreground">
              {run.summary
                ? run.summary.replace(/\n/g, " ").slice(0, 150)
                : run.error || "-"}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
