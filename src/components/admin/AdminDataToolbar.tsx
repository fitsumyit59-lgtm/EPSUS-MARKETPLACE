import React from 'react';
import { ChevronLeft, ChevronRight, Download, Search, X } from 'lucide-react';

export function exportRowsToCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>
) {
  const escape = (val: string | number | boolean | null | undefined) => {
    const str = val === null || val === undefined ? '' : String(val);
    if (str.includes('"') || str.includes(',') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function exportJsonFile(filename: string, payload: unknown) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export interface ToolbarSelectFilter {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
}

export interface BulkToolbarAction {
  id: string;
  label: string;
  onClick: () => void;
  tone?: 'default' | 'danger' | 'accent';
}

interface AdminDataToolbarProps {
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  filters?: ToolbarSelectFilter[];
  sortValue?: string;
  onSortChange?: (value: string) => void;
  sortOptions?: Array<{ value: string; label: string }>;
  onExportCsv?: () => void;
  exportLabel?: string;
  selectedCount?: number;
  onClearSelection?: () => void;
  bulkActions?: BulkToolbarAction[];
  extraRight?: React.ReactNode;
}

export const AdminDataToolbar: React.FC<AdminDataToolbarProps> = ({
  search,
  onSearchChange,
  searchPlaceholder = 'Search records...',
  filters = [],
  sortValue,
  onSortChange,
  sortOptions = [],
  onExportCsv,
  exportLabel = 'Export CSV',
  selectedCount = 0,
  onClearSelection,
  bulkActions = [],
  extraRight,
}) => {
  return (
    <div className="space-y-3">
      <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full h-11 pl-10 pr-8 rounded-xl de-input border text-xs font-medium"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {filters.map((f) => (
            <select
              key={f.id}
              aria-label={f.label}
              value={f.value}
              onChange={(e) => f.onChange(e.target.value)}
              className="h-11 px-3 rounded-xl de-input border text-xs font-semibold min-w-[130px]"
            >
              {f.options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {f.label}: {opt.label}
                </option>
              ))}
            </select>
          ))}

          {sortOptions.length > 0 && onSortChange && (
            <select
              aria-label="Sort order"
              value={sortValue}
              onChange={(e) => onSortChange(e.target.value)}
              className="h-11 px-3 rounded-xl de-input border text-xs font-semibold min-w-[150px]"
            >
              {sortOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  Sort: {opt.label}
                </option>
              ))}
            </select>
          )}

          {onExportCsv && (
            <button
              type="button"
              onClick={onExportCsv}
              className="h-11 px-3.5 rounded-xl border border-[var(--surface-border)] de-surface-subtle text-xs font-semibold inline-flex items-center gap-2 hover:border-[var(--accent)] whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 de-text-accent" />
              {exportLabel}
            </button>
          )}

          {extraRight}
        </div>
      </div>

      {selectedCount > 0 && bulkActions.length > 0 && (
        <div className="rounded-2xl border de-border-accent de-bg-accent-soft px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs font-bold">
            <span className="font-mono px-2 py-0.5 rounded-md de-bg-accent tabular-nums">
              {selectedCount}
            </span>
            <span>selected</span>
            {onClearSelection && (
              <button
                type="button"
                onClick={onClearSelection}
                className="text-[11px] font-medium underline opacity-80 hover:opacity-100"
              >
                Clear
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {bulkActions.map((act) => (
              <button
                key={act.id}
                type="button"
                onClick={act.onClick}
                className={`min-h-[34px] px-3 rounded-xl text-xs font-bold transition-colors ${
                  act.tone === 'danger'
                    ? 'bg-red-600/90 hover:bg-red-500 text-white'
                    : act.tone === 'accent'
                      ? 'de-bg-accent'
                      : 'border border-[var(--surface-border)] de-surface text-[var(--text-primary)] hover:border-[var(--accent)]'
                }`}
              >
                {act.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

interface AdminPaginationBarProps {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange?: (nextSize: number) => void;
}

export const AdminPaginationBar: React.FC<AdminPaginationBarProps> = ({
  page,
  pageSize,
  totalItems,
  onPageChange,
  onPageSizeChange,
}) => {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const end = Math.min(totalItems, safePage * pageSize);

  return (
    <div className="pt-3 border-t border-[var(--surface-border)] flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--text-muted)]">
      <div className="font-mono tabular-nums">
        Showing <span className="font-bold text-[var(--text-primary)]">{start}</span>–
        <span className="font-bold text-[var(--text-primary)]">{end}</span> of{' '}
        <span className="font-bold text-[var(--text-primary)]">{totalItems}</span>
      </div>

      <div className="flex items-center gap-2">
        {onPageSizeChange && (
          <select
            aria-label="Rows per page"
            value={pageSize}
            onChange={(e) => {
              onPageSizeChange(Number(e.target.value));
              onPageChange(1);
            }}
            className="h-9 px-2.5 rounded-lg de-input border text-xs font-mono"
          >
            {[10, 25, 50, 100].map((n) => (
              <option key={n} value={n}>
                {n} / page
              </option>
            ))}
          </select>
        )}
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          className="h-9 px-2.5 rounded-lg border border-[var(--surface-border)] de-surface-subtle inline-flex items-center gap-1 disabled:opacity-40 hover:border-[var(--accent)]"
          aria-label="Previous page"
        >
          <ChevronLeft className="w-4 h-4" />
          Prev
        </button>
        <span className="px-2 font-mono text-xs tabular-nums text-[var(--text-primary)]">
          {safePage} / {totalPages}
        </span>
        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          className="h-9 px-2.5 rounded-lg border border-[var(--surface-border)] de-surface-subtle inline-flex items-center gap-1 disabled:opacity-40 hover:border-[var(--accent)]"
          aria-label="Next page"
        >
          Next
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
