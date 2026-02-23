// Strip sensitive fields from config before sending to frontend

const SENSITIVE_KEYS = new Set([
  "token",
  "botToken",
  "apiKey",
  "api_key",
  "secret",
  "password",
  "BW_PASSWORD",
  "client_secret",
]);

export function sanitize<T>(obj: T): T {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj !== "object") return obj;

  if (Array.isArray(obj)) {
    return obj.map((item) => sanitize(item)) as unknown as T;
  }

  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    if (SENSITIVE_KEYS.has(key)) {
      result[key] = "***REDACTED***";
    } else if (typeof value === "object" && value !== null) {
      result[key] = sanitize(value);
    } else {
      result[key] = value;
    }
  }
  return result as T;
}
