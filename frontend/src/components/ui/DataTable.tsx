import { Inbox } from "lucide-react";
import type { ReactNode } from "react";

export interface ColumnDef<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  className?: string;
}

interface DataTableProps<T> {
  columns: ColumnDef<T>[];
  data: T[];
  rowKey: (row: T) => string;
  isLoading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  page?: number;
  limit?: number;
  total?: number;
  onPageChange?: (nextPage: number) => void;
}

export function DataTable<T>({
  columns,
  data,
  rowKey,
  isLoading,
  emptyTitle = "No records found",
  emptyDescription = "Try adjusting your filters or creating a new record.",
  page = 1,
  limit = 25,
  total,
  onPageChange,
}: DataTableProps<T>) {
  if (isLoading) {
    return (
      <div className="aurora-glass rounded-xl overflow-hidden">
        <div className="p-4 space-y-3">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={idx}
              className="h-10 rounded-lg bg-[var(--bg-elevated)] animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="aurora-glass rounded-xl p-10 text-center flex flex-col items-center justify-center gap-2">
        <div className="h-11 w-11 rounded-xl bg-[var(--bg-elevated)] flex items-center justify-center text-[var(--text-secondary)]">
          <Inbox className="h-5 w-5" />
        </div>
        <h3 className="text-sm font-semibold">{emptyTitle}</h3>
        <p className="text-xs text-[var(--text-secondary)] max-w-sm">
          {emptyDescription}
        </p>
      </div>
    );
  }

  const totalPages = total ? Math.max(1, Math.ceil(total / limit)) : 1;

  return (
    <div className="aurora-glass rounded-xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] ${col.className ?? ""}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {data.map((row) => (
              <tr
                key={rowKey(row)}
                className="hover:bg-[var(--bg-hover)] transition-colors"
              >
                {columns.map((col) => (
                  <td key={col.key} className={`px-4 py-3 ${col.className ?? ""}`}>
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {onPageChange && total !== undefined && total > limit && (
        <div className="flex items-center justify-between px-4 py-3 border-t border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]">
          <span>
            Page {page} of {totalPages} ({total} total)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
              className="aurora-btn-secondary py-1 px-2.5 text-xs"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
              className="aurora-btn-secondary py-1 px-2.5 text-xs"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
