import { getGroq, MODEL } from "./groq";
import { ScoreSchema, type Scored } from "./scoring";
import type { Evidence } from "../types/search";

const SYSTEM = `You evaluate web resources for a search keyword. Use ONLY the evidence provided.
Score each item 0-5 (integers or halves) on:
- keywordRelevance: how closely title/description/headings match the keyword (5 exact+strong, 0 none)
- semanticRelevance: whether it satisfies the intent (5 directly, 1 very weak). An actual tool beats an article that merely mentions the topic.
- sourceReliability: official identity, recognized organization, content quality. HTTPS alone must NOT raise the score. If evidence is thin or the page was not fetched, give a LOWER score.
- resourceTypeMatch: is it the right kind of resource (application/platform/official site/tool/docs/article/blog/repo). A real application outranks an article about it.
Also write "description": one factual sentence under 160 characters taken from the evidence.
Respond with JSON only: {"results":[{"url","description","keywordRelevance","semanticRelevance","sourceReliability","resourceTypeMatch"}]}
Include every URL provided exactly as given. Do not add URLs.`;

export async function evaluateResources(keyword: string, evidence: Evidence[]): Promise<Scored[]> {
  const res: any = await getGroq().chat.completions.create({
    model: MODEL,
    temperature: 0.1,
    max_completion_tokens: 4096,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: SYSTEM },
      { role: "user", content: JSON.stringify({ keyword, evidence }) },
    ],
  } as any);

  const raw: string = res.choices?.[0]?.message?.content ?? "";
  let parsed: any;
  try {
    parsed = JSON.parse(raw.replace(/^```json|```$/g, "").trim());
  } catch {
    throw new Error("INVALID_AI_RESPONSE");
  }

  const allowed = new Map(evidence.map((e) => [e.url, e]));
  const valid: Scored[] = [];
  for (const item of Array.isArray(parsed?.results) ? parsed.results : []) {
    const r = ScoreSchema.safeParse(item);
    // Drop invalid scores and any URL we did not verify ourselves
    if (r.success && allowed.has(r.data.url)) valid.push(r.data);
  }
  if (valid.length === 0) throw new Error("INVALID_AI_RESPONSE");
  return valid;
}