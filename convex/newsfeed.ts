import { v } from "convex/values";
import { query, mutation } from "./_generated/server";

// --- Validators ---

const relevanceValidator = v.union(
  v.literal("high"),
  v.literal("medium"),
  v.literal("low")
);

const sourceTypeValidator = v.union(v.literal("rss"), v.literal("search"));

// --- Feed Queries & Mutations ---

export const listFeeds = query({
  args: { enabled: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    if (args.enabled !== undefined) {
      return await ctx.db
        .query("feeds")
        .withIndex("by_enabled", (q) => q.eq("enabled", args.enabled!))
        .collect();
    }
    return await ctx.db.query("feeds").collect();
  },
});

export const createFeed = mutation({
  args: {
    name: v.string(),
    url: v.string(),
    category: v.string(),
    enabled: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("feeds", {
      name: args.name,
      url: args.url,
      category: args.category,
      enabled: args.enabled ?? true,
    });
  },
});

export const updateFeed = mutation({
  args: {
    id: v.id("feeds"),
    name: v.optional(v.string()),
    url: v.optional(v.string()),
    category: v.optional(v.string()),
    enabled: v.optional(v.boolean()),
    lastCheckedAt: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { id, ...updates } = args;
    const existing = await ctx.db.get(id);
    if (!existing) throw new Error("Feed not found");
    const patch: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(updates)) {
      if (value !== undefined) patch[key] = value;
    }
    await ctx.db.patch(id, patch);
  },
});

export const removeFeed = mutation({
  args: { id: v.id("feeds") },
  handler: async (ctx, args) => {
    await ctx.db.delete(args.id);
  },
});

// --- Digest Queries & Mutations ---

export const listDigests = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const digests = await ctx.db
      .query("digests")
      .withIndex("by_date")
      .order("desc")
      .take(args.limit ?? 30);
    return digests;
  },
});

export const getDigest = query({
  args: { id: v.id("digests") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.id);
  },
});

export const createDigest = mutation({
  args: {
    date: v.string(),
    title: v.string(),
    summary: v.string(),
    highlights: v.optional(v.array(v.string())),
    itemCount: v.optional(v.number()),
    agentId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("digests", {
      date: args.date,
      title: args.title,
      summary: args.summary,
      highlights: args.highlights,
      itemCount: args.itemCount,
      agentId: args.agentId,
    });
  },
});

// --- News Item Queries & Mutations ---

export const listNewsItems = query({
  args: {
    digestId: v.optional(v.id("digests")),
    topic: v.optional(v.string()),
    unreadOnly: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    let items;

    if (args.digestId) {
      items = await ctx.db
        .query("news_items")
        .withIndex("by_digest", (q) => q.eq("digestId", args.digestId!))
        .collect();
    } else if (args.topic) {
      items = await ctx.db
        .query("news_items")
        .withIndex("by_topic", (q) => q.eq("topic", args.topic!))
        .collect();
    } else if (args.unreadOnly) {
      items = await ctx.db
        .query("news_items")
        .withIndex("by_read", (q) => q.eq("read", false))
        .collect();
    } else {
      items = await ctx.db.query("news_items").collect();
    }

    // Sort: high relevance first, then by creation time (newest first)
    const relevanceOrder = { high: 0, medium: 1, low: 2 };
    return items.sort((a, b) => {
      const relDiff = relevanceOrder[a.relevance] - relevanceOrder[b.relevance];
      if (relDiff !== 0) return relDiff;
      return b._creationTime - a._creationTime;
    });
  },
});

export const createNewsItem = mutation({
  args: {
    digestId: v.optional(v.id("digests")),
    title: v.string(),
    summary: v.string(),
    sourceUrl: v.string(),
    sourceName: v.string(),
    sourceType: sourceTypeValidator,
    topic: v.string(),
    relevance: relevanceValidator,
    analysis: v.optional(v.string()),
    articleDate: v.optional(v.string()),
    tags: v.optional(v.array(v.string())),
    agentId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("news_items", {
      digestId: args.digestId,
      title: args.title,
      summary: args.summary,
      sourceUrl: args.sourceUrl,
      sourceName: args.sourceName,
      sourceType: args.sourceType,
      topic: args.topic,
      relevance: args.relevance,
      analysis: args.analysis,
      articleDate: args.articleDate,
      tags: args.tags,
      read: false,
      agentId: args.agentId,
    });
  },
});

export const markRead = mutation({
  args: { id: v.id("news_items"), read: v.boolean() },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.id, { read: args.read });
  },
});

export const markAllRead = mutation({
  args: { digestId: v.optional(v.id("digests")) },
  handler: async (ctx, args) => {
    let items;
    if (args.digestId) {
      items = await ctx.db
        .query("news_items")
        .withIndex("by_digest", (q) => q.eq("digestId", args.digestId!))
        .collect();
    } else {
      items = await ctx.db
        .query("news_items")
        .withIndex("by_read", (q) => q.eq("read", false))
        .collect();
    }
    for (const item of items) {
      if (!item.read) {
        await ctx.db.patch(item._id, { read: true });
      }
    }
  },
});

export const removeNewsItem = mutation({
  args: { id: v.id("news_items") },
  handler: async (ctx, args) => {
    await ctx.db.delete(args.id);
  },
});

// --- Stats ---

export const stats = query({
  args: {},
  handler: async (ctx) => {
    const allItems = await ctx.db.query("news_items").collect();
    const allFeeds = await ctx.db.query("feeds").collect();
    const allDigests = await ctx.db.query("digests").collect();

    return {
      totalItems: allItems.length,
      unread: allItems.filter((i) => !i.read).length,
      highRelevance: allItems.filter(
        (i) => i.relevance === "high" && !i.read
      ).length,
      fromRss: allItems.filter((i) => i.sourceType === "rss").length,
      fromSearch: allItems.filter((i) => i.sourceType === "search").length,
      totalFeeds: allFeeds.length,
      activeFeeds: allFeeds.filter((f) => f.enabled).length,
      totalDigests: allDigests.length,
    };
  },
});
