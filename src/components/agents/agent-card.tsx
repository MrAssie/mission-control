"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatusDot } from "@/components/shared/status-dot";

interface AgentIdentity {
  displayName?: string;
  emoji?: string;
  role?: string;
  mission?: string;
}

interface AgentCardProps {
  id: string;
  name: string;
  model: string;
  sessionCount: number;
  channel?: { type: string; accountId: string };
  canControl?: string[];
  controlledBy?: string[];
  identity?: AgentIdentity;
}

export function AgentCard({
  id,
  name,
  model,
  sessionCount,
  channel,
  canControl,
  controlledBy,
  identity,
}: AgentCardProps) {
  return (
    <Link href={`/agents/${id}`}>
      <Card className="transition-colors hover:border-foreground/20 cursor-pointer">
        <CardHeader className="flex flex-row items-center gap-3 pb-2">
          <span className="text-2xl">{identity?.emoji || "\uD83E\uDD16"}</span>
          <div className="flex-1">
            <CardTitle className="text-base">{identity?.displayName || name}</CardTitle>
            <p className="text-xs text-muted-foreground">{identity?.role || id}</p>
          </div>
          <StatusDot status="ok" pulse />
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Sessions</span>
            <span>{sessionCount}</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Model</span>
            <Badge variant="secondary" className="text-xs font-mono">
              {model.split("/").pop()}
            </Badge>
          </div>
          {channel && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Channel</span>
              <Badge variant="outline" className="text-xs">
                {channel.type}:{channel.accountId}
              </Badge>
            </div>
          )}
          {canControl && canControl.length > 0 && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Controls</span>
              <div className="flex gap-1">
                {canControl.map((a) => (
                  <Badge key={a} variant="secondary" className="text-xs">
                    {a}
                  </Badge>
                ))}
              </div>
            </div>
          )}
          {controlledBy && controlledBy.length > 0 && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Controlled by</span>
              <div className="flex gap-1">
                {controlledBy.map((a) => (
                  <Badge key={a} variant="outline" className="text-xs">
                    {a}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </Link>
  );
}
