import { NextResponse } from "next/server";
import { getAgentMemoryForDate } from "@/lib/agents";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ agentId: string; date: string }> }
) {
  const { agentId, date } = await params;

  // Validate date format
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: "Invalid date format" }, { status: 400 });
  }

  try {
    const content = await getAgentMemoryForDate(agentId, date);
    if (content === null) {
      return NextResponse.json({ error: "Memory not found" }, { status: 404 });
    }
    return NextResponse.json({ agentId, date, content });
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to load memory" },
      { status: 500 }
    );
  }
}
