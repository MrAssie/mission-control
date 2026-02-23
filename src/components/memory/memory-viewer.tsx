"use client";

import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MarkdownContent } from "@/components/shared/markdown-content";
import { usePolling } from "@/hooks/use-polling";
import { CardSkeleton } from "@/components/shared/loading-skeleton";

interface MemoryViewerProps {
  agentId: string;
}

interface MemoryDatesResponse {
  agentId: string;
  dates: string[];
}

interface MemoryContentResponse {
  agentId: string;
  date?: string;
  content: string;
}

export function MemoryViewer({ agentId }: MemoryViewerProps) {
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"daily" | "curated">("daily");

  const { data: datesData, isLoading: datesLoading } =
    usePolling<MemoryDatesResponse>(
      `/api/agents/${agentId}/memory`,
      60000
    );

  const { data: dailyData, isLoading: dailyLoading } =
    usePolling<MemoryContentResponse>(
      selectedDate
        ? `/api/agents/${agentId}/memory/${selectedDate}`
        : null,
      60000
    );

  const { data: curatedData, isLoading: curatedLoading } =
    usePolling<MemoryContentResponse>(
      activeTab === "curated" ? `/api/agents/${agentId}/memory/curated` : null,
      60000
    );

  return (
    <Tabs
      value={activeTab}
      onValueChange={(v) => setActiveTab(v as "daily" | "curated")}
    >
      <TabsList>
        <TabsTrigger value="daily">Daily Logs</TabsTrigger>
        <TabsTrigger value="curated">Curated Memory</TabsTrigger>
      </TabsList>

      <TabsContent value="daily" className="space-y-4 mt-4">
        {datesLoading ? (
          <CardSkeleton />
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {datesData?.dates?.map((date) => (
                <button
                  key={date}
                  onClick={() => setSelectedDate(date)}
                  className={`px-3 py-1.5 rounded-md text-sm transition-colors ${
                    selectedDate === date
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground hover:bg-accent"
                  }`}
                >
                  {date}
                </button>
              ))}
              {datesData?.dates?.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  No daily logs found.
                </p>
              )}
            </div>
            {dailyLoading && selectedDate && <CardSkeleton />}
            {dailyData?.content && (
              <div className="rounded-lg border bg-card">
                <div className="border-b p-3">
                  <h3 className="text-sm font-medium">{selectedDate}</h3>
                </div>
                <MarkdownContent content={dailyData.content} maxHeight="600px" />
              </div>
            )}
          </>
        )}
      </TabsContent>

      <TabsContent value="curated" className="mt-4">
        {curatedLoading ? (
          <CardSkeleton />
        ) : curatedData?.content ? (
          <div className="rounded-lg border bg-card">
            <div className="border-b p-3">
              <h3 className="text-sm font-medium">MEMORY.md</h3>
            </div>
            <MarkdownContent content={curatedData.content} maxHeight="600px" />
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            No curated memory found.
          </p>
        )}
      </TabsContent>
    </Tabs>
  );
}
