import type { SearchResponse } from "../types/search";
import ResultCard from "./ResultCard";
import EmptyState from "./EmptyState";

function ago(ts: number) {
  const m = Math.round((Date.now() - ts) / 60000);
  return m < 1 ? "just now" : `${m} min ago`;
}

interface Props {
  data: SearchResponse;
  onRefresh: () => void;
  busy: boolean;
}

export default function SearchResults({ data, onRefresh, busy }: Props) {
  if (data.results.length === 0) return <EmptyState keyword={data.keyword} />;
  const m = data.meta;

  return (
    <section>
      {data.demo && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Demo mode: these are sample entries, not live search results.
        </div>
      )}
      <h2 className="mb-2 text-lg font-semibold text-slate-900">
        Search: <span className="text-indigo-700">{data.keyword}</span>
      </h2>

      {m && (
        <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-slate-500">
          <span>
            {data.results.length} ranked{m.source !== "demo" ? ` from ${m.found} found` : ""}
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-medium ${
              m.source === "cached" ? "bg-sky-100 text-sky-800" : m.source === "live" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
            }`}
          >
            {m.source === "cached" ? `Cached · ${ago(m.cachedAt ?? Date.now())}` : m.source === "live" ? "Live" : "Demo"}
          </span>
          <span>{(m.durationMs / 1000).toFixed(1)}s</span>
          {m.source !== "demo" && (
            <button
              onClick={onRefresh}
              disabled={busy}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-700 disabled:opacity-50"
            >
              Refresh results
            </button>
          )}
        </div>
      )}

      <ol className="space-y-3">
        {data.results.map((r) => (
          <ResultCard key={r.url} result={r} />
        ))}
      </ol>
    </section>
  );
}