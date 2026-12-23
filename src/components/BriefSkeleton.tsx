interface BriefSkeletonProps {
  query: string;
  statusMessage: string;
  searchQueries: string[];
  onCancel: () => void;
}

export function BriefSkeleton({
  query,
  statusMessage,
  searchQueries,
  onCancel,
}: BriefSkeletonProps) {
  return (
    <div
      className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 py-10 lg:py-14"
      aria-busy="true"
      aria-live="polite"
    >
      <div className="mb-10 pb-6 border-b border-[#E4E6EB] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-3 max-w-2xl">
          <p className="text-xs font-medium text-[#1E3A8A] tracking-wide">
            {statusMessage || 'Searching live web sources…'}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-[#111318]">
            {query}
          </h1>
          {searchQueries.length > 0 && (
            <p className="text-xs text-[#5B616E]">
              Queries checked: {searchQueries.join(' · ')}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="self-start sm:self-auto px-4 py-2 text-xs font-medium text-[#3F4450] border border-[#E4E6EB] hover:border-[#CDD1DA] bg-white rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          Cancel
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
        <div className="lg:col-span-8 space-y-12">
          <div className="space-y-3">
            <div className="h-5 w-40 rounded-sm skeleton-line" />
            <div className="h-4 w-full rounded-sm skeleton-line" />
            <div className="h-4 w-11/12 rounded-sm skeleton-line" />
            <div className="h-4 w-5/6 rounded-sm skeleton-line" />
            <div className="h-4 w-4/5 rounded-sm skeleton-line mt-4" />
            <div className="h-4 w-full rounded-sm skeleton-line" />
          </div>

          <div className="space-y-4">
            <div className="h-5 w-44 rounded-sm skeleton-line" />
            {[1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="py-4 border-t border-[#E4E6EB] grid grid-cols-12 gap-4 items-center"
              >
                <div className="col-span-3 h-4 rounded-sm skeleton-line" />
                <div className="col-span-2 h-5 rounded-sm skeleton-line" />
                <div className="col-span-7 h-4 rounded-sm skeleton-line" />
              </div>
            ))}
          </div>

          <div className="space-y-4">
            <div className="h-5 w-52 rounded-sm skeleton-line" />
            <div className="border border-[#E4E6EB] bg-white rounded-md overflow-hidden">
              {[1, 2, 3, 4].map((r) => (
                <div
                  key={r}
                  className="px-4 py-3.5 border-b last:border-b-0 border-[#E4E6EB] grid grid-cols-4 gap-4"
                >
                  <div className="h-4 rounded-sm skeleton-line" />
                  <div className="h-4 rounded-sm skeleton-line" />
                  <div className="h-4 rounded-sm skeleton-line" />
                  <div className="h-4 rounded-sm skeleton-line" />
                </div>
              ))}
            </div>
          </div>
        </div>

        <aside className="lg:col-span-4 space-y-4">
          <div className="h-4 w-32 rounded-sm skeleton-line" />
          {[1, 2, 3, 4, 5].map((s) => (
            <div key={s} className="py-3 border-t border-[#E4E6EB] space-y-2">
              <div className="h-3.5 w-4/5 rounded-sm skeleton-line" />
              <div className="h-3 w-1/2 rounded-sm skeleton-line" />
            </div>
          ))}
        </aside>
      </div>
    </div>
  );
}
