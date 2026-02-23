import { readJSONL } from "./fs-reader";
import type { CronRun } from "./types";

export async function getCronRuns(
  filePath: string,
  options?: { limit?: number; offset?: number; reverse?: boolean }
): Promise<{ runs: CronRun[]; total: number }> {
  const allRuns = await readJSONL<CronRun>(filePath);

  // Only include "finished" actions by default
  const finished = allRuns.filter((r) => r.action === "finished");

  const sorted = options?.reverse !== false
    ? finished.reverse()
    : finished;

  const total = sorted.length;
  const offset = options?.offset || 0;
  const limit = options?.limit || 20;
  const runs = sorted.slice(offset, offset + limit);

  return { runs, total };
}
