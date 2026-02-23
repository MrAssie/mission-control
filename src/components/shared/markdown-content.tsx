"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ScrollArea } from "@/components/ui/scroll-area";

interface MarkdownContentProps {
  content: string;
  maxHeight?: string;
}

export function MarkdownContent({
  content,
  maxHeight = "500px",
}: MarkdownContentProps) {
  return (
    <ScrollArea style={{ maxHeight }} className="rounded-md">
      <div className="prose prose-invert prose-sm max-w-none p-4">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
      </div>
    </ScrollArea>
  );
}
