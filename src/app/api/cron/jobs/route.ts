import { NextResponse } from "next/server";
import { CRON_JOBS_PATH } from "@/lib/constants";
import { readJSON } from "@/lib/fs-reader";
import type { CronJobsFile } from "@/lib/types";

export async function GET() {
  try {
    const data = await readJSON<CronJobsFile>(CRON_JOBS_PATH);
    if (!data) {
      return NextResponse.json({ error: "No cron jobs found" }, { status: 404 });
    }

    // Strip payload messages (can be very long)
    const jobs = data.jobs.map((job) => ({
      ...job,
      payload: { kind: job.payload.kind, message: job.payload.message.slice(0, 200) + "..." },
    }));

    return NextResponse.json({ version: data.version, jobs });
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to load cron jobs" },
      { status: 500 }
    );
  }
}
