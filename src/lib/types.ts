// --- Agent types ---

export interface AgentListEntry {
  id: string;
  name?: string;
  workspace?: string;
  agentDir?: string;
  model?: string;
  subagents?: { allowAgents?: string[]; [key: string]: unknown };
}

export interface AgentIdentity {
  displayName?: string;
  emoji?: string;
  role?: string;
  mission?: string;
}

export interface AgentConfig {
  id: string;
  name: string;
  workspace: string;
  agentDir: string;
  model: string;
  channel?: { type: string; accountId: string };
  canControl?: string[];
  controlledBy?: string[];
  identity?: AgentIdentity;
}

export interface AgentDetail extends AgentConfig {
  sessionCount: number;
  activeSessionId?: string;
  identityFiles: { soul?: string; identity?: string; user?: string };
}

// --- Cron types ---

export interface CronJobSchedule {
  kind: string;
  expr: string;
  tz?: string;
}

export interface CronJobState {
  nextRunAtMs?: number;
  lastRunAtMs?: number;
  lastStatus?: string;
  lastDurationMs?: number;
  consecutiveErrors?: number;
}

export interface CronJob {
  id: string;
  agentId?: string;
  name: string;
  enabled: boolean;
  createdAtMs: number;
  updatedAtMs: number;
  schedule: CronJobSchedule;
  sessionTarget?: string;
  wakeMode?: string;
  payload: {
    kind: string;
    message: string;
  };
  delivery?: {
    mode: string;
    channel: string;
    to: string;
  };
  state: CronJobState;
}

export interface CronJobsFile {
  version: number;
  jobs: CronJob[];
}

export interface CronRun {
  ts: number;
  jobId: string;
  action: string;
  status?: string;
  summary?: string;
  sessionId?: string;
  sessionKey?: string;
  runAtMs?: number;
  durationMs?: number;
  nextRunAtMs?: number;
  error?: string;
}

// --- Session types ---

export interface SessionEntry {
  sessionId: string;
  updatedAt: number;
  systemSent?: boolean;
  skillsSnapshot?: unknown;
}

export interface SessionsFile {
  [key: string]: SessionEntry;
}

// --- Config types ---

export interface SafeConfig {
  model: string;
  modelAlias: string;
  gatewayPort: number;
  gatewayMode: string;
  agents: { id: string; name: string }[];
  cronJobCount: number;
  memoryBackend: string;
}

// --- Skill types ---

export interface SkillInfo {
  name: string;
  description?: string;
  location: string;
  type: "bundled" | "workspace";
  agentId?: string;
}

// --- Memory types ---

export interface MemoryEntry {
  date: string;
  filename: string;
}

// --- File types ---

export interface FileEntry {
  name: string;
  path: string;
  type: "file" | "directory";
  size?: number;
  modified?: number;
  extension?: string;
}

// --- Gateway types ---

export interface GatewayStatus {
  online: boolean;
  port: number;
  uptime?: number;
  agents?: number;
}
