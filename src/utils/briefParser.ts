import type {
  BriefMode,
  BriefTimeframe,
  CitationSource,
  ComparisonTable,
  FactCategory,
  KeyFact,
  NewsItem,
  ResearchBrief,
} from '../types/brief';

export function sanitizeUrl(raw: string | undefined): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function extractDomain(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    return parsed.hostname.replace(/^www\./i, '');
  } catch {
    return rawUrl;
  }
}

export function extractSourcesFromAnnotations(
  rawCitations: Array<{ url?: string; title?: string }>
): CitationSource[] {
  const seen = new Set<string>();
  const sources: CitationSource[] = [];
  for (const item of rawCitations) {
    const url = sanitizeUrl(item.url);
    if (!url) continue;
    const normalized = url
      .replace(/#.*$/, '')
      .replace(/\/$/, '')
      .replace(/^(https?:\/\/)www\./i, '$1')
      .toLowerCase();
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    const domain = extractDomain(url);
    const title = (item.title ?? '').trim() || domain;
    sources.push({
      index: sources.length + 1,
      url,
      title,
      domain,
    });
  }
  return sources;
}

export function validateResearchQuery(query: string): string | null {
  const trimmed = query.trim();
  if (!trimmed) {
    return 'Enter a company, competitor pair, or market topic to generate a brief.';
  }
  if (trimmed.length < 2) {
    return 'Enter at least 2 characters for the research topic.';
  }
  if (trimmed.length > 300) {
    return 'Keep the research topic under 300 characters.';
  }
  return null;
}

export function parseCompetitorList(input: string): string[] {
  return input
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
    .slice(0, 8);
}

export function extractCitationIndices(text: string): number[] {
  const indices: number[] = [];
  const seen = new Set<number>();
  const regex = /\[(\d+(?:\s*,\s*\d+)*)\]/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const parts = match[1].split(',');
    for (const part of parts) {
      const n = Number.parseInt(part.trim(), 10);
      if (Number.isFinite(n) && n > 0 && !seen.has(n)) {
        seen.add(n);
        indices.push(n);
      }
    }
  }
  return indices;
}

export function stripCitationMarkers(text: string): string {
  return text.replace(/\s*\[\d+(?:\s*,\s*\d+)*\]/g, '').trim();
}

export function stripMarkdownEmphasis(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trim();
}

export type TextToken =
  | { type: 'text'; value: string }
  | { type: 'bold'; value: string }
  | { type: 'citation'; index: number };

export function parseCitationTokens(text: string): TextToken[] {
  const tokens: TextToken[] = [];
  const pattern = /(\[\d+(?:\s*,\s*\d+)*\]|\*\*[^*]+\*\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', value: text.slice(lastIndex, match.index) });
    }
    const raw = match[0];
    if (raw.startsWith('**') && raw.endsWith('**')) {
      tokens.push({ type: 'bold', value: raw.slice(2, -2) });
    } else if (raw.startsWith('[') && raw.endsWith(']')) {
      const inner = raw.slice(1, -1);
      const nums = inner
        .split(',')
        .map((p) => Number.parseInt(p.trim(), 10))
        .filter((n) => Number.isFinite(n) && n > 0);
      for (const n of nums) {
        tokens.push({ type: 'citation', index: n });
      }
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push({ type: 'text', value: text.slice(lastIndex) });
  }
  return tokens;
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  const cells: string[] = [];
  let current = '';
  let escaped = false;
  for (let i = 0; i < trimmed.length; i += 1) {
    const ch = trimmed[i];
    if (escaped) {
      current += ch;
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      escaped = true;
      continue;
    }
    if (ch === '|') {
      cells.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }
  cells.push(current.trim());
  return cells;
}

function isSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  const cells = splitTableRow(trimmed);
  return cells.length >= 2 && cells.every((c) => /^:?-{2,}:?$/.test(c.replace(/\s+/g, '')));
}

export function parseMarkdownTable(lines: string[], defaultTitle = 'Comparison Matrix'): ComparisonTable | null {
  const tableLines = lines.map((l) => l.trim()).filter((l) => l.startsWith('|') || l.includes('|'));
  for (let i = 0; i < tableLines.length - 1; i += 1) {
    if (isSeparatorLine(tableLines[i + 1])) {
      const columns = splitTableRow(tableLines[i]).map((c) => stripMarkdownEmphasis(stripCitationMarkers(c)));
      if (columns.length < 2) continue;
      const rows: string[][] = [];
      for (let j = i + 2; j < tableLines.length; j += 1) {
        if (!tableLines[j].includes('|')) break;
        const rawRow = splitTableRow(tableLines[j]);
        if (rawRow.every((c) => c === '')) continue;
        const normalized = columns.map((_, idx) => stripMarkdownEmphasis(rawRow[idx] ?? '—'));
        rows.push(normalized);
      }
      if (rows.length > 0) {
        return { title: defaultTitle, columns, rows };
      }
    }
  }
  return null;
}

export function parseNumericValue(raw: string): number | null {
  const cleaned = stripCitationMarkers(raw).replace(/,/g, '').trim();
  if (!cleaned || /^(n\/?a|—|-|tbd|private|undisclosed|unknown)$/i.test(cleaned)) {
    return null;
  }
  // Ignore standalone 4-digit years only? No, keep parseNumericValue faithful;
  // extractChartableColumn skips year columns explicitly.
  const match = cleaned.match(/(-?\d+(?:\.\d+)?)\s*(T|B|M|K|trillion|billion|million|thousand|%)?/i);
  if (!match) return null;
  const value = Number.parseFloat(match[1]);
  if (!Number.isFinite(value)) return null;
  const unit = (match[2] ?? '').toLowerCase();
  if (unit === 't' || unit === 'trillion') return value * 1e12;
  if (unit === 'b' || unit === 'billion') return value * 1e9;
  if (unit === 'm' || unit === 'million') return value * 1e6;
  if (unit === 'k' || unit === 'thousand') return value * 1e3;
  return value;
}

export function isColumnNumeric(rows: string[][], colIndex: number): boolean {
  if (rows.length === 0) return false;
  let numericCount = 0;
  let nonEmptyCount = 0;
  for (const row of rows) {
    const cell = row[colIndex] ?? '';
    if (!cell.trim() || /^(n\/?a|—|-|undisclosed)$/i.test(cell.trim())) continue;
    nonEmptyCount += 1;
    if (parseNumericValue(cell) !== null) {
      numericCount += 1;
    }
  }
  return nonEmptyCount > 0 && numericCount / nonEmptyCount >= 0.6;
}

export function sortTableRows(
  rows: string[][],
  colIndex: number,
  direction: 'asc' | 'desc'
): string[][] {
  const numeric = isColumnNumeric(rows, colIndex);
  const multiplier = direction === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const rawA = a[colIndex] ?? '';
    const rawB = b[colIndex] ?? '';
    if (numeric) {
      const numA = parseNumericValue(rawA);
      const numB = parseNumericValue(rawB);
      if (numA === null && numB === null) return 0;
      if (numA === null) return 1;
      if (numB === null) return -1;
      return (numA - numB) * multiplier;
    }
    const strA = stripCitationMarkers(rawA).toLowerCase();
    const strB = stripCitationMarkers(rawB).toLowerCase();
    if (!strA && !strB) return 0;
    if (!strA) return 1;
    if (!strB) return -1;
    return strA.localeCompare(strB) * multiplier;
  });
}

export function extractChartableColumn(
  table: ComparisonTable | null
): {
  columnLabel: string;
  colIndex: number;
  items: Array<{ name: string; value: number; raw: string }>;
} | null {
  if (!table || table.rows.length < 2 || table.columns.length < 2) return null;
  for (let colIdx = 1; colIdx < table.columns.length; colIdx += 1) {
    const header = table.columns[colIdx];
    if (/founded|year|hq|headquarters|pricing model|website|tier|focus/i.test(header)) {
      continue;
    }
    if (!isColumnNumeric(table.rows, colIdx)) continue;
    const items: Array<{ name: string; value: number; raw: string }> = [];
    for (const row of table.rows) {
      const rawCell = stripCitationMarkers(row[colIdx] ?? '');
      const val = parseNumericValue(rawCell);
      if (val !== null && val > 0) {
        items.push({
          name: stripCitationMarkers(row[0] ?? '').trim(),
          value: val,
          raw: rawCell.trim(),
        });
      }
    }
    if (items.length >= 2) {
      // Avoid plotting pure calendar years
      const allYears = items.every((it) => it.value >= 1800 && it.value <= 2035 && !/[%$BMK]/i.test(it.raw));
      if (allYears) continue;
      return { columnLabel: header, colIndex: colIdx, items };
    }
  }
  return null;
}

function normalizeFactCategory(raw: string): FactCategory {
  const lower = raw.toLowerCase();
  if (/financ|rev|val|fund|margin|arr|price|cap|earning|profit/.test(lower)) return 'Financial';
  if (/prod|tech|launch|model|api|feat|platform|chip|infra/.test(lower)) return 'Product';
  if (/market|share|user|cust|growth|tam|adopt|region/.test(lower)) return 'Market';
  return 'Strategic';
}

function splitSections(markdown: string): Array<{ heading: string; content: string }> {
  const lines = markdown.split(/\r?\n/);
  const sections: Array<{ heading: string; content: string }> = [];
  let currentHeading = '';
  let buffer: string[] = [];

  for (const line of lines) {
    const headingMatch = line.match(/^#{1,3}\s+(.+)$/);
    if (headingMatch) {
      if (currentHeading || buffer.some((b) => b.trim().length > 0)) {
        sections.push({ heading: currentHeading, content: buffer.join('\n').trim() });
      }
      currentHeading = headingMatch[1].trim();
      buffer = [];
    } else {
      buffer.push(line);
    }
  }
  if (currentHeading || buffer.some((b) => b.trim().length > 0)) {
    sections.push({ heading: currentHeading, content: buffer.join('\n').trim() });
  }
  return sections;
}

function parseBulletLines(content: string): string[] {
  return content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => /^([-*•]|\d+\.)\s+/.test(line))
    .map((line) => line.replace(/^([-*•]|\d+\.)\s+/, '').trim())
    .filter(Boolean);
}

function parseFactsFromSection(content: string): KeyFact[] {
  const bullets = parseBulletLines(content);
  return bullets.map((bullet, idx) => {
    const citationIndices = extractCitationIndices(bullet);
    // Support pipe-separated structured format: Category | Label | Value | Detail
    if (bullet.includes('|')) {
      const parts = bullet.split('|').map((p) => stripMarkdownEmphasis(p.trim()));
      if (parts.length >= 3) {
        const category = normalizeFactCategory(parts[0]);
        const label = stripCitationMarkers(parts[1]);
        const value = stripCitationMarkers(parts[2]);
        const detail = parts.slice(3).join(' · ').trim();
        return {
          id: `fact-${idx + 1}`,
          category,
          label,
          value,
          detail,
          citationIndices,
        };
      }
    }
    // Fallback: "**Label**: Value — Detail"
    const colonMatch = bullet.match(/^\*\*([^*]+)\*\*[:\s]+(.+)$/);
    if (colonMatch) {
      const label = colonMatch[1].trim();
      const rest = colonMatch[2].trim();
      const dashParts = rest.split(/\s+[—–-]\s+/);
      const value = stripMarkdownEmphasis(stripCitationMarkers(dashParts[0] ?? rest));
      const detail = dashParts.slice(1).join(' — ').trim();
      return {
        id: `fact-${idx + 1}`,
        category: normalizeFactCategory(`${label} ${rest}`),
        label,
        value: value.length <= 42 ? value : '',
        detail: value.length <= 42 ? detail : rest,
        citationIndices,
      };
    }
    return {
      id: `fact-${idx + 1}`,
      category: normalizeFactCategory(bullet),
      label: `Finding ${idx + 1}`,
      value: '',
      detail: bullet,
      citationIndices,
    };
  });
}

function parseNewsFromSection(content: string): NewsItem[] {
  const bullets = parseBulletLines(content);
  return bullets.map((bullet, idx) => {
    const citationIndices = extractCitationIndices(bullet);
    // Structured pipe format: Date | Tag | Headline | Summary
    if (bullet.includes('|')) {
      const parts = bullet.split('|').map((p) => stripMarkdownEmphasis(p.trim()));
      if (parts.length >= 3) {
        return {
          id: `news-${idx + 1}`,
          date: stripCitationMarkers(parts[0]) || 'Recent',
          tag: stripCitationMarkers(parts[1]) || 'Update',
          headline: stripCitationMarkers(parts[2]),
          summary: parts.slice(3).join(' · ').trim(),
          citationIndices,
        };
      }
    }
    // Fallback "**Date — Headline**: Summary"
    const headMatch = bullet.match(/^\*\*([^*]+)\*\*[:\s—–-]+(.+)$/);
    if (headMatch) {
      const headRaw = stripCitationMarkers(headMatch[1]);
      const dateMatch = headRaw.match(/^([A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}|\d{4}-\d{2}-\d{2}|Q[1-4]\s+\d{4})[\s—–:-]+(.+)$/);
      return {
        id: `news-${idx + 1}`,
        date: dateMatch ? dateMatch[1] : 'Recent',
        tag: 'News',
        headline: dateMatch ? dateMatch[2].trim() : headRaw,
        summary: headMatch[2].trim(),
        citationIndices,
      };
    }
    return {
      id: `news-${idx + 1}`,
      date: 'Recent',
      tag: 'Update',
      headline: stripCitationMarkers(bullet).slice(0, 90),
      summary: bullet,
      citationIndices,
    };
  });
}

export interface ParseBriefMeta {
  id: string;
  query: string;
  competitors: string[];
  mode: BriefMode;
  timeframe: BriefTimeframe;
  generatedAt: string;
  sources: CitationSource[];
  searchQueries: string[];
}

export function parseBriefMarkdown(markdown: string, meta: ParseBriefMeta): ResearchBrief {
  const sections = splitSections(markdown);
  let title = meta.query.trim();
  let subtitle = '';
  const executiveSummary: string[] = [];
  let facts: KeyFact[] = [];
  let news: NewsItem[] = [];
  let comparisonTable: ComparisonTable | null = null;
  let opportunities: string[] = [];
  let risks: string[] = [];

  for (const sec of sections) {
    const h = sec.heading.toLowerCase();
    if (!h && sec.content && executiveSummary.length === 0) {
      // Intro block before first heading
      const paragraphs = sec.content.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
      if (paragraphs.length > 0 && !subtitle) {
        subtitle = stripMarkdownEmphasis(stripCitationMarkers(paragraphs[0]));
      }
      continue;
    }
    if (/^title:/.test(h)) {
      title = stripMarkdownEmphasis(sec.heading.replace(/^title:\s*/i, ''));
      continue;
    }
    if (sections.indexOf(sec) === 0 && !/(summary|fact|news|compar|table|matrix|opportun|risk|takeaway)/.test(h)) {
      title = stripMarkdownEmphasis(sec.heading);
      if (sec.content) {
        const lines = sec.content.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
        subtitle = stripMarkdownEmphasis(stripCitationMarkers(lines[0] ?? ''));
        if (lines.length > 1) {
          executiveSummary.push(...lines.slice(1));
        }
      }
      continue;
    }
    if (/executive summary|overview|summary/.test(h)) {
      const paras = sec.content
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter((p) => p.length > 0 && !p.startsWith('|'));
      executiveSummary.push(...paras);
    } else if (/key.*fact|cited.*fact|highlights|verified metrics|metrics/.test(h)) {
      facts = facts.concat(parseFactsFromSection(sec.content));
    } else if (/recent.*news|news|developments|timeline|signals/.test(h)) {
      news = news.concat(parseNewsFromSection(sec.content));
    } else if (/compar|matrix|table|benchmark|competitor/.test(h)) {
      const parsed = parseMarkdownTable(
        sec.content.split(/\r?\n/),
        stripMarkdownEmphasis(sec.heading)
      );
      if (parsed) {
        comparisonTable = parsed;
      }
    } else if (/opportunit|strength|tailwind|upside/.test(h)) {
      opportunities = opportunities.concat(parseBulletLines(sec.content));
    } else if (/risk|watch|headwind|challenge|threat|caveat/.test(h)) {
      risks = risks.concat(parseBulletLines(sec.content));
    }
  }

  // Fallback: scan full markdown for any GFM table if none found under a comparison heading
  if (!comparisonTable) {
    comparisonTable = parseMarkdownTable(markdown.split(/\r?\n/), 'Comparison Matrix');
  }

  // Fallback: if executiveSummary still empty, take first substantial paragraphs
  if (executiveSummary.length === 0) {
    const cleanParas = markdown
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter((p) => p.length > 40 && !p.startsWith('#') && !p.startsWith('|') && !/^[-*•]\s/.test(p));
    if (cleanParas.length > 0) {
      executiveSummary.push(...cleanParas.slice(0, 2));
    }
  }

  if (!subtitle) {
    subtitle = `Grounded research brief compiled from ${meta.sources.length} web source${
      meta.sources.length === 1 ? '' : 's'
    }.`;
  }

  return {
    id: meta.id,
    title,
    subtitle,
    query: meta.query,
    competitors: meta.competitors,
    mode: meta.mode,
    timeframe: meta.timeframe,
    generatedAt: meta.generatedAt,
    executiveSummary,
    facts,
    news,
    comparisonTable,
    opportunities,
    risks,
    sources: meta.sources,
    searchQueries: meta.searchQueries,
    rawMarkdown: markdown,
    followUps: [],
  };
}

function escapeCsvCell(value: string): string {
  const clean = stripCitationMarkers(value).replace(/\r?\n/g, ' ');
  if (clean.includes('"') || clean.includes(',') || clean.includes('\n')) {
    return `"${clean.replace(/"/g, '""')}"`;
  }
  return clean;
}

export function tableToCsv(table: ComparisonTable): string {
  const header = table.columns.map(escapeCsvCell).join(',');
  const body = table.rows.map((row) => row.map(escapeCsvCell).join(',')).join('\n');
  return `${header}\n${body}`;
}

export function briefToMarkdown(brief: ResearchBrief): string {
  const lines: string[] = [];
  lines.push(`# ${brief.title}`);
  if (brief.subtitle) lines.push(`\n_${brief.subtitle}_`);
  lines.push(`\n**Query:** ${brief.query}  `);
  lines.push(`**Generated:** ${new Date(brief.generatedAt).toLocaleString()}  `);
  lines.push(`**Sources:** ${brief.sources.length}`);

  if (brief.executiveSummary.length > 0) {
    lines.push('\n## Executive Summary\n');
    for (const para of brief.executiveSummary) {
      lines.push(para);
      lines.push('');
    }
  }

  if (brief.facts.length > 0) {
    lines.push('\n## Key Cited Facts\n');
    for (const fact of brief.facts) {
      const valuePart = fact.value ? `**${fact.value}**` : '';
      const sep = valuePart && fact.detail ? ' — ' : '';
      const cites = fact.citationIndices.length > 0 ? ` ${fact.citationIndices.map((i) => `[${i}]`).join('')}` : '';
      lines.push(`- **${fact.label}** (${fact.category}): ${valuePart}${sep}${stripCitationMarkers(fact.detail)}${cites}`);
    }
  }

  if (brief.news.length > 0) {
    lines.push('\n## Recent News & Signals\n');
    for (const item of brief.news) {
      const cites = item.citationIndices.length > 0 ? ` ${item.citationIndices.map((i) => `[${i}]`).join('')}` : '';
      lines.push(`- **${item.date} · ${item.headline}** (${item.tag}): ${stripCitationMarkers(item.summary)}${cites}`);
    }
  }

  if (brief.comparisonTable) {
    lines.push(`\n## ${brief.comparisonTable.title}\n`);
    lines.push(`| ${brief.comparisonTable.columns.join(' | ')} |`);
    lines.push(`| ${brief.comparisonTable.columns.map(() => '---').join(' | ')} |`);
    for (const row of brief.comparisonTable.rows) {
      lines.push(`| ${row.join(' | ')} |`);
    }
  }

  if (brief.opportunities.length > 0) {
    lines.push('\n## Strategic Opportunities\n');
    for (const op of brief.opportunities) {
      lines.push(`- ${op}`);
    }
  }

  if (brief.risks.length > 0) {
    lines.push('\n## Risks & Watch Items\n');
    for (const risk of brief.risks) {
      lines.push(`- ${risk}`);
    }
  }

  if (brief.followUps.length > 0) {
    lines.push('\n## Follow-Up Research\n');
    for (const fu of brief.followUps) {
      lines.push(`### ${fu.question}\n`);
      lines.push(fu.answer);
      lines.push('');
    }
  }

  if (brief.sources.length > 0) {
    lines.push('\n## Sources\n');
    for (const src of brief.sources) {
      lines.push(`${src.index}. [${src.title}](${src.url}) (${src.domain})`);
    }
  }

  return lines.join('\n').trim() + '\n';
}

export function formatShortDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatCompactNumber(value: number): string {
  if (value >= 1e12) return `${(value / 1e12).toFixed(1)}T`;
  if (value >= 1e9) return `${(value / 1e9).toFixed(1)}B`;
  if (value >= 1e6) return `${(value / 1e6).toFixed(1)}M`;
  if (value >= 1e3) return `${(value / 1e3).toFixed(1)}K`;
  return value % 1 === 0 ? value.toString() : value.toFixed(1);
}
