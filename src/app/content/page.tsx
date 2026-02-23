"use client";

import { useState, useRef } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useConvexReady } from "../providers";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type ContentStatus = "draft" | "review" | "scheduled" | "published";
type ContentPillar = "klantverhalen" | "ai_ontdekkingen" | "team_innovation" | "hot_takes";
type MediaType = "image" | "video";

const STATUS_CONFIG: Record<ContentStatus, { label: string; color: string; bg: string; dot: string }> = {
  draft: { label: "Concept", color: "text-blue-400", bg: "bg-blue-500/20 border-blue-500/40", dot: "bg-blue-500" },
  review: { label: "Review", color: "text-amber-400", bg: "bg-amber-500/20 border-amber-500/40", dot: "bg-amber-500" },
  scheduled: { label: "Ingepland", color: "text-violet-400", bg: "bg-violet-500/20 border-violet-500/40", dot: "bg-violet-500" },
  published: { label: "Gepubliceerd", color: "text-emerald-400", bg: "bg-emerald-500/20 border-emerald-500/40", dot: "bg-emerald-500" },
};

const PILLAR_CONFIG: Record<ContentPillar, { label: string; color: string; bg: string }> = {
  klantverhalen: { label: "Klantverhalen", color: "text-orange-400", bg: "bg-orange-500/20 border-orange-500/40" },
  ai_ontdekkingen: { label: "AI Ontdekkingen", color: "text-cyan-400", bg: "bg-cyan-500/20 border-cyan-500/40" },
  team_innovation: { label: "Team Innovation", color: "text-green-400", bg: "bg-green-500/20 border-green-500/40" },
  hot_takes: { label: "Hot Takes", color: "text-red-400", bg: "bg-red-500/20 border-red-500/40" },
};

type FilterStatus = ContentStatus | "active" | "all";
type FilterPillar = ContentPillar | "all";
type ViewMode = "list" | "board";

const BOARD_COLUMNS: ContentStatus[] = ["draft", "review", "scheduled", "published"];

interface ContentData {
  _id: string;
  _creationTime: number;
  title: string;
  body?: string;
  pillar: ContentPillar;
  status: ContentStatus;
  hook?: string;
  targetAudience?: string;
  hashtags?: string[];
  plannedDate?: string;
  publishedAt?: number;
  agentId?: string;
  source?: string;
  linkedinUrl?: string;
  notes?: string;
  mediaStorageId?: string;
  mediaType?: MediaType;
  mediaUrl?: string | null;
}

export default function ContentPage() {
  const convexReady = useConvexReady();

  if (!convexReady) {
    return (
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-400 via-violet-400 to-purple-400 bg-clip-text text-transparent">
            Content Library
          </h1>
          <p className="text-muted-foreground text-sm">LinkedIn content beheer</p>
        </div>
        <Card className="border-amber-500/30">
          <CardContent className="py-8 text-center space-y-4">
            <p className="text-4xl">&#9881;</p>
            <h2 className="text-lg font-semibold text-amber-400">Convex nog niet geconfigureerd</h2>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              Run <code className="bg-accent px-2 py-0.5 rounded text-xs font-mono">npx convex dev</code> in de{" "}
              <code className="bg-accent px-2 py-0.5 rounded text-xs font-mono">mission-control/</code> directory.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <ContentLibrary />;
}

function ContentLibrary() {
  const [viewMode, setViewMode] = useState<ViewMode>("board");
  const [filterStatus, setFilterStatus] = useState<FilterStatus>("active");
  const [filterPillar, setFilterPillar] = useState<FilterPillar>("all");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [previewItem, setPreviewItem] = useState<ContentData | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  const queryStatus =
    filterStatus === "active" || filterStatus === "all" ? undefined : filterStatus;
  const queryPillar = filterPillar === "all" ? undefined : filterPillar;
  const items = useQuery(api.content.list, {
    status: queryStatus,
    pillar: queryPillar,
  });
  const stats = useQuery(api.content.stats);

  const createContent = useMutation(api.content.create);
  const updateContent = useMutation(api.content.update);
  const removeContent = useMutation(api.content.remove);
  const removeMedia = useMutation(api.content.removeMedia);
  const generateUploadUrl = useMutation(api.content.generateUploadUrl);

  const filteredItems = items?.filter((c) => {
    if (filterStatus === "active")
      return c.status === "draft" || c.status === "review" || c.status === "scheduled";
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-400 via-violet-400 to-purple-400 bg-clip-text text-transparent">
            Content Library
          </h1>
          <p className="text-muted-foreground text-sm">
            LinkedIn content beheer — real-time via Convex
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex rounded-lg border border-border/50 overflow-hidden">
            <button
              onClick={() => setViewMode("list")}
              className={`px-3 py-1.5 transition-colors ${
                viewMode === "list"
                  ? "bg-violet-500/20 text-violet-300"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
              }`}
              title="Lijst"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
              </svg>
            </button>
            <button
              onClick={() => setViewMode("board")}
              className={`px-3 py-1.5 transition-colors border-l border-border/50 ${
                viewMode === "board"
                  ? "bg-violet-500/20 text-violet-300"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
              }`}
              title="Bord"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <rect x="3" y="3" width="5" height="18" rx="1" />
                <rect x="10" y="3" width="5" height="12" rx="1" />
                <rect x="17" y="3" width="5" height="15" rx="1" />
              </svg>
            </button>
          </div>
          <Button
            onClick={() => {
              setShowCreateForm(true);
              setEditingId(null);
              setPreviewItem(null);
            }}
            className="bg-violet-600 hover:bg-violet-500 text-white"
          >
            <svg className="h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M12 5v14M5 12h14" />
            </svg>
            Nieuw item
          </Button>
        </div>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <StatCard label="Totaal" value={stats.total} />
          <StatCard label="Concept" value={stats.draft} color="text-blue-400" />
          <StatCard label="Review" value={stats.review} color="text-amber-400" />
          <StatCard label="Ingepland" value={stats.scheduled} color="text-violet-400" />
          <StatCard label="Gepubliceerd" value={stats.published} color="text-emerald-400" />
          <StatCard label="Actief" value={stats.draft + stats.review + stats.scheduled} color="text-orange-400" />
        </div>
      )}

      {/* Filters (list view) */}
      {viewMode === "list" && (
        <div className="space-y-2">
          <div className="flex gap-2">
            {(["active", "all", "draft", "review", "scheduled", "published"] as FilterStatus[]).map((s) => (
              <button
                key={s}
                onClick={() => setFilterStatus(s)}
                className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                  filterStatus === s
                    ? "bg-violet-500/20 text-violet-300 border border-violet-500/40"
                    : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
                }`}
              >
                {s === "active" ? "Actief" : s === "all" ? "Alles" : STATUS_CONFIG[s]?.label || s}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            {(["all", "klantverhalen", "ai_ontdekkingen", "team_innovation", "hot_takes"] as FilterPillar[]).map((p) => (
              <button
                key={p}
                onClick={() => setFilterPillar(p)}
                className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                  filterPillar === p
                    ? "bg-violet-500/20 text-violet-300 border border-violet-500/40"
                    : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
                }`}
              >
                {p === "all" ? "Alle pillars" : PILLAR_CONFIG[p]?.label || p}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Create Form */}
      {showCreateForm && (
        <CreateContentForm
          generateUploadUrl={generateUploadUrl}
          onSubmit={async (data) => {
            await createContent(data);
            setShowCreateForm(false);
          }}
          onCancel={() => setShowCreateForm(false)}
        />
      )}

      {/* LinkedIn Preview Panel */}
      {previewItem && (
        <LinkedInPreview
          item={previewItem}
          onClose={() => setPreviewItem(null)}
          onStatusChange={async (status) => {
            await updateContent({ id: previewItem._id as any, status });
            setPreviewItem({ ...previewItem, status });
          }}
          onEdit={() => {
            setEditingId(previewItem._id);
            setPreviewItem(null);
          }}
          onDelete={async () => {
            await removeContent({ id: previewItem._id as any });
            setPreviewItem(null);
          }}
        />
      )}

      {/* Views */}
      {viewMode === "list" ? (
        <div className="space-y-2">
          {filteredItems === undefined ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-20 rounded-lg bg-card animate-pulse border border-border/30" />
              ))}
            </div>
          ) : filteredItems.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <p className="text-muted-foreground">Geen content gevonden</p>
              </CardContent>
            </Card>
          ) : (
            filteredItems.map((item) => (
              <ContentRow
                key={item._id}
                item={item}
                isEditing={editingId === item._id}
                onPreview={() => setPreviewItem(item)}
                onEdit={() => setEditingId(editingId === item._id ? null : item._id)}
                onStatusChange={async (status: ContentStatus) => {
                  await updateContent({ id: item._id, status });
                }}
                onUpdate={async (data) => {
                  await updateContent({ id: item._id, ...data });
                  setEditingId(null);
                }}
                onDelete={async () => {
                  await removeContent({ id: item._id });
                }}
                generateUploadUrl={generateUploadUrl}
                onRemoveMedia={async () => {
                  await removeMedia({ id: item._id as any });
                }}
              />
            ))
          )}
        </div>
      ) : (
        <ContentBoard
          items={items}
          onPreview={(item) => setPreviewItem(item)}
          onStatusChange={async (id, status) => {
            await updateContent({ id: id as any, status });
          }}
          onDelete={async (id) => {
            await removeContent({ id: id as any });
          }}
        />
      )}
    </div>
  );
}

// --- LinkedIn Preview Panel ---

function LinkedInPreview({
  item,
  onClose,
  onStatusChange,
  onEdit,
  onDelete,
}: {
  item: ContentData;
  onClose: () => void;
  onStatusChange: (status: ContentStatus) => Promise<void>;
  onEdit: () => void;
  onDelete: () => Promise<void>;
}) {
  const statusConf = STATUS_CONFIG[item.status];
  const pillarConf = PILLAR_CONFIG[item.pillar];
  const postText = item.body || item.hook || "";

  const transitions: { label: string; status: ContentStatus }[] = [];
  if (item.status === "draft") transitions.push({ label: "Naar Review", status: "review" });
  if (item.status === "review") transitions.push({ label: "Inplannen", status: "scheduled" });
  if (item.status === "scheduled") transitions.push({ label: "Gepubliceerd", status: "published" });
  if (item.status !== "draft") transitions.push({ label: "Terug naar Concept", status: "draft" });

  return (
    <Card className="border-violet-500/30 overflow-hidden">
      <div className="flex items-center justify-between px-5 py-3 border-b border-border/30 bg-card/50">
        <div className="flex items-center gap-3">
          <Badge className={`text-[10px] border ${statusConf.bg} ${statusConf.color}`}>{statusConf.label}</Badge>
          <Badge className={`text-[10px] border ${pillarConf.bg} ${pillarConf.color}`}>{pillarConf.label}</Badge>
          {item.plannedDate && <span className="text-xs text-muted-foreground font-mono">{item.plannedDate}</span>}
        </div>
        <button onClick={onClose} className="p-1 rounded hover:bg-accent/50 text-muted-foreground hover:text-foreground">
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div className="p-5">
        <div className="max-w-lg mx-auto">
          {/* LinkedIn-style post */}
          <div className="rounded-xl border border-border/40 bg-card overflow-hidden shadow-lg shadow-black/10">
            {/* Profile header */}
            <div className="flex items-center gap-3 p-4 pb-3">
              <div className="h-12 w-12 rounded-full bg-gradient-to-br from-blue-500 to-violet-500 flex items-center justify-center text-white font-bold text-lg flex-shrink-0">
                M
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold">Marten Assi&eacute;</p>
                <p className="text-xs text-muted-foreground">Product Lead at Pontifex</p>
                <p className="text-[10px] text-muted-foreground/60">
                  {item.plannedDate || "Nu"} &middot; <svg className="inline h-2.5 w-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><circle cx="12" cy="12" r="10" /><path d="M2 12h20" /><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" /></svg>
                </p>
              </div>
            </div>

            {/* Post body */}
            <div className="px-4 pb-3">
              <div className="text-sm leading-relaxed whitespace-pre-wrap">
                {postText || <span className="text-muted-foreground italic">Nog geen inhoud</span>}
              </div>
              {item.hashtags && item.hashtags.length > 0 && (
                <p className="text-sm text-blue-400 mt-2">
                  {item.hashtags.map((t) => `#${t}`).join(" ")}
                </p>
              )}
            </div>

            {/* Media */}
            {item.mediaUrl && (
              <div className="border-t border-border/20">
                {item.mediaType === "video" ? (
                  <div className="aspect-video bg-black/20 flex items-center justify-center">
                    <video src={item.mediaUrl} controls className="w-full h-full object-contain" />
                  </div>
                ) : (
                  <img src={item.mediaUrl} alt="" className="w-full max-h-[400px] object-cover" />
                )}
              </div>
            )}

            {/* LinkedIn engagement bar */}
            <div className="px-4 py-2 border-t border-border/20">
              <div className="flex items-center gap-6 text-xs text-muted-foreground/50">
                <span className="flex items-center gap-1">
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" /></svg>
                  Vind ik leuk
                </span>
                <span className="flex items-center gap-1">
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>
                  Reageren
                </span>
                <span className="flex items-center gap-1">
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" /><polyline points="16 6 12 2 8 6" /><line x1="12" x2="12" y1="2" y2="15" /></svg>
                  Delen
                </span>
              </div>
            </div>
          </div>

          {/* Meta info below the preview */}
          {(item.targetAudience || item.notes) && (
            <div className="mt-4 space-y-2 text-xs text-muted-foreground rounded-lg border border-border/20 p-3">
              {item.targetAudience && (
                <div><span className="font-medium text-foreground/70">Doelgroep:</span> {item.targetAudience}</div>
              )}
              {item.notes && (
                <div><span className="font-medium text-foreground/70">Notities:</span> {item.notes}</div>
              )}
              {item.linkedinUrl && (
                <div><span className="font-medium text-foreground/70">LinkedIn:</span>{" "}
                  <a href={item.linkedinUrl} target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline">{item.linkedinUrl}</a>
                </div>
              )}
              {item.source && (
                <div><span className="font-medium text-foreground/70">Bron:</span> {item.source === "agent" ? "Agent (Scribe)" : "Handmatig"}</div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Actions bar */}
      <div className="flex items-center justify-between px-5 py-3 border-t border-border/30 bg-card/30">
        <div className="flex gap-2">
          {transitions.map((t) => (
            <Button
              key={t.status}
              size="sm"
              variant="outline"
              onClick={() => onStatusChange(t.status)}
              className="text-xs"
            >
              {t.label}
            </Button>
          ))}
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={onEdit} className="text-xs">
            Bewerken
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={onDelete}
            className="text-xs text-red-400 hover:text-red-300 hover:border-red-500/40"
          >
            Verwijderen
          </Button>
        </div>
      </div>
    </Card>
  );
}

// --- Kanban Board ---

function ContentBoard({
  items,
  onPreview,
  onStatusChange,
  onDelete,
}: {
  items: ContentData[] | undefined;
  onPreview: (item: ContentData) => void;
  onStatusChange: (id: string, status: ContentStatus) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  if (!items) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {BOARD_COLUMNS.map((col) => (
          <div key={col} className="h-96 rounded-lg bg-card animate-pulse border border-border/30" />
        ))}
      </div>
    );
  }

  const grouped = BOARD_COLUMNS.reduce(
    (acc, status) => {
      acc[status] = items.filter((c) => c.status === status);
      return acc;
    },
    {} as Record<ContentStatus, ContentData[]>
  );

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-start">
      {BOARD_COLUMNS.map((status) => {
        const conf = STATUS_CONFIG[status];
        const columnItems = grouped[status] || [];

        return (
          <div key={status} className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <div className={`h-2.5 w-2.5 rounded-full ${conf.dot}`} />
                <span className={`text-sm font-semibold ${conf.color}`}>{conf.label}</span>
              </div>
              <span className="text-xs text-muted-foreground bg-accent/50 rounded-full px-2 py-0.5">
                {columnItems.length}
              </span>
            </div>

            <div className="space-y-2 min-h-[200px] rounded-lg border border-border/20 bg-card/30 p-2">
              {columnItems.length === 0 ? (
                <div className="flex items-center justify-center h-[180px]">
                  <p className="text-xs text-muted-foreground/40">Geen content</p>
                </div>
              ) : (
                columnItems.map((item) => (
                  <ContentCard
                    key={item._id}
                    item={item}
                    onPreview={() => onPreview(item)}
                    onStatusChange={onStatusChange}
                    onDelete={onDelete}
                  />
                ))
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// --- Kanban Card (improved) ---

function ContentCard({
  item,
  onPreview,
  onStatusChange,
  onDelete,
}: {
  item: ContentData;
  onPreview: () => void;
  onStatusChange: (id: string, status: ContentStatus) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const pillarConf = PILLAR_CONFIG[item.pillar];

  const transitions: { label: string; status: ContentStatus }[] = [];
  if (item.status === "draft") transitions.push({ label: "Review", status: "review" });
  if (item.status === "review") transitions.push({ label: "Inplannen", status: "scheduled" });
  if (item.status === "scheduled") transitions.push({ label: "Gepubliceerd", status: "published" });
  if (item.status !== "draft") transitions.push({ label: "Concept", status: "draft" });

  // Show body preview (first ~100 chars), fallback to hook
  const bodyPreview = item.body
    ? item.body.length > 120 ? item.body.slice(0, 120) + "..." : item.body
    : item.hook || "";

  return (
    <div
      className="group rounded-lg border border-border/40 bg-card overflow-hidden transition-all hover:border-violet-500/30 hover:shadow-[0_0_12px_rgba(139,92,246,0.1)] cursor-pointer"
      onClick={onPreview}
    >
      {/* Media thumbnail */}
      {item.mediaUrl && (
        <div className="relative">
          {item.mediaType === "video" ? (
            <div className="h-28 bg-black/30 flex items-center justify-center">
              <svg className="h-8 w-8 text-white/60" fill="currentColor" viewBox="0 0 24 24">
                <path d="M8 5v14l11-7z" />
              </svg>
            </div>
          ) : (
            <img src={item.mediaUrl} alt="" className="w-full h-28 object-cover" />
          )}
        </div>
      )}

      <div className="p-3 space-y-2">
        {/* Pillar + date */}
        <div className="flex items-center justify-between">
          <Badge className={`text-[10px] border ${pillarConf.bg} ${pillarConf.color}`}>
            {pillarConf.label}
          </Badge>
          {item.plannedDate && (
            <span className="text-[10px] text-muted-foreground font-mono">{item.plannedDate}</span>
          )}
        </div>

        {/* Title */}
        <p className={`text-sm font-semibold leading-snug ${
          item.status === "published" ? "text-muted-foreground" : ""
        }`}>
          {item.title}
        </p>

        {/* Body preview */}
        {bodyPreview && (
          <p className="text-xs text-muted-foreground/80 leading-relaxed line-clamp-4">
            {bodyPreview}
          </p>
        )}

        {/* Hashtags */}
        {item.hashtags && item.hashtags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {item.hashtags.slice(0, 4).map((tag) => (
              <span key={tag} className="text-[10px] text-cyan-400/70">#{tag}</span>
            ))}
            {item.hashtags.length > 4 && (
              <span className="text-[10px] text-muted-foreground/40">+{item.hashtags.length - 4}</span>
            )}
          </div>
        )}

        {/* Source badge */}
        {item.source === "agent" && (
          <Badge variant="outline" className="text-[9px] px-1.5 py-0 text-violet-400/60 border-violet-500/20">
            Scribe
          </Badge>
        )}

        {/* Actions (visible on hover) */}
        <div
          className="flex gap-1 pt-1.5 opacity-0 group-hover:opacity-100 transition-opacity border-t border-border/20"
          onClick={(e) => e.stopPropagation()}
        >
          {transitions.map((t) => (
            <button
              key={t.status}
              onClick={() => onStatusChange(item._id, t.status)}
              className="flex-1 text-[10px] py-1 rounded text-muted-foreground hover:text-foreground hover:bg-accent/50 transition-colors"
            >
              {t.label}
            </button>
          ))}
          <button
            onClick={() => onDelete(item._id)}
            className="px-2 py-1 rounded text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors"
            title="Verwijderen"
          >
            <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}

// --- List Row ---

function ContentRow({
  item,
  isEditing,
  onPreview,
  onEdit,
  onStatusChange,
  onUpdate,
  onDelete,
  generateUploadUrl,
  onRemoveMedia,
}: {
  item: ContentData;
  isEditing: boolean;
  onPreview: () => void;
  onEdit: () => void;
  onStatusChange: (status: ContentStatus) => Promise<void>;
  onUpdate: (data: Record<string, unknown>) => Promise<void>;
  onDelete: () => Promise<void>;
  generateUploadUrl: () => Promise<string>;
  onRemoveMedia: () => Promise<void>;
}) {
  const statusConf = STATUS_CONFIG[item.status];
  const pillarConf = PILLAR_CONFIG[item.pillar];

  const nextStatus: Record<ContentStatus, ContentStatus> = {
    draft: "review",
    review: "scheduled",
    scheduled: "published",
    published: "draft",
  };

  return (
    <div className="group">
      <div
        className={`flex items-center gap-4 rounded-lg border bg-card px-4 py-3 transition-all hover:border-violet-500/30 ${
          item.status === "published" ? "opacity-60" : ""
        }`}
      >
        {/* Status toggle */}
        <button
          onClick={() => onStatusChange(nextStatus[item.status])}
          className={`flex-shrink-0 h-5 w-5 rounded-full border-2 transition-all ${
            item.status === "published"
              ? "bg-emerald-500 border-emerald-500"
              : item.status === "scheduled"
                ? "border-violet-500 bg-violet-500/30"
                : item.status === "review"
                  ? "border-amber-500 bg-amber-500/30"
                  : "border-muted-foreground/40 hover:border-violet-400"
          }`}
          title={`${statusConf.label} → ${STATUS_CONFIG[nextStatus[item.status]].label}`}
        >
          {item.status === "published" && (
            <svg className="h-full w-full text-white p-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
              <path d="M5 13l4 4L19 7" />
            </svg>
          )}
        </button>

        {/* Media thumbnail */}
        {item.mediaUrl && (
          <div className="flex-shrink-0 h-10 w-10 rounded overflow-hidden border border-border/30">
            {item.mediaType === "video" ? (
              <div className="h-full w-full bg-black/30 flex items-center justify-center">
                <svg className="h-4 w-4 text-white/60" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
              </div>
            ) : (
              <img src={item.mediaUrl} alt="" className="h-full w-full object-cover" />
            )}
          </div>
        )}

        {/* Pillar badge */}
        <Badge className={`text-[10px] border flex-shrink-0 ${pillarConf.bg} ${pillarConf.color}`}>
          {pillarConf.label}
        </Badge>

        {/* Content (clickable for preview) */}
        <div className="flex-1 min-w-0 cursor-pointer" onClick={onPreview}>
          <div className="flex items-center gap-2">
            <span className={`text-sm font-medium ${item.status === "published" ? "text-muted-foreground" : ""}`}>
              {item.title}
            </span>
            {item.hashtags?.slice(0, 3).map((tag) => (
              <Badge key={tag} variant="outline" className="text-[10px] px-1.5 py-0">#{tag}</Badge>
            ))}
          </div>
          {item.hook && (
            <p className="text-xs text-muted-foreground truncate mt-0.5 italic">{item.hook}</p>
          )}
        </div>

        {/* Meta */}
        <div className="flex items-center gap-3 flex-shrink-0">
          {item.source === "agent" && (
            <Badge variant="outline" className="text-[10px] text-violet-400/60 border-violet-500/20">Scribe</Badge>
          )}
          {item.plannedDate && (
            <span className="text-xs text-muted-foreground font-mono">{item.plannedDate}</span>
          )}
          <Badge className={`text-[10px] border ${statusConf.bg} ${statusConf.color}`}>{statusConf.label}</Badge>

          <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={onEdit}
              className="p-1 rounded hover:bg-accent/50 text-muted-foreground hover:text-foreground"
              title="Bewerken"
            >
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
                <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
              </svg>
            </button>
            <button
              onClick={onDelete}
              className="p-1 rounded hover:bg-red-500/20 text-muted-foreground hover:text-red-400"
              title="Verwijderen"
            >
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {isEditing && (
        <EditContentForm
          item={item}
          generateUploadUrl={generateUploadUrl}
          onRemoveMedia={onRemoveMedia}
          onSubmit={onUpdate}
          onCancel={onEdit}
        />
      )}
    </div>
  );
}

// --- Media Upload Component ---

function MediaUpload({
  currentMediaUrl,
  currentMediaType,
  generateUploadUrl,
  onUploaded,
  onRemove,
}: {
  currentMediaUrl?: string | null;
  currentMediaType?: MediaType;
  generateUploadUrl: () => Promise<string>;
  onUploaded: (storageId: string, mediaType: MediaType) => void;
  onRemove?: () => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const handleFile = async (file: File) => {
    const isImage = file.type.startsWith("image/");
    const isVideo = file.type.startsWith("video/");
    if (!isImage && !isVideo) return;

    setUploading(true);
    try {
      const uploadUrl = await generateUploadUrl();
      const result = await fetch(uploadUrl, {
        method: "POST",
        headers: { "Content-Type": file.type },
        body: file,
      });
      const { storageId } = await result.json();
      onUploaded(storageId, isVideo ? "video" : "image");
    } finally {
      setUploading(false);
    }
  };

  if (currentMediaUrl) {
    return (
      <div className="relative rounded-md border border-border overflow-hidden">
        {currentMediaType === "video" ? (
          <video src={currentMediaUrl} className="w-full max-h-40 object-contain bg-black/20" />
        ) : (
          <img src={currentMediaUrl} alt="" className="w-full max-h-40 object-cover" />
        )}
        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="absolute top-1 right-1 p-1 rounded-full bg-black/60 text-white hover:bg-red-600 transition-colors"
          >
            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      className={`rounded-md border-2 border-dashed transition-colors cursor-pointer px-4 py-6 text-center ${
        dragOver ? "border-violet-500 bg-violet-500/10" : "border-border hover:border-violet-500/50"
      }`}
      onClick={() => fileInputRef.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        const file = e.dataTransfer.files[0];
        if (file) handleFile(file);
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
        }}
      />
      {uploading ? (
        <p className="text-xs text-violet-400">Uploaden...</p>
      ) : (
        <div className="space-y-1">
          <svg className="h-6 w-6 mx-auto text-muted-foreground/40" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          <p className="text-xs text-muted-foreground">Klik of sleep een foto/video</p>
        </div>
      )}
    </div>
  );
}

// --- Create Form ---

function CreateContentForm({
  generateUploadUrl,
  onSubmit,
  onCancel,
}: {
  generateUploadUrl: () => Promise<string>;
  onSubmit: (data: {
    title: string;
    body?: string;
    hook?: string;
    pillar?: ContentPillar;
    targetAudience?: string;
    plannedDate?: string;
    hashtags?: string[];
    notes?: string;
    mediaStorageId?: any;
    mediaType?: MediaType;
  }) => Promise<void>;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [hook, setHook] = useState("");
  const [pillar, setPillar] = useState<ContentPillar>("klantverhalen");
  const [targetAudience, setTargetAudience] = useState("");
  const [plannedDate, setPlannedDate] = useState("");
  const [hashtagsInput, setHashtagsInput] = useState("");
  const [notes, setNotes] = useState("");
  const [mediaStorageId, setMediaStorageId] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<MediaType | null>(null);
  const [mediaPreviewUrl, setMediaPreviewUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    await onSubmit({
      title: title.trim(),
      body: body.trim() || undefined,
      hook: hook.trim() || undefined,
      pillar,
      targetAudience: targetAudience.trim() || undefined,
      plannedDate: plannedDate || undefined,
      hashtags: hashtagsInput.trim()
        ? hashtagsInput.split(",").map((t) => t.trim().replace(/^#/, "")).filter(Boolean)
        : undefined,
      notes: notes.trim() || undefined,
      mediaStorageId: mediaStorageId || undefined,
      mediaType: mediaType || undefined,
    });
    setSubmitting(false);
  };

  return (
    <Card className="border-violet-500/30">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm text-violet-400">Nieuw content item</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <label className="text-xs text-muted-foreground">Titel *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full mt-1 rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
                placeholder="Titel van het bericht"
                autoFocus
              />
            </div>
            <div className="md:col-span-2">
              <label className="text-xs text-muted-foreground">Inhoud</label>
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="w-full mt-1 rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500 min-h-[120px]"
                placeholder="De volledige post tekst..."
                rows={5}
              />
            </div>
            <div className="md:col-span-2">
              <label className="text-xs text-muted-foreground">Hook</label>
              <textarea
                value={hook}
                onChange={(e) => setHook(e.target.value)}
                className="w-full mt-1 rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
                placeholder="De eerste 2 regels die aandacht trekken..."
                rows={2}
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Pillar</label>
              <select
                value={pillar}
                onChange={(e) => setPillar(e.target.value as ContentPillar)}
                className="w-full mt-1 rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-violet-500 focus:outline-none"
              >
                <option value="klantverhalen">Klantverhalen</option>
                <option value="ai_ontdekkingen">AI Ontdekkingen</option>
                <option value="team_innovation">Team Innovation</option>
                <option value="hot_takes">Hot Takes</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Doelgroep</label>
              <input
                type="text"
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                className="w-full mt-1 rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-violet-500 focus:outline-none"
                placeholder="bijv. asset managers, tech leads"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Publicatiedatum</label>
              <input
                type="date"
                value={plannedDate}
                onChange={(e) => setPlannedDate(e.target.value)}
                className="w-full mt-1 rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-violet-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Hashtags (komma-gescheiden)</label>
              <input
                type="text"
                value={hashtagsInput}
                onChange={(e) => setHashtagsInput(e.target.value)}
                className="w-full mt-1 rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-violet-500 focus:outline-none"
                placeholder="AI, assetmanagement, maintenance"
              />
            </div>
            <div className="md:col-span-2">
              <label className="text-xs text-muted-foreground">Media (foto/video)</label>
              <div className="mt-1">
                <MediaUpload
                  currentMediaUrl={mediaPreviewUrl}
                  currentMediaType={mediaType || undefined}
                  generateUploadUrl={generateUploadUrl}
                  onUploaded={(storageId, type) => {
                    setMediaStorageId(storageId);
                    setMediaType(type);
                    // Create a temporary preview — the real URL comes from Convex after save
                    setMediaPreviewUrl("uploaded");
                  }}
                  onRemove={() => {
                    setMediaStorageId(null);
                    setMediaType(null);
                    setMediaPreviewUrl(null);
                  }}
                />
                {mediaStorageId && !mediaPreviewUrl?.startsWith("http") && (
                  <p className="text-[10px] text-emerald-400 mt-1">Media ge-upload — wordt zichtbaar na opslaan</p>
                )}
              </div>
            </div>
            <div className="md:col-span-2">
              <label className="text-xs text-muted-foreground">Notities</label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full mt-1 rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
                placeholder="Interne notities, context..."
                rows={2}
              />
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <Button type="button" variant="ghost" onClick={onCancel}>Annuleren</Button>
            <Button
              type="submit"
              disabled={!title.trim() || submitting}
              className="bg-violet-600 hover:bg-violet-500 text-white"
            >
              {submitting ? "Opslaan..." : "Aanmaken"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

// --- Edit Form ---

function EditContentForm({
  item,
  generateUploadUrl,
  onRemoveMedia,
  onSubmit,
  onCancel,
}: {
  item: ContentData;
  generateUploadUrl: () => Promise<string>;
  onRemoveMedia: () => Promise<void>;
  onSubmit: (data: Record<string, unknown>) => Promise<void>;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(item.title);
  const [body, setBody] = useState(item.body || "");
  const [hook, setHook] = useState(item.hook || "");
  const [pillar, setPillar] = useState<ContentPillar>(item.pillar);
  const [status, setStatus] = useState<ContentStatus>(item.status);
  const [targetAudience, setTargetAudience] = useState(item.targetAudience || "");
  const [plannedDate, setPlannedDate] = useState(item.plannedDate || "");
  const [hashtagsInput, setHashtagsInput] = useState(item.hashtags?.join(", ") || "");
  const [linkedinUrl, setLinkedinUrl] = useState(item.linkedinUrl || "");
  const [notes, setNotes] = useState(item.notes || "");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    await onSubmit({
      title: title.trim(),
      body: body.trim() || undefined,
      hook: hook.trim() || undefined,
      pillar,
      status,
      targetAudience: targetAudience.trim() || undefined,
      plannedDate: plannedDate || undefined,
      hashtags: hashtagsInput.trim()
        ? hashtagsInput.split(",").map((t) => t.trim().replace(/^#/, "")).filter(Boolean)
        : undefined,
      linkedinUrl: linkedinUrl.trim() || undefined,
      notes: notes.trim() || undefined,
    });
    setSubmitting(false);
  };

  return (
    <div className="ml-9 mt-1 rounded-lg border border-border/50 bg-card/50 p-4">
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid gap-3 md:grid-cols-2">
          <div className="md:col-span-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm focus:border-violet-500 focus:outline-none"
              placeholder="Titel"
            />
          </div>
          <div className="md:col-span-2">
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm focus:border-violet-500 focus:outline-none min-h-[100px]"
              rows={4}
              placeholder="Inhoud..."
            />
          </div>
          <div className="md:col-span-2">
            <textarea
              value={hook}
              onChange={(e) => setHook(e.target.value)}
              className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm focus:border-violet-500 focus:outline-none"
              rows={2}
              placeholder="Hook..."
            />
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as ContentStatus)}
            className="rounded-md border border-border bg-background px-3 py-1.5 text-sm"
          >
            <option value="draft">Concept</option>
            <option value="review">Review</option>
            <option value="scheduled">Ingepland</option>
            <option value="published">Gepubliceerd</option>
          </select>
          <select
            value={pillar}
            onChange={(e) => setPillar(e.target.value as ContentPillar)}
            className="rounded-md border border-border bg-background px-3 py-1.5 text-sm"
          >
            <option value="klantverhalen">Klantverhalen</option>
            <option value="ai_ontdekkingen">AI Ontdekkingen</option>
            <option value="team_innovation">Team Innovation</option>
            <option value="hot_takes">Hot Takes</option>
          </select>
          <input
            type="text"
            value={targetAudience}
            onChange={(e) => setTargetAudience(e.target.value)}
            className="rounded-md border border-border bg-background px-3 py-1.5 text-sm"
            placeholder="Doelgroep"
          />
          <input
            type="date"
            value={plannedDate}
            onChange={(e) => setPlannedDate(e.target.value)}
            className="rounded-md border border-border bg-background px-3 py-1.5 text-sm"
          />
          <input
            type="text"
            value={hashtagsInput}
            onChange={(e) => setHashtagsInput(e.target.value)}
            className="rounded-md border border-border bg-background px-3 py-1.5 text-sm"
            placeholder="Hashtags (komma-gescheiden)"
          />
          <input
            type="text"
            value={linkedinUrl}
            onChange={(e) => setLinkedinUrl(e.target.value)}
            className="rounded-md border border-border bg-background px-3 py-1.5 text-sm"
            placeholder="LinkedIn URL"
          />
          {/* Media upload in edit form */}
          <div className="md:col-span-2">
            <label className="text-xs text-muted-foreground mb-1 block">Media</label>
            <MediaUpload
              currentMediaUrl={item.mediaUrl || undefined}
              currentMediaType={item.mediaType}
              generateUploadUrl={generateUploadUrl}
              onUploaded={async (storageId, type) => {
                // Save media immediately via update
                await onSubmit({ mediaStorageId: storageId, mediaType: type });
              }}
              onRemove={onRemoveMedia}
            />
          </div>
          <div className="md:col-span-2">
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm focus:border-violet-500 focus:outline-none"
              rows={2}
              placeholder="Notities..."
            />
          </div>
        </div>
        <div className="flex gap-2 justify-end">
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>Annuleren</Button>
          <Button
            type="submit"
            size="sm"
            disabled={!title.trim() || submitting}
            className="bg-violet-600 hover:bg-violet-500 text-white"
          >
            {submitting ? "..." : "Opslaan"}
          </Button>
        </div>
      </form>
    </div>
  );
}

// --- Stats ---

function StatCard({ label, value, color }: { label: string; value: number; color?: string }) {
  return (
    <div className="rounded-lg border border-border/30 bg-card px-4 py-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`text-2xl font-bold ${color || "text-foreground"}`}>{value}</p>
    </div>
  );
}
