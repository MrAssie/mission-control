"use client";

import Link from "next/link";
import { usePolling } from "@/hooks/use-polling";
import { cn } from "@/lib/utils";

interface AgentIdentity {
  displayName?: string;
  emoji?: string;
  role?: string;
  mission?: string;
}

interface AgentData {
  id: string;
  name: string;
  model: string;
  sessionCount: number;
  channel?: { type: string; accountId: string };
  canControl?: string[];
  controlledBy?: string[];
  identity?: AgentIdentity;
}

function AgentCard({ agent, size = "md" }: { agent: AgentData; size?: "sm" | "md" }) {
  const isSmall = size === "sm";
  return (
    <Link href={`/agents/${agent.id}`}>
      <div className={cn(
        "rounded-lg border bg-card transition-all hover:border-foreground/20 hover:shadow-md cursor-pointer",
        isSmall ? "w-44 p-3" : "w-52 p-4"
      )}>
        <div className="text-center">
          <div className={cn("mb-1.5", isSmall ? "text-2xl" : "text-3xl")}>
            {agent.identity?.emoji || "🤖"}
          </div>
          <h3 className={cn("font-semibold", isSmall ? "text-sm" : "text-base")}>
            {agent.identity?.displayName || agent.name}
          </h3>
          <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-1">
            {agent.identity?.role || agent.id}
          </p>
          <div className="flex items-center justify-center gap-2 mt-2">
            <span className="inline-flex items-center rounded-full bg-accent px-2 py-0.5 text-[10px] font-medium text-accent-foreground">
              {agent.model.split("/").pop()}
            </span>
            <span className="text-[10px] text-muted-foreground tabular-nums">
              {agent.sessionCount}s
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}

function ConnectorDown({ height = 24 }: { height?: number }) {
  return <div className="w-px bg-border" style={{ height }} />;
}

function ConnectorFork({ count }: { count: number }) {
  if (count <= 1) return null;
  return (
    <div className="h-px bg-border" style={{ width: `${(count - 1) * 200 + 40}px` }} />
  );
}

export default function TeamPage() {
  const { data: agents, isLoading } = usePolling<AgentData[]>("/api/agents", 30000);

  if (isLoading || !agents) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Team</h1>
          <p className="text-sm text-muted-foreground">Agent organogram</p>
        </div>
        <div className="flex flex-col items-center gap-4 py-12">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-24 w-52 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      </div>
    );
  }

  const topAgents = agents.filter((a) => !a.controlledBy || a.controlledBy.length === 0);
  const getSubAgents = (parentId: string) => agents.filter((a) => a.controlledBy?.includes(parentId));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Team</h1>
        <p className="text-sm text-muted-foreground">Agent organogram & relaties</p>
      </div>

      {/* Org chart */}
      <div className="flex flex-col items-center gap-0 overflow-x-auto pb-4">
        {/* Owner card */}
        <div className="rounded-lg border-2 border-transparent bg-card p-5 text-center w-56" style={{ borderImage: "linear-gradient(135deg, #60a5fa, #a78bfa, #c084fc) 1", borderImageSlice: 1 }}>
          <div className="flex items-center justify-center gap-2.5 mb-1">
            <svg className="h-6 w-6 flex-shrink-0" viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <linearGradient id="ae-team" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#60a5fa"/>
                  <stop offset="50%" stopColor="#a78bfa"/>
                  <stop offset="100%" stopColor="#c084fc"/>
                </linearGradient>
              </defs>
              <rect width="32" height="32" rx="7" fill="#0a0a0a" stroke="url(#ae-team)" strokeWidth="1.5"/>
              <text x="16" y="22.5" textAnchor="middle" fontFamily="system-ui,-apple-system,sans-serif" fontWeight="700" fontSize="16" fill="url(#ae-team)">AE</text>
            </svg>
            <div>
              <h3 className="font-semibold text-base bg-gradient-to-r from-blue-400 via-violet-400 to-purple-400 bg-clip-text text-transparent">Marten</h3>
            </div>
          </div>
          <p className="text-[11px] text-muted-foreground">Assen Enterprise</p>
        </div>

        <ConnectorDown height={32} />

        {/* Top-level agents */}
        <div className="flex flex-col items-center">
          {topAgents.length > 1 && <ConnectorFork count={topAgents.length} />}
          <div className="flex items-start gap-12">
            {topAgents.map((agent) => {
              const subs = getSubAgents(agent.id);
              return (
                <div key={agent.id} className="flex flex-col items-center gap-0">
                  {topAgents.length > 1 && <ConnectorDown height={20} />}
                  <AgentCard agent={agent} />

                  {subs.length > 0 && (
                    <>
                      <ConnectorDown height={20} />
                      {subs.length > 1 && <ConnectorFork count={subs.length} />}
                      <div className="flex items-start gap-8">
                        {subs.map((sub) => (
                          <div key={sub.id} className="flex flex-col items-center">
                            {subs.length > 1 && <ConnectorDown height={16} />}
                            <AgentCard agent={sub} size="sm" />
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Agent detail grid */}
      <div>
        <h2 className="text-sm font-medium text-muted-foreground mb-3">Overzicht</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {agents.map((agent) => (
            <Link key={agent.id} href={`/agents/${agent.id}`}>
              <div className="rounded-lg border bg-card p-4 hover:border-foreground/20 transition-all hover:shadow-sm space-y-2">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{agent.identity?.emoji || "🤖"}</span>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-sm truncate">
                      {agent.identity?.displayName || agent.name}
                    </h3>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {agent.identity?.role || agent.id}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className="inline-flex items-center rounded-full bg-accent px-2 py-0.5 text-[10px] font-mono text-accent-foreground">
                      {agent.model.split("/").pop()}
                    </span>
                  </div>
                </div>
                {agent.identity?.mission && (
                  <p className="text-xs text-muted-foreground line-clamp-2">
                    {agent.identity.mission}
                  </p>
                )}
                <div className="flex flex-wrap gap-1.5">
                  {agent.channel && (
                    <span className="inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] text-muted-foreground">
                      {agent.channel.type}
                    </span>
                  )}
                  {agent.canControl?.map((a) => (
                    <span key={a} className="inline-flex items-center rounded-full bg-blue-500/10 text-blue-400 px-2 py-0.5 text-[10px]">
                      → {a}
                    </span>
                  ))}
                  {agent.controlledBy?.map((a) => (
                    <span key={a} className="inline-flex items-center rounded-full bg-violet-500/10 text-violet-400 px-2 py-0.5 text-[10px]">
                      ← {a}
                    </span>
                  ))}
                  <span className="inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] text-muted-foreground tabular-nums">
                    {agent.sessionCount} sessions
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
