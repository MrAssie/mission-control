import { NextResponse } from "next/server";
import { getAgentDetail } from "@/lib/agents";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ agentId: string }> }
) {
  const { agentId } = await params;

  try {
    const detail = await getAgentDetail(agentId);
    if (!detail) {
      return NextResponse.json({ error: "Agent not found" }, { status: 404 });
    }
    return NextResponse.json(detail);
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to load agent" },
      { status: 500 }
    );
  }
}
