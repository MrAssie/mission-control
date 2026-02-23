import { v } from "convex/values";
import { query, mutation } from "./_generated/server";

// --- Types ---

const pillarValidator = v.union(
  v.literal("klantverhalen"),
  v.literal("ai_ontdekkingen"),
  v.literal("team_innovation"),
  v.literal("hot_takes")
);

const statusValidator = v.union(
  v.literal("draft"),
  v.literal("review"),
  v.literal("scheduled"),
  v.literal("published")
);

const mediaTypeValidator = v.union(v.literal("image"), v.literal("video"));

// --- Queries ---

export const list = query({
  args: {
    status: v.optional(statusValidator),
    pillar: v.optional(pillarValidator),
  },
  handler: async (ctx, args) => {
    let items;

    if (args.status) {
      items = await ctx.db
        .query("content")
        .withIndex("by_status", (q) => q.eq("status", args.status!))
        .collect();
    } else if (args.pillar) {
      items = await ctx.db
        .query("content")
        .withIndex("by_pillar", (q) => q.eq("pillar", args.pillar!))
        .collect();
    } else {
      items = await ctx.db.query("content").collect();
    }

    // Resolve media URLs
    const withMedia = await Promise.all(
      items.map(async (item) => {
        let mediaUrl: string | null = null;
        if (item.mediaStorageId) {
          mediaUrl = await ctx.storage.getUrl(item.mediaStorageId);
        }
        return { ...item, mediaUrl };
      })
    );

    // Sort: draft/review first, then by plannedDate, then by creation time
    const statusOrder = { draft: 0, review: 1, scheduled: 2, published: 3 };

    return withMedia.sort((a, b) => {
      const statusDiff = statusOrder[a.status] - statusOrder[b.status];
      if (statusDiff !== 0) return statusDiff;
      if (a.plannedDate && !b.plannedDate) return -1;
      if (!a.plannedDate && b.plannedDate) return 1;
      if (a.plannedDate && b.plannedDate) {
        const dateDiff = a.plannedDate.localeCompare(b.plannedDate);
        if (dateDiff !== 0) return dateDiff;
      }
      return b._creationTime - a._creationTime;
    });
  },
});

export const get = query({
  args: { id: v.id("content") },
  handler: async (ctx, args) => {
    const item = await ctx.db.get(args.id);
    if (!item) return null;
    let mediaUrl: string | null = null;
    if (item.mediaStorageId) {
      mediaUrl = await ctx.storage.getUrl(item.mediaStorageId);
    }
    return { ...item, mediaUrl };
  },
});

export const stats = query({
  args: {},
  handler: async (ctx) => {
    const all = await ctx.db.query("content").collect();
    return {
      total: all.length,
      draft: all.filter((c) => c.status === "draft").length,
      review: all.filter((c) => c.status === "review").length,
      scheduled: all.filter((c) => c.status === "scheduled").length,
      published: all.filter((c) => c.status === "published").length,
      klantverhalen: all.filter(
        (c) => c.pillar === "klantverhalen" && c.status !== "published"
      ).length,
      ai_ontdekkingen: all.filter(
        (c) => c.pillar === "ai_ontdekkingen" && c.status !== "published"
      ).length,
      team_innovation: all.filter(
        (c) => c.pillar === "team_innovation" && c.status !== "published"
      ).length,
      hot_takes: all.filter(
        (c) => c.pillar === "hot_takes" && c.status !== "published"
      ).length,
    };
  },
});

// --- Mutations ---

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    return await ctx.storage.generateUploadUrl();
  },
});

export const create = mutation({
  args: {
    title: v.string(),
    body: v.optional(v.string()),
    pillar: v.optional(pillarValidator),
    status: v.optional(statusValidator),
    hook: v.optional(v.string()),
    targetAudience: v.optional(v.string()),
    hashtags: v.optional(v.array(v.string())),
    plannedDate: v.optional(v.string()),
    agentId: v.optional(v.string()),
    source: v.optional(v.string()),
    linkedinUrl: v.optional(v.string()),
    notes: v.optional(v.string()),
    mediaStorageId: v.optional(v.id("_storage")),
    mediaType: v.optional(mediaTypeValidator),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("content", {
      title: args.title,
      body: args.body,
      pillar: args.pillar ?? "klantverhalen",
      status: args.status ?? "draft",
      hook: args.hook,
      targetAudience: args.targetAudience,
      hashtags: args.hashtags,
      plannedDate: args.plannedDate,
      agentId: args.agentId,
      source: args.source ?? "manual",
      linkedinUrl: args.linkedinUrl,
      notes: args.notes,
      mediaStorageId: args.mediaStorageId,
      mediaType: args.mediaType,
    });
  },
});

export const update = mutation({
  args: {
    id: v.id("content"),
    title: v.optional(v.string()),
    body: v.optional(v.string()),
    pillar: v.optional(pillarValidator),
    status: v.optional(statusValidator),
    hook: v.optional(v.string()),
    targetAudience: v.optional(v.string()),
    hashtags: v.optional(v.array(v.string())),
    plannedDate: v.optional(v.string()),
    linkedinUrl: v.optional(v.string()),
    notes: v.optional(v.string()),
    mediaStorageId: v.optional(v.id("_storage")),
    mediaType: v.optional(mediaTypeValidator),
  },
  handler: async (ctx, args) => {
    const { id, ...updates } = args;
    const existing = await ctx.db.get(id);
    if (!existing) throw new Error("Content item not found");

    const patch: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(updates)) {
      if (value !== undefined) patch[key] = value;
    }
    if (args.status === "published" && existing.status !== "published") {
      patch.publishedAt = Date.now();
    }

    await ctx.db.patch(id, patch);
  },
});

export const removeMedia = mutation({
  args: { id: v.id("content") },
  handler: async (ctx, args) => {
    const existing = await ctx.db.get(args.id);
    if (!existing) throw new Error("Content item not found");
    if (existing.mediaStorageId) {
      await ctx.storage.delete(existing.mediaStorageId);
    }
    await ctx.db.patch(args.id, {
      mediaStorageId: undefined,
      mediaType: undefined,
    });
  },
});

export const remove = mutation({
  args: { id: v.id("content") },
  handler: async (ctx, args) => {
    const existing = await ctx.db.get(args.id);
    if (existing?.mediaStorageId) {
      await ctx.storage.delete(existing.mediaStorageId);
    }
    await ctx.db.delete(args.id);
  },
});
