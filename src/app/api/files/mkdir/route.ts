import { NextResponse } from "next/server";
import { getAgent } from "@/lib/agents";
import { createDirectory } from "@/lib/files";

export async function POST(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const workspace = searchParams.get("workspace") || "main";
    const body = await request.json();
    const { path: dirPath } = body;

    if (!dirPath) {
      return NextResponse.json({ error: "Path is required" }, { status: 400 });
    }

    const agent = await getAgent(workspace);
    if (!agent) {
      return NextResponse.json({ error: "Agent not found" }, { status: 404 });
    }

    const success = await createDirectory(agent.workspace, dirPath);
    if (!success) {
      return NextResponse.json(
        { error: "Failed to create directory" },
        { status: 500 }
      );
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to create directory";
    const status = message === "Path traversal detected" ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
