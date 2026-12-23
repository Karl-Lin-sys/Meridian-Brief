import test from 'node:test';
import assert from 'node:assert/strict';
import {
  briefToMarkdown,
  extractChartableColumn,
  extractCitationIndices,
  extractSourcesFromAnnotations,
  parseBriefMarkdown,
  parseCitationTokens,
  parseCompetitorList,
  parseNumericValue,
  sanitizeUrl,
  sortTableRows,
  tableToCsv,
  validateResearchQuery,
} from './briefParser';

test('validateResearchQuery rejects empty, too short, and overly long queries', () => {
  assert.ok(validateResearchQuery(''));
  assert.ok(validateResearchQuery('   '));
  assert.ok(validateResearchQuery('a'));
  assert.ok(validateResearchQuery('x'.repeat(301)));
  assert.equal(validateResearchQuery('Stripe vs Adyen'), null);
});

test('parseCompetitorList trims, removes empties, and caps at 8', () => {
  assert.deepEqual(parseCompetitorList('Stripe, Adyen, , PayPal'), ['Stripe', 'Adyen', 'PayPal']);
  assert.equal(parseCompetitorList('a,b,c,d,e,f,g,h,i,j').length, 8);
});

test('sanitizeUrl allows only http and https protocols', () => {
  assert.equal(sanitizeUrl('https://example.com/report'), 'https://example.com/report');
  assert.equal(sanitizeUrl('http://example.com'), 'http://example.com/');
  assert.equal(sanitizeUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeUrl('not a url'), '');
});

test('extractSourcesFromAnnotations deduplicates URLs and numbers sequentially', () => {
  const sources = extractSourcesFromAnnotations([
    { url: 'https://www.reuters.com/tech/1', title: 'Reuters Report' },
    { url: 'https://reuters.com/tech/1#section', title: 'Duplicate Reuters' },
    { url: 'https://www.ft.com/content/2', title: '' },
    { url: 'javascript:void(0)', title: 'Bad Link' },
  ]);
  assert.equal(sources.length, 2);
  assert.deepEqual(sources[0], {
    index: 1,
    url: 'https://www.reuters.com/tech/1',
    title: 'Reuters Report',
    domain: 'reuters.com',
  });
  assert.equal(sources[1].index, 2);
  assert.equal(sources[1].title, 'ft.com');
  assert.equal(sources[1].domain, 'ft.com');
});

test('extractCitationIndices and parseCitationTokens handle grouped and adjacent citations', () => {
  assert.deepEqual(extractCitationIndices('Revenue rose 18% [1, 3] and margins expanded [2][1].'), [1, 3, 2]);
  const tokens = parseCitationTokens('**Stripe** grew 24% [1, 2].');
  assert.deepEqual(tokens, [
    { type: 'bold', value: 'Stripe' },
    { type: 'text', value: ' grew 24% ' },
    { type: 'citation', index: 1 },
    { type: 'citation', index: 2 },
    { type: 'text', value: '.' },
  ]);
});

test('parseNumericValue handles financial suffixes, percentages, and N/A values', () => {
  assert.equal(parseNumericValue('$1.4T'), 1.4e12);
  assert.equal(parseNumericValue('$28.5B [1]'), 28.5e9);
  assert.equal(parseNumericValue('€420M'), 420e6);
  assert.equal(parseNumericValue('42.5%'), 42.5);
  assert.equal(parseNumericValue('N/A'), null);
  assert.equal(parseNumericValue('Private'), null);
});

test('sortTableRows sorts numeric columns accurately and keeps N/A at the end', () => {
  const rows = [
    ['Beta', '$12B'],
    ['Alpha', 'Private'],
    ['Gamma', '$1.2T'],
    ['Delta', '$900M'],
  ];
  const desc = sortTableRows(rows, 1, 'desc');
  assert.deepEqual(
    desc.map((r) => r[0]),
    ['Gamma', 'Beta', 'Delta', 'Alpha']
  );
  const asc = sortTableRows(rows, 1, 'asc');
  assert.deepEqual(
    asc.map((r) => r[0]),
    ['Delta', 'Beta', 'Gamma', 'Alpha']
  );
});

test('parseBriefMarkdown parses sections, facts, news, table, opportunities, and risks', () => {
  const md = `# Cloud Payments Landscape

Enterprise payment orchestration is consolidating around global API platforms.

## Executive Summary
Global payment processors are competing on authorization rates and embedded finance [1].

Margin pressure in commoditized card acquiring has pushed leaders into treasury software [2].

## Key Cited Facts
- Financial | Annual Volume | $1.4T | Total payment volume processed across enterprise merchants [1]
- Market | Enterprise Take Rate | 2.4% | Blended net revenue yield on card transactions [2]

## Recent News
- Nov 12, 2026 | Earnings | Stripe expands embedded treasury across EU | New multi-currency sweep accounts launched for SaaS platforms [1].
- Oct 04, 2026 | Product | Adyen adds local debit rails | Direct routing lowered processing costs for mid-market retailers [2].

## Competitor Comparison
| Company | Annual Volume | Primary Segment | Founded |
| --- | --- | --- | --- |
| Stripe | $1.4T [1] | Developer & SaaS | 2010 |
| Adyen | $1.1T [2] | Global Enterprise | 2006 |

## Strategic Opportunities
- Cross-border payout automation in emerging markets [1].

## Risks & Watch Items
- Interchange fee regulation in Europe and North America [2].`;

  const brief = parseBriefMarkdown(md, {
    id: 'brief-1',
    query: 'Stripe vs Adyen',
    competitors: ['Stripe', 'Adyen'],
    mode: 'competitor_matrix',
    timeframe: '90d',
    generatedAt: '2026-12-23T08:00:00Z',
    sources: [
      { index: 1, url: 'https://example.com/1', title: 'Source One', domain: 'example.com' },
      { index: 2, url: 'https://example.org/2', title: 'Source Two', domain: 'example.org' },
    ],
    searchQueries: ['Stripe annual volume 2026'],
  });

  assert.equal(brief.title, 'Cloud Payments Landscape');
  assert.equal(brief.executiveSummary.length, 2);
  assert.equal(brief.facts.length, 2);
  assert.equal(brief.facts[0].category, 'Financial');
  assert.equal(brief.facts[0].value, '$1.4T');
  assert.deepEqual(brief.facts[0].citationIndices, [1]);
  assert.equal(brief.news.length, 2);
  assert.equal(brief.news[0].date, 'Nov 12, 2026');
  assert.equal(brief.comparisonTable?.rows.length, 2);
  assert.equal(brief.opportunities.length, 1);
  assert.equal(brief.risks.length, 1);

  const chart = extractChartableColumn(brief.comparisonTable);
  assert.ok(chart);
  assert.equal(chart.columnLabel, 'Annual Volume');
  assert.equal(chart.items.length, 2);

  const csv = tableToCsv(brief.comparisonTable!);
  assert.match(csv, /Company,Annual Volume,Primary Segment,Founded/);
  assert.match(csv, /Stripe,\$1\.4T,Developer & SaaS,2010/);

  const exported = briefToMarkdown(brief);
  assert.match(exported, /# Cloud Payments Landscape/);
  assert.match(exported, /\[Source One\]\(https:\/\/example\.com\/1\)/);
});

test('tableToCsv escapes commas and double quotes per RFC 4180', () => {
  const csv = tableToCsv({
    title: 'Pricing',
    columns: ['Vendor', 'Pricing Note'],
    rows: [['Acme "Pro"', 'Base $49, plus $0.05/call [1]']],
  });
  assert.equal(
    csv,
    'Vendor,Pricing Note\n"Acme ""Pro""","Base $49, plus $0.05/call"'
  );
});
