"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CardSkeleton } from "@/components/shared/loading-skeleton";
import { SessionList } from "@/components/sessions/session-list";
import { usePolling } from "@/hooks/use-polling";
import type { SessionFileMeta, SessionSearchMatch } from "@/lib/types";

interface SessionsData {
  agentId: string;
  files: SessionFileMeta[];
}

interface SearchData {
  agentId: string;
  query: string;
  results: SessionSearchMatch[];
}

export function SessionsTab({ agentId }: { agentId: string }) {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<SessionSearchMatch[] | null>(null);

  const { data, isLoading } = usePolling<SessionsData>(
    `/api/agents/${agentId}/sessions`,
    60000
  );

  async function runSearch() {
    if (!searchQuery.trim() || searchQuery.length < 2) return;
    setSearching(true);
    setActiveSearch(searchQuery);
    try {
      const res = await fetch(
        `/api/agents/${agentId}/sessions/search?q=${encodeURIComponent(searchQuery)}`
      );
      const json: SearchData = await res.json();
      setSearchResults(json.results);
    } finally {
      setSearching(false);
    }
  }

  function clearSearch() {
    setSearchQuery("");
    setActiveSearch("");
    setSearchResults(null);
  }

  if (isLoading) return <CardSkeleton />;

  return (
    <div className="space-y-4">
      {/* Search bar */}
      <div className="flex items-center gap-2">
        <Input
          placeholder="Zoek door alle sessies..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && runSearch()}
          className="max-w-sm"
        />
        <Button
          size="sm"
          onClick={runSearch}
          disabled={searching || searchQuery.length < 2}
          variant="secondary"
        >
          {searching ? "Zoeken…" : "Zoek"}
        </Button>
        {activeSearch && (
          <Button size="sm" variant="ghost" onClick={clearSearch}>
            Wissen
          </Button>
        )}
      </div>

      {/* Search results */}
      {searchResults !== null && (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">
            {searchResults.length} sessie{searchResults.length !== 1 ? "s" : ""} met &ldquo;{activeSearch}&rdquo;
          </p>
          <div className="rounded-md border divide-y overflow-hidden">
            {searchResults.length === 0 && (
              <div className="px-4 py-6 text-center text-muted-foreground text-sm">
                Geen resultaten gevonden.
              </div>
            )}
            {searchResults.map((r) => (
              <a
                key={r.uuid}
                href={`/agents/${agentId}/sessions/${r.uuid}`}
                className="flex items-start gap-4 px-4 py-3 hover:bg-muted/50 transition-colors block"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs text-muted-foreground">
                      {r.uuid.slice(0, 8)}
                    </span>
                    {r.label && (
                      <Badge variant="secondary" className="text-xs py-0">
                        {r.label}
                      </Badge>
                    )}
                    <Badge variant="outline" className="text-xs py-0">
                      {r.matchCount} match{r.matchCount !== 1 ? "es" : ""}
                    </Badge>
                  </div>
                  <p className="text-sm mt-0.5 text-foreground/80 italic">
                    &ldquo;{r.excerpt}&rdquo;
                  </p>
                </div>
                <span className="text-xs text-muted-foreground shrink-0">
                  {r.role}
                </span>
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Session list */}
      {searchResults === null && data?.files && (
        <SessionList agentId={agentId} files={data.files} />
      )}
    </div>
  );
}
