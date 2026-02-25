import { NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { getAgent } from "@/lib/agents";
import { getAbsoluteFilePath, getFileInfo } from "@/lib/files";

const MIME_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  svg: "image/svg+xml",
  webp: "image/webp",
  wav: "audio/wav",
  mp3: "audio/mpeg",
  ogg: "audio/ogg",
  m4a: "audio/mp4",
  mp4: "video/mp4",
  txt: "text/plain; charset=utf-8",
  html: "text/html; charset=utf-8",
};

// Like /download but returns the file inline (no Content-Disposition: attachment)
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
        "Content-Length": String(buffer.length),
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to read file";
    const status = message === "Path traversal detected" ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
