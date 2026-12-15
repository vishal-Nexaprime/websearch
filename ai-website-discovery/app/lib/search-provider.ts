import { normalizeUrl } from "./url-validation";
import { AppError, blockFor, retryAfterSeconds } from "./guard";
import { getJobs, classify, type Job } from "./sources";
import type { ResultType } from "../types/search";

export interface RawResult {
  url: string;
  title: string;
  snippet: string;
  type: ResultType;
  order: number; // interleaved position (0 = best); used only for tie-breaks
}

interface Hit {
  url: string;
  title: string;
  snippet: string;
}

async function searchOne(key: string, job: Job, keyword: string): Promise<Hit[]> {
  let res: Response;
  try {
    res = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        query: job.query(keyword),
        search_depth: "basic", // 1 credit per request
        max_results: Math.min(job.max + 4, 20), // spare results for duplicates
        include_answer: false,
        include_images: false,
        ...(job.include ? { include_domains: job.include } : {}),
        ...(job.exclude ? { exclude_domains: job.exclude } : {}),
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
  const out: Hit[] = [];
  for (const r of json?.results ?? []) {
    const url = r?.url ? normalizeUrl(String(r.url)) : null;
    if (!url) continue;
    out.push({
      url,
      title: String(r.title ?? "").replace(/\s+/g, " ").trim(),
      snippet: String(r.content ?? "").replace(/\s+/g, " ").trim().slice(0, 200),
    });
  }
  return out;
}

export async function searchWeb(keyword: string): Promise<RawResult[]> {
  const key = process.env.TAVILY_API_KEY?.trim();
  if (!key) throw new AppError("MISSING_SEARCH_KEY", 500, "The server is missing TAVILY_API_KEY.");
  if (/[\s="']/.test(key))
    throw new AppError("MALFORMED_SEARCH_KEY", 500, "TAVILY_API_KEY on the server is malformed. Use only the key value.");

  const jobs = getJobs();
  // All platform searches run in parallel; one failing search does not break the others
  const settled = await Promise.allSettled(jobs.map((j) => searchOne(key, j, keyword)));

  if (settled.length > 0 && settled.every((r) => r.status === "rejected")) {
    const reason = (settled[0] as PromiseRejectedResult).reason;
    throw reason instanceof AppError ? reason : new AppError("SEARCH_FAILED", 502, "The search provider returned an error.");
  }

  const seenUrl = new Set<string>(); // the same URL is never sent twice, whichever search found it first
  const picked: (Hit & { pos: number; job: number })[] = [];

  jobs.forEach((job, jIdx) => {
    const r = settled[jIdx];
    if (r.status !== "fulfilled") {
      console.warn(`[search] "${job.id}" failed: ${(r.reason as AppError)?.message ?? "unknown error"}`);
      return;
    }
    const hostCount = new Map<string, number>();
    let kept = 0;
    for (const item of r.value) {
      if (kept >= job.max) break;
      if (seenUrl.has(item.url)) continue;
      const host = new URL(item.url).hostname.replace(/^www\./, "");
      if ((hostCount.get(host) ?? 0) >= job.hostCap) continue;
      seenUrl.add(item.url);
      hostCount.set(host, (hostCount.get(host) ?? 0) + 1);
      picked.push({ ...item, pos: kept, job: jIdx });
      kept++;
    }
  });

  // Mix the platforms: every platform's best result first, then every second-best, and so on
  picked.sort((a, b) => a.pos - b.pos || a.job - b.job);

  return picked.map((h, i) => ({
    url: h.url,
    title: h.title,
    snippet: h.snippet,
    type: classify(h.url),
    order: i,
  }));
}