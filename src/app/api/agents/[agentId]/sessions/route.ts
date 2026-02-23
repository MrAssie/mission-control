import { NextResponse } from "next/server";
import { getAgentSessions } from "@/lib/agents";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ agentId: string }> }
) {
  const { agentId } = await params;

  try {
    const sessions = await getAgentSessions(agentId);
    return NextResponse.json({ agentId, sessions });
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to load sessions" },
      { status: 500 }
    );
  }
}
