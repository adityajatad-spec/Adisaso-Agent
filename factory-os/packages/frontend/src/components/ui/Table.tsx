import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

export interface Column<T> {
  header: string;
  accessor: (row: T) => ReactNode;
  className?: string;
  hideOnMobile?: boolean;
}

export interface TableProps<T> {
  columns: Column<T>[];
  data: T[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  empty?: ReactNode;
}

export default function Table<T>({ columns, data, rowKey, onRowClick, empty }: TableProps<T>) {
  if (data.length === 0) {
    return (
      <div className="px-5 py-12">
        {empty ?? <p className="text-center text-sm text-slate-400">No records found.</p>}
      </div>
    );
  }

  const mobileColumns = columns.filter((c) => !c.hideOnMobile);

  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs uppercase tracking-wider text-slate-400">
              {columns.map((c) => (
                <th key={c.header} className={cn("px-5 py-3 font-medium", c.className)}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((row) => (
              <tr
                key={rowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={cn(
                  "border-b border-slate-50 transition-colors",
                  onRowClick ? "cursor-pointer hover:bg-slate-50" : "hover:bg-slate-50/60",
                )}
              >
                {columns.map((c) => (
                  <td key={c.header} className={cn("px-5 py-3 align-middle", c.className)}>
                    {c.accessor(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="divide-y divide-slate-100 md:hidden">
        {data.map((row) => (
          <div
            key={rowKey(row)}
            onClick={onRowClick ? () => onRowClick(row) : undefined}
            className={cn("space-y-1.5 px-4 py-3", onRowClick && "cursor-pointer")}
          >
            {mobileColumns.map((c) => (
              <div key={c.header} className="flex items-center justify-between gap-3">
                <span className="shrink-0 text-xs text-slate-400">{c.header}</span>
                <span className="text-right text-sm text-slate-800">{c.accessor(row)}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </>
  );
}
