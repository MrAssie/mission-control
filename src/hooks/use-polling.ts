"use client";

import useSWR, { type SWRConfiguration } from "swr";

const fetcher = (url: string) => fetch(url).then((res) => res.json());

export function usePolling<T>(
  url: string | null,
  intervalMs: number = 30000,
  options?: SWRConfiguration
) {
  return useSWR<T>(url, fetcher, {
    refreshInterval: intervalMs,
    revalidateOnFocus: false,
    ...options,
  });
}
