import { ExternalLink } from 'lucide-react';
import type { CitationSource } from '../types/brief';

interface SourcesRailProps {
  sources: CitationSource[];
  searchQueries: string[];
  activeCitation: number | null;
  isExample?: boolean;
  onSelectCitation: (index: number | null) => void;
}

export function SourcesRail({
  sources,
  searchQueries,
  activeCitation,
  isExample,
  onSelectCitation,
}: SourcesRailProps) {
  return (
    <aside
      id="section-sources"
      aria-label="Cited sources"
      className="lg:sticky lg:top-20 space-y-8 print-break-inside-avoid"
    >
      <div>
        <div className="flex items-baseline justify-between pb-3 border-b border-[#111318]">
          <h2 className="font-display text-lg font-medium text-[#111318]">
            Sources
          </h2>
          <span className="font-mono-tabular text-xs text-[#5B616E]">
            {sources.length} {sources.length === 1 ? 'reference' : 'references'}
          </span>
        </div>

        {isExample && (
          <p className="mt-3 text-xs text-[#5B616E] leading-relaxed">
            This is a sample dossier illustrating layout and citation behavior. Generate a live brief to pull current Google Search sources.
          </p>
        )}

        {sources.length === 0 ? (
          <p className="py-6 text-sm text-[#5B616E]">
            No external web URLs were returned for this brief.
          </p>
        ) : (
          <ol className="divide-y divide-[#E4E6EB]">
            {sources.map((src) => {
              const isActive = activeCitation === src.index;
              return (
                <li
                  key={src.index}
                  id={`source-item-${src.index}`}
                  className={`py-3.5 px-2.5 -mx-2.5 rounded-md transition-colors ${
                    isActive
                      ? 'bg-[#EEF2FF] ring-1 ring-[#1E3A8A]/25'
                      : 'hover:bg-[#F4F5F7]/70'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <button
                      type="button"
                      onClick={() => onSelectCitation(isActive ? null : src.index)}
                      className={`font-mono-tabular text-xs font-medium shrink-0 mt-0.5 ${
                        isActive ? 'text-[#1E3A8A]' : 'text-[#5B616E]'
                      }`}
                    >
                      [{src.index}]
                    </button>
                    <div className="min-w-0 flex-1 space-y-1">
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group flex items-start justify-between gap-2 text-sm font-medium text-[#111318] hover:text-[#1E3A8A] leading-snug transition-colors"
                      >
                        <span className="break-words">{src.title}</span>
                        <ExternalLink
                          className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#5B616E] group-hover:text-[#1E3A8A]"
                          aria-hidden="true"
                        />
                      </a>
                      <p className="text-xs text-[#5B616E] truncate">
                        {src.domain}
                      </p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      {searchQueries.length > 0 && (
        <div className="pt-4 border-t border-[#E4E6EB] no-print">
          <h3 className="text-xs font-semibold text-[#3F4450] mb-2.5">
            Search queries used
          </h3>
          <ul className="space-y-1.5 text-xs text-[#5B616E]">
            {searchQueries.map((q, idx) => (
              <li key={idx} className="leading-relaxed">
                {q}
              </li>
            ))}
          </ul>
        </div>
      )}
    </aside>
  );
}
