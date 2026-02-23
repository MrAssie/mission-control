import { NextResponse } from "next/server";
import { CRON_JOBS_PATH } from "@/lib/constants";
import { readJSON } from "@/lib/fs-reader";
import { promises as fs } from "fs";
import type { CronJobsFile } from "@/lib/types";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const { jobId } = await params;

  try {
    const data = await readJSON<CronJobsFile>(CRON_JOBS_PATH);
    const job = data?.jobs.find((j) => j.id === jobId);
    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }
    return NextResponse.json(job);
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to load job" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const { jobId } = await params;

  try {
    const body = await request.json();
    const data = await readJSON<CronJobsFile>(CRON_JOBS_PATH);
    if (!data) {
      return NextResponse.json({ error: "No cron jobs found" }, { status: 404 });
    }

    const jobIndex = data.jobs.findIndex((j) => j.id === jobId);
    if (jobIndex === -1) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }

    // Only allow toggling enabled
    if (typeof body.enabled === "boolean") {
      data.jobs[jobIndex].enabled = body.enabled;
      data.jobs[jobIndex].updatedAtMs = Date.now();
      await fs.writeFile(CRON_JOBS_PATH, JSON.stringify(data, null, 2));
    }

    return NextResponse.json(data.jobs[jobIndex]);
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to update job" },
      { status: 500 }
    );
  }
}
