import { NextResponse } from "next/server";
import { getAgent } from "@/lib/agents";
import { listDirectory, deleteFile, renameFile, writeFile } from "@/lib/files";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const workspace = searchParams.get("workspace") || "main";
  const filePath = searchParams.get("path") || "/";

  try {
    const agent = await getAgent(workspace);
    if (!agent) {
      return NextResponse.json({ error: "Agent not found" }, { status: 404 });
    }

    const entries = await listDirectory(agent.workspace, filePath);
    return NextResponse.json(entries);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to list files";
    const status = message === "Path traversal detected" ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(request: Request) {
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

    const success = await deleteFile(agent.workspace, filePath);
    if (!success) {
      return NextResponse.json({ error: "Failed to delete" }, { status: 500 });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete file";
    const status = message === "Path traversal detected" ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(request: Request) {
  const { searchParams } = new URL(request.url);
  const workspace = searchParams.get("workspace") || "main";
  const dirPath = searchParams.get("path") || "/";

  try {
    const agent = await getAgent(workspace);
    if (!agent) {
      return NextResponse.json({ error: "Agent not found" }, { status: 404 });
    }

    const formData = await request.formData();
    const files = formData.getAll("files") as File[];

    if (!files.length) {
      return NextResponse.json({ error: "No files provided" }, { status: 400 });
    }

    const results: { name: string; success: boolean }[] = [];
    for (const file of files) {
      const relativePath =
        dirPath === "/"
          ? file.name
          : `${dirPath.replace(/^\//, "")}/${file.name}`;
      const buffer = Buffer.from(await file.arrayBuffer());
      const success = await writeFile(agent.workspace, relativePath, buffer);
      results.push({ name: file.name, success });
    }

    return NextResponse.json({ results });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to upload files";
    const status = message === "Path traversal detected" ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function PATCH(request: Request) {
  const { searchParams } = new URL(request.url);
  const workspace = searchParams.get("workspace") || "main";

  try {
    const body = await request.json();
    const { oldPath, newPath } = body;

    if (!oldPath || !newPath) {
      return NextResponse.json(
        { error: "oldPath and newPath are required" },
        { status: 400 }
      );
    }

    const agent = await getAgent(workspace);
    if (!agent) {
      return NextResponse.json({ error: "Agent not found" }, { status: 404 });
    }

    const success = await renameFile(agent.workspace, oldPath, newPath);
    if (!success) {
      return NextResponse.json({ error: "Failed to rename" }, { status: 500 });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to rename file";
    const status = message === "Path traversal detected" ? 400 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
