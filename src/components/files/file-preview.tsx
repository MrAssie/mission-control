"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { MarkdownContent } from "@/components/shared/markdown-content";
import type { FileEntry } from "@/lib/types";

const TEXT_EXTS = new Set([
  "md", "txt", "json", "sh", "py", "js", "ts", "tsx", "jsx",
  "html", "css", "yaml", "yml", "toml", "env", "log", "csv", "xml",
  "jsonl", "conf", "cfg", "ini", "gitignore", "dockerignore",
]);
const IMAGE_EXTS = new Set(["png", "jpg", "jpeg", "gif", "svg", "webp"]);
const AUDIO_EXTS = new Set(["wav", "mp3", "ogg", "m4a"]);

type PreviewType = "text" | "image" | "audio" | "pdf" | "binary";

function getPreviewType(entry: FileEntry): PreviewType {
  const ext = entry.extension || "";
  if (TEXT_EXTS.has(ext)) return "text";
  if (IMAGE_EXTS.has(ext)) return "image";
  if (AUDIO_EXTS.has(ext)) return "audio";
  if (ext === "pdf") return "pdf";
  return "binary";
}

interface FilePreviewPanelProps {
  entry: FileEntry;
  workspace: string;
  onClose: () => void;
}

export function FilePreviewPanel({ entry, workspace, onClose }: FilePreviewPanelProps) {
  const [textContent, setTextContent] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const previewType = getPreviewType(entry);
  const encodedPath = encodeURIComponent(entry.path);
  const viewUrl = `/api/files/view?workspace=${workspace}&path=${encodedPath}`;
  const downloadUrl = `/api/files/download?workspace=${workspace}&path=${encodedPath}`;

  useEffect(() => {
    if (previewType !== "text") return;
    setIsLoading(true);
    setError(null);
    setTextContent(null);
    fetch(`/api/files/content?workspace=${workspace}&path=${encodedPath}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error);
        setTextContent(data.content ?? "");
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setIsLoading(false));
  }, [entry.path, workspace, previewType, encodedPath]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  return (
    <div className="flex flex-col border rounded-lg bg-background overflow-hidden h-full">
      {/* Header */}
      <div className="flex items-center gap-2 px-3 py-2.5 border-b shrink-0">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <span className="text-sm font-medium truncate">{entry.name}</span>
          {entry.extension && (
            <span className="text-[10px] uppercase text-muted-foreground bg-muted px-1.5 py-0.5 rounded shrink-0">
              {entry.extension}
            </span>
          )}
        </div>
        <a href={downloadUrl} download className="shrink-0">
          <Button size="xs" variant="ghost" title="Download">
            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" x2="12" y1="15" y2="3" />
            </svg>
          </Button>
        </a>
        <Button size="xs" variant="ghost" onClick={onClose} title="Sluiten" className="shrink-0">
          <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </Button>
      </div>

      {/* Content */}
      <div className="overflow-auto flex-1">
        {previewType === "text" && (
          isLoading ? (
            <div className="flex items-center justify-center h-32 text-muted-foreground text-sm">
              Laden...
            </div>
          ) : error ? (
            <div className="p-4 text-destructive text-sm">{error}</div>
          ) : entry.extension === "md" ? (
            <MarkdownContent content={textContent ?? ""} maxHeight="100%" />
          ) : (
            <pre className="p-4 text-xs font-mono whitespace-pre-wrap break-all leading-relaxed text-foreground">
              {textContent}
            </pre>
          )
        )}

        {previewType === "image" && (
          <div className="flex items-center justify-center p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={viewUrl}
              alt={entry.name}
              className="max-w-full object-contain rounded"
            />
          </div>
        )}

        {previewType === "audio" && (
          <div className="flex flex-col items-center gap-5 py-10 px-4">
            <svg className="h-12 w-12 text-muted-foreground/20" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
              <path d="M9 18V5l12-2v13" />
              <circle cx="6" cy="18" r="3" />
              <circle cx="18" cy="16" r="3" />
            </svg>
            <audio controls src={viewUrl} className="w-full" />
          </div>
        )}

        {previewType === "pdf" && (
          <iframe
            src={viewUrl}
            className="w-full h-full border-0"
            style={{ minHeight: "500px" }}
            title={entry.name}
          />
        )}

        {previewType === "binary" && (
          <div className="flex flex-col items-center gap-4 py-12 text-muted-foreground">
            <svg className="h-10 w-10 opacity-20" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
            </svg>
            <p className="text-sm">Preview niet beschikbaar</p>
            <a href={downloadUrl} download>
              <Button variant="outline" size="sm">Download bestand</Button>
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
