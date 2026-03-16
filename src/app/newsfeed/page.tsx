"use client";

import { useState, useMemo } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useConvexReady } from "../providers";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type Relevance = "high" | "medium" | "low";
type SourceType = "rss" | "search" | "x";
type FeedCategory = "ai" | "eam" | "enterprise" | "tech" | "general";
type FilterTab = "unread" | "all" | "high" | "rss" | "search";

const RELEVANCE_CONFIG: Record<Relevance, { label: string; color: string; bg: string; dot: string }> = {
  high: { label: "Hoog", color: "text-red-400", bg: "bg-red-500/20 border-red-500/40", dot: "bg-red-500" },
  medium: { label: "Midden", color: "text-amber-400", bg: "bg-amber-500/20 border-amber-500/40", dot: "bg-amber-500" },
  low: { label: "Laag", color: "text-green-400", bg: "bg-green-500/20 border-green-500/40", dot: "bg-green-500" },
};

const SOURCE_TYPE_CONFIG: Record<SourceType, { label: string; icon: string; color: string; bg: string }> = {
  rss: { label: "RSS", icon: "\u{1F4E1}", color: "text-cyan-400", bg: "bg-cyan-500/20" },
  search: { label: "Search", icon: "\u{1F50D}", color: "text-violet-400", bg: "bg-violet-500/20" },
  x: { label: "X", icon: "\u{1D54F}", color: "text-neutral-400", bg: "bg-neutral-500/20" },
};

const CATEGORY_CONFIG: Record<FeedCategory, { label: string; color: string }> = {
  ai: { label: "AI", color: "text-violet-400" },
  eam: { label: "EAM", color: "text-blue-400" },
  enterprise: { label: "Enterprise", color: "text-cyan-400" },
  tech: { label: "Tech", color: "text-emerald-400" },
  general: { label: "Algemeen", color: "text-neutral-400" },
};

const FILTER_LABELS: Record<FilterTab, string> = {
  unread: "Ongelezen",
  all: "Alles",
  high: "Hoog",
  rss: "RSS",
  search: "Search",
};

interface NewsItemData {
  _id: string;
  _creationTime: number;
  title: string;
  summary?: string;
  analysis?: string;
  sourceUrl?: string;
  sourceName?: string;
  sourceType: SourceType;
  relevance: Relevance;
  topic?: string;
  tags?: string[];
  articleDate?: string;
  read: boolean;
  digestId?: string;
}

interface DigestData {
  _id: string;
  _creationTime: number;
  date: string;
  summary?: string;
  highlights?: string[];
}

interface FeedData {
  _id: string;
  _creationTime: number;
  name: string;
  url: string;
  category: string;
  enabled: boolean;
}

export default function NewsfeedPage() {
  const convexReady = useConvexReady();

  if (!convexReady) {
    return (
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-400 via-violet-400 to-purple-400 bg-clip-text text-transparent">
            Newsfeed
          </h1>
          <p className="text-muted-foreground text-sm">Scout&apos;s research — RSS &amp; web discovery</p>
        </div>
        <Card className="border-amber-500/30">
          <CardContent className="py-8 text-center space-y-4">
            <p className="text-4xl">&#9881;</p>
            <h2 className="text-lg font-semibold text-amber-400">Convex nog niet geconfigureerd</h2>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              Run <code className="bg-accent px-2 py-0.5 rounded text-xs font-mono">npx convex dev</code> in de{" "}
              <code className="bg-accent px-2 py-0.5 rounded text-xs font-mono">mission-control/</code> directory
              om Convex te koppelen. Dit zet automatisch{" "}
              <code className="bg-accent px-2 py-0.5 rounded text-xs font-mono">NEXT_PUBLIC_CONVEX_URL</code> in je .env.local.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <NewsfeedContent />;
}

function NewsfeedContent() {
  const [filterTab, setFilterTab] = useState<FilterTab>("unread");
  const [topicFilter, setTopicFilter] = useState<string | null>(null);
  const [showFeedManager, setShowFeedManager] = useState(false);

  const stats = useQuery(api.newsfeed.stats);
  const digests = useQuery(api.newsfeed.listDigests, { limit: 30 });
  const allItems = useQuery(api.newsfeed.listNewsItems, {
    unreadOnly: filterTab === "unread" ? true : undefined,
    topic: topicFilter ?? undefined,
  });

  // Client-side filtering for relevance and sourceType
  const items = allItems?.filter((item) => {
    if (filterTab === "high" && item.relevance !== "high") return false;
    if (filterTab === "rss" && item.sourceType !== "rss") return false;
    if (filterTab === "search" && item.sourceType !== "search") return false;
    return true;
  });
  const feeds = useQuery(api.newsfeed.listFeeds, {});

  const createFeed = useMutation(api.newsfeed.createFeed);
  const updateFeed = useMutation(api.newsfeed.updateFeed);
  const removeFeed = useMutation(api.newsfeed.removeFeed);
  const markRead = useMutation(api.newsfeed.markRead);
  const markAllRead = useMutation(api.newsfeed.markAllRead);

  // Group items by digestId
  const groupedByDigest = useMemo(() => {
    if (!items || !digests) return null;

    const digestMap = new Map<string, DigestData>();
    for (const d of digests) {
      digestMap.set(d._id, d);
    }

    const groups: { digest: DigestData | null; items: NewsItemData[] }[] = [];
    const itemsByDigest = new Map<string, NewsItemData[]>();
    const looseItems: NewsItemData[] = [];

    for (const item of items) {
      if (item.digestId) {
        const existing = itemsByDigest.get(item.digestId) || [];
        existing.push(item);
        itemsByDigest.set(item.digestId, existing);
      } else {
        looseItems.push(item);
      }
    }

    // Sort digests by date (newest first)
    const sortedDigests = [...digests].sort((a, b) => {
      if (a.date > b.date) return -1;
      if (a.date < b.date) return 1;
      return 0;
    });

    for (const digest of sortedDigests) {
      const digestItems = itemsByDigest.get(digest._id);
      if (digestItems && digestItems.length > 0) {
        // Sort items within digest by relevance (high first)
        const relevanceOrder: Record<Relevance, number> = { high: 0, medium: 1, low: 2 };
        digestItems.sort((a, b) => relevanceOrder[a.relevance] - relevanceOrder[b.relevance]);
        groups.push({ digest, items: digestItems });
      }
    }

    if (looseItems.length > 0) {
      const relevanceOrder: Record<Relevance, number> = { high: 0, medium: 1, low: 2 };
      looseItems.sort((a, b) => relevanceOrder[a.relevance] - relevanceOrder[b.relevance]);
      groups.push({ digest: null, items: looseItems });
    }

    return groups;
  }, [items, digests]);

  // Collect unique topics for filter
  const allTopics = useMemo(() => {
    if (!items) return [];
    const topics = new Set<string>();
    for (const item of items) {
      if (item.topic) topics.add(item.topic);
    }
    return [...topics].sort();
  }, [items]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-400 via-violet-400 to-purple-400 bg-clip-text text-transparent">
            Newsfeed
          </h1>
          <p className="text-muted-foreground text-sm">
            Scout&apos;s research — RSS &amp; web discovery
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            onClick={() => setShowFeedManager(!showFeedManager)}
            variant={showFeedManager ? "outline" : "default"}
            className={showFeedManager ? "" : "bg-violet-600 hover:bg-violet-500 text-white"}
          >
            <svg
              className="h-4 w-4 mr-2"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              {showFeedManager ? (
                <path d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path d="M12 5v14M5 12h14" />
              )}
            </svg>
            {showFeedManager ? "Sluiten" : "Bron toevoegen"}
          </Button>
        </div>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          <StatCard label="Ongelezen" value={stats.unread} color="text-blue-400" />
          <StatCard label="Hoog" value={stats.highRelevance} color="text-red-400" />
          <StatCard label="RSS items" value={stats.fromRss} color="text-cyan-400" />
          <StatCard label="Search items" value={stats.fromSearch} color="text-violet-400" />
          <StatCard label="Bronnen" value={stats.activeFeeds} />
        </div>
      )}

      {/* Filter bar */}
      <div className="flex items-center gap-2 flex-wrap">
        {(["unread", "all", "high", "rss", "search"] as FilterTab[]).map((tab) => (
          <button
            key={tab}
            onClick={() => setFilterTab(tab)}
            className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
              filterTab === tab
                ? "bg-violet-500/20 text-violet-300 border border-violet-500/40"
                : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
            }`}
          >
            {FILTER_LABELS[tab]}
          </button>
        ))}

        {allTopics.length > 0 && (
          <>
            <div className="w-px h-5 bg-border/50 mx-1" />
            <button
              onClick={() => setTopicFilter(null)}
              className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                topicFilter === null
                  ? "bg-violet-500/20 text-violet-300 border border-violet-500/40"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
              }`}
            >
              Alle topics
            </button>
            {allTopics.map((topic) => (
              <button
                key={topic}
                onClick={() => setTopicFilter(topic)}
                className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                  topicFilter === topic
                    ? "bg-violet-500/20 text-violet-300 border border-violet-500/40"
                    : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
                }`}
              >
                {topic}
              </button>
            ))}
          </>
        )}
      </div>

      {/* Feed management section */}
      {showFeedManager && (
        <FeedManager
          feeds={feeds as any}
          onCreateFeed={async (data) => {
            await createFeed(data);
          }}
          onUpdateFeed={async (id, data) => {
            await updateFeed({ id: id as any, ...data });
          }}
          onRemoveFeed={async (id) => {
            await removeFeed({ id: id as any });
          }}
        />
      )}

      {/* Digests / content */}
      {groupedByDigest === null ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-32 rounded-lg bg-card animate-pulse border border-border/30"
            />
          ))}
        </div>
      ) : groupedByDigest.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">Geen nieuws gevonden</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-8">
          {groupedByDigest.map((group, idx) => (
            <DigestGroup
              key={group.digest?._id ?? `loose-${idx}`}
              digest={group.digest}
              items={group.items}
              onMarkRead={async (itemId) => {
                await markRead({ id: itemId as any, read: true });
              }}
              onMarkAllRead={async (digestId) => {
                await markAllRead({ digestId: digestId as any });
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// --- Sub-components ---

function StatCard({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color?: string;
}) {
  return (
    <div className="rounded-lg border border-border/30 bg-card px-4 py-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`text-2xl font-bold ${color || "text-foreground"}`}>
        {value}
      </p>
    </div>
  );
}

function formatDigestDate(dateStr: string): string {
  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().slice(0, 10);

  const date = new Date(dateStr + "T00:00:00");
  const day = date.getDate();
  const months = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
  const month = months[date.getMonth()];
  const year = date.getFullYear();
  const formatted = `${day} ${month} ${year}`;

  if (dateStr === todayStr) return `Vandaag \u2014 ${formatted}`;
  if (dateStr === yesterdayStr) return `Gisteren \u2014 ${formatted}`;
  return formatted;
}

function DigestGroup({
  digest,
  items,
  onMarkRead,
  onMarkAllRead,
}: {
  digest: DigestData | null;
  items: NewsItemData[];
  onMarkRead: (itemId: string) => Promise<void>;
  onMarkAllRead: (digestId?: string) => Promise<void>;
}) {
  const unreadCount = items.filter((i) => !i.read).length;

  return (
    <div className="space-y-4">
      {/* Date header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold">
            {digest ? formatDigestDate(digest.date) : "Losse items"}
          </h2>
          {digest?.summary && (
            <p className="text-sm text-muted-foreground mt-1">{digest.summary}</p>
          )}
        </div>
        {unreadCount > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onMarkAllRead(digest?._id)}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            <svg
              className="h-3.5 w-3.5 mr-1.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path d="M9 12l2 2 4-4" />
              <path d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Alles gelezen ({unreadCount})
          </Button>
        )}
      </div>

      {/* Highlights */}
      {digest?.highlights && digest.highlights.length > 0 && (
        <div className="rounded-lg border border-border/30 bg-card/50 px-4 py-3">
          <p className="text-xs text-muted-foreground mb-2 font-medium">Highlights</p>
          <ul className="space-y-1">
            {digest.highlights.map((h, i) => (
              <li key={i} className="text-sm text-foreground/80 flex items-start gap-2">
                <span className="text-violet-400 mt-0.5 flex-shrink-0">&bull;</span>
                <span>{h}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* News items */}
      <div className="space-y-2">
        {items.map((item) => (
          <NewsItemCard
            key={item._id}
            item={item}
            onToggleRead={() => onMarkRead(item._id)}
          />
        ))}
      </div>
    </div>
  );
}

function NewsItemCard({
  item,
  onToggleRead,
}: {
  item: NewsItemData;
  onToggleRead: () => Promise<void>;
}) {
  const relevanceConf = RELEVANCE_CONFIG[item.relevance];
  const sourceConf = SOURCE_TYPE_CONFIG[item.sourceType];

  return (
    <div
      className={`group flex gap-4 rounded-lg border bg-card px-4 py-3 transition-all hover:border-violet-500/30 ${
        item.read ? "opacity-60" : ""
      }`}
    >
      {/* Read toggle */}
      <button
        onClick={onToggleRead}
        className={`flex-shrink-0 h-5 w-5 rounded-full border-2 transition-all mt-0.5 ${
          item.read
            ? "bg-emerald-500 border-emerald-500"
            : "border-muted-foreground/40 hover:border-violet-400"
        }`}
        title={item.read ? "Markeer als ongelezen" : "Markeer als gelezen"}
      >
        {item.read && (
          <svg
            className="h-full w-full text-white p-0.5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={3}
          >
            <path d="M5 13l4 4L19 7" />
          </svg>
        )}
      </button>

      {/* Content */}
      <div className="flex-1 min-w-0 space-y-1.5">
        {/* Top row: source type icon + title */}
        <div className="flex items-start gap-2">
          <span className={`text-sm flex-shrink-0 ${sourceConf.color}`} title={sourceConf.label}>
            {sourceConf.icon}
          </span>
          <span className={`text-sm font-medium leading-snug ${item.read ? "text-muted-foreground" : ""}`}>
            {item.title}
          </span>
        </div>

        {/* Meta row: source name + topic + relevance */}
        <div className="flex items-center gap-2 flex-wrap">
          {item.sourceName && (
            <span className="text-xs text-muted-foreground">{item.sourceName}</span>
          )}
          {item.topic && (
            <Badge variant="outline" className="text-[10px] px-1.5 py-0">
              {item.topic}
            </Badge>
          )}
          <Badge
            className={`text-[10px] border ${relevanceConf.bg} ${relevanceConf.color}`}
          >
            {relevanceConf.label}
          </Badge>
          <Badge
            variant="outline"
            className={`text-[10px] px-1.5 py-0 ${sourceConf.color}`}
          >
            <span className={`inline-block w-1.5 h-1.5 rounded-full mr-1 ${sourceConf.bg}`} />
            {sourceConf.label}
          </Badge>
        </div>

        {/* Summary */}
        {item.summary && (
          <p className="text-sm text-foreground/80 line-clamp-3">{item.summary}</p>
        )}

        {/* Analysis */}
        {item.analysis && (
          <p className="text-sm text-muted-foreground italic">
            <span className="text-violet-400 not-italic">&rarr;</span> {item.analysis}
          </p>
        )}

        {/* Bottom row: date + tags + source link */}
        <div className="flex items-center gap-2 flex-wrap pt-1">
          {item.articleDate && (
            <span className="text-xs text-muted-foreground font-mono">{item.articleDate}</span>
          )}
          {item.tags?.map((tag) => (
            <Badge
              key={tag}
              variant="outline"
              className="text-[10px] px-1.5 py-0 text-muted-foreground"
            >
              {tag}
            </Badge>
          ))}
          {item.sourceUrl && (
            <a
              href={item.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="ml-auto text-xs text-violet-400 hover:text-violet-300 transition-colors flex items-center gap-1"
            >
              Bron
              <svg
                className="h-3 w-3"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path d="M7 17L17 7M17 7H7M17 7v10" />
              </svg>
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

function FeedManager({
  feeds,
  onCreateFeed,
  onUpdateFeed,
  onRemoveFeed,
}: {
  feeds: FeedData[] | undefined;
  onCreateFeed: (data: { name: string; url: string; category: FeedCategory }) => Promise<void>;
  onUpdateFeed: (id: string, data: { enabled?: boolean }) => Promise<void>;
  onRemoveFeed: (id: string) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [category, setCategory] = useState<FeedCategory>("general");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !url.trim()) return;
    setSubmitting(true);
    await onCreateFeed({
      name: name.trim(),
      url: url.trim(),
      category,
    });
    setName("");
    setUrl("");
    setCategory("general");
    setSubmitting(false);
  };

  return (
    <Card className="border-violet-500/30">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm text-violet-400">Bronnen beheren</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Add feed form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <label className="text-xs text-muted-foreground">Naam *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full mt-1 rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
                placeholder="Bijv. TechCrunch AI"
                autoFocus
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">URL *</label>
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="w-full mt-1 rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
                placeholder="https://feeds.example.com/rss"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Categorie</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as FeedCategory)}
                className="w-full mt-1 rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-violet-500 focus:outline-none"
              >
                <option value="ai">AI</option>
                <option value="eam">EAM</option>
                <option value="enterprise">Enterprise</option>
                <option value="tech">Tech</option>
                <option value="general">Algemeen</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={!name.trim() || !url.trim() || submitting}
              className="bg-violet-600 hover:bg-violet-500 text-white"
            >
              {submitting ? "Toevoegen..." : "Bron toevoegen"}
            </Button>
          </div>
        </form>

        {/* Existing feeds list */}
        {feeds === undefined ? (
          <div className="space-y-2">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="h-12 rounded-lg bg-card animate-pulse border border-border/30"
              />
            ))}
          </div>
        ) : feeds.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            Nog geen bronnen geconfigureerd
          </p>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground font-medium">
              Geconfigureerde bronnen ({feeds.length})
            </p>
            {feeds.map((feed) => (
              <FeedRow
                key={feed._id}
                feed={feed}
                onToggleEnabled={() =>
                  onUpdateFeed(feed._id, { enabled: !feed.enabled })
                }
                onDelete={() => onRemoveFeed(feed._id)}
              />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function FeedRow({
  feed,
  onToggleEnabled,
  onDelete,
}: {
  feed: FeedData;
  onToggleEnabled: () => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const catConf = CATEGORY_CONFIG[feed.category as FeedCategory] ?? CATEGORY_CONFIG.general;

  return (
    <div
      className={`group flex items-center gap-3 rounded-lg border border-border/30 bg-card px-4 py-2.5 transition-all hover:border-violet-500/30 ${
        !feed.enabled ? "opacity-50" : ""
      }`}
    >
      {/* Enable/disable toggle */}
      <button
        onClick={onToggleEnabled}
        className={`flex-shrink-0 h-5 w-5 rounded-full border-2 transition-all ${
          feed.enabled
            ? "bg-emerald-500 border-emerald-500"
            : "border-muted-foreground/40 hover:border-violet-400"
        }`}
        title={feed.enabled ? "Uitschakelen" : "Inschakelen"}
      >
        {feed.enabled && (
          <svg
            className="h-full w-full text-white p-0.5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={3}
          >
            <path d="M5 13l4 4L19 7" />
          </svg>
        )}
      </button>

      {/* Feed info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium truncate">{feed.name}</span>
          <Badge
            variant="outline"
            className={`text-[10px] px-1.5 py-0 ${catConf.color}`}
          >
            {catConf.label}
          </Badge>
          {!feed.enabled && (
            <Badge
              variant="outline"
              className="text-[10px] px-1.5 py-0 text-neutral-400"
            >
              Uitgeschakeld
            </Badge>
          )}
        </div>
        <p className="text-xs text-muted-foreground truncate">{feed.url}</p>
      </div>

      {/* Delete button */}
      <button
        onClick={onDelete}
        className="flex-shrink-0 p-1 rounded opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-500/20 text-muted-foreground hover:text-red-400"
        title="Verwijderen"
      >
        <svg
          className="h-3.5 w-3.5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
        </svg>
      </button>
    </div>
  );
}
