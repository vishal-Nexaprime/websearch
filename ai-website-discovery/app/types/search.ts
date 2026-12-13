export interface PublicResult {
  rank: number;
  url: string;
  description: string;
  score?: number; // only present when SHOW_SCORES=true
}

export interface SearchMeta {
  source: "live" | "cached" | "demo";
  durationMs: number;
  found: number; // results returned by the search provider
  groqCalls: number; // Groq requests made for this response
  tokens?: number; // Groq total tokens (live only)
  cachedAt?: number; // epoch ms, cached only
}

export interface SearchResponse {
  keyword: string;
  demo?: boolean;
  results: PublicResult[];
  meta?: SearchMeta;
}

// Kept so url-validation.ts still compiles
export interface Evidence {
  url: string;
  https: boolean;
  fetched: boolean;
  title: string;
  metaDescription: string;
  headings: string[];
  snippet: string;
}