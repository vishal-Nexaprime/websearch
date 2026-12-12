import { getGroq, MODEL } from "./groq";
import { fetchEvidence, normalizeUrl } from "./url-validation";
import type { Evidence } from "../types/search";

export async function discoverResources(keyword: string): Promise<Evidence[]> {
  const params: any = {
    model: MODEL,
    tool_choice: "required",
    tools: [{ type: "browser_search" }],
    reasoning_effort: "low",
    temperature: 0.3,
    max_completion_tokens: 2048,
    messages: [
      {
        role: "user",
        content:
          `Search the web for the best real websites and applications for: "${keyword}".\n` +
          `List 10 to 15 results as plain text, one per line, in the form:\n` +
          `https://full-url - one sentence description.\n` +
          `Prefer official product or platform sites over articles. Use only URLs you actually found.`,
      },
    ],
  };

  const res: any = await getGroq().chat.completions.create(params);
  const message = res.choices?.[0]?.message ?? {};

  // url -> snippet. Real URLs come from the tool's search results (if returned) and the text.
  const candidates = new Map<string, string>();

  for (const tool of message.executed_tools ?? []) {
    for (const r of tool?.search_results?.results ?? []) {
      const n = r?.url ? normalizeUrl(r.url) : null;
      if (n) candidates.set(n, [r.title, r.content].filter(Boolean).join(" - "));
    }
  }
  for (const m of (message.content ?? "").matchAll(/https?:\/\/[^\s<>"')\]]+/g)) {
    const n = normalizeUrl(m[0]);
    if (n && !candidates.has(n)) candidates.set(n, "");
  }

  if (candidates.size === 0) return [];

  const checked = await Promise.all(
    [...candidates].slice(0, 20).map(([url, snippet]) => fetchEvidence(url, snippet))
  );

  // De-duplicate again on the final (post-redirect) URL
  const unique = new Map<string, Evidence>();
  for (const e of checked) if (e && !unique.has(e.url)) unique.set(e.url, e);
  return [...unique.values()];
}