import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { api } from "./_generated/api";

const http = httpRouter();

// POST /api/tasks — Create a task (for agents to call)
http.route({
  path: "/api/tasks",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const body = await request.json();

    if (!body.name) {
      return new Response(JSON.stringify({ error: "name is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const taskId = await ctx.runMutation(api.tasks.create, {
      name: body.name,
      description: body.description,
      status: body.status,
      priority: body.priority,
      assignee: body.assignee,
      source: body.source ?? "agent",
      agentId: body.agentId,
      dueDate: body.dueDate,
      labels: body.labels,
      notionUrl: body.notionUrl,
    });

    return new Response(JSON.stringify({ ok: true, taskId }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  }),
});

// GET /api/tasks — List tasks
http.route({
  path: "/api/tasks",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const url = new URL(request.url);
    const status = url.searchParams.get("status") as
      | "open"
      | "in_progress"
      | "done"
      | "cancelled"
      | null;
    const assignee = url.searchParams.get("assignee") ?? undefined;
    const priority = url.searchParams.get("priority") as
      | "high"
      | "medium"
      | "low"
      | null;

    const tasks = await ctx.runQuery(api.tasks.list, {
      status: status ?? undefined,
      assignee,
      priority: priority ?? undefined,
    });

    return new Response(JSON.stringify(tasks), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }),
});

// PATCH /api/tasks/:id — Update a task
http.route({
  path: "/api/tasks/update",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const body = await request.json();

    if (!body.id) {
      return new Response(JSON.stringify({ error: "id is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    await ctx.runMutation(api.tasks.update, body);

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }),
});

// POST /api/content — Create content item (for agents to call)
http.route({
  path: "/api/content",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const body = await request.json();

    if (!body.title) {
      return new Response(JSON.stringify({ error: "title is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const contentId = await ctx.runMutation(api.content.create, {
      title: body.title,
      body: body.body,
      pillar: body.pillar,
      status: body.status,
      hook: body.hook,
      targetAudience: body.targetAudience,
      hashtags: body.hashtags,
      plannedDate: body.plannedDate,
      agentId: body.agentId,
      source: body.source ?? "agent",
      linkedinUrl: body.linkedinUrl,
      notes: body.notes,
      mediaStorageId: body.mediaStorageId,
      mediaType: body.mediaType,
    });

    return new Response(JSON.stringify({ ok: true, contentId }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  }),
});

// GET /api/content — List content items
http.route({
  path: "/api/content",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const url = new URL(request.url);
    const status = url.searchParams.get("status") as
      | "draft"
      | "review"
      | "scheduled"
      | "published"
      | null;
    const pillar = url.searchParams.get("pillar") as
      | "klantverhalen"
      | "ai_ontdekkingen"
      | "team_innovation"
      | "hot_takes"
      | null;

    const items = await ctx.runQuery(api.content.list, {
      status: status ?? undefined,
      pillar: pillar ?? undefined,
    });

    return new Response(JSON.stringify(items), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }),
});

// POST /api/content/update — Update content item
http.route({
  path: "/api/content/update",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const body = await request.json();

    if (!body.id) {
      return new Response(JSON.stringify({ error: "id is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    await ctx.runMutation(api.content.update, body);

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }),
});

// POST /api/content/upload-url — Get a Convex Storage upload URL (for agents)
http.route({
  path: "/api/content/upload-url",
  method: "POST",
  handler: httpAction(async (ctx) => {
    const uploadUrl = await ctx.runMutation(api.content.generateUploadUrl, {});

    return new Response(JSON.stringify({ uploadUrl }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }),
});

export default http;
