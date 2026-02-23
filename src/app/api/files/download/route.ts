import { NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { getAgent } from "@/lib/agents";
import { getAbsoluteFilePath, getFileInfo } from "@/lib/files";

const MIME_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  wav: "audio/wav",
  mp3: "audio/mpeg",
  html: "text/html",
  md: "text/markdown",
  txt: "text/plain",
  json: "application/json",
  py: "text/x-python",
  sh: "text/x-shellscript",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  svg: "image/svg+xml",
};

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

    const absolutePath = getAbsoluteFilePath(agent.workspace, filePath);
    const buffer = await fs.readFile(absolutePath);
    const ext = path.extname(filePath).slice(1).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";

    return new NextResponse(buffer, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${path.basename(filePath)}"`,
        "Content-Length": String(buffer.length),
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to download file";
    const status = message === "Path traversal detected" ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
