"use client";

import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { useConvexReady } from "../providers";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  closestCenter,
  rectIntersection,
  useDraggable,
  useDroppable,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import type { DraggableAttributes } from "@dnd-kit/core";
import type { SyntheticListenerMap } from "@dnd-kit/core/dist/hooks/utilities";
import { CSS } from "@dnd-kit/utilities";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { nl } from "date-fns/locale";

// ─── Types ───────────────────────────────────────────────────────────────────

type TaskStatus = "open" | "in_progress" | "done" | "cancelled";
type TaskPriority = "high" | "medium" | "low";
type MediaType = "image" | "video";
type SortMode = "custom" | "priority" | "created_at" | "started_at" | "assignee" | "due_date";
type FilterStatus = TaskStatus | "all";
type ViewMode = "list" | "board";

interface TaskData {
  _id: Id<"tasks">;
  _creationTime: number;
  name: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  assignee?: string;
  source?: string;
  agentId?: string;
  dueDate?: string;
  startedAt?: number;
  completedAt?: number;
  sortOrder?: number;
  labels?: string[];
  notionUrl?: string;
  sourceUrl?: string;
  sourceDate?: string;
  mediaStorageId?: string;
  mediaType?: MediaType;
  mediaUrl?: string | null;
}

// ─── Constants ────────────────────────────────────────────────────────────────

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

const SOURCE_ICONS: Record<string, string> = {
  email: "\u2709\uFE0F",
  meeting: "\uD83D\uDCC5",
  agent: "\uD83E\uDD16",
};

function formatSourceDate(dateStr: string): string {
  const d = new Date(dateStr);
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  const yesterday = new Date(now); yesterday.setDate(now.getDate() - 1);
  const isYesterday = d.toDateString() === yesterday.toDateString();
  const time = d.toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" });
  if (isToday) return `vandaag ${time}`;
  if (isYesterday) return `gisteren ${time}`;
  return d.toLocaleDateString("nl-NL", { day: "numeric", month: "short" }) + ` ${time}`;
}

function SourceBadge({ task, className = "" }: { task: TaskData; className?: string }) {
  if (!task.source) return null;
  const label = SOURCE_LABELS[task.source] || task.source;
  const icon = SOURCE_ICONS[task.source] || "";
  const dateLabel = task.sourceDate ? formatSourceDate(task.sourceDate) : "";
  const content = (
    <>
      {icon} {label}{dateLabel ? ` · ${dateLabel}` : ""}{task.sourceUrl ? " ↗" : ""}
    </>
  );
  if (task.sourceUrl) {
    return (
      <a
        href={task.sourceUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        title={`Open ${label.toLowerCase()}${dateLabel ? ` (${dateLabel})` : ""}`}
      >
        <Badge variant="outline" className={`text-[10px] px-1.5 py-0 cursor-pointer hover:bg-violet-500/20 hover:border-violet-500/50 transition-colors ${className}`}>
          {content}
        </Badge>
      </a>
    );
  }
  return (
    <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${className}`}>
      {content}
    </Badge>
  );
}

const SORT_OPTIONS: { value: SortMode; label: string }[] = [
  { value: "custom", label: "Eigen volgorde" },
  { value: "priority", label: "Prioriteit" },
  { value: "created_at", label: "Aangemaakt" },
  { value: "started_at", label: "Gestart" },
  { value: "assignee", label: "Toegewezen" },
  { value: "due_date", label: "Deadline" },
];

const BOARD_COLUMNS: TaskStatus[] = ["open", "in_progress", "done", "cancelled"];

// ─── Utility hooks & functions ────────────────────────────────────────────────

function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

function formatElapsed(ms: number): string {
  const totalMinutes = Math.floor(ms / 60_000);
  if (totalMinutes < 1) return "<1m";
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return minutes > 0 ? `${hours}u ${minutes}m` : `${hours}u`;
}

function formatTimestamp(ts: number): string {
  const date = new Date(ts);
  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();
  const time = date.toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" });
  if (isToday) return time;
  const day = date.toLocaleDateString("nl-NL", { day: "numeric", month: "short" });
  return `${day} ${time}`;
}

function sortTasks(tasks: TaskData[], mode: SortMode): TaskData[] {
  const copy = [...tasks];
  const prio = { high: 0, medium: 1, low: 2 };
  switch (mode) {
    case "custom":
      return copy.sort((a, b) => (a.sortOrder ?? 999_999) - (b.sortOrder ?? 999_999));
    case "priority":
      return copy.sort((a, b) => {
        const pd = prio[a.priority] - prio[b.priority];
        return pd !== 0 ? pd : b._creationTime - a._creationTime;
      });
    case "created_at":
      return copy.sort((a, b) => b._creationTime - a._creationTime);
    case "started_at":
      return copy.sort((a, b) => {
        if (!a.startedAt && !b.startedAt) return 0;
        if (!a.startedAt) return 1;
        if (!b.startedAt) return -1;
        return b.startedAt - a.startedAt;
      });
    case "assignee":
      return copy.sort((a, b) =>
        (a.assignee ?? "zzz").localeCompare(b.assignee ?? "zzz")
      );
    case "due_date":
      return copy.sort((a, b) => {
        if (!a.dueDate && !b.dueDate) return 0;
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return a.dueDate.localeCompare(b.dueDate);
      });
  }
}

// ─── Time tracking display ────────────────────────────────────────────────────

function TimeTracking({ task, now }: { task: TaskData; now: number }) {
  if (task.status === "in_progress" && task.startedAt) {
    const elapsed = now - task.startedAt;
    return (
      <div className="flex items-center gap-1 mt-1 text-[11px] text-amber-400/80">
        <svg className="h-3 w-3 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" />
        </svg>
        <span>Gestart {formatTimestamp(task.startedAt)} · bezig {formatElapsed(elapsed)}</span>
      </div>
    );
  }
  if (task.status === "done") {
    if (task.startedAt && task.completedAt) {
      return (
        <div className="flex items-center gap-1 mt-1 text-[11px] text-emerald-400/70">
          <svg className="h-3 w-3 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path d="M22 11.08V12a10 10 0 11-5.93-9.14" /><path d="M22 4L12 14.01l-3-3" />
          </svg>
          <span>Klaar in {formatElapsed(task.completedAt - task.startedAt)} · gestart {formatTimestamp(task.startedAt)}</span>
        </div>
      );
    }
    if (task.completedAt) {
      return (
        <div className="flex items-center gap-1 mt-1 text-[11px] text-emerald-400/70">
          <svg className="h-3 w-3 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path d="M22 11.08V12a10 10 0 11-5.93-9.14" /><path d="M22 4L12 14.01l-3-3" />
          </svg>
          <span>Klaar op {formatTimestamp(task.completedAt)}</span>
        </div>
      );
    }
  }
  return null;
}

// ─── Drag handle ──────────────────────────────────────────────────────────────

function DragHandle(props: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...props}
      className="flex-shrink-0 flex items-center px-1 cursor-grab active:cursor-grabbing text-muted-foreground/30 hover:text-muted-foreground/70 transition-colors touch-none"
      title="Slepen om te sorteren"
    >
      <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
        <circle cx="9" cy="6" r="1.5" /><circle cx="15" cy="6" r="1.5" />
        <circle cx="9" cy="12" r="1.5" /><circle cx="15" cy="12" r="1.5" />
        <circle cx="9" cy="18" r="1.5" /><circle cx="15" cy="18" r="1.5" />
      </svg>
    </div>
  );
}

// ─── Sort bar ─────────────────────────────────────────────────────────────────

function SortBar({ sortMode, onChange }: { sortMode: SortMode; onChange: (m: SortMode) => void }) {
  return (
    <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 scrollbar-none">
      <span className="text-xs text-muted-foreground/50 flex-shrink-0 self-center mr-1">Sorteren:</span>
      {SORT_OPTIONS.map((opt) => (
        <button
          key={opt.value}
          onClick={() => onChange(opt.value)}
          className={`flex items-center gap-1 px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap flex-shrink-0 ${
            sortMode === opt.value
              ? "bg-violet-500/20 text-violet-300 border border-violet-500/40"
              : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
          }`}
        >
          {opt.value === "custom" && (
            <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 24 24">
              <circle cx="9" cy="6" r="1.5" /><circle cx="15" cy="6" r="1.5" />
              <circle cx="9" cy="12" r="1.5" /><circle cx="15" cy="12" r="1.5" />
              <circle cx="9" cy="18" r="1.5" /><circle cx="15" cy="18" r="1.5" />
            </svg>
          )}
          {opt.label}
        </button>
      ))}
    </div>
  );
}

// ─── Sortable task row wrapper ─────────────────────────────────────────────────

function SortableTaskRow({
  task,
  isDraggable,
  isEditing,
  now,
  onEdit,
  onStatusChange,
  onUpdate,
  onDelete,
  onTaskClick,
}: {
  task: TaskData;
  isDraggable: boolean;
  isEditing: boolean;
  now: number;
  onEdit: () => void;
  onStatusChange: (status: TaskStatus) => Promise<void>;
  onUpdate: (data: Record<string, unknown>) => Promise<void>;
  onDelete: () => Promise<void>;
  onTaskClick?: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task._id,
    disabled: !isDraggable,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  return (
    <div ref={setNodeRef} style={style}>
      <TaskRow
        task={task}
        isDraggable={isDraggable}
        dragListeners={listeners}
        dragAttributes={attributes}
        isEditing={isEditing}
        now={now}
        onEdit={onEdit}
        onStatusChange={onStatusChange}
        onUpdate={onUpdate}
        onDelete={onDelete}
        onTaskClick={onTaskClick}
      />
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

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
              om Convex te koppelen.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <TasksContent />;
}

// ─── Tasks content ────────────────────────────────────────────────────────────

function TasksContent() {
  const [viewMode, setViewMode] = useState<ViewMode>("board");
  const [filterStatus, setFilterStatus] = useState<FilterStatus>("all");
  const [sortMode, setSortMode] = useState<SortMode>("priority");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [activeDragId, setActiveDragId] = useState<Id<"tasks"> | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<Id<"tasks"> | null>(null);

  const now = useNow(30_000);

  const tasks = useQuery(api.tasks.list, {});
  const stats = useQuery(api.tasks.stats);

  const createTask = useMutation(api.tasks.create);
  const updateTask = useMutation(api.tasks.update);
  const removeTask = useMutation(api.tasks.remove);
  const reorderTasks = useMutation(api.tasks.reorder);
  const generateUploadUrl = useMutation(api.content.generateUploadUrl);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const sortedTasks = tasks ? sortTasks(tasks, sortMode) : undefined;
  const filteredTasks = sortedTasks?.filter((t) => {
    if (filterStatus === "all") return true;
    return t.status === filterStatus;
  });

  const isDraggable = sortMode === "custom" && viewMode === "list";

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    setActiveDragId(null);
    if (!over || active.id === over.id || !tasks || !filteredTasks) return;

    const filteredIds = filteredTasks.map((t) => t._id);
    const oldIndex = filteredIds.indexOf(active.id as Id<"tasks">);
    const newIndex = filteredIds.indexOf(over.id as Id<"tasks">);
    if (oldIndex === -1 || newIndex === -1) return;

    const newFilteredOrder = arrayMove(filteredTasks, oldIndex, newIndex);

    // Merge new filtered order back into the full task list
    const fullSorted = sortTasks(tasks, "custom");
    const queue = [...newFilteredOrder];
    const newFullOrder = fullSorted.map((t) =>
      filteredIds.includes(t._id) ? queue.shift()! : t
    );

    reorderTasks({ orderedIds: newFullOrder.map((t) => t._id) });
  }

  const activeDragTask = activeDragId
    ? filteredTasks?.find((t) => t._id === (activeDragId as Id<"tasks">))
    : null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-blue-400 via-violet-400 to-purple-400 bg-clip-text text-transparent">
            Taken
          </h1>
          <p className="text-muted-foreground text-sm">Taakbeheer — real-time via Convex</p>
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
            onClick={() => { setShowCreateForm(true); setEditingId(null); }}
            className="bg-violet-600 hover:bg-violet-500 text-white"
          >
            <svg className="h-4 w-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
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

      {/* Sort + filter bars (list view only) */}
      {viewMode === "list" && (
        <>
          <SortBar sortMode={sortMode} onChange={setSortMode} />
          <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 scrollbar-none">
            {(["all", "open", "in_progress", "done", "cancelled"] as FilterStatus[]).map((s) => (
              <button
                key={s}
                onClick={() => setFilterStatus(s)}
                className={`px-3 py-1.5 text-sm rounded-md transition-colors whitespace-nowrap flex-shrink-0 ${
                  filterStatus === s
                    ? "bg-violet-500/20 text-violet-300 border border-violet-500/40"
                    : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
                }`}
              >
                {s === "all" ? "Alles" : STATUS_CONFIG[s]?.label || s}
              </button>
            ))}
          </div>
          {sortMode === "custom" && (
            <p className="text-[11px] text-muted-foreground/50 -mt-2 flex items-center gap-1">
              <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 24 24">
                <circle cx="9" cy="6" r="1.5" /><circle cx="15" cy="6" r="1.5" />
                <circle cx="9" cy="12" r="1.5" /><circle cx="15" cy="12" r="1.5" />
                <circle cx="9" cy="18" r="1.5" /><circle cx="15" cy="18" r="1.5" />
              </svg>
              Houd vast en sleep om taken te herschikken
            </p>
          )}
        </>
      )}

      {/* Create form */}
      {showCreateForm && (
        <CreateTaskForm
          generateUploadUrl={generateUploadUrl}
          onSubmit={async (data) => { await createTask({ ...data, mediaStorageId: data.mediaStorageId as Id<"_storage"> | undefined }); setShowCreateForm(false); }}
          onCancel={() => setShowCreateForm(false)}
        />
      )}

      {/* Views */}
      {viewMode === "list" ? (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={(e) => setActiveDragId(e.active.id as Id<"tasks">)}
          onDragEnd={handleDragEnd}
          onDragCancel={() => setActiveDragId(null)}
        >
          <SortableContext
            items={filteredTasks?.map((t) => t._id) ?? []}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-2">
              {filteredTasks === undefined ? (
                [1, 2, 3].map((i) => (
                  <div key={i} className="h-20 rounded-lg bg-card animate-pulse border border-border/30" />
                ))
              ) : filteredTasks.length === 0 ? (
                <Card>
                  <CardContent className="py-12 text-center">
                    <p className="text-muted-foreground">Geen taken gevonden</p>
                  </CardContent>
                </Card>
              ) : (
                filteredTasks.map((task) => (
                  <SortableTaskRow
                    key={task._id}
                    task={task}
                    isDraggable={isDraggable}
                    isEditing={editingId === task._id}
                    now={now}
                    onEdit={() => setEditingId(editingId === task._id ? null : task._id)}
                    onStatusChange={async (status) => { await updateTask({ id: task._id, status }); }}
                    onUpdate={async (data) => { await updateTask({ id: task._id, ...data }); setEditingId(null); }}
                    onDelete={async () => { await removeTask({ id: task._id }); }}
                    onTaskClick={() => setSelectedTaskId(task._id)}
                  />
                ))
              )}
            </div>
          </SortableContext>

          <DragOverlay dropAnimation={{ duration: 150, easing: "ease" }}>
            {activeDragTask && (
              <div className="opacity-90 scale-[1.02] shadow-2xl shadow-violet-500/20 rounded-lg">
                <TaskRowDisplay task={activeDragTask} now={now} />
              </div>
            )}
          </DragOverlay>
        </DndContext>
      ) : (
        <KanbanBoard
          tasks={tasks}
          now={now}
          onStatusChange={async (id, status) => { await updateTask({ id, status }); }}
          onDelete={async (id) => { await removeTask({ id }); }}
          onTaskClick={setSelectedTaskId}
        />
      )}

      {/* Task detail modal */}
      {selectedTaskId && tasks && (
        <TaskDetailModal
          task={tasks.find((t) => t._id === selectedTaskId) ?? null}
          now={now}
          onClose={() => setSelectedTaskId(null)}
          onUpdate={async (data) => { await updateTask({ id: selectedTaskId, ...data }); }}
          onDelete={async () => { await removeTask({ id: selectedTaskId }); setSelectedTaskId(null); }}
          generateUploadUrl={generateUploadUrl}
        />
      )}
    </div>
  );
}

// ─── Task row (non-draggable display, used in DragOverlay) ────────────────────

function TaskRowDisplay({ task, now }: { task: TaskData; now: number }) {
  const statusConf = STATUS_CONFIG[task.status];
  const prioConf = PRIORITY_CONFIG[task.priority];
  return (
    <div className={`rounded-lg border bg-card px-3 py-3 sm:px-4`}>
      <div className="flex items-start gap-3">
        <div className={`flex-shrink-0 mt-1.5 h-5 w-5 rounded-full border-2 ${
          task.status === "done" ? "bg-emerald-500 border-emerald-500" :
          task.status === "in_progress" ? "border-amber-500 bg-amber-500/30" :
          "border-muted-foreground/40"
        }`} />
        <div className={`flex-shrink-0 mt-2 h-2 w-2 rounded-full ${prioConf.dot}`} />
        <div className="flex-1 min-w-0">
          <span className={`text-sm font-medium ${task.status === "done" ? "line-through text-muted-foreground" : ""}`}>
            {task.name}
          </span>
          <TimeTracking task={task} now={now} />
        </div>
        <Badge className={`text-[10px] border ${statusConf.bg} ${statusConf.color} flex-shrink-0`}>
          {statusConf.label}
        </Badge>
      </div>
    </div>
  );
}

// ─── Task row ─────────────────────────────────────────────────────────────────

function TaskRow({
  task,
  isDraggable,
  dragListeners,
  dragAttributes,
  isEditing,
  now,
  onEdit,
  onStatusChange,
  onUpdate,
  onDelete,
  onTaskClick,
}: {
  task: TaskData;
  isDraggable: boolean;
  dragListeners?: SyntheticListenerMap;
  dragAttributes?: DraggableAttributes;
  isEditing: boolean;
  now: number;
  onEdit: () => void;
  onStatusChange: (status: TaskStatus) => Promise<void>;
  onUpdate: (data: Record<string, unknown>) => Promise<void>;
  onDelete: () => Promise<void>;
  onTaskClick?: () => void;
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
        className={`rounded-lg border bg-card px-2 sm:px-3 py-3 transition-all hover:border-violet-500/30 ${
          task.status === "done" || task.status === "cancelled" ? "opacity-60" : ""
        }`}
      >
        <div className="flex items-start gap-2">
          {/* Drag handle */}
          {isDraggable ? (
            <DragHandle {...dragListeners} {...dragAttributes} />
          ) : (
            <div className="w-2 flex-shrink-0" />
          )}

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
              <svg className="h-full w-full text-white p-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                <path d="M5 13l4 4L19 7" />
              </svg>
            )}
          </button>

          {/* Priority dot */}
          <div className={`flex-shrink-0 mt-1.5 h-2 w-2 rounded-full ${prioConf.dot}`} title={prioConf.label} />

          {/* Content */}
          <div className="flex-1 min-w-0 cursor-pointer" onClick={onTaskClick}>
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`text-sm font-medium ${task.status === "done" ? "line-through text-muted-foreground" : ""}`}>
                {task.name}
              </span>
              {task.labels?.map((label) => (
                <Badge key={label} variant="outline" className="text-[10px] px-1.5 py-0">{label}</Badge>
              ))}
            </div>
            {task.description && (
              <p className="text-xs text-muted-foreground truncate mt-0.5">{task.description}</p>
            )}
            
            {/* Foto thumbnail */}
            {task.mediaUrl && (
              <div className="mt-2">
                <img 
                  src={task.mediaUrl} 
                  alt="Taak foto" 
                  className="h-16 w-auto rounded-md object-cover border border-border/50 cursor-pointer hover:opacity-80 transition-opacity"
                  onClick={(e) => {
                    e.stopPropagation();
                    window.open(task.mediaUrl!, '_blank');
                  }}
                />
              </div>
            )}

            {/* Time tracking */}
            <TimeTracking task={task} now={now} />

            {/* Mobile meta */}
            <div className="flex items-center gap-2 mt-2 flex-wrap sm:hidden">
              <Badge className={`text-[10px] border ${statusConf.bg} ${statusConf.color}`}>
                {statusConf.label}
              </Badge>
              <SourceBadge task={task} />
              {task.dueDate && (
                <span className="text-[10px] text-muted-foreground font-mono">{task.dueDate}</span>
              )}
              <div className="flex gap-1 ml-auto">
                <button onClick={onEdit} className="p-1.5 rounded hover:bg-accent/50 text-muted-foreground hover:text-foreground" title="Bewerken">
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
                    <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
                  </svg>
                </button>
                <button onClick={onDelete} className="p-1.5 rounded hover:bg-red-500/20 text-muted-foreground hover:text-red-400" title="Verwijderen">
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                  </svg>
                </button>
              </div>
            </div>
          </div>

          {/* Desktop meta */}
          <div className="hidden sm:flex items-center gap-3 flex-shrink-0">
            {task.assignee && (
              <span className="text-xs text-muted-foreground">
                {task.assignee === "marten" ? "Marten" : task.assignee}
              </span>
            )}
            <SourceBadge task={task} />
            {task.dueDate && (
              <span className="text-xs text-muted-foreground font-mono">{task.dueDate}</span>
            )}
            <Badge className={`text-[10px] border ${statusConf.bg} ${statusConf.color}`}>
              {statusConf.label}
            </Badge>

            {/* Desktop actions */}
            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <button onClick={onEdit} className="p-1 rounded hover:bg-accent/50 text-muted-foreground hover:text-foreground" title="Bewerken">
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
                  <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
                </svg>
              </button>
              <button onClick={onDelete} className="p-1 rounded hover:bg-red-500/20 text-muted-foreground hover:text-red-400" title="Verwijderen">
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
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

// ─── Stat card ────────────────────────────────────────────────────────────────

function StatCard({ label, value, color }: { label: string; value: number; color?: string }) {
  return (
    <div className="rounded-lg border border-border/30 bg-card px-3 py-2 sm:px-4 sm:py-3">
      <p className="text-[10px] sm:text-xs text-muted-foreground">{label}</p>
      <p className={`text-xl sm:text-2xl font-bold ${color || "text-foreground"}`}>{value}</p>
    </div>
  );
}

// ─── Task detail modal ────────────────────────────────────────────────────────

function DatePickerField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const selected = value ? new Date(value + "T00:00:00") : undefined;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-left flex items-center justify-between hover:border-violet-500/50 transition-colors"
        >
          <span className={value ? "" : "text-muted-foreground"}>
            {value ? new Date(value + "T00:00:00").toLocaleDateString("nl-NL", { day: "numeric", month: "long", year: "numeric" }) : "Kies datum..."}
          </span>
          <svg className="h-4 w-4 text-muted-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <path d="M16 2v4M8 2v4M3 10h18" />
          </svg>
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={selected}
          onSelect={(date) => {
            if (date) {
              const y = date.getFullYear();
              const m = String(date.getMonth() + 1).padStart(2, "0");
              const d = String(date.getDate()).padStart(2, "0");
              onChange(`${y}-${m}-${d}`);
            } else {
              onChange("");
            }
            setOpen(false);
          }}
          locale={nl}
          initialFocus
        />
        {value && (
          <div className="border-t px-3 py-2">
            <button onClick={() => { onChange(""); setOpen(false); }} className="text-xs text-muted-foreground hover:text-red-400 transition-colors">
              Datum wissen
            </button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

function TaskDetailModal({
  task,
  now,
  onClose,
  onUpdate,
  onDelete,
  generateUploadUrl,
}: {
  task: TaskData | null;
  now: number;
  onClose: () => void;
  onUpdate: (data: Record<string, unknown>) => Promise<void>;
  onDelete: () => Promise<void>;
  generateUploadUrl: () => Promise<string>;
}) {
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editPriority, setEditPriority] = useState<TaskPriority>("medium");
  const [editStatus, setEditStatus] = useState<TaskStatus>("open");
  const [editAssignee, setEditAssignee] = useState("");
  const [editDueDate, setEditDueDate] = useState("");
  const [editSourceUrl, setEditSourceUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [mediaStorageId, setMediaStorageId] = useState<string | undefined>(undefined);
  const [mediaType, setMediaType] = useState<MediaType | undefined>(undefined);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") { if (editing) setEditing(false); else onClose(); }
    };
    document.addEventListener("keydown", handleEsc);
    return () => document.removeEventListener("keydown", handleEsc);
  }, [onClose, editing]);

  function startEditing() {
    if (!task) return;
    setEditName(task.name);
    setEditDesc(task.description || "");
    setEditPriority(task.priority);
    setEditStatus(task.status);
    setEditAssignee(task.assignee || "");
    setEditDueDate(task.dueDate || "");
    setEditSourceUrl(task.sourceUrl || "");
    setMediaStorageId(undefined);
    setMediaType(undefined);
    setEditing(true);
  }

  async function handleSave() {
    setSaving(true);
    const data: Record<string, unknown> = {
      name: editName.trim(),
      description: editDesc.trim() || undefined,
      priority: editPriority,
      status: editStatus,
      assignee: editAssignee.trim() || undefined,
      dueDate: editDueDate || undefined,
      sourceUrl: editSourceUrl.trim() || undefined,
    };
    if (mediaStorageId) {
      data.mediaStorageId = mediaStorageId;
      data.mediaType = mediaType;
    }
    await onUpdate(data);
    setSaving(false);
    setEditing(false);
  }

  if (!task) return null;

  const statusConf = STATUS_CONFIG[task.status];
  const prioConf = PRIORITY_CONFIG[task.priority];
  const created = new Date(task._creationTime);

  const transitions: { label: string; status: TaskStatus }[] = [];
  if (task.status !== "in_progress" && task.status !== "done")
    transitions.push({ label: "Start", status: "in_progress" });
  if (task.status !== "done")
    transitions.push({ label: "Afronden", status: "done" });
  if (task.status !== "open" && task.status !== "cancelled")
    transitions.push({ label: "Heropen", status: "open" });
  if (task.status !== "cancelled")
    transitions.push({ label: "Annuleer", status: "cancelled" });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" onClick={onClose}>
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />

      {/* Modal */}
      <div
        className="relative w-full max-w-3xl mx-4 max-h-[92vh] overflow-y-auto rounded-xl border border-border/50 bg-card shadow-2xl shadow-violet-500/10"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-border/30 bg-card/95 backdrop-blur-sm px-6 py-5">
          <div className="flex-1 min-w-0">
            {editing ? (
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full text-xl font-semibold bg-transparent border-b border-violet-500/50 focus:border-violet-500 outline-none pb-1"
                autoFocus
              />
            ) : (
              <>
                <div className="flex items-center gap-2 mb-2">
                  <Badge className={`text-xs border ${statusConf.bg} ${statusConf.color}`}>
                    {statusConf.label}
                  </Badge>
                  <div className="flex items-center gap-1.5">
                    <div className={`h-2.5 w-2.5 rounded-full ${prioConf.dot}`} />
                    <span className="text-xs text-muted-foreground">{prioConf.label} prioriteit</span>
                  </div>
                </div>
                <h2 className={`text-xl font-semibold leading-snug ${task.status === "done" ? "line-through text-muted-foreground" : ""}`}>
                  {task.name}
                </h2>
              </>
            )}
          </div>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-accent/50 text-muted-foreground hover:text-foreground transition-colors flex-shrink-0">
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="px-6 py-5 space-y-5">
          {editing ? (
            /* ── Edit mode ── */
            <div className="space-y-5">
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Beschrijving</label>
                <textarea
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm focus:border-violet-500 focus:outline-none min-h-[120px]"
                  placeholder="Beschrijving..."
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Status</label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as TaskStatus)}
                    className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                  >
                    <option value="open">Open</option>
                    <option value="in_progress">Bezig</option>
                    <option value="done">Klaar</option>
                    <option value="cancelled">Geannuleerd</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Prioriteit</label>
                  <select
                    value={editPriority}
                    onChange={(e) => setEditPriority(e.target.value as TaskPriority)}
                    className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                  >
                    <option value="high">Hoog</option>
                    <option value="medium">Midden</option>
                    <option value="low">Laag</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Toegewezen aan</label>
                  <input
                    type="text"
                    value={editAssignee}
                    onChange={(e) => setEditAssignee(e.target.value)}
                    className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                    placeholder="bijv. marten"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Deadline</label>
                  <DatePickerField value={editDueDate} onChange={setEditDueDate} />
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Bron link (email, meeting, etc.)</label>
                <input
                  type="url"
                  value={editSourceUrl}
                  onChange={(e) => setEditSourceUrl(e.target.value)}
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                  placeholder="https://mail.google.com/..."
                />
              </div>

              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1.5 block">Bestand toevoegen</label>
                <MediaUpload
                  generateUploadUrl={generateUploadUrl}
                  currentMediaUrl={task.mediaUrl ?? undefined}
                  currentMediaType={task.mediaType}
                  onUploaded={(id, type) => { setMediaStorageId(id); setMediaType(type); }}
                />
              </div>

              <div className="flex gap-2 justify-end pt-3 border-t border-border/30">
                <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(false)}>Annuleren</Button>
                <Button
                  size="sm"
                  disabled={!editName.trim() || saving}
                  className="bg-violet-600 hover:bg-violet-500 text-white"
                  onClick={handleSave}
                >
                  {saving ? "Opslaan..." : "Opslaan"}
                </Button>
              </div>
            </div>
          ) : (
            /* ── View mode ── */
            <>
              {/* Description */}
              {task.description && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-2">Beschrijving</p>
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">{task.description}</p>
                </div>
              )}

              {/* Media */}
              {task.mediaUrl && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-2">Bijlage</p>
                  {task.mediaType === "video" ? (
                    <video src={task.mediaUrl} controls className="max-w-full rounded-lg border border-border/50" />
                  ) : (
                    <img
                      src={task.mediaUrl}
                      alt="Taak bijlage"
                      className="max-w-full max-h-80 rounded-lg border border-border/50 cursor-pointer hover:opacity-90 transition-opacity"
                      onClick={() => window.open(task.mediaUrl!, "_blank")}
                    />
                  )}
                </div>
              )}

              {/* Meta grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {task.assignee && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-0.5">Toegewezen aan</p>
                    <p className="text-sm">{task.assignee === "marten" ? "Marten" : task.assignee}</p>
                  </div>
                )}
                {task.source && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-0.5">Bron</p>
                    {task.sourceUrl ? (
                      <a href={task.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-400 hover:text-blue-300 transition-colors inline-flex items-center gap-1">
                        {SOURCE_ICONS[task.source] || ""} {SOURCE_LABELS[task.source] || task.source} ↗
                      </a>
                    ) : (
                      <p className="text-sm">{SOURCE_ICONS[task.source] || ""} {SOURCE_LABELS[task.source] || task.source}</p>
                    )}
                    {task.sourceDate && (
                      <p className="text-xs text-muted-foreground mt-0.5">Ontvangen: {formatSourceDate(task.sourceDate)}</p>
                    )}
                  </div>
                )}
                {task.dueDate && (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground mb-0.5">Deadline</p>
                    <p className="text-sm">{new Date(task.dueDate + "T00:00:00").toLocaleDateString("nl-NL", { day: "numeric", month: "long", year: "numeric" })}</p>
                  </div>
                )}
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-0.5">Aangemaakt</p>
                  <p className="text-sm">{created.toLocaleDateString("nl-NL", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</p>
                </div>
              </div>

              <TimeTracking task={task} now={now} />

              {/* Labels */}
              {task.labels && task.labels.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1.5">Labels</p>
                  <div className="flex flex-wrap gap-1.5">
                    {task.labels.map((label) => (
                      <Badge key={label} variant="outline" className="text-xs">{label}</Badge>
                    ))}
                  </div>
                </div>
              )}

              {/* Links */}
              {(task.sourceUrl || task.notionUrl) && (
                <div className="flex flex-wrap gap-3">
                  {task.sourceUrl && (
                    <a href={task.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm text-blue-400 hover:text-blue-300 transition-colors">
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                        <path d="M22 6l-10 7L2 6" />
                      </svg>
                      {task.source === "email" ? "Open email" : "Open bron"}
                    </a>
                  )}
                  {task.notionUrl && (
                    <a href={task.notionUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm text-violet-400 hover:text-violet-300 transition-colors">
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                      </svg>
                      Openen in Notion
                    </a>
                  )}
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-wrap gap-2 pt-3 border-t border-border/30">
                {transitions.map((t) => (
                  <button
                    key={t.status}
                    onClick={() => onUpdate({ status: t.status })}
                    className="px-3 py-1.5 text-xs rounded-md border border-border/50 text-muted-foreground hover:text-foreground hover:bg-accent/50 transition-colors"
                  >
                    {t.label}
                  </button>
                ))}
                <div className="flex-1" />
                <button onClick={startEditing} className="px-3 py-1.5 text-xs rounded-md border border-violet-500/30 text-violet-400 hover:text-violet-300 hover:bg-violet-500/10 transition-colors">
                  Bewerken
                </button>
                <button onClick={onDelete} className="px-3 py-1.5 text-xs rounded-md border border-red-500/30 text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors">
                  Verwijderen
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Kanban board ─────────────────────────────────────────────────────────────

function KanbanBoard({
  tasks,
  now,
  onStatusChange,
  onDelete,
  onTaskClick,
}: {
  tasks: TaskData[] | undefined;
  now: number;
  onStatusChange: (id: Id<"tasks">, status: TaskStatus) => Promise<void>;
  onDelete: (id: Id<"tasks">) => Promise<void>;
  onTaskClick?: (id: Id<"tasks">) => void;
}) {
  const [activeDragId, setActiveDragId] = useState<Id<"tasks"> | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } }),
  );

  if (!tasks) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {BOARD_COLUMNS.map((col) => (
          <div key={col} className="h-96 rounded-lg bg-card animate-pulse border border-border/30" />
        ))}
      </div>
    );
  }

  const grouped = BOARD_COLUMNS.reduce((acc, status) => {
    acc[status] = tasks.filter((t) => t.status === status);
    return acc;
  }, {} as Record<TaskStatus, TaskData[]>);

  const activeDragTask = activeDragId ? tasks.find((t) => t._id === activeDragId) : null;

  function handleDragStart(event: DragStartEvent) {
    setActiveDragId(event.active.id as Id<"tasks">);
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    setActiveDragId(null);
    if (!over || !tasks) return;
    const newStatus = over.id as TaskStatus;
    const task = tasks.find((t) => t._id === active.id);
    if (task && task.status !== newStatus) {
      onStatusChange(task._id, newStatus);
    }
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={rectIntersection}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveDragId(null)}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-start">
        {BOARD_COLUMNS.map((status) => (
          <KanbanColumn
            key={status}
            status={status}
            tasks={grouped[status] || []}
            now={now}
            isDragging={activeDragId !== null}
            onStatusChange={onStatusChange}
            onDelete={onDelete}
            onTaskClick={onTaskClick}
          />
        ))}
      </div>

      <DragOverlay dropAnimation={{ duration: 150, easing: "ease" }}>
        {activeDragTask && (
          <div className="opacity-90 scale-[1.02] shadow-2xl shadow-violet-500/20 rounded-lg">
            <KanbanCardContent task={activeDragTask} now={now} />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

// ─── Kanban column (droppable) ────────────────────────────────────────────────

function KanbanColumn({
  status,
  tasks,
  now,
  isDragging,
  onStatusChange,
  onDelete,
  onTaskClick,
}: {
  status: TaskStatus;
  tasks: TaskData[];
  now: number;
  isDragging: boolean;
  onStatusChange: (id: Id<"tasks">, status: TaskStatus) => Promise<void>;
  onDelete: (id: Id<"tasks">) => Promise<void>;
  onTaskClick?: (id: Id<"tasks">) => void;
}) {
  const conf = STATUS_CONFIG[status];
  const { setNodeRef, isOver } = useDroppable({ id: status });

  const dotColor =
    status === "open" ? "bg-blue-500" :
    status === "in_progress" ? "bg-amber-500" :
    status === "done" ? "bg-emerald-500" : "bg-neutral-500";

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <div className={`h-2.5 w-2.5 rounded-full ${dotColor}`} />
          <span className={`text-sm font-semibold ${conf.color}`}>{conf.label}</span>
        </div>
        <span className="text-xs text-muted-foreground bg-accent/50 rounded-full px-2 py-0.5">
          {tasks.length}
        </span>
      </div>

      <div
        ref={setNodeRef}
        className={`space-y-2 min-h-[200px] rounded-lg border p-2 transition-colors duration-150 ${
          isOver
            ? "border-violet-500/60 bg-violet-500/8 shadow-[inset_0_0_16px_rgba(139,92,246,0.08)]"
            : isDragging
              ? "border-border/40 bg-card/50"
              : "border-border/20 bg-card/30"
        }`}
      >
        {tasks.length === 0 ? (
          <div className={`flex items-center justify-center h-[180px] transition-colors ${isOver ? "text-violet-400/60" : ""}`}>
            <p className={`text-xs ${isOver ? "text-violet-400/60" : "text-muted-foreground/40"}`}>
              {isOver ? "Loslaten om hier te plaatsen" : "Geen taken"}
            </p>
          </div>
        ) : (
          tasks.map((task) => (
            <DraggableKanbanCard
              key={task._id}
              task={task}
              now={now}
              onStatusChange={onStatusChange}
              onDelete={onDelete}
              onTaskClick={onTaskClick}
            />
          ))
        )}
      </div>
    </div>
  );
}

// ─── Draggable kanban card wrapper ────────────────────────────────────────────

function DraggableKanbanCard({
  task,
  now,
  onStatusChange,
  onDelete,
  onTaskClick,
}: {
  task: TaskData;
  now: number;
  onStatusChange: (id: Id<"tasks">, status: TaskStatus) => Promise<void>;
  onDelete: (id: Id<"tasks">) => Promise<void>;
  onTaskClick?: (id: Id<"tasks">) => void;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: task._id });

  return (
    <div ref={setNodeRef} style={{ opacity: isDragging ? 0.35 : 1 }}>
      <KanbanCardContent
        task={task}
        now={now}
        dragListeners={listeners}
        dragAttributes={attributes}
        onStatusChange={onStatusChange}
        onDelete={onDelete}
        onTaskClick={onTaskClick}
      />
    </div>
  );
}

// ─── Kanban card content ──────────────────────────────────────────────────────

function KanbanCardContent({
  task,
  now,
  dragListeners,
  dragAttributes,
  onStatusChange,
  onDelete,
  onTaskClick,
}: {
  task: TaskData;
  now: number;
  dragListeners?: SyntheticListenerMap;
  dragAttributes?: DraggableAttributes;
  onStatusChange?: (id: Id<"tasks">, status: TaskStatus) => Promise<void>;
  onDelete?: (id: Id<"tasks">) => Promise<void>;
  onTaskClick?: (id: Id<"tasks">) => void;
}) {
  const prioConf = PRIORITY_CONFIG[task.priority];

  const transitions: { label: string; status: TaskStatus }[] = [];
  if (onStatusChange) {
    if (task.status !== "in_progress" && task.status !== "done")
      transitions.push({ label: "Start", status: "in_progress" });
    if (task.status !== "done")
      transitions.push({ label: "Klaar", status: "done" });
    if (task.status !== "open" && task.status !== "cancelled")
      transitions.push({ label: "Heropen", status: "open" });
    if (task.status !== "cancelled")
      transitions.push({ label: "Annuleer", status: "cancelled" });
  }

  return (
    <div className="group rounded-lg border border-border/40 bg-card space-y-2 transition-all hover:border-violet-500/30 hover:shadow-[0_0_12px_rgba(139,92,246,0.1)]">
      {/* Drag handle strip */}
      <div
        {...dragListeners}
        {...dragAttributes}
        className="flex items-center justify-center pt-2 pb-0 px-3 cursor-grab active:cursor-grabbing touch-none"
        title="Slepen om van kolom te wisselen"
      >
        <svg className="h-3 w-8 text-muted-foreground/20 group-hover:text-muted-foreground/50 transition-colors" fill="currentColor" viewBox="0 0 32 12">
          <circle cx="8" cy="3" r="1.5" /><circle cx="16" cy="3" r="1.5" /><circle cx="24" cy="3" r="1.5" />
          <circle cx="8" cy="9" r="1.5" /><circle cx="16" cy="9" r="1.5" /><circle cx="24" cy="9" r="1.5" />
        </svg>
      </div>

      <div className="px-3 pb-3 space-y-2">
        {/* Priority + assignee */}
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
        <div className={onTaskClick ? "cursor-pointer" : ""} onClick={() => onTaskClick?.(task._id)}>
          <p className={`text-sm font-medium leading-snug ${task.status === "done" ? "line-through text-muted-foreground" : ""}`}>
            {task.name}
          </p>

          {task.description && (
            <p className="text-xs text-muted-foreground line-clamp-2 mt-1">{task.description}</p>
          )}
        </div>

        <TimeTracking task={task} now={now} />

        {/* Labels + due date */}
        <div className="flex flex-wrap items-center gap-1.5">
          {task.labels?.map((label) => (
            <Badge key={label} variant="outline" className="text-[10px] px-1.5 py-0">{label}</Badge>
          ))}
          <SourceBadge task={task} />
          {task.dueDate && (
            <span className="text-[10px] text-muted-foreground font-mono ml-auto">{task.dueDate}</span>
          )}
        </div>

        {/* Quick-transition buttons + delete */}
        {(transitions.length > 0 || onDelete) && (
          <div className="flex gap-1 pt-1 opacity-0 group-hover:opacity-100 transition-opacity border-t border-border/20">
            {transitions.map((t) => (
              <button
                key={t.status}
                onClick={() => onStatusChange?.(task._id, t.status)}
                className="flex-1 text-[10px] py-1 rounded text-muted-foreground hover:text-foreground hover:bg-accent/50 transition-colors"
              >
                {t.label}
              </button>
            ))}
            {onDelete && (
              <button
                onClick={() => onDelete(task._id)}
                className="px-2 py-1 rounded text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors"
                title="Verwijderen"
              >
                <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                </svg>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Create task form ─────────────────────────────────────────────────────────

function CreateTaskForm({
  generateUploadUrl,
  onSubmit,
  onCancel,
}: {
  generateUploadUrl: () => Promise<string>;
  onSubmit: (data: {
    name: string;
    description?: string;
    priority?: TaskPriority;
    assignee?: string;
    dueDate?: string;
    labels?: string[];
    mediaStorageId?: string;
    mediaType?: MediaType;
  }) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [assignee, setAssignee] = useState("marten");
  const [dueDate, setDueDate] = useState("");
  const [labelsInput, setLabelsInput] = useState("");
  const [mediaStorageId, setMediaStorageId] = useState<string | undefined>(undefined);
  const [mediaType, setMediaType] = useState<MediaType | undefined>(undefined);
  const [mediaPreviewUrl, setMediaPreviewUrl] = useState<string | undefined>(undefined);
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
        ? labelsInput.split(",").map((l) => l.trim()).filter(Boolean)
        : undefined,
      mediaStorageId,
      mediaType,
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
              <label className="text-[11px] sm:text-xs text-muted-foreground">Beschrijving</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full mt-1 rounded-md border border-border bg-background px-2.5 py-1.5 sm:px-3 sm:py-2 text-sm focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500 min-h-[48px] sm:min-h-[60px]"
                placeholder="Extra context..."
                rows={2}
              />
            </div>
            <div>
              <label className="text-[11px] sm:text-xs text-muted-foreground">Prioriteit</label>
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
              <label className="text-[11px] sm:text-xs text-muted-foreground">Toegewezen aan</label>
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
              <label className="text-[11px] sm:text-xs text-muted-foreground">Labels (komma-gescheiden)</label>
              <input
                type="text"
                value={labelsInput}
                onChange={(e) => setLabelsInput(e.target.value)}
                className="w-full mt-1 rounded-md border border-border bg-background px-2.5 py-1.5 sm:px-3 sm:py-2 text-sm focus:border-violet-500 focus:outline-none"
                placeholder="werk, pontifexx"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-[11px] sm:text-xs text-muted-foreground">Foto</label>
              <div className="mt-1">
                <MediaUpload
                  generateUploadUrl={generateUploadUrl}
                  currentMediaUrl={mediaPreviewUrl}
                  currentMediaType={mediaType}
                  onUploaded={(storageId, type) => {
                    setMediaStorageId(storageId);
                    setMediaType(type);
                    setMediaPreviewUrl("uploaded");
                  }}
                  onRemove={() => {
                    setMediaStorageId(undefined);
                    setMediaType(undefined);
                    setMediaPreviewUrl(undefined);
                  }}
                />
              </div>
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <Button type="button" variant="ghost" size="sm" onClick={onCancel}>Annuleren</Button>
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

// ─── Edit task form ───────────────────────────────────────────────────────────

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
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>Annuleren</Button>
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

// ─── Media Upload Component ───────────────────────────────────────────────────

function MediaUpload({
  generateUploadUrl,
  currentMediaUrl,
  currentMediaType,
  onUploaded,
  onRemove,
}: {
  generateUploadUrl: () => Promise<string>;
  currentMediaUrl?: string;
  currentMediaType?: MediaType;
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
      <div className="relative rounded-md border border-border overflow-hidden max-w-xs">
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
      className={`rounded-md border-2 border-dashed transition-colors cursor-pointer px-4 py-6 text-center max-w-xs ${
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
