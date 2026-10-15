import React from 'react';
import { TableSkeleton } from './Skeleton.jsx';
import { ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';

export const DataTable = ({
  columns = [],
  data = [],
  isLoading = false,
  emptyMessage = 'No records found',
  sortBy,
  sortOrder,
  onSort,
}) => {
  if (isLoading) {
    return (
      <div className="bg-white p-6 rounded-xl border border-slate-200">
        <TableSkeleton rows={5} cols={columns.length} />
      </div>
    );
  }

  return (
    <div className="overflow-x-auto bg-white rounded-xl border border-slate-200 shadow-sm">
      <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
        <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
          <tr>
            {columns.map((col) => {
              const isSortable = !!col.sortKey && !!onSort;
              const isSorted = sortBy === col.sortKey;

              return (
                <th
                  key={col.key || col.title}
                  scope="col"
                  className={`px-6 py-3.5 ${isSortable ? 'cursor-pointer hover:bg-slate-100 select-none' : ''}`}
                  onClick={() => isSortable && onSort(col.sortKey)}
                >
                  <div className="flex items-center gap-1.5">
                    <span>{col.title}</span>
                    {isSortable && (
                      <span className="text-slate-400">
                        {isSorted ? (
                          sortOrder === 'desc' ? (
                            <ArrowDown className="w-3.5 h-3.5 text-sky-600" />
                          ) : (
                            <ArrowUp className="w-3.5 h-3.5 text-sky-600" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3.5 h-3.5" />
                        )}
                      </span>
                    )}
                  </div>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {data.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length}
                className="px-6 py-12 text-center text-sm text-slate-500"
              >
                {emptyMessage}
              </td>
            </tr>
          ) : (
            data.map((row, idx) => (
              <tr key={row._id || row.id || idx} className="hover:bg-slate-50/80 transition-colors">
                {columns.map((col) => (
                  <td key={col.key || col.title} className="px-6 py-4 whitespace-nowrap text-slate-700">
                    {col.render ? col.render(row) : row[col.key]}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
};
