import { useMemo, useState } from 'react';
import { ArrowRight, Search, Trash2 } from 'lucide-react';
import {
  BRIEF_MODE_LABELS,
  TIMEFRAME_LABELS,
  type BriefMode,
  type ResearchBrief,
} from '../types/brief';
import { formatShortDate } from '../utils/briefParser';

interface ArchiveViewProps {
  briefs: ResearchBrief[];
  onOpenBrief: (brief: ResearchBrief) => void;
  onDeleteBrief: (id: string) => void;
  onNewBrief: () => void;
}

export function ArchiveView({
  briefs,
  onOpenBrief,
  onDeleteBrief,
  onNewBrief,
}: ArchiveViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [modeFilter, setModeFilter] = useState<'all' | BriefMode>('all');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return briefs.filter((b) => {
      if (modeFilter !== 'all' && b.mode !== modeFilter) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.query.toLowerCase().includes(q) ||
        b.competitors.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [briefs, searchQuery, modeFilter]);

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-14">
      <div className="pb-6 border-b border-[#111318] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#5B616E] mb-1">Saved dossiers</p>
          <h1 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-[#111318]">
            Research Archive
          </h1>
        </div>
        <span className="font-mono-tabular text-xs text-[#5B616E]">
          {briefs.length} {briefs.length === 1 ? 'brief' : 'briefs'} stored locally
        </span>
      </div>

      <div className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E4E6EB]">
        <div className="relative flex-1 max-w-md">
          <label htmlFor="archive-search" className="sr-only">
            Search saved briefs
          </label>
          <Search
            className="w-4 h-4 text-[#5B616E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="archive-search"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title, topic, or competitor…"
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#E4E6EB] rounded-md text-[#111318] placeholder:text-[#5B616E]/70 focus:outline-none focus:border-[#1E3A8A] focus:ring-2 focus:ring-[#1E3A8A]/20"
          />
        </div>

        <div
          role="group"
          aria-label="Filter archive by brief format"
          className="flex items-center gap-1 p-1 bg-[#F4F5F7] rounded-md overflow-x-auto"
        >
          {[
            { id: 'all' as const, label: 'All' },
            { id: 'competitor_matrix' as const, label: 'Matrix' },
            { id: 'company_dossier' as const, label: 'Dossier' },
            { id: 'market_landscape' as const, label: 'Landscape' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setModeFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 ${
                modeFilter === tab.id
                  ? 'bg-white text-[#111318] shadow-xs'
                  : 'text-[#5B616E] hover:text-[#111318]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-20 text-center space-y-4">
          <h2 className="font-display text-2xl font-medium text-[#111318]">
            {briefs.length === 0 ? 'No saved briefs yet' : 'No matching briefs'}
          </h2>
          <p className="text-sm text-[#5B616E] max-w-md mx-auto">
            {briefs.length === 0
              ? 'Generate a live market brief or bookmark an example dossier to build your local reference library.'
              : 'Adjust your search terms or format filter to see other saved dossiers.'}
          </p>
          <div className="pt-2">
            {briefs.length === 0 ? (
              <button
                type="button"
                onClick={onNewBrief}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1E3A8A] hover:bg-[#172E6E] rounded-md transition-colors"
              >
                Create First Brief
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setModeFilter('all');
                }}
                className="px-4 py-2 text-xs font-medium text-[#111318] bg-white border border-[#E4E6EB] hover:bg-[#F4F5F7] rounded-md transition-colors"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-[#E4E6EB]">
          {filtered.map((brief) => (
            <li
              key={brief.id}
              className="py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 group"
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-[#5B616E]">
                  <span>{BRIEF_MODE_LABELS[brief.mode]}</span>
                  <span aria-hidden="true">·</span>
                  <span>{TIMEFRAME_LABELS[brief.timeframe]}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">
                    {formatShortDate(brief.generatedAt)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">
                    {brief.sources.length} sources
                  </span>
                  {brief.isExample && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#1E3A8A] font-medium">Example</span>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onOpenBrief(brief)}
                  className="text-left block group/title focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] rounded-sm"
                >
                  <h2 className="font-display text-xl sm:text-2xl font-medium text-[#111318] group-hover/title:text-[#1E3A8A] transition-colors">
                    {brief.title}
                  </h2>
                </button>
                <p className="text-sm text-[#5B616E] line-clamp-2 max-w-3xl">
                  {brief.subtitle}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenBrief(brief)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#111318] bg-white border border-[#E4E6EB] hover:border-[#CDD1DA] hover:bg-[#F4F5F7] rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  Open Brief
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteBrief(brief.id)}
                  aria-label={`Delete '${brief.title}'`}
                  className="p-2 text-[#5B616E] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded-md transition-colors"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
