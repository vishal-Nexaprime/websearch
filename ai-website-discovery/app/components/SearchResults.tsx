import type { SearchResponse } from "../types/search";
import ResultCard from "./ResultCard";
import EmptyState from "./EmptyState";

export default function SearchResults({ data }: { data: SearchResponse }) {
  if (data.results.length === 0) return <EmptyState keyword={data.keyword} />;
  return (
    <section>
      {data.demo && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Demo mode: these are sample entries, not live search results.
        </div>
      )}
      <h2 className="mb-4 text-lg font-semibold text-slate-900">
        Search: <span className="text-indigo-700">{data.keyword}</span>
      </h2>
      <ol className="space-y-3">
        {data.results.map((r) => (
          <ResultCard key={r.url} result={r} />
        ))}
      </ol>
    </section>
  );
}