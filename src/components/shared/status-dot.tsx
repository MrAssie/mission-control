import { cn } from "@/lib/utils";

interface StatusDotProps {
  status: "ok" | "error" | "warning" | "offline" | "unknown";
  className?: string;
  pulse?: boolean;
}

const colorMap = {
  ok: "bg-emerald-500",
  error: "bg-red-500",
  warning: "bg-amber-500",
  offline: "bg-neutral-600",
  unknown: "bg-neutral-600",
};

export function StatusDot({ status, className, pulse = false }: StatusDotProps) {
  return (
    <span className={cn("relative inline-flex", className)}>
      {pulse && status === "ok" && (
        <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-50 animate-ping" />
      )}
      <span
        className={cn(
          "relative inline-block h-2.5 w-2.5 rounded-full",
          colorMap[status] || colorMap.unknown
        )}
      />
    </span>
  );
}
