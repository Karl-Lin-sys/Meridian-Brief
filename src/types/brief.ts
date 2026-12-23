export type BriefMode = 'competitor_matrix' | 'company_dossier' | 'market_landscape';

export type BriefTimeframe = '30d' | '90d' | '12m';

export type FactCategory = 'Financial' | 'Product' | 'Market' | 'Strategic';

export interface CitationSource {
  index: number;
  url: string;
  title: string;
  domain: string;
}

export interface KeyFact {
  id: string;
  category: FactCategory;
  label: string;
  value: string;
  detail: string;
  citationIndices: number[];
}

export interface NewsItem {
  id: string;
  date: string;
  headline: string;
  summary: string;
  tag: string;
  citationIndices: number[];
}

export interface ComparisonTable {
  title: string;
  columns: string[];
  rows: string[][];
}

export interface FollowUpEntry {
  id: string;
  question: string;
  answer: string;
  sources: CitationSource[];
  createdAt: string;
}

export interface ResearchBrief {
  id: string;
  title: string;
  subtitle: string;
  query: string;
  competitors: string[];
  mode: BriefMode;
  timeframe: BriefTimeframe;
  generatedAt: string;
  isExample?: boolean;
  saved?: boolean;
  executiveSummary: string[];
  facts: KeyFact[];
  news: NewsItem[];
  comparisonTable: ComparisonTable | null;
  opportunities: string[];
  risks: string[];
  sources: CitationSource[];
  searchQueries: string[];
  rawMarkdown: string;
  followUps: FollowUpEntry[];
}

export interface BriefStreamEvent {
  type: 'status' | 'query' | 'complete' | 'error';
  stage?: string;
  message?: string;
  query?: string;
  brief?: ResearchBrief;
}

export const BRIEF_MODE_LABELS: Record<BriefMode, string> = {
  competitor_matrix: 'Competitor Matrix',
  company_dossier: 'Company Dossier',
  market_landscape: 'Market Landscape',
};

export const TIMEFRAME_LABELS: Record<BriefTimeframe, string> = {
  '30d': 'Past 30 Days',
  '90d': 'Past 90 Days',
  '12m': 'Past 12 Months',
};
