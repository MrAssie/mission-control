"use client";

import { useState } from "react";
import { parseISO } from "date-fns";
import { nl } from "date-fns/locale";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { SessionEvent, ContentBlock, SessionMessage } from "@/lib/types";

function fmtTs(ts?: string): string {
  if (!ts) return "";
  try {
    return format(parseISO(ts), "dd-MM HH:mm:ss", { locale: nl });
  } catch {
    return ts.slice(11, 19);
  }
}

function fmtTokens(n?: number): string {
  if (!n) return "0";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}K`;
  return String(n);
}

function stripCronPrefix(text: string): string {
  if (text.startsWith("[cron:")) {
    const idx = text.indexOf("] ");
    return idx >= 0 ? text.slice(idx + 2) : text;
  }
  return text;
}

// Render text content with whitespace preserved
function TextContent({ text, truncate = false }: { text: string; truncate?: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const MAX = 1500;
  const cleaned = stripCronPrefix(text);

  if (!truncate || cleaned.length <= MAX || expanded) {
    return (
      <div className="whitespace-pre-wrap break-words text-sm leading-relaxed">
        {cleaned}
        {expanded && (
          <button
            onClick={() => setExpanded(false)}
            className="ml-2 text-xs text-muted-foreground underline"
          >
            inklappen
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="whitespace-pre-wrap break-words text-sm leading-relaxed">
      {cleaned.slice(0, MAX)}
      <span className="text-muted-foreground">
        {" "}
        …{" "}
        <button
          onClick={() => setExpanded(true)}
          className="underline hover:text-foreground"
        >
          {cleaned.length - MAX} tekens meer tonen
        </button>
      </span>
    </div>
  );
}

function ToolCallBlock({ block }: { block: ContentBlock }) {
  const [open, setOpen] = useState(false);
  const args = block.arguments ?? {};
  const argsStr = JSON.stringify(args, null, 2);
  const isLong = argsStr.length > 200;

  return (
    <div className="mt-2 rounded border border-blue-500/20 bg-blue-500/5 p-2">
      <div className="flex items-center gap-2">
        <span className="text-xs font-mono text-blue-400">→ {block.name}</span>
        {isLong && (
          <button
            onClick={() => setOpen(!open)}
            className="text-xs text-muted-foreground underline"
          >
            {open ? "inklappen" : "args tonen"}
          </button>
        )}
      </div>
      {(!isLong || open) && (
        <pre className="mt-1 text-xs text-muted-foreground overflow-x-auto max-h-48 overflow-y-auto">
          {isLong ? argsStr : argsStr}
        </pre>
      )}
    </div>
  );
}

function ToolResultBlock({ msg }: { msg: SessionMessage }) {
  const [open, setOpen] = useState(false);
  const text = msg.content
    .filter((c) => c.type === "text")
    .map((c) => c.text ?? "")
    .join("");
  const isLong = text.length > 300;

  return (
    <div className="mt-1 rounded border border-emerald-500/20 bg-emerald-500/5 p-2">
      <div className="flex items-center gap-2">
        <span className="text-xs font-mono text-emerald-400">← {msg.toolName}</span>
        {isLong && (
          <button
            onClick={() => setOpen(!open)}
            className="text-xs text-muted-foreground underline"
          >
            {open ? "inklappen" : "result tonen"}
          </button>
        )}
      </div>
      {(!isLong || open) && (
        <pre className="mt-1 text-xs text-muted-foreground whitespace-pre-wrap break-words max-h-48 overflow-y-auto">
          {isLong ? text.slice(0, 1000) + (open ? text.slice(1000) : `\n… [${text.length - 1000} meer]`) : text}
        </pre>
      )}
    </div>
  );
}

function ThinkingBlock({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-2 rounded border border-amber-500/20 bg-amber-500/5 p-2">
      <button
        onClick={() => setOpen(!open)}
        className="text-xs text-amber-400/80 italic flex items-center gap-1"
      >
        <span>{open ? "▼" : "▶"}</span>
        <span>thinking {open ? "" : `(${text.length} tekens)`}</span>
      </button>
      {open && (
        <p className="mt-1 text-xs text-muted-foreground whitespace-pre-wrap break-words max-h-64 overflow-y-auto">
          {text}
        </p>
      )}
    </div>
  );
}

function MessageBlock({ event }: { event: SessionEvent }) {
  const msg = event.message!;
  const isUser = msg.role === "user";
  const isToolResult = msg.role === "toolResult";
  const usage = event.usage;

  if (isToolResult) {
    return <ToolResultBlock msg={msg} />;
  }

  return (
    <div
      className={`rounded-lg border p-4 ${
        isUser
          ? "border-violet-500/20 bg-violet-500/5"
          : "border-border bg-card"
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className={`text-xs font-semibold uppercase tracking-wider ${isUser ? "text-violet-400" : "text-blue-400"}`}>
            {isUser ? "User" : "Agent"}
          </span>
          {event.timestamp && (
            <span className="text-xs text-muted-foreground">{fmtTs(event.timestamp)}</span>
          )}
        </div>
        {usage && !isUser && (
          <div className="flex items-center gap-1">
            <span className="text-xs text-muted-foreground">
              {fmtTokens(usage.input)} in / {fmtTokens(usage.output)} out
              {usage.cacheRead ? ` / ${fmtTokens(usage.cacheRead)} cache` : ""}
            </span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="space-y-2">
        {msg.content.map((block, i) => {
          if (block.type === "text") {
            return <TextContent key={i} text={block.text ?? ""} truncate={isUser} />;
          }
          if (block.type === "thinking") {
            return <ThinkingBlock key={i} text={block.thinking ?? ""} />;
          }
          if (block.type === "toolCall") {
            return <ToolCallBlock key={i} block={block} />;
          }
          return null;
        })}
      </div>
    </div>
  );
}

interface SessionViewerProps {
  events: SessionEvent[];
}

export function SessionViewer({ events }: SessionViewerProps) {
  const [hideToolResults, setHideToolResults] = useState(false);

  const renderableEvents = events.filter((e) => {
    if (e.type === "message") {
      const role = e.message?.role;
      if (role === "toolResult" && hideToolResults) return false;
      return role === "user" || role === "assistant" || role === "toolResult";
    }
    if (e.type === "session") return true;
    if (e.type === "model_change") return true;
    return false;
  });

  // Header info from session start
  const sessionStart = events.find((e) => e.type === "session");
  const modelEvent = events.find((e) => e.type === "model_change");

  // Totals from all assistant messages
  const totalIn = events.reduce((sum, e) => sum + (e.usage?.input ?? 0), 0);
  const totalOut = events.reduce((sum, e) => sum + (e.usage?.output ?? 0), 0);
  const totalCache = events.reduce((sum, e) => sum + (e.usage?.cacheRead ?? 0), 0);

  return (
    <div className="space-y-4">
      {/* Session metadata bar */}
      <div className="flex items-center gap-4 flex-wrap text-xs text-muted-foreground border-b pb-3">
        {sessionStart?.timestamp && (
          <span>Start: {fmtTs(sessionStart.timestamp)}</span>
        )}
        {modelEvent?.modelId && (
          <Badge variant="secondary" className="font-mono text-xs">
            {modelEvent.modelId}
          </Badge>
        )}
        <span>
          Tokens: {fmtTokens(totalIn)} in / {fmtTokens(totalOut)} out
          {totalCache > 0 ? ` / ${fmtTokens(totalCache)} cache` : ""}
        </span>
        <span>{events.filter((e) => e.type === "message" && e.message?.role === "user").length} berichten</span>

        <div className="ml-auto flex items-center gap-2">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={hideToolResults}
              onChange={(e) => setHideToolResults(e.target.checked)}
              className="w-3 h-3"
            />
            <span>Tool results verbergen</span>
          </label>
        </div>
      </div>

      {/* Events */}
      <div className="space-y-3">
        {renderableEvents.map((event, i) => {
          if (event.type === "session") {
            return (
              <div key={i} className="text-xs text-muted-foreground text-center py-1">
                ─── Sessie gestart {fmtTs(event.timestamp)} ───
              </div>
            );
          }
          if (event.type === "model_change") {
            return (
              <div key={i} className="text-xs text-muted-foreground text-center py-1">
                ─── Model: {event.provider}/{event.modelId} ───
              </div>
            );
          }
          if (event.type === "message") {
            return <MessageBlock key={event.id ?? i} event={event} />;
          }
          return null;
        })}
      </div>
    </div>
  );
}
