import { NextResponse } from "next/server";
import { getSessionEvents } from "@/lib/sessions";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ agentId: string; sessionId: string }> }
) {
  const { agentId, sessionId } = await params;

  try {
    const result = await getSessionEvents(agentId, sessionId);
    if (!result) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }
    return NextResponse.json({ agentId, sessionId: result.uuid, events: result.events });
  } catch {
    return NextResponse.json(
      { error: "Failed to load session" },
      { status: 500 }
    );
  }
}
