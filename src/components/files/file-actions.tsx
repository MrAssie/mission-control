"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { FileEntry } from "@/lib/types";

interface FileActionsProps {
  entry: FileEntry;
  workspace: string;
  onDelete: () => void;
  onRename: (newName: string) => void;
}

export function FileActions({
  entry,
  workspace,
  onDelete,
  onRename,
}: FileActionsProps) {
  const [showConfirm, setShowConfirm] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [newName, setNewName] = useState(entry.name);

  const handleDownload = () => {
    const url = `/api/files/download?workspace=${workspace}&path=${encodeURIComponent(entry.path)}`;
    window.open(url, "_blank");
  };

  const handleRenameSubmit = () => {
    if (newName && newName !== entry.name) {
      onRename(newName);
    }
    setIsRenaming(false);
  };

  if (isRenaming) {
    return (
      <div className="flex items-center gap-1">
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleRenameSubmit();
            if (e.key === "Escape") setIsRenaming(false);
          }}
          className="h-7 px-2 text-sm rounded border bg-background w-48"
          autoFocus
        />
        <Button size="xs" variant="secondary" onClick={handleRenameSubmit}>
          Ok
        </Button>
        <Button
          size="xs"
          variant="ghost"
          onClick={() => setIsRenaming(false)}
        >
          Annuleer
        </Button>
      </div>
    );
  }

  if (showConfirm) {
    return (
      <div className="flex items-center gap-1">
        <span className="text-xs text-muted-foreground">Verwijderen?</span>
        <Button
          size="xs"
          variant="destructive"
          onClick={() => {
            onDelete();
            setShowConfirm(false);
          }}
        >
          Ja
        </Button>
        <Button
          size="xs"
          variant="ghost"
          onClick={() => setShowConfirm(false)}
        >
          Nee
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1">
      {entry.type === "file" && (
        <Button size="xs" variant="ghost" onClick={handleDownload}>
          <svg
            className="h-3.5 w-3.5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" x2="12" y1="15" y2="3" />
          </svg>
        </Button>
      )}
      <Button size="xs" variant="ghost" onClick={() => setIsRenaming(true)}>
        <svg
          className="h-3.5 w-3.5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
        </svg>
      </Button>
      <Button
        size="xs"
        variant="ghost"
        onClick={() => setShowConfirm(true)}
        className="text-muted-foreground hover:text-destructive"
      >
        <svg
          className="h-3.5 w-3.5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path d="M3 6h18" />
          <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
          <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
        </svg>
      </Button>
    </div>
  );
}
