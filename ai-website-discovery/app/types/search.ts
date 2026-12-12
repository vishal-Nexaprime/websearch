export interface PublicResult {
  rank: number;
  url: string;
  description: string;
}

export interface SearchResponse {
  keyword: string;
  demo?: boolean;
  results: PublicResult[];
}

// Internal only, never sent to the browser
export interface Evidence {
  url: string;
  https: boolean;
  fetched: boolean; // true = we loaded the page ourselves
  title: string;
  metaDescription: string;
  headings: string[];
  snippet: string; // text from Groq's search results, if provided
}