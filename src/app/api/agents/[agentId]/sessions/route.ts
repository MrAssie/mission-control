import { NextResponse } from "next/server";
import { getSessionFiles } from "@/lib/sessions";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ agentId: string }> }
) {
  const { agentId } = await params;

  try {
    const files = await getSessionFiles(agentId);
    return NextResponse.json({ agentId, files });
  } catch {
    return NextResponse.json(
      { error: "Failed to load sessions" },
      { status: 500 }
    );
  }
}
