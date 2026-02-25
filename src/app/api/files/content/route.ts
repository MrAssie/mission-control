import { NextResponse } from "next/server";
import { promises as fs } from "fs";
import { getAgent } from "@/lib/agents";
import { getAbsoluteFilePath, getFileInfo } from "@/lib/files";

const TEXT_EXTENSIONS = new Set([
  "md", "txt", "json", "sh", "py", "js", "ts", "tsx", "jsx",
  "html", "css", "yaml", "yml", "toml", "env", "log", "csv", "xml",
  "jsonl", "conf", "cfg", "ini", "gitignore", "dockerignore",
]);

const MAX_PREVIEW_BYTES = 512 * 1024; // 512 KB

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const workspace = searchParams.get("workspace") || "main";
  const filePath = searchParams.get("path");

  if (!filePath) {
    return NextResponse.json({ error: "Path is required" }, { status: 400 });
  }

  try {
    const agent = await getAgent(workspace);
    if (!agent) {
      return NextResponse.json({ error: "Agent not found" }, { status: 404 });
    }

    const info = await getFileInfo(agent.workspace, filePath);
    if (!info || info.type === "directory") {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    const ext = info.extension || "";

    if (!TEXT_EXTENSIONS.has(ext)) {
      return NextResponse.json({ type: "binary" });
    }

    const absolutePath = getAbsoluteFilePath(agent.workspace, filePath);
    const stat = await fs.stat(absolutePath);

    if (stat.size > MAX_PREVIEW_BYTES) {
      return NextResponse.json({
        type: "text",
        content: `[Bestand te groot voor preview: ${(stat.size / 1024).toFixed(0)} KB — download om te bekijken]`,
        truncated: true,
        extension: ext,
      });
    }

    const content = await fs.readFile(absolutePath, "utf-8");
    return NextResponse.json({ type: "text", content, extension: ext });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to read file";
    const status = message === "Path traversal detected" ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
