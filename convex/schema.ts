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
    completedAt: v.optional(v.number()),
    labels: v.optional(v.array(v.string())),
    notionUrl: v.optional(v.string()), // link to Notion if synced
  })
    .index("by_status", ["status"])
    .index("by_priority", ["priority"])
    .index("by_assignee", ["assignee"])
    .index("by_due", ["dueDate"]),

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
});
