"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { usePolling } from "@/hooks/use-polling";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CardSkeleton } from "@/components/shared/loading-skeleton";
import { BreadcrumbNav } from "./breadcrumb-nav";
import { FileTable, formatSize } from "./file-table";
import type { FileEntry } from "@/lib/types";

interface FileBrowserProps {
  agentId: string;
}

export function FileBrowser({ agentId }: FileBrowserProps) {
  const [currentPath, setCurrentPath] = useState("/");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [isCreatingDir, setIsCreatingDir] = useState(false);
  const [newDirName, setNewDirName] = useState("");
  const [renamingEntry, setRenamingEntry] = useState<FileEntry | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const prevAgentRef = useRef(agentId);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (prevAgentRef.current !== agentId) {
      setCurrentPath("/");
      setSelected(new Set());
      setIsCreatingDir(false);
      setRenamingEntry(null);
      setConfirmDelete(false);
      prevAgentRef.current = agentId;
    }
  }, [agentId]);

  // Clear selection on path change
  useEffect(() => {
    setSelected(new Set());
    setConfirmDelete(false);
  }, [currentPath]);

  const apiUrl = `/api/files?workspace=${agentId}&path=${encodeURIComponent(currentPath)}`;
  const { data: entries, isLoading, mutate } = usePolling<FileEntry[]>(apiUrl, 30000);

  const safeEntries = Array.isArray(entries) ? entries : [];
  const fileEntries = safeEntries.filter((e) => e.type === "file");
  const selectedCount = selected.size;
  const selectedSize = safeEntries
    .filter((e) => selected.has(e.path))
    .reduce((sum, e) => sum + (e.size || 0), 0);

  const handleNavigate = useCallback((navPath: string) => {
    setCurrentPath(navPath);
  }, []);

  const handleToggleSelect = useCallback((path: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }, []);

  const handleToggleAll = useCallback(() => {
    setSelected((prev) => {
      const allSelected = fileEntries.every((e) => prev.has(e.path));
      if (allSelected) return new Set();
      return new Set(fileEntries.map((e) => e.path));
    });
  }, [fileEntries]);

  const handleDeleteSelected = useCallback(async () => {
    const paths = Array.from(selected);
    await Promise.all(
      paths.map((p) =>
        fetch(`/api/files?workspace=${agentId}&path=${encodeURIComponent(p)}`, {
          method: "DELETE",
        })
      )
    );
    setSelected(new Set());
    setConfirmDelete(false);
    mutate();
  }, [agentId, selected, mutate]);

  const handleDownloadSelected = useCallback(() => {
    for (const p of selected) {
      const url = `/api/files/download?workspace=${agentId}&path=${encodeURIComponent(p)}`;
      const a = document.createElement("a");
      a.href = url;
      a.download = "";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  }, [agentId, selected]);

  const handleRenameSubmit = useCallback(async () => {
    if (!renamingEntry || !renameValue.trim() || renameValue === renamingEntry.name) {
      setRenamingEntry(null);
      return;
    }
    const dir = renamingEntry.path.substring(0, renamingEntry.path.lastIndexOf("/") + 1);
    const newPath = dir + renameValue.trim();
    await fetch(`/api/files?workspace=${agentId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ oldPath: renamingEntry.path, newPath }),
    });
    setRenamingEntry(null);
    mutate();
  }, [agentId, renamingEntry, renameValue, mutate]);

  const handleStartRename = useCallback((entry: FileEntry) => {
    setRenamingEntry(entry);
    setRenameValue(entry.name);
  }, []);

  const handleUpload = useCallback(async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setIsUploading(true);
    try {
      const formData = new FormData();
      for (const file of Array.from(files)) {
        formData.append("files", file);
      }
      await fetch(`/api/files?workspace=${agentId}&path=${encodeURIComponent(currentPath)}`, {
        method: "POST",
        body: formData,
      });
      mutate();
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }, [agentId, currentPath, mutate]);

  const handleCreateDir = useCallback(async () => {
    if (!newDirName.trim()) return;
    const dirPath =
      currentPath === "/"
        ? newDirName.trim()
        : `${currentPath}/${newDirName.trim()}`.replace(/^\//, "");
    await fetch(`/api/files/mkdir?workspace=${agentId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: dirPath }),
    });
    setNewDirName("");
    setIsCreatingDir(false);
    mutate();
  }, [agentId, currentPath, newDirName, mutate]);

  if (isLoading) {
    return <CardSkeleton />;
  }

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex items-center gap-3">
        {selectedCount > 0 ? (
          <>
            <Button size="sm" variant="outline" onClick={handleDownloadSelected}>
              <svg className="h-3.5 w-3.5 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" x2="12" y1="15" y2="3" />
              </svg>
              Download
            </Button>
            {confirmDelete ? (
              <div className="flex items-center gap-1">
                <span className="text-xs text-destructive">
                  {selectedCount} verwijderen?
                </span>
                <Button size="sm" variant="destructive" onClick={handleDeleteSelected}>
                  Ja
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>
                  Nee
                </Button>
              </div>
            ) : (
              <Button
                size="sm"
                variant="outline"
                className="text-destructive hover:text-destructive"
                onClick={() => setConfirmDelete(true)}
              >
                <svg className="h-3.5 w-3.5 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path d="M3 6h18" />
                  <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                  <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                </svg>
                Verwijder
              </Button>
            )}
            <span className="text-xs text-muted-foreground">
              {selectedCount} geselecteerd ({formatSize(selectedSize)})
            </span>
          </>
        ) : (
          <>
            <BreadcrumbNav currentPath={currentPath} onNavigate={handleNavigate} />
            <div className="ml-auto">
              {isCreatingDir ? (
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    value={newDirName}
                    onChange={(e) => setNewDirName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleCreateDir();
                      if (e.key === "Escape") setIsCreatingDir(false);
                    }}
                    placeholder="Mapnaam..."
                    className="h-7 px-2 text-sm rounded border bg-background w-40"
                    autoFocus
                  />
                  <Button size="xs" variant="secondary" onClick={handleCreateDir}>
                    Maak
                  </Button>
                  <Button size="xs" variant="ghost" onClick={() => setIsCreatingDir(false)}>
                    Annuleer
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(e) => handleUpload(e.target.files)}
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={isUploading}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <svg className="h-3.5 w-3.5 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 5 17 10" />
                      <line x1="12" x2="12" y1="15" y2="3" />
                    </svg>
                    {isUploading ? "Uploaden..." : "Upload"}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setIsCreatingDir(true)}>
                    <svg className="h-3.5 w-3.5 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path d="M12 5v14M5 12h14" />
                    </svg>
                    Nieuwe map
                  </Button>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Rename bar */}
      {renamingEntry && (
        <div className="flex items-center gap-2 p-2 rounded-md bg-accent/50 border">
          <span className="text-sm text-muted-foreground">Hernoem:</span>
          <input
            type="text"
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleRenameSubmit();
              if (e.key === "Escape") setRenamingEntry(null);
            }}
            className="h-7 px-2 text-sm rounded border bg-background flex-1 max-w-sm"
            autoFocus
          />
          <Button size="xs" variant="secondary" onClick={handleRenameSubmit}>
            Opslaan
          </Button>
          <Button size="xs" variant="ghost" onClick={() => setRenamingEntry(null)}>
            Annuleer
          </Button>
        </div>
      )}

      {/* File table */}
      <Card>
        <CardContent className="p-0">
          <FileTable
            entries={safeEntries}
            selected={selected}
            onToggleSelect={handleToggleSelect}
            onToggleAll={handleToggleAll}
            onNavigate={handleNavigate}
            onStartRename={handleStartRename}
          />
        </CardContent>
      </Card>
    </div>
  );
}
