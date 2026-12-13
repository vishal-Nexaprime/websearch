import { normalizeUrl } from "./url-validation";
import { AppError, blockFor, retryAfterSeconds } from "./guard";

export interface RawResult {
  url: string;
  title: string;
  snippet: string;
}

const MAX = Math.min(Number(process.env.SEARCH_MAX_RESULTS ?? 12), 15);

export async function searchWeb(keyword: string): Promise<RawResult[]> {
  const key = process.env.TAVILY_API_KEY;
  if (!key) throw new AppError("MISSING_SEARCH_KEY", 500, "The server is missing TAVILY_API_KEY.");

  let res: Response;
  try {
    res = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        query: `best ${keyword} websites tools and applications`,
        search_depth: "basic", // 1 credit
        max_results: MAX + 4, // extra, because we drop duplicate sites
        include_answer: false,
        include_images: false,
      }),
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
  } catch (e: any) {
    throw new AppError(
      "SEARCH_UNREACHABLE",
      504,
      e?.name === "TimeoutError" ? "The search provider timed out. Please retry." : "Could not reach the search provider."
    );
  }

  if (res.status === 401 || res.status === 403)
    throw new AppError("BAD_SEARCH_KEY", 502, "The search API key was rejected. Check TAVILY_API_KEY.");
  if (res.status === 429 || res.status === 432 || res.status === 433) {
    const s = retryAfterSeconds({ headers: res.headers });
    blockFor("search", s);
    throw new AppError("RATE_LIMITED", 429, `Search provider limit reached. Try again in ${s}s.`, s);
  }
  if (!res.ok) throw new AppError("SEARCH_FAILED", 502, "The search provider returned an error.");

  const json: any = await res.json().catch(() => null);
  const seen = new Set<string>();
  const out: RawResult[] = [];

  for (const r of json?.results ?? []) {
    const url = r?.url ? normalizeUrl(String(r.url)) : null;
    if (!url) continue;
    const host = new URL(url).hostname.replace(/^www\./, "");
    if (seen.has(host)) continue; // one result per site keeps the list varied
    seen.add(host);
    out.push({
      url,
      title: String(r.title ?? "").replace(/\s+/g, " ").trim(),
      snippet: String(r.content ?? "").replace(/\s+/g, " ").trim().slice(0, 260),
    });
    if (out.length >= MAX) break;
  }
  return out;
}