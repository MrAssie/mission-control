"use client";

interface BreadcrumbNavProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

export function BreadcrumbNav({ currentPath, onNavigate }: BreadcrumbNavProps) {
  const segments = currentPath
    .split("/")
    .filter(Boolean);

  return (
    <nav className="flex items-center gap-1 text-sm">
      <button
        onClick={() => onNavigate("/")}
        className={`px-1.5 py-0.5 rounded hover:bg-accent transition-colors ${
          segments.length === 0
            ? "text-foreground font-medium"
            : "text-muted-foreground"
        }`}
      >
        files
      </button>
      {segments.map((segment, i) => {
        const segmentPath = "/" + segments.slice(0, i + 1).join("/");
        const isLast = i === segments.length - 1;
        return (
          <span key={segmentPath} className="flex items-center gap-1">
            <span className="text-muted-foreground/50">/</span>
            <button
              onClick={() => onNavigate(segmentPath)}
              className={`px-1.5 py-0.5 rounded hover:bg-accent transition-colors ${
                isLast
                  ? "text-foreground font-medium"
                  : "text-muted-foreground"
              }`}
            >
              {segment}
            </button>
          </span>
        );
      })}
    </nav>
  );
}
