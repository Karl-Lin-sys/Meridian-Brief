import { useCallback, useEffect, useRef, useState } from 'react';
import { ArchiveView } from './components/ArchiveView';
import { BriefGenerator } from './components/BriefGenerator';
import { BriefSkeleton } from './components/BriefSkeleton';
import { BriefView } from './components/BriefView';
import { Header } from './components/Header';
import { EXAMPLE_BRIEFS } from './data/exampleBriefs';
import type {
  BriefMode,
  BriefTimeframe,
  FollowUpEntry,
  ResearchBrief,
} from './types/brief';
import { parseBriefMarkdown } from './utils/briefParser';

const STORAGE_KEY = 'meridian_briefs_v1';

function loadInitialArchive(): ResearchBrief[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EXAMPLE_BRIEFS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed as ResearchBrief[];
    return EXAMPLE_BRIEFS;
  } catch {
    return EXAMPLE_BRIEFS;
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<'generator' | 'brief' | 'archive'>('generator');
  const [archive, setArchive] = useState<ResearchBrief[]>(loadInitialArchive);
  const [activeBriefId, setActiveBriefId] = useState<string | null>(null);
  const [transientBrief, setTransientBrief] = useState<ResearchBrief | null>(null);

  const [isGenerating, setIsGenerating] = useState(false);
  const [pendingQuery, setPendingQuery] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [searchQueries, setSearchQueries] = useState<string[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(archive));
    } catch {
      // Storage quota or restricted context
    }
  }, [archive]);

  const activeBrief =
    (activeBriefId ? archive.find((b) => b.id === activeBriefId) : null) ?? transientBrief;

  const isBriefSaved = Boolean(
    activeBrief && archive.some((b) => b.id === activeBrief.id)
  );

  const handleNavigate = useCallback(
    (view: 'generator' | 'brief' | 'archive', sectionId?: string) => {
      setErrorMessage(null);
      if (view === 'generator') {
        setActiveView('generator');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (view === 'archive') {
        setActiveView('archive');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (view === 'brief' && activeBrief) {
        setActiveView('brief');
        if (sectionId) {
          requestAnimationFrame(() => {
            document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
          });
        }
      }
    },
    [activeBrief]
  );

  const handleOpenBrief = useCallback((brief: ResearchBrief) => {
    setErrorMessage(null);
    setActiveBriefId(brief.id);
    setTransientBrief(brief);
    setActiveView('brief');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleToggleSave = useCallback((brief: ResearchBrief) => {
    setArchive((prev) => {
      const exists = prev.some((b) => b.id === brief.id);
      if (exists) {
        return prev.filter((b) => b.id !== brief.id);
      }
      return [{ ...brief, saved: true }, ...prev];
    });
    setTransientBrief(brief);
    setActiveBriefId(brief.id);
  }, []);

  const handleDeleteBrief = useCallback((id: string) => {
    setArchive((prev) => prev.filter((b) => b.id !== id));
    if (activeBriefId === id) {
      setActiveBriefId(null);
      setTransientBrief((prev) => (prev?.id === id ? null : prev));
    }
  }, [activeBriefId]);

  const handleAddFollowUp = useCallback(
    (briefId: string, entry: FollowUpEntry) => {
      setArchive((prev) =>
        prev.map((b) =>
          b.id === briefId ? { ...b, followUps: [...b.followUps, entry] } : b
        )
      );
      setTransientBrief((prev) =>
        prev && prev.id === briefId
          ? { ...prev, followUps: [...prev.followUps, entry] }
          : prev
      );
    },
    []
  );

  const handleCancelGeneration = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsGenerating(false);
    setStatusMessage('');
    setSearchQueries([]);
  }, []);

  const handleGenerate = useCallback(
    async (params: {
      query: string;
      competitors: string[];
      mode: BriefMode;
      timeframe: BriefTimeframe;
    }) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setErrorMessage(null);
      setIsGenerating(true);
      setPendingQuery(params.query);
      setStatusMessage('Searching live web sources and recent filings…');
      setSearchQueries([]);
      window.scrollTo({ top: 0, behavior: 'smooth' });

      try {
        const response = await fetch('/api/brief', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'text/event-stream',
          },
          body: JSON.stringify(params),
          signal: controller.signal,
        });

        if (!response.ok) {
          let message = `Request failed (${response.status}).`;
          try {
            const errJson = await response.json();
            if (errJson?.error) message = errJson.error;
          } catch {
            // Keep default status error
          }
          throw new Error(message);
        }

        const contentType = response.headers.get('content-type') ?? '';
        let payload: {
          id: string;
          query: string;
          competitors: string[];
          mode: BriefMode;
          timeframe: BriefTimeframe;
          generatedAt: string;
          markdown: string;
          sources: Array<{ index: number; url: string; title: string; domain: string }>;
          searchQueries: string[];
        } | null = null;

        if (contentType.includes('text/event-stream') && response.body) {
          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let buffer = '';

          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const chunks = buffer.split('\n\n');
            buffer = chunks.pop() ?? '';

            for (const chunk of chunks) {
              const line = chunk
                .split('\n')
                .find((l) => l.startsWith('data:'));
              if (!line) continue;
              const rawJson = line.replace(/^data:\s*/, '');
              if (!rawJson) continue;
              const evt = JSON.parse(rawJson);
              if (evt.type === 'status' && evt.message) {
                setStatusMessage(evt.message);
              } else if (evt.type === 'query' && evt.query) {
                setSearchQueries((prev) =>
                  prev.includes(evt.query) ? prev : [...prev, evt.query]
                );
              } else if (evt.type === 'error') {
                throw new Error(evt.message || 'Unable to generate brief.');
              } else if (evt.type === 'complete' && evt.payload) {
                payload = evt.payload;
              }
            }
          }
        } else {
          payload = await response.json();
        }

        if (!payload || !payload.markdown) {
          throw new Error('No brief content was returned from the search service.');
        }

        const brief = parseBriefMarkdown(payload.markdown, {
          id: payload.id,
          query: payload.query,
          competitors: payload.competitors,
          mode: payload.mode,
          timeframe: payload.timeframe,
          generatedAt: payload.generatedAt,
          sources: payload.sources ?? [],
          searchQueries: payload.searchQueries ?? [],
        });

        setArchive((prev) => [{ ...brief, saved: true }, ...prev]);
        setTransientBrief(brief);
        setActiveBriefId(brief.id);
        setActiveView('brief');
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') {
          return;
        }
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Unable to compile live brief. Please try again.'
        );
        setActiveView('generator');
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
          setIsGenerating(false);
        }
      }
    },
    []
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#111318]">
      <Header
        activeView={isGenerating ? 'brief' : activeView}
        hasActiveBrief={Boolean(activeBrief)}
        archiveCount={archive.length}
        onNavigate={handleNavigate}
      />

      <main className="flex-1">
        {isGenerating ? (
          <BriefSkeleton
            query={pendingQuery}
            statusMessage={statusMessage}
            searchQueries={searchQueries}
            onCancel={handleCancelGeneration}
          />
        ) : activeView === 'brief' && activeBrief ? (
          <BriefView
            brief={activeBrief}
            isSaved={isBriefSaved}
            onToggleSave={handleToggleSave}
            onAddFollowUp={handleAddFollowUp}
          />
        ) : activeView === 'archive' ? (
          <ArchiveView
            briefs={archive}
            onOpenBrief={handleOpenBrief}
            onDeleteBrief={handleDeleteBrief}
            onNewBrief={() => handleNavigate('generator')}
          />
        ) : (
          <BriefGenerator
            exampleBriefs={EXAMPLE_BRIEFS}
            errorMessage={errorMessage}
            onGenerate={handleGenerate}
            onOpenExample={handleOpenBrief}
          />
        )}
      </main>

      <footer className="border-t border-[#E4E6EB] bg-[#FAFAFA] no-print">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#5B616E]">
          <span>Meridian Brief · Market &amp; competitor research</span>
          <span>Live briefs grounded via Google Search</span>
        </div>
      </footer>
    </div>
  );
}
