"use client";

import { use } from "react";
import Link from "next/link";
import { usePolling } from "@/hooks/use-polling";
import { SessionViewer } from "@/components/sessions/session-viewer";
import { CardSkeleton } from "@/components/shared/loading-skeleton";
import { Badge } from "@/components/ui/badge";
import type { SessionEvent } from "@/lib/types";

interface SessionData {
  agentId: string;
  sessionId: string;
  events: SessionEvent[];
}

export default function SessionDetailPage({
  params,
}: {
  params: Promise<{ agentId: string; sessionId: string }>;
}) {
  const { agentId, sessionId } = use(params);

  const { data, isLoading, error } = usePolling<SessionData>(
    `/api/agents/${agentId}/sessions/${sessionId}`,
    0 // no auto-refresh for session detail
  );

  return (
    <div className="space-y-4">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link href="/agents" className="hover:text-foreground">
          Agents
        </Link>
        <span>/</span>
        <Link href={`/agents/${agentId}`} className="hover:text-foreground">
          {agentId}
        </Link>
        <span>/</span>
        <span className="text-foreground font-mono">{sessionId.slice(0, 8)}…</span>
      </nav>

      {/* Header */}
      <div className="flex items-center gap-3">
        <div>
          <h1 className="text-xl font-bold font-mono">{sessionId.slice(0, 16)}…</h1>
          <p className="text-muted-foreground text-sm">Agent: {agentId}</p>
        </div>
        {data && (
          <Badge variant="secondary" className="ml-auto">
            {data.events.filter((e) => e.type === "message" && e.message?.role === "user").length} exchanges
          </Badge>
        )}
      </div>

      {isLoading && <CardSkeleton />}

      {error && (
        <p className="text-destructive text-sm">Sessie kon niet geladen worden.</p>
      )}

      {data && <SessionViewer events={data.events} />}
    </div>
  );
}
