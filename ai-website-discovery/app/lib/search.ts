import { searchWeb } from "./search-provider";
import { evaluateBatch } from "./evaluation";
import { rankResults } from "./scoring";
import { assertNotBlocked } from "./guard";
import type { PublicResult } from "../types/search";

export interface SearchPayload {
  results: PublicResult[];
  found: number;
  groqCalls: number;
  tokens?: number;
}

export async function discoverAndRank(keyword: string): Promise<SearchPayload> {
  assertNotBlocked("groq");
  assertNotBlocked("search");

  const raw = await searchWeb(keyword); // 1 search-provider request
  if (raw.length === 0) return { results: [], found: 0, groqCalls: 0 };

  const { scored, tokens } = await evaluateBatch(keyword, raw); // 1 Groq request for ALL results
  return { results: rankResults(scored), found: raw.length, groqCalls: 1, tokens };
}