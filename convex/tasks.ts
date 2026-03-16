import { v } from "convex/values";
import { query, mutation } from "./_generated/server";

// --- Queries ---

export const list = query({
  args: {
    status: v.optional(
      v.union(
        v.literal("open"),
        v.literal("in_progress"),
        v.literal("done"),
        v.literal("cancelled")
      )
    ),
    assignee: v.optional(v.string()),
    priority: v.optional(
      v.union(v.literal("high"), v.literal("medium"), v.literal("low"))
    ),
  },
  handler: async (ctx, args) => {
    let tasks;

    if (args.status) {
      tasks = await ctx.db
        .query("tasks")
        .withIndex("by_status", (q) => q.eq("status", args.status!))
        .collect();
    } else if (args.assignee) {
      tasks = await ctx.db
        .query("tasks")
        .withIndex("by_assignee", (q) => q.eq("assignee", args.assignee!))
        .collect();
    } else if (args.priority) {
      tasks = await ctx.db
        .query("tasks")
        .withIndex("by_priority", (q) => q.eq("priority", args.priority!))
        .collect();
    } else {
      tasks = await ctx.db.query("tasks").collect();
    }

    // Sort: open/in_progress first, then by priority (high > medium > low), then by creation time
    const priorityOrder = { high: 0, medium: 1, low: 2 };
    const statusOrder = { open: 0, in_progress: 1, done: 2, cancelled: 3 };

    return tasks.sort((a, b) => {
      const statusDiff = statusOrder[a.status] - statusOrder[b.status];
      if (statusDiff !== 0) return statusDiff;
      const prioDiff = priorityOrder[a.priority] - priorityOrder[b.priority];
      if (prioDiff !== 0) return prioDiff;
      return b._creationTime - a._creationTime;
    });
  },
});

export const get = query({
  args: { id: v.id("tasks") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.id);
  },
});

export const stats = query({
  args: {},
  handler: async (ctx) => {
    const all = await ctx.db.query("tasks").collect();
    return {
      total: all.length,
      open: all.filter((t) => t.status === "open").length,
      inProgress: all.filter((t) => t.status === "in_progress").length,
      done: all.filter((t) => t.status === "done").length,
      cancelled: all.filter((t) => t.status === "cancelled").length,
      highPriority: all.filter(
        (t) => t.priority === "high" && t.status !== "done" && t.status !== "cancelled"
      ).length,
    };
  },
});

// --- Mutations ---

export const create = mutation({
  args: {
    name: v.string(),
    description: v.optional(v.string()),
    status: v.optional(
      v.union(
        v.literal("open"),
        v.literal("in_progress"),
        v.literal("done"),
        v.literal("cancelled")
      )
    ),
    priority: v.optional(
      v.union(v.literal("high"), v.literal("medium"), v.literal("low"))
    ),
    assignee: v.optional(v.string()),
    source: v.optional(v.string()),
    agentId: v.optional(v.string()),
    dueDate: v.optional(v.string()),
    labels: v.optional(v.array(v.string())),
    notionUrl: v.optional(v.string()),
    sourceUrl: v.optional(v.string()),
    sourceDate: v.optional(v.string()),
    mediaStorageId: v.optional(v.id("_storage")),
    mediaType: v.optional(v.union(v.literal("image"), v.literal("video"))),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("tasks", {
      name: args.name,
      description: args.description,
      status: args.status ?? "open",
      priority: args.priority ?? "medium",
      assignee: args.assignee,
      source: args.source ?? "manual",
      agentId: args.agentId,
      dueDate: args.dueDate,
      labels: args.labels,
      notionUrl: args.notionUrl,
      sourceUrl: args.sourceUrl,
      sourceDate: args.sourceDate,
      mediaStorageId: args.mediaStorageId,
      mediaType: args.mediaType,
    });
  },
});

export const update = mutation({
  args: {
    id: v.id("tasks"),
    name: v.optional(v.string()),
    description: v.optional(v.string()),
    status: v.optional(
      v.union(
        v.literal("open"),
        v.literal("in_progress"),
        v.literal("done"),
        v.literal("cancelled")
      )
    ),
    priority: v.optional(
      v.union(v.literal("high"), v.literal("medium"), v.literal("low"))
    ),
    assignee: v.optional(v.string()),
    dueDate: v.optional(v.string()),
    labels: v.optional(v.array(v.string())),
    sourceUrl: v.optional(v.string()),
    sourceDate: v.optional(v.string()),
    mediaStorageId: v.optional(v.id("_storage")),
    mediaType: v.optional(v.union(v.literal("image"), v.literal("video"))),
  },
  handler: async (ctx, args) => {
    const { id, ...updates } = args;
    const existing = await ctx.db.get(id);
    if (!existing) throw new Error("Task not found");

    // If completing, set completedAt
    const patch: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(updates)) {
      if (value !== undefined) patch[key] = value;
    }
    if (args.status === "in_progress" && existing.status !== "in_progress" && !existing.startedAt) {
      patch.startedAt = Date.now();
    }
    if (args.status === "done" && existing.status !== "done") {
      patch.completedAt = Date.now();
    }

    await ctx.db.patch(id, patch);
  },
});

export const reorder = mutation({
  args: { orderedIds: v.array(v.id("tasks")) },
  handler: async (ctx, args) => {
    for (let i = 0; i < args.orderedIds.length; i++) {
      await ctx.db.patch(args.orderedIds[i], { sortOrder: (i + 1) * 1000 });
    }
  },
});

export const remove = mutation({
  args: { id: v.id("tasks") },
  handler: async (ctx, args) => {
    await ctx.db.delete(args.id);
  },
});

export const removeMedia = mutation({
  args: { id: v.id("tasks") },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.id, {
      mediaStorageId: undefined,
      mediaType: undefined,
    });
  },
});
