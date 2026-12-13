import { z } from "zod";
import type { PublicResult } from "../types/search";

const score = z.number().min(0).max(5);

export const ScoreSchema = z.object({
  url: z.string().url(),
  description: z.string().trim().min(1).max(220),
  keywordRelevance: score,
  semanticRelevance: score,
  sourceReliability: score,
  resourceTypeMatch: score,
});
export type Scored = z.infer<typeof ScoreSchema>;

export function finalScore(s: Scored): number {
  const total =
    s.keywordRelevance * 0.4 +
    s.semanticRelevance * 0.35 +
    s.sourceReliability * 0.15 +
    s.resourceTypeMatch * 0.1;
  return Math.round(total * 100) / 100;
}

export function rankResults(items: Scored[]): PublicResult[] {
  const showScore = process.env.SHOW_SCORES === "true";
  return items
    .map((i) => ({ ...i, score: finalScore(i) }))
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.keywordRelevance - a.keywordRelevance ||
        b.sourceReliability - a.sourceReliability ||
        a.url.localeCompare(b.url)
    )
    .map((i, idx) => ({
      rank: idx + 1,
      url: i.url,
      description: i.description,
      ...(showScore ? { score: i.score } : {}),
    }));
}