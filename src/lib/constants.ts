import path from "path";

export const OPENCLAW_ROOT = process.env.OPENCLAW_ROOT || "/Users/mrassie1/.openclaw";
export const GATEWAY_URL = process.env.GATEWAY_URL || "ws://localhost:18789";
export const GATEWAY_TOKEN = process.env.GATEWAY_TOKEN || "";

export const CONFIG_PATH = path.join(OPENCLAW_ROOT, "openclaw.json");
export const CRON_JOBS_PATH = path.join(OPENCLAW_ROOT, "cron", "jobs.json");
export const CRON_RUNS_DIR = path.join(OPENCLAW_ROOT, "cron", "runs");
export const AGENTS_DIR = path.join(OPENCLAW_ROOT, "agents");
export const LOGS_DIR = path.join(OPENCLAW_ROOT, "logs");
export const GATEWAY_LOG_PATH = path.join(LOGS_DIR, "gateway.log");

export const WORKSPACE_FILES_DIR_NAME = "files";

export function workspaceFilesDir(workspacePath: string) {
  return path.join(workspacePath, WORKSPACE_FILES_DIR_NAME);
}

export function agentSessionsDir(agentId: string) {
  return path.join(AGENTS_DIR, agentId, "sessions");
}

export function agentSessionsJsonPath(agentId: string) {
  return path.join(agentSessionsDir(agentId), "sessions.json");
}
