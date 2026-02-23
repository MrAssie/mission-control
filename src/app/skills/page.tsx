"use client";

import { usePolling } from "@/hooks/use-polling";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { CardSkeleton } from "@/components/shared/loading-skeleton";
import type { SkillInfo } from "@/lib/types";

interface SkillsData {
  bundled: SkillInfo[];
  workspace: SkillInfo[];
}

export default function SkillsPage() {
  const { data, isLoading } = usePolling<SkillsData>("/api/skills", 60000);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Skills</h1>
        <p className="text-muted-foreground text-sm">
          Bundled and workspace skills inventory
        </p>
      </div>

      {/* Workspace Skills */}
      <section>
        <h2 className="text-lg font-semibold mb-4">
          Workspace Skills ({data?.workspace?.length || 0})
        </h2>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {data?.workspace?.map((skill) => (
            <Card key={`${skill.agentId}-${skill.name}`}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-medium">{skill.name}</h3>
                  {skill.agentId && (
                    <Badge variant="outline" className="text-xs">
                      {skill.agentId}
                    </Badge>
                  )}
                </div>
                {skill.description && (
                  <p className="text-xs text-muted-foreground line-clamp-2">
                    {skill.description}
                  </p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <Separator />

      {/* Bundled Skills */}
      <section>
        <h2 className="text-lg font-semibold mb-4">
          Bundled Skills ({data?.bundled?.length || 0})
        </h2>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {data?.bundled?.map((skill) => (
            <Card key={skill.name}>
              <CardContent className="p-4">
                <h3 className="text-sm font-medium mb-1">{skill.name}</h3>
                {skill.description && (
                  <p className="text-xs text-muted-foreground line-clamp-2">
                    {skill.description}
                  </p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
