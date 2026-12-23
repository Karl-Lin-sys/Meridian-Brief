import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number.parseInt(process.env.PORT ?? '3000', 10);
const MODEL = 'gemini-helium';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

interface CitationRecord {
  index: number;
  url: string;
  title: string;
  domain: string;
}

interface RawAnnotation {
  type?: string;
  url?: string;
  title?: string;
  start_index?: number;
  end_index?: number;
}

function sanitizeHttpUrl(raw: string | undefined): string {
  if (!raw) return '';
  try {
    const u = new URL(raw.trim());
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
    return '';
  } catch {
    return '';
  }
}

function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return url;
  }
}

function normalizeUrlKey(url: string): string {
  return url
    .replace(/#.*$/, '')
    .replace(/\/$/, '')
    .replace(/^(https?:\/\/)www\./i, '$1')
    .toLowerCase();
}

function extractTextAndCitations(steps: unknown[]): {
  markdown: string;
  sources: CitationRecord[];
  searchQueries: string[];
} {
  const sourceByKey = new Map<string, CitationRecord>();
  const sources: CitationRecord[] = [];
  const searchQueries: string[] = [];
  const querySet = new Set<string>();
  const textChunks: string[] = [];

  const registerSource = (rawUrl: string | undefined, rawTitle: string | undefined): number | null => {
    const url = sanitizeHttpUrl(rawUrl);
    if (!url) return null;
    const key = normalizeUrlKey(url);
    const existing = sourceByKey.get(key);
    if (existing) return existing.index;
    const domain = extractDomain(url);
    const record: CitationRecord = {
      index: sources.length + 1,
      url,
      title: (rawTitle ?? '').trim() || domain,
      domain,
    };
    sourceByKey.set(key, record);
    sources.push(record);
    return record.index;
  };

  for (const rawStep of steps) {
    if (!rawStep || typeof rawStep !== 'object') continue;
    const step = rawStep as Record<string, unknown>;

    if (step.type === 'google_search_call') {
      const args = step.arguments as Record<string, unknown> | undefined;
      if (args && Array.isArray(args.queries)) {
        for (const q of args.queries) {
          if (typeof q === 'string' && q.trim() && !querySet.has(q.trim())) {
            querySet.add(q.trim());
            searchQueries.push(q.trim());
          }
        }
      } else if (typeof args?.query === 'string' && args.query.trim()) {
        const q = args.query.trim();
        if (!querySet.has(q)) {
          querySet.add(q);
          searchQueries.push(q);
        }
      }
    }

    if (step.type === 'model_output' && Array.isArray(step.content)) {
      for (const rawBlock of step.content) {
        if (!rawBlock || typeof rawBlock !== 'object') continue;
        const block = rawBlock as Record<string, unknown>;
        if (block.type !== 'text' || typeof block.text !== 'string') continue;

        const blockText = block.text;
        const annotations = Array.isArray(block.annotations)
          ? (block.annotations as RawAnnotation[])
          : [];

        // Collect insertion markers by end_index so inline superscripts point directly to verified sources
        const inserts = new Map<number, number[]>();
        for (const ann of annotations) {
          if (ann.type !== 'url_citation' || !ann.url) continue;
          const idx = registerSource(ann.url, ann.title);
          if (idx === null) continue;
          if (typeof ann.end_index === 'number' && ann.end_index >= 0 && ann.end_index <= blockText.length) {
            const list = inserts.get(ann.end_index) ?? [];
            if (!list.includes(idx)) list.push(idx);
            inserts.set(ann.end_index, list);
          }
        }

        if (inserts.size === 0) {
          textChunks.push(blockText);
          continue;
        }

        // Apply insertions from end to start so character offsets stay valid
        let annotated = blockText;
        const sortedPositions = Array.from(inserts.keys()).sort((a, b) => b - a);
        for (const pos of sortedPositions) {
          const indices = inserts.get(pos) ?? [];
          if (indices.length === 0) continue;
          const marker = ` [${indices.join(', ')}]`;
          const prefix = annotated.slice(0, pos);
          const suffix = annotated.slice(pos);
          // Avoid doubling if a marker already sits immediately before pos
          if (/\[\d+(?:\s*,\s*\d+)*\]\s*$/.test(prefix)) continue;
          annotated = `${prefix}${marker}${suffix}`;
        }
        textChunks.push(annotated);
      }
    }
  }

  return {
    markdown: textChunks.join('\n\n').trim(),
    sources,
    searchQueries,
  };
}

function buildApiErrorResponse(err: unknown): { status: number; message: string } {
  const errObj = err as { status?: number; code?: number; message?: string } | null;
  const rawMessage = errObj?.message ?? String(err ?? 'Unknown error');
  const status = typeof errObj?.status === 'number' ? errObj.status : 500;

  if (/API_KEY_INVALID|PERMISSION_DENIED|401|403/i.test(rawMessage) || status === 401 || status === 403) {
    return {
      status: 403,
      message: 'API access was denied. Verify that GEMINI_API_KEY is configured in Settings > Secrets.',
    };
  }
  if (/RESOURCE_EXHAUSTED|quota|429/i.test(rawMessage) || status === 429) {
    return {
      status: 429,
      message: 'Search rate limit or quota reached. Please wait a moment and try again.',
    };
  }
  if (/NOT_FOUND|404/i.test(rawMessage) || status === 404) {
    return {
      status: 404,
      message: `The requested Gemini model (${MODEL}) was not found.`,
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 502,
    message: `Unable to compile live brief: ${rawMessage.slice(0, 240)}`,
  };
}

function getTimeframePhrase(timeframe: string): string {
  if (timeframe === '30d') return 'the past 30 days';
  if (timeframe === '12m') return 'the past 12 months';
  return 'the past 90 days';
}

function getModeDirective(mode: string): string {
  if (mode === 'company_dossier') {
    return 'Focus deeply on the primary company while benchmarking it against 3-4 closest competitors in the comparison table.';
  }
  if (mode === 'market_landscape') {
    return 'Survey the overall market landscape, key drivers, growth figures, and compare 4-5 leading players in the comparison table.';
  }
  return 'Compare the named companies head-to-head across objective financial, product, and market positioning dimensions.';
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, model: MODEL });
  });

  app.post('/api/brief', async (req, res) => {
    const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    const mode =
      req.body?.mode === 'company_dossier' ||
      req.body?.mode === 'market_landscape' ||
      req.body?.mode === 'competitor_matrix'
        ? req.body.mode
        : 'competitor_matrix';
    const timeframe =
      req.body?.timeframe === '30d' || req.body?.timeframe === '90d' || req.body?.timeframe === '12m'
        ? req.body.timeframe
        : '90d';
    const competitors: string[] = Array.isArray(req.body?.competitors)
      ? req.body.competitors
          .filter((c: unknown): c is string => typeof c === 'string')
          .map((c: string) => c.trim())
          .filter(Boolean)
          .slice(0, 8)
      : [];

    if (!query || query.length < 2 || query.length > 300) {
      res.status(400).json({ error: 'Provide a research topic between 2 and 300 characters.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to run live Google Search briefs.',
      });
      return;
    }

    const wantStream = req.headers.accept?.includes('text/event-stream');
    if (wantStream) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();
      res.write(`data: ${JSON.stringify({ type: 'status', stage: 'searching', message: 'Searching live web sources and recent filings…' })}\n\n`);
    }

    const today = new Date().toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });

    const competitorClause =
      competitors.length > 0
        ? `Explicitly include these competitors in the comparison table: ${competitors.join(', ')}.`
        : 'Select the 3 to 5 most relevant real-world competitors for the comparison table.';

    const systemInstruction = [
      `You are a senior market intelligence analyst producing a crisp, factual, cited research brief as of ${today}.`,
      'Use Google Search grounding thoroughly to verify recent news, financial figures, product launches, and competitor data.',
      'Never invent numbers, URLs, or facts. If a metric is private or unavailable, write "Private" or "Undisclosed".',
      'Do NOT include manual footnote URL lists at the end or fake bracket numbers like [1] — citations are automatically extracted from search grounding metadata.',
      'Follow this exact Markdown structure cleanly:',
      '# <Concise Editorial Title>',
      '<One crisp sentence subtitle summarizing the scope>',
      '## Executive Summary',
      '<2 concise analytical paragraphs with concrete facts>',
      '## Key Cited Facts',
      '- Financial | <Metric Label> | <Short Value e.g. $22.4B or 18.2%> | <One-sentence verified context>',
      '(Include 5 to 6 bullets covering Financial, Market, Product, and Strategic categories using exact pipe format.)',
      '## Recent News',
      '- <Mon YYYY or Mon DD, YYYY> | <Earnings/Product/Strategy/Regulatory/Market> | <Headline> | <One-sentence factual takeaway>',
      '(Include 4 to 5 real recent developments within the requested timeframe.)',
      '## Competitor Comparison',
      '| Company | <Numeric Metric 1> | <Numeric Metric 2 or Pricing> | Primary Strength | HQ |',
      '| --- | --- | --- | --- | --- |',
      '(Provide 3 to 5 accurate competitor rows with clean comparable columns. Keep metric cells concise so the table is scannable.)',
      '## Strategic Opportunities',
      '- <3 concrete, evidence-backed opportunities>',
      '## Risks & Watch Items',
      '- <3 concrete competitive, regulatory, or execution risks>',
    ].join('\n');

    const prompt = [
      `Research topic: ${query}`,
      `Brief format: ${getModeDirective(mode)}`,
      `News & momentum window: ${getTimeframePhrase(timeframe)} (relative to ${today}).`,
      competitorClause,
      'Ensure all financial numbers, dates, and recent developments are verified via Google Search.',
    ].join('\n');

    try {
      const interaction = await ai.interactions.create({
        model: MODEL,
        input: prompt,
        system_instruction: systemInstruction,
        tools: [{ type: 'google_search' }],
        store: false,
      });

      const steps = Array.isArray(interaction.steps) ? interaction.steps : [];
      const extracted = extractTextAndCitations(steps);
      const markdown = extracted.markdown || interaction.output_text?.trim() || '';

      if (!markdown) {
        throw new Error('The search-grounded model returned an empty brief.');
      }

      const payload = {
        id: `live-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        query,
        competitors,
        mode,
        timeframe,
        generatedAt: new Date().toISOString(),
        markdown,
        sources: extracted.sources,
        searchQueries: extracted.searchQueries,
      };

      if (wantStream) {
        for (const q of extracted.searchQueries.slice(0, 6)) {
          res.write(`data: ${JSON.stringify({ type: 'query', query: q })}\n\n`);
        }
        res.write(`data: ${JSON.stringify({ type: 'complete', payload })}\n\n`);
        res.end();
      } else {
        res.json(payload);
      }
    } catch (err) {
      const formatted = buildApiErrorResponse(err);
      if (wantStream) {
        res.write(`data: ${JSON.stringify({ type: 'error', message: formatted.message, status: formatted.status })}\n\n`);
        res.end();
      } else {
        res.status(formatted.status).json({ error: formatted.message });
      }
    }
  });

  app.post('/api/followup', async (req, res) => {
    const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim() : '';
    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    const summaryContext = typeof req.body?.context === 'string' ? req.body.context.slice(0, 2000) : '';

    if (!question || question.length < 3 || question.length > 400) {
      res.status(400).json({ error: 'Enter a follow-up question between 3 and 400 characters.' });
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to run live follow-up queries.',
      });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: MODEL,
        system_instruction:
          'You are a concise market research analyst. Answer the follow-up question directly in 2 to 4 crisp sentences or short bullets using Google Search grounding. Never invent figures or URLs.',
        input: [
          topic ? `Original research brief: ${topic}` : '',
          summaryContext ? `Existing summary context:\n${summaryContext}` : '',
          `Follow-up question: ${question}`,
        ]
          .filter(Boolean)
          .join('\n\n'),
        tools: [{ type: 'google_search' }],
        store: false,
      });

      const steps = Array.isArray(interaction.steps) ? interaction.steps : [];
      const extracted = extractTextAndCitations(steps);
      const answer = extracted.markdown || interaction.output_text?.trim() || '';

      if (!answer) {
        throw new Error('The model returned an empty answer.');
      }

      res.json({
        id: `fu-${Date.now()}`,
        question,
        answer,
        sources: extracted.sources,
        createdAt: new Date().toISOString(),
      });
    } catch (err) {
      const formatted = buildApiErrorResponse(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  const isProduction = process.env.NODE_ENV === 'production';
  if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Meridian Brief server running on http://localhost:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
