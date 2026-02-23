import { NextResponse } from "next/server";
import path from "path";
import { promises as fs } from "fs";
import { getAgents } from "@/lib/agents";
import { readText, listFiles } from "@/lib/fs-reader";
import type { SkillInfo } from "@/lib/types";

const BUNDLED_SKILLS_DIR = "/opt/homebrew/lib/node_modules/openclaw/skills";

async function getSkillDescription(skillDir: string): Promise<string | undefined> {
  const skillMd = await readText(path.join(skillDir, "SKILL.md"));
  if (!skillMd) return undefined;

  // Strip YAML frontmatter
  let content = skillMd;
  if (content.startsWith("---")) {
    const endIdx = content.indexOf("---", 3);
    if (endIdx !== -1) {
      content = content.slice(endIdx + 3);
    }
  }

  // Find first non-heading, non-empty line with meaningful length
  const lines = content.split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith("#") && trimmed.length > 10) {
      return trimmed.slice(0, 200);
    }
  }
  return undefined;
}

async function listSkillsInDir(
  dir: string,
  type: "bundled" | "workspace",
  agentId?: string
): Promise<SkillInfo[]> {
  try {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    const skills: SkillInfo[] = [];

    for (const entry of entries) {
      if (entry.isDirectory()) {
        const skillMdPath = path.join(dir, entry.name, "SKILL.md");
        try {
          await fs.access(skillMdPath);
          const description = await getSkillDescription(
            path.join(dir, entry.name)
          );
          skills.push({
            name: entry.name,
            description,
            location: path.join(dir, entry.name),
            type,
            agentId,
          });
        } catch {
          // No SKILL.md, skip
        }
      }
    }

    return skills;
  } catch {
    return [];
  }
}

export async function GET() {
  try {
    // Bundled skills
    const bundled = await listSkillsInDir(BUNDLED_SKILLS_DIR, "bundled");

    // Workspace skills per agent
    const agents = await getAgents();
    const workspaceSkills: SkillInfo[] = [];

    for (const agent of agents) {
      const skillsDir = path.join(agent.workspace, "skills");
      const agentSkills = await listSkillsInDir(skillsDir, "workspace", agent.id);
      workspaceSkills.push(...agentSkills);
    }

    return NextResponse.json({ bundled, workspace: workspaceSkills });
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to load skills" },
      { status: 500 }
    );
  }
}
