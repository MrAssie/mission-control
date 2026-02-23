import { NextResponse } from "next/server";
import path from "path";
import { CRON_RUNS_DIR } from "@/lib/constants";
import { getCronRuns } from "@/lib/jsonl-parser";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const { jobId } = await params;
  const { searchParams } = new URL(request.url);
  const limit = parseInt(searchParams.get("limit") || "20", 10);
  const offset = parseInt(searchParams.get("offset") || "0", 10);

  try {
    const filePath = path.join(CRON_RUNS_DIR, `${jobId}.jsonl`);
    const { runs, total } = await getCronRuns(filePath, {
      limit,
      offset,
      reverse: true,
    });

    return NextResponse.json({ runs, total, limit, offset });
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to load runs" },
      { status: 500 }
    );
  }
}
