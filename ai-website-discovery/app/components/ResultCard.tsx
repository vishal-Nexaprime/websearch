import type { PublicResult } from "../types/search";

const badge: Record<number, string> = {
  1: "bg-amber-100 text-amber-800 ring-1 ring-amber-300",
  2: "bg-slate-200 text-slate-700 ring-1 ring-slate-300",
  3: "bg-orange-100 text-orange-800 ring-1 ring-orange-300",
};

export default function ResultCard({ result }: { result: PublicResult }) {
  const top = result.rank <= 3;
  return (
    <li
      className={`flex gap-4 rounded-2xl border bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
        top ? "border-indigo-200" : "border-slate-200"
      }`}
    >
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
          badge[result.rank] ?? "bg-slate-100 text-slate-600"
        }`}
      >
        {result.rank}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <a
            href={result.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-w-0 items-center gap-1.5 font-medium text-indigo-700 hover:underline"
          >
            <span className="truncate">{result.url}</span>
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M14 4h6v6M20 4l-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </a>
          {result.score !== undefined && (
            <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
              {result.score.toFixed(2)}/5
            </span>
          )}
        </div>
        <p className="mt-1 text-sm leading-relaxed text-slate-600">{result.description}</p>
      </div>
    </li>
  );
}