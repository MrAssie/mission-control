import { NextResponse } from "next/server";
import { getAgent } from "@/lib/agents";
import { readText } from "@/lib/fs-reader";
import path from "path";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ agentId: string }> }
) {
  const { agentId } = await params;

  try {
    const agent = await getAgent(agentId);
    if (!agent) {
      return NextResponse.json({ error: "Agent not found" }, { status: 404 });
    }

    const [soul, identity, user] = await Promise.all([
      readText(path.join(agent.workspace, "SOUL.md")),
      readText(path.join(agent.workspace, "IDENTITY.md")),
      readText(path.join(agent.workspace, "USER.md")),
    ]);

    return NextResponse.json({
      agentId,
      soul: soul || null,
      identity: identity || null,
      user: user || null,
    });
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to load identity" },
      { status: 500 }
    );
  }
}
