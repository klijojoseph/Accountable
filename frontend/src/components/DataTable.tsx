import { useMemo, useState, type ReactNode } from "react";
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";

export interface ColumnSpec<T> {
  id: string;
  header: string;
  /** The value used for sorting. */
  sortValue: (row: T) => string | number;
  /** How the cell looks. Defaults to the sort value. */
  render?: (row: T) => ReactNode;
  align?: "right";
}

interface DataTableProps<T> {
  rows: T[];
  columns: ColumnSpec<T>[];
  rowKey: (row: T) => string | number;
  /** The text the search box matches against. */
  searchText: (row: T) => string;
  searchLabel: string;
  emptyText: string;
  /** Buttons for each row, such as Edit and Delete. */
  actions?: (row: T) => ReactNode;
  rowClassName?: (row: T) => string | undefined;
  /** Shown beside the search box, such as a filter or an add button. */
  toolbar?: ReactNode;
}

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  searchText,
  searchLabel,
  emptyText,
  actions,
  rowClassName,
  toolbar,
}: DataTableProps<T>) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [search, setSearch] = useState("");

  const columnDefs = useMemo<ColumnDef<T, unknown>[]>(
    () =>
      columns.map((column) => ({
        id: column.id,
        header: column.header,
        accessorFn: (row: T) => column.sortValue(row),
        cell: ({ row }) => (column.render ? column.render(row.original) : String(column.sortValue(row.original))),
        meta: { align: column.align },
      })),
    [columns],
  );

  // TanStack Table's hook returns functions that React Compiler cannot memoize. Compiler skipping this component is harmless here.
  // eslint-disable-next-line react-hooks/incompatible-library -- the library cannot be memoized; see the comment above
  const table = useReactTable({
    data: rows,
    columns: columnDefs,
    state: { sorting, globalFilter: search },
    onSortingChange: setSorting,
    globalFilterFn: (row, _columnId, filter: string) =>
      searchText(row.original).toLowerCase().includes(filter.trim().toLowerCase()),
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  const visibleRows = table.getRowModel().rows;

  return (
    <div className="section">
      <div className="panel-head">
        <input
          className="search"
          type="search"
          aria-label={searchLabel}
          placeholder={searchLabel}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        {toolbar}
      </div>
      <div className="panel" style={{ padding: "8px 18px 14px" }}>
        <table className="table">
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => {
                  const align = (header.column.columnDef.meta as { align?: string } | undefined)?.align;
                  const sortState = header.column.getIsSorted();
                  return (
                    <th
                      key={header.id}
                      className={align === "right" ? "right" : undefined}
                      aria-sort={sortState === "asc" ? "ascending" : sortState === "desc" ? "descending" : "none"}
                    >
                      <button type="button" onClick={header.column.getToggleSortingHandler()}>
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {sortState === "asc" ? " ↑" : sortState === "desc" ? " ↓" : ""}
                      </button>
                    </th>
                  );
                })}
                {actions ? <th className="right" aria-label="Actions" /> : null}
              </tr>
            ))}
          </thead>
          <tbody>
            {visibleRows.map((row) => (
              <tr key={rowKey(row.original)} className={rowClassName?.(row.original)}>
                {row.getVisibleCells().map((cell) => {
                  const align = (cell.column.columnDef.meta as { align?: string } | undefined)?.align;
                  return (
                    <td key={cell.id} className={align === "right" ? "right" : undefined}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  );
                })}
                {actions ? <td className="actions">{actions(row.original)}</td> : null}
              </tr>
            ))}
          </tbody>
        </table>
        {visibleRows.length === 0 ? <p className="empty">{rows.length === 0 ? emptyText : "No matches."}</p> : null}
      </div>
    </div>
  );
}
