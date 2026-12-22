"use client"

import type { ReactNode } from "react"
import {
  type ColumnDef,
  columnFilteringFeature,
  type ColumnFiltersState,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  type PaginationState,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  type SortingState,
  tableFeatures,
  type Updater,
  useTable,
} from "@tanstack/react-table"
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react"
import { useEffect, useMemo, useState } from "react"
import { facetValues, hasValue } from "../../src/filter.ts"
import type { Cell, Table } from "../../src/table.ts"
import { Phrase } from "./phrase.tsx"

/** As many rows as one screenful of reading takes, and as the browser draws without delay however many records there are. */
const pageSize = 100

const features = tableFeatures({
  rowSortingFeature,
  columnFilteringFeature,
  rowPaginationFeature,
  sortedRowModel: createSortedRowModel(),
  filteredRowModel: createFilteredRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric },
})

const apply = <S,>(updater: Updater<S>, current: S): S => (updater instanceof Function ? updater(current) : updater)

interface State {
  sorting: SortingState
  filters: ColumnFiltersState
  pagination: PaginationState
}

const untouched: State = { sorting: [], filters: [], pagination: { pageIndex: 0, pageSize } }

function Shown({ cell }: Readonly<{ cell: Cell }>): ReactNode {
  if (cell.shown !== undefined) return <Phrase parts={cell.shown} />
  if (cell.listed === undefined) return cell.values.join(", ")

  return (
    <ul>
      {cell.listed.map(({ text, link }) => (
        <li key={link}>
          <a href={link}>{text}</a>
        </li>
      ))}
    </ul>
  )
}

/** A table sorted and filtered from its column headings. The choices are kept in the page address, each name after `prefix`. */
export function DataTable({ table: { columns, rows }, prefix = "", empty = "Nothing recorded yet." }: Readonly<{ table: Table; prefix?: string; empty?: string }>): ReactNode {
  const [state, setState] = useState(untouched)

  // The address is read after mounting so that the built page and the first render agree.
  useEffect(() => {
    const query = new URLSearchParams(window.location.search)
    const sort = query.get(`${prefix}sort`)
    setState({
      filters: columns.flatMap(({ id }) => {
        const value = query.get(`${prefix}${id}`)

        return value === null ? [] : [{ id, value }]
      }),
      sorting: sort === null ? [] : [{ id: sort.replace(/^-/, ""), desc: sort.startsWith("-") }],
      pagination: { pageIndex: Math.max(Number(query.get(`${prefix}page`) ?? 1) - 1, 0) || 0, pageSize },
    })
  }, [columns, prefix])

  const change = (next: State): void => {
    setState(next)
    const url = new URL(window.location.href)
    for (const name of [...columns.map(({ id }) => id), "sort", "page"]) url.searchParams.delete(`${prefix}${name}`)
    for (const { id, value } of next.filters) url.searchParams.set(`${prefix}${id}`, String(value))
    const [sorted] = next.sorting
    if (sorted !== undefined) url.searchParams.set(`${prefix}sort`, `${sorted.desc ? "-" : ""}${sorted.id}`)
    if (next.pagination.pageIndex > 0) url.searchParams.set(`${prefix}page`, String(next.pagination.pageIndex + 1))
    window.history.replaceState(window.history.state, "", url)
  }

  const definitions = useMemo(
    () =>
      columns.map((column, index): ColumnDef<typeof features, Cell[]> => ({
        id: column.id,
        accessorFn: (row) => row[index]?.values.join(", ") ?? "",
        sortFn: "alphanumeric",
        filterFn: (row: { original: Cell[] }, _: string, chosen: unknown) => hasValue(row.original[index]?.values ?? [], String(chosen)),
      })),
    [columns],
  )
  const facets = useMemo(() => columns.map((column, index) => (column.filter ? facetValues(rows, (row) => row[index]?.values ?? []) : [])), [columns, rows])

  const table = useTable<typeof features, Cell[]>({
    features,
    data: rows,
    columns: definitions,
    // A page number from the address must outlast the rows being worked out.
    autoResetPageIndex: false,
    state: { sorting: state.sorting, columnFilters: state.filters, pagination: state.pagination },
    onSortingChange: (updater) => { change({ ...state, sorting: apply(updater, state.sorting), pagination: untouched.pagination }) },
    onColumnFiltersChange: (updater) => { change({ ...state, filters: apply(updater, state.filters), pagination: untouched.pagination }) },
    onPaginationChange: (updater) => { change({ ...state, pagination: apply(updater, state.pagination) }) },
  })

  if (rows.length === 0) return <p>{empty}</p>
  const shown = table.getRowModel().rows
  const matching = table.getPrePaginatedRowModel().rows.length
  const pages = table.getPageCount()

  return (
    <div className="data-table">
      <table>
        <thead>
          <tr>
            {columns.map((column, index) => {
              const model = table.getColumn(column.id)
              const sorted = model?.getIsSorted() ?? false
              const value = state.filters.find(({ id }) => id === column.id)?.value
              const chosen = typeof value === "string" ? value : ""
              let Arrow = ArrowUpDown
              if (sorted === "asc") Arrow = ArrowUp
              if (sorted === "desc") Arrow = ArrowDown

              return (
                <th key={column.id} aria-sort={sorted === false ? "none" : `${sorted}ending`}>
                  <button type="button" onClick={model?.getToggleSortingHandler()}>
                    {column.label}
                    <Arrow size={14} aria-hidden="true" className={sorted === false ? "idle" : undefined} />
                  </button>
                  {column.filter ? (
                    <select className={chosen === "" ? undefined : "active"} aria-label={`Filter by ${column.label}`} value={chosen} onChange={(event) => model?.setFilterValue(event.target.value === "" ? undefined : event.target.value)}>
                      <option value="">All</option>
                      {(facets[index] ?? []).map((choice) => (
                        <option key={choice} value={choice}>
                          {choice}
                        </option>
                      ))}
                    </select>
                  ) : null}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {shown.length === 0 ? (
            <tr>
              <td colSpan={columns.length}>Nothing matches these filters.</td>
            </tr>
          ) : (
            shown.map((row) => (
              <tr key={row.id}>
                {row.original.map((cell, index) => (
                  <td key={columns[index]?.id}>
                    <Shown cell={cell} />
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
      {pages > 1 ? (
        <p className="pages">
          <button type="button" aria-label="Previous rows" disabled={!table.getCanPreviousPage()} onClick={() => { table.previousPage() }}>
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <span>
            Page {state.pagination.pageIndex + 1} of {pages}, {matching} rows
          </span>
          <button type="button" aria-label="Next rows" disabled={!table.getCanNextPage()} onClick={() => { table.nextPage() }}>
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </p>
      ) : null}
    </div>
  )
}
