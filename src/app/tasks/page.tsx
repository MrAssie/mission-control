"use client";

import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useConvexReady } from "../providers";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type TaskStatus = "open" | "in_progress" | "done" | "cancelled";
type TaskPriority = "high" | "medium" | "low";

const STATUS_CONFIG: Record<TaskStatus, { label: string; color: string; bg: string }> = {
  open: { label: "Open", color: "text-blue-400", bg: "bg-blue-500/20 border-blue-500/40" },
  in_progress: { label: "Bezig", color: "text-amber-400", bg: "bg-amber-500/20 border-amber-500/40" },
  done: { label: "Klaar", color: "text-emerald-400", bg: "bg-emerald-500/20 border-emerald-500/40" },
  cancelled: { label: "Geannuleerd", color: "text-neutral-400", bg: "bg-neutral-500/20 border-neutral-500/40" },
};

const PRIORITY_CONFIG: Record<TaskPriority, { label: string; dot: string }> = {
  high: { label: "Hoog", dot: "bg-red-500" },
  medium: { label: "Midden", dot: "bg-amber-500" },
  low: { label: "Laag", dot: "bg-blue-500" },
};

const SOURCE_LABELS: Record<string, string> = {
  email: "Email",
  meeting: "Meeting",
  manual: "Handmatig",
  agent: "Agent",
};

type FilterStatus = TaskStatus | "active" | "all";
type ViewMode = "list" | "board";

const BOARD_COLUMNS: TaskStatus[] = ["open", "in_progress", "done", "cancelled"];

export default function TasksPage() {
  const convexReady = useConvexReady();

  if (!convexReady) {
    return (
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-400 via-violet-400 to-purple-400 bg-clip-text text-transparent">
            Taken
          </h1>
          <p className="text-muted-foreground text-sm">Taakbeheer — real-time via Convex</p>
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

  return <TasksContent />;
}

function TasksContent() {
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [filterStatus, setFilterStatus] = useState<FilterStatus>("active");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const queryStatus =
    filterStatus === "active" || filterStatus === "all" ? undefined : filterStatus;
  const tasks = useQuery(api.tasks.list, { status: queryStatus });
  const stats = useQuery(api.tasks.stats);

  const createTask = useMutation(api.tasks.create);
  const updateTask = useMutation(api.tasks.update);
  const removeTask = useMutation(api.tasks.remove);

  const filteredTasks = tasks?.filter((t) => {
    if (filterStatus === "active")
      return t.status === "open" || t.status === "in_progress";
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-blue-400 via-violet-400 to-purple-400 bg-clip-text text-transparent">
            Taken
          </h1>
          <p className="text-muted-foreground text-sm">
            Taakbeheer — real-time via Convex
          </p>
        </div>
        <div className="flex items-center gap-3">
          {/* View toggle */}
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
            }}
            className="bg-violet-600 hover:bg-violet-500 text-white"
          >
            <svg
              className="h-4 w-4 mr-2"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
            <span className="hidden sm:inline">Nieuwe taak</span>
            <span className="sm:hidden">Nieuw</span>
          </Button>
        </div>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 sm:gap-3">
          <StatCard label="Totaal" value={stats.total} />
          <StatCard label="Open" value={stats.open} color="text-blue-400" />
          <StatCard label="Bezig" value={stats.inProgress} color="text-amber-400" />
          <StatCard label="Klaar" value={stats.done} color="text-emerald-400" />
          <StatCard label="Geannuleerd" value={stats.cancelled} color="text-neutral-400" />
          <StatCard label="Urgent" value={stats.highPriority} color="text-red-400" />
        </div>
      )}

      {/* Filters (only in list view) */}
      {viewMode === "list" && (
        <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
          {(
            ["active", "all", "open", "in_progress", "done", "cancelled"] as FilterStatus[]
          ).map((s) => (
            <button
              key={s}
              onClick={() => setFilterStatus(s)}
              className={`px-3 py-1.5 text-sm rounded-md transition-colors whitespace-nowrap flex-shrink-0 ${
                filterStatus === s
                  ? "bg-violet-500/20 text-violet-300 border border-violet-500/40"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
              }`}
            >
              {s === "active"
                ? "Actief"
                : s === "all"
                  ? "Alles"
                  : STATUS_CONFIG[s]?.label || s}
            </button>
          ))}
        </div>
      )}

      {/* Create Form */}
      {showCreateForm && (
        <CreateTaskForm
          onSubmit={async (data) => {
            await createTask(data);
            setShowCreateForm(false);
          }}
          onCancel={() => setShowCreateForm(false)}
        />
      )}

      {/* Views */}
      {viewMode === "list" ? (
        <div className="space-y-2">
          {filteredTasks === undefined ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-20 rounded-lg bg-card animate-pulse border border-border/30"
                />
              ))}
            </div>
          ) : filteredTasks.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <p className="text-muted-foreground">Geen taken gevonden</p>
              </CardContent>
            </Card>
          ) : (
            filteredTasks.map((task) => (
              <TaskRow
                key={task._id}
                task={task}
                isEditing={editingId === task._id}
                onEdit={() =>
                  setEditingId(editingId === task._id ? null : task._id)
                }
                onStatusChange={async (status: TaskStatus) => {
                  await updateTask({ id: task._id, status });
                }}
                onUpdate={async (data) => {
                  await updateTask({ id: task._id, ...data });
                  setEditingId(null);
                }}
                onDelete={async () => {
                  await removeTask({ id: task._id });
                }}
              />
            ))
          )}
        </div>
      ) : (
        <KanbanBoard
          tasks={tasks}
          onStatusChange={async (id, status) => {
            await updateTask({ id: id as any, status });
          }}
          onDelete={async (id) => {
            await removeTask({ id: id as any });
          }}
        />
      )}
    </div>
  );
}

// --- Sub-components ---

function KanbanBoard({
  tasks,
  onStatusChange,
  onDelete,
}: {
  tasks: TaskData[] | undefined;
  onStatusChange: (id: string, status: TaskStatus) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  if (!tasks) {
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
      acc[status] = tasks.filter((t) => t.status === status);
      return acc;
    },
    {} as Record<TaskStatus, TaskData[]>
  );

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-start">
      {BOARD_COLUMNS.map((status) => {
        const conf = STATUS_CONFIG[status];
        const columnTasks = grouped[status] || [];

        return (
          <div key={status} className="space-y-3">
            {/* Column header */}
            <div className={`flex items-center justify-between px-1`}>
              <div className="flex items-center gap-2">
                <div className={`h-2.5 w-2.5 rounded-full ${
                  status === "open" ? "bg-blue-500" :
                  status === "in_progress" ? "bg-amber-500" :
                  status === "done" ? "bg-emerald-500" : "bg-neutral-500"
                }`} />
                <span className={`text-sm font-semibold ${conf.color}`}>
                  {conf.label}
                </span>
              </div>
              <span className="text-xs text-muted-foreground bg-accent/50 rounded-full px-2 py-0.5">
                {columnTasks.length}
              </span>
            </div>

            {/* Column body */}
            <div className={`space-y-2 min-h-[200px] rounded-lg border border-border/20 bg-card/30 p-2`}>
              {columnTasks.length === 0 ? (
                <div className="flex items-center justify-center h-[180px]">
                  <p className="text-xs text-muted-foreground/40">Geen taken</p>
                </div>
              ) : (
                columnTasks.map((task) => (
                  <KanbanCard
                    key={task._id}
                    task={task}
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

function KanbanCard({
  task,
  onStatusChange,
  onDelete,
}: {
  task: TaskData;
  onStatusChange: (id: string, status: TaskStatus) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const prioConf = PRIORITY_CONFIG[task.priority];

  // Determine available status transitions
  const transitions: { label: string; status: TaskStatus }[] = [];
  if (task.status !== "in_progress" && task.status !== "done")
    transitions.push({ label: "Start", status: "in_progress" });
  if (task.status !== "done")
    transitions.push({ label: "Klaar", status: "done" });
  if (task.status !== "open" && task.status !== "cancelled")
    transitions.push({ label: "Heropen", status: "open" });
  if (task.status !== "cancelled")
    transitions.push({ label: "Annuleer", status: "cancelled" });

  return (
    <div className="group rounded-lg border border-border/40 bg-card p-3 space-y-2 transition-all hover:border-violet-500/30 hover:shadow-[0_0_12px_rgba(139,92,246,0.1)]">
      {/* Top row: priority + assignee */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <div className={`h-2 w-2 rounded-full ${prioConf.dot}`} title={prioConf.label} />
          <span className="text-[10px] text-muted-foreground">{prioConf.label}</span>
        </div>
        {task.assignee && (
          <span className="text-[10px] text-muted-foreground bg-accent/50 rounded px-1.5 py-0.5">
            {task.assignee === "marten" ? "Marten" : task.assignee}
          </span>
        )}
      </div>

      {/* Title */}
      <p className={`text-sm font-medium leading-snug ${
        task.status === "done" ? "line-through text-muted-foreground" : ""
      }`}>
        {task.name}
      </p>

      {/* Description */}
      {task.description && (
        <p className="text-xs text-muted-foreground line-clamp-2">
          {task.description}
        </p>
      )}

      {/* Labels + due date */}
      <div className="flex flex-wrap items-center gap-1.5">
        {task.labels?.map((label) => (
          <Badge key={label} variant="outline" className="text-[10px] px-1.5 py-0">
            {label}
          </Badge>
        ))}
        {task.source && (
          <Badge variant="outline" className="text-[10px] px-1.5 py-0">
            {SOURCE_LABELS[task.source] || task.source}
          </Badge>
        )}
        {task.dueDate && (
          <span className="text-[10px] text-muted-foreground font-mono ml-auto">
            {task.dueDate}
          </span>
        )}
      </div>

      {/* Actions (visible on hover) */}
      <div className="flex gap-1 pt-1 opacity-0 group-hover:opacity-100 transition-opacity border-t border-border/20">
        {transitions.map((t) => (
          <button
            key={t.status}
            onClick={() => onStatusChange(task._id, t.status)}
            className="flex-1 text-[10px] py-1 rounded text-muted-foreground hover:text-foreground hover:bg-accent/50 transition-colors"
          >
            {t.label}
          </button>
        ))}
        <button
          onClick={() => onDelete(task._id)}
          className="px-2 py-1 rounded text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors"
          title="Verwijderen"
        >
          <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
          </svg>
        </button>
      </div>
    </div>
  );
}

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
    <div className="rounded-lg border border-border/30 bg-card px-3 py-2 sm:px-4 sm:py-3">
      <p className="text-[10px] sm:text-xs text-muted-foreground">{label}</p>
      <p className={`text-xl sm:text-2xl font-bold ${color || "text-foreground"}`}>
        {value}
      </p>
    </div>
  );
}

interface TaskData {
  _id: string;
  _creationTime: number;
  name: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  assignee?: string;
  source?: string;
  agentId?: string;
  dueDate?: string;
  completedAt?: number;
  labels?: string[];
}

function TaskRow({
  task,
  isEditing,
  onEdit,
  onStatusChange,
  onUpdate,
  onDelete,
}: {
  task: TaskData;
  isEditing: boolean;
  onEdit: () => void;
  onStatusChange: (status: TaskStatus) => Promise<void>;
  onUpdate: (data: Record<string, unknown>) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const statusConf = STATUS_CONFIG[task.status];
  const prioConf = PRIORITY_CONFIG[task.priority];

  const nextStatus: Record<TaskStatus, TaskStatus> = {
    open: "in_progress",
    in_progress: "done",
    done: "open",
    cancelled: "open",
  };

  return (
    <div className="group">
      <div
        className={`rounded-lg border bg-card px-3 py-3 sm:px-4 transition-all hover:border-violet-500/30 ${
          task.status === "done" || task.status === "cancelled"
            ? "opacity-60"
            : ""
        }`}
      >
        {/* Top row: status toggle + name + desktop meta */}
        <div className="flex items-start gap-3">
          {/* Status toggle */}
          <button
            onClick={() => onStatusChange(nextStatus[task.status])}
            className={`flex-shrink-0 mt-0.5 h-5 w-5 rounded-full border-2 transition-all ${
              task.status === "done"
                ? "bg-emerald-500 border-emerald-500"
                : task.status === "in_progress"
                  ? "border-amber-500 bg-amber-500/30"
                  : "border-muted-foreground/40 hover:border-violet-400"
            }`}
            title={`${statusConf.label} → ${STATUS_CONFIG[nextStatus[task.status]].label}`}
          >
            {task.status === "done" && (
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

          {/* Priority dot */}
          <div
            className={`flex-shrink-0 mt-1.5 h-2 w-2 rounded-full ${prioConf.dot}`}
            title={prioConf.label}
          />

          {/* Content */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`text-sm font-medium ${task.status === "done" ? "line-through text-muted-foreground" : ""}`}
              >
                {task.name}
              </span>
              {task.labels?.map((label) => (
                <Badge
                  key={label}
                  variant="outline"
                  className="text-[10px] px-1.5 py-0"
                >
                  {label}
                </Badge>
              ))}
            </div>
            {task.description && (
              <p className="text-xs text-muted-foreground truncate mt-0.5">
                {task.description}
              </p>
            )}

            {/* Mobile meta row */}
            <div className="flex items-center gap-2 mt-2 flex-wrap sm:hidden">
              <Badge
                className={`text-[10px] border ${statusConf.bg} ${statusConf.color}`}
              >
                {statusConf.label}
              </Badge>
              {task.source && (
                <Badge variant="outline" className="text-[10px]">
                  {SOURCE_LABELS[task.source] || task.source}
                </Badge>
              )}
              {task.dueDate && (
                <span className="text-[10px] text-muted-foreground font-mono">
                  {task.dueDate}
                </span>
              )}
              {/* Mobile actions — always visible */}
              <div className="flex gap-1 ml-auto">
                <button
                  onClick={onEdit}
                  className="p-1.5 rounded hover:bg-accent/50 text-muted-foreground hover:text-foreground"
                  title="Bewerken"
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
                    <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
                  </svg>
                </button>
                <button
                  onClick={onDelete}
                  className="p-1.5 rounded hover:bg-red-500/20 text-muted-foreground hover:text-red-400"
                  title="Verwijderen"
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                  </svg>
                </button>
              </div>
            </div>
          </div>

          {/* Desktop meta — hidden on mobile */}
          <div className="hidden sm:flex items-center gap-3 flex-shrink-0">
            {task.assignee && (
              <span className="text-xs text-muted-foreground">
                {task.assignee === "marten" ? "Marten" : task.assignee}
              </span>
            )}
            {task.source && (
              <Badge variant="outline" className="text-[10px]">
                {SOURCE_LABELS[task.source] || task.source}
              </Badge>
            )}
            {task.dueDate && (
              <span className="text-xs text-muted-foreground font-mono">
                {task.dueDate}
              </span>
            )}
            <Badge
              className={`text-[10px] border ${statusConf.bg} ${statusConf.color}`}
            >
              {statusConf.label}
            </Badge>

            {/* Desktop actions — hover */}
            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                onClick={onEdit}
                className="p-1 rounded hover:bg-accent/50 text-muted-foreground hover:text-foreground"
                title="Bewerken"
              >
                <svg
                  className="h-3.5 w-3.5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
                  <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
                </svg>
              </button>
              <button
                onClick={onDelete}
                className="p-1 rounded hover:bg-red-500/20 text-muted-foreground hover:text-red-400"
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
          </div>
        </div>
      </div>

      {isEditing && (
        <EditTaskForm task={task} onSubmit={onUpdate} onCancel={onEdit} />
      )}
    </div>
  );
}

function CreateTaskForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (data: {
    name: string;
    description?: string;
    priority?: TaskPriority;
    assignee?: string;
    dueDate?: string;
    labels?: string[];
  }) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [assignee, setAssignee] = useState("marten");
  const [dueDate, setDueDate] = useState("");
  const [labelsInput, setLabelsInput] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    await onSubmit({
      name: name.trim(),
      description: description.trim() || undefined,
      priority,
      assignee: assignee.trim() || undefined,
      dueDate: dueDate || undefined,
      labels: labelsInput.trim()
        ? labelsInput
            .split(",")
            .map((l) => l.trim())
            .filter(Boolean)
        : undefined,
    });
    setSubmitting(false);
  };

  return (
    <Card className="border-violet-500/30">
      <CardHeader className="px-3 py-2 sm:px-6 sm:pb-3">
        <CardTitle className="text-sm text-violet-400">Nieuwe taak</CardTitle>
      </CardHeader>
      <CardContent className="px-3 sm:px-6">
        <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4">
          <div className="grid gap-3 sm:gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="text-[11px] sm:text-xs text-muted-foreground">Naam *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full mt-1 rounded-md border border-border bg-background px-2.5 py-1.5 sm:px-3 sm:py-2 text-sm focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500"
                placeholder="Wat moet er gebeuren?"
                autoFocus
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-[11px] sm:text-xs text-muted-foreground">
                Beschrijving
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full mt-1 rounded-md border border-border bg-background px-2.5 py-1.5 sm:px-3 sm:py-2 text-sm focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500 min-h-[48px] sm:min-h-[60px]"
                placeholder="Extra context..."
                rows={2}
              />
            </div>
            <div>
              <label className="text-[11px] sm:text-xs text-muted-foreground">
                Prioriteit
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full mt-1 rounded-md border border-border bg-background px-2.5 py-1.5 sm:px-3 sm:py-2 text-sm focus:border-violet-500 focus:outline-none"
              >
                <option value="high">Hoog</option>
                <option value="medium">Midden</option>
                <option value="low">Laag</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] sm:text-xs text-muted-foreground">
                Toegewezen aan
              </label>
              <input
                type="text"
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                className="w-full mt-1 rounded-md border border-border bg-background px-2.5 py-1.5 sm:px-3 sm:py-2 text-sm focus:border-violet-500 focus:outline-none"
                placeholder="marten"
              />
            </div>
            <div>
              <label className="text-[11px] sm:text-xs text-muted-foreground">Deadline</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full mt-1 rounded-md border border-border bg-background px-2.5 py-1.5 sm:px-3 sm:py-2 text-sm focus:border-violet-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] sm:text-xs text-muted-foreground">
                Labels (komma-gescheiden)
              </label>
              <input
                type="text"
                value={labelsInput}
                onChange={(e) => setLabelsInput(e.target.value)}
                className="w-full mt-1 rounded-md border border-border bg-background px-2.5 py-1.5 sm:px-3 sm:py-2 text-sm focus:border-violet-500 focus:outline-none"
                placeholder="werk, pontifexx"
              />
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
              Annuleren
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={!name.trim() || submitting}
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

function EditTaskForm({
  task,
  onSubmit,
  onCancel,
}: {
  task: TaskData;
  onSubmit: (data: Record<string, unknown>) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(task.name);
  const [description, setDescription] = useState(task.description || "");
  const [priority, setPriority] = useState<TaskPriority>(task.priority);
  const [assignee, setAssignee] = useState(task.assignee || "");
  const [dueDate, setDueDate] = useState(task.dueDate || "");
  const [status, setStatus] = useState<TaskStatus>(task.status);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    await onSubmit({
      name: name.trim(),
      description: description.trim() || undefined,
      priority,
      assignee: assignee.trim() || undefined,
      dueDate: dueDate || undefined,
      status,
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
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm focus:border-violet-500 focus:outline-none"
            />
          </div>
          <div className="md:col-span-2">
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm focus:border-violet-500 focus:outline-none"
              rows={2}
              placeholder="Beschrijving..."
            />
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as TaskStatus)}
            className="rounded-md border border-border bg-background px-3 py-1.5 text-sm"
          >
            <option value="open">Open</option>
            <option value="in_progress">Bezig</option>
            <option value="done">Klaar</option>
            <option value="cancelled">Geannuleerd</option>
          </select>
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as TaskPriority)}
            className="rounded-md border border-border bg-background px-3 py-1.5 text-sm"
          >
            <option value="high">Hoog</option>
            <option value="medium">Midden</option>
            <option value="low">Laag</option>
          </select>
          <input
            type="text"
            value={assignee}
            onChange={(e) => setAssignee(e.target.value)}
            className="rounded-md border border-border bg-background px-3 py-1.5 text-sm"
            placeholder="Toegewezen aan"
          />
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="rounded-md border border-border bg-background px-3 py-1.5 text-sm"
          />
        </div>
        <div className="flex gap-2 justify-end">
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            Annuleren
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={!name.trim() || submitting}
            className="bg-violet-600 hover:bg-violet-500 text-white"
          >
            {submitting ? "..." : "Opslaan"}
          </Button>
        </div>
      </form>
    </div>
  );
}
