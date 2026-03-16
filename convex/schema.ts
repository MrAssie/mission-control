import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  tasks: defineTable({
    name: v.string(),
    description: v.optional(v.string()),
    status: v.union(
      v.literal("open"),
      v.literal("in_progress"),
      v.literal("done"),
      v.literal("cancelled")
    ),
    priority: v.union(
      v.literal("high"),
      v.literal("medium"),
      v.literal("low")
    ),
    assignee: v.optional(v.string()), // "marten", agent id, or free text
    source: v.optional(v.string()), // "email", "meeting", "manual", "agent"
    agentId: v.optional(v.string()), // which agent created it
    dueDate: v.optional(v.string()), // ISO date string
    startedAt: v.optional(v.number()), // timestamp when first set to in_progress
    completedAt: v.optional(v.number()),
    sortOrder: v.optional(v.number()), // for custom drag ordering
    labels: v.optional(v.array(v.string())),
    notionUrl: v.optional(v.string()), // link to Notion if synced
    sourceUrl: v.optional(v.string()), // link to source (email, meeting notes, etc.)
    sourceDate: v.optional(v.string()), // when the source was received (e.g. email date), ISO datetime
    mediaStorageId: v.optional(v.id("_storage")), // attached image
    mediaType: v.optional(v.union(v.literal("image"), v.literal("video"))),
  })
    .index("by_status", ["status"])
    .index("by_priority", ["priority"])
    .index("by_assignee", ["assignee"])
    .index("by_due", ["dueDate"])
    .index("by_sort_order", ["sortOrder"]),

  content: defineTable({
    title: v.string(),
    body: v.optional(v.string()),
    pillar: v.union(
      v.literal("klantverhalen"),
      v.literal("ai_ontdekkingen"),
      v.literal("team_innovation"),
      v.literal("hot_takes")
    ),
    status: v.union(
      v.literal("draft"),
      v.literal("review"),
      v.literal("scheduled"),
      v.literal("published")
    ),
    hook: v.optional(v.string()),
    targetAudience: v.optional(v.string()),
    hashtags: v.optional(v.array(v.string())),
    plannedDate: v.optional(v.string()),
    publishedAt: v.optional(v.number()),
    agentId: v.optional(v.string()),
    source: v.optional(v.string()),
    linkedinUrl: v.optional(v.string()),
    notes: v.optional(v.string()),
    mediaStorageId: v.optional(v.id("_storage")),
    mediaType: v.optional(v.union(v.literal("image"), v.literal("video"))),
  })
    .index("by_status", ["status"])
    .index("by_pillar", ["pillar"])
    .index("by_planned_date", ["plannedDate"]),

  feeds: defineTable({
    name: v.string(),
    url: v.string(), // RSS feed URL
    category: v.string(), // "ai", "eam", "enterprise", "tech", etc.
    enabled: v.boolean(),
    lastCheckedAt: v.optional(v.number()),
  })
    .index("by_enabled", ["enabled"])
    .index("by_category", ["category"]),

  digests: defineTable({
    date: v.string(), // "YYYY-MM-DD"
    title: v.string(),
    summary: v.string(), // Scout's overall summary for the day
    highlights: v.optional(v.array(v.string())), // top takeaways
    itemCount: v.optional(v.number()),
    agentId: v.optional(v.string()),
  })
    .index("by_date", ["date"]),

  news_items: defineTable({
    digestId: v.optional(v.id("digests")),
    title: v.string(),
    summary: v.string(), // Dutch summary
    sourceUrl: v.string(),
    sourceName: v.string(),
    sourceType: v.union(v.literal("rss"), v.literal("search"), v.literal("x")),
    topic: v.string(), // "ai_agents", "eam", "llm", etc.
    relevance: v.union(
      v.literal("high"),
      v.literal("medium"),
      v.literal("low")
    ),
    analysis: v.optional(v.string()), // why relevant for Marten/Pontifexx
    articleDate: v.optional(v.string()), // when article was published
    tags: v.optional(v.array(v.string())),
    read: v.boolean(),
    agentId: v.optional(v.string()),
  })
    .index("by_digest", ["digestId"])
    .index("by_topic", ["topic"])
    .index("by_relevance", ["relevance"])
    .index("by_read", ["read"]),

  holdings: defineTable({
    ticker: v.string(),
    yahooTicker: v.string(),
    name: v.string(),
    isin: v.optional(v.string()),
    type: v.union(v.literal("stock"), v.literal("etf")),
    exchange: v.string(),
    currency: v.union(v.literal("USD"), v.literal("EUR")),
    quantity: v.number(),
    avgPrice: v.number(),
    notes: v.optional(v.string()),
  })
    .index("by_type", ["type"])
    .index("by_ticker", ["ticker"]),

  yield_alerts: defineTable({
    ticker: v.string(),
    holdingId: v.optional(v.id("holdings")),
    condition: v.union(
      v.literal("above"),
      v.literal("below"),
      v.literal("pct_change_up"),
      v.literal("pct_change_down")
    ),
    threshold: v.number(),
    enabled: v.boolean(),
    lastTriggered: v.optional(v.number()),
    message: v.optional(v.string()),
  })
    .index("by_ticker", ["ticker"])
    .index("by_enabled", ["enabled"]),
});
