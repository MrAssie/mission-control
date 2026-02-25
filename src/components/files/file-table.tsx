"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RelativeTime } from "@/components/shared/relative-time";
import { cn } from "@/lib/utils";
import type { FileEntry } from "@/lib/types";

function Checkbox({ checked, onChange, className }: { checked: boolean; onChange: () => void; className?: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={onChange}
      className={cn(
        "h-4 w-4 shrink-0 rounded border transition-colors flex items-center justify-center",
        checked
          ? "bg-primary border-primary text-primary-foreground"
          : "border-muted-foreground/30 hover:border-muted-foreground/60 bg-transparent",
        className
      )}
    >
      {checked && (
        <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
          <polyline points="20 6 9 17 4 12" />
        </svg>
      )}
    </button>
  );
}

interface FileTableProps {
  entries: FileEntry[];
  selected: Set<string>;
  onToggleSelect: (path: string) => void;
  onToggleAll: () => void;
  onNavigate: (path: string) => void;
  onOpenFile: (entry: FileEntry) => void;
  onStartRename: (entry: FileEntry) => void;
  renamingEntry: FileEntry | null;
  renameValue: string;
  onRenameChange: (value: string) => void;
  onRenameSubmit: () => void;
  onRenameCancel: () => void;
}

const FILE_ICONS: Record<string, React.ReactNode> = {
  directory: (
    <svg className="h-5 w-5 text-blue-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
    </svg>
  ),
  pdf: (
    <svg className="h-5 w-5 text-red-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
    </svg>
  ),
  docx: (
    <svg className="h-5 w-5 text-blue-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" x2="8" y1="13" y2="13" />
      <line x1="16" x2="8" y1="17" y2="17" />
    </svg>
  ),
  wav: (
    <svg className="h-5 w-5 text-green-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="16" r="3" />
    </svg>
  ),
  mp3: (
    <svg className="h-5 w-5 text-green-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="16" r="3" />
    </svg>
  ),
  pptx: (
    <svg className="h-5 w-5 text-orange-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
    </svg>
  ),
  xlsx: (
    <svg className="h-5 w-5 text-emerald-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
    </svg>
  ),
  html: (
    <svg className="h-5 w-5 text-violet-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <polyline points="16 18 22 12 16 6" />
      <polyline points="8 6 2 12 8 18" />
    </svg>
  ),
  md: (
    <svg className="h-5 w-5 text-muted-foreground shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" x2="8" y1="13" y2="13" />
      <line x1="16" x2="8" y1="17" y2="17" />
    </svg>
  ),
  py: (
    <svg className="h-5 w-5 text-yellow-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <polyline points="16 18 22 12 16 6" />
      <polyline points="8 6 2 12 8 18" />
    </svg>
  ),
  sh: (
    <svg className="h-5 w-5 text-muted-foreground shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <polyline points="4 17 10 11 4 5" />
      <line x1="12" x2="20" y1="19" y2="19" />
    </svg>
  ),
  png: (
    <svg className="h-5 w-5 text-pink-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
      <circle cx="9" cy="9" r="2" />
      <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
    </svg>
  ),
  jpg: (
    <svg className="h-5 w-5 text-pink-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
      <circle cx="9" cy="9" r="2" />
      <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
    </svg>
  ),
};

const DEFAULT_FILE_ICON = (
  <svg className="h-5 w-5 text-muted-foreground shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
  </svg>
);

const EXT_LABELS: Record<string, string> = {
  docx: "Word",
  xlsx: "Excel",
  pptx: "PowerPoint",
  pdf: "PDF",
  wav: "Audio",
  mp3: "Audio",
  html: "HTML",
  md: "Markdown",
  py: "Python",
  sh: "Script",
  json: "JSON",
  jsonl: "JSONL",
  txt: "Tekst",
  png: "Afbeelding",
  jpg: "Afbeelding",
  jpeg: "Afbeelding",
  gif: "Afbeelding",
  svg: "SVG",
  webp: "Afbeelding",
  csv: "CSV",
  yaml: "YAML",
  yml: "YAML",
};

export function formatSize(bytes?: number): string {
  if (bytes === undefined) return "-";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getIcon(entry: FileEntry): React.ReactNode {
  if (entry.type === "directory") return FILE_ICONS.directory;
  if (entry.extension && FILE_ICONS[entry.extension]) return FILE_ICONS[entry.extension];
  return DEFAULT_FILE_ICON;
}

function formatDate(timestamp?: number): string {
  if (!timestamp) return "-";
  return new Date(timestamp).toLocaleDateString("nl-NL", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function FileTable({
  entries,
  selected,
  onToggleSelect,
  onToggleAll,
  onNavigate,
  onOpenFile,
  onStartRename,
  renamingEntry,
  renameValue,
  onRenameChange,
  onRenameSubmit,
  onRenameCancel,
}: FileTableProps) {
  const allSelected = entries.length > 0 && entries.every((e) => selected.has(e.path));

  if (entries.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
        <svg className="h-12 w-12 mb-3 opacity-30" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
        </svg>
        <p className="text-sm">Lege map</p>
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-10">
            <Checkbox checked={allSelected} onChange={onToggleAll} />
          </TableHead>
          <TableHead>Naam</TableHead>
          <TableHead>Type</TableHead>
          <TableHead>Grootte</TableHead>
          <TableHead>Gewijzigd</TableHead>
          <TableHead className="w-10"></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {entries.map((entry) => {
          const isSelected = selected.has(entry.path);
          const isRenaming = renamingEntry?.path === entry.path;

          return (
            <TableRow
              key={entry.path}
              className={isSelected ? "bg-accent/40" : undefined}
            >
              <TableCell>
                <Checkbox
                  checked={isSelected}
                  onChange={() => onToggleSelect(entry.path)}
                />
              </TableCell>

              <TableCell>
                {isRenaming ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={renameValue}
                      onChange={(e) => onRenameChange(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") onRenameSubmit();
                        if (e.key === "Escape") onRenameCancel();
                      }}
                      className="h-7 px-2 text-sm rounded border bg-background w-48 focus:outline-none focus:ring-1 focus:ring-primary"
                      autoFocus
                    />
                    <Button size="xs" variant="secondary" onClick={onRenameSubmit}>
                      Opslaan
                    </Button>
                    <Button size="xs" variant="ghost" onClick={onRenameCancel}>
                      <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path d="M18 6 6 18M6 6l12 12" />
                      </svg>
                    </Button>
                  </div>
                ) : (
                  <button
                    onClick={() => {
                      if (entry.type === "directory") onNavigate(entry.path);
                      else onOpenFile(entry);
                    }}
                    className={`flex items-center gap-2.5 text-sm group ${
                      entry.type === "directory"
                        ? "hover:text-foreground text-muted-foreground cursor-pointer"
                        : "text-foreground cursor-pointer hover:text-primary"
                    }`}
                  >
                    {getIcon(entry)}
                    <span className="truncate max-w-[300px] group-hover:underline underline-offset-2">
                      {entry.name}
                    </span>
                  </button>
                )}
              </TableCell>

              <TableCell>
                {entry.type === "directory" ? (
                  <span className="text-xs text-muted-foreground">Map</span>
                ) : entry.extension ? (
                  <Badge variant="secondary" className="text-[10px] font-normal uppercase">
                    {EXT_LABELS[entry.extension] || entry.extension}
                  </Badge>
                ) : (
                  <span className="text-xs text-muted-foreground">-</span>
                )}
              </TableCell>

              <TableCell className="text-muted-foreground text-sm tabular-nums">
                {entry.type === "directory" ? "-" : formatSize(entry.size)}
              </TableCell>

              <TableCell>
                {entry.modified ? (
                  <span
                    className="text-muted-foreground text-sm"
                    title={formatDate(entry.modified)}
                  >
                    <RelativeTime timestamp={entry.modified} />
                  </span>
                ) : (
                  <span className="text-muted-foreground">-</span>
                )}
              </TableCell>

              <TableCell>
                {!isRenaming && (
                  <button
                    onClick={() => onStartRename(entry)}
                    className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded hover:bg-accent"
                    title="Hernoem"
                  >
                    <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                    </svg>
                  </button>
                )}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
