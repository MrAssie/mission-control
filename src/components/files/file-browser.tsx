"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { usePolling } from "@/hooks/use-polling";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CardSkeleton } from "@/components/shared/loading-skeleton";
import { BreadcrumbNav } from "./breadcrumb-nav";
import { FileTable, formatSize } from "./file-table";
import { FilePreviewPanel } from "./file-preview";
import type { FileEntry } from "@/lib/types";

interface FileBrowserProps {
  agentId: string;
}

interface UploadResult {
  name: string;
  success: boolean;
}

export function FileBrowser({ agentId }: FileBrowserProps) {
  const [currentPath, setCurrentPath] = useState("/");
  const [navHistory, setNavHistory] = useState<string[]>(["/"]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [isCreatingDir, setIsCreatingDir] = useState(false);
  const [newDirName, setNewDirName] = useState("");
  const [renamingEntry, setRenamingEntry] = useState<FileEntry | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadResults, setUploadResults] = useState<UploadResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [previewEntry, setPreviewEntry] = useState<FileEntry | null>(null);
  const prevAgentRef = useRef(agentId);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (prevAgentRef.current !== agentId) {
      setCurrentPath("/");
      setSelected(new Set());
      setIsCreatingDir(false);
      setRenamingEntry(null);
      setConfirmDelete(false);
      setError(null);
      setUploadResults(null);
      setPreviewEntry(null);
      setNavHistory(["/"]);
      setHistoryIndex(0);
      prevAgentRef.current = agentId;
    }
  }, [agentId]);

  useEffect(() => {
    setSelected(new Set());
    setConfirmDelete(false);
    setUploadResults(null);
    setRenamingEntry(null);
  }, [currentPath]);

  const apiUrl = `/api/files?workspace=${agentId}&path=${encodeURIComponent(currentPath)}`;
  const { data: entries, isLoading, mutate } = usePolling<FileEntry[]>(apiUrl, 30000);

  const safeEntries = Array.isArray(entries) ? entries : [];
  const selectedCount = selected.size;
  const selectedFiles = safeEntries.filter((e) => e.type === "file" && selected.has(e.path));
  const selectedSize = selectedFiles.reduce((sum, e) => sum + (e.size || 0), 0);

  const navigateTo = useCallback((newPath: string) => {
    setNavHistory((prev) => [...prev.slice(0, historyIndex + 1), newPath]);
    setHistoryIndex((i) => i + 1);
    setCurrentPath(newPath);
  }, [historyIndex]);

  const handleBack = useCallback(() => {
    if (historyIndex > 0) {
      const prevPath = navHistory[historyIndex - 1];
      setHistoryIndex((i) => i - 1);
      setCurrentPath(prevPath);
    }
  }, [historyIndex, navHistory]);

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
      const allSelected = safeEntries.every((e) => prev.has(e.path));
      if (allSelected) return new Set();
      return new Set(safeEntries.map((e) => e.path));
    });
  }, [safeEntries]);

  const handleDeleteSelected = useCallback(async () => {
    setError(null);
    const paths = Array.from(selected);
    const results = await Promise.all(
      paths.map((p) =>
        fetch(`/api/files?workspace=${agentId}&path=${encodeURIComponent(p)}`, {
          method: "DELETE",
        }).then((r) => r.ok)
      )
    );
    const failCount = results.filter((ok) => !ok).length;
    if (failCount > 0) {
      setError(`${failCount} van de ${paths.length} items konden niet verwijderd worden.`);
    }
    setSelected(new Set());
    setConfirmDelete(false);
    mutate();
  }, [agentId, selected, mutate]);

  const handleDownloadSelected = useCallback(() => {
    const filePaths = safeEntries
      .filter((e) => e.type === "file" && selected.has(e.path))
      .map((e) => e.path);
    const dirCount = safeEntries.filter((e) => e.type === "directory" && selected.has(e.path)).length;
    if (dirCount > 0) {
      setError(`Mappen kunnen niet gedownload worden (${dirCount} overgeslagen).`);
    }
    for (const p of filePaths) {
      const url = `/api/files/download?workspace=${agentId}&path=${encodeURIComponent(p)}`;
      const a = document.createElement("a");
      a.href = url;
      a.download = "";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  }, [agentId, selected, safeEntries]);

  const handleRenameSubmit = useCallback(async () => {
    if (!renamingEntry || !renameValue.trim() || renameValue === renamingEntry.name) {
      setRenamingEntry(null);
      return;
    }
    setError(null);
    const dir = renamingEntry.path.substring(0, renamingEntry.path.lastIndexOf("/") + 1);
    const newPath = dir + renameValue.trim();
    const res = await fetch(`/api/files?workspace=${agentId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ oldPath: renamingEntry.path, newPath }),
    });
    if (!res.ok) setError("Hernoemen mislukt.");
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
    setUploadResults(null);
    setError(null);
    try {
      const formData = new FormData();
      for (const file of Array.from(files)) {
        formData.append("files", file);
      }
      const res = await fetch(
        `/api/files?workspace=${agentId}&path=${encodeURIComponent(currentPath)}`,
        { method: "POST", body: formData }
      );
      if (res.ok) {
        const data = await res.json();
        setUploadResults(data.results ?? []);
      } else {
        setError("Upload mislukt.");
      }
      mutate();
    } catch {
      setError("Upload mislukt.");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }, [agentId, currentPath, mutate]);

  const handleCreateDir = useCallback(async () => {
    if (!newDirName.trim()) return;
    setError(null);
    const dirPath =
      currentPath === "/"
        ? newDirName.trim()
        : `${currentPath}/${newDirName.trim()}`.replace(/^\//, "");
    const res = await fetch(`/api/files/mkdir?workspace=${agentId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: dirPath }),
    });
    if (!res.ok) setError("Map aanmaken mislukt.");
    setNewDirName("");
    setIsCreatingDir(false);
    mutate();
  }, [agentId, currentPath, newDirName, mutate]);

  if (isLoading) {
    return <CardSkeleton />;
  }

  return (
    <div className="flex flex-col h-full gap-3">

      {/* ── Toolbar (full width) ── */}
      <div className="flex items-center gap-3 shrink-0">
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
                  {selectedCount} {selectedCount === 1 ? "item" : "items"} verwijderen?
                </span>
                <Button size="sm" variant="destructive" onClick={handleDeleteSelected}>Ja</Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>Nee</Button>
              </div>
            ) : (
              <Button size="sm" variant="outline" className="text-destructive hover:text-destructive" onClick={() => setConfirmDelete(true)}>
                <svg className="h-3.5 w-3.5 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                </svg>
                Verwijder
              </Button>
            )}
            <span className="text-xs text-muted-foreground">
              {selectedCount} geselecteerd{selectedSize > 0 && ` (${formatSize(selectedSize)})`}
            </span>
          </>
        ) : (
          <>
            <button
              onClick={handleBack}
              disabled={historyIndex === 0}
              className="flex items-center justify-center h-7 w-7 rounded-md border text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-30 disabled:pointer-events-none shrink-0"
              title="Terug"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path d="M15 18l-6-6 6-6" />
              </svg>
            </button>
            <BreadcrumbNav currentPath={currentPath} onNavigate={navigateTo} />
            <div className="ml-auto flex items-center gap-2">
              {isCreatingDir ? (
                <>
                  <input
                    type="text"
                    value={newDirName}
                    onChange={(e) => setNewDirName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleCreateDir();
                      if (e.key === "Escape") setIsCreatingDir(false);
                    }}
                    placeholder="Mapnaam..."
                    className="h-7 px-2 text-sm rounded border bg-background w-40 focus:outline-none focus:ring-1 focus:ring-primary"
                    autoFocus
                  />
                  <Button size="xs" variant="secondary" onClick={handleCreateDir}>Maak</Button>
                  <Button size="xs" variant="ghost" onClick={() => setIsCreatingDir(false)}>Annuleer</Button>
                </>
              ) : (
                <>
                  <input ref={fileInputRef} type="file" multiple className="hidden" onChange={(e) => handleUpload(e.target.files)} />
                  <Button size="sm" variant="outline" disabled={isUploading} onClick={() => fileInputRef.current?.click()}>
                    <svg className="h-3.5 w-3.5 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 5 17 10" /><line x1="12" x2="12" y1="15" y2="3" />
                    </svg>
                    {isUploading ? "Uploaden..." : "Upload"}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setIsCreatingDir(true)}>
                    <svg className="h-3.5 w-3.5 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path d="M12 5v14M5 12h14" />
                    </svg>
                    Nieuwe map
                  </Button>
                </>
              )}
            </div>
          </>
        )}
      </div>

      {/* ── Notifications (full width) ── */}
      {(error || uploadResults) && (
        <div className="space-y-2 shrink-0">
          {error && (
            <div className="flex items-center justify-between gap-3 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-sm text-destructive">
              <div className="flex items-center gap-2">
                <svg className="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <circle cx="12" cy="12" r="10" /><line x1="12" x2="12" y1="8" y2="12" /><line x1="12" x2="12.01" y1="16" y2="16" />
                </svg>
                {error}
              </div>
              <button onClick={() => setError(null)} className="text-destructive/70 hover:text-destructive shrink-0">
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M18 6 6 18M6 6l12 12" /></svg>
              </button>
            </div>
          )}
          {uploadResults && (
            <div className="rounded-md border bg-muted/40 px-4 py-2.5 text-sm">
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-medium">Upload resultaat</span>
                <button onClick={() => setUploadResults(null)} className="text-muted-foreground hover:text-foreground">
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M18 6 6 18M6 6l12 12" /></svg>
                </button>
              </div>
              <div className="space-y-0.5">
                {uploadResults.map((r) => (
                  <div key={r.name} className="flex items-center gap-2 text-xs">
                    {r.success
                      ? <svg className="h-3.5 w-3.5 text-green-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><polyline points="20 6 9 17 4 12" /></svg>
                      : <svg className="h-3.5 w-3.5 text-destructive shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path d="M18 6 6 18M6 6l12 12" /></svg>
                    }
                    <span className={r.success ? "text-foreground" : "text-destructive"}>{r.name}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Split: file table + preview ── */}
      <div className="flex gap-3 flex-1 min-h-0">

        {/* Left: scrollable file table */}
        <Card className="flex-1 min-w-0 overflow-hidden flex flex-col">
          <CardContent className="p-0 flex-1 overflow-y-auto">
            <FileTable
              entries={safeEntries}
              selected={selected}
              onToggleSelect={handleToggleSelect}
              onToggleAll={handleToggleAll}
              onNavigate={navigateTo}
              onOpenFile={setPreviewEntry}
              onStartRename={handleStartRename}
              renamingEntry={renamingEntry}
              renameValue={renameValue}
              onRenameChange={setRenameValue}
              onRenameSubmit={handleRenameSubmit}
              onRenameCancel={() => setRenamingEntry(null)}
            />
          </CardContent>
        </Card>

        {/* Right: preview panel — same height as table */}
        {previewEntry && (
          <div className="w-[560px] shrink-0 flex flex-col min-h-0">
            <FilePreviewPanel
              entry={previewEntry}
              workspace={agentId}
              onClose={() => setPreviewEntry(null)}
            />
          </div>
        )}
      </div>
    </div>
  );
}
