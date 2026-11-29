export default function AdminPortalLoading() {
  return (
    <div className="min-h-screen animate-pulse">
      <div className="sticky top-0 z-40 px-3 pt-3 pb-3 sm:px-6">
        <div className="mx-auto h-14 max-w-2xl rounded-full border border-slate-200/70 bg-white/80 dark:border-white/10 dark:bg-slate-900/80" />
      </div>
      <main className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="tadrik-card h-28" />
          <div className="tadrik-card h-28" />
          <div className="tadrik-card h-28" />
          <div className="tadrik-card h-28" />
        </div>
        <div className="tadrik-card h-96" />
      </main>
    </div>
  );
}
