"use client";

import { useState } from "react";
import Link from "next/link";
import { formatDistanceToNow, parseISO } from "date-fns";
import { nl } from "date-fns/locale";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import type { SessionFileMeta } from "@/lib/types";

function fmtSize(b: number): string {
  if (b >= 1_000_000) return `${(b / 1_000_000).toFixed(1)}MB`;
  if (b >= 1_000) return `${Math.round(b / 1_000)}KB`;
  return `${b}B`;
}

function fmtTokens(n?: number): string {
  if (!n) return "";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}K`;
  return String(n);
}

function fmtTs(ts?: string): string {
  if (!ts) return "-";
  try {
    const date = parseISO(ts);
    return date.toLocaleString("nl-NL", {
      day: "2-digit",
      month: "2-digit",
      year: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return ts.slice(0, 16);
  }
}

function relativeTs(ts?: string): string {
  if (!ts) return "";
  try {
    return formatDistanceToNow(parseISO(ts), { addSuffix: true, locale: nl });
  } catch {
    return "";
  }
}

interface SessionListProps {
  agentId: string;
  files: SessionFileMeta[];
}

export function SessionList({ agentId, files }: SessionListProps) {
  const [query, setQuery] = useState("");

  const filtered = query
    ? files.filter(
        (f) =>
          f.uuid.toLowerCase().includes(query.toLowerCase()) ||
          f.label?.toLowerCase().includes(query.toLowerCase()) ||
          f.preview?.toLowerCase().includes(query.toLowerCase())
      )
    : files;

  return (
    <div className="space-y-3">
      <Input
        placeholder="Filter op UUID, label of inhoud..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="max-w-md"
      />

      <div className="text-xs text-muted-foreground">
        {filtered.length} sessie{filtered.length !== 1 ? "s" : ""}
        {query && ` (gefilterd van ${files.length})`}
      </div>

      <div className="rounded-md border divide-y overflow-hidden">
        {filtered.map((file) => (
          <Link
            key={file.uuid}
            href={`/agents/${agentId}/sessions/${file.uuid}`}
            className="flex items-start gap-4 px-4 py-3 hover:bg-muted/50 transition-colors block"
          >
            {/* UUID + label */}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-xs text-muted-foreground">
                  {file.uuid.slice(0, 8)}
                </span>
                {file.label && (
                  <Badge variant="secondary" className="text-xs py-0">
                    {file.label}
                  </Badge>
                )}
                {file.isActive && (
                  <Badge className="text-xs py-0 bg-violet-600/20 text-violet-400 border-violet-600/30">
                    actief
                  </Badge>
                )}
              </div>
              <p className="text-sm mt-0.5 truncate text-foreground/80">
                {file.preview ?? (
                  <span className="text-muted-foreground italic">geen preview</span>
                )}
              </p>
            </div>

            {/* Meta */}
            <div className="text-right shrink-0 space-y-1">
              <p className="text-xs text-muted-foreground" title={file.firstTs}>
                {fmtTs(file.firstTs)}
              </p>
              <div className="flex items-center gap-2 justify-end">
                <span className="text-xs text-muted-foreground">
                  {file.messageCount} berichten
                </span>
                <span className="text-xs text-muted-foreground">
                  {fmtSize(file.size)}
                </span>
              </div>
              {(file.tokensTotal ?? 0) > 0 && (
                <p className="text-xs text-muted-foreground">
                  {fmtTokens(file.tokensTotal)} tokens
                </p>
              )}
            </div>
          </Link>
        ))}

        {filtered.length === 0 && (
          <div className="px-4 py-8 text-center text-muted-foreground text-sm">
            Geen sessies gevonden
          </div>
        )}
      </div>
    </div>
  );
}
