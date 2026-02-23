import { NextResponse } from "next/server";
import { getAgents } from "@/lib/agents";
import { getAgentSessions } from "@/lib/agents";

export async function GET() {
  try {
    const agents = await getAgents();

    // Add session counts
    const agentsWithMeta = await Promise.all(
      agents.map(async (agent) => {
        const sessions = await getAgentSessions(agent.id);
        return {
          ...agent,
          sessionCount: Object.keys(sessions).length,
        };
      })
    );

    return NextResponse.json(agentsWithMeta);
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to load agents" },
      { status: 500 }
    );
  }
}
