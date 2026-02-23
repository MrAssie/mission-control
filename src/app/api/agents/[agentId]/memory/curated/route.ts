import { NextResponse } from "next/server";
import { getAgentCuratedMemory } from "@/lib/agents";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ agentId: string }> }
) {
  const { agentId } = await params;

  try {
    const content = await getAgentCuratedMemory(agentId);
    return NextResponse.json({
      agentId,
      content: content || "No curated memory found.",
    });
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to load curated memory" },
      { status: 500 }
    );
  }
}
