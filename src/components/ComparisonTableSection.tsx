import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Download, Search } from 'lucide-react';
import type { ComparisonTable } from '../types/brief';
import {
  extractChartableColumn,
  isColumnNumeric,
  sortTableRows,
  tableToCsv,
} from '../utils/briefParser';
import { CitedText } from './CitedText';

interface ComparisonTableSectionProps {
  table: ComparisonTable;
  briefTitle: string;
  activeCitation: number | null;
  maxSources: number;
  onCitationClick: (index: number) => void;
}

export function ComparisonTableSection({
  table,
  briefTitle,
  activeCitation,
  maxSources,
  onCitationClick,
}: ComparisonTableSectionProps) {
  const [filterText, setFilterText] = useState('');
  const [sortCol, setSortCol] = useState<number | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const numericCols = useMemo(
    () => table.columns.map((_, idx) => idx > 0 && isColumnNumeric(table.rows, idx)),
    [table]
  );

  const visibleRows = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    const filtered = q
      ? table.rows.filter((row) => row.some((cell) => cell.toLowerCase().includes(q)))
      : table.rows;
    if (sortCol === null) return filtered;
    return sortTableRows(filtered, sortCol, sortDir);
  }, [table.rows, filterText, sortCol, sortDir]);

  const chartData = useMemo(() => {
    const raw = extractChartableColumn(table);
    if (!raw) return null;
    return {
      ...raw,
      items: [...raw.items].sort((a, b) => b.value - a.value),
    };
  }, [table]);
  const maxChartVal = useMemo(() => {
    if (!chartData) return 1;
    return Math.max(...chartData.items.map((it) => it.value), 1);
  }, [chartData]);

  const handleSort = (colIdx: number) => {
    if (sortCol === colIdx) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortCol(colIdx);
      setSortDir(numericCols[colIdx] ? 'desc' : 'asc');
    }
  };

  const handleExportCsv = () => {
    const csv = tableToCsv({
      ...table,
      rows: visibleRows,
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const slug = briefTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);
    link.href = url;
    link.download = `${slug || 'comparison'}-matrix.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      id="section-comparison"
      className="space-y-5 scroll-mt-24 print-break-inside-avoid"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-3 border-b border-[#111318]">
        <div>
          <p className="text-xs text-[#5B616E] mb-1">04. Benchmark Matrix</p>
          <h2 className="font-display text-2xl font-medium text-[#111318]">
            {table.title}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 no-print">
          <div className="relative">
            <label htmlFor="table-filter-input" className="sr-only">
              Filter comparison rows
            </label>
            <Search
              className="w-3.5 h-3.5 text-[#5B616E] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="table-filter-input"
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Filter rows…"
              className="pl-8 pr-3 py-1.5 text-xs bg-white border border-[#E4E6EB] rounded-md text-[#111318] placeholder:text-[#5B616E]/70 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/25 focus:border-[#1E3A8A] w-44"
            />
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#111318] bg-white border border-[#E4E6EB] hover:border-[#CDD1DA] hover:bg-[#F4F5F7] rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export CSV
          </button>
        </div>
      </div>

      <div className="bg-white border border-[#E4E6EB] rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead>
              <tr className="bg-[#F4F5F7] border-b border-[#E4E6EB]">
                {table.columns.map((col, idx) => {
                  const isNumeric = numericCols[idx];
                  const isSorted = sortCol === idx;
                  return (
                    <th
                      key={`${col}-${idx}`}
                      scope="col"
                      className={`px-4 py-3 text-xs font-semibold text-[#3F4450] whitespace-nowrap ${
                        idx === 0 ? 'sticky left-0 bg-[#F4F5F7] z-10' : ''
                      } ${isNumeric ? 'text-right' : 'text-left'}`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSort(idx)}
                        aria-label={`Sort by ${col}`}
                        className={`inline-flex items-center gap-1.5 hover:text-[#111318] transition-colors ${
                          isNumeric ? 'flex-row-reverse' : ''
                        }`}
                      >
                        <span>{col}</span>
                        {isSorted ? (
                          sortDir === 'asc' ? (
                            <ArrowUp className="w-3 h-3 text-[#1E3A8A]" aria-hidden="true" />
                          ) : (
                            <ArrowDown className="w-3 h-3 text-[#1E3A8A]" aria-hidden="true" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3 h-3 text-[#9CA3AF]" aria-hidden="true" />
                        )}
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E6EB]">
              {visibleRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={table.columns.length}
                    className="px-4 py-8 text-center text-sm text-[#5B616E]"
                  >
                    No companies match &ldquo;{filterText}&rdquo;.
                  </td>
                </tr>
              ) : (
                visibleRows.map((row, rIdx) => (
                  <tr
                    key={`${row[0]}-${rIdx}`}
                    className="hover:bg-[#FAFAFA] transition-colors"
                  >
                    {table.columns.map((_, cIdx) => {
                      const cell = row[cIdx] ?? '—';
                      const isNumeric = numericCols[cIdx];
                      return (
                        <td
                          key={cIdx}
                          className={`px-4 py-3 text-sm leading-snug align-top ${
                            cIdx === 0
                              ? 'sticky left-0 bg-white font-semibold text-[#111318] whitespace-nowrap'
                              : isNumeric
                                ? 'text-right font-mono-tabular text-[#111318] whitespace-nowrap'
                                : 'text-[#3F4450]'
                          }`}
                        >
                          <CitedText
                            text={cell}
                            activeCitation={activeCitation}
                            maxSources={maxSources}
                            onCitationClick={onCitationClick}
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {chartData && (
        <div className="pt-4">
          <div className="flex items-baseline justify-between mb-3">
            <h3 className="text-xs font-semibold text-[#3F4450]">
              Relative scale: {chartData.columnLabel}
            </h3>
            <span className="text-xs text-[#5B616E]">
              Derived from cited matrix figures
            </span>
          </div>
          <div className="space-y-2.5">
            {chartData.items.map((item) => {
              const pct = Math.max(4, Math.round((item.value / maxChartVal) * 100));
              return (
                <div key={item.name} className="grid grid-cols-12 gap-3 items-center">
                  <span className="col-span-4 sm:col-span-3 text-xs font-medium text-[#111318] truncate">
                    {item.name}
                  </span>
                  <div className="col-span-5 sm:col-span-7 h-2.5 bg-[#ECEEF2] rounded-sm overflow-hidden">
                    <div
                      className="h-full bg-[#1E3A8A] rounded-sm transition-transform duration-300 origin-left"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="col-span-3 sm:col-span-2 text-right font-mono-tabular text-xs text-[#3F4450] whitespace-nowrap">
                    {item.raw}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
