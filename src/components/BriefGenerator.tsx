import { useState, type FormEvent } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import {
  BRIEF_MODE_LABELS,
  TIMEFRAME_LABELS,
  type BriefMode,
  type BriefTimeframe,
  type ResearchBrief,
} from '../types/brief';
import { parseCompetitorList, validateResearchQuery } from '../utils/briefParser';

interface BriefGeneratorProps {
  exampleBriefs: ResearchBrief[];
  errorMessage: string | null;
  onGenerate: (params: {
    query: string;
    competitors: string[];
    mode: BriefMode;
    timeframe: BriefTimeframe;
  }) => void;
  onOpenExample: (brief: ResearchBrief) => void;
}

const SUGGESTIONS: Array<{
  label: string;
  query: string;
  competitors: string;
  mode: BriefMode;
}> = [
  {
    label: 'Cloud AI GPUs',
    query: 'NVIDIA vs AMD vs Intel data center AI accelerators',
    competitors: 'NVIDIA, AMD, Intel',
    mode: 'competitor_matrix',
  },
  {
    label: 'Enterprise Design Tools',
    query: 'Figma competitive positioning and recent enterprise releases',
    competitors: 'Figma, Canva, Adobe Express, Penpot',
    mode: 'company_dossier',
  },
  {
    label: 'Grid Battery Storage',
    query: 'Global utility-scale battery energy storage market',
    competitors: 'Tesla Energy, Fluence, Sungrow, CATL',
    mode: 'market_landscape',
  },
];

export function BriefGenerator({
  exampleBriefs,
  errorMessage,
  onGenerate,
  onOpenExample,
}: BriefGeneratorProps) {
  const [query, setQuery] = useState('');
  const [competitorsInput, setCompetitorsInput] = useState('');
  const [mode, setMode] = useState<BriefMode>('competitor_matrix');
  const [timeframe, setTimeframe] = useState<BriefTimeframe>('90d');
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const err = validateResearchQuery(query);
    if (err) {
      setValidationError(err);
      return;
    }
    setValidationError(null);
    onGenerate({
      query: query.trim(),
      competitors: parseCompetitorList(competitorsInput),
      mode,
      timeframe,
    });
  };

  const handleSuggestion = (s: (typeof SUGGESTIONS)[number]) => {
    setQuery(s.query);
    setCompetitorsInput(s.competitors);
    setMode(s.mode);
    setValidationError(null);
  };

  const activeError = validationError ?? errorMessage;

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-12 lg:py-12">
      <div className="max-w-3xl mx-auto">
        <div className="mb-7 space-y-3">
          <p className="text-xs font-medium text-[#5B616E]">
            Live web-grounded intelligence · Cited facts · Competitor matrices
          </p>
          <h1 className="font-display text-[clamp(2.15rem,4vw,3.15rem)] leading-[1.08] font-medium tracking-[-0.02em] text-[#111318]">
            Research any market or competitor, with every claim cited.
          </h1>
          <p className="text-sm sm:text-base text-[#5B616E] leading-relaxed max-w-[60ch]">
            Enter a company, rival matchup, or industry to compile an executive brief with live web citations, recent news, and a sortable comparison table.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="bg-white border border-[#E4E6EB] rounded-lg p-5 sm:p-7 space-y-6"
        >
          <div className="space-y-2">
            <label
              htmlFor="research-query"
              className="block text-xs font-semibold text-[#3F4450]"
            >
              Company, competitor pair, or market topic
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-[#5B616E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="research-query"
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                placeholder="e.g. Stripe vs Adyen vs PayPal enterprise payments"
                aria-invalid={Boolean(activeError)}
                aria-describedby={activeError ? 'query-error-msg' : undefined}
                className="w-full pl-10 pr-4 py-3 text-sm sm:text-base bg-[#FAFAFA] border border-[#E4E6EB] rounded-md text-[#111318] placeholder:text-[#5B616E]/70 focus:outline-none focus:bg-white focus:border-[#1E3A8A] focus:ring-2 focus:ring-[#1E3A8A]/20 transition-colors"
              />
            </div>
            {activeError && (
              <p
                id="query-error-msg"
                role="alert"
                className="text-xs font-medium text-[#B91C1C] pt-1"
              >
                {activeError}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label
              htmlFor="competitors-input"
              className="block text-xs font-semibold text-[#3F4450]"
            >
              Specific competitors to include (optional)
            </label>
            <input
              id="competitors-input"
              type="text"
              value={competitorsInput}
              onChange={(e) => setCompetitorsInput(e.target.value)}
              placeholder="Comma-separated, e.g. Stripe, Adyen, PayPal, Checkout.com"
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAFAFA] border border-[#E4E6EB] rounded-md text-[#111318] placeholder:text-[#5B616E]/70 focus:outline-none focus:bg-white focus:border-[#1E3A8A] focus:ring-2 focus:ring-[#1E3A8A]/20 transition-colors"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-1">
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-[#3F4450]">
                Brief format
              </span>
              <div
                role="group"
                aria-label="Brief format"
                className="flex items-center gap-1 p-1 bg-[#F4F5F7] rounded-md overflow-x-auto"
              >
                {(Object.keys(BRIEF_MODE_LABELS) as BriefMode[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setMode(key)}
                    className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 ${
                      mode === key
                        ? 'bg-white text-[#111318] shadow-xs'
                        : 'text-[#5B616E] hover:text-[#111318]'
                    }`}
                  >
                    {key === 'competitor_matrix'
                      ? 'Matrix'
                      : key === 'company_dossier'
                        ? 'Dossier'
                        : 'Landscape'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-[#3F4450]">
                News window
              </span>
              <div
                role="group"
                aria-label="News window"
                className="flex items-center gap-1 p-1 bg-[#F4F5F7] rounded-md"
              >
                {(Object.keys(TIMEFRAME_LABELS) as BriefTimeframe[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTimeframe(key)}
                    className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 ${
                      timeframe === key
                        ? 'bg-white text-[#111318] shadow-xs'
                        : 'text-[#5B616E] hover:text-[#111318]'
                    }`}
                  >
                    {key === '30d' ? '30 days' : key === '90d' ? '90 days' : '12 months'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-[#E4E6EB]">
            <p className="text-xs text-[#5B616E]">
              Powered by live Google Search grounding for recent filings and news.
            </p>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-[#1E3A8A] hover:bg-[#172E6E] rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] focus-visible:ring-offset-2"
            >
              Generate Brief
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </form>

        <div className="mt-8 pt-6 border-t border-[#E4E6EB] grid grid-cols-1 md:grid-cols-2 gap-8">
          <div>
            <h2 className="text-xs font-semibold text-[#3F4450] mb-3">
              Try a live prompt
            </h2>
            <div className="space-y-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => handleSuggestion(s)}
                  className="w-full text-left py-2 border-b border-[#E4E6EB] last:border-b-0 flex items-center justify-between gap-3 group"
                >
                  <span className="text-sm text-[#3F4450] group-hover:text-[#1E3A8A] transition-colors truncate">
                    {s.query}
                  </span>
                  <ArrowRight
                    className="w-3.5 h-3.5 text-[#9CA3AF] group-hover:text-[#1E3A8A] shrink-0 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-xs font-semibold text-[#3F4450] mb-3">
              Preview example dossiers
            </h2>
            <div className="space-y-2">
              {exampleBriefs.map((brief) => (
                <button
                  key={brief.id}
                  type="button"
                  onClick={() => onOpenExample(brief)}
                  className="w-full text-left py-2 border-b border-[#E4E6EB] last:border-b-0 flex items-center justify-between gap-3 group"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#111318] group-hover:text-[#1E3A8A] transition-colors truncate">
                      {brief.title}
                    </p>
                    <p className="text-xs text-[#5B616E]">
                      {BRIEF_MODE_LABELS[brief.mode]} · Example dossier
                    </p>
                  </div>
                  <ArrowRight
                    className="w-3.5 h-3.5 text-[#9CA3AF] group-hover:text-[#1E3A8A] shrink-0 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
