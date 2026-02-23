import { NextResponse } from "next/server";
import { CONFIG_PATH, CRON_JOBS_PATH } from "@/lib/constants";
import { readJSON } from "@/lib/fs-reader";
import { getAgents, getModelAlias } from "@/lib/agents";
import type { CronJobsFile, SafeConfig } from "@/lib/types";

export async function GET() {
  try {
    const config = await readJSON<{
      gateway: { port: number; mode: string };
      agents: { defaults: { model: { primary: string } } };
      memory: { backend: string };
    }>(CONFIG_PATH);

    const agents = await getAgents();
    const cronData = await readJSON<CronJobsFile>(CRON_JOBS_PATH);
    const modelAlias = await getModelAlias();

    const safe: SafeConfig = {
      model: config?.agents?.defaults?.model?.primary || "unknown",
      modelAlias,
      gatewayPort: config?.gateway?.port || 18789,
      gatewayMode: config?.gateway?.mode || "unknown",
      agents: agents.map((a) => ({ id: a.id, name: a.name })),
      cronJobCount: cronData?.jobs?.length || 0,
      memoryBackend: config?.memory?.backend || "unknown",
    };

    return NextResponse.json(safe);
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to load config" },
      { status: 500 }
    );
  }
}
