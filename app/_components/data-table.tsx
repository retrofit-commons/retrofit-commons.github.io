"use client"

import { Group, NativeSelect, Pagination, Table, Text, UnstyledButton } from "@mantine/core"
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
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react"
import { type ReactNode, useEffect, useMemo, useState } from "react"
import { facetValues, hasValue } from "../../src/filter.ts"
import type { Cell, Table as TableData } from "../../src/table.ts"
import { LinkList } from "./link-list.tsx"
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

  return <LinkList links={cell.listed} />
}

/** A table sorted and filtered from its column headings. The choices are kept in the page address, each name after `prefix`. */
export function DataTable({ table: { columns, rows }, prefix = "", empty = "Nothing recorded yet." }: Readonly<{ table: TableData; prefix?: string; empty?: string }>): ReactNode {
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

  if (rows.length === 0) return <Text>{empty}</Text>
  const shown = table.getRowModel().rows
  const matching = table.getPrePaginatedRowModel().rows.length
  const pages = table.getPageCount()

  return (
    <>
      <Table.ScrollContainer minWidth={0} type="native">
        <Table fz="sm">
          <Table.Thead>
            <Table.Tr>
              {columns.map((column, index) => {
                const model = table.getColumn(column.id)
                const sorted = model?.getIsSorted() ?? false
                const value = state.filters.find(({ id }) => id === column.id)?.value
                const chosen = typeof value === "string" ? value : ""
                let Arrow = ArrowUpDown
                if (sorted === "asc") Arrow = ArrowUp
                if (sorted === "desc") Arrow = ArrowDown

                return (
                  <Table.Th key={column.id} aria-sort={sorted === false ? "none" : `${sorted}ending`}>
                    <UnstyledButton fz="sm" fw={700} onClick={model?.getToggleSortingHandler()}>
                      <Group gap={6} wrap="nowrap">
                        {column.label}
                        <Arrow size={14} aria-hidden="true" color={sorted === false ? "var(--mantine-color-dimmed)" : "var(--mantine-color-anchor)"} />
                      </Group>
                    </UnstyledButton>
                    {column.filter ? (
                      <NativeSelect
                        size="xs"
                        mt={4}
                        miw="5rem"
                        variant={chosen === "" ? "default" : "filled"}
                        aria-label={`Filter by ${column.label}`}
                        value={chosen}
                        data={[{ value: "", label: "All" }, ...(facets[index] ?? [])]}
                        onChange={(event) => model?.setFilterValue(event.target.value === "" ? undefined : event.target.value)}
                      />
                    ) : null}
                  </Table.Th>
                )
              })}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {shown.length === 0 ? (
              <Table.Tr>
                <Table.Td colSpan={columns.length}>Nothing matches these filters.</Table.Td>
              </Table.Tr>
            ) : (
              shown.map((row) => (
                <Table.Tr key={row.id}>
                  {row.original.map((cell, index) => (
                    <Table.Td key={columns[index]?.id}>
                      <Shown cell={cell} />
                    </Table.Td>
                  ))}
                </Table.Tr>
              ))
            )}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
      {pages > 1 ? (
        <Group mt="sm">
          <Pagination
            size="sm"
            total={pages}
            value={state.pagination.pageIndex + 1}
            onChange={(page) => { table.setPageIndex(page - 1) }}
            getControlProps={(control) => ({ "aria-label": `${control.charAt(0).toUpperCase()}${control.slice(1)} page` })}
          />
          <Text size="sm">
            Page {state.pagination.pageIndex + 1} of {pages}, {matching} rows
          </Text>
        </Group>
      ) : null}
    </>
  )
}
