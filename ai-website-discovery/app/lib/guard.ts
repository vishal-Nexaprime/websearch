export class AppError extends Error {
  constructor(
    public code: string,
    public status: number,
    message: string,
    public retryAfter?: number
  ) {
    super(message);
  }
}

const g = globalThis as any;
const blocked: Record<string, number> = (g.__blocked ??= {});

export function blockFor(provider: "groq" | "search", seconds: number) {
  blocked[provider] = Date.now() + seconds * 1000;
}

export function assertNotBlocked(provider: "groq" | "search") {
  const wait = Math.ceil(((blocked[provider] ?? 0) - Date.now()) / 1000);
  if (wait > 0) {
    const who = provider === "groq" ? "Groq" : "The search provider";
    throw new AppError("RATE_LIMITED", 429, `${who} limit reached. Try again in ${wait}s.`, wait);
  }
}

export function retryAfterSeconds(e: any): number {
  const h = e?.headers;
  const v = h?.get?.("retry-after") ?? h?.["retry-after"];
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.ceil(n) : 60;
}