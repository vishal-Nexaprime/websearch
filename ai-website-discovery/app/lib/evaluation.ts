import { z } from "zod";
import { getGroq, MODEL } from "./groq";
import { AppError, blockFor, retryAfterSeconds } from "./guard";
import type { RawResult } from "./search-provider";
import type { Scored } from "./scoring";

const n = z.number().min(0).max(5);
const Row = z.object({ i: z.number().int().min(0), k: n, s: n, r: n, t: n, d: z.string().optional() });

const SYSTEM = `Rate web search results for a keyword. Each input line: id|title|url|snippet.
For every id give scores 0-5 (halves allowed):
k = keyword relevance; s = semantic relevance (satisfies the search intent; a real tool/app beats an article that only mentions the topic);
r = source reliability (official/recognized = high; judge from domain and snippet; unsure = 2 or lower; HTTPS alone adds nothing);
t = resource type match (application/platform > docs > article/blog).
d = factual description from the snippet, max 110 characters.
Reply with JSON only: {"r":[{"i":0,"k":0,"s":0,"r":0,"t":0,"d":""}]} with one entry per id. Do not repeat titles or URLs.`;

export async function evaluateBatch(keyword: string, items: RawResult[]) {
  const lines = items
    .map((x, i) => `${i}|${x.title.slice(0, 80)}|${x.url}|${x.snippet.slice(0, 200)}`)
    .join("\n");

  const params: any = {
    model: MODEL,
    temperature: 0.1,
    max_completion_tokens: 2000,
    response_format: { type: "json_object" }, // allowed: no browser_search tool in this call
    messages: [
      { role: "system", content: SYSTEM },
      { role: "user", content: `Keyword: ${keyword}\n${lines}` },
    ],
  };
  if (MODEL.includes("gpt-oss")) params.reasoning_effort = "low";

  let res: any;
  try {
    res = await getGroq().chat.completions.create(params); // the ONLY Groq request per search
  } catch (e: any) {
    if (e?.status === 429) {
      const s = retryAfterSeconds(e);
      blockFor("groq", s);
      throw new AppError("RATE_LIMITED", 429, `Groq limit reached. Try again in ${s} seconds.`, s);
    }
    if (e?.status === 401) throw new AppError("BAD_GROQ_KEY", 502, "The Groq API key was rejected. Check GROQ_API_KEY.");
    if (e?.name?.includes("Timeout")) throw new AppError("TIMEOUT", 504, "Groq took too long to respond. Please retry.");
    throw e;
  }

  const usage = res.usage ?? {};
  console.log(`[groq] prompt=${usage.prompt_tokens} completion=${usage.completion_tokens} total=${usage.total_tokens}`);

  const raw: string = res.choices?.[0]?.message?.content ?? "";
  let parsed: any;
  try {
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    parsed = JSON.parse(raw.slice(start, end + 1));
  } catch {
    throw new AppError("INVALID_AI_RESPONSE", 502, "The AI returned an unreadable response. Please retry.");
  }

  const seen = new Set<number>();
  const scored: Scored[] = [];
  for (const row of Array.isArray(parsed?.r) ? parsed.r : []) {
    const p = Row.safeParse(row);
    if (!p.success || seen.has(p.data.i)) continue;
    const item = items[p.data.i];
    if (!item) continue; // ignore ids that were never sent
    seen.add(p.data.i);
    scored.push({
      url: item.url, // always our own URL, never the model's
      description: (p.data.d?.trim() || item.snippet.slice(0, 140) || item.title || "Website").slice(0, 200),
      keywordRelevance: p.data.k,
      semanticRelevance: p.data.s,
      sourceReliability: p.data.r,
      resourceTypeMatch: p.data.t,
    });
  }
  if (scored.length === 0) throw new AppError("INVALID_AI_RESPONSE", 502, "The AI returned an unreadable response. Please retry.");

  return { scored, tokens: usage.total_tokens as number | undefined };
}