import path from "path";
import { CONFIG_PATH, OPENCLAW_ROOT, AGENTS_DIR } from "./constants";
import { readJSON, readText, listFiles } from "./fs-reader";
import type {
  AgentConfig,
  AgentDetail,
  AgentIdentity,
  AgentListEntry,
  SessionsFile,
  SessionEntry,
} from "./types";

interface OpenClawConfig {
  agents: {
    defaults: {
      model: { primary: string };
      models?: Record<string, { alias?: string }>;
      workspace: string;
    };
    list: AgentListEntry[];
  };
  bindings?: Array<{
    agentId: string;
    match: { channel: string; accountId: string };
  }>;
}

let configCache: OpenClawConfig | null = null;

async function getConfig(): Promise<OpenClawConfig> {
  if (!configCache) {
    configCache = await readJSON<OpenClawConfig>(CONFIG_PATH);
    if (!configCache) throw new Error("Failed to read openclaw.json");
  }
  return configCache;
}

// Clear cache (useful if config changes)
export function clearConfigCache() {
  configCache = null;
}

function parseIdentity(content: string): AgentIdentity {
  const identity: AgentIdentity = {};

  const nameMatch = content.match(/\*\*Name:\*\*\s*(.+)/);
  if (nameMatch) identity.displayName = nameMatch[1].trim();

  const emojiMatch = content.match(/\*\*Emoji:\*\*\s*(.+)/);
  if (emojiMatch) identity.emoji = emojiMatch[1].trim();

  const roleMatch = content.match(/\*\*Role:\*\*\s*(.+)/);
  if (roleMatch) identity.role = roleMatch[1].trim();

  // Try "Specialiteit" as fallback for role
  if (!identity.role) {
    const specMatch = content.match(/## Specialiteit\n+(.+)/);
    if (specMatch) identity.role = specMatch[1].trim();
  }

  const missionMatch = content.match(/## Mission\n+(.+)/);
  if (missionMatch) identity.mission = missionMatch[1].trim();

  return identity;
}

export async function getAgents(): Promise<AgentConfig[]> {
  const config = await getConfig();
  const defaults = config.agents.defaults;

  // Build reverse lookup: who controls whom
  const controlledByMap: Record<string, string[]> = {};
  for (const entry of config.agents.list) {
    const allowed = entry.subagents?.allowAgents;
    if (allowed) {
      for (const targetId of allowed) {
        if (!controlledByMap[targetId]) controlledByMap[targetId] = [];
        controlledByMap[targetId].push(entry.id);
      }
    }
  }

  const agents = await Promise.all(
    config.agents.list.map(async (entry) => {
      const workspace = entry.workspace || defaults.workspace;
      const agentDir =
        entry.agentDir || path.join(AGENTS_DIR, entry.id, "agent");
      const model = entry.model || defaults.model.primary;

      // Find channel binding
      const binding = config.bindings?.find((b) => b.agentId === entry.id);
      const channel = binding
        ? { type: binding.match.channel, accountId: binding.match.accountId }
        : undefined;

      // Subagent relations
      const canControl = entry.subagents?.allowAgents || undefined;
      const controlledBy = controlledByMap[entry.id] || undefined;

      // Parse identity
      const identityMd = await readText(path.join(workspace, "IDENTITY.md"));
      const identity = identityMd ? parseIdentity(identityMd) : undefined;

      return {
        id: entry.id,
        name: entry.name || entry.id,
        workspace,
        agentDir,
        model,
        channel,
        canControl,
        controlledBy,
        identity,
      };
    })
  );

  return agents;
}

export async function getAgent(agentId: string): Promise<AgentConfig | null> {
  const agents = await getAgents();
  return agents.find((a) => a.id === agentId) || null;
}

export async function getAgentDetail(
  agentId: string
): Promise<AgentDetail | null> {
  const agent = await getAgent(agentId);
  if (!agent) return null;

  const sessionsPath = path.join(AGENTS_DIR, agentId, "sessions", "sessions.json");
  const sessions = await readJSON<SessionsFile>(sessionsPath);

  // Strip skillsSnapshot from sessions (too large)
  let sessionCount = 0;
  let activeSessionId: string | undefined;

  if (sessions) {
    const entries = Object.entries(sessions);
    sessionCount = entries.length;

    // Find main session
    const mainKey = `agent:${agentId}:main`;
    if (sessions[mainKey]) {
      activeSessionId = sessions[mainKey].sessionId;
    }
  }

  // Read identity files
  const soul = await readText(path.join(agent.workspace, "SOUL.md"));
  const identity = await readText(path.join(agent.workspace, "IDENTITY.md"));
  const user = await readText(path.join(agent.workspace, "USER.md"));

  return {
    ...agent,
    sessionCount,
    activeSessionId,
    identityFiles: {
      soul: soul || undefined,
      identity: identity || undefined,
      user: user || undefined,
    },
  };
}

export async function getAgentSessions(
  agentId: string
): Promise<Record<string, Omit<SessionEntry, "skillsSnapshot">>> {
  const sessionsPath = path.join(AGENTS_DIR, agentId, "sessions", "sessions.json");
  const sessions = await readJSON<SessionsFile>(sessionsPath);
  if (!sessions) return {};

  // Strip skillsSnapshot
  const cleaned: Record<string, Omit<SessionEntry, "skillsSnapshot">> = {};
  for (const [key, entry] of Object.entries(sessions)) {
    const { skillsSnapshot, ...rest } = entry;
    cleaned[key] = rest;
  }
  return cleaned;
}

export async function getAgentMemoryDates(agentId: string): Promise<string[]> {
  const agent = await getAgent(agentId);
  if (!agent) return [];

  const memoryDir = path.join(agent.workspace, "memory");
  const files = await listFiles(memoryDir, ".md");
  return files
    .filter((f) => /^\d{4}-\d{2}-\d{2}\.md$/.test(f))
    .map((f) => f.replace(".md", ""))
    .sort()
    .reverse();
}

export async function getAgentMemoryForDate(
  agentId: string,
  date: string
): Promise<string | null> {
  const agent = await getAgent(agentId);
  if (!agent) return null;

  return readText(path.join(agent.workspace, "memory", `${date}.md`));
}

export async function getAgentCuratedMemory(
  agentId: string
): Promise<string | null> {
  const agent = await getAgent(agentId);
  if (!agent) return null;

  return readText(path.join(agent.workspace, "MEMORY.md"));
}

export async function getModelAlias(): Promise<string> {
  const config = await getConfig();
  const primary = config.agents.defaults.model.primary;
  const models = config.agents.defaults.models;
  if (models && models[primary]) {
    return models[primary].alias || primary;
  }
  return primary;
}
