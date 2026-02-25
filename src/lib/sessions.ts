import { promises as fs } from "fs";
import path from "path";
import { AGENTS_DIR } from "./constants";
import { readJSON } from "./fs-reader";
import type {
  SessionEntry,
  SessionsFile,
  SessionFileMeta,
  SessionEvent,
  SessionSearchMatch,
} from "./types";

// Build a uuid → index entry map from sessions.json
async function buildUuidIndex(
  agentId: string
): Promise<Map<string, { key: string; entry: Omit<SessionEntry, "skillsSnapshot"> }>> {
  const indexPath = path.join(AGENTS_DIR, agentId, "sessions", "sessions.json");
  const data = await readJSON<SessionsFile>(indexPath);
  const map = new Map<string, { key: string; entry: Omit<SessionEntry, "skillsSnapshot"> }>();
  if (!data) return map;

  for (const [key, entry] of Object.entries(data)) {
    const { skillsSnapshot: _s, ...rest } = entry;
    if (entry.sessionFile) {
      const uuid = path.basename(entry.sessionFile, ".jsonl");
      map.set(uuid, { key, entry: rest });
    }
    if (entry.sessionId) {
      map.set(entry.sessionId, { key, entry: rest });
    }
  }
  return map;
}

function stripCronPrefix(text: string): string {
  if (text.startsWith("[cron:")) {
    const idx = text.indexOf("] ");
    return idx >= 0 ? text.slice(idx + 2) : text;
  }
  return text;
}

function extractFirstUserPreview(events: SessionEvent[]): string | undefined {
  for (const event of events) {
    if (event.type === "message" && event.message?.role === "user") {
      for (const c of event.message.content ?? []) {
        if (c.type === "text" && c.text) {
          return stripCronPrefix(c.text).replace(/\n/g, " ").trim().slice(0, 100);
        }
      }
    }
  }
}

// Parse a JSONL file, returning all events
export async function parseSessionFile(filePath: string): Promise<SessionEvent[]> {
  let content: string;
  try {
    content = await fs.readFile(filePath, "utf-8");
  } catch {
    return [];
  }
  const events: SessionEvent[] = [];
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      events.push(JSON.parse(trimmed) as SessionEvent);
    } catch {
      // skip invalid lines
    }
  }
  return events;
}

// Get metadata for all active (non-deleted) JSONL files
export async function getSessionFiles(agentId: string): Promise<SessionFileMeta[]> {
  const sessionsDir = path.join(AGENTS_DIR, agentId, "sessions");

  let entries: string[];
  try {
    entries = await fs.readdir(sessionsDir);
  } catch {
    return [];
  }

  const jsonlFiles = entries.filter(
    (e) => e.endsWith(".jsonl") && !e.includes(".deleted.") && !e.includes(".reset.")
  );

  const uuidIndex = await buildUuidIndex(agentId);
  const activeSessionId = uuidIndex.get("main")?.entry.sessionId;

  const metas = await Promise.all(
    jsonlFiles.map(async (filename): Promise<SessionFileMeta> => {
      const uuid = filename.replace(".jsonl", "");
      const filepath = path.join(sessionsDir, filename);
      const stat = await fs.stat(filepath).catch(() => ({ size: 0 }));
      const indexInfo = uuidIndex.get(uuid);

      const events = await parseSessionFile(filepath);

      const firstTs = events.find((e) => e.timestamp)?.timestamp;
      const lastEvent = [...events].reverse().find((e) => e.timestamp);
      const lastTs = lastEvent?.timestamp;

      let messageCount = 0;
      for (const e of events) {
        const role = e.message?.role;
        if (e.type === "message" && (role === "user" || role === "assistant")) {
          messageCount++;
        }
      }

      const preview = extractFirstUserPreview(events);

      // Find model from model_change event
      const modelEvent = events.find((e) => e.type === "model_change");
      const model = modelEvent?.modelId ?? indexInfo?.entry.model;

      return {
        uuid,
        label: indexInfo?.entry.label,
        sessionKey: indexInfo?.key,
        firstTs,
        lastTs,
        size: "size" in stat ? stat.size : 0,
        messageCount,
        preview,
        tokensIn: indexInfo?.entry.inputTokens,
        tokensOut: indexInfo?.entry.outputTokens,
        tokensTotal: indexInfo?.entry.totalTokens,
        model,
        isIndexed: !!indexInfo,
        isActive: uuid === activeSessionId,
      };
    })
  );

  return metas.sort((a, b) => (b.lastTs ?? "").localeCompare(a.lastTs ?? ""));
}

// Get full events for a single session by UUID (or UUID prefix)
export async function getSessionEvents(
  agentId: string,
  uuidOrPrefix: string
): Promise<{ uuid: string; events: SessionEvent[] } | null> {
  const sessionsDir = path.join(AGENTS_DIR, agentId, "sessions");

  let entries: string[];
  try {
    entries = await fs.readdir(sessionsDir);
  } catch {
    return null;
  }

  const match = entries.find(
    (e) =>
      e.endsWith(".jsonl") &&
      !e.includes(".deleted.") &&
      !e.includes(".reset.") &&
      path.basename(e, ".jsonl").startsWith(uuidOrPrefix)
  );

  if (!match) return null;

  const uuid = match.replace(".jsonl", "");
  const events = await parseSessionFile(path.join(sessionsDir, match));
  return { uuid, events };
}

// Search across all session JSONL files
export async function searchSessions(
  agentId: string,
  query: string
): Promise<SessionSearchMatch[]> {
  const files = await getSessionFiles(agentId);
  const sessionsDir = path.join(AGENTS_DIR, agentId, "sessions");
  const qLower = query.toLowerCase();
  const results: SessionSearchMatch[] = [];

  for (const meta of files) {
    const events = await parseSessionFile(
      path.join(sessionsDir, `${meta.uuid}.jsonl`)
    );

    let matchCount = 0;
    let firstMatch: { role: string; timestamp?: string; excerpt: string } | null = null;

    for (const event of events) {
      if (event.type !== "message") continue;
      const role = event.message?.role;
      if (role !== "user" && role !== "assistant") continue;

      for (const c of event.message?.content ?? []) {
        if (c.type !== "text" || !c.text) continue;
        const lower = c.text.toLowerCase();
        if (!lower.includes(qLower)) continue;

        matchCount++;
        if (!firstMatch) {
          // Find matching line for context
          const lines = c.text.split("\n");
          const matchLine = lines.find((l) => l.toLowerCase().includes(qLower)) ?? "";
          firstMatch = {
            role: role as string,
            timestamp: event.timestamp,
            excerpt: matchLine.trim().slice(0, 120),
          };
        }
      }
    }

    if (firstMatch) {
      results.push({
        uuid: meta.uuid,
        label: meta.label,
        firstTs: meta.firstTs,
        role: firstMatch.role,
        timestamp: firstMatch.timestamp,
        excerpt: firstMatch.excerpt,
        matchCount,
      });
    }
  }

  return results;
}
