import type { PublicResult } from "../types/search";

// Sample data only. These are NOT live search results.
export function demoResults(keyword: string): PublicResult[] {
  return [
    { rank: 1, url: "https://example.com/sample-one", description: `Sample result for "${keyword}": a placeholder application.` },
    { rank: 2, url: "https://example.com/sample-two", description: "Sample result: a placeholder platform used to test the layout." },
    { rank: 3, url: "https://example.com/sample-three", description: "Sample result: a placeholder developer tool." },
    { rank: 4, url: "https://example.com/sample-four", description: "Sample result: a placeholder educational website." },
    { rank: 5, url: "https://example.com/sample-five", description: "Sample result: a placeholder article." },
  ];
}