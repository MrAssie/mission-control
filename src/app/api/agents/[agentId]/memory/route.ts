import { NextResponse } from "next/server";
import { getAgentMemoryDates } from "@/lib/agents";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ agentId: string }> }
) {
  const { agentId } = await params;

  try {
    const dates = await getAgentMemoryDates(agentId);
    return NextResponse.json({ agentId, dates });
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to load memory dates" },
      { status: 500 }
    );
  }
}
