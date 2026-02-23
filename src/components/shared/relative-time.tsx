"use client";

import { formatDistanceToNow } from "date-fns";
import { nl } from "date-fns/locale";

export function RelativeTime({ timestamp }: { timestamp: number }) {
  if (!timestamp) return <span className="text-muted-foreground">-</span>;

  const date = new Date(timestamp);
  return (
    <time
      dateTime={date.toISOString()}
      title={date.toLocaleString("nl-NL")}
      className="text-muted-foreground"
    >
      {formatDistanceToNow(date, { addSuffix: true, locale: nl })}
    </time>
  );
}
