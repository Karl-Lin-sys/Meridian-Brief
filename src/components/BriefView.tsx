import { useState, type FormEvent } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Check,
  Copy,
  ExternalLink,
  Printer,
  Send,
} from 'lucide-react';
import {
  BRIEF_MODE_LABELS,
  TIMEFRAME_LABELS,
  type FactCategory,
  type FollowUpEntry,
  type ResearchBrief,
} from '../types/brief';
import { briefToMarkdown, formatShortDate } from '../utils/briefParser';
import { CitedText } from './CitedText';
import { ComparisonTableSection } from './ComparisonTableSection';
import { SourcesRail } from './SourcesRail';

interface BriefViewProps {
  brief: ResearchBrief;
  isSaved: boolean;
  onToggleSave: (brief: ResearchBrief) => void;
  onAddFollowUp: (briefId: string, entry: FollowUpEntry) => void;
}

const FACT_FILTERS: Array<'All' | FactCategory> = [
  'All',
  'Financial',
  'Market',
  'Product',
  'Strategic',
];

export function BriefView({
  brief,
  isSaved,
  onToggleSave,
  onAddFollowUp,
}: BriefViewProps) {
  const [activeCitation, setActiveCitation] = useState<number | null>(null);
  const [factFilter, setFactFilter] = useState<'All' | FactCategory>('All');
  const [copied, setCopied] = useState(false);
  const [followUpInput, setFollowUpInput] = useState('');
  const [followUpLoading, setFollowUpLoading] = useState(false);
  const [followUpError, setFollowUpError] = useState<string | null>(null);

  const handleCitationClick = (index: number) => {
    setActiveCitation(index);
    const el = document.getElementById(`source-item-${index}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  const handleCopyMarkdown = async () => {
    const md = briefToMarkdown(brief);
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback via hidden textarea for restricted clipboard contexts
      const ta = document.createElement('textarea');
      ta.value = md;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleFollowUpSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const q = followUpInput.trim();
    if (q.length < 3) {
      setFollowUpError('Enter at least 3 characters for a follow-up question.');
      return;
    }
    setFollowUpError(null);
    setFollowUpLoading(true);

    try {
      const response = await fetch('/api/followup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: brief.title,
          question: q,
          context: brief.executiveSummary.join('\n\n'),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Follow-up search failed.');
      }
      onAddFollowUp(brief.id, {
        id: data.id,
        question: data.question,
        answer: data.answer,
        sources: Array.isArray(data.sources) ? data.sources : [],
        createdAt: data.createdAt,
      });
      setFollowUpInput('');
    } catch (err) {
      setFollowUpError(
        err instanceof Error ? err.message : 'Unable to complete follow-up search.'
      );
    } finally {
      setFollowUpLoading(false);
    }
  };

  const filteredFacts =
    factFilter === 'All'
      ? brief.facts
      : brief.facts.filter((f) => f.category === factFilter);

  const jumpTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-12">
      <div className="pb-6 border-b border-[#E4E6EB] mb-8 space-y-4">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#5B616E]">
          <span>{BRIEF_MODE_LABELS[brief.mode]}</span>
          <span aria-hidden="true">·</span>
          <span>{TIMEFRAME_LABELS[brief.timeframe]}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">{formatShortDate(brief.generatedAt)}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">
            {brief.sources.length} {brief.sources.length === 1 ? 'source' : 'sources'}
          </span>
          {brief.isExample && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#1E3A8A] font-medium">Example dossier</span>
            </>
          )}
        </div>

        <h1 className="font-display text-[clamp(2rem,3.6vw,3rem)] leading-[1.1] font-medium tracking-[-0.02em] text-[#111318] max-w-4xl">
          {brief.title}
        </h1>

        {brief.subtitle && (
          <p className="text-base sm:text-lg text-[#5B616E] leading-relaxed max-w-[70ch]">
            {brief.subtitle}
          </p>
        )}

        <div className="pt-3 flex flex-col md:flex-row md:items-center justify-between gap-4 no-print">
          <nav
            aria-label="Brief sections"
            className="flex items-center gap-1 overflow-x-auto pb-1 md:pb-0"
          >
            {[
              { id: 'section-summary', label: 'Summary' },
              { id: 'section-facts', label: 'Facts', show: brief.facts.length > 0 },
              { id: 'section-news', label: 'News', show: brief.news.length > 0 },
              { id: 'section-comparison', label: 'Matrix', show: Boolean(brief.comparisonTable) },
              {
                id: 'section-strategy',
                label: 'Takeaways',
                show: brief.opportunities.length > 0 || brief.risks.length > 0,
              },
              { id: 'section-sources', label: 'Sources' },
            ]
              .filter((tab) => tab.show !== false)
              .map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => jumpTo(tab.id)}
                  className="px-2 sm:px-3 py-1.5 text-xs font-medium text-[#5B616E] hover:text-[#111318] hover:bg-[#F4F5F7] rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  {tab.label}
                </button>
              ))}
          </nav>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onToggleSave(brief)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border rounded-md transition-colors whitespace-nowrap shrink-0 ${
                isSaved
                  ? 'bg-[#EEF2FF] text-[#1E3A8A] border-[#1E3A8A]/30'
                  : 'bg-white text-[#111318] border-[#E4E6EB] hover:bg-[#F4F5F7]'
              }`}
            >
              {isSaved ? (
                <BookmarkCheck className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {isSaved ? 'Saved' : 'Save Brief'}
            </button>
            <button
              type="button"
              onClick={handleCopyMarkdown}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#111318] bg-white border border-[#E4E6EB] hover:bg-[#F4F5F7] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-[#1E3A8A]" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {copied ? 'Copied' : 'Copy Markdown'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#111318] bg-white border border-[#E4E6EB] hover:bg-[#F4F5F7] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              Print
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        <div className="lg:col-span-8 space-y-14 min-w-0">
          <section id="section-summary" className="scroll-mt-24 space-y-4">
            <div className="pb-2.5 border-b border-[#111318]">
              <p className="text-xs text-[#5B616E] mb-1">01. Overview</p>
              <h2 className="font-display text-2xl font-medium text-[#111318]">
                Executive Summary
              </h2>
            </div>
            <div className="space-y-4 text-[15px] sm:text-base text-[#272B33] leading-[1.72] max-w-[68ch]">
              {brief.executiveSummary.map((para, idx) => (
                <p key={idx} className={idx === 0 ? 'editorial-dropcap' : ''}>
                  <CitedText
                    text={para}
                    activeCitation={activeCitation}
                    maxSources={brief.sources.length}
                    onCitationClick={handleCitationClick}
                  />
                </p>
              ))}
            </div>
          </section>

          {brief.facts.length > 0 && (
            <section
              id="section-facts"
              className="scroll-mt-24 space-y-4 print-break-inside-avoid"
            >
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-3 border-b border-[#111318]">
                <div>
                  <p className="text-xs text-[#5B616E] mb-1">02. Verified Metrics</p>
                  <h2 className="font-display text-2xl font-medium text-[#111318]">
                    Key Cited Facts
                  </h2>
                </div>
                <div
                  role="group"
                  aria-label="Filter facts by category"
                  className="flex items-center gap-1 p-1 bg-[#F4F5F7] rounded-md overflow-x-auto no-print"
                >
                  {FACT_FILTERS.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setFactFilter(cat)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 ${
                        factFilter === cat
                          ? 'bg-white text-[#111318] shadow-xs'
                          : 'text-[#5B616E] hover:text-[#111318]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {filteredFacts.length === 0 ? (
                <p className="py-6 text-sm text-[#5B616E]">
                  No facts recorded under {factFilter}.
                </p>
              ) : (
                <dl className="divide-y divide-[#E4E6EB]">
                  {filteredFacts.map((fact) => (
                    <div
                      key={fact.id}
                      className="py-4 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4 items-baseline"
                    >
                      <dt className="sm:col-span-4">
                        <p className="text-sm font-semibold text-[#111318]">
                          {fact.label}
                        </p>
                        <p className="text-xs text-[#5B616E] mt-0.5">
                          {fact.category}
                        </p>
                      </dt>
                      <dd className="sm:col-span-2 font-mono-tabular text-base font-medium text-[#1E3A8A]">
                        {fact.value || '—'}
                      </dd>
                      <dd className="sm:col-span-6 text-sm text-[#3F4450] leading-relaxed">
                        <CitedText
                          text={fact.detail}
                          activeCitation={activeCitation}
                          maxSources={brief.sources.length}
                          onCitationClick={handleCitationClick}
                        />
                        {fact.citationIndices.length > 0 &&
                          !/\[\d+/.test(fact.detail) && (
                            <span className="ml-1">
                              {fact.citationIndices.map((ci) => (
                                <sup key={ci} className="inline-block leading-none align-baseline relative -top-[0.35em] ml-[2px]">
                                  <button
                                    type="button"
                                    onClick={() => handleCitationClick(ci)}
                                    aria-label={`View source ${ci}`}
                                    className={`font-mono-tabular text-[10px] font-medium leading-none px-[3px] py-[1px] rounded-[2px] transition-colors ${
                                      activeCitation === ci
                                        ? 'bg-[#EEF2FF] text-[#1E3A8A] underline underline-offset-2'
                                        : 'text-[#1E3A8A] hover:bg-[#EEF2FF]'
                                    }`}
                                  >
                                    [{ci}]
                                  </button>
                                </sup>
                              ))}
                            </span>
                          )}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </section>
          )}

          {brief.news.length > 0 && (
            <section
              id="section-news"
              className="scroll-mt-24 space-y-4 print-break-inside-avoid"
            >
              <div className="pb-3 border-b border-[#111318]">
                <p className="text-xs text-[#5B616E] mb-1">03. Recent Developments</p>
                <h2 className="font-display text-2xl font-medium text-[#111318]">
                  Recent News &amp; Signals
                </h2>
              </div>

              <ol className="divide-y divide-[#E4E6EB]">
                {brief.news.map((item) => (
                  <li
                    key={item.id}
                    className="py-4 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-5 items-start"
                  >
                    <div className="sm:col-span-3 flex sm:flex-col items-baseline sm:items-start gap-2 sm:gap-0.5">
                      <span className="font-mono-tabular text-xs font-medium text-[#111318]">
                        {item.date}
                      </span>
                      <span className="text-xs text-[#5B616E]">{item.tag}</span>
                    </div>
                    <div className="sm:col-span-9 space-y-1">
                      <h3 className="text-sm sm:text-[15px] font-semibold text-[#111318] leading-snug">
                        {item.headline}
                        {item.citationIndices.length > 0 &&
                          !/\[\d+/.test(item.summary) &&
                          item.citationIndices.map((ci) => (
                            <sup key={ci} className="inline-block leading-none align-baseline relative -top-[0.35em] ml-[3px]">
                              <button
                                type="button"
                                onClick={() => handleCitationClick(ci)}
                                aria-label={`View source ${ci}`}
                                className={`font-mono-tabular text-[10px] font-medium leading-none px-[3px] py-[1px] rounded-[2px] transition-colors ${
                                  activeCitation === ci
                                    ? 'bg-[#EEF2FF] text-[#1E3A8A] underline underline-offset-2'
                                    : 'text-[#1E3A8A] hover:bg-[#EEF2FF]'
                                }`}
                              >
                                [{ci}]
                              </button>
                            </sup>
                          ))}
                      </h3>
                      <p className="text-sm text-[#3F4450] leading-relaxed">
                        <CitedText
                          text={item.summary}
                          activeCitation={activeCitation}
                          maxSources={brief.sources.length}
                          onCitationClick={handleCitationClick}
                        />
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {brief.comparisonTable && (
            <ComparisonTableSection
              table={brief.comparisonTable}
              briefTitle={brief.title}
              activeCitation={activeCitation}
              maxSources={brief.sources.length}
              onCitationClick={handleCitationClick}
            />
          )}

          {(brief.opportunities.length > 0 || brief.risks.length > 0) && (
            <section
              id="section-strategy"
              className="scroll-mt-24 space-y-5 print-break-inside-avoid"
            >
              <div className="pb-3 border-b border-[#111318]">
                <p className="text-xs text-[#5B616E] mb-1">05. Synthesis</p>
                <h2 className="font-display text-2xl font-medium text-[#111318]">
                  Strategic Opportunities &amp; Watch Items
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:divide-x md:divide-[#E4E6EB]">
                <div className="space-y-3 md:pr-4">
                  <h3 className="text-xs font-semibold text-[#111318]">
                    Opportunities
                  </h3>
                  <ul className="space-y-3 text-sm text-[#3F4450] leading-relaxed">
                    {brief.opportunities.map((item, idx) => (
                      <li key={idx} className="pb-3 border-b border-[#E4E6EB] last:border-b-0">
                        <CitedText
                          text={item}
                          activeCitation={activeCitation}
                          maxSources={brief.sources.length}
                          onCitationClick={handleCitationClick}
                        />
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-3 md:pl-8">
                  <h3 className="text-xs font-semibold text-[#111318]">
                    Risks &amp; Watch Items
                  </h3>
                  <ul className="space-y-3 text-sm text-[#3F4450] leading-relaxed">
                    {brief.risks.map((item, idx) => (
                      <li key={idx} className="pb-3 border-b border-[#E4E6EB] last:border-b-0">
                        <CitedText
                          text={item}
                          activeCitation={activeCitation}
                          maxSources={brief.sources.length}
                          onCitationClick={handleCitationClick}
                        />
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>
          )}

          <section
            aria-label="Follow-up research"
            className="pt-8 border-t border-[#E4E6EB] space-y-5 no-print"
          >
            <div>
              <h2 className="font-display text-xl font-medium text-[#111318]">
                Ask a grounded follow-up
              </h2>
              <p className="text-xs text-[#5B616E] mt-1">
                Query Google Search for deeper pricing, regional, or recent filing details on this topic.
              </p>
            </div>

            {brief.followUps.length > 0 && (
              <div className="space-y-5">
                {brief.followUps.map((fu) => (
                  <div
                    key={fu.id}
                    className="p-4 bg-white border border-[#E4E6EB] rounded-md space-y-2.5"
                  >
                    <p className="text-sm font-semibold text-[#111318]">
                      {fu.question}
                    </p>
                    <p className="text-sm text-[#3F4450] leading-relaxed whitespace-pre-line">
                      <CitedText
                        text={fu.answer}
                        activeCitation={null}
                        maxSources={fu.sources.length}
                        onCitationClick={() => {
                          /* Follow-up links listed below */
                        }}
                      />
                    </p>
                    {fu.sources.length > 0 && (
                      <div className="pt-2 border-t border-[#E4E6EB] flex flex-wrap gap-x-4 gap-y-1">
                        {fu.sources.map((src) => (
                          <a
                            key={src.index}
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-[#1E3A8A] hover:underline"
                          >
                            <span className="font-mono-tabular">[{src.index}]</span>
                            <span>{src.domain}</span>
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleFollowUpSubmit} className="space-y-2">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <label htmlFor="followup-input" className="sr-only">
                  Follow-up research question
                </label>
                <input
                  id="followup-input"
                  type="text"
                  value={followUpInput}
                  onChange={(e) => {
                    setFollowUpInput(e.target.value);
                    if (followUpError) setFollowUpError(null);
                  }}
                  placeholder="e.g. Compare their European enterprise pricing tiers"
                  disabled={followUpLoading}
                  className="flex-1 px-3.5 py-2.5 text-sm bg-white border border-[#E4E6EB] rounded-md text-[#111318] placeholder:text-[#5B616E]/70 focus:outline-none focus:border-[#1E3A8A] focus:ring-2 focus:ring-[#1E3A8A]/20 disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={followUpLoading}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1E3A8A] hover:bg-[#172E6E] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  {followUpLoading ? 'Searching…' : 'Ask'}
                </button>
              </div>
              {followUpError && (
                <p role="alert" className="text-xs font-medium text-[#B91C1C]">
                  {followUpError}
                </p>
              )}
            </form>
          </section>
        </div>

        <div className="lg:col-span-4 min-w-0">
          <SourcesRail
            sources={brief.sources}
            searchQueries={brief.searchQueries}
            activeCitation={activeCitation}
            isExample={brief.isExample}
            onSelectCitation={setActiveCitation}
          />
        </div>
      </div>
    </div>
  );
}
