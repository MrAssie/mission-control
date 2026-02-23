"use client";

import { useState } from "react";
import { usePolling } from "@/hooks/use-polling";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { CardSkeleton } from "@/components/shared/loading-skeleton";

interface LogsData {
  lines: string[];
}

export default function LogsPage() {
  const [lineCount, setLineCount] = useState(200);
  const [filter, setFilter] = useState("");

  const { data, isLoading, mutate } = usePolling<LogsData>(
    `/api/gateway/logs?lines=${lineCount}`,
    10000
  );

  const filteredLines = data?.lines?.filter((line) =>
    filter ? line.toLowerCase().includes(filter.toLowerCase()) : true
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Gateway Logs</h1>
        <p className="text-muted-foreground text-sm">
          Tail of gateway.log
        </p>
      </div>

      <div className="flex items-center gap-4">
        <input
          type="text"
          placeholder="Filter logs..."
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="flex h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring w-64"
        />
        <div className="flex gap-2">
          {[100, 200, 500].map((n) => (
            <Button
              key={n}
              variant={lineCount === n ? "secondary" : "outline"}
              size="sm"
              onClick={() => setLineCount(n)}
            >
              {n}
            </Button>
          ))}
        </div>
        <Button variant="outline" size="sm" onClick={() => mutate()}>
          Refresh
        </Button>
        <Badge variant="secondary" className="ml-auto">
          {filteredLines?.length || 0} lines
        </Badge>
      </div>

      {isLoading ? (
        <CardSkeleton />
      ) : (
        <Card>
          <CardContent className="p-0">
            <ScrollArea className="h-[calc(100vh-250px)]">
              <pre className="p-4 text-xs font-mono leading-5 text-muted-foreground">
                {filteredLines?.map((line, i) => (
                  <div
                    key={i}
                    className={`hover:bg-accent/30 px-2 -mx-2 ${
                      line.includes("ERROR") || line.includes("error")
                        ? "text-red-400"
                        : line.includes("WARN") || line.includes("warn")
                          ? "text-amber-400"
                          : ""
                    }`}
                  >
                    {line}
                  </div>
                ))}
              </pre>
            </ScrollArea>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
