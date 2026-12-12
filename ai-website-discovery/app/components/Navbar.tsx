export default function Navbar() {
  return (
    <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-lg font-bold text-white shadow-sm">
            D
          </div>
          <span className="text-lg font-semibold tracking-tight text-slate-900">Discoverly</span>
        </div>
        <span className="hidden text-sm text-slate-500 sm:block">AI-powered resource discovery</span>
      </div>
    </header>
  );
}